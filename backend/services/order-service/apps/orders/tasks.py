"""Celery tasks and transactional outbox relay for order-service (queue: orders)."""

from __future__ import annotations

import logging
from datetime import timedelta
from typing import Optional

from celery import shared_task
from django.db import transaction
from django.utils import timezone

from apps.core.models import OutboxEvent
from apps.orders.client import NotificationServiceClient, ProductServiceClient
from apps.orders.fulfillment import FulfillmentService
from apps.orders.models import Order

logger = logging.getLogger(__name__)

MAX_OUTBOX_RETRIES = 10


def _compute_backoff_seconds(retry_count: int) -> int:
    """Exponential backoff capped at 10 minutes (5s, 10s, 20s, 40s, ..., 600s)."""
    return min(int((2 ** max(retry_count - 1, 0)) * 5), 600)


def dispatch_order_outbox_event(event_id) -> bool:
    """
    Deliver a single order OutboxEvent (ORDER_PAID -> confirm stock + create shipment + notify;
    ORDER_CANCELLED -> release stock) WITHOUT holding a DB lock across outbound HTTP calls.
    """
    with transaction.atomic():
        event = (
            OutboxEvent.objects.select_for_update(skip_locked=True)
            .filter(id=event_id)
            .first()
        )
        if event is None or event.status != "PENDING":
            return False
        event_type = event.event_type
        payload = dict(event.payload or {})

    delivered = False
    error_message = ""
    try:
        if event_type == "ORDER_CANCELLED":
            reservation_id = str(payload.get("stock_reservation_id") or "").strip()
            if not reservation_id:
                delivered = True
            else:
                delivered = ProductServiceClient.release_stock(reservation_id)
                if not delivered:
                    error_message = f"product-service failed to release reservation {reservation_id}."
        elif event_type == "ORDER_PAID":
            order_id = payload.get("order_id")
            order = Order.objects.filter(id=order_id).first()
            if not order:
                error_message = f"Order {order_id} not found for ORDER_PAID outbox event."
            else:
                reservation_id = str(payload.get("stock_reservation_id") or "").strip()
                stock_ok = True
                if reservation_id:
                    stock_ok = ProductServiceClient.confirm_stock(reservation_id)
                if not stock_ok:
                    error_message = f"product-service failed to confirm reservation {reservation_id}."
                else:
                    # Idempotent shipment creation + best-effort notification dispatch
                    FulfillmentService.create_shipment_for_order(order)
                    NotificationServiceClient.send_order_confirmation(order)
                    delivered = True
        else:
            error_message = f"Unsupported order outbox event_type: {event_type}"
    except Exception as exc:
        delivered = False
        error_message = str(exc)

    now = timezone.now()
    with transaction.atomic():
        event = OutboxEvent.objects.select_for_update().get(id=event_id)
        if event.status == "PUBLISHED":
            return True

        if delivered:
            event.status = "PUBLISHED"
            event.published_at = now
            event.last_error = ""
            event.save(update_fields=["status", "published_at", "last_error", "updated_at"])
            return True

        event.retry_count += 1
        event.last_error = error_message[:1000]
        if event.retry_count >= MAX_OUTBOX_RETRIES:
            event.status = "DEAD_LETTER"
            logger.error(
                "Order OutboxEvent %s (%s) moved to DEAD_LETTER after %s retries: %s",
                event.id,
                event.event_type,
                event.retry_count,
                event.last_error,
            )
        else:
            backoff = _compute_backoff_seconds(event.retry_count)
            event.next_retry_at = now + timedelta(seconds=backoff)
        event.save(update_fields=["status", "retry_count", "last_error", "next_retry_at", "updated_at"])
        return False


def process_order_outbox_batch(*, now: Optional[object] = None, batch_size: int = 50) -> dict:
    """Relay due PENDING order OutboxEvents in FIFO order."""
    cutoff = now or timezone.now()
    due_ids = list(
        OutboxEvent.objects.filter(status="PENDING", next_retry_at__lte=cutoff)
        .order_by("created_at")
        .values_list("id", flat=True)[:batch_size]
    )
    published = 0
    failed = 0
    for event_id in due_ids:
        if dispatch_order_outbox_event(event_id):
            published += 1
        else:
            failed += 1
    return {
        "checked": len(due_ids),
        "published": published,
        "failed": failed,
    }


@shared_task(
    name="apps.orders.tasks.relay_order_outbox_events",
    bind=True,
    acks_late=True,
)
def relay_order_outbox_events(self, batch_size: int = 50) -> dict:
    """30-second Beat relay guaranteeing ORDER_PAID and ORDER_CANCELLED converge."""
    return process_order_outbox_batch(batch_size=batch_size)


@shared_task(
    name="apps.orders.tasks.confirm_or_release_stock_async",
    bind=True,
    acks_late=True,
)
def confirm_or_release_stock_async(self, event_id: str) -> bool:
    """Async single-event dispatch helper for order OutboxEvents."""
    return dispatch_order_outbox_event(event_id)
