"""Regression tests for the hardened tenant and runtime boundaries."""

from __future__ import annotations

import uuid
from pathlib import Path

import jwt
import pytest
from app.core.security import (
    create_sdk_token,
    decode_sdk_token,
    generate_api_key,
    parse_publishable_key_scope,
)
from app.main import app
from app.schemas.security import ProjectPermissionUpdate, ProjectSecurityUpdate
from httpx import ASGITransport, AsyncClient
from pydantic import ValidationError


def test_scoped_publishable_key_round_trip() -> None:
    project_id = uuid.uuid4()
    key, prefix = generate_api_key("publishable", project_id)
    assert key.startswith(f"gk_pk_v2_{project_id.hex}_")
    assert parse_publishable_key_scope(key) == project_id
    assert prefix == key[:12]


def test_legacy_publishable_key_has_no_runtime_scope() -> None:
    key, _ = generate_api_key("publishable")
    with pytest.raises(ValueError):
        parse_publishable_key_scope(key)


def test_project_permissions_require_view() -> None:
    with pytest.raises(ValidationError):
        ProjectPermissionUpdate(can_view=False, can_edit=True)


def test_country_allowlist_is_normalized_and_fail_closed() -> None:
    policy = ProjectSecurityUpdate(
        country_mode="allowlist",
        allowed_countries=["in", "US", "in"],
        quota_preset="strict",
        messages_per_minute=6,
        messages_per_session_day=60,
        messages_per_project_day=1000,
    )
    assert policy.allowed_countries == ["IN", "US"]
    with pytest.raises(ValidationError):
        ProjectSecurityUpdate(
            country_mode="allowlist",
            allowed_countries=[],
            quota_preset="strict",
            messages_per_minute=6,
            messages_per_session_day=60,
            messages_per_project_day=1000,
        )


def test_sdk_tokens_are_typed() -> None:
    token = create_sdk_token({"project_id": str(uuid.uuid4())}, token_type="sdk_session", expires_minutes=5)
    assert decode_sdk_token(token, token_type="sdk_session")["project_id"]
    with pytest.raises(jwt.InvalidTokenError):
        decode_sdk_token(token, token_type="sdk_challenge")


def test_security_migration_forces_rls_and_never_disables_it() -> None:
    sql = (Path(__file__).parents[1] / "sql" / "security_hardening_v1.sql").read_text()
    assert "FORCE ROW LEVEL SECURITY" in sql
    assert "NOBYPASSRLS" in sql
    assert "SET LOCAL row_security = off" not in sql
    assert "project_permissions" in sql
    assert "workspace_invitations" in sql
    assert "is_org_member" in sql
    assert "can_accept_invited_grant" in sql
    assert "has_pending_project_invitation" in sql
    assert "can_bootstrap_creator_grant" in sql


@pytest.mark.asyncio
async def test_chunked_request_without_content_length_is_bounded() -> None:
    async def oversized_body():
        yield b"x" * (17 * 1024)

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        response = await client.post(
            "/api/v1/sdk/chat",
            content=oversized_body(),
            headers={"content-type": "application/json"},
        )

    assert response.status_code == 413
