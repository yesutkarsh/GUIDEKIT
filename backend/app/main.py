"""FastAPI application factory for the GuideKit backend.

The app is deliberately lazy about the database: importing or constructing it
never opens a connection. The async engine is created on first use (see
:mod:`app.db.session`), so the app boots and serves ``/health`` without a
configured ``DATABASE_URL``.
"""

from __future__ import annotations

import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from urllib.parse import urljoin

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from app.api.v1.router import api_router
from app.core.config import settings
from app.db.session import get_engine, get_runtime_engine

logger = logging.getLogger("guidekit")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Application lifecycle: release the engine pool on shutdown."""
    yield
    engine = get_engine()
    await engine.dispose()
    runtime_engine = get_runtime_engine()
    if runtime_engine is not engine:
        await runtime_engine.dispose()


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description="GuideKit Phase 1: database foundation, unified auth, device-code IDE login, project/key provisioning.",
        lifespan=lifespan,
        debug=settings.debug,
        docs_url=None if settings.environment in {"staging", "production"} else "/docs",
        redoc_url=None if settings.environment in {"staging", "production"} else "/redoc",
        openapi_url=None if settings.environment in {"staging", "production"} else "/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(api_router, prefix=settings.api_v1_prefix)

    @app.middleware("http")
    async def reject_oversized_requests(request: Request, call_next):
        """Bound the actual request stream before JSON or multipart parsing."""
        if request.method in {"POST", "PUT", "PATCH"}:
            path = request.url.path
            maximum = 1 * 1024 * 1024
            if path.endswith("/knowledge/upload"):
                maximum = 11 * 1024 * 1024
            elif path.endswith("/knowledge/upload-json"):
                maximum = 14 * 1024 * 1024
            elif path.endswith("/workflows/sync") or path.endswith("/knowledge/sync"):
                maximum = 5 * 1024 * 1024
            elif path.endswith("/sdk/chat"):
                maximum = 16 * 1024
            elif path.endswith("/sdk/heal") or path.endswith("/sdk/events"):
                maximum = 256 * 1024
            raw_length = request.headers.get("content-length")
            if raw_length:
                try:
                    too_large = int(raw_length) > maximum
                except ValueError:
                    too_large = True
                if too_large:
                    return JSONResponse(
                        status_code=413,
                        content={"detail": "Request body is too large"},
                    )
            body = bytearray()
            async for chunk in request.stream():
                body.extend(chunk)
                if len(body) > maximum:
                    return JSONResponse(
                        status_code=413,
                        content={"detail": "Request body is too large"},
                    )
            # Starlette reuses this cached body when FastAPI later parses JSON
            # or multipart content. This also covers chunked requests and
            # clients that lie about Content-Length.
            request._body = bytes(body)
        return await call_next(request)

    @app.get("/health", tags=["health"], summary="Liveness probe (no database access)")
    async def health() -> dict[str, str]:
        return {"status": "ok", "service": settings.app_name, "environment": settings.environment}

    @app.get("/sdk/guidekit-sdk.js", tags=["sdk"], summary="Serve GuideKit Universal Web SDK bundle")
    async def serve_sdk() -> Response:
        sdk_headers = {
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "public, max-age=3600",
        }
        sdk_service_url = os.environ.get("SDK_URL", "").strip()
        if sdk_service_url:
            base = f"{sdk_service_url.rstrip('/')}/"
            try:
                async with httpx.AsyncClient(timeout=5.0) as client:
                    for rel_path in ("guidekit-sdk.iife.js", "dist/guidekit-sdk.iife.js"):
                        upstream = await client.get(urljoin(base, rel_path))
                        if upstream.status_code == 200 and upstream.text:
                            return Response(
                                content=upstream.text,
                                media_type="application/javascript",
                                headers=sdk_headers,
                            )
            except httpx.HTTPError:
                logger.warning("Failed fetching SDK bundle from SDK_URL; trying local fallback.")

        # Local development fallback when running without the internal SDK service
        candidates = [
            Path(__file__).resolve().parents[2] / "sdk" / "dist" / "guidekit-sdk.iife.js",
            Path(__file__).resolve().parents[2] / "frontend" / "public" / "sdk" / "guidekit-sdk.js",
        ]
        for p in candidates:
            if p.exists():
                content = p.read_text(encoding="utf-8")
                return Response(
                    content=content,
                    media_type="application/javascript",
                    headers=sdk_headers,
                )
        return Response(
            content="/* GuideKit SDK bundle not found. Run npm run build in sdk/ */",
            media_type="application/javascript",
            status_code=404,
            headers={"Access-Control-Allow-Origin": "*"},
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return JSONResponse(status_code=422, content={"detail": exc.errors()})

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    return app


app = create_app()
