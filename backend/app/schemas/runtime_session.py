"""Anonymous SDK challenge and session schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field


class ChallengeTicketOut(BaseModel):
    ticket: str
    expires_at: datetime
    turnstile_site_key: str | None


class SDKSessionCreate(BaseModel):
    ticket: str = Field(min_length=32, max_length=2048)
    turnstile_token: str = Field(min_length=3, max_length=4096)


class SDKSessionOut(BaseModel):
    session_token: str
    expires_at: datetime

