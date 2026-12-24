import pytest
from django.conf import settings

from apps.core.models import OutboxEvent
from config.celery import app as celery_app


@pytest.mark.django_db
def test_payment_celery_config_ping_and_outbox_model():
    assert celery_app.conf.task_default_queue == "payments"
    assert celery_app.conf.task_acks_late is True
    assert "relay-payment-outbox-every-30s" in settings.CELERY_BEAT_SCHEDULE
    assert "payments.ping" in celery_app.tasks

    ping_res = celery_app.tasks["payments.ping"].apply().get()
    assert ping_res["status"] == "pong"
    assert ping_res["queue"] == "payments"

    ev = OutboxEvent.objects.create(
        event_type="PAYMENT_COMPLETED",
        aggregate_id="pay-123",
        payload={"payment_id": "pay-123"},
    )
    assert ev.status == "PENDING"
    assert ev.retry_count == 0
