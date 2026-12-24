"""External and internal service HTTP clients for payment-service."""

from __future__ import annotations

import hashlib
import hmac
import os
from typing import Any, Dict, Optional

import requests
from django.conf import settings
from py_common.http_client import get_internal_headers


class OrderServiceUnavailableError(RuntimeError):
    """Raised when order-service cannot be reached or returns an unexpected error."""


class BakongConfigurationError(RuntimeError):
    """Raised when NBC Bakong API credentials are missing or misconfigured."""


class BakongAPIError(RuntimeError):
    """Raised when NBC Bakong OpenAPI fails or returns an invalid response."""


def _order_service_url() -> str:
    url = getattr(settings, "ORDER_SERVICE_URL", "") or os.environ.get(
        "ORDER_SERVICE_URL", "http://order-service:8000"
    )
    return str(url).rstrip("/")


class OrderServiceClient:
    @classmethod
    def get_order_summary(cls, order_id: str, timeout: int = 5) -> Optional[Dict[str, Any]]:
        """
        Fetch authoritative order financial totals from order-service.
        Returns None if order does not exist (404); raises OrderServiceUnavailableError on failure.
        """
        url = f"{_order_service_url()}/internal/orders/{order_id}/summary/"
        try:
            response = requests.get(url, headers=get_internal_headers(), timeout=timeout)
        except requests.RequestException as exc:
            raise OrderServiceUnavailableError(f"Unable to reach order-service: {exc}") from exc

        if response.status_code == 404:
            return None
        if response.status_code != 200:
            raise OrderServiceUnavailableError(
                f"order-service returned unexpected status {response.status_code}."
            )
        try:
            return response.json()
        except ValueError as exc:
            raise OrderServiceUnavailableError("order-service returned invalid JSON.") from exc

    @classmethod
    def notify_order_paid(cls, order_id: str, payment_id: str = "", timeout: int = 5) -> bool:
        """
        Notifies Order Service that payment has succeeded.
        """
        url = f"{_order_service_url()}/internal/orders/{order_id}/status/"
        payload = {
            "payment_status": "PAID",
            "status": "PROCESSING",
            "notes": f"Payment {payment_id} verified successfully.",
        }
        try:
            response = requests.patch(url, json=payload, headers=get_internal_headers(), timeout=timeout)
            return response.status_code == 200
        except requests.RequestException:
            return False

    @classmethod
    def notify_order_refunded(
        cls,
        order_id: str,
        payment_id: str = "",
        notes: str = "",
        timeout: int = 5,
    ) -> bool:
        """
        Notifies Order Service that a payment has been refunded.
        """
        url = f"{_order_service_url()}/internal/orders/{order_id}/status/"
        payload = {
            "payment_status": "REFUNDED",
            "notes": notes or f"Payment {payment_id} refunded by staff.",
        }
        try:
            response = requests.patch(url, json=payload, headers=get_internal_headers(), timeout=timeout)
            return response.status_code == 200
        except requests.RequestException:
            return False


class BakongClient:
    """Client for NBC Bakong OpenAPI transaction verification."""

    @classmethod
    def check_transaction_by_md5(cls, md5: str, timeout: int = 8) -> Dict[str, Any]:
        """
        Verify a KHQR payment settlement against NBC Bakong OpenAPI `/check_transaction_by_md5`.
        Returns a normalized dict:
            {
                "paid": bool,
                "response_code": int | None,
                "message": str,
                "transaction_hash": str,
                "raw": dict,
            }
        """
        api_token = str(getattr(settings, "BAKONG_API_TOKEN", "") or "").strip()
        if not api_token:
            raise BakongConfigurationError("BAKONG_API_TOKEN is not configured.")

        base_url = str(
            getattr(settings, "BAKONG_API_URL", "https://api-bakong.nbc.gov.kh/v1/")
            or "https://api-bakong.nbc.gov.kh/v1/"
        ).rstrip("/")
        url = f"{base_url}/check_transaction_by_md5"

        headers = {
            "Authorization": f"Bearer {api_token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

        try:
            response = requests.post(url, json={"md5": md5}, headers=headers, timeout=timeout)
        except requests.RequestException as exc:
            raise BakongAPIError(f"Failed to contact Bakong API: {exc}") from exc

        if response.status_code >= 500 or response.status_code in (401, 403):
            raise BakongAPIError(f"Bakong API returned HTTP {response.status_code}.")

        try:
            body = response.json()
        except ValueError as exc:
            raise BakongAPIError("Bakong API returned invalid JSON.") from exc

        if not isinstance(body, dict):
            raise BakongAPIError("Bakong API returned unexpected payload format.")

        response_code = body.get("responseCode")
        data = body.get("data")
        message = str(body.get("responseMessage") or "")

        is_paid = response_code == 0 and isinstance(data, dict) and bool(data)
        tx_hash = ""
        if isinstance(data, dict):
            tx_hash = str(data.get("hash") or data.get("externalRef") or "")

        return {
            "paid": is_paid,
            "response_code": response_code,
            "message": message,
            "transaction_hash": tx_hash,
            "raw": body,
        }


def verify_bakong_webhook_signature(raw_body: bytes, signature_header: Optional[str], secret: str) -> bool:
    """
    Verify HMAC-SHA256 webhook signature using constant-time comparison.
    Accepts either raw hex digest or `sha256=<hex_digest>` format.
    """
    if not secret or not signature_header:
        return False

    provided = signature_header.strip()
    if provided.lower().startswith("sha256="):
        provided = provided[7:].strip()

    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(provided.lower(), expected.lower())
