"""Transactional payment lifecycle services for payment-service."""

from __future__ import annotations

import os
from typing import Any, Dict, Optional, Tuple

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.payments.client import OrderServiceClient
from apps.payments.models import Payment, PaymentTransaction


class PaymentStateError(ValueError):
    """Raised when a payment state transition is invalid."""


def is_sandbox_enabled() -> bool:
    """
    Return True ONLY when PAYMENT_SANDBOX_ENABLED=True AND the runtime environment is NOT production.
    """
    env_name = os.environ.get("DJANGO_ENV", "").strip().lower()
    if env_name in ("prod", "production"):
        return False
    return bool(getattr(settings, "PAYMENT_SANDBOX_ENABLED", False))


def complete_payment(
    payment_id,
    *,
    action: str,
    raw_data: Optional[Dict[str, Any]] = None,
    transaction_reference: Optional[str] = None,
) -> Tuple[Payment, bool]:
    """
    Atomically transition a PENDING payment to COMPLETED, record an immutable PaymentTransaction,
    and notify order-service OUTSIDE the database transaction.

    Returns (payment, newly_completed). If already COMPLETED, returns (payment, False) idempotently.
    """
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(id=payment_id)
        if payment.status == "COMPLETED":
            return payment, False
        if payment.status in ("FAILED", "REFUNDED"):
            raise PaymentStateError(f"Cannot complete payment in '{payment.status}' status.")

        payment.status = "COMPLETED"
        payment.paid_at = timezone.now()
        update_fields = ["status", "paid_at", "updated_at"]
        if transaction_reference and not payment.transaction_reference:
            payment.transaction_reference = transaction_reference
            update_fields.append("transaction_reference")
        payment.save(update_fields=update_fields)

        PaymentTransaction.objects.create(
            payment=payment,
            action=action,
            raw_data=raw_data or {"status": "COMPLETED"},
        )

    OrderServiceClient.notify_order_paid(
        order_id=str(payment.order_id),
        payment_id=str(payment.id),
    )
    return payment, True


def refund_payment(
    payment_id,
    *,
    notes: str = "",
    actor: Optional[Dict[str, Any]] = None,
) -> Tuple[Payment, bool]:
    """
    Atomically transition a COMPLETED payment to REFUNDED, record audit log,
    and notify order-service OUTSIDE the database transaction.
    """
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(id=payment_id)
        if payment.status == "REFUNDED":
            return payment, False
        if payment.status != "COMPLETED":
            raise PaymentStateError("Only COMPLETED payments can be refunded.")

        payment.status = "REFUNDED"
        payment.save(update_fields=["status", "updated_at"])

        PaymentTransaction.objects.create(
            payment=payment,
            action="REFUNDED",
            raw_data={
                "notes": notes,
                "actor": actor or {},
                "status": "REFUNDED",
            },
        )

    OrderServiceClient.notify_order_refunded(
        order_id=str(payment.order_id),
        payment_id=str(payment.id),
        notes=notes,
    )
    return payment, True


def fail_payment(
    payment_id,
    *,
    action: str = "FAILED",
    raw_data: Optional[Dict[str, Any]] = None,
) -> Tuple[Payment, bool]:
    """
    Atomically transition a PENDING payment to FAILED and record audit log.
    """
    with transaction.atomic():
        payment = Payment.objects.select_for_update().get(id=payment_id)
        if payment.status == "FAILED":
            return payment, False
        if payment.status != "PENDING":
            raise PaymentStateError(f"Cannot mark payment in '{payment.status}' status as FAILED.")

        payment.status = "FAILED"
        payment.save(update_fields=["status", "updated_at"])

        PaymentTransaction.objects.create(
            payment=payment,
            action=action,
            raw_data=raw_data or {"status": "FAILED"},
        )

    return payment, True
