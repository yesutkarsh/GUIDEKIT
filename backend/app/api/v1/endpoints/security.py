"""Workspace invitations, project grants and owner-configured runtime policy."""

from __future__ import annotations

import secrets
import uuid
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.access import (
    assert_delegation_subset,
    get_project_capabilities,
    require_org_manager,
    require_project_permission,
)
from app.core.config import settings
from app.core.deps import CurrentDeveloper
from app.core.security import sha256_hex
from app.core.utils import utcnow
from app.db.session import get_db
from app.models.identity import Developer, MemberRole, OrgMember
from app.models.security import (
    ProjectPermission,
    ProjectSecuritySettings,
    SecurityAuditEvent,
    WorkspaceInvitation,
)
from app.schemas.security import (
    InvitationAccept,
    InvitationCreate,
    InvitationOut,
    ProjectAccessOut,
    ProjectCapabilities,
    ProjectMemberOut,
    ProjectPermissionUpdate,
    ProjectSecurityOut,
    ProjectSecurityUpdate,
)

router = APIRouter(tags=["security"])
DbSession = Annotated[AsyncSession, Depends(get_db)]


def _permission_dict(payload: ProjectPermissionUpdate) -> dict[str, bool]:
    return payload.model_dump()


def _grant_capabilities(grant: ProjectPermission) -> ProjectCapabilities:
    return ProjectCapabilities(
        can_view=grant.can_view,
        can_edit=grant.can_edit,
        can_publish=grant.can_publish,
        can_manage_runtime=grant.can_manage_runtime,
        can_manage_access=grant.can_manage_access,
        can_delete=grant.can_delete,
    )


def _audit(
    db: AsyncSession,
    *,
    action: str,
    actor_id: uuid.UUID,
    org_id: uuid.UUID | None = None,
    project_id: uuid.UUID | None = None,
    target_type: str | None = None,
    target_id: str | None = None,
    details: dict | None = None,
    request: Request | None = None,
) -> None:
    db.add(
        SecurityAuditEvent(
            org_id=org_id,
            project_id=project_id,
            actor_developer_id=actor_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            details=details or {},
            request_id=request.headers.get("x-request-id") if request else None,
        )
    )


@router.get("/projects/{project_id}/access", response_model=ProjectAccessOut)
async def get_project_access(
    project_id: uuid.UUID, developer: CurrentDeveloper, db: DbSession
) -> ProjectAccessOut:
    project, current = await require_project_permission(db, developer.id, project_id, "can_view")
    if not current.can_manage_access and not current.is_workspace_owner:
        return ProjectAccessOut(current_user=current, members=[])

    memberships = (
        await db.execute(
            select(OrgMember, Developer)
            .join(Developer, Developer.id == OrgMember.developer_id)
            .where(OrgMember.org_id == project.org_id)
            .order_by(Developer.email)
        )
    ).all()
    members: list[ProjectMemberOut] = []
    for membership, person in memberships:
        capabilities = await get_project_capabilities(db, person.id, project)
        if not capabilities.can_view and membership.role != MemberRole.OWNER.value:
            continue
        members.append(
            ProjectMemberOut(
                developer_id=person.id,
                email=person.email,
                display_name=person.display_name,
                workspace_role=membership.role,
                capabilities=capabilities,
            )
        )
    return ProjectAccessOut(current_user=current, members=members)


@router.put("/projects/{project_id}/members/{member_id}", response_model=ProjectMemberOut)
async def set_project_member_permissions(
    project_id: uuid.UUID,
    member_id: uuid.UUID,
    payload: ProjectPermissionUpdate,
    request: Request,
    developer: CurrentDeveloper,
    db: DbSession,
) -> ProjectMemberOut:
    project, actor = await require_project_permission(db, developer.id, project_id, "can_manage_access")
    assert_delegation_subset(actor, payload)
    membership = await db.scalar(
        select(OrgMember).where(
            OrgMember.org_id == project.org_id,
            OrgMember.developer_id == member_id,
        )
    )
    person = await db.get(Developer, member_id)
    if membership is None or person is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workspace member not found")
    if membership.role == MemberRole.OWNER.value:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Owner access cannot be changed")

    grant = await db.scalar(
        select(ProjectPermission).where(
            ProjectPermission.project_id == project_id,
            ProjectPermission.developer_id == member_id,
        )
    )
    if grant is None:
        grant = ProjectPermission(project_id=project_id, developer_id=member_id, granted_by=developer.id)
        db.add(grant)
    for name, value in _permission_dict(payload).items():
        setattr(grant, name, value)
    grant.granted_by = developer.id
    _audit(
        db,
        action="project.permissions.updated",
        actor_id=developer.id,
        org_id=project.org_id,
        project_id=project_id,
        target_type="developer",
        target_id=str(member_id),
        details=_permission_dict(payload),
        request=request,
    )
    await db.commit()
    await db.refresh(grant)
    return ProjectMemberOut(
        developer_id=person.id,
        email=person.email,
        display_name=person.display_name,
        workspace_role=membership.role,
        capabilities=_grant_capabilities(grant),
    )


@router.delete("/projects/{project_id}/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_project_member(
    project_id: uuid.UUID,
    member_id: uuid.UUID,
    request: Request,
    developer: CurrentDeveloper,
    db: DbSession,
) -> None:
    project, _ = await require_project_permission(db, developer.id, project_id, "can_manage_access")
    membership = await db.scalar(
        select(OrgMember).where(OrgMember.org_id == project.org_id, OrgMember.developer_id == member_id)
    )
    if membership and membership.role == MemberRole.OWNER.value:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Owner access cannot be removed")
    grant = await db.scalar(
        select(ProjectPermission).where(
            ProjectPermission.project_id == project_id,
            ProjectPermission.developer_id == member_id,
        )
    )
    if grant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project member not found")
    await db.delete(grant)
    _audit(
        db,
        action="project.member.removed",
        actor_id=developer.id,
        org_id=project.org_id,
        project_id=project_id,
        target_type="developer",
        target_id=str(member_id),
        request=request,
    )
    await db.commit()


@router.post("/orgs/{org_id}/invitations", response_model=InvitationOut, status_code=201)
async def create_invitation(
    org_id: uuid.UUID,
    payload: InvitationCreate,
    request: Request,
    developer: CurrentDeveloper,
    db: DbSession,
) -> InvitationOut:
    if payload.project_id:
        project, actor = await require_project_permission(
            db, developer.id, payload.project_id, "can_manage_access"
        )
        if project.org_id != org_id:
            raise HTTPException(status_code=404, detail="Project not found")
        assert_delegation_subset(actor, payload.permissions)
    else:
        await require_org_manager(db, org_id, developer.id)

    raw_token = secrets.token_urlsafe(48)
    row = WorkspaceInvitation(
        org_id=org_id,
        project_id=payload.project_id,
        email_normalized=str(payload.email).strip().lower(),
        token_hash=sha256_hex(raw_token),
        permissions=_permission_dict(payload.permissions),
        invited_by=developer.id,
        expires_at=utcnow() + timedelta(days=7),
    )
    db.add(row)
    await db.flush()
    _audit(
        db,
        action="workspace.invitation.created",
        actor_id=developer.id,
        org_id=org_id,
        project_id=payload.project_id,
        target_type="email",
        target_id=row.email_normalized,
        details={"permissions": row.permissions},
        request=request,
    )
    await db.commit()
    return InvitationOut(
        id=row.id,
        org_id=row.org_id,
        project_id=row.project_id,
        email=row.email_normalized,
        permissions=ProjectPermissionUpdate(**row.permissions),
        invite_url=f"{settings.dashboard_url.rstrip('/')}/invite/accept#{raw_token}",
        created_at=row.created_at,
        expires_at=row.expires_at,
        accepted_at=row.accepted_at,
        revoked_at=row.revoked_at,
    )


@router.get("/orgs/{org_id}/invitations", response_model=list[InvitationOut])
async def list_invitations(
    org_id: uuid.UUID,
    developer: CurrentDeveloper,
    db: DbSession,
    project_id: Annotated[uuid.UUID | None, Query()] = None,
) -> list[InvitationOut]:
    if project_id is None:
        await require_org_manager(db, org_id, developer.id)
    else:
        project, _ = await require_project_permission(
            db, developer.id, project_id, "can_manage_access"
        )
        if project.org_id != org_id:
            raise HTTPException(status_code=404, detail="Project not found")
    filters = [WorkspaceInvitation.org_id == org_id]
    if project_id is not None:
        filters.append(WorkspaceInvitation.project_id == project_id)
    rows = (
        await db.execute(
            select(WorkspaceInvitation)
            .where(*filters)
            .order_by(WorkspaceInvitation.created_at.desc())
        )
    ).scalars().all()
    return [
        InvitationOut(
            id=row.id,
            org_id=row.org_id,
            project_id=row.project_id,
            email=row.email_normalized,
            permissions=ProjectPermissionUpdate(**row.permissions),
            created_at=row.created_at,
            expires_at=row.expires_at,
            accepted_at=row.accepted_at,
            revoked_at=row.revoked_at,
        )
        for row in rows
    ]


@router.delete("/orgs/{org_id}/invitations/{invitation_id}", status_code=204)
async def revoke_invitation(
    org_id: uuid.UUID,
    invitation_id: uuid.UUID,
    request: Request,
    developer: CurrentDeveloper,
    db: DbSession,
) -> None:
    row = await db.get(WorkspaceInvitation, invitation_id)
    if row is None or row.org_id != org_id:
        raise HTTPException(status_code=404, detail="Invitation not found")
    if row.project_id is None:
        await require_org_manager(db, org_id, developer.id)
    else:
        project, _ = await require_project_permission(
            db, developer.id, row.project_id, "can_manage_access"
        )
        if project.org_id != org_id:
            raise HTTPException(status_code=404, detail="Invitation not found")
    row.revoked_at = utcnow()
    _audit(
        db,
        action="workspace.invitation.revoked",
        actor_id=developer.id,
        org_id=org_id,
        target_type="invitation",
        target_id=str(invitation_id),
        request=request,
    )
    await db.commit()


@router.post("/invitations/accept", response_model=ProjectCapabilities)
async def accept_invitation(
    payload: InvitationAccept,
    request: Request,
    developer: CurrentDeveloper,
    db: DbSession,
) -> ProjectCapabilities:
    row = await db.scalar(
        select(WorkspaceInvitation)
        .where(WorkspaceInvitation.token_hash == sha256_hex(payload.token))
        .with_for_update()
    )
    if row is None or row.revoked_at or row.accepted_at or row.expires_at <= utcnow():
        raise HTTPException(status_code=410, detail="Invitation is invalid, expired, or already used")
    if row.email_normalized != developer.email.strip().lower():
        raise HTTPException(status_code=403, detail="Sign in with the email address this invitation was sent to")

    membership = await db.scalar(
        select(OrgMember).where(
            OrgMember.org_id == row.org_id,
            OrgMember.developer_id == developer.id,
        )
    )
    if membership is None:
        db.add(OrgMember(org_id=row.org_id, developer_id=developer.id, role=MemberRole.MEMBER.value))

    capabilities = ProjectCapabilities()
    if row.project_id:
        grant = await db.scalar(
            select(ProjectPermission).where(
                ProjectPermission.project_id == row.project_id,
                ProjectPermission.developer_id == developer.id,
            )
        )
        if grant is None:
            grant = ProjectPermission(
                project_id=row.project_id,
                developer_id=developer.id,
                granted_by=row.invited_by,
            )
            db.add(grant)
        for name, value in row.permissions.items():
            setattr(grant, name, bool(value))
        capabilities = _grant_capabilities(grant)

    # The RLS WITH CHECK intentionally requires the invitation to still be
    # pending while its exact grant is written. Flush the grant before marking
    # the one-time invitation accepted.
    await db.flush()
    row.accepted_by = developer.id
    row.accepted_at = utcnow()
    _audit(
        db,
        action="workspace.invitation.accepted",
        actor_id=developer.id,
        org_id=row.org_id,
        project_id=row.project_id,
        target_type="invitation",
        target_id=str(row.id),
        request=request,
    )
    await db.commit()
    return capabilities


@router.get("/projects/{project_id}/security", response_model=ProjectSecurityOut)
async def get_project_security(
    project_id: uuid.UUID, developer: CurrentDeveloper, db: DbSession
) -> ProjectSecurityOut:
    await require_project_permission(db, developer.id, project_id, "can_view")
    row = await db.get(ProjectSecuritySettings, project_id)
    if row is None:
        return ProjectSecurityOut(
            country_mode="worldwide",
            allowed_countries=[],
            quota_preset=None,
            messages_per_minute=None,
            messages_per_session_day=None,
            messages_per_project_day=None,
            configured=False,
            configured_at=None,
        )
    return ProjectSecurityOut(
        country_mode=row.country_mode,
        allowed_countries=list(row.allowed_countries or []),
        quota_preset=row.quota_preset,
        messages_per_minute=row.messages_per_minute,
        messages_per_session_day=row.messages_per_session_day,
        messages_per_project_day=row.messages_per_project_day,
        configured=bool(row.quota_preset),
        configured_at=row.configured_at,
    )


@router.put("/projects/{project_id}/security", response_model=ProjectSecurityOut)
async def update_project_security(
    project_id: uuid.UUID,
    payload: ProjectSecurityUpdate,
    request: Request,
    developer: CurrentDeveloper,
    db: DbSession,
) -> ProjectSecurityOut:
    project, _ = await require_project_permission(db, developer.id, project_id, "can_manage_runtime")
    values = payload.model_dump()
    if payload.quota_preset == "strict":
        values.update(messages_per_minute=6, messages_per_session_day=60, messages_per_project_day=1000)
    elif payload.quota_preset == "balanced":
        values.update(messages_per_minute=12, messages_per_session_day=200, messages_per_project_day=5000)
    values["messages_per_project_day"] = min(
        values["messages_per_project_day"], settings.emergency_project_daily_limit
    )

    row = await db.get(ProjectSecuritySettings, project_id)
    if row is None:
        row = ProjectSecuritySettings(project_id=project_id)
        db.add(row)
    for name, value in values.items():
        setattr(row, name, value)
    row.configured_by = developer.id
    row.configured_at = utcnow()
    _audit(
        db,
        action="project.security.updated",
        actor_id=developer.id,
        org_id=project.org_id,
        project_id=project_id,
        details={key: value for key, value in values.items() if key != "allowed_countries"} | {
            "allowed_countries": values["allowed_countries"]
        },
        request=request,
    )
    await db.commit()
    return ProjectSecurityOut(
        country_mode=row.country_mode,
        allowed_countries=list(row.allowed_countries or []),
        quota_preset=row.quota_preset,
        messages_per_minute=row.messages_per_minute,
        messages_per_session_day=row.messages_per_session_day,
        messages_per_project_day=row.messages_per_project_day,
        configured=True,
        configured_at=row.configured_at,
    )
