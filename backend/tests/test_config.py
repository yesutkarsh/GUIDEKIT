"""Tests for application settings loading and validation."""

from __future__ import annotations

import pytest
from app.core.config import Settings
from pydantic import ValidationError


def _hardened_production_settings() -> dict[str, object]:
    return {
        "secret_key": "a" * 64,
        "rate_limit_pepper": "b" * 64,
        "turnstile_secret_key": "turnstile-secret",
        "turnstile_site_key": "turnstile-site",
        "runtime_database_url": "postgresql+psycopg://runtime:pass@db/guidekit",
        "r2_endpoint_url": "https://example.r2.cloudflarestorage.com",
        "r2_access_key_id": "r2-key",
        "r2_secret_access_key": "r2-secret",
        "trusted_edge_only": True,
    }


def test_defaults_are_safe() -> None:
    settings = Settings()
    assert settings.environment == "development"
    assert settings.api_v1_prefix == "/api/v1"
    assert settings.access_token_expire_minutes == 15


def test_cors_origins_split_from_comma_string() -> None:
    settings = Settings(cors_origins="https://a.example, https://b.example")
    assert settings.cors_origins == ["https://a.example", "https://b.example"]


def test_cors_origins_accepts_list() -> None:
    settings = Settings(cors_origins=["https://a.example"])
    assert settings.cors_origins == ["https://a.example"]


def test_environment_is_normalized_to_lowercase() -> None:
    settings = Settings(environment="  PRODUCTION ", **_hardened_production_settings())
    assert settings.environment == "production"


def test_production_rejects_insecure_default_secret() -> None:
    with pytest.raises(ValidationError):
        Settings(environment="production", secret_key="change-me-to-a-long-random-secret")


def test_production_accepts_strong_secret() -> None:
    settings = Settings(environment="production", **_hardened_production_settings())
    assert settings.is_production is True


def test_production_rejects_missing_hardening_services() -> None:
    with pytest.raises(ValidationError):
        Settings(environment="production", secret_key="a" * 64)
