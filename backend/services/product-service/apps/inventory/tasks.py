"""Celery tasks for product-service inventory lifecycle (queue: inventory)."""

from __future__ import annotations

import logging
import os
from uuid import UUID

import requests
from celery import shared_task
from django.conf import settings
from py_common.http_client import get_internal_headers

from apps.inventory.services import (
    expire_stale_reservations as sweep_stale_reservations,
    release_stock_reservation,
)

logger = logging.getLogger(__name__)


def _notify_order_service_expired(
    *,
    reservation_ids: list[str],
    order_references: list[str],
    timeout: int = 5,
) -> bool:
    """Notify order-service to cancel unpaid PENDING orders whose reservations just expired."""
    if not reservation_ids and not order_references:
        return True

    base_url = str(
        getattr(settings, "ORDER_SERVICE_URL", "")
        or os.environ.get("ORDER_SERVICE_URL", "http://order-service:8000")
    ).rstrip("/")
    url = f"{base_url}/internal/orders/expire-unpaid/"
    payload = {
        "reservation_ids": reservation_ids,
        "order_references": order_references,
    }
    try:
        resp = requests.post(url, json=payload, headers=get_internal_headers(), timeout=timeout)
        return resp.status_code == 200
    except requests.RequestException as exc:
        logger.warning("Failed to notify order-service of expired reservations: %s", exc)
        return False


@shared_task(
    name="apps.inventory.tasks.expire_stale_reservations",
    bind=True,
    acks_late=True,
    max_retries=5,
)
def expire_stale_reservations(self, batch_size: int = 100) -> dict:
    """
    60-second Beat sweeper: atomically releases overdue PENDING reservations using SKIP LOCKED,
    then notifies order-service to expire matching unpaid PENDING orders.
    """
    details = sweep_stale_reservations(batch_size=batch_size, return_details=True)
    order_notified = False
    if details["expired_count"] > 0:
        order_notified = _notify_order_service_expired(
            reservation_ids=details["expired_reservation_ids"],
            order_references=details["expired_order_ids"],
        )
    return {
        **details,
        "order_service_notified": order_notified,
    }


@shared_task(
    name="apps.inventory.tasks.release_cancelled_order_stock",
    bind=True,
    acks_late=True,
    max_retries=5,
)
def release_cancelled_order_stock(self, reservation_id: str) -> dict:
    """Idempotently release stock for a cancelled order."""
    reservation = release_stock_reservation(UUID(str(reservation_id)))
    return {
        "reservation_id": str(reservation.id),
        "status": reservation.status,
    }
