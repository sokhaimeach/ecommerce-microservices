import uuid
from unittest.mock import MagicMock, patch

import pytest
from django.conf import settings
from django.test import override_settings
from py_common.auth import generate_jwt_tokens
from rest_framework import status
from rest_framework.test import APIClient

from apps.notifications.models import Notification


def _jwt_headers(*, user_id: int, is_staff: bool = False) -> dict:
    tokens = generate_jwt_tokens(
        user_id=user_id,
        email=f"user{user_id}@clothes.ec",
        username=f"user{user_id}",
        secret_key=settings.JWT_SECRET_KEY,
        is_staff=is_staff,
        role="staff" if is_staff else "customer",
    )
    return {"HTTP_AUTHORIZATION": f"Bearer {tokens['access']}"}


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestNotificationService:

    def test_health_check(self, api_client):
        response = api_client.get('/health/')
        assert response.status_code == status.HTTP_200_OK
        data = response.json()
        assert data['service'] == 'notification-service'
        assert data['status'] == 'healthy'
        assert data['database'] == 'healthy'

    @override_settings(TELEGRAM_BOT_TOKEN='test-bot-token-123')
    @patch('apps.notifications.tasks.requests.post')
    def test_create_and_dispatch_notification(self, mock_post, api_client):
        mock_resp = MagicMock(status_code=200)
        mock_resp.json.return_value = {"ok": True, "result": {"message_id": 101}}
        mock_post.return_value = mock_resp

        order_uuid = str(uuid.uuid4())
        payload = {
            "user_id": 5,
            "order_id": order_uuid,
            "channel": "TELEGRAM",
            "recipient": "@customer_telegram",
            "subject": "Order Confirmed",
            "message": "Your order has been paid and confirmed!",
        }
        # 1. Unauthenticated request without X-Internal-Service-Key is rejected
        unauth_res = api_client.post('/internal/notifications/', payload, format='json')
        assert unauth_res.status_code == status.HTTP_403_FORBIDDEN

        # 2. Authenticated internal request succeeds
        res = api_client.post(
            '/internal/notifications/',
            payload,
            format='json',
            HTTP_X_INTERNAL_SERVICE_KEY=settings.INTERNAL_SERVICE_KEY,
        )
        assert res.status_code == status.HTTP_201_CREATED
        data = res.json()
        assert data['recipient'] == "@customer_telegram"
        assert data['status'] == "SENT"
        assert data['sent_at'] is not None
        assert Notification.objects.filter(id=data['id']).exists()

    def test_notification_list_and_detail_for_authenticated_owner(self, api_client):
        n = Notification.objects.create(
            user_id=10,
            channel="EMAIL",
            recipient="client@example.com",
            subject="Invoice Available",
            message="Please find your invoice attached.",
            status="SENT",
        )
        owner_headers = _jwt_headers(user_id=10, is_staff=False)

        # List
        list_res = api_client.get('/api/v1/notifications/', **owner_headers)
        assert list_res.status_code == status.HTTP_200_OK
        results = list_res.json()['results'] if 'results' in list_res.json() else list_res.json()
        assert len(results) == 1
        assert results[0]['id'] == str(n.id)

        # Detail
        detail_res = api_client.get(f'/api/v1/notifications/{n.id}/', **owner_headers)
        assert detail_res.status_code == status.HTTP_200_OK
        assert detail_res.json()['recipient'] == "client@example.com"
