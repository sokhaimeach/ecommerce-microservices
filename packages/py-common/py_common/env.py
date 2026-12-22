"""Standardized environment loading and production validation helpers for ec-monorepo."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from typing import Any, Dict, List, Sequence

try:
    from django.core.exceptions import ImproperlyConfigured
except Exception:  # pragma: no cover

    class ImproperlyConfigured(RuntimeError):  # type: ignore[no-redef]
        """Fallback exception when Django is not installed."""


_PLACEHOLDER_MARKERS = (
    "change-me",
    "insecure",
    "replace-in-production",
    "dev-secret",
    "django-insecure",
    "changeme",
)


def is_test_mode() -> bool:
    """Return True when running under pytest, manage.py test, or TESTING=True."""
    django_env = os.environ.get("DJANGO_ENV", "").strip().lower()
    if django_env in ("test", "testing"):
        return True
    return (
        "test" in sys.argv
        or "pytest" in sys.modules
        or os.environ.get("TESTING", "").strip().lower() in ("true", "1", "yes")
    )


def get_django_env() -> str:
    """Resolve active runtime environment: 'production', 'test', or 'development'."""
    raw = os.environ.get("DJANGO_ENV", "").strip().lower()
    if raw in ("prod", "production"):
        return "production"
    if raw in ("test", "testing"):
        return "test"
    if raw in ("dev", "development", "local"):
        return "development"
    if is_test_mode():
        return "test"
    return "development"


def load_service_dotenv(base_dir: Path) -> bool:
    """Load an optional local service .env file without overriding injected env vars.

    Rules:
    - Never loads .env files in production (DJANGO_ENV=production).
    - Never loads .env files during automated test runs.
    - Never walks parent directories; only inspects base_dir/.env and base_dir/.env.local.
    - Always uses override=False so Docker Compose / Kubernetes / shell env vars win.
    """
    if get_django_env() in ("production", "test"):
        return False

    try:
        from dotenv import load_dotenv
    except Exception:  # pragma: no cover
        return False

    loaded = False
    for filename in (".env", ".env.local"):
        candidate = base_dir / filename
        if candidate.is_file():
            load_dotenv(candidate, override=False)
            loaded = True
    return loaded


def env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in ("true", "1", "yes", "on")


def env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    return int(raw.strip())


def env_list(name: str, default: Sequence[str] = ()) -> List[str]:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return list(default)
    return [item.strip() for item in raw.split(",") if item.strip()]


def build_database_config(
    base_dir: Path,
    default_db_name: str,
    sqlite_filename: str,
    *,
    force_sqlite: bool = False,
) -> Dict[str, Dict[str, Any]]:
    """Build standard PostgreSQL (default in Docker/prod) or SQLite (local/test) config."""
    db_engine = os.environ.get("DB_ENGINE", "").strip()
    db_name = os.environ.get("DB_NAME", default_db_name).strip() or default_db_name
    db_user = os.environ.get("DB_USER", "").strip()
    db_password = os.environ.get("DB_PASSWORD", "")
    db_host = os.environ.get("DB_HOST", "").strip()
    db_port = os.environ.get("DB_PORT", "5432").strip() or "5432"

    use_postgres = not force_sqlite and (
        db_engine == "django.db.backends.postgresql" or (bool(db_host) and bool(db_user))
    )

    if use_postgres:
        return {
            "default": {
                "ENGINE": "django.db.backends.postgresql",
                "NAME": db_name,
                "USER": db_user,
                "PASSWORD": db_password,
                "HOST": db_host,
                "PORT": db_port,
                "CONN_MAX_AGE": env_int("DB_CONN_MAX_AGE", 60),
                "ATOMIC_REQUESTS": True,
            }
        }

    return {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": base_dir / sqlite_filename,
            "ATOMIC_REQUESTS": True,
        }
    }


def is_insecure_placeholder(value: str, *, min_length: int = 16) -> bool:
    """Return True if a secret value is empty, too short, or matches a known placeholder."""
    cleaned = (value or "").strip()
    if len(cleaned) < min_length:
        return True
    lowered = cleaned.lower()
    return any(marker in lowered for marker in _PLACEHOLDER_MARKERS)


def validate_production_settings(
    *,
    service_name: str,
    secret_key: str,
    allowed_hosts: Sequence[str],
    jwt_secret_key: str,
    internal_service_key: str,
    database_config: Dict[str, Any],
    extra_required_vars: Sequence[str] = (),
) -> None:
    """Fail fast at startup if critical production configuration is missing or insecure."""
    errors: List[str] = []

    if is_insecure_placeholder(secret_key, min_length=32):
        errors.append("DJANGO_SECRET_KEY must be a strong, non-placeholder secret (>= 32 chars).")

    if not allowed_hosts or "*" in allowed_hosts:
        errors.append("DJANGO_ALLOWED_HOSTS must explicitly list hostnames (wildcard '*' is forbidden in production).")

    if is_insecure_placeholder(jwt_secret_key, min_length=32):
        errors.append("JWT_SECRET_KEY must be a strong, non-placeholder secret (>= 32 chars).")

    if is_insecure_placeholder(internal_service_key, min_length=24):
        errors.append("INTERNAL_SERVICE_KEY must be a strong, non-placeholder secret (>= 24 chars).")

    engine = str(database_config.get("ENGINE", ""))
    if "postgresql" in engine:
        db_password = str(database_config.get("PASSWORD", ""))
        if is_insecure_placeholder(db_password, min_length=12):
            errors.append("DB_PASSWORD must be a strong, non-placeholder password in production.")

    for var_name in extra_required_vars:
        if not os.environ.get(var_name, "").strip():
            errors.append(f"{var_name} is required in production.")

    if errors:
        joined = " ".join(errors)
        raise ImproperlyConfigured(f"[{service_name}] Invalid production configuration: {joined}")
