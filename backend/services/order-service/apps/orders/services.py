import datetime
import secrets
import uuid
from collections import defaultdict
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.orders.client import ProductServiceClient
from apps.orders.models import Order, OrderItem, OrderStatusHistory, ShippingMethod

FREE_STANDARD_SHIPPING_THRESHOLD = Decimal("100.00")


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
