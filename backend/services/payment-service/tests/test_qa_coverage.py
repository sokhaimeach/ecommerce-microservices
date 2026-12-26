"""Expanded QA coverage tests for payment-service HTTP clients, webhook HMAC, and admin edge cases."""

import hashlib
import hmac
import uuid
from decimal import Decimal
from unittest.mock import MagicMock, patch

import pytest
import requests
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APIClient

from apps.payments.client import (
    BakongAPIError,
    BakongClient,
    BakongConfigurationError,
    OrderServiceClient,
    OrderServiceUnavailableError,
    verify_bakong_webhook_signature,
)
from apps.payments.models import Payment, PaymentTransaction


def test_order_service_client_all_paths():
    with patch("apps.payments.client.requests.get", return_value=MagicMock(status_code=200, json=lambda: {"order_id": "1"})):
        assert OrderServiceClient.get_order_summary("1") == {"order_id": "1"}

    with patch("apps.payments.client.requests.get", return_value=MagicMock(status_code=404)):
        assert OrderServiceClient.get_order_summary("missing") is None

    with patch("apps.payments.client.requests.get", return_value=MagicMock(status_code=503)):
        with pytest.raises(OrderServiceUnavailableError):
            OrderServiceClient.get_order_summary("1")

    bad_json = MagicMock(status_code=200)
    bad_json.json.side_effect = ValueError("bad json")
    with patch("apps.payments.client.requests.get", return_value=bad_json):
        with pytest.raises(OrderServiceUnavailableError):
            OrderServiceClient.get_order_summary("1")

    with patch("apps.payments.client.requests.get", side_effect=requests.RequestException("timeout")):
        with pytest.raises(OrderServiceUnavailableError):
            OrderServiceClient.get_order_summary("1")

    with patch("apps.payments.client.requests.patch", return_value=MagicMock(status_code=200)):
        assert OrderServiceClient.notify_order_paid("ord-1", "pay-1") is True
        assert OrderServiceClient.notify_order_refunded("ord-1", "pay-1", "Refunded") is True

    with patch("apps.payments.client.requests.patch", side_effect=requests.RequestException("down")):
        assert OrderServiceClient.notify_order_paid("ord-1", "pay-1") is False
        assert OrderServiceClient.notify_order_refunded("ord-1", "pay-1") is False


@override_settings(BAKONG_API_TOKEN="", BAKONG_API_URL="https://api-bakong.nbc.gov.kh/v1/")
def test_bakong_client_requires_token():
    with pytest.raises(BakongConfigurationError):
        BakongClient.check_transaction_by_md5("abc123")


@override_settings(BAKONG_API_TOKEN="test-bakong-token", BAKONG_API_URL="https://api-bakong.nbc.gov.kh/v1/")
def test_bakong_client_paid_unpaid_and_error_paths():
    paid_resp = MagicMock(
        status_code=200,
        json=lambda: {
            "responseCode": 0,
            "responseMessage": "Success",
            "data": {"hash": "tx-hash-99"},
        },
    )
    with patch("apps.payments.client.requests.post", return_value=paid_resp):
        result = BakongClient.check_transaction_by_md5("md5-paid")
        assert result["paid"] is True
        assert result["transaction_hash"] == "tx-hash-99"

    unpaid_resp = MagicMock(
        status_code=200,
        json=lambda: {"responseCode": 1, "responseMessage": "Transaction not found", "data": None},
    )
    with patch("apps.payments.client.requests.post", return_value=unpaid_resp):
        result = BakongClient.check_transaction_by_md5("md5-pending")
        assert result["paid"] is False

    with patch("apps.payments.client.requests.post", return_value=MagicMock(status_code=502)):
        with pytest.raises(BakongAPIError):
            BakongClient.check_transaction_by_md5("md5-502")

    bad_json = MagicMock(status_code=200)
    bad_json.json.side_effect = ValueError("not json")
    with patch("apps.payments.client.requests.post", return_value=bad_json):
        with pytest.raises(BakongAPIError):
            BakongClient.check_transaction_by_md5("md5-bad-json")

    list_payload = MagicMock(status_code=200, json=lambda: ["unexpected"])
    with patch("apps.payments.client.requests.post", return_value=list_payload):
        with pytest.raises(BakongAPIError):
            BakongClient.check_transaction_by_md5("md5-list")

    with patch("apps.payments.client.requests.post", side_effect=requests.RequestException("network")):
        with pytest.raises(BakongAPIError):
            BakongClient.check_transaction_by_md5("md5-net")


def test_verify_bakong_webhook_signature_variants():
    body = b'{"md5":"abc123","status":"COMPLETED"}'
    secret = "webhook-secret-2026"
    digest = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()

    assert verify_bakong_webhook_signature(body, digest, secret) is True
    assert verify_bakong_webhook_signature(body, f"sha256={digest}", secret) is True
    assert verify_bakong_webhook_signature(body, "sha256=deadbeef", secret) is False
    assert verify_bakong_webhook_signature(body, "", secret) is False
    assert verify_bakong_webhook_signature(body, digest, "") is False


@pytest.mark.django_db
def test_payment_models_str_and_admin_not_found():
    p = Payment.objects.create(
        order_id=uuid.uuid4(),
        order_number="ORD-QA-001",
        payment_method="COD",
        amount_usd=Decimal("40.00"),
        amount_khr=164000,
        status="PENDING",
    )
    tx = PaymentTransaction.objects.create(payment=p, action="CREATED", raw_data={"source": "qa"})
    assert "ORD-QA-001" in str(p)
    assert "CREATED" in str(tx)

    client = APIClient()
    client.credentials(HTTP_X_INTERNAL_SERVICE_KEY="ec-internal-shared-secret-key-2026")
    res = client.get(f"/api/v1/payments/admin/{uuid.uuid4()}/")
    assert res.status_code == status.HTTP_404_NOT_FOUND
