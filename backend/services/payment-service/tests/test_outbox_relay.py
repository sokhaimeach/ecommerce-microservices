import uuid
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.utils import timezone

from apps.core.models import OutboxEvent
from apps.payments.models import Payment
from apps.payments.services import complete_payment, refund_payment
from apps.payments.tasks import (
    MAX_OUTBOX_RETRIES,
    dispatch_payment_outbox_event,
    process_payment_outbox_batch,
    relay_payment_outbox_events,
)


@pytest.mark.django_db
class TestPaymentOutboxRelay:

    @patch("apps.payments.tasks.OrderServiceClient.notify_order_paid")
    def test_transient_order_service_failure_recovers_via_outbox_relay(self, mock_notify):
        # 1. Downstream order-service is down on initial payment confirmation
        mock_notify.return_value = False
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-OUTBOX-01",
            payment_method="KHQR",
            amount_usd=Decimal("42.00"),
            status="PENDING",
        )

        completed, newly = complete_payment(payment.id, action="CONFIRMED")
        assert newly is True
        assert completed.status == "COMPLETED"

        # Payment stays COMPLETED; OutboxEvent is PENDING with retry_count=1 and future next_retry_at
        ev = OutboxEvent.objects.get(event_type="PAYMENT_COMPLETED", aggregate_id=str(payment.id))
        assert ev.status == "PENDING"
        assert ev.retry_count == 1
        assert ev.next_retry_at > timezone.now()

        # 2. order-service recovers; simulate retry window elapsed and Beat relay runs
        mock_notify.return_value = True
        ev.next_retry_at = timezone.now() - timedelta(seconds=1)
        ev.save(update_fields=["next_retry_at"])

        relay_result = relay_payment_outbox_events.apply().get()
        assert relay_result == {"checked": 1, "published": 1, "failed": 0}

        ev.refresh_from_db()
        assert ev.status == "PUBLISHED"
        assert ev.published_at is not None
        assert ev.last_error == ""

    @patch("apps.payments.tasks.OrderServiceClient.notify_order_paid")
    def test_outbox_event_moves_to_dead_letter_after_max_retries(self, mock_notify):
        mock_notify.return_value = False
        ev = OutboxEvent.objects.create(
            event_type="PAYMENT_COMPLETED",
            aggregate_id=str(uuid.uuid4()),
            payload={"order_id": str(uuid.uuid4()), "payment_id": str(uuid.uuid4())},
            retry_count=MAX_OUTBOX_RETRIES - 1,
        )

        ok = dispatch_payment_outbox_event(ev.id)
        assert ok is False

        ev.refresh_from_db()
        assert ev.status == "DEAD_LETTER"
        assert ev.retry_count == MAX_OUTBOX_RETRIES
        assert ev.last_error != ""

        # Subsequent batch sweeps ignore DEAD_LETTER events
        batch = process_payment_outbox_batch()
        assert batch["checked"] == 0

    @patch("apps.payments.tasks.OrderServiceClient.notify_order_refunded")
    def test_refund_payment_creates_and_publishes_outbox_event(self, mock_refund):
        mock_refund.return_value = True
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-REFUND-01",
            payment_method="COD",
            amount_usd=Decimal("30.00"),
            status="COMPLETED",
            paid_at=timezone.now(),
        )

        refunded, newly = refund_payment(payment.id, notes="Customer return")
        assert newly is True
        assert refunded.status == "REFUNDED"
        ev = OutboxEvent.objects.get(event_type="PAYMENT_REFUNDED", aggregate_id=str(payment.id))
        assert ev.status == "PUBLISHED"
        mock_refund.assert_called_once()
