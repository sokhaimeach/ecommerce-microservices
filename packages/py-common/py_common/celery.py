"""Shared Celery 5 application bootstrap, queue routing, and correlation-ID propagation."""

from __future__ import annotations

import os
import uuid
from typing import Any, Dict, Optional

from celery import Celery
from celery.signals import before_task_publish, task_postrun, task_prerun

from .middleware import current_request_id

# Canonical domain task routes across the 4 worker queues
CANONICAL_TASK_ROUTES: Dict[str, Dict[str, str]] = {
    "apps.inventory.tasks.*": {"queue": "inventory"},
    "apps.orders.tasks.*": {"queue": "orders"},
    "apps.payments.tasks.*": {"queue": "payments"},
    "apps.notifications.tasks.*": {"queue": "notifications"},
}

_signals_connected = False
_request_id_tokens: Dict[str, Any] = {}


def build_celery_settings(
    default_queue: str,
    *,
    task_routes: Optional[Dict[str, Dict[str, str]]] = None,
    beat_schedule: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Return standardized Celery 5 Django settings dict for a microservice."""
    merged_routes = dict(CANONICAL_TASK_ROUTES)
    merged_routes[f"{default_queue}.ping"] = {"queue": default_queue}
    if task_routes:
        merged_routes.update(task_routes)

    broker_url = os.environ.get("CELERY_BROKER_URL", "redis://redis:6379/1").strip()
    result_backend = os.environ.get("CELERY_RESULT_BACKEND", "redis://redis:6379/2").strip()

    return {
        "CELERY_BROKER_URL": broker_url,
        "CELERY_RESULT_BACKEND": result_backend,
        "CELERY_ACCEPT_CONTENT": ["json"],
        "CELERY_TASK_SERIALIZER": "json",
        "CELERY_RESULT_SERIALIZER": "json",
        "CELERY_TIMEZONE": "Asia/Phnom_Penh",
        "CELERY_ENABLE_UTC": True,
        "CELERY_TASK_ACKS_LATE": True,
        "CELERY_TASK_REJECT_ON_WORKER_LOST": True,
        "CELERY_WORKER_PREFETCH_MULTIPLIER": 1,
        "CELERY_TASK_DEFAULT_QUEUE": default_queue,
        "CELERY_TASK_ROUTES": merged_routes,
        "CELERY_BEAT_SCHEDULE": beat_schedule or {},
        "CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP": True,
        "CELERY_TASK_TRACK_STARTED": True,
    }


def _on_before_task_publish(headers=None, properties=None, **kwargs):
    """Inject active X-Request-ID into Celery task headers at publish time."""
    if headers is None:
        return
    req_id = current_request_id.get() or str(uuid.uuid4())
    headers.setdefault("request_id", req_id)


def _on_task_prerun(task_id=None, task=None, **kwargs):
    """Restore X-Request-ID from Celery task headers into contextvars for downstream logs/HTTP."""
    req = getattr(task, "request", None)
    headers = getattr(req, "headers", None) or {}
    req_id = headers.get("request_id") or getattr(req, "request_id", None) or task_id or str(uuid.uuid4())
    token = current_request_id.set(str(req_id))
    if task_id:
        _request_id_tokens[str(task_id)] = token


def _on_task_postrun(task_id=None, **kwargs):
    """Reset correlation-ID contextvar cleanly after task completion."""
    if task_id and str(task_id) in _request_id_tokens:
        token = _request_id_tokens.pop(str(task_id))
        try:
            current_request_id.reset(token)
        except ValueError:
            pass


def connect_correlation_signals() -> None:
    """Connect Celery correlation-ID propagation signals once per process."""
    global _signals_connected
    if _signals_connected:
        return
    before_task_publish.connect(_on_before_task_publish, weak=False)
    task_prerun.connect(_on_task_prerun, weak=False)
    task_postrun.connect(_on_task_postrun, weak=False)
    _signals_connected = True


def create_celery_app(
    service_name: str,
    default_queue: str,
    *,
    settings_module: str = "config.settings",
) -> Celery:
    """Create and configure a Celery 5 app bound to Django settings and correlation signals."""
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", settings_module)

    app = Celery(service_name)
    app.config_from_object("django.conf:settings", namespace="CELERY")
    app.conf.task_default_queue = default_queue
    app.conf.task_acks_late = True
    app.conf.task_reject_on_worker_lost = True
    app.conf.worker_prefetch_multiplier = 1
    app.autodiscover_tasks()

    connect_correlation_signals()

    @app.task(name=f"{default_queue}.ping")
    def ping() -> Dict[str, str]:
        return {
            "status": "pong",
            "service": service_name,
            "queue": default_queue,
            "request_id": current_request_id.get() or "",
        }

    return app
