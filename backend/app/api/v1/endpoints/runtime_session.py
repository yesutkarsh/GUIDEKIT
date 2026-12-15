"""Short-lived, Turnstile-backed anonymous sessions for the public browser SDK."""

from __future__ import annotations

import uuid
from datetime import timedelta
from typing import Annotated

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.runtime_security import (
    enforce_rate_limit,
    hashed_network,
    resolve_publishable_key,
    verify_turnstile,
)
from app.core.security import create_sdk_token, decode_sdk_token
from app.core.utils import utcnow
from app.db.session import get_service_db, set_local_project
from app.models.security import ProjectSecuritySettings
from app.schemas.runtime_session import ChallengeTicketOut, SDKSessionCreate, SDKSessionOut

router = APIRouter(prefix="/sdk", tags=["sdk-session"])
RuntimeDb = Annotated[AsyncSession, Depends(get_service_db)]


@router.post("/challenge-ticket", response_model=ChallengeTicketOut)
async def create_challenge_ticket(request: Request, db: RuntimeDb) -> ChallengeTicketOut:
    context = await resolve_publishable_key(request, db)
    await enforce_rate_limit(
        db,
        bucket=f"challenge:{context.project.id}:{hashed_network(request)}",
        limit=10,
        window_seconds=3600,
    )
    expires_at = utcnow() + timedelta(minutes=5)
    ticket = create_sdk_token(
        {
            "project_id": str(context.project.id),
            "origin": context.origin,
            "country": context.country,
            "network": hashed_network(request),
        },
        token_type="sdk_challenge",
        expires_minutes=5,
    )
    await db.commit()
    return ChallengeTicketOut(
        ticket=ticket,
        expires_at=expires_at,
        turnstile_site_key=settings.turnstile_site_key,
    )


@router.post("/session", response_model=SDKSessionOut)
async def create_sdk_session(
    payload: SDKSessionCreate, request: Request, db: RuntimeDb
) -> SDKSessionOut:
    try:
        ticket = decode_sdk_token(payload.ticket, token_type="sdk_challenge")
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired challenge ticket") from exc

    if ticket.get("origin") != (request.headers.get("origin") or "").rstrip("/"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Challenge ticket Origin mismatch")
    if ticket.get("network") != hashed_network(request):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Challenge ticket network mismatch")

    try:
        project_id = uuid.UUID(ticket["project_id"])
    except (KeyError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid challenge project scope",
        ) from exc
    await set_local_project(db, project_id)
    security_policy = await db.get(ProjectSecuritySettings, project_id)
    if security_policy is None or security_policy.quota_preset is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "code": "security_configuration_required",
                "message": "The project owner must configure traffic limits before publishing",
            },
        )

    await verify_turnstile(payload.turnstile_token, request)
    expires_at = utcnow() + timedelta(minutes=60)
    session_token = create_sdk_token(
        {
            "project_id": str(project_id),
            "origin": ticket["origin"],
            "country": ticket.get("country"),
            "network": ticket["network"],
        },
        token_type="sdk_session",
        expires_minutes=60,
    )
    await db.commit()
    return SDKSessionOut(session_token=session_token, expires_at=expires_at)
