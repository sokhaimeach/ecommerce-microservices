"""Authoritative cart pricing and guest-to-member cart merge services for order-service."""

from __future__ import annotations

from decimal import Decimal
from typing import List, Tuple

from django.db import transaction
from rest_framework import status

from apps.cart.models import Cart, CartItem
from apps.orders.client import ProductServiceClient


class CartServiceError(Exception):
    """Domain error carrying structured code, message, and HTTP status."""

    def __init__(self, code: str, message: str, status_code: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code

    def to_response_payload(self) -> dict:
        return {"error": {"code": self.code, "message": self.message}}


def add_or_increment_cart_item(
    *,
    cart: Cart,
    variant_id: int,
    quantity: int,
    is_selected: bool = True,
) -> Cart:
    """Fetch authoritative price/metadata from product-service and upsert CartItem safely."""
    quote_resp = ProductServiceClient.quote_variants([variant_id])
    quotes = quote_resp.get("quotes") or []
    quote = next((q for q in quotes if int(q["variant_id"]) == int(variant_id)), None)

    if not quote:
        raise CartServiceError(
            "VARIANT_NOT_FOUND",
            f"Variant ID {variant_id} does not exist.",
            status.HTTP_400_BAD_REQUEST,
        )

    if not quote.get("is_active", False) or not quote.get("product_is_active", False):
        raise CartServiceError(
            "VARIANT_INACTIVE",
            f"SKU '{quote.get('sku', variant_id)}' is inactive and cannot be added to bag.",
            status.HTTP_400_BAD_REQUEST,
        )

    available_stock = int(quote.get("available_stock", 0))
    unit_price = Decimal(str(quote["unit_price"])).quantize(Decimal("0.01"))

    with transaction.atomic():
        existing = CartItem.objects.select_for_update().filter(cart=cart, variant_id=variant_id).first()
        target_qty = (existing.quantity + quantity) if existing else quantity

        if available_stock < target_qty:
            raise CartServiceError(
                "INSUFFICIENT_STOCK",
                f"Requested quantity {target_qty} exceeds available stock ({available_stock}) for SKU '{quote.get('sku', variant_id)}'.",
                status.HTTP_400_BAD_REQUEST,
            )

        if existing:
            existing.quantity = target_qty
            existing.unit_price = unit_price
            existing.product_title = quote.get("product_title", existing.product_title)
            existing.sku = quote.get("sku", existing.sku)
            existing.size = quote.get("size", existing.size)
            existing.color = quote.get("color", existing.color)
            existing.is_selected = is_selected
            existing.save(
                update_fields=[
                    "quantity",
                    "unit_price",
                    "product_title",
                    "sku",
                    "size",
                    "color",
                    "is_selected",
                    "updated_at",
                ]
            )
        else:
            CartItem.objects.create(
                cart=cart,
                variant_id=variant_id,
                product_title=quote.get("product_title", ""),
                sku=quote.get("sku", ""),
                size=quote.get("size", ""),
                color=quote.get("color", ""),
                unit_price=unit_price,
                quantity=quantity,
                is_selected=is_selected,
            )

    cart.refresh_from_db()
    return cart


def merge_guest_cart_into_member_cart(
    *,
    user_id: int,
    session_key: str,
) -> Tuple[Cart, int, List[int]]:
    """Merge an active guest-only cart into the authenticated member's active cart idempotently.

    - Strictly filters guest carts by user_id__isnull=True to prevent cross-user cart access.
    - Quotes variants from product-service outside the DB transaction to refresh authoritative prices
      and skip inactive/unavailable variants safely.
    - Aggregates duplicate variant quantities without violating unique_cart_variant.
    """
    normalized_session = (session_key or "").strip()

    guest_cart = (
        Cart.objects.filter(session_key=normalized_session, user_id__isnull=True, is_active=True).first()
        if normalized_session
        else None
    )
    guest_items_snapshot = list(guest_cart.items.order_by("variant_id").all()) if guest_cart else []

    if not guest_cart or not guest_items_snapshot:
        member_cart = Cart.objects.filter(user_id=user_id, is_active=True).first()
        if not member_cart:
            member_cart = Cart.objects.create(user_id=user_id)
        if guest_cart and guest_cart.is_active:
            guest_cart.is_active = False
            guest_cart.save(update_fields=["is_active", "updated_at"])
        return member_cart, 0, []

    # Fetch authoritative variant quotes outside the DB transaction
    variant_ids = [item.variant_id for item in guest_items_snapshot]
    quote_resp = ProductServiceClient.quote_variants(variant_ids)
    quotes_by_id = {int(q["variant_id"]): q for q in (quote_resp.get("quotes") or [])}

    merged_count = 0
    skipped_variant_ids: List[int] = []

    with transaction.atomic():
        locked_guest_cart = (
            Cart.objects.select_for_update()
            .filter(id=guest_cart.id, user_id__isnull=True, is_active=True)
            .first()
        )
        member_cart = Cart.objects.select_for_update().filter(user_id=user_id, is_active=True).first()
        if not member_cart:
            member_cart = Cart.objects.create(user_id=user_id)

        if not locked_guest_cart:
            # Already merged by a concurrent retry
            return member_cart, 0, []

        for g_item in locked_guest_cart.items.order_by("variant_id").all():
            quote = quotes_by_id.get(g_item.variant_id)
            if (
                not quote
                or not quote.get("is_active", False)
                or not quote.get("product_is_active", False)
                or int(quote.get("available_stock", 0)) <= 0
            ):
                skipped_variant_ids.append(g_item.variant_id)
                continue

            available_stock = int(quote["available_stock"])
            unit_price = Decimal(str(quote["unit_price"])).quantize(Decimal("0.01"))

            existing_member_item = (
                CartItem.objects.select_for_update()
                .filter(cart=member_cart, variant_id=g_item.variant_id)
                .first()
            )
            if existing_member_item:
                combined_qty = min(existing_member_item.quantity + g_item.quantity, available_stock)
                existing_member_item.quantity = max(combined_qty, 1)
                existing_member_item.unit_price = unit_price
                existing_member_item.product_title = quote.get("product_title", existing_member_item.product_title)
                existing_member_item.sku = quote.get("sku", existing_member_item.sku)
                existing_member_item.size = quote.get("size", existing_member_item.size)
                existing_member_item.color = quote.get("color", existing_member_item.color)
                existing_member_item.is_selected = existing_member_item.is_selected or g_item.is_selected
                existing_member_item.save(
                    update_fields=[
                        "quantity",
                        "unit_price",
                        "product_title",
                        "sku",
                        "size",
                        "color",
                        "is_selected",
                        "updated_at",
                    ]
                )
            else:
                capped_qty = min(g_item.quantity, available_stock)
                CartItem.objects.create(
                    cart=member_cart,
                    variant_id=g_item.variant_id,
                    product_title=quote.get("product_title", g_item.product_title),
                    sku=quote.get("sku", g_item.sku),
                    size=quote.get("size", g_item.size),
                    color=quote.get("color", g_item.color),
                    unit_price=unit_price,
                    quantity=max(capped_qty, 1),
                    is_selected=g_item.is_selected,
                )
            merged_count += 1

        locked_guest_cart.items.all().delete()
        locked_guest_cart.is_active = False
        locked_guest_cart.save(update_fields=["is_active", "updated_at"])

    member_cart.refresh_from_db()
    return member_cart, merged_count, skipped_variant_ids
