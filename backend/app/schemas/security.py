"""Public schemas for project access, invitations and runtime security settings."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class ProjectCapabilities(BaseModel):
    can_view: bool = False
    can_edit: bool = False
    can_publish: bool = False
    can_manage_runtime: bool = False
    can_manage_access: bool = False
    can_delete: bool = False
    is_workspace_owner: bool = False


class ProjectPermissionUpdate(BaseModel):
    can_view: bool = True
    can_edit: bool = False
    can_publish: bool = False
    can_manage_runtime: bool = False
    can_manage_access: bool = False
    can_delete: bool = False

    @model_validator(mode="after")
    def require_view_for_other_permissions(self) -> ProjectPermissionUpdate:
        if not self.can_view and any(
            (self.can_edit, self.can_publish, self.can_manage_runtime, self.can_manage_access, self.can_delete)
        ):
            raise ValueError("View permission is required for every other project permission")
        return self


class ProjectMemberOut(BaseModel):
    developer_id: uuid.UUID
    email: EmailStr
    display_name: str | None
    workspace_role: str
    capabilities: ProjectCapabilities


class ProjectAccessOut(BaseModel):
    current_user: ProjectCapabilities
    members: list[ProjectMemberOut]


class InvitationCreate(BaseModel):
    email: EmailStr
    project_id: uuid.UUID | None = None
    permissions: ProjectPermissionUpdate = Field(default_factory=ProjectPermissionUpdate)


class InvitationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    org_id: uuid.UUID
    project_id: uuid.UUID | None
    email: EmailStr
    permissions: ProjectPermissionUpdate
    invite_url: str | None = None
    created_at: datetime
    expires_at: datetime
    accepted_at: datetime | None
    revoked_at: datetime | None


class InvitationAccept(BaseModel):
    token: str = Field(min_length=32, max_length=512)


class ProjectSecurityUpdate(BaseModel):
    country_mode: Literal["worldwide", "allowlist"] = "worldwide"
    allowed_countries: list[str] = Field(default_factory=list, max_length=250)
    quota_preset: Literal["strict", "balanced", "custom"]
    messages_per_minute: int = Field(ge=1, le=30)
    messages_per_session_day: int = Field(ge=10, le=1000)
    messages_per_project_day: int = Field(ge=100, le=50_000)

    @model_validator(mode="after")
    def validate_country_policy(self) -> ProjectSecurityUpdate:
        normalized = sorted({country.strip().upper() for country in self.allowed_countries if country.strip()})
        if any(len(country) != 2 or not country.isalpha() for country in normalized):
            raise ValueError("Countries must use two-letter ISO country codes")
        if self.country_mode == "allowlist" and not normalized:
            raise ValueError("Select at least one country when allowlist mode is enabled")
        self.allowed_countries = normalized
        return self


class ProjectSecurityOut(BaseModel):
    country_mode: Literal["worldwide", "allowlist"]
    allowed_countries: list[str]
    quota_preset: str | None
    messages_per_minute: int | None
    messages_per_session_day: int | None
    messages_per_project_day: int | None
    configured: bool
    configured_at: datetime | None

