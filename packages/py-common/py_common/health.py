"""Standardized Kubernetes liveness (/health/live/) and readiness (/health/ready/) probes."""

from __future__ import annotations

import os
from typing import Any

from django.conf import settings as django_settings
from django.db import connection
from django.urls import path
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

try:
    import redis as redis_lib
except Exception:  # pragma: no cover
    redis_lib = None


_health_redis_override: Any = None


def set_health_redis_client_override(client: Any) -> None:
    """Inject a mock/custom Redis client for readiness probe unit testing."""
    global _health_redis_override
    _health_redis_override = client


def _get_redis_probe_client() -> tuple[Any, bool]:
    """Return (client, redis_configured) for readiness probe checks."""
    if _health_redis_override is not None:
        return _health_redis_override, True
    redis_url = os.environ.get("REDIS_URL")
    if not redis_url and getattr(django_settings, "configured", False):
        redis_url = getattr(django_settings, "REDIS_URL", "")
    if not redis_url:
        return None, False
    if redis_lib is None:
        return None, True
    return (
        redis_lib.Redis.from_url(
            redis_url,
            decode_responses=True,
            socket_connect_timeout=1,
            socket_timeout=1,
        ),
        True,
    )


class LivenessProbeView(APIView):
    """Lightweight process liveness probe (does not query DB or Redis)."""

    authentication_classes: list = []
    permission_classes = [permissions.AllowAny]
    service_name: str = "ec-service"

    def get(self, request):
        return Response(
            {
                "service": self.service_name,
                "status": "alive",
                "timestamp": timezone.now().isoformat(),
            },
            status=status.HTTP_200_OK,
        )


class ReadinessProbeView(APIView):
    """Readiness probe verifying PostgreSQL (SELECT 1) and Redis (PING) connectivity."""

    authentication_classes: list = []
    permission_classes = [permissions.AllowAny]
    service_name: str = "ec-service"

    def get(self, request):
        db_ok = True
        db_status = "healthy"
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception as exc:
            db_ok = False
            db_status = f"unhealthy: {exc}"

        redis_ok = True
        redis_status = "not_configured"
        redis_client, redis_configured = _get_redis_probe_client()
        if redis_configured:
            if redis_client is None:
                redis_ok = False
                redis_status = "unhealthy: redis client unavailable"
            else:
                try:
                    pong = redis_client.ping()
                    if pong:
                        redis_status = "healthy"
                    else:
                        redis_ok = False
                        redis_status = "unhealthy: ping returned falsy"
                except Exception as exc:
                    redis_ok = False
                    redis_status = f"unhealthy: {exc}"

        ready = db_ok and redis_ok
        return Response(
            {
                "service": self.service_name,
                "status": "ready" if ready else "not_ready",
                "database": db_status,
                "redis": redis_status,
                "timestamp": timezone.now().isoformat(),
            },
            status=status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        )


def make_health_urlpatterns(service_name: str) -> list:
    """Return standardized /health/live/ and /health/ready/ URL patterns for a microservice."""
    return [
        path("health/live/", LivenessProbeView.as_view(service_name=service_name), name="health-live"),
        path("health/ready/", ReadinessProbeView.as_view(service_name=service_name), name="health-ready"),
    ]
