"""Celery tasks and transactional outbox relay for payment-service (queue: payments)."""

from __future__ import annotations

import logging
from datetime import timedelta
from typing import Optional

from celery import shared_task
from django.db import transaction
from django.utils import timezone

from apps.core.models import OutboxEvent
from apps.payments.client import OrderServiceClient

logger = logging.getLogger(__name__)

MAX_OUTBOX_RETRIES = 10


def _compute_backoff_seconds(retry_count: int) -> int:
    """Exponential backoff capped at 10 minutes (5s, 10s, 20s, 40s, ..., 600s)."""
    return min(int((2 ** max(retry_count - 1, 0)) * 5), 600)


def dispatch_payment_outbox_event(event_id) -> bool:
    """
    Attempt to deliver a single payment OutboxEvent to order-service WITHOUT holding
    a DB lock across the outbound HTTP call.
    Updates status to PUBLISHED on success, or increments retry_count / marks DEAD_LETTER on failure.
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

    # Outbound HTTP call strictly outside DB transaction
    delivered = False
    error_message = ""
    try:
        if event_type == "PAYMENT_COMPLETED":
            delivered = OrderServiceClient.notify_order_paid(
                order_id=str(payload["order_id"]),
                payment_id=str(payload.get("payment_id", "")),
            )
            if not delivered:
                error_message = "order-service rejected or failed PAYMENT_COMPLETED callback."
        elif event_type == "PAYMENT_REFUNDED":
            delivered = OrderServiceClient.notify_order_refunded(
                order_id=str(payload["order_id"]),
                payment_id=str(payload.get("payment_id", "")),
                notes=str(payload.get("notes", "")),
            )
            if not delivered:
                error_message = "order-service rejected or failed PAYMENT_REFUNDED callback."
        else:
            error_message = f"Unsupported payment outbox event_type: {event_type}"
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
                "Payment OutboxEvent %s (%s) moved to DEAD_LETTER after %s retries: %s",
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


def process_payment_outbox_batch(*, now: Optional[object] = None, batch_size: int = 50) -> dict:
    """Relay due PENDING payment OutboxEvents in FIFO order."""
    cutoff = now or timezone.now()
    due_ids = list(
        OutboxEvent.objects.filter(status="PENDING", next_retry_at__lte=cutoff)
        .order_by("created_at")
        .values_list("id", flat=True)[:batch_size]
    )
    published = 0
    failed = 0
    for event_id in due_ids:
        if dispatch_payment_outbox_event(event_id):
            published += 1
        else:
            failed += 1
    return {
        "checked": len(due_ids),
        "published": published,
        "failed": failed,
    }


@shared_task(
    name="apps.payments.tasks.relay_payment_outbox_events",
    bind=True,
    acks_late=True,
)
def relay_payment_outbox_events(self, batch_size: int = 50) -> dict:
    """30-second Beat relay guaranteeing PAYMENT_COMPLETED / PAYMENT_REFUNDED converge."""
    return process_payment_outbox_batch(batch_size=batch_size)
