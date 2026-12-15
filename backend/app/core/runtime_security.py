"""Runtime SDK authentication, edge signals and PostgreSQL-backed throttling."""

from __future__ import annotations

import ipaddress
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

import httpx
import jwt
from fastapi import HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    decode_sdk_token,
    hmac_sha256_hex,
    parse_publishable_key_scope,
    sha256_hex,
)
from app.core.utils import utcnow
from app.db.session import set_local_project
from app.models.project import Project, ProjectKey, ProjectOrigin
from app.models.security import ProjectSecuritySettings, RateLimitWindow


@dataclass(frozen=True)
class RuntimeContext:
    project: Project
    key: ProjectKey | None
    origin: str
    country: str | None
    session_jti: str | None = None


def normalize_origin(request: Request) -> str:
    origin = (request.headers.get("origin") or "").strip().rstrip("/")
    if not origin or origin == "null" or "*" in origin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="A registered Origin header is required")
    return origin


def require_trusted_edge(request: Request) -> None:
    """Require Cloudflare request markers when direct ingress is disabled."""
    if not settings.trusted_edge_only or settings.environment == "development":
        return
    ray = request.headers.get("cf-ray")
    edge_ip = request.headers.get("cf-connecting-ip")
    if not ray or not edge_ip:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Requests must arrive through the configured edge network",
        )


def client_ip_prefix(request: Request) -> str:
    raw = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "0.0.0.0")
    try:
        address = ipaddress.ip_address(raw.strip())
    except ValueError:
        address = ipaddress.ip_address("0.0.0.0")
    prefix = 24 if address.version == 4 else 56
    return str(ipaddress.ip_network(f"{address}/{prefix}", strict=False))


def hashed_network(request: Request) -> str:
    return hmac_sha256_hex(client_ip_prefix(request), settings.effective_rate_limit_pepper)


async def enforce_rate_limit(
    db: AsyncSession,
    *,
    bucket: str,
    limit: int,
    window_seconds: int,
) -> int:
    """Atomically increment a fixed window and raise 429 when it is exhausted."""
    now = datetime.now(UTC)
    epoch = int(now.timestamp())
    window_epoch = epoch - (epoch % window_seconds)
    window_start = datetime.fromtimestamp(window_epoch, tz=UTC)
    bucket_hash = hmac_sha256_hex(bucket, settings.effective_rate_limit_pepper)
    stmt = (
        pg_insert(RateLimitWindow)
        .values(
            bucket_hash=bucket_hash,
            window_start=window_start,
            count=1,
            expires_at=window_start + timedelta(seconds=window_seconds + 172_800),
        )
        .on_conflict_do_update(
            index_elements=["bucket_hash", "window_start"],
            set_={"count": RateLimitWindow.count + 1},
        )
        .returning(RateLimitWindow.count)
    )
    count = int((await db.execute(stmt)).scalar_one())
    # Persist the security counter independently of later endpoint work. This
    # ensures deliberately invalid or expensive requests still consume quota.
    await db.commit()
    if count > limit:
        retry_after = max(1, window_epoch + window_seconds - epoch)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "rate_limited", "message": "Too many requests. Try again shortly."},
            headers={"Retry-After": str(retry_after)},
        )
    return count


async def resolve_publishable_key(request: Request, db: AsyncSession) -> RuntimeContext:
    require_trusted_edge(request)
    raw_key = (request.headers.get("x-guidekit-key") or "").strip()
    if not raw_key:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing X-GuideKit-Key header")
    key: ProjectKey | None = None
    legacy_development_key = False
    try:
        project_id = parse_publishable_key_scope(raw_key)
    except ValueError as exc:
        if settings.environment != "development":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid publishable key") from exc
        legacy_key = (
            await db.execute(
                select(ProjectKey).where(
                    ProjectKey.key_hash == sha256_hex(raw_key),
                    ProjectKey.revoked_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        if legacy_key is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid publishable key") from exc
        project_id = legacy_key.project_id
        key = legacy_key
        legacy_development_key = True

    if not legacy_development_key:
        await set_local_project(db, project_id)
        key = (
            await db.execute(
                select(ProjectKey).where(
                    ProjectKey.project_id == project_id,
                    ProjectKey.key_hash == sha256_hex(raw_key),
                    ProjectKey.key_type.in_(["publishable", "publishable_live", "publishable_test"]),
                    ProjectKey.revoked_at.is_(None),
                )
            )
        ).scalar_one_or_none()
    if key is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked publishable key")

    origin = normalize_origin(request)
    if legacy_development_key:
        allowed = await db.scalar(
            select(ProjectOrigin.id).where(
                ProjectOrigin.project_id == project_id,
                ProjectOrigin.origin == origin,
            )
        )
    else:
        allowed = (
            await db.execute(
                select(ProjectOrigin.id).where(
                    ProjectOrigin.project_id == project_id,
                    ProjectOrigin.origin == origin,
                )
            )
        ).scalar()
    if allowed is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Origin is not allowed for this project")

    project = await db.get(Project, project_id)
    if project is None or isinstance(project.archived_at, datetime):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")

    country = (request.headers.get("cf-ipcountry") or "").upper() or None
    if settings.environment != "development":
        policy = await db.get(ProjectSecuritySettings, project_id)
        if policy and policy.country_mode == "allowlist" and (
            country is None
            or country == "XX"
            or country not in set(policy.allowed_countries or [])
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This project is not available in your country",
            )

    key.last_used_at = utcnow()
    await db.flush()
    return RuntimeContext(project=project, key=key, origin=origin, country=country)


async def resolve_runtime_session(request: Request, db: AsyncSession) -> RuntimeContext:
    require_trusted_edge(request)
    auth = request.headers.get("authorization", "")
    if not auth.lower().startswith("bearer "):
        if settings.environment == "development":
            return await resolve_publishable_key(request, db)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing SDK session token")
    token = auth[7:].strip()
    try:
        payload = decode_sdk_token(token, token_type="sdk_session")
        project_id = uuid.UUID(payload["project_id"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired SDK session") from exc
    await set_local_project(db, project_id)
    origin = normalize_origin(request)
    if payload.get("origin") != origin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="SDK session Origin mismatch")
    if payload.get("network") != hashed_network(request):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="SDK session network changed; verify again")
    project = await db.get(Project, project_id)
    if project is None or project.archived_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    session_jti = payload.get("jti")
    if settings.environment != "development":
        await enforce_rate_limit(
            db,
            bucket=f"runtime-session-minute:{project_id}:{session_jti}",
            limit=120,
            window_seconds=60,
        )
    return RuntimeContext(
        project=project,
        key=None,
        origin=origin,
        country=payload.get("country"),
        session_jti=session_jti,
    )


async def verify_turnstile(token: str, request: Request) -> None:
    if not settings.turnstile_secret_key:
        if settings.environment == "development" and token == "dev-bypass":
            return
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Visitor verification is not configured")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.post(
                "https://challenges.cloudflare.com/turnstile/v0/siteverify",
                data={
                    "secret": settings.turnstile_secret_key,
                    "response": token,
                    "remoteip": request.headers.get("cf-connecting-ip"),
                },
            )
        result = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Visitor verification unavailable") from exc
    if not result.get("success") or result.get("action") not in {None, "sdk_session"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Visitor verification failed")
