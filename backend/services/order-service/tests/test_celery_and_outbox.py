import pytest
from django.conf import settings

from apps.core.models import OutboxEvent
from config.celery import app as celery_app


@pytest.mark.django_db
def test_order_celery_config_ping_and_outbox_model():
    assert celery_app.conf.task_default_queue == "orders"
    assert celery_app.conf.task_acks_late is True
    assert "relay-order-outbox-every-30s" in settings.CELERY_BEAT_SCHEDULE
    assert "orders.ping" in celery_app.tasks

    ping_res = celery_app.tasks["orders.ping"].apply().get()
    assert ping_res["status"] == "pong"
    assert ping_res["queue"] == "orders"

    ev = OutboxEvent.objects.create(
        event_type="ORDER_CANCELLED",
        aggregate_id="order-123",
        payload={"order_id": "order-123"},
    )
    assert ev.status == "PENDING"
    assert ev.retry_count == 0
