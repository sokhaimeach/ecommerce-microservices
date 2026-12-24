import uuid
from unittest.mock import MagicMock, patch

import pytest
import requests
from django.conf import settings
from django.core import mail
from django.test import override_settings
from py_common.auth import generate_jwt_tokens
from rest_framework import status
from rest_framework.test import APIClient

from apps.notifications.models import Notification
from apps.notifications.tasks import (
    send_email_notification,
    send_telegram_notification,
)
from apps.notifications.templates import render_transactional_email


def _jwt_headers(*, user_id: int, is_staff: bool = False) -> dict:
    tokens = generate_jwt_tokens(
        user_id=user_id,
        email=f"u{user_id}@clothes.ec",
        username=f"u{user_id}",
        secret_key=settings.JWT_SECRET_KEY,
        is_staff=is_staff,
        role="staff" if is_staff else "customer",
    )
    return {"HTTP_AUTHORIZATION": f"Bearer {tokens['access']}"}


@pytest.fixture
def api_client():
    return APIClient()


class TestEmailTemplateRendering:

    def test_renders_branded_html_and_plain_text_and_escapes_xss(self):
        text_body, html_body = render_transactional_email(
            subject="Order <script>alert(1)</script> Confirmed",
            message="Thank you!\nYour KHQR payment was received.",
            order_id="CLO-20261224-0001",
        )
        assert "CLOTHES" in text_body
        assert "CLO-20261224-0001" in text_body
        assert "REFINED ATELIER" in html_body
        assert "<script>" not in html_body
        assert "&lt;script&gt;alert(1)&lt;/script&gt;" in html_body
        assert "<br/>" in html_body


@pytest.mark.django_db
class TestEmailAndTelegramWorkers:

    def test_email_dispatch_and_idempotency_deduplication(self, api_client):
        mail.outbox.clear()
        order_uuid = str(uuid.uuid4())
        idem_key = f"order_paid_email:{order_uuid}"
        payload = {
            "user_id": 42,
            "order_id": order_uuid,
            "idempotency_key": idem_key,
            "channel": "EMAIL",
            "recipient": "sophea@clothes.ec",
            "subject": "Payment Receipt - CLO-20261224-8888",
            "message": "Your Bakong KHQR payment of $65.00 has been confirmed.",
        }
        headers = {"HTTP_X_INTERNAL_SERVICE_KEY": settings.INTERNAL_SERVICE_KEY}

        # 1. First internal enqueue sends 1 multipart email
        res1 = api_client.post("/internal/notifications/", payload, format="json", **headers)
        assert res1.status_code == status.HTTP_201_CREATED
        assert res1.json()["status"] == "SENT"
        assert len(mail.outbox) == 1
        sent_email = mail.outbox[0]
        assert sent_email.to == ["sophea@clothes.ec"]
        assert "CLOTHES" in sent_email.body
        assert len(sent_email.alternatives) == 1
        assert sent_email.alternatives[0][1] == "text/html"

        # 2. Duplicate API call with same idempotency_key returns 200 and sends ZERO duplicate emails
        res2 = api_client.post("/internal/notifications/", payload, format="json", **headers)
        assert res2.status_code == status.HTTP_200_OK
        assert res2.json()["id"] == res1.json()["id"]
        assert len(mail.outbox) == 1

        # 3. Duplicate direct Celery task run is a strict no-op (ALREADY_SENT)
        task_res = send_email_notification.apply(args=[res1.json()["id"]]).get()
        assert task_res["status"] == "ALREADY_SENT"
        assert len(mail.outbox) == 1

    @override_settings(TELEGRAM_BOT_TOKEN="bot-secret-token", TELEGRAM_CHAT_ID="-1001234567")
    @patch("apps.notifications.tasks.requests.post")
    def test_telegram_worker_retries_transient_http_failure_and_succeeds(self, mock_post):
        ok_resp = MagicMock(status_code=200)
        ok_resp.json.return_value = {"ok": True, "result": {"message_id": 55}}
        # First 2 calls fail with network error / HTTP 502, 3rd succeeds
        bad_resp = MagicMock(status_code=502, text="Bad Gateway")
        mock_post.side_effect = [requests.ConnectionError("timeout"), bad_resp, ok_resp]

        notification = Notification.objects.create(
            user_id=7,
            channel="TELEGRAM",
            recipient="@ops_channel",
            subject="New Paid Order",
            message="Order #CLO-999 paid via KHQR.",
            status="PENDING",
        )

        result = send_telegram_notification.delay(str(notification.id)).get()
        assert result["status"] == "SENT"
        assert mock_post.call_count == 3

        notification.refresh_from_db()
        assert notification.status == "SENT"
        assert notification.retry_count == 2
        assert notification.sent_at is not None

        # Duplicate task run sends zero duplicate Telegram messages
        dup_result = send_telegram_notification.delay(str(notification.id)).get()
        assert dup_result["status"] == "ALREADY_SENT"
        assert mock_post.call_count == 3

    @override_settings(TELEGRAM_BOT_TOKEN="bot-secret-token")
    @patch("apps.notifications.tasks.requests.post")
    def test_telegram_worker_marks_failed_after_max_retries(self, mock_post):
        mock_post.side_effect = requests.ConnectionError("persistent network failure")
        notification = Notification.objects.create(
            user_id=8,
            channel="TELEGRAM",
            recipient="123456789",
            subject="Alert",
            message="Test persistent failure",
            status="PENDING",
        )

        result = send_telegram_notification.delay(str(notification.id)).get()
        assert result["status"] == "FAILED"

        notification.refresh_from_db()
        assert notification.status == "FAILED"
        assert notification.retry_count == 6  # initial attempt + 5 retries
        assert "persistent network failure" in notification.error_message


@pytest.mark.django_db
class TestNotificationEndpointRBAC:

    def test_anonymous_reads_return_401_unauthorized(self, api_client):
        n = Notification.objects.create(
            user_id=10,
            channel="EMAIL",
            recipient="owner@clothes.ec",
            subject="Private Receipt",
            message="Private order details.",
            status="SENT",
        )
        list_res = api_client.get("/api/v1/notifications/")
        assert list_res.status_code == status.HTTP_401_UNAUTHORIZED

        detail_res = api_client.get(f"/api/v1/notifications/{n.id}/")
        assert detail_res.status_code == status.HTTP_401_UNAUTHORIZED

    def test_customer_cannot_read_other_users_notifications_and_staff_can_read_all(self, api_client):
        n_user10 = Notification.objects.create(
            user_id=10,
            channel="EMAIL",
            recipient="u10@clothes.ec",
            subject="User 10 Order",
            message="User 10 message",
            status="SENT",
        )
        n_user20 = Notification.objects.create(
            user_id=20,
            channel="EMAIL",
            recipient="u20@clothes.ec",
            subject="User 20 Order",
            message="User 20 message",
            status="SENT",
        )

        u10_headers = _jwt_headers(user_id=10, is_staff=False)
        staff_headers = _jwt_headers(user_id=1, is_staff=True)

        # Customer 10 trying to query ?user_id=20 still only gets their own notification
        res_cust_list = api_client.get("/api/v1/notifications/?user_id=20", **u10_headers)
        assert res_cust_list.status_code == status.HTTP_200_OK
        ids = [item["id"] for item in res_cust_list.json()["results"]]
        assert ids == [str(n_user10.id)]

        # Customer 10 requesting User 20's notification by UUID receives 404
        res_cust_idor = api_client.get(f"/api/v1/notifications/{n_user20.id}/", **u10_headers)
        assert res_cust_idor.status_code == status.HTTP_404_NOT_FOUND

        # Staff can read all notifications and filter by user_id
        res_staff_all = api_client.get("/api/v1/notifications/", **staff_headers)
        assert res_staff_all.status_code == status.HTTP_200_OK
        assert res_staff_all.json()["count"] == 2

        res_staff_filter = api_client.get("/api/v1/notifications/?user_id=20", **staff_headers)
        assert res_staff_filter.status_code == status.HTTP_200_OK
        assert res_staff_filter.json()["count"] == 1
        assert res_staff_filter.json()["results"][0]["id"] == str(n_user20.id)
