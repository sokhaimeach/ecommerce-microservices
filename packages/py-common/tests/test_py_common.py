"""Dedicated unit tests for packages/py-common (TASK-010)."""

from __future__ import annotations

import json
import logging
from types import SimpleNamespace

import django
from django.conf import settings

if not settings.configured:
    settings.configure(
        SECRET_KEY="django-test-only-secret-key",
        INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework"],
        REST_FRAMEWORK={"EXCEPTION_HANDLER": "py_common.exceptions.custom_exception_handler"},
    )
    django.setup()

import jwt
import pytest
from rest_framework import exceptions as drf_exceptions
from rest_framework.test import APIRequestFactory

from py_common.auth import (
    JWTConfigurationError,
    StatelessJWTAuthentication,
    decode_jwt_token,
    generate_jwt_tokens,
    get_jwt_secret,
    is_token_revoked,
    revoke_token_jti,
    set_redis_client_override,
)
from py_common.exceptions import custom_exception_handler
from py_common.http_client import get_internal_headers
from py_common.middleware import RequestIDAndLoggingMiddleware, current_request_id
from py_common.permissions import (
    IsCourierOrAdmin,
    IsInternalService,
    IsStaffOrAdmin,
    IsSuperUser,
)


class FakeRedis:
    def __init__(self):
        self.store = {}

    def setex(self, key: str, ttl: int, value: str):
        self.store[key] = (value, ttl)

    def exists(self, key: str) -> int:
        return 1 if key in self.store else 0


@pytest.fixture(autouse=True)
def reset_env_and_redis(monkeypatch):
    monkeypatch.setenv("JWT_SECRET_KEY", "test-mandatory-jwt-secret-key-at-least-32-chars")
    monkeypatch.setenv("INTERNAL_SERVICE_KEY", "test-internal-hmac-secret-key")
    fake_redis = FakeRedis()
    set_redis_client_override(fake_redis)
    yield fake_redis
    set_redis_client_override(None)


def test_mandatory_jwt_secret_raises_when_missing(monkeypatch):
    monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
    with pytest.raises(JWTConfigurationError):
        get_jwt_secret()


def test_token_generation_type_enforcement_and_revocation(reset_env_and_redis):
    tokens = generate_jwt_tokens(
        user_id=42,
        email="staff@clothes.ec",
        username="staff",
        is_staff=True,
        is_superuser=False,
        role="staff",
    )
    payload = decode_jwt_token(tokens["access"], expected_type="access")
    assert payload["user_id"] == 42
    assert payload["token_type"] == "access"
    assert payload["is_staff"] is True
    assert payload["jti"]

    # Refresh token must be rejected when an access token is expected
    with pytest.raises(ValueError, match="Invalid token type"):
        decode_jwt_token(tokens["refresh"], expected_type="access")

    # Revoking JTI in Redis must cause subsequent decode to fail
    assert not is_token_revoked(payload["jti"])
    assert revoke_token_jti(payload["jti"], ttl_seconds=600) is True
    assert is_token_revoked(payload["jti"]) is True
    with pytest.raises(ValueError, match="revoked"):
        decode_jwt_token(tokens["access"], expected_type="access")


def test_stateless_jwt_authentication():
    tokens = generate_jwt_tokens(user_id=7, email="buyer@clothes.ec", username="buyer", role="customer")
    req = APIRequestFactory().get("/api/v1/orders/", HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    user, token = StatelessJWTAuthentication().authenticate(req)
    assert user.id == 7
    assert user.is_authenticated is True
    assert user.role == "customer"
    assert token == tokens["access"]

    # Refresh token rejected by StatelessJWTAuthentication
    bad_req = APIRequestFactory().get("/api/v1/orders/", HTTP_AUTHORIZATION=f"Bearer {tokens['refresh']}")
    with pytest.raises(drf_exceptions.AuthenticationFailed):
        StatelessJWTAuthentication().authenticate(bad_req)


def test_is_internal_service_constant_time_check():
    factory = APIRequestFactory()
    perm = IsInternalService()

    ok_req = factory.post("/internal/test/", HTTP_X_INTERNAL_SERVICE_KEY="test-internal-hmac-secret-key")
    assert perm.has_permission(ok_req, None) is True

    bad_req = factory.post("/internal/test/", HTTP_X_INTERNAL_SERVICE_KEY="wrong-key")
    with pytest.raises(drf_exceptions.PermissionDenied):
        perm.has_permission(bad_req, None)

    missing_req = factory.post("/internal/test/")
    with pytest.raises(drf_exceptions.PermissionDenied):
        perm.has_permission(missing_req, None)


def test_rbac_permissions_matrix():
    factory = APIRequestFactory()
    customer_tokens = generate_jwt_tokens(user_id=1, email="c@clothes.ec", username="c", role="customer")
    courier_tokens = generate_jwt_tokens(user_id=2, email="r@clothes.ec", username="r", role="rider")
    staff_tokens = generate_jwt_tokens(user_id=3, email="s@clothes.ec", username="s", is_staff=True, role="staff")
    super_tokens = generate_jwt_tokens(
        user_id=4, email="su@clothes.ec", username="su", is_staff=True, is_superuser=True, role="staff"
    )

    # IsStaffOrAdmin
    with pytest.raises(drf_exceptions.PermissionDenied):
        IsStaffOrAdmin().has_permission(
            factory.get("/admin/", HTTP_AUTHORIZATION=f"Bearer {customer_tokens['access']}"), None
        )
    assert (
        IsStaffOrAdmin().has_permission(
            factory.get("/admin/", HTTP_AUTHORIZATION=f"Bearer {staff_tokens['access']}"), None
        )
        is True
    )

    # IsCourierOrAdmin
    with pytest.raises(drf_exceptions.PermissionDenied):
        IsCourierOrAdmin().has_permission(
            factory.patch("/tracking/", HTTP_AUTHORIZATION=f"Bearer {customer_tokens['access']}"), None
        )
    assert (
        IsCourierOrAdmin().has_permission(
            factory.patch("/tracking/", HTTP_AUTHORIZATION=f"Bearer {courier_tokens['access']}"), None
        )
        is True
    )
    assert (
        IsCourierOrAdmin().has_permission(
            factory.patch("/tracking/", HTTP_AUTHORIZATION=f"Bearer {staff_tokens['access']}"), None
        )
        is True
    )

    # IsSuperUser
    with pytest.raises(drf_exceptions.PermissionDenied):
        IsSuperUser().has_permission(
            factory.post("/super/", HTTP_AUTHORIZATION=f"Bearer {staff_tokens['access']}"), None
        )
    assert (
        IsSuperUser().has_permission(
            factory.post("/super/", HTTP_AUTHORIZATION=f"Bearer {super_tokens['access']}"), None
        )
        is True
    )


def test_uniform_error_envelope_and_middleware_logging(caplog):
    req = APIRequestFactory().get("/api/v1/orders/", HTTP_X_REQUEST_ID="req-abc-123")

    def fake_view(request):
        headers = get_internal_headers()
        assert headers["X-Request-ID"] == "req-abc-123"
        assert headers["X-Internal-Service-Key"] == "test-internal-hmac-secret-key"
        resp = custom_exception_handler(drf_exceptions.PermissionDenied("Forbidden test"), {"request": request})
        assert resp is not None
        assert resp.status_code == 403
        assert resp.data["success"] is False
        assert resp.data["error"]["code"] == "PERMISSION_DENIED"
        assert resp.data["error"]["request_id"] == "req-abc-123"
        return resp

    middleware = RequestIDAndLoggingMiddleware(fake_view)
    with caplog.at_level(logging.INFO, logger="ec.access"):
        response = middleware(req)

    assert response["X-Request-ID"] == "req-abc-123"
    assert current_request_id.get() == ""
    log_payload = json.loads(caplog.records[-1].message)
    assert log_payload["request_id"] == "req-abc-123"
    assert log_payload["status_code"] == 403
    assert log_payload["method"] == "GET"
