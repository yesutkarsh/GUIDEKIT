"""Authorization, invitation, runtime-policy and security-audit models."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base


class ProjectPermission(Base):
    __tablename__ = "project_permissions"
    __table_args__ = (
        UniqueConstraint("project_id", "developer_id", name="project_permissions_project_developer_uq"),
        Index("project_permissions_developer_idx", "developer_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, server_default=func.gen_random_uuid())
    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False
    )
    developer_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("developers.id", ondelete="CASCADE"), nullable=False
    )
    can_view: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    can_edit: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    can_publish: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    can_manage_runtime: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    can_manage_access: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    can_delete: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default="false")
    granted_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("developers.id"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class WorkspaceInvitation(Base):
    __tablename__ = "workspace_invitations"
    __table_args__ = (
        Index("workspace_invitations_org_idx", "org_id", "created_at"),
        Index("workspace_invitations_email_idx", "email_normalized"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, server_default=func.gen_random_uuid())
    org_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False
    )
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("projects.id", ondelete="CASCADE")
    )
    email_normalized: Mapped[str] = mapped_column(Text, nullable=False)
    token_hash: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    permissions: Mapped[dict] = mapped_column(JSONB, nullable=False, server_default="{}")
    invited_by: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("developers.id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    accepted_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("developers.id"))
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ProjectSecuritySettings(Base):
    __tablename__ = "project_security_settings"

    project_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("projects.id", ondelete="CASCADE"), primary_key=True
    )
    country_mode: Mapped[str] = mapped_column(Text, nullable=False, server_default="worldwide")
    allowed_countries: Mapped[list] = mapped_column(JSONB, nullable=False, server_default="[]")
    quota_preset: Mapped[str | None] = mapped_column(Text)
    messages_per_minute: Mapped[int | None] = mapped_column(Integer)
    messages_per_session_day: Mapped[int | None] = mapped_column(Integer)
    messages_per_project_day: Mapped[int | None] = mapped_column(Integer)
    configured_by: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("developers.id"))
    configured_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now(), onupdate=func.now()
    )


class RateLimitWindow(Base):
    __tablename__ = "rate_limit_windows"
    __table_args__ = (Index("rate_limit_windows_expires_idx", "expires_at"),)

    bucket_hash: Mapped[str] = mapped_column(Text, primary_key=True)
    window_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    count: Mapped[int] = mapped_column(Integer, nullable=False, server_default="0")
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class SecurityAuditEvent(Base):
    __tablename__ = "security_audit_events"
    __table_args__ = (
        Index("security_audit_events_org_idx", "org_id", "created_at"),
        Index("security_audit_events_project_idx", "project_id", "created_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, server_default=func.gen_random_uuid())
    org_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("organizations.id", ondelete="CASCADE"))
    project_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("projects.id", ondelete="CASCADE"))
    actor_developer_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("developers.id"))
    action: Mapped[str] = mapped_column(Text, nullable=False)
    target_type: Mapped[str | None] = mapped_column(Text)
    target_id: Mapped[str | None] = mapped_column(Text)
    details: Mapped[dict] = mapped_column(JSONB, nullable=False, server_default="{}")
    request_id: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
