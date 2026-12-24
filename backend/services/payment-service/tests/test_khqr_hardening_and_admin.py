import hashlib
import hmac
import json
import uuid
from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

import pytest
from django.conf import settings
from django.test import override_settings
from django.utils import timezone
from py_common.auth import generate_jwt_tokens
from rest_framework import status
from rest_framework.test import APIClient

from apps.payments.khqr import (
    crc16_ccitt,
    format_khqr_amount,
    generate_khqr_md5,
    generate_khqr_payload,
)
from apps.payments.models import Payment, PaymentTransaction


def _parse_tlv(payload: str) -> dict[str, str]:
    tags: dict[str, str] = {}
    i = 0
    while i < len(payload):
        tag = payload[i : i + 2]
        length = int(payload[i + 2 : i + 4])
        value = payload[i + 4 : i + 4 + length]
        tags[tag] = value
        i += 4 + length
    return tags


def _auth_header(*, is_staff: bool = False, is_superuser: bool = False, role: str = "customer") -> dict:
    tokens = generate_jwt_tokens(
        user_id=99 if is_staff else 10,
        email="staff@clothes.ec" if is_staff else "customer@clothes.ec",
        username="staff" if is_staff else "customer",
        secret_key=settings.JWT_SECRET_KEY,
        is_staff=is_staff,
        is_superuser=is_superuser,
        role=role,
    )
    return {"HTTP_AUTHORIZATION": f"Bearer {tokens['access']}"}


@pytest.fixture
def api_client():
    return APIClient()


class TestKHQRGenerationHardening:

    def test_emvco_tags_and_crc16_integrity(self):
        payload = generate_khqr_payload(
            bakong_account_id="clothes@abaa",
            merchant_name="Clothes Apparel Co",
            merchant_city="Phnom Penh",
            amount=Decimal("19.99"),
            currency="USD",
            bill_number="CLO-20261224-0001",
            phone_number="012345678",
        )
        # Verify CRC16-CCITT Tag 63
        assert payload[-8:-4] == "6304"
        expected_crc = crc16_ccitt(payload[:-4])
        assert payload[-4:] == expected_crc

        tags = _parse_tlv(payload)
        for required_tag in ("00", "01", "29", "52", "53", "54", "58", "59", "60", "62", "99", "63"):
            assert required_tag in tags

        assert tags["00"] == "01"
        assert tags["01"] == "12"
        assert tags["52"] == "5999"
        assert tags["53"] == "840"
        assert tags["54"] == "19.99"
        assert tags["58"] == "KH"
        assert tags["59"] == "Clothes Apparel Co"
        assert tags["60"] == "Phnom Penh"
        assert len(generate_khqr_md5(payload)) == 32

    def test_decimal_quantization_without_float_drift(self):
        assert format_khqr_amount(Decimal("10.50"), "USD") == "10.5"
        assert format_khqr_amount(Decimal("100.00"), "USD") == "100"
        assert format_khqr_amount(Decimal("19.995"), "USD") == "20"
        assert format_khqr_amount(Decimal("0.1") + Decimal("0.2"), "USD") == "0.3"
        assert format_khqr_amount(Decimal("41000.4"), "KHR") == "41000"
        assert format_khqr_amount(Decimal("41000.5"), "KHR") == "41001"

    @pytest.mark.parametrize("bad_amount", [Decimal("0"), Decimal("0.00"), Decimal("-5.00"), Decimal("0.001"), "abc"])
    def test_rejects_zero_negative_and_invalid_amounts(self, bad_amount):
        with pytest.raises(ValueError):
            format_khqr_amount(bad_amount, "USD")

    def test_khqr_generate_endpoint_rejects_zero_amount(self, api_client):
        res = api_client.post(
            "/api/v1/payments/khqr/generate/",
            {"amount": "0.00", "currency": "USD", "bill_number": "INV-ZERO"},
            format="json",
        )
        assert res.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
class TestAuthoritativePaymentCreation:

    @patch("apps.payments.views.OrderServiceClient.get_order_summary")
    def test_ignores_client_tampered_amount_and_uses_order_service_total(self, mock_summary, api_client):
        order_uuid = str(uuid.uuid4())
        mock_summary.return_value = {
            "order_id": order_uuid,
            "order_number": "CLO-20261224-AUTH01",
            "status": "PENDING",
            "payment_status": "UNPAID",
            "total_usd": "125.50",
            "total_khr": 514550,
        }

        res = api_client.post(
            "/api/v1/payments/",
            {
                "order_id": order_uuid,
                "order_number": "FAKE-NUMBER",
                "payment_method": "KHQR",
                "amount_usd": "0.01",
                "amount_khr": 41,
            },
            format="json",
        )
        assert res.status_code == status.HTTP_201_CREATED
        data = res.json()
        assert data["amount_usd"] == "125.50"
        assert data["amount_khr"] == 514550
        assert data["order_number"] == "CLO-20261224-AUTH01"

        tags = _parse_tlv(data["khqr_payload"])
        assert tags["54"] == "125.5"

    @patch("apps.payments.views.OrderServiceClient.get_order_summary")
    def test_rejects_cancelled_or_already_paid_or_missing_order(self, mock_summary, api_client):
        order_uuid = str(uuid.uuid4())

        mock_summary.return_value = None
        res_missing = api_client.post("/api/v1/payments/", {"order_id": order_uuid, "payment_method": "KHQR"}, format="json")
        assert res_missing.status_code == status.HTTP_404_NOT_FOUND

        mock_summary.return_value = {
            "order_id": order_uuid,
            "order_number": "CLO-CANCEL",
            "status": "CANCELLED",
            "payment_status": "UNPAID",
            "total_usd": "50.00",
            "total_khr": 205000,
        }
        res_cancel = api_client.post("/api/v1/payments/", {"order_id": order_uuid, "payment_method": "KHQR"}, format="json")
        assert res_cancel.status_code == status.HTTP_400_BAD_REQUEST

        mock_summary.return_value = {
            "order_id": order_uuid,
            "order_number": "CLO-PAID",
            "status": "PROCESSING",
            "payment_status": "PAID",
            "total_usd": "50.00",
            "total_khr": 205000,
        }
        res_paid = api_client.post("/api/v1/payments/", {"order_id": order_uuid, "payment_method": "KHQR"}, format="json")
        assert res_paid.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
class TestBakongVerificationAndSandboxGate:

    @patch("apps.payments.services.OrderServiceClient.notify_order_paid")
    @patch("apps.payments.views.BakongClient.check_transaction_by_md5")
    def test_unconfirmed_khqr_remains_pending_and_does_not_notify_order(self, mock_bakong, mock_notify, api_client):
        mock_bakong.return_value = {
            "paid": False,
            "response_code": 1,
            "message": "Transaction could not be found.",
            "transaction_hash": "",
            "raw": {"responseCode": 1, "responseMessage": "Transaction could not be found.", "data": None},
        }
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-UNPAID-1",
            payment_method="KHQR",
            amount_usd=Decimal("55.00"),
            amount_khr=225500,
            status="PENDING",
            khqr_md5="unpaid_md5_hash_001",
            transaction_reference="unpaid_md5_hash_001",
        )

        res = api_client.post(f"/api/v1/payments/{payment.id}/verify/", format="json")
        assert res.status_code == status.HTTP_200_OK
        assert res.json()["status"] == "PENDING"
        assert res.json()["paid"] is False

        payment.refresh_from_db()
        assert payment.status == "PENDING"
        assert payment.paid_at is None
        mock_notify.assert_not_called()
        assert PaymentTransaction.objects.filter(payment=payment, action="BAKONG_CHECK").exists()

    @override_settings(BAKONG_API_TOKEN="")
    def test_verify_fails_closed_when_bakong_token_missing(self, api_client):
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-NOTOKEN",
            payment_method="KHQR",
            amount_usd=Decimal("25.00"),
            status="PENDING",
            khqr_md5="missing_token_md5",
        )
        res = api_client.post(f"/api/v1/payments/{payment.id}/verify/", format="json")
        assert res.status_code == status.HTTP_503_SERVICE_UNAVAILABLE
        payment.refresh_from_db()
        assert payment.status == "PENDING"

    @override_settings(PAYMENT_SANDBOX_ENABLED=False)
    def test_sandbox_confirm_returns_404_when_disabled(self, api_client):
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-SB-OFF",
            payment_method="KHQR",
            amount_usd=Decimal("25.00"),
            status="PENDING",
        )
        res = api_client.post(f"/api/v1/payments/{payment.id}/sandbox-confirm/", format="json")
        assert res.status_code == status.HTTP_404_NOT_FOUND
        payment.refresh_from_db()
        assert payment.status == "PENDING"

    @override_settings(PAYMENT_SANDBOX_ENABLED=True)
    def test_sandbox_confirm_returns_404_in_production_env(self, api_client, monkeypatch):
        monkeypatch.setenv("DJANGO_ENV", "production")
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-SB-PROD",
            payment_method="KHQR",
            amount_usd=Decimal("25.00"),
            status="PENDING",
        )
        res = api_client.post(f"/api/v1/payments/{payment.id}/sandbox-confirm/", format="json")
        assert res.status_code == status.HTTP_404_NOT_FOUND
        payment.refresh_from_db()
        assert payment.status == "PENDING"

    @override_settings(PAYMENT_SANDBOX_ENABLED=True)
    @patch("apps.payments.services.OrderServiceClient.notify_order_paid")
    def test_sandbox_confirm_succeeds_in_dev_when_enabled(self, mock_notify, api_client, monkeypatch):
        monkeypatch.setenv("DJANGO_ENV", "development")
        mock_notify.return_value = True
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-SB-DEV",
            payment_method="KHQR",
            amount_usd=Decimal("32.00"),
            status="PENDING",
        )
        res = api_client.post(f"/api/v1/payments/{payment.id}/sandbox-confirm/", format="json")
        assert res.status_code == status.HTTP_200_OK
        assert res.json()["paid"] is True
        payment.refresh_from_db()
        assert payment.status == "COMPLETED"
        mock_notify.assert_called_once_with(order_id=str(payment.order_id), payment_id=str(payment.id))


@pytest.mark.django_db
class TestBakongWebhookHMAC:

    @override_settings(BAKONG_WEBHOOK_SECRET="super-secret-bakong-hmac-key")
    @patch("apps.payments.services.OrderServiceClient.notify_order_paid")
    def test_webhook_rejects_invalid_and_accepts_valid_hmac(self, mock_notify, api_client):
        mock_notify.return_value = True
        md5_val = "webhook_md5_hash_777"
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-WH-01",
            payment_method="KHQR",
            amount_usd=Decimal("40.00"),
            status="PENDING",
            khqr_md5=md5_val,
            transaction_reference=md5_val,
        )
        body_bytes = json.dumps({"md5": md5_val, "status": "SUCCESS"}).encode("utf-8")

        # Missing signature -> 401
        res_missing = api_client.post(
            "/api/v1/payments/webhooks/bakong/",
            data=body_bytes,
            content_type="application/json",
        )
        assert res_missing.status_code == status.HTTP_401_UNAUTHORIZED

        # Invalid signature -> 401
        res_bad = api_client.post(
            "/api/v1/payments/webhooks/bakong/",
            data=body_bytes,
            content_type="application/json",
            HTTP_X_BAKONG_SIGNATURE="sha256=deadbeef",
        )
        assert res_bad.status_code == status.HTTP_401_UNAUTHORIZED

        # Valid HMAC-SHA256 signature -> 200 & COMPLETED
        sig = hmac.new(b"super-secret-bakong-hmac-key", body_bytes, hashlib.sha256).hexdigest()
        res_ok = api_client.post(
            "/api/v1/payments/webhooks/bakong/",
            data=body_bytes,
            content_type="application/json",
            HTTP_X_BAKONG_SIGNATURE=f"sha256={sig}",
        )
        assert res_ok.status_code == status.HTTP_200_OK
        payment.refresh_from_db()
        assert payment.status == "COMPLETED"
        mock_notify.assert_called_once()

        # Idempotent replay
        res_replay = api_client.post(
            "/api/v1/payments/webhooks/bakong/",
            data=body_bytes,
            content_type="application/json",
            HTTP_X_BAKONG_SIGNATURE=sig,
        )
        assert res_replay.status_code == status.HTTP_200_OK
        assert "already processed" in res_replay.json()["message"].lower()
        assert mock_notify.call_count == 1


@pytest.mark.django_db
class TestAdminPaymentManagementAPIs:

    def test_admin_endpoints_enforce_staff_rbac(self, api_client):
        payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-RBAC-1",
            payment_method="COD",
            amount_usd=Decimal("18.00"),
            status="PENDING",
        )
        customer_headers = _auth_header(is_staff=False, role="customer")

        for method, url in [
            ("get", "/api/v1/payments/admin/"),
            ("get", "/api/v1/payments/admin/stats/"),
            ("get", f"/api/v1/payments/admin/{payment.id}/"),
            ("post", f"/api/v1/payments/admin/{payment.id}/reconcile/"),
        ]:
            res_anon = getattr(api_client, method)(url, format="json")
            assert res_anon.status_code == status.HTTP_403_FORBIDDEN

            res_cust = getattr(api_client, method)(url, format="json", **customer_headers)
            assert res_cust.status_code == status.HTTP_403_FORBIDDEN

    def test_admin_list_filters_stats_and_detail(self, api_client):
        staff_headers = _auth_header(is_staff=True, role="staff")

        p1 = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-ADM-001",
            payment_method="KHQR",
            amount_usd=Decimal("100.00"),
            amount_khr=410000,
            status="COMPLETED",
            khqr_md5="md5_adm_001",
            transaction_reference="md5_adm_001",
            paid_at=timezone.now(),
        )
        PaymentTransaction.objects.create(payment=p1, action="CREATED", raw_data={})
        PaymentTransaction.objects.create(payment=p1, action="CONFIRMED", raw_data={})

        Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-ADM-002",
            payment_method="COD",
            amount_usd=Decimal("45.00"),
            amount_khr=184500,
            status="PENDING",
        )
        Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-ADM-003",
            payment_method="KHQR",
            amount_usd=Decimal("30.00"),
            amount_khr=123000,
            status="PENDING",
            expires_at=timezone.now() - timedelta(minutes=5),
        )
        Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-ADM-004",
            payment_method="KHQR",
            amount_usd=Decimal("20.00"),
            amount_khr=82000,
            status="REFUNDED",
        )

        # List with method + search filter
        res_list = api_client.get("/api/v1/payments/admin/?payment_method=COD&search=CLO-ADM-002", **staff_headers)
        assert res_list.status_code == status.HTTP_200_OK
        assert res_list.json()["count"] == 1
        assert res_list.json()["results"][0]["order_number"] == "CLO-ADM-002"

        # Stats endpoint
        res_stats = api_client.get("/api/v1/payments/admin/stats/", **staff_headers)
        assert res_stats.status_code == status.HTTP_200_OK
        stats = res_stats.json()
        assert stats["total_payments"] == 4
        assert stats["total_settled_khqr_usd"] == "100.00"
        assert stats["settled_khqr_count"] == 1
        assert stats["pending_cod_usd"] == "45.00"
        assert stats["pending_cod_count"] == 1
        assert stats["pending_khqr_count"] == 1
        assert stats["expired_khqr_count"] == 1
        assert stats["refunded_usd"] == "20.00"
        assert stats["refunded_count"] == 1

        # Detail endpoint includes immutable transaction timeline
        res_detail = api_client.get(f"/api/v1/payments/admin/{p1.id}/", **staff_headers)
        assert res_detail.status_code == status.HTTP_200_OK
        assert len(res_detail.json()["transactions"]) == 2

    @patch("apps.payments.services.OrderServiceClient.notify_order_refunded")
    @patch("apps.payments.services.OrderServiceClient.notify_order_paid")
    def test_admin_reconcile_cod_collection_and_refund(self, mock_paid, mock_refunded, api_client):
        mock_paid.return_value = True
        mock_refunded.return_value = True
        staff_headers = _auth_header(is_staff=True, role="staff")

        cod_payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-COD-001",
            payment_method="COD",
            amount_usd=Decimal("60.00"),
            amount_khr=246000,
            status="PENDING",
        )

        # Cannot refund PENDING payment
        res_bad_refund = api_client.post(
            f"/api/v1/payments/admin/{cod_payment.id}/reconcile/",
            {"action": "MARK_REFUNDED", "notes": "Too early"},
            format="json",
            **staff_headers,
        )
        assert res_bad_refund.status_code == status.HTTP_400_BAD_REQUEST

        # Mark COD cash collected
        res_collect = api_client.post(
            f"/api/v1/payments/admin/{cod_payment.id}/reconcile/",
            {"action": "MARK_COD_COLLECTED", "notes": "Rider handed over $60 cash", "reference": "COD-RCPT-001"},
            format="json",
            **staff_headers,
        )
        assert res_collect.status_code == status.HTTP_200_OK
        assert res_collect.json()["reconciled"] is True
        cod_payment.refresh_from_db()
        assert cod_payment.status == "COMPLETED"
        assert cod_payment.transaction_reference == "COD-RCPT-001"
        mock_paid.assert_called_once()

        # Refund the now-COMPLETED payment
        res_refund = api_client.post(
            f"/api/v1/payments/admin/{cod_payment.id}/reconcile/",
            {"action": "MARK_REFUNDED", "notes": "Customer returned item"},
            format="json",
            **staff_headers,
        )
        assert res_refund.status_code == status.HTTP_200_OK
        assert res_refund.json()["status"] == "REFUNDED"
        cod_payment.refresh_from_db()
        assert cod_payment.status == "REFUNDED"
        mock_refunded.assert_called_once()

    @patch("apps.payments.services.OrderServiceClient.notify_order_paid")
    @patch("apps.payments.views.BakongClient.check_transaction_by_md5")
    def test_admin_reconcile_reverify_khqr(self, mock_bakong, mock_paid, api_client):
        mock_paid.return_value = True
        mock_bakong.return_value = {
            "paid": True,
            "response_code": 0,
            "message": "Success",
            "transaction_hash": "tx_admin_reverify",
            "raw": {"responseCode": 0, "data": {"hash": "tx_admin_reverify"}},
        }
        staff_headers = _auth_header(is_staff=True, role="staff")

        khqr_payment = Payment.objects.create(
            order_id=uuid.uuid4(),
            order_number="CLO-KHQR-ADM",
            payment_method="KHQR",
            amount_usd=Decimal("75.00"),
            amount_khr=307500,
            status="PENDING",
            khqr_md5="admin_reverify_md5",
            transaction_reference="admin_reverify_md5",
        )

        # MARK_COD_COLLECTED must reject KHQR
        res_wrong = api_client.post(
            f"/api/v1/payments/admin/{khqr_payment.id}/reconcile/",
            {"action": "MARK_COD_COLLECTED"},
            format="json",
            **staff_headers,
        )
        assert res_wrong.status_code == status.HTTP_400_BAD_REQUEST

        # REVERIFY_KHQR succeeds
        res_ok = api_client.post(
            f"/api/v1/payments/admin/{khqr_payment.id}/reconcile/",
            {"action": "REVERIFY_KHQR", "notes": "Manual bank check"},
            format="json",
            **staff_headers,
        )
        assert res_ok.status_code == status.HTTP_200_OK
        assert res_ok.json()["reconciled"] is True
        khqr_payment.refresh_from_db()
        assert khqr_payment.status == "COMPLETED"
        mock_paid.assert_called_once()
