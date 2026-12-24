import datetime
import secrets
import uuid
from collections import defaultdict
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import Q
from rest_framework.exceptions import ValidationError

from apps.core.models import OutboxEvent
from apps.orders.client import NotificationServiceClient, ProductServiceClient
from apps.orders.models import Order, OrderItem, OrderStatusHistory, ShippingMethod

FREE_STANDARD_SHIPPING_THRESHOLD = Decimal("100.00")

ORDER_STATE_TRANSITIONS = {
    "PENDING": {"CONFIRMED", "PROCESSING", "CANCELLED"},
    "CONFIRMED": {"PROCESSING", "CANCELLED"},
    "PROCESSING": {"SHIPPED", "CANCELLED"},
    "SHIPPED": {"DELIVERED"},
    "DELIVERED": set(),
    "CANCELLED": set(),
}


class OrderStateTransitionError(Exception):
    """Raised when an illegal order status transition is requested."""

    def __init__(self, message: str, code: str = "INVALID_STATE_TRANSITION"):
        super().__init__(message)
        self.code = code
        self.message = message

    def to_response_payload(self) -> dict:
        return {"error": {"code": self.code, "message": self.message}}


def get_allowed_next_statuses(current_status: str) -> list:
    return sorted(ORDER_STATE_TRANSITIONS.get(current_status, set()))


def transition_order_status(
    *,
    order: Order,
    new_status: str | None = None,
    new_payment_status: str | None = None,
    changed_by_user_id: int | None = None,
    notes: str = "",
) -> Order:
    """Enforce strict ORDER_STATE_TRANSITIONS, persist OutboxEvents atomically, and dispatch."""
    outbox_events: list[OutboxEvent] = []
    with transaction.atomic():
        locked = Order.objects.select_for_update().get(id=order.id)
        old_status = locked.status
        old_payment_status = locked.payment_status

        if new_status and new_status != old_status:
            allowed = ORDER_STATE_TRANSITIONS.get(old_status, set())
            if new_status not in allowed:
                raise OrderStateTransitionError(
                    f"Illegal order transition from '{old_status}' to '{new_status}'. "
                    f"Allowed next statuses: {sorted(allowed)}."
                )
            locked.status = new_status

        if new_payment_status:
            locked.payment_status = new_payment_status

        locked.save(update_fields=["status", "payment_status", "updated_at"])

        if locked.status != old_status or locked.payment_status != old_payment_status:
            OrderStatusHistory.objects.create(
                order=locked,
                from_status=old_status,
                to_status=locked.status,
                changed_by_user_id=changed_by_user_id,
                notes=notes or "Order status updated",
            )

        became_cancelled = locked.status == "CANCELLED" and old_status != "CANCELLED"
        became_paid = locked.payment_status == "PAID" and old_payment_status != "PAID"

        if became_cancelled and locked.stock_reservation_id:
            outbox_events.append(
                OutboxEvent.objects.create(
                    event_type="ORDER_CANCELLED",
                    aggregate_id=str(locked.id),
                    payload={
                        "order_id": str(locked.id),
                        "order_number": locked.order_number,
                        "stock_reservation_id": str(locked.stock_reservation_id),
                    },
                )
            )

        if became_paid:
            outbox_events.append(
                OutboxEvent.objects.create(
                    event_type="ORDER_PAID",
                    aggregate_id=str(locked.id),
                    payload={
                        "order_id": str(locked.id),
                        "order_number": locked.order_number,
                        "stock_reservation_id": (
                            str(locked.stock_reservation_id) if locked.stock_reservation_id else ""
                        ),
                    },
                )
            )

    # Dispatch OutboxEvents OUTSIDE DB transaction; Beat relay retries on transient failure
    if outbox_events:
        from apps.orders.tasks import dispatch_order_outbox_event

        for event in outbox_events:
            dispatch_order_outbox_event(event.id)

    locked.refresh_from_db()
    return locked


def expire_unpaid_orders(
    *,
    reservation_ids: list[str] | None = None,
    order_references: list[str] | None = None,
) -> int:
    """
    Atomically cancel unpaid PENDING orders whose stock reservations expired in product-service.
    Does not emit ORDER_CANCELLED stock-release outbox events since stock is already released.
    """
    res_ids = [str(r).strip() for r in (reservation_ids or []) if str(r).strip()]
    refs = [str(r).strip() for r in (order_references or []) if str(r).strip()]
    if not res_ids and not refs:
        return 0

    query = Q()
    if res_ids:
        valid_uuids = []
        for raw_id in res_ids:
            try:
                valid_uuids.append(uuid.UUID(raw_id))
            except ValueError:
                continue
        if valid_uuids:
            query |= Q(stock_reservation_id__in=valid_uuids)
    if refs:
        query |= Q(order_number__in=refs)
        ref_uuids = []
        for ref in refs:
            try:
                ref_uuids.append(uuid.UUID(ref))
            except ValueError:
                continue
        if ref_uuids:
            query |= Q(id__in=ref_uuids)

    if not query:
        return 0

    expired_count = 0
    with transaction.atomic():
        candidates = list(
            Order.objects.select_for_update(skip_locked=True)
            .filter(query, status="PENDING", payment_status="UNPAID")
        )
        for order in candidates:
            order.status = "CANCELLED"
            order.save(update_fields=["status", "updated_at"])
            OrderStatusHistory.objects.create(
                order=order,
                from_status="PENDING",
                to_status="CANCELLED",
                changed_by_user_id=None,
                notes="Stock reservation expired after 15 minutes",
            )
            expired_count += 1

    return expired_count


def _aggregate_checkout_items(items_data: list) -> list:
    """Aggregate duplicate variant_id entries in deterministic sorted order."""
    quantities = defaultdict(int)
    for item in items_data:
        v_id = int(item["variant_id"])
        qty = int(item["quantity"])
        if qty <= 0:
            raise ValidationError(f"Invalid quantity for variant {v_id}.")
        quantities[v_id] += qty
    return [{"variant_id": v_id, "quantity": qty} for v_id, qty in sorted(quantities.items())]


def calculate_shipping_cost(*, shipping_method: ShippingMethod, subtotal: Decimal) -> Decimal:
    """Apply Cambodia shipping rules: phnom_penh_standard is free for subtotal >= $100.00."""
    if shipping_method.code == "phnom_penh_standard" and subtotal >= FREE_STANDARD_SHIPPING_THRESHOLD:
        return Decimal("0.00")
    return Decimal(str(shipping_method.rate_usd)).quantize(Decimal("0.01"))


class CheckoutService:
    @classmethod
    def process_checkout(cls, customer_data: dict, items_data: list, user_id=None, cart=None) -> Order:
        if not items_data:
            raise ValidationError("Cannot checkout with an empty list of items.")

        # 1. Fetch authoritative ShippingMethod (outside any long-running write lock)
        shipping_code = customer_data.get("shipping_method", "phnom_penh_express")
        shipping_method = ShippingMethod.objects.filter(code=shipping_code, is_active=True).first()
        if not shipping_method:
            shipping_method = ShippingMethod.objects.filter(is_active=True).first()
        if not shipping_method:
            shipping_method = ShippingMethod.objects.create(
                code="phnom_penh_express",
                name="Phnom Penh Express (Same Day)",
                rate_usd=Decimal("2.50"),
                estimated_delivery_days="Same day",
            )

        # 2. Aggregate duplicate variants and reserve stock synchronously BEFORE opening local DB transaction
        reserve_items = _aggregate_checkout_items(items_data)
        today_str = datetime.date.today().strftime("%Y%m%d")
        order_number = f"CLO-{today_str}-{uuid.uuid4().hex[:6].upper()}"

        reservation_result = ProductServiceClient.reserve_stock(
            items=reserve_items,
            order_id=customer_data.get("order_number_hint") or order_number,
        )
        reservation_id = reservation_result.get("id")
        reserved_items = reservation_result.get("items") or []

        if not reservation_id or not reserved_items:
            if reservation_id:
                ProductServiceClient.release_stock(reservation_id)
            raise ValidationError("Authoritative pricing data missing from stock reservation response.")

        try:
            # 3. Validate authoritative prices strictly from product-service response
            authoritative_lines = []
            subtotal = Decimal("0.00")
            for r_item in reserved_items:
                if "unit_price" not in r_item or r_item["unit_price"] is None:
                    raise ValidationError(
                        f"Missing authoritative unit_price for variant {r_item.get('variant_id')}."
                    )
                unit_price = Decimal(str(r_item["unit_price"])).quantize(Decimal("0.01"))
                if unit_price < Decimal("0.00"):
                    raise ValidationError("Authoritative unit_price cannot be negative.")

                qty = int(r_item["quantity"])
                line_total = (unit_price * qty).quantize(Decimal("0.01"))
                subtotal += line_total
                authoritative_lines.append(
                    {
                        "variant_id": int(r_item["variant_id"]),
                        "product_title": r_item.get("product_title") or "Product",
                        "sku": r_item.get("sku") or f"SKU-{r_item['variant_id']}",
                        "size": r_item.get("size") or "",
                        "color": r_item.get("color") or "",
                        "unit_price": unit_price,
                        "quantity": qty,
                        "line_total": line_total,
                    }
                )

            subtotal = subtotal.quantize(Decimal("0.01"))
            shipping_cost = calculate_shipping_cost(shipping_method=shipping_method, subtotal=subtotal)
            tax_rate = Decimal(str(getattr(settings, "DEFAULT_TAX_RATE", Decimal("0.10"))))
            tax = (subtotal * tax_rate).quantize(Decimal("0.01"))
            total_usd = (subtotal + shipping_cost + tax).quantize(Decimal("0.01"))
            khr_rate = Decimal(str(getattr(settings, "KHR_EXCHANGE_RATE", 4100)))
            total_khr = int((total_usd * khr_rate).quantize(Decimal("1")))

            raw_payment_method = (customer_data.get("payment_method") or "KHQR").strip().upper()
            payment_method = raw_payment_method if raw_payment_method in ("KHQR", "COD") else "KHQR"

            # 4. Persist Order & immutable OrderItem snapshots atomically in order_db
            with transaction.atomic():
                order = Order.objects.create(
                    order_number=order_number,
                    user_id=user_id,
                    guest_access_token=secrets.token_urlsafe(32),
                    stock_reservation_id=reservation_id,
                    customer_name=customer_data["name"],
                    customer_email=customer_data["email"],
                    customer_phone=customer_data["phone"],
                    customer_telegram=customer_data.get("telegram", ""),
                    city_province=customer_data.get("city_province", "Phnom Penh"),
                    khan_district=customer_data.get("khan_district", ""),
                    sangkat_commune=customer_data.get("sangkat_commune", ""),
                    street_address=customer_data.get("street_address", ""),
                    landmark=customer_data.get("landmark", ""),
                    shipping_method=shipping_method,
                    shipping_cost=shipping_cost,
                    subtotal=subtotal,
                    tax=tax,
                    total_usd=total_usd,
                    total_khr=total_khr,
                    status="PENDING",
                    payment_method=payment_method,
                    payment_status="UNPAID",
                    order_notes=customer_data.get("order_notes", ""),
                )

                for line in authoritative_lines:
                    OrderItem.objects.create(
                        order=order,
                        variant_id=line["variant_id"],
                        product_title=line["product_title"],
                        sku=line["sku"],
                        size=line["size"],
                        color=line["color"],
                        unit_price=line["unit_price"],
                        quantity=line["quantity"],
                        line_total=line["line_total"],
                    )

                OrderStatusHistory.objects.create(
                    order=order,
                    from_status="",
                    to_status="PENDING",
                    changed_by_user_id=user_id,
                    notes="Order placed via checkout",
                )

                if cart is not None:
                    checked_out_variant_ids = [line["variant_id"] for line in authoritative_lines]
                    cart.items.filter(variant_id__in=checked_out_variant_ids).delete()

                return order

        except Exception:
            # Compensating transaction: release reserved stock if order persistence fails
            if reservation_id:
                ProductServiceClient.release_stock(reservation_id)
            raise
