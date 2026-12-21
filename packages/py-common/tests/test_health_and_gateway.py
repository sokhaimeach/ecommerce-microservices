"""Automated tests for standardized health probes, Prometheus metrics, and Nginx gateway hardening (TASK-011)."""

from __future__ import annotations

from pathlib import Path
from unittest.mock import MagicMock, patch

import django
from django.conf import settings

if not settings.configured:
    settings.configure(
        SECRET_KEY="django-test-only-secret-key",
        INSTALLED_APPS=["django.contrib.contenttypes", "django.contrib.auth", "rest_framework"],
        REST_FRAMEWORK={"EXCEPTION_HANDLER": "py_common.exceptions.custom_exception_handler"},
    )
    django.setup()

import pytest
from rest_framework.test import APIRequestFactory

from py_common.health import (
    LivenessProbeView,
    ReadinessProbeView,
    set_health_redis_client_override,
)

REPO_ROOT = Path(__file__).resolve().parents[3]


class HealthyRedis:
    def ping(self) -> bool:
        return True


class FailingRedis:
    def ping(self) -> bool:
        raise ConnectionError("Redis connection refused")


@pytest.fixture(autouse=True)
def reset_redis_override():
    set_health_redis_client_override(None)
    yield
    set_health_redis_client_override(None)


def test_liveness_probe_returns_200():
    req = APIRequestFactory().get("/health/live/")
    view = LivenessProbeView.as_view(service_name="test-service")
    resp = view(req)
    assert resp.status_code == 200
    assert resp.data["service"] == "test-service"
    assert resp.data["status"] == "alive"


def test_readiness_probe_returns_200_when_db_and_redis_healthy():
    set_health_redis_client_override(HealthyRedis())
    mock_cursor = MagicMock()
    mock_cursor.__enter__.return_value = mock_cursor
    with patch("py_common.health.connection.cursor", return_value=mock_cursor):
        req = APIRequestFactory().get("/health/ready/")
        resp = ReadinessProbeView.as_view(service_name="order-service")(req)
    assert resp.status_code == 200
    assert resp.data["status"] == "ready"
    assert resp.data["database"] == "healthy"
    assert resp.data["redis"] == "healthy"


def test_readiness_probe_returns_503_when_db_unreachable():
    set_health_redis_client_override(HealthyRedis())
    with patch("py_common.health.connection.cursor", side_effect=RuntimeError("DB down")):
        req = APIRequestFactory().get("/health/ready/")
        resp = ReadinessProbeView.as_view(service_name="order-service")(req)
    assert resp.status_code == 503
    assert resp.data["status"] == "not_ready"
    assert "unhealthy" in resp.data["database"]


def test_readiness_probe_returns_503_when_redis_unreachable():
    set_health_redis_client_override(FailingRedis())
    mock_cursor = MagicMock()
    mock_cursor.__enter__.return_value = mock_cursor
    with patch("py_common.health.connection.cursor", return_value=mock_cursor):
        req = APIRequestFactory().get("/health/ready/")
        resp = ReadinessProbeView.as_view(service_name="order-service")(req)
    assert resp.status_code == 503
    assert resp.data["status"] == "not_ready"
    assert resp.data["database"] == "healthy"
    assert "unhealthy" in resp.data["redis"]


def test_nginx_gateway_blocks_metrics_and_strips_dangerous_headers():
    for rel_path in (
        "backend/api-gateway/nginx.conf",
        "backend/api-gateway/templates/default.conf.template",
    ):
        content = (REPO_ROOT / rel_path).read_text(encoding="utf-8")
        assert "location /metrics" in content, f"Missing /metrics block in {rel_path}"
        assert "return 403" in content, f"Missing 403 return in {rel_path}"
        assert 'proxy_set_header X-Skip-Stock-Reservation "";' in content, f"Missing X-Skip-Stock-Reservation strip in {rel_path}"
        assert 'proxy_set_header X-Internal-Service-Key "";' in content, f"Missing X-Internal-Service-Key strip in {rel_path}"
        assert 'proxy_set_header X-User-Role "";' in content, f"Missing X-User-Role strip in {rel_path}"
