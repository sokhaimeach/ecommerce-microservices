"""Tests for order state machine, Shipping Settings CRUD, Courier Roster, Tracking RBAC/PII masking, and Analytics APIs (TASK-017)."""

from __future__ import annotations

import uuid
from decimal import Decimal
from unittest.mock import patch

import pytest
from rest_framework import status
from rest_framework.test import APIClient

from apps.orders.fulfillment import FulfillmentService
from apps.orders.models import Courier, Order, OrderItem, ShippingMethod
from py_common.auth import generate_jwt_tokens


def _jwt_client(*, user_id: int, role: str, is_staff: bool = False) -> APIClient:
    client = APIClient()
    tokens = generate_jwt_tokens(
        user_id=user_id,
        email=f"{role}_{user_id}@clothes.ec",
        username=f"{role}_{user_id}",
        role=role,
        is_staff=is_staff,
        is_superuser=False,
    )
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return client


@pytest.fixture
def shipping_method(db):
    return ShippingMethod.objects.create(
        code="phnom_penh_standard",
        name="Phnom Penh Standard",
        rate_usd=Decimal("1.50"),
        estimated_delivery_days="1-2 days",
        is_active=True,
    )


def _create_order(
    shipping_method: ShippingMethod,
    *,
    order_number: str,
    order_status: str = "PENDING",
    payment_method: str = "KHQR",
    payment_status: str = "UNPAID",
    city_province: str = "Phnom Penh",
    total_usd: Decimal = Decimal("50.00"),
    reservation_id=None,
) -> Order:
    return Order.objects.create(
        order_number=order_number,
        customer_name="Sophea Chan",
        customer_email="sophea@example.com",
        customer_phone="012889977",
        city_province=city_province,
        street_address="House #42, Street 310, BKK1",
        shipping_method=shipping_method,
        shipping_cost=Decimal("1.50"),
        subtotal=total_usd - Decimal("1.50"),
        tax=Decimal("0.00"),
        total_usd=total_usd,
        status=order_status,
        payment_method=payment_method,
        payment_status=payment_status,
        stock_reservation_id=reservation_id,
    )


@pytest.mark.django_db
class TestOrderStateMachine:
    @patch("apps.orders.client.NotificationServiceClient.send_order_confirmation")
    @patch("apps.orders.client.ProductServiceClient.confirm_stock")
    def test_legal_transitions_and_paid_side_effects(self, mock_confirm, mock_notify, shipping_method):
        res_id = uuid.uuid4()
        order = _create_order(
            shipping_method,
            order_number="CLO-SM-001",
            order_status="PENDING",
            payment_status="UNPAID",
            reservation_id=res_id,
        )
        staff = _jwt_client(user_id=1, role="staff", is_staff=True)

        # PENDING -> CONFIRMED + PAID triggers confirm_stock, shipment, and notification
        r1 = staff.patch(
            f"/api/v1/orders/admin/{order.order_number}/status/",
            {"status": "CONFIRMED", "payment_status": "PAID"},
            format="json",
        )
        assert r1.status_code == status.HTTP_200_OK
        assert r1.data["status"] == "CONFIRMED"
        assert r1.data["allowed_next_statuses"] == ["CANCELLED", "PROCESSING"]
        mock_confirm.assert_called_once_with(str(res_id))
        mock_notify.assert_called_once()

        # CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED
        for nxt in ("PROCESSING", "SHIPPED", "DELIVERED"):
            resp = staff.patch(
                f"/api/v1/orders/admin/{order.order_number}/status/",
                {"status": nxt},
                format="json",
            )
            assert resp.status_code == status.HTTP_200_OK
            assert resp.data["status"] == nxt

        # DELIVERED is terminal -> cannot transition to CANCELLED
        illegal = staff.patch(
            f"/api/v1/orders/admin/{order.order_number}/status/",
            {"status": "CANCELLED"},
            format="json",
        )
        assert illegal.status_code == status.HTTP_400_BAD_REQUEST
        assert illegal.data["error"]["code"] == "INVALID_STATE_TRANSITION"

    @patch("apps.orders.client.ProductServiceClient.release_stock")
    def test_illegal_transitions_rejected_and_cancel_releases_stock(self, mock_release, shipping_method):
        res_id = uuid.uuid4()
        order = _create_order(
            shipping_method,
            order_number="CLO-SM-002",
            order_status="PENDING",
            reservation_id=res_id,
        )
        staff = _jwt_client(user_id=1, role="staff", is_staff=True)

        # PENDING -> DELIVERED is illegal
        bad = staff.patch(
            f"/api/v1/orders/admin/{order.order_number}/status/",
            {"status": "DELIVERED"},
            format="json",
        )
        assert bad.status_code == status.HTTP_400_BAD_REQUEST
        assert bad.data["error"]["code"] == "INVALID_STATE_TRANSITION"

        # PENDING -> CANCELLED releases stock automatically
        cancel = staff.patch(
            f"/api/v1/orders/admin/{order.order_number}/status/",
            {"status": "CANCELLED", "notes": "Customer requested cancel"},
            format="json",
        )
        assert cancel.status_code == status.HTTP_200_OK
        assert cancel.data["status"] == "CANCELLED"
        mock_release.assert_called_once_with(str(res_id))

        # CANCELLED is terminal -> cannot reopen to PROCESSING
        reopen = staff.patch(
            f"/api/v1/orders/admin/{order.order_number}/status/",
            {"status": "PROCESSING"},
            format="json",
        )
        assert reopen.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
class TestAdminShippingMethodCRUD:
    def test_shipping_method_crud_permissions_and_updates(self, shipping_method):
        customer = _jwt_client(user_id=10, role="customer", is_staff=False)
        staff = _jwt_client(user_id=1, role="staff", is_staff=True)

        assert customer.get("/api/v1/orders/admin/shipping-methods/").status_code == status.HTTP_403_FORBIDDEN

        # Create new shipping method
        created = staff.post(
            "/api/v1/orders/admin/shipping-methods/",
            {
                "code": "province_express",
                "name": "Provincial Express",
                "rate_usd": "3.50",
                "estimated_delivery_days": "2-3 days",
            },
            format="json",
        )
        assert created.status_code == status.HTTP_201_CREATED
        new_id = created.data["id"]

        # Update rate & active flag
        patched = staff.patch(
            f"/api/v1/orders/admin/shipping-methods/{shipping_method.id}/",
            {"rate_usd": "2.00", "is_active": True},
            format="json",
        )
        assert patched.status_code == status.HTTP_200_OK
        assert Decimal(patched.data["rate_usd"]) == Decimal("2.00")

        # Linked shipping method cannot be deleted (409)
        _create_order(shipping_method, order_number="CLO-SHIP-LINKED")
        blocked = staff.delete(f"/api/v1/orders/admin/shipping-methods/{shipping_method.id}/")
        assert blocked.status_code == status.HTTP_409_CONFLICT

        # Unused shipping method deletes cleanly (204)
        ok_del = staff.delete(f"/api/v1/orders/admin/shipping-methods/{new_id}/")
        assert ok_del.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.django_db
class TestCourierDispatchAndTrackingSecurity:
    def test_courier_crud_and_shipment_assignment(self, shipping_method):
        staff = _jwt_client(user_id=1, role="staff", is_staff=True)
        order = _create_order(shipping_method, order_number="CLO-DISP-001", order_status="PROCESSING", payment_status="PAID")
        shipment = FulfillmentService.create_shipment_for_order(order)

        # Create courier
        c_resp = staff.post(
            "/api/v1/orders/admin/couriers/",
            {
                "name": "Dara Sok",
                "phone": "012777888",
                "vehicle_type": "Honda Dream Moto",
                "plate_number": "PP-1AB-2345",
                "zone": "Phnom Penh",
            },
            format="json",
        )
        assert c_resp.status_code == status.HTTP_201_CREATED
        courier_id = c_resp.data["id"]

        # Assign courier to shipment
        assign = staff.post(
            f"/api/v1/orders/admin/shipments/{shipment.tracking_number}/assign/",
            {"courier_id": courier_id, "status": "PICKED_UP"},
            format="json",
        )
        assert assign.status_code == status.HTTP_200_OK
        assert assign.data["courier"] == courier_id
        assert assign.data["driver_name"] == "Dara Sok"
        assert assign.data["status"] == "PICKED_UP"

        courier = Courier.objects.get(id=courier_id)
        assert courier.status == "ON_DELIVERY"

    def test_tracking_location_rbac_and_public_pii_masking(self, shipping_method):
        order = _create_order(shipping_method, order_number="CLO-TRK-001", order_status="PROCESSING", payment_status="PAID")
        shipment = FulfillmentService.create_shipment_for_order(order)

        anon = APIClient()
        customer = _jwt_client(user_id=20, role="customer", is_staff=False)
        rider = _jwt_client(user_id=30, role="rider", is_staff=False)

        # Public tracking masks phone & street and does NOT match by order_number
        pub = anon.get(f"/api/v1/orders/tracking/{shipment.tracking_number}/")
        assert pub.status_code == status.HTTP_200_OK
        assert pub.data["recipient_phone"] == "012 *** 977"
        assert pub.data["destination_address"] == "***, Phnom Penh"
        assert "Street 310" not in pub.data["destination_address"]

        by_order_num = anon.get(f"/api/v1/orders/tracking/{order.order_number}/")
        assert by_order_num.status_code == status.HTTP_404_NOT_FOUND

        # Location PATCH denied for anonymous & customer, allowed for rider
        loc_payload = {"latitude": 11.5564, "longitude": 104.9282}
        assert anon.patch(f"/api/v1/orders/tracking/{shipment.tracking_number}/location/", loc_payload, format="json").status_code == status.HTTP_403_FORBIDDEN
        assert customer.patch(f"/api/v1/orders/tracking/{shipment.tracking_number}/location/", loc_payload, format="json").status_code == status.HTTP_403_FORBIDDEN
        assert rider.patch(f"/api/v1/orders/tracking/{shipment.tracking_number}/location/", loc_payload, format="json").status_code == status.HTTP_200_OK


@pytest.mark.django_db
class TestAdminAnalyticsAPIs:
    def test_trajectory_and_breakdown_aggregations(self, shipping_method):
        customer = _jwt_client(user_id=10, role="customer", is_staff=False)
        staff = _jwt_client(user_id=1, role="staff", is_staff=True)

        assert customer.get("/api/v1/orders/admin/analytics/trajectory/").status_code == status.HTTP_403_FORBIDDEN
        assert customer.get("/api/v1/orders/admin/analytics/breakdown/").status_code == status.HTTP_403_FORBIDDEN

        o1 = _create_order(
            shipping_method,
            order_number="CLO-AN-1",
            order_status="CONFIRMED",
            payment_method="KHQR",
            payment_status="PAID",
            city_province="Phnom Penh",
            total_usd=Decimal("100.00"),
        )
        OrderItem.objects.create(
            order=o1, variant_id=1, product_title="Linen Shirt", sku="LINEN-M", unit_price=Decimal("50.00"), quantity=2, line_total=Decimal("100.00")
        )
        o2 = _create_order(
            shipping_method,
            order_number="CLO-AN-2",
            order_status="DELIVERED",
            payment_method="COD",
            payment_status="PAID",
            city_province="Siem Reap",
            total_usd=Decimal("60.00"),
        )
        OrderItem.objects.create(
            order=o2, variant_id=2, product_title="Tailored Shorts", sku="SHORT-L", unit_price=Decimal("60.00"), quantity=1, line_total=Decimal("60.00")
        )
        # Cancelled order excluded from revenue
        _create_order(
            shipping_method,
            order_number="CLO-AN-3",
            order_status="CANCELLED",
            payment_method="KHQR",
            payment_status="UNPAID",
            city_province="Phnom Penh",
            total_usd=Decimal("999.00"),
        )

        traj = staff.get("/api/v1/orders/admin/analytics/trajectory/?range=7d")
        assert traj.status_code == status.HTTP_200_OK
        assert traj.data["range"] == "7d"
        assert len(traj.data["series"]) == 7
        assert traj.data["total_revenue_usd"] == "160.00"
        assert traj.data["total_orders"] == 2
        assert traj.data["paid_orders"] == 2

        bd = staff.get("/api/v1/orders/admin/analytics/breakdown/?range=30d")
        assert bd.status_code == status.HTTP_200_OK
        assert bd.data["summary"]["total_revenue_usd"] == "160.00"
        assert bd.data["summary"]["average_order_value_usd"] == "80.00"
        assert bd.data["summary"]["cancelled_orders"] == 1

        pm_map = {r["payment_method"]: r["revenue_usd"] for r in bd.data["by_payment_method"]}
        assert pm_map == {"KHQR": "100.00", "COD": "60.00"}

        prov_map = {r["city_province"]: r["revenue_usd"] for r in bd.data["by_province"]}
        assert prov_map == {"Phnom Penh": "100.00", "Siem Reap": "60.00"}

        assert bd.data["top_skus"][0]["sku"] == "LINEN-M"
        assert bd.data["top_skus"][0]["revenue_usd"] == "100.00"
