"""Unit & RBAC tests for User.role, password change, customer directory, and staff role management (TASK-013)."""

from __future__ import annotations

import pytest
from django.core.management import call_command
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.authentication import decode_token, generate_tokens_for_user
from apps.accounts.models import CustomerAddress, User


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def accounts_fixture(db):
    superuser = User.objects.create_user(
        email="super@clothes.ec",
        username="super_admin",
        first_name="Super",
        last_name="Admin",
        password="SuperStrongPassword123!",
        role=User.Role.STAFF,
        is_staff=True,
        is_superuser=True,
    )
    staff = User.objects.create_user(
        email="staff@clothes.ec",
        username="staff_ops",
        first_name="Ops",
        last_name="Staff",
        password="StaffStrongPassword123!",
        role=User.Role.STAFF,
        is_staff=True,
        is_superuser=False,
    )
    rider = User.objects.create_user(
        email="rider@clothes.ec",
        username="rider_one",
        first_name="Dara",
        last_name="Sok",
        phone="012777888",
        telegram="@rider_dara",
        password="RiderStrongPassword123!",
        role=User.Role.RIDER,
        is_staff=False,
        is_superuser=False,
    )
    customer_pp = User.objects.create_user(
        email="sophea@gmail.com",
        username="sophea_pp",
        first_name="Sophea",
        last_name="Chan",
        phone="012889977",
        telegram="@sopheachan",
        password="CustomerPassword123!",
        role=User.Role.CUSTOMER,
    )
    CustomerAddress.objects.create(
        user=customer_pp,
        full_name="Sophea Chan",
        phone="012889977",
        city_province="Phnom Penh",
        khan_district="Chamkarmon",
        street_address="St 310",
        is_default=True,
    )
    customer_sr = User.objects.create_user(
        email="vireak@outlook.com",
        username="vireak_sr",
        first_name="Vireak",
        last_name="Roth",
        phone="098554433",
        telegram="@vireak_sr",
        password="CustomerPassword123!",
        role=User.Role.CUSTOMER,
        is_active=False,
    )
    CustomerAddress.objects.create(
        user=customer_sr,
        full_name="Vireak Roth",
        phone="098554433",
        city_province="Siem Reap",
        khan_district="Krong Siem Reap",
        street_address="St 07",
        is_default=True,
    )
    return {
        "superuser": superuser,
        "staff": staff,
        "rider": rider,
        "customer_pp": customer_pp,
        "customer_sr": customer_sr,
    }


def _auth(client: APIClient, user: User) -> APIClient:
    tokens = generate_tokens_for_user(user)
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    return client


@pytest.mark.django_db
class TestUserRoleAndSeeding:
    def test_seed_users_creates_courier_and_is_idempotent(self):
        call_command("seed_users")
        call_command("seed_users")

        admin = User.objects.get(email="admin@clothes.ec")
        rider = User.objects.get(email="rider@clothes.ec")
        customer = User.objects.get(email="sophea.chan@gmail.com")

        assert admin.role == User.Role.STAFF
        assert admin.is_staff is True
        assert admin.is_superuser is True

        assert rider.role == User.Role.RIDER
        assert rider.is_staff is False
        assert rider.is_superuser is False
        assert rider.addresses.filter(is_default=True).exists()

        assert customer.role == User.Role.CUSTOMER

    def test_jwt_access_token_encodes_user_role(self, accounts_fixture):
        rider_tokens = generate_tokens_for_user(accounts_fixture["rider"])
        payload = decode_token(rider_tokens["access"], token_type="access")
        assert payload["role"] == "rider"
        assert payload["is_staff"] is False

        staff_tokens = generate_tokens_for_user(accounts_fixture["staff"])
        staff_payload = decode_token(staff_tokens["access"], token_type="access")
        assert staff_payload["role"] == "staff"
        assert staff_payload["is_staff"] is True


@pytest.mark.django_db
class TestPasswordChangeAPI:
    def test_password_change_requires_authentication(self, api_client):
        resp = api_client.post(
            "/api/v1/auth/password/change/",
            {"current_password": "OldPassword123!", "new_password": "NewStrongPassword456!"},
            format="json",
        )
        assert resp.status_code == status.HTTP_401_UNAUTHORIZED

    def test_password_change_rejects_wrong_current_password(self, api_client, accounts_fixture):
        _auth(api_client, accounts_fixture["customer_pp"])
        resp = api_client.post(
            "/api/v1/auth/password/change/",
            {"current_password": "WrongPassword!", "new_password": "NewStrongPassword456!"},
            format="json",
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_password_change_rejects_mismatch_same_and_weak_passwords(self, api_client, accounts_fixture):
        _auth(api_client, accounts_fixture["customer_pp"])

        mismatch = api_client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": "CustomerPassword123!",
                "new_password": "NewStrongPassword456!",
                "confirm_password": "DifferentPassword789!",
            },
            format="json",
        )
        assert mismatch.status_code == status.HTTP_400_BAD_REQUEST

        same = api_client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": "CustomerPassword123!",
                "new_password": "CustomerPassword123!",
            },
            format="json",
        )
        assert same.status_code == status.HTTP_400_BAD_REQUEST

        weak = api_client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": "CustomerPassword123!",
                "new_password": "12345678",
            },
            format="json",
        )
        assert weak.status_code == status.HTTP_400_BAD_REQUEST

    def test_password_change_succeeds_and_updates_login_credentials(self, api_client, accounts_fixture):
        customer = accounts_fixture["customer_pp"]
        _auth(api_client, customer)

        resp = api_client.post(
            "/api/v1/auth/password/change/",
            {
                "current_password": "CustomerPassword123!",
                "new_password": "FreshAtelierPassword987!",
                "confirm_password": "FreshAtelierPassword987!",
            },
            format="json",
        )
        assert resp.status_code == status.HTTP_200_OK
        assert "tokens" in resp.data
        assert "access" in resp.data["tokens"]

        api_client.credentials()
        old_login = api_client.post(
            "/api/v1/auth/login/",
            {"email": customer.email, "password": "CustomerPassword123!"},
            format="json",
        )
        assert old_login.status_code == status.HTTP_400_BAD_REQUEST

        new_login = api_client.post(
            "/api/v1/auth/login/",
            {"email": customer.email, "password": "FreshAtelierPassword987!"},
            format="json",
        )
        assert new_login.status_code == status.HTTP_200_OK


@pytest.mark.django_db
class TestAdminCustomerDirectoryAPI:
    def test_customer_directory_denies_non_staff(self, api_client, accounts_fixture):
        # Anonymous
        anon = api_client.get("/api/v1/users/admin/customers/")
        assert anon.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN)

        # Customer
        _auth(api_client, accounts_fixture["customer_pp"])
        assert api_client.get("/api/v1/users/admin/customers/").status_code == status.HTTP_403_FORBIDDEN

        # Rider
        _auth(api_client, accounts_fixture["rider"])
        assert api_client.get("/api/v1/users/admin/customers/").status_code == status.HTTP_403_FORBIDDEN

    def test_staff_can_query_search_filter_and_paginate_customer_directory(self, api_client, accounts_fixture):
        _auth(api_client, accounts_fixture["staff"])

        resp = api_client.get("/api/v1/users/admin/customers/?page_size=1")
        assert resp.status_code == status.HTTP_200_OK
        assert resp.data["count"] == 2
        assert len(resp.data["results"]) == 1
        assert resp.data["next"] is not None

        # Excludes staff and riders
        all_resp = api_client.get("/api/v1/users/admin/customers/")
        emails = {u["email"] for u in all_resp.data["results"]}
        assert emails == {"sophea@gmail.com", "vireak@outlook.com"}

        # Search by name/city/telegram
        search_resp = api_client.get("/api/v1/users/admin/customers/?search=Siem+Reap")
        assert search_resp.data["count"] == 1
        assert search_resp.data["results"][0]["email"] == "vireak@outlook.com"

        # Filter by is_active
        active_resp = api_client.get("/api/v1/users/admin/customers/?is_active=true")
        assert active_resp.data["count"] == 1
        assert active_resp.data["results"][0]["email"] == "sophea@gmail.com"

        # Filter by city_province
        city_resp = api_client.get("/api/v1/users/admin/customers/?city_province=Phnom+Penh")
        assert city_resp.data["count"] == 1
        assert city_resp.data["results"][0]["email"] == "sophea@gmail.com"


@pytest.mark.django_db
class TestAdminStaffAndRoleManagementAPI:
    def test_staff_list_permissions_and_filtering(self, api_client, accounts_fixture):
        _auth(api_client, accounts_fixture["customer_pp"])
        assert api_client.get("/api/v1/users/admin/staff/").status_code == status.HTTP_403_FORBIDDEN

        _auth(api_client, accounts_fixture["staff"])
        resp = api_client.get("/api/v1/users/admin/staff/")
        assert resp.status_code == status.HTTP_200_OK
        emails = {u["email"] for u in resp.data["results"]}
        assert emails == {"super@clothes.ec", "staff@clothes.ec", "rider@clothes.ec"}

        riders_only = api_client.get("/api/v1/users/admin/staff/?role=rider")
        assert riders_only.data["count"] == 1
        assert riders_only.data["results"][0]["email"] == "rider@clothes.ec"

    def test_create_staff_or_rider_requires_superuser(self, api_client, accounts_fixture):
        payload = {
            "email": "new.rider@clothes.ec",
            "first_name": "Nara",
            "last_name": "Keo",
            "password": "StrongRiderPassword123!",
            "role": "rider",
        }

        _auth(api_client, accounts_fixture["customer_pp"])
        assert api_client.post("/api/v1/users/admin/staff/", payload, format="json").status_code == status.HTTP_403_FORBIDDEN

        _auth(api_client, accounts_fixture["staff"])
        assert api_client.post("/api/v1/users/admin/staff/", payload, format="json").status_code == status.HTTP_403_FORBIDDEN

        _auth(api_client, accounts_fixture["superuser"])
        created = api_client.post("/api/v1/users/admin/staff/", payload, format="json")
        assert created.status_code == status.HTTP_201_CREATED
        assert created.data["role"] == "rider"
        assert created.data["is_staff"] is False
        assert created.data["is_superuser"] is False
        assert created.data["username"] == "new_rider"

    def test_create_staff_rejects_superuser_rider_combination(self, api_client, accounts_fixture):
        _auth(api_client, accounts_fixture["superuser"])
        resp = api_client.post(
            "/api/v1/users/admin/staff/",
            {
                "email": "bad.rider@clothes.ec",
                "password": "StrongRiderPassword123!",
                "role": "rider",
                "is_superuser": True,
            },
            format="json",
        )
        assert resp.status_code == status.HTTP_400_BAD_REQUEST

    def test_role_update_requires_superuser(self, api_client, accounts_fixture):
        target = accounts_fixture["customer_pp"]

        _auth(api_client, accounts_fixture["staff"])
        resp = api_client.patch(
            f"/api/v1/users/admin/users/{target.id}/role/",
            {"role": "rider"},
            format="json",
        )
        assert resp.status_code == status.HTTP_403_FORBIDDEN

    def test_superuser_can_promote_and_demote_other_users(self, api_client, accounts_fixture):
        target = accounts_fixture["customer_pp"]
        _auth(api_client, accounts_fixture["superuser"])

        promote_rider = api_client.patch(
            f"/api/v1/users/admin/users/{target.id}/role/",
            {"role": "rider"},
            format="json",
        )
        assert promote_rider.status_code == status.HTTP_200_OK
        assert promote_rider.data["role"] == "rider"
        assert promote_rider.data["is_staff"] is False
        assert promote_rider.data["is_superuser"] is False

        promote_staff = api_client.patch(
            f"/api/v1/users/admin/users/{target.id}/role/",
            {"role": "staff"},
            format="json",
        )
        assert promote_staff.status_code == status.HTTP_200_OK
        assert promote_staff.data["role"] == "staff"
        assert promote_staff.data["is_staff"] is True
        assert promote_staff.data["is_superuser"] is False

        demote_customer = api_client.patch(
            f"/api/v1/users/admin/users/{target.id}/role/",
            {"role": "customer"},
            format="json",
        )
        assert demote_customer.status_code == status.HTTP_200_OK
        assert demote_customer.data["role"] == "customer"
        assert demote_customer.data["is_staff"] is False
        assert demote_customer.data["is_superuser"] is False

    def test_superuser_cannot_demote_or_deactivate_self_or_last_superuser(self, api_client, accounts_fixture):
        superuser = accounts_fixture["superuser"]
        _auth(api_client, superuser)

        # Cannot demote self via role
        self_demote_role = api_client.patch(
            f"/api/v1/users/admin/users/{superuser.id}/role/",
            {"role": "customer"},
            format="json",
        )
        assert self_demote_role.status_code == status.HTTP_400_BAD_REQUEST

        # Cannot demote self via is_superuser=False
        self_demote_flag = api_client.patch(
            f"/api/v1/users/admin/users/{superuser.id}/role/",
            {"is_superuser": False},
            format="json",
        )
        assert self_demote_flag.status_code == status.HTTP_400_BAD_REQUEST

        # Cannot deactivate self
        self_deactivate = api_client.patch(
            f"/api/v1/users/admin/users/{superuser.id}/role/",
            {"is_active": False},
            format="json",
        )
        assert self_deactivate.status_code == status.HTTP_400_BAD_REQUEST

        superuser.refresh_from_db()
        assert superuser.is_superuser is True
        assert superuser.is_staff is True
        assert superuser.is_active is True
        assert superuser.role == User.Role.STAFF

        # Second superuser can be promoted and then demoted by first superuser
        other_staff = accounts_fixture["staff"]
        promo = api_client.patch(
            f"/api/v1/users/admin/users/{other_staff.id}/role/",
            {"is_superuser": True},
            format="json",
        )
        assert promo.status_code == status.HTTP_200_OK
        assert promo.data["is_superuser"] is True

        demote_other = api_client.patch(
            f"/api/v1/users/admin/users/{other_staff.id}/role/",
            {"is_superuser": False},
            format="json",
        )
        assert demote_other.status_code == status.HTTP_200_OK
        assert demote_other.data["is_superuser"] is False
        assert demote_other.data["is_staff"] is True
        assert demote_other.data["role"] == "staff"

    def test_role_update_returns_404_for_missing_user(self, api_client, accounts_fixture):
        _auth(api_client, accounts_fixture["superuser"])
        resp = api_client.patch(
            "/api/v1/users/admin/users/999999/role/",
            {"role": "rider"},
            format="json",
        )
        assert resp.status_code == status.HTTP_404_NOT_FOUND
