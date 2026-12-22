"""Exploit regression & auth security test suite for user-service (TASK-012)."""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest
from django.db import IntegrityError
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.authentication import generate_tokens_for_user
from apps.accounts.models import CustomerAddress, User
from py_common.auth import set_redis_client_override


class FakeRedis:
    def __init__(self):
        self.store = {}

    def setex(self, key: str, ttl: int, value: str):
        self.store[key] = (value, ttl)

    def exists(self, key: str) -> int:
        return 1 if key in self.store else 0


@pytest.fixture(autouse=True)
def fake_redis_blocklist(monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-google-client-id.apps.googleusercontent.com")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-google-client-secret")
    fake = FakeRedis()
    set_redis_client_override(fake)
    yield fake
    set_redis_client_override(None)


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestAuthSecurityHardening:
    def test_google_auth_rejects_raw_email_takeover_bypass(self, api_client):
        User.objects.create_user(
            email="admin@clothes.ec",
            username="admin_clothes",
            password="StrongPassword123!",
            is_staff=True,
            is_superuser=True,
        )
        resp = api_client.post(
            "/api/v1/auth/google/",
            {"email": "admin@clothes.ec", "name": "Attacker"},
            format="json",
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_google_auth_code_requires_explicit_redirect_uri(self, api_client):
        resp = api_client.post(
            "/api/v1/auth/google/",
            {"code": "auth-code-without-redirect-uri"},
            format="json",
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_google_auth_code_rejects_unverified_email(self, api_client):
        token_resp = MagicMock(ok=True, status_code=200)
        token_resp.json.return_value = {"access_token": "google-access-token"}

        userinfo_resp = MagicMock(ok=True, status_code=200)
        userinfo_resp.json.return_value = {
            "email": "unverified@example.com",
            "email_verified": False,
            "name": "Unverified User",
        }

        with (
            patch("apps.accounts.views.requests.post", return_value=token_resp),
            patch("apps.accounts.views.requests.get", return_value=userinfo_resp),
        ):
            resp = api_client.post(
                "/api/v1/auth/google/",
                {
                    "code": "valid-auth-code",
                    "redirect_uri": "http://localhost:4200/auth/callback/google",
                },
                format="json",
            )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(email="unverified@example.com").exists()

    def test_google_auth_code_success_provisions_non_staff_user(self, api_client):
        token_resp = MagicMock(ok=True, status_code=200)
        token_resp.json.return_value = {"access_token": "google-access-token"}

        userinfo_resp = MagicMock(ok=True, status_code=200)
        userinfo_resp.json.return_value = {
            "email": "verified.buyer@gmail.com",
            "email_verified": True,
            "name": "Verified Buyer",
        }

        with (
            patch("apps.accounts.views.requests.post", return_value=token_resp) as mock_post,
            patch("apps.accounts.views.requests.get", return_value=userinfo_resp),
        ):
            resp = api_client.post(
                "/api/v1/auth/google/",
                {
                    "code": "valid-auth-code",
                    "redirect_uri": "http://localhost:4200/auth/callback/google",
                },
                format="json",
            )
        assert resp.status_code == status.HTTP_201_CREATED
        assert mock_post.call_args.kwargs["data"]["redirect_uri"] == "http://localhost:4200/auth/callback/google"
        user = User.objects.get(email="verified.buyer@gmail.com")
        assert user.is_staff is False
        assert user.is_superuser is False

    def test_google_id_token_rejects_wrong_audience(self, api_client):
        verify_resp = MagicMock(ok=True, status_code=200)
        verify_resp.json.return_value = {
            "aud": "other-evil-app.apps.googleusercontent.com",
            "email": "victim@gmail.com",
            "email_verified": "true",
            "name": "Victim",
        }
        with patch("apps.accounts.views.requests.get", return_value=verify_resp):
            resp = api_client.post(
                "/api/v1/auth/google/",
                {"id_token": "forged-audience-id-token"},
                format="json",
            )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(email="victim@gmail.com").exists()

    def test_google_id_token_rejects_unverified_email(self, api_client):
        verify_resp = MagicMock(ok=True, status_code=200)
        verify_resp.json.return_value = {
            "aud": "test-google-client-id.apps.googleusercontent.com",
            "email": "unverified.id@gmail.com",
            "email_verified": "false",
            "name": "Unverified",
        }
        with patch("apps.accounts.views.requests.get", return_value=verify_resp):
            resp = api_client.post(
                "/api/v1/auth/google/",
                {"id_token": "unverified-email-id-token"},
                format="json",
            )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_google_id_token_rejects_invalid_token(self, api_client):
        verify_resp = MagicMock(ok=False, status_code=400)
        with patch("apps.accounts.views.requests.get", return_value=verify_resp):
            resp = api_client.post(
                "/api/v1/auth/google/",
                {"id_token": "invalid-token"},
                format="json",
            )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_patch_users_me_cannot_escalate_privileges(self, api_client):
        user = User.objects.create_user(
            email="customer@clothes.ec",
            username="customer1",
            password="Password123!",
            is_staff=False,
            is_superuser=False,
            is_active=True,
        )
        tokens = generate_tokens_for_user(user)
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")

        resp = api_client.patch(
            "/api/v1/users/me/",
            {
                "first_name": "Updated",
                "role": "staff",
                "is_staff": True,
                "is_superuser": True,
                "is_active": False,
            },
            format="json",
        )
        assert resp.status_code == status.HTTP_200_OK
        user.refresh_from_db()
        assert user.first_name == "Updated"
        assert user.role == User.Role.CUSTOMER
        assert user.is_staff is False
        assert user.is_superuser is False
        assert user.is_active is True

    def test_user_detail_by_id_requires_staff_or_admin(self, api_client):
        customer = User.objects.create_user(
            email="cust@clothes.ec", username="cust", password="Password123!"
        )
        target = User.objects.create_user(
            email="other@clothes.ec", username="other", password="Password123!"
        )
        staff = User.objects.create_user(
            email="staff@clothes.ec", username="staff", password="Password123!", is_staff=True
        )

        cust_tokens = generate_tokens_for_user(customer)
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {cust_tokens['access']}")
        denied = api_client.get(f"/api/v1/users/{target.id}/")
        assert denied.status_code == status.HTTP_403_FORBIDDEN

        staff_tokens = generate_tokens_for_user(staff)
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {staff_tokens['access']}")
        allowed = api_client.get(f"/api/v1/users/{target.id}/")
        assert allowed.status_code == status.HTTP_200_OK
        assert allowed.data["email"] == "other@clothes.ec"

    def test_logout_revokes_access_and_refresh_tokens(self, api_client):
        user = User.objects.create_user(
            email="logout@clothes.ec", username="logout_u", password="Password123!"
        )
        tokens = generate_tokens_for_user(user)
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")

        logout_resp = api_client.post(
            "/api/v1/auth/logout/",
            {"refresh": tokens["refresh"]},
            format="json",
        )
        assert logout_resp.status_code == status.HTTP_200_OK

        # Logged-out access token must fail with 401
        me_resp = api_client.get("/api/v1/users/me/")
        assert me_resp.status_code == status.HTTP_401_UNAUTHORIZED

        # Logged-out refresh token must also fail with 401
        api_client.credentials()
        refresh_resp = api_client.post(
            "/api/v1/auth/refresh/",
            {"refresh": tokens["refresh"]},
            format="json",
        )
        assert refresh_resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_refresh_token_rotation_revokes_old_refresh_token(self, api_client):
        user = User.objects.create_user(
            email="rotate@clothes.ec", username="rotate_u", password="Password123!"
        )
        tokens = generate_tokens_for_user(user)

        first = api_client.post(
            "/api/v1/auth/refresh/",
            {"refresh": tokens["refresh"]},
            format="json",
        )
        assert first.status_code == status.HTTP_200_OK
        assert "access" in first.data
        assert "refresh" in first.data
        assert first.data["refresh"] != tokens["refresh"]

        # Replaying rotated-out refresh token must fail with 401
        replay = api_client.post(
            "/api/v1/auth/refresh/",
            {"refresh": tokens["refresh"]},
            format="json",
        )
        assert replay.status_code == status.HTTP_401_UNAUTHORIZED

    def test_partial_unique_index_prevents_two_default_addresses(self):
        user = User.objects.create_user(
            email="addr@clothes.ec", username="addr_u", password="Password123!"
        )
        CustomerAddress.objects.create(
            user=user,
            full_name="Address One",
            phone="012111222",
            street_address="St 1",
            is_default=True,
        )
        # Non-default addresses are allowed
        CustomerAddress.objects.create(
            user=user,
            full_name="Address Two",
            phone="012111223",
            street_address="St 2",
            is_default=False,
        )
        # Second default address for same user violates partial unique constraint
        with pytest.raises(IntegrityError):
            CustomerAddress.objects.create(
                user=user,
                full_name="Address Three",
                phone="012111224",
                street_address="St 3",
                is_default=True,
            )
