"""Domain business operations and transactional workflows for user-service accounts."""

from __future__ import annotations

import datetime
from typing import Any, Dict, Optional, Tuple

import requests
from django.db import transaction
from rest_framework import status

from apps.accounts.authentication import decode_token, generate_tokens_for_user
from apps.accounts.models import User
from py_common.auth import revoke_token_jti


class AccountServiceError(Exception):
    """Domain error carrying an HTTP status code for thin API views."""

    def __init__(self, message: str, status_code: int = status.HTTP_400_BAD_REQUEST):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _remaining_ttl_seconds(payload: Dict[str, Any], default_ttl: int = 86400) -> int:
    exp = payload.get("exp")
    if isinstance(exp, (int, float)):
        now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
        return max(int(exp - now_ts), 1)
    return default_ttl


def _is_truthy_claim(value: Any) -> bool:
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() == "true"


def verify_google_oauth_identity(
    *,
    code: str,
    redirect_uri: str,
    id_token_str: str,
    client_id: str,
    client_secret: str,
    http_client: Any = requests,
) -> Tuple[str, str]:
    """Verify Google OAuth2 code exchange or ID token and return (email, display_name)."""
    email = ""
    name = ""

    if code:
        if not client_id or not client_secret:
            raise AccountServiceError(
                "Google OAuth is not properly configured on the server (missing client credentials).",
                status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        try:
            token_resp = http_client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "code": code,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                },
                timeout=10,
            )
        except Exception as exc:
            raise AccountServiceError(
                f"Failed to contact Google OAuth servers: {exc}",
                status.HTTP_502_BAD_GATEWAY,
            )

        if not token_resp.ok:
            err_data = (
                token_resp.json()
                if "application/json" in token_resp.headers.get("Content-Type", "")
                else token_resp.text
            )
            err_desc = (
                err_data.get("error_description") or err_data.get("error")
                if isinstance(err_data, dict)
                else str(err_data)
            )
            raise AccountServiceError(f"Google authorization failed: {err_desc}", status.HTTP_400_BAD_REQUEST)

        access_token = token_resp.json().get("access_token")
        if not access_token:
            raise AccountServiceError("No access token received from Google.", status.HTTP_400_BAD_REQUEST)

        try:
            userinfo_resp = http_client.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
                timeout=10,
            )
        except Exception as exc:
            raise AccountServiceError(
                f"Failed to fetch user profile from Google: {exc}",
                status.HTTP_502_BAD_GATEWAY,
            )

        if not userinfo_resp.ok:
            raise AccountServiceError("Failed to fetch user profile from Google.", status.HTTP_400_BAD_REQUEST)

        userinfo = userinfo_resp.json()
        if not _is_truthy_claim(userinfo.get("email_verified")):
            raise AccountServiceError("Google account email address is not verified.", status.HTTP_400_BAD_REQUEST)

        email = (userinfo.get("email") or "").strip().lower()
        name = (
            userinfo.get("name")
            or f"{userinfo.get('given_name', '')} {userinfo.get('family_name', '')}"
        ).strip()

    elif id_token_str:
        if not client_id:
            raise AccountServiceError(
                "Google OAuth is not properly configured on the server (missing client ID).",
                status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        try:
            verify_resp = http_client.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": id_token_str},
                timeout=10,
            )
        except Exception as exc:
            raise AccountServiceError(
                f"Failed to verify Google ID token: {exc}",
                status.HTTP_502_BAD_GATEWAY,
            )

        if not verify_resp.ok:
            raise AccountServiceError("Invalid Google ID token.", status.HTTP_400_BAD_REQUEST)

        info = verify_resp.json()
        if info.get("aud") != client_id:
            raise AccountServiceError("Google ID token audience mismatch.", status.HTTP_400_BAD_REQUEST)
        if not _is_truthy_claim(info.get("email_verified")):
            raise AccountServiceError("Google account email address is not verified.", status.HTTP_400_BAD_REQUEST)

        email = (info.get("email") or "").strip().lower()
        name = (info.get("name") or "").strip()

    if not email:
        raise AccountServiceError(
            "No verified email address could be retrieved from Google.",
            status.HTTP_400_BAD_REQUEST,
        )

    return email, name or email.split("@")[0]


def get_or_provision_google_user(*, email: str, name: str) -> Tuple[User, bool]:
    """Retrieve an existing active user or provision a new non-staff customer account."""
    name_parts = name.split()
    first_name = name_parts[0] if name_parts else email.split("@")[0]
    last_name = " ".join(name_parts[1:]) if len(name_parts) > 1 else ""

    user = User.objects.filter(email=email).first()
    if not user:
        base_username = email.split("@")[0].replace(".", "_").replace("-", "_")
        username = base_username
        counter = 1
        while User.objects.filter(username=username).exists():
            username = f"{base_username}_{counter}"
            counter += 1

        user = User.objects.create(
            email=email,
            username=username,
            first_name=first_name,
            last_name=last_name,
            role=User.Role.CUSTOMER,
            is_active=True,
            is_staff=False,
            is_superuser=False,
        )
        user.set_unusable_password()
        user.save()
        return user, True

    if not user.is_active:
        raise AccountServiceError("User account is disabled.", status.HTTP_403_FORBIDDEN)

    updated = False
    if not user.first_name and first_name:
        user.first_name = first_name
        updated = True
    if not user.last_name and last_name:
        user.last_name = last_name
        updated = True
    if updated:
        user.save(update_fields=["first_name", "last_name"])

    return user, False


def rotate_refresh_token(*, user: User, old_payload: Dict[str, Any]) -> Dict[str, str]:
    """Revoke the previous refresh token JTI and issue a fresh token pair."""
    if old_payload.get("jti"):
        revoke_token_jti(old_payload["jti"], ttl_seconds=_remaining_ttl_seconds(old_payload))
    return generate_tokens_for_user(user)


def logout_user_session(*, access_token: Optional[str], refresh_token: str) -> None:
    """Revoke active access token and optional refresh token in Redis."""
    if access_token:
        access_payload = decode_token(access_token, token_type="access")
        if access_payload.get("jti"):
            revoke_token_jti(
                access_payload["jti"],
                ttl_seconds=_remaining_ttl_seconds(access_payload),
            )

    if refresh_token:
        try:
            refresh_payload = decode_token(refresh_token, token_type="refresh")
            if refresh_payload.get("jti"):
                revoke_token_jti(
                    refresh_payload["jti"],
                    ttl_seconds=_remaining_ttl_seconds(refresh_payload, default_ttl=86400 * 7),
                )
        except Exception:
            # Ignore already-expired or invalid refresh token on logout
            pass


def change_user_password(*, user: User, new_password: str) -> Dict[str, str]:
    """Persist new hashed password and return fresh JWT tokens."""
    user.set_password(new_password)
    user.save(update_fields=["password"])
    return generate_tokens_for_user(user)


def update_user_role(
    *,
    target_id: int,
    acting_user_id: Optional[int],
    serializer_cls: Any,
    payload: Dict[str, Any],
    request: Any,
) -> User:
    """Transactionally update user role/flags with self-lockout and last-superuser guards."""
    with transaction.atomic():
        target = User.objects.select_for_update().filter(id=target_id).first()
        if not target:
            raise AccountServiceError("User not found.", status.HTTP_404_NOT_FOUND)

        serializer = serializer_cls(
            instance=target,
            data=payload,
            partial=True,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        new_role = serializer.validated_data["resolved_role"]
        new_is_staff = serializer.validated_data["resolved_is_staff"]
        new_is_superuser = serializer.validated_data["resolved_is_superuser"]
        new_is_active = serializer.validated_data["resolved_is_active"]

        loses_superuser = target.is_superuser and not new_is_superuser
        loses_active = target.is_active and not new_is_active

        if acting_user_id == target.id and target.is_superuser and (loses_superuser or loses_active):
            raise AccountServiceError(
                "Superusers cannot demote or deactivate their own account.",
                status.HTTP_400_BAD_REQUEST,
            )

        if target.is_superuser and target.is_active and (loses_superuser or loses_active):
            other_active_superusers = (
                User.objects.select_for_update()
                .filter(is_superuser=True, is_active=True)
                .exclude(pk=target.pk)
                .count()
            )
            if other_active_superusers == 0:
                raise AccountServiceError(
                    "Cannot demote or deactivate the last active superuser account.",
                    status.HTTP_400_BAD_REQUEST,
                )

        target.role = new_role
        target.is_staff = new_is_staff
        target.is_superuser = new_is_superuser
        target.is_active = new_is_active
        target.save(update_fields=["role", "is_staff", "is_superuser", "is_active"])
        return target
