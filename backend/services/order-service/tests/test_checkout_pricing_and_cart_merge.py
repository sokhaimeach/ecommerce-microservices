"""Tests for authoritative checkout pricing, Cambodia shipping rules, guest-to-member cart merge, token redaction, and internal summary (TASK-016)."""

from __future__ import annotations

import uuid
from decimal import Decimal
from unittest.mock import patch

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from apps.cart.models import Cart, CartItem
from apps.orders.models import Order, ShippingMethod
from py_common.auth import generate_jwt_tokens

INTERNAL_KEY = "ec-internal-shared-secret-key-2026"


def _member_client(user_id: int, email: str = "member@clothes.ec") -> APIClient:
    client = APIClient()
    tokens = generate_jwt_tokens(
        user_id=user_id,
        email=email,
        username=f"user_{user_id}",
        is_staff=False,
        is_superuser=False,
        role="customer",
    )
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return client


@pytest.fixture
def shipping_methods(db):
    standard = ShippingMethod.objects.create(
        code="phnom_penh_standard",
        name="Phnom Penh Standard",
        rate_usd=Decimal("1.50"),
        estimated_delivery_days="1-2 days",
        is_active=True,
    )
    express = ShippingMethod.objects.create(
        code="phnom_penh_express",
        name="Phnom Penh Express",
        rate_usd=Decimal("2.50"),
        estimated_delivery_days="Same day",
        is_active=True,
    )
    return {"standard": standard, "express": express}


@pytest.mark.django_db
class TestAuthoritativeCheckoutPricing:
    @patch("apps.orders.client.ProductServiceClient.reserve_stock")
    def test_client_tampered_unit_price_and_skip_header_are_ignored(self, mock_reserve, shipping_methods):
        mock_reserve.return_value = {
            "id": str(uuid.uuid4()),
            "status": "PENDING",
            "items": [
                {
                    "variant_id": 77,
                    "product_title": "Atelier Silk Shirt",
                    "sku": "SILK-IVR-M",
                    "size": "M",
                    "color": "Ivory",
                    "unit_price": "45.00",
                    "quantity": 2,
                    "line_total": "90.00",
                }
            ],
        }

        client = APIClient()
        # Attacker attempts $0.01 price tampering + legacy X-Skip-Stock-Reservation bypass header
        payload = {
            "name": "Attacker",
            "email": "attacker@example.com",
            "phone": "012999888",
            "city_province": "Phnom Penh",
            "street_address": "St 51",
            "shipping_method": "phnom_penh_standard",
            "payment_method": "KHQR",
            "items": [
                {"variant_id": 77, "quantity": 1, "unit_price": "0.01"},
                {"variant_id": 77, "quantity": 1, "unit_price": "0.01"},
            ],
        }
        resp = client.post(
            "/api/v1/orders/checkout/",
            payload,
            format="json",
            HTTP_X_SKIP_STOCK_RESERVATION="true",
        )
        assert resp.status_code == status.HTTP_201_CREATED

        # Reservation was NOT skipped and duplicate variants were aggregated to quantity=2
        mock_reserve.assert_called_once()
        sent_items = mock_reserve.call_args.kwargs["items"]
        assert sent_items == [{"variant_id": 77, "quantity": 2}]

        order_data = resp.data["order"]
        # Authoritative subtotal = 2 * 45.00 = 90.00 (< 100 so standard shipping = 1.50), tax 10% = 9.00, total = 100.50
        assert Decimal(order_data["subtotal"]) == Decimal("90.00")
        assert Decimal(order_data["shipping_cost"]) == Decimal("1.50")
        assert Decimal(order_data["tax"]) == Decimal("9.00")
        assert Decimal(order_data["total_usd"]) == Decimal("100.50")
        assert order_data["total_khr"] == 412050
        assert Decimal(order_data["items"][0]["unit_price"]) == Decimal("45.00")

        # guest_access_token is issued once at top level, NEVER inside OrderSerializer
        assert "guest_access_token" in resp.data and resp.data["guest_access_token"]
        assert "guest_access_token" not in order_data

        # Subsequent detail read does NOT expose guest_access_token
        token = resp.data["guest_access_token"]
        detail = client.get(
            f"/api/v1/orders/{order_data['order_number']}/",
            HTTP_X_ORDER_TOKEN=token,
        )
        assert detail.status_code == status.HTTP_200_OK
        assert "guest_access_token" not in detail.data

    @patch("apps.orders.client.ProductServiceClient.reserve_stock")
    def test_cambodia_free_shipping_boundary_rules(self, mock_reserve, shipping_methods):
        client = APIClient()

        # 1. phnom_penh_standard at $99.99 -> charges $1.50
        mock_reserve.return_value = {
            "id": str(uuid.uuid4()),
            "status": "PENDING",
            "items": [{"variant_id": 1, "unit_price": "99.99", "quantity": 1}],
        }
        r_below = client.post(
            "/api/v1/orders/checkout/",
            {
                "name": "Below",
                "email": "b@example.com",
                "phone": "012111222",
                "city_province": "Phnom Penh",
                "street_address": "St 1",
                "shipping_method": "phnom_penh_standard",
                "items": [{"variant_id": 1, "quantity": 1}],
            },
            format="json",
        )
        assert r_below.status_code == status.HTTP_201_CREATED
        assert Decimal(r_below.data["order"]["shipping_cost"]) == Decimal("1.50")

        # 2. phnom_penh_standard at $100.00 -> FREE ($0.00)
        mock_reserve.return_value = {
            "id": str(uuid.uuid4()),
            "status": "PENDING",
            "items": [{"variant_id": 2, "unit_price": "100.00", "quantity": 1}],
        }
        r_at = client.post(
            "/api/v1/orders/checkout/",
            {
                "name": "AtBoundary",
                "email": "a@example.com",
                "phone": "012111223",
                "city_province": "Phnom Penh",
                "street_address": "St 2",
                "shipping_method": "phnom_penh_standard",
                "items": [{"variant_id": 2, "quantity": 1}],
            },
            format="json",
        )
        assert r_at.status_code == status.HTTP_201_CREATED
        assert Decimal(r_at.data["order"]["shipping_cost"]) == Decimal("0.00")

        # 3. phnom_penh_express at $150.00 -> still charges $2.50
        mock_reserve.return_value = {
            "id": str(uuid.uuid4()),
            "status": "PENDING",
            "items": [{"variant_id": 3, "unit_price": "150.00", "quantity": 1}],
        }
        r_express = client.post(
            "/api/v1/orders/checkout/",
            {
                "name": "Express",
                "email": "e@example.com",
                "phone": "012111224",
                "city_province": "Phnom Penh",
                "street_address": "St 3",
                "shipping_method": "phnom_penh_express",
                "items": [{"variant_id": 3, "quantity": 1}],
            },
            format="json",
        )
        assert r_express.status_code == status.HTTP_201_CREATED
        assert Decimal(r_express.data["order"]["shipping_cost"]) == Decimal("2.50")

    @patch("apps.orders.client.ProductServiceClient.release_stock")
    @patch("apps.orders.client.ProductServiceClient.reserve_stock")
    def test_missing_authoritative_price_releases_reservation(self, mock_reserve, mock_release, shipping_methods):
        res_id = str(uuid.uuid4())
        mock_reserve.return_value = {"id": res_id, "status": "PENDING", "items": []}
        mock_release.return_value = True

        client = APIClient()
        resp = client.post(
            "/api/v1/orders/checkout/",
            {
                "name": "MissingPrice",
                "email": "m@example.com",
                "phone": "012111225",
                "city_province": "Phnom Penh",
                "street_address": "St 4",
                "items": [{"variant_id": 9, "quantity": 1}],
            },
            format="json",
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST
        mock_release.assert_called_once_with(res_id)


@pytest.mark.django_db
class TestAuthoritativeCartAndMerge:
    @patch("apps.orders.client.ProductServiceClient.quote_variants")
    def test_cart_add_ignores_client_unit_price_and_rejects_inactive(self, mock_quote):
        mock_quote.return_value = {
            "quotes": [
                {
                    "variant_id": 50,
                    "product_title": "Linen Trousers",
                    "sku": "TRS-SND-M",
                    "size": "M",
                    "color": "Sand",
                    "unit_price": "68.00",
                    "available_stock": 5,
                    "is_active": True,
                    "product_is_active": True,
                }
            ],
            "missing_variant_ids": [],
        }

        client = APIClient()
        client.credentials(HTTP_X_SESSION_KEY="guest-sess-price-check")
        resp = client.post(
            "/api/v1/cart/items/",
            {"variant_id": 50, "quantity": 2, "unit_price": "0.01"},
            format="json",
        )
        assert resp.status_code == status.HTTP_201_CREATED
        assert Decimal(resp.data["items"][0]["unit_price"]) == Decimal("68.00")
        assert Decimal(resp.data["subtotal"]) == Decimal("136.00")

        # Inactive variant rejected
        mock_quote.return_value = {
            "quotes": [
                {
                    "variant_id": 51,
                    "sku": "OLD-51",
                    "unit_price": "20.00",
                    "available_stock": 5,
                    "is_active": False,
                    "product_is_active": True,
                }
            ],
            "missing_variant_ids": [],
        }
        bad = client.post("/api/v1/cart/items/", {"variant_id": 51, "quantity": 1}, format="json")
        assert bad.status_code == status.HTTP_400_BAD_REQUEST
        assert bad.data["error"]["code"] == "VARIANT_INACTIVE"

    def test_cart_merge_requires_authentication(self):
        client = APIClient()
        resp = client.post("/api/v1/cart/merge/", {"session_key": "guest-123"}, format="json")
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    @patch("apps.orders.client.ProductServiceClient.quote_variants")
    def test_guest_cart_merges_into_member_cart_idempotently_with_ownership_guard(self, mock_quote):
        # Member 42 already has variant 10 (qty 2)
        member_cart = Cart.objects.create(user_id=42, is_active=True)
        CartItem.objects.create(
            cart=member_cart, variant_id=10, sku="SKU-10", unit_price=Decimal("30.00"), quantity=2
        )

        # Guest cart has overlapping variant 10 (qty 3), new variant 20 (qty 1), and inactive variant 30 (qty 1)
        guest_cart = Cart.objects.create(session_key="guest-merge-sess", is_active=True)
        CartItem.objects.create(
            cart=guest_cart, variant_id=10, sku="SKU-10", unit_price=Decimal("1.00"), quantity=3
        )
        CartItem.objects.create(
            cart=guest_cart, variant_id=20, sku="SKU-20", unit_price=Decimal("1.00"), quantity=1
        )
        CartItem.objects.create(
            cart=guest_cart, variant_id=30, sku="SKU-30", unit_price=Decimal("1.00"), quantity=1
        )

        # Another member's cart with a session_key must NEVER be accessible to user 42
        other_member_cart = Cart.objects.create(user_id=99, session_key="other-user-sess", is_active=True)
        CartItem.objects.create(
            cart=other_member_cart, variant_id=40, sku="SKU-40", unit_price=Decimal("50.00"), quantity=1
        )

        mock_quote.return_value = {
            "quotes": [
                {
                    "variant_id": 10,
                    "product_title": "Shirt",
                    "sku": "SKU-10",
                    "unit_price": "35.00",
                    "available_stock": 10,
                    "is_active": True,
                    "product_is_active": True,
                },
                {
                    "variant_id": 20,
                    "product_title": "Pants",
                    "sku": "SKU-20",
                    "unit_price": "50.00",
                    "available_stock": 4,
                    "is_active": True,
                    "product_is_active": True,
                },
                {
                    "variant_id": 30,
                    "product_title": "Discontinued Hat",
                    "sku": "SKU-30",
                    "unit_price": "15.00",
                    "available_stock": 5,
                    "is_active": False,
                    "product_is_active": True,
                },
            ],
            "missing_variant_ids": [],
        }

        client = _member_client(user_id=42)
        resp = client.post("/api/v1/cart/merge/", {"session_key": "guest-merge-sess"}, format="json")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data["merged_count"] == 2
        assert resp.data["skipped_variant_ids"] == [30]

        items_by_vid = {item["variant_id"]: item for item in resp.data["items"]}
        assert set(items_by_vid.keys()) == {10, 20}
        assert items_by_vid[10]["quantity"] == 5  # 2 + 3 aggregated without duplicate row
        assert Decimal(items_by_vid[10]["unit_price"]) == Decimal("35.00")  # refreshed authoritative price
        assert items_by_vid[20]["quantity"] == 1
        assert Decimal(items_by_vid[20]["unit_price"]) == Decimal("50.00")

        # Guest cart is deactivated & cleared
        guest_cart.refresh_from_db()
        assert guest_cart.is_active is False
        assert guest_cart.items.count() == 0

        # Idempotent retry merges 0 additional items
        retry = client.post("/api/v1/cart/merge/", {"session_key": "guest-merge-sess"}, format="json")
        assert retry.status_code == status.HTTP_200_OK
        assert retry.data["merged_count"] == 0
        assert retry.data["total_items"] == 6

        # Attempting to merge another user's cart session_key does NOT touch user 99's cart
        cross = client.post("/api/v1/cart/merge/", {"session_key": "other-user-sess"}, format="json")
        assert cross.status_code == status.HTTP_200_OK
        assert cross.data["merged_count"] == 0
        other_member_cart.refresh_from_db()
        assert other_member_cart.is_active is True
        assert other_member_cart.items.count() == 1


@pytest.mark.django_db
class TestInternalOrderSummaryAPI:
    def test_internal_order_summary_enforces_internal_key(self, shipping_methods):
        order = Order.objects.create(
            order_number="CLO-20261222-SUM01",
            user_id=7,
            customer_name="Sophea Chan",
            customer_email="sophea@example.com",
            customer_phone="012889977",
            city_province="Phnom Penh",
            street_address="St 310",
            shipping_method=shipping_methods["standard"],
            shipping_cost=Decimal("1.50"),
            subtotal=Decimal("80.00"),
            tax=Decimal("8.00"),
            total_usd=Decimal("89.50"),
            total_khr=366950,
            status="PENDING",
            payment_status="UNPAID",
        )

        client = APIClient()
        # Denied without X-Internal-Service-Key
        denied = client.get(f"/internal/orders/{order.id}/summary/")
        assert denied.status_code == status.HTTP_403_FORBIDDEN

        # Allowed with valid X-Internal-Service-Key
        allowed = client.get(
            f"/internal/orders/{order.id}/summary/",
            HTTP_X_INTERNAL_SERVICE_KEY=INTERNAL_KEY,
        )
        assert allowed.status_code == status.HTTP_200_OK
        assert allowed.data["order_number"] == "CLO-20261222-SUM01"
        assert Decimal(allowed.data["total_usd"]) == Decimal("89.50")
        assert allowed.data["total_khr"] == 366950
        assert allowed.data["payment_status"] == "UNPAID"
        assert "guest_access_token" not in allowed.data

        # Missing order returns 404
        missing = client.get(
            f"/internal/orders/{uuid.uuid4()}/summary/",
            HTTP_X_INTERNAL_SERVICE_KEY=INTERNAL_KEY,
        )
        assert missing.status_code == status.HTTP_404_NOT_FOUND
