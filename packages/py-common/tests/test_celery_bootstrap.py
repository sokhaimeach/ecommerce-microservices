"""Unit tests for shared Celery 5 bootstrap, queue routing, and correlation-ID propagation."""

from pathlib import Path
from types import SimpleNamespace

from py_common.celery import (
    CANONICAL_TASK_ROUTES,
    _on_before_task_publish,
    _on_task_postrun,
    _on_task_prerun,
    build_celery_settings,
    create_celery_app,
)
from py_common.middleware import current_request_id


def test_build_celery_settings_enforces_durability_and_canonical_queues():
    cfg = build_celery_settings(
        default_queue="orders",
        beat_schedule={
            "relay-order-outbox-every-30s": {
                "task": "apps.orders.tasks.relay_order_outbox_events",
                "schedule": 30.0,
                "options": {"queue": "orders"},
            }
        },
    )

    assert cfg["CELERY_TASK_ACKS_LATE"] is True
    assert cfg["CELERY_TASK_REJECT_ON_WORKER_LOST"] is True
    assert cfg["CELERY_WORKER_PREFETCH_MULTIPLIER"] == 1
    assert cfg["CELERY_TASK_SERIALIZER"] == "json"
    assert cfg["CELERY_RESULT_SERIALIZER"] == "json"
    assert cfg["CELERY_TIMEZONE"] == "Asia/Phnom_Penh"
    assert cfg["CELERY_TASK_DEFAULT_QUEUE"] == "orders"

    routes = cfg["CELERY_TASK_ROUTES"]
    assert routes["apps.inventory.tasks.*"] == {"queue": "inventory"}
    assert routes["apps.orders.tasks.*"] == {"queue": "orders"}
    assert routes["apps.payments.tasks.*"] == {"queue": "payments"}
    assert routes["apps.notifications.tasks.*"] == {"queue": "notifications"}
    assert routes["orders.ping"] == {"queue": "orders"}
    assert "relay-order-outbox-every-30s" in cfg["CELERY_BEAT_SCHEDULE"]


def test_correlation_id_propagation_across_celery_signals():
    token = current_request_id.set("req-trace-abc-123")
    try:
        headers = {}
        _on_before_task_publish(headers=headers)
        assert headers["request_id"] == "req-trace-abc-123"
    finally:
        current_request_id.reset(token)

    assert current_request_id.get() == ""

    fake_task = SimpleNamespace(request=SimpleNamespace(headers={"request_id": "req-trace-abc-123"}))
    _on_task_prerun(task_id="task-xyz", task=fake_task)
    assert current_request_id.get() == "req-trace-abc-123"

    _on_task_postrun(task_id="task-xyz")
    assert current_request_id.get() == ""


def test_create_celery_app_registers_routed_ping_task():
    app = create_celery_app("test-worker", default_queue="inventory", settings_module="nonexistent")
    app.conf.task_always_eager = True
    app.conf.task_eager_propagates = True
    app.conf.task_routes = CANONICAL_TASK_ROUTES

    assert "inventory.ping" in app.tasks
    ping_task = app.tasks["inventory.ping"]

    token = current_request_id.set("req-ping-001")
    try:
        result = ping_task.apply().get()
    finally:
        current_request_id.reset(token)

    assert result["status"] == "pong"
    assert result["service"] == "test-worker"
    assert result["queue"] == "inventory"


def test_docker_compose_defines_all_celery_workers_and_beat_schedulers():
    repo_root = Path(__file__).resolve().parents[3]
    compose_base = (repo_root / "infrastructure" / "docker" / "docker-compose.yml").read_text(encoding="utf-8")
    for expected_service in (
        "product-worker:",
        "product-beat:",
        "order-worker:",
        "order-beat:",
        "payment-worker:",
        "payment-beat:",
        "notification-worker:",
    ):
        assert expected_service in compose_base
    assert "celery -A config inspect ping" in compose_base
    assert "/tmp/celerybeat.pid" in compose_base
