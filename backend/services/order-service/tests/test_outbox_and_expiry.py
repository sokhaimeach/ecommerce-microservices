import uuid
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.conf import settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from apps.core.models import OutboxEvent
from apps.orders.models import DeliveryShipment, Order, ShippingMethod
from apps.orders.services import transition_order_status
from apps.orders.tasks import (
    MAX_OUTBOX_RETRIES,
    dispatch_order_outbox_event,
    relay_order_outbox_events,
)


def _create_order(*, status_val="PENDING", payment_status="UNPAID", reservation_id=None, number=None):
    shipping, _ = ShippingMethod.objects.get_or_create(
        code="phnom_penh_express",
        defaults={
            "name": "Phnom Penh Express",
            "rate_usd": Decimal("2.50"),
            "estimated_delivery_days": "Same day",
        },
    )
    return Order.objects.create(
        order_number=number or f"CLO-OBX-{uuid.uuid4().hex[:6].upper()}",
        stock_reservation_id=reservation_id or uuid.uuid4(),
        shipping_method=shipping,
        customer_name="Dara Sok",
        customer_email="dara@clothes.ec",
        customer_phone="012345678",
        city_province="Phnom Penh",
        street_address="St 240",
        subtotal=Decimal("50.00"),
        shipping_cost=Decimal("2.50"),
        tax=Decimal("5.00"),
        total_usd=Decimal("57.50"),
        total_khr=235750,
        status=status_val,
        payment_status=payment_status,
    )


@pytest.mark.django_db
class TestOrderOutboxRelayAndExpiry:

    @patch("apps.orders.tasks.NotificationServiceClient.send_order_confirmation")
    @patch("apps.orders.tasks.ProductServiceClient.confirm_stock")
    def test_order_paid_outbox_recovers_after_product_service_restart(self, mock_confirm, mock_notify):
        mock_notify.return_value = True
        # 1. product-service temporarily unavailable during PAID transition
        mock_confirm.return_value = False
        order = _create_order()

        updated = transition_order_status(
            order=order,
            new_status="PROCESSING",
            new_payment_status="PAID",
            notes="Bakong payment verified",
        )
        assert updated.status == "PROCESSING"
        assert updated.payment_status == "PAID"

        ev = OutboxEvent.objects.get(event_type="ORDER_PAID", aggregate_id=str(order.id))
        assert ev.status == "PENDING"
        assert ev.retry_count == 1

        # 2. product-service recovers -> Beat relay confirms stock & creates shipment
        mock_confirm.return_value = True
        ev.next_retry_at = timezone.now() - timedelta(seconds=1)
        ev.save(update_fields=["next_retry_at"])

        relay_result = relay_order_outbox_events.apply().get()
        assert relay_result == {"checked": 1, "published": 1, "failed": 0}

        ev.refresh_from_db()
        assert ev.status == "PUBLISHED"
        assert DeliveryShipment.objects.filter(order=order).exists()
        mock_notify.assert_called_once()

    @patch("apps.orders.tasks.ProductServiceClient.release_stock")
    def test_order_cancelled_outbox_recovers_and_dead_letters_on_exhaustion(self, mock_release):
        mock_release.return_value = False
        order = _create_order()

        transition_order_status(order=order, new_status="CANCELLED", notes="Customer cancelled")
        ev = OutboxEvent.objects.get(event_type="ORDER_CANCELLED", aggregate_id=str(order.id))
        assert ev.status == "PENDING"
        assert ev.retry_count == 1

        # Simulate reaching MAX_OUTBOX_RETRIES
        ev.retry_count = MAX_OUTBOX_RETRIES - 1
        ev.save(update_fields=["retry_count"])
        assert dispatch_order_outbox_event(ev.id) is False

        ev.refresh_from_db()
        assert ev.status == "DEAD_LETTER"
        assert ev.retry_count == MAX_OUTBOX_RETRIES

    def test_internal_expire_unpaid_orders_cancels_only_pending_unpaid(self):
        client = APIClient()
        res_unpaid = uuid.uuid4()
        res_paid = uuid.uuid4()

        unpaid_order = _create_order(status_val="PENDING", payment_status="UNPAID", reservation_id=res_unpaid)
        paid_order = _create_order(status_val="PROCESSING", payment_status="PAID", reservation_id=res_paid)

        # Rejects missing internal key
        unauth = client.post(
            "/internal/orders/expire-unpaid/",
            {"reservation_ids": [str(res_unpaid)]},
            format="json",
        )
        assert unauth.status_code == status.HTTP_403_FORBIDDEN

        headers = {"HTTP_X_INTERNAL_SERVICE_KEY": settings.INTERNAL_SERVICE_KEY}
        resp = client.post(
            "/internal/orders/expire-unpaid/",
            {
                "reservation_ids": [str(res_unpaid), str(res_paid)],
                "order_references": [unpaid_order.order_number],
            },
            format="json",
            **headers,
        )
        assert resp.status_code == status.HTTP_200_OK
        assert resp.json()["expired_count"] == 1

        unpaid_order.refresh_from_db()
        paid_order.refresh_from_db()
        assert unpaid_order.status == "CANCELLED"
        assert paid_order.status == "PROCESSING"
        # Should NOT emit ORDER_CANCELLED outbox since product-service already released stock
        assert not OutboxEvent.objects.filter(aggregate_id=str(unpaid_order.id)).exists()
