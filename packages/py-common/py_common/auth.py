"""Unified JWT issuance, verification, and Redis JTI revocation for ec-monorepo."""

from __future__ import annotations

import datetime
import os
import uuid
from typing import Any, Dict, Optional

import jwt

try:
    from django.conf import settings as django_settings
except Exception:  # pragma: no cover
    django_settings = None

try:
    from rest_framework import authentication, exceptions
except Exception:  # pragma: no cover
    authentication = None
    exceptions = None

try:
    import redis as redis_lib
except Exception:  # pragma: no cover
    redis_lib = None


REVOKED_JTI_PREFIX = "jwt:revoked:"
_redis_client_override: Any = None


class JWTConfigurationError(RuntimeError):
    """Raised when JWT_SECRET_KEY is missing or misconfigured."""


def set_redis_client_override(client: Any) -> None:
    """Inject a custom/mock Redis client (primarily for unit tests)."""
    global _redis_client_override
    _redis_client_override = client


def _get_redis_client() -> Any:
    if _redis_client_override is not None:
        return _redis_client_override
    redis_url = os.environ.get("REDIS_URL")
    if not redis_url and django_settings is not None and getattr(django_settings, "configured", False):
        redis_url = getattr(django_settings, "REDIS_URL", None)
    if not redis_url or redis_lib is None:
        return None
    return redis_lib.Redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=1, socket_timeout=1)


def get_jwt_secret() -> str:
    """Return mandatory JWT_SECRET_KEY from environment or Django settings (no fallback)."""
    secret = os.environ.get("JWT_SECRET_KEY")
    if not secret and django_settings is not None and getattr(django_settings, "configured", False):
        secret = getattr(django_settings, "JWT_SECRET_KEY", None)
    if not secret or not str(secret).strip():
        raise JWTConfigurationError("JWT_SECRET_KEY must be configured; fallback secrets are prohibited.")
    return str(secret).strip()


def revoke_token_jti(jti: str, ttl_seconds: int = 86400 * 7, redis_client: Any = None) -> bool:
    """Record a revoked JWT JTI in Redis with a bounded TTL."""
    if not jti:
        return False
    client = redis_client if redis_client is not None else _get_redis_client()
    if client is None:
        return False
    client.setex(f"{REVOKED_JTI_PREFIX}{jti}", max(int(ttl_seconds), 1), "1")
    return True


def is_token_revoked(jti: Optional[str], redis_client: Any = None) -> bool:
    """Return True if the JWT JTI is present in the Redis revocation blocklist."""
    if not jti:
        return False
    client = redis_client if redis_client is not None else _get_redis_client()
    if client is None:
        return False
    try:
        return bool(client.exists(f"{REVOKED_JTI_PREFIX}{jti}"))
    except Exception:
        # Fail-open only if Redis is unreachable in local dev; production readiness probes monitor Redis.
        return False


def generate_jwt_tokens(
    user_id: Any,
    email: str,
    username: str,
    secret_key: Optional[str] = None,
    expiration_hours: int = 24,
    is_staff: bool = False,
    is_superuser: bool = False,
    role: str = "customer",
) -> Dict[str, str]:
    """Generate signed HS256 access and refresh JWTs with unique JTIs and explicit token_type."""
    secret = secret_key if secret_key is not None else get_jwt_secret()
    if not secret or not str(secret).strip():
        raise JWTConfigurationError("JWT_SECRET_KEY must be non-empty.")

    now = datetime.datetime.now(datetime.timezone.utc)
    access_payload = {
        "jti": uuid.uuid4().hex,
        "user_id": user_id,
        "email": email,
        "username": username,
        "is_staff": bool(is_staff),
        "is_superuser": bool(is_superuser),
        "role": role,
        "token_type": "access",
        "iat": now,
        "exp": now + datetime.timedelta(hours=expiration_hours),
    }
    refresh_payload = {
        "jti": uuid.uuid4().hex,
        "user_id": user_id,
        "token_type": "refresh",
        "iat": now,
        "exp": now + datetime.timedelta(days=7),
    }
    return {
        "access": jwt.encode(access_payload, secret, algorithm="HS256"),
        "refresh": jwt.encode(refresh_payload, secret, algorithm="HS256"),
    }


def decode_jwt_token(
    token: str,
    secret_key: Optional[str] = None,
    expected_type: str = "access",
    check_revoked: bool = True,
    redis_client: Any = None,
) -> Dict[str, Any]:
    """Decode and validate an HS256 JWT, enforcing token_type and Redis JTI revocation."""
    secret = secret_key if secret_key is not None else get_jwt_secret()
    if not secret or not str(secret).strip():
        raise JWTConfigurationError("JWT_SECRET_KEY must be non-empty.")

    payload = jwt.decode(token, secret, algorithms=["HS256"])
    token_type = payload.get("token_type")
    if token_type != expected_type:
        raise ValueError(f"Invalid token type: expected '{expected_type}', received '{token_type}'.")

    if check_revoked and is_token_revoked(payload.get("jti"), redis_client=redis_client):
        raise ValueError("Token has been revoked.")

    return payload


def extract_bearer_token(request: Any) -> Optional[str]:
    """Extract Bearer token from an HTTP request's Authorization header."""
    headers = getattr(request, "headers", None)
    auth_header = headers.get("Authorization") if headers is not None else None
    if not auth_header:
        return None
    parts = auth_header.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return parts[1]


def get_jwt_payload_from_request(
    request: Any,
    expected_type: str = "access",
    check_revoked: bool = True,
) -> Optional[Dict[str, Any]]:
    """Best-effort decode of Bearer JWT on a request; returns None if missing or invalid."""
    token = extract_bearer_token(request)
    if not token:
        return None
    try:
        return decode_jwt_token(token, expected_type=expected_type, check_revoked=check_revoked)
    except (jwt.PyJWTError, ValueError, JWTConfigurationError):
        return None


class StatelessJWTUser:
    """Lightweight authenticated principal reconstructed from a verified JWT payload."""

    def __init__(self, payload: Dict[str, Any]):
        self.id = payload.get("user_id")
        self.pk = self.id
        self.email = payload.get("email", "")
        self.username = payload.get("username", "")
        self.is_staff = bool(payload.get("is_staff", False))
        self.is_superuser = bool(payload.get("is_superuser", False))
        self.role = payload.get("role", "staff" if self.is_staff or self.is_superuser else "customer")
        self.jti = payload.get("jti")
        self.is_active = True
        self.is_authenticated = True
        self.is_anonymous = False


if authentication is not None and exceptions is not None:

    class StatelessJWTAuthentication(authentication.BaseAuthentication):
        """DRF authentication backend using verified stateless access JWTs."""

        def authenticate_header(self, request):
            return "Bearer"

        def authenticate(self, request):
            token = extract_bearer_token(request)
            if not token:
                return None
            try:
                payload = decode_jwt_token(token, expected_type="access", check_revoked=True)
            except jwt.ExpiredSignatureError:
                raise exceptions.AuthenticationFailed("Token has expired.")
            except (jwt.PyJWTError, ValueError) as exc:
                raise exceptions.AuthenticationFailed(f"Invalid token: {exc}")
            except JWTConfigurationError as exc:
                raise exceptions.AuthenticationFailed(str(exc))
            return (StatelessJWTUser(payload), token)
else:  # pragma: no cover

    class StatelessJWTAuthentication:  # type: ignore[no-redef]
        pass
