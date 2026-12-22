"""Tests for py_common.env standardized environment loading and fail-fast prod validation."""

from __future__ import annotations

import os
from pathlib import Path

import pytest

from py_common.env import (
    ImproperlyConfigured,
    build_database_config,
    env_bool,
    env_list,
    get_django_env,
    load_service_dotenv,
    validate_production_settings,
)


def test_dotenv_does_not_override_existing_env_vars(tmp_path: Path, monkeypatch):
    env_file = tmp_path / ".env"
    env_file.write_text("SAMPLE_DOCKER_VAR=from_dotenv\nONLY_IN_DOTENV=hello\n", encoding="utf-8")

    monkeypatch.setenv("DJANGO_ENV", "development")
    monkeypatch.setenv("SAMPLE_DOCKER_VAR", "from_docker")
    monkeypatch.delenv("ONLY_IN_DOTENV", raising=False)

    loaded = load_service_dotenv(tmp_path)
    assert loaded is True
    assert os.environ["SAMPLE_DOCKER_VAR"] == "from_docker"
    assert os.environ["ONLY_IN_DOTENV"] == "hello"


def test_dotenv_is_skipped_in_production(tmp_path: Path, monkeypatch):
    env_file = tmp_path / ".env"
    env_file.write_text("SHOULD_NOT_LOAD=true\n", encoding="utf-8")

    monkeypatch.setenv("DJANGO_ENV", "production")
    monkeypatch.delenv("SHOULD_NOT_LOAD", raising=False)

    loaded = load_service_dotenv(tmp_path)
    assert loaded is False
    assert "SHOULD_NOT_LOAD" not in os.environ


def test_get_django_env_resolution(monkeypatch):
    monkeypatch.setenv("DJANGO_ENV", "production")
    assert get_django_env() == "production"

    monkeypatch.setenv("DJANGO_ENV", "development")
    assert get_django_env() == "development"

    monkeypatch.setenv("DJANGO_ENV", "test")
    assert get_django_env() == "test"


def test_validate_production_settings_fails_fast_on_placeholders():
    with pytest.raises(ImproperlyConfigured) as exc_info:
        validate_production_settings(
            service_name="user-service",
            secret_key="change-me-local-user-django-secret",
            allowed_hosts=["*"],
            jwt_secret_key="short",
            internal_service_key="change-me-internal",
            database_config={"ENGINE": "django.db.backends.postgresql", "PASSWORD": "change-me-db"},
        )

    msg = str(exc_info.value)
    assert "DJANGO_SECRET_KEY" in msg
    assert "DJANGO_ALLOWED_HOSTS" in msg
    assert "JWT_SECRET_KEY" in msg
    assert "INTERNAL_SERVICE_KEY" in msg
    assert "DB_PASSWORD" in msg


def test_validate_production_settings_passes_with_strong_secrets():
    validate_production_settings(
        service_name="user-service",
        secret_key="s3cure-r4ndom-pr0duction-django-key-0123456789abcdef",
        allowed_hosts=["api.clothes.ec", "user-service"],
        jwt_secret_key="jwt-pr0duction-signing-key-0123456789abcdef012345",
        internal_service_key="internal-hmac-pr0duction-key-0123456789",
        database_config={
            "ENGINE": "django.db.backends.postgresql",
            "PASSWORD": "StrongPgPassword!2026#Prod",
        },
    )


def test_build_database_config_and_parsers(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("DB_ENGINE", "django.db.backends.postgresql")
    monkeypatch.setenv("DB_HOST", "postgres")
    monkeypatch.setenv("DB_USER", "user_user")
    monkeypatch.setenv("DB_PASSWORD", "pw")
    monkeypatch.setenv("DB_NAME", "user_db")

    pg_cfg = build_database_config(tmp_path, "user_db", "db_user.sqlite3", force_sqlite=False)
    assert pg_cfg["default"]["ENGINE"] == "django.db.backends.postgresql"
    assert pg_cfg["default"]["NAME"] == "user_db"

    sqlite_cfg = build_database_config(tmp_path, "user_db", "db_user.sqlite3", force_sqlite=True)
    assert sqlite_cfg["default"]["ENGINE"] == "django.db.backends.sqlite3"

    monkeypatch.setenv("TEST_FLAG", "yes")
    assert env_bool("TEST_FLAG", False) is True
    monkeypatch.setenv("TEST_LIST", "a, b , c")
    assert env_list("TEST_LIST") == ["a", "b", "c"]
