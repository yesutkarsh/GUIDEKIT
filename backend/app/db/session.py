"""Database engine and session factories for Neon Serverless PostgreSQL.

Design notes
------------
* A single lazily-created :class:`~sqlalchemy.ext.asyncio.AsyncEngine` is shared
  by the whole app (created on first use, so importing the app never opens a
  connection).
* Two least-privileged session providers are exposed:

  * :func:`get_db` — plain session. Used for signup/login and anything that only
    touches non-RLS tables (``developers``, ``organizations``, ``org_members``,
    ``developer_sessions``, ``device_auth_requests``).
  * :func:`get_developer_db` — dashboard/extension session. It sets
    ``SET LOCAL app.current_developer_id`` so Postgres Row-Level Security
    (see ``schema_v2.sql`` section 10) scopes every query to the developer's
    own tenancy automatically.
  * :func:`get_service_db` — SDK/runtime session using a separate NOBYPASSRLS
    login. Runtime code must set ``app.current_project_id`` before tenant data
    is read. Row security is never disabled by application code.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from functools import lru_cache
from inspect import isawaitable

from sqlalchemy import event, text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import Session

from app.core.config import settings

# GUC set per-request so the schema's RLS policies can identify the caller.
_RLS_DEVELOPER_GUC = "app.current_developer_id"
_RLS_PROJECT_GUC = "app.current_project_id"


@lru_cache
def get_engine() -> AsyncEngine:
    """Return the shared async engine, creating it on first use."""
    if not settings.database_url:
        raise RuntimeError(
            "DATABASE_URL is not configured. Copy .env.example to .env and set it."
        )
    return create_async_engine(
        settings.database_url,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_pre_ping=settings.db_pool_pre_ping,
        echo=settings.debug,
    )


@lru_cache
def get_runtime_engine() -> AsyncEngine:
    return create_async_engine(
        settings.effective_runtime_database_url,
        pool_size=settings.db_pool_size,
        max_overflow=settings.db_max_overflow,
        pool_pre_ping=settings.db_pool_pre_ping,
        echo=settings.debug,
    )


async_session_factory = async_sessionmaker(
    get_engine(),
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)

runtime_session_factory = async_sessionmaker(
    get_runtime_engine(),
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


@event.listens_for(Session, "after_begin")
def _restore_rls_context(session: Session, transaction: object, connection: object) -> None:
    """Reapply request context whenever endpoint code starts a new transaction."""
    developer_id = session.info.get("rls_developer_id")
    project_id = session.info.get("rls_project_id")
    if developer_id:
        connection.execute(
            text("SELECT set_config(:guc, :id, true)"),
            {"guc": _RLS_DEVELOPER_GUC, "id": str(developer_id)},
        )
    if project_id:
        connection.execute(
            text("SELECT set_config(:guc, :id, true)"),
            {"guc": _RLS_PROJECT_GUC, "id": str(project_id)},
        )


async def get_db() -> AsyncIterator[AsyncSession]:
    """Yield a plain async session (transaction rolled back on error)."""
    async with async_session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


async def set_local_developer(session: AsyncSession, developer_id: uuid.UUID | str) -> None:
    """Scope the current transaction to ``developer_id`` for RLS.

    Equivalent to ``SET LOCAL app.current_developer_id = '<id>'``.
    """
    session.info["rls_developer_id"] = str(developer_id)
    result = await session.execute(
        text("SELECT set_config(:guc, :id, true)"),
        {"guc": _RLS_DEVELOPER_GUC, "id": str(developer_id)},
    )
    # AsyncSession.execute() returns a synchronous SQLAlchemy Result wrapper.
    maybe_awaitable = result.close()
    if isawaitable(maybe_awaitable):
        await maybe_awaitable


async def set_local_project(session: AsyncSession, project_id: uuid.UUID | str) -> None:
    """Scope the current runtime transaction to one project for RLS."""
    session.info["rls_project_id"] = str(project_id)
    result = await session.execute(
        text("SELECT set_config(:guc, :id, true)"),
        {"guc": _RLS_PROJECT_GUC, "id": str(project_id)},
    )
    maybe_awaitable = result.close()
    if isawaitable(maybe_awaitable):
        await maybe_awaitable


async def get_developer_db() -> AsyncIterator[AsyncSession]:
    """Yield a session whose transaction has no RLS context yet.

    The caller (an auth dependency) is expected to call
    :func:`set_local_developer` once the developer has been resolved.
    """
    async with async_session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


async def get_service_db() -> AsyncIterator[AsyncSession]:
    """Yield a NOBYPASSRLS runtime session; callers must set project context."""
    async with runtime_session_factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
