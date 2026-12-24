"""Concurrency-safe transactional stock reservation lifecycle for product-service.

PostgreSQL is the sole authoritative source of inventory stock. Redis catalog cache
values are NEVER consulted to authorize or compute stock availability.
"""

from __future__ import annotations

import datetime
from collections import defaultdict
from typing import Dict, Iterable, List, Optional, Tuple
from uuid import UUID

from django.db import transaction
from django.utils import timezone
from rest_framework import status

from apps.catalog.models import ProductVariant
from apps.inventory.models import StockMovement, StockReservation, StockReservationItem


class InventoryServiceError(Exception):
    """Domain error carrying structured code, message, and HTTP status."""

    def __init__(self, code: str, message: str, status_code: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code

    def to_response_payload(self) -> dict:
        return {"error": {"code": self.code, "message": self.message}}


def _aggregate_sorted_items(items_data: Iterable[dict]) -> List[Tuple[int, int]]:
    """Aggregate duplicate variant_id entries and return sorted (variant_id, total_qty) pairs."""
    aggregated: Dict[int, int] = defaultdict(int)
    for item in items_data:
        v_id = int(item["variant_id"])
        qty = int(item["quantity"])
        if qty <= 0:
            raise InventoryServiceError(
                "INVALID_QUANTITY",
                f"Reservation quantity must be positive for variant {v_id}.",
                status.HTTP_400_BAD_REQUEST,
            )
        aggregated[v_id] += qty
    return sorted(aggregated.items(), key=lambda pair: pair[0])


def _restore_reservation_stock_locked(reservation: StockReservation, *, target_status: str, note: str) -> StockReservation:
    """Restore stock for a locked PENDING reservation in sorted variant_id order."""
    items = list(reservation.items.order_by("variant_id").all())
    for item in items:
        variant = ProductVariant.objects.select_for_update().get(id=item.variant_id)
        variant.stock += item.quantity
        variant.save(update_fields=["stock", "updated_at"])

        StockMovement.objects.create(
            variant=variant,
            quantity_change=item.quantity,
            movement_type="RELEASE",
            reference_id=str(reservation.id),
            balance_after=variant.stock,
            notes=note,
        )

    reservation.status = target_status
    reservation.save(update_fields=["status", "updated_at"])
    return reservation


def create_stock_reservation(
    *,
    items_data: List[dict],
    order_id: str = "",
    ttl_minutes: int = 15,
) -> StockReservation:
    """Atomically reserve stock using sorted row-level locks on PostgreSQL ProductVariant rows.

    - Aggregates duplicate variant_ids before locking.
    - Locks variants in ascending primary-key order to prevent deadlocks.
    - Rejects missing variants, inactive variants, inactive products, and insufficient stock.
    - Idempotent when retried with the same non-empty order_id while PENDING or CONFIRMED.
    """
    normalized_order_id = (order_id or "").strip()
    sorted_items = _aggregate_sorted_items(items_data)
    if not sorted_items:
        raise InventoryServiceError(
            "EMPTY_ITEMS",
            "At least one item must be provided for reservation.",
            status.HTTP_400_BAD_REQUEST,
        )

    now = timezone.now()
    expires_at = now + datetime.timedelta(minutes=ttl_minutes)

    with transaction.atomic():
        if normalized_order_id:
            existing = (
                StockReservation.objects.select_for_update()
                .filter(order_id=normalized_order_id, status__in=["PENDING", "CONFIRMED"])
                .order_by("-created_at")
                .first()
            )
            if existing is not None:
                if existing.status == "PENDING" and existing.expires_at <= now:
                    _restore_reservation_stock_locked(
                        existing,
                        target_status="EXPIRED",
                        note=f"Expired stale reservation {existing.id} prior to retry",
                    )
                else:
                    return existing

        # Lock all requested variants in ascending ID order before mutating any row
        locked_variants: List[Tuple[ProductVariant, int]] = []
        for v_id, qty in sorted_items:
            variant = (
                ProductVariant.objects.select_for_update(of=("self",))
                .select_related("product")
                .filter(id=v_id)
                .first()
            )
            if variant is None:
                raise InventoryServiceError(
                    "VARIANT_NOT_FOUND",
                    f"Variant ID {v_id} does not exist.",
                    status.HTTP_400_BAD_REQUEST,
                )

            if not variant.is_active or not variant.product.is_active:
                raise InventoryServiceError(
                    "VARIANT_INACTIVE",
                    f"SKU '{variant.sku}' is inactive and cannot be reserved.",
                    status.HTTP_400_BAD_REQUEST,
                )

            if variant.stock < qty:
                raise InventoryServiceError(
                    "INSUFFICIENT_STOCK",
                    f"Requested quantity {qty} exceeds available stock ({variant.stock}) for SKU '{variant.sku}'.",
                    status.HTTP_400_BAD_REQUEST,
                )

            locked_variants.append((variant, qty))

        reservation = StockReservation.objects.create(
            order_id=normalized_order_id,
            status="PENDING",
            expires_at=expires_at,
        )

        for variant, qty in locked_variants:
            variant.stock -= qty
            variant.save(update_fields=["stock", "updated_at"])

            StockReservationItem.objects.create(
                reservation=reservation,
                variant=variant,
                quantity=qty,
            )

            StockMovement.objects.create(
                variant=variant,
                quantity_change=-qty,
                movement_type="RESERVATION",
                reference_id=str(reservation.id),
                balance_after=variant.stock,
                notes=f"Reserved for order '{normalized_order_id}'",
            )

    return (
        StockReservation.objects.prefetch_related("items__variant__product__images")
        .get(id=reservation.id)
    )


def release_stock_reservation(reservation_id: UUID) -> StockReservation:
    """Atomically release a PENDING reservation once, restoring stock safely under concurrency."""
    with transaction.atomic():
        reservation = StockReservation.objects.select_for_update().filter(id=reservation_id).first()
        if reservation is None:
            raise InventoryServiceError(
                "RESERVATION_NOT_FOUND",
                "Reservation not found.",
                status.HTTP_404_NOT_FOUND,
            )

        if reservation.status in ("RELEASED", "EXPIRED"):
            return reservation

        if reservation.status == "CONFIRMED":
            raise InventoryServiceError(
                "RESERVATION_ALREADY_CONFIRMED",
                "Cannot release an already confirmed reservation.",
                status.HTTP_400_BAD_REQUEST,
            )

        _restore_reservation_stock_locked(
            reservation,
            target_status="RELEASED",
            note=f"Released reservation {reservation.id}",
        )

    return (
        StockReservation.objects.prefetch_related("items__variant__product__images")
        .get(id=reservation.id)
    )


def confirm_stock_reservation(reservation_id: UUID) -> StockReservation:
    """Atomically confirm a PENDING, non-expired reservation once under concurrency."""
    expired_during_confirm = False

    with transaction.atomic():
        reservation = StockReservation.objects.select_for_update().filter(id=reservation_id).first()
        if reservation is None:
            raise InventoryServiceError(
                "RESERVATION_NOT_FOUND",
                "Reservation not found.",
                status.HTTP_404_NOT_FOUND,
            )

        if reservation.status == "CONFIRMED":
            return reservation

        if reservation.status == "RELEASED":
            raise InventoryServiceError(
                "RESERVATION_ALREADY_RELEASED",
                "Cannot confirm a released reservation.",
                status.HTTP_400_BAD_REQUEST,
            )

        if reservation.status == "EXPIRED":
            raise InventoryServiceError(
                "RESERVATION_EXPIRED",
                "Cannot confirm an expired reservation.",
                status.HTTP_400_BAD_REQUEST,
            )

        if reservation.is_expired():
            _restore_reservation_stock_locked(
                reservation,
                target_status="EXPIRED",
                note=f"Expired overdue reservation {reservation.id} during confirmation attempt",
            )
            expired_during_confirm = True
        else:
            reservation.status = "CONFIRMED"
            reservation.save(update_fields=["status", "updated_at"])

            for item in reservation.items.select_related("variant").order_by("variant_id").all():
                StockMovement.objects.create(
                    variant=item.variant,
                    quantity_change=0,
                    movement_type="PURCHASE",
                    reference_id=str(reservation.id),
                    balance_after=item.variant.stock,
                    notes=f"Confirmed purchase for reservation {reservation.id}",
                )

    if expired_during_confirm:
        raise InventoryServiceError(
            "RESERVATION_EXPIRED",
            "Cannot confirm an expired reservation.",
            status.HTTP_400_BAD_REQUEST,
        )

    return (
        StockReservation.objects.prefetch_related("items__variant__product__images")
        .get(id=reservation.id)
    )


def expire_stale_reservations(
    *,
    now: Optional[datetime.datetime] = None,
    batch_size: int = 100,
    return_details: bool = False,
):
    """Sweep overdue PENDING reservations using SKIP LOCKED so concurrent workers never double-release."""
    cutoff = now or timezone.now()
    expired_count = 0
    expired_reservation_ids: list[str] = []
    expired_order_ids: list[str] = []

    with transaction.atomic():
        stale_reservations = list(
            StockReservation.objects.select_for_update(skip_locked=True)
            .filter(status="PENDING", expires_at__lte=cutoff)
            .order_by("expires_at")[:batch_size]
        )
        for reservation in stale_reservations:
            _restore_reservation_stock_locked(
                reservation,
                target_status="EXPIRED",
                note=f"Expired stale reservation {reservation.id}",
            )
            expired_count += 1
            expired_reservation_ids.append(str(reservation.id))
            if reservation.order_id:
                expired_order_ids.append(str(reservation.order_id))

    if return_details:
        return {
            "expired_count": expired_count,
            "expired_reservation_ids": expired_reservation_ids,
            "expired_order_ids": expired_order_ids,
        }
    return expired_count
