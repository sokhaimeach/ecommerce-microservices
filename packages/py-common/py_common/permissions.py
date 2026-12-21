"""Unified RBAC and internal service-to-service DRF permissions for ec-monorepo."""

from __future__ import annotations

import hmac
import os
from typing import Any, Optional

import jwt
from django.conf import settings
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.permissions import BasePermission

from .auth import JWTConfigurationError, decode_jwt_token, extract_bearer_token


def get_internal_service_key() -> str:
    """Return configured INTERNAL_SERVICE_KEY without hardcoded production fallback."""
    key = os.environ.get("INTERNAL_SERVICE_KEY")
    if not key and getattr(settings, "configured", False):
        key = getattr(settings, "INTERNAL_SERVICE_KEY", None)
    return str(key).strip() if key else ""


def verify_internal_service_key(received_key: Optional[str]) -> bool:
    """Constant-time comparison for X-Internal-Service-Key."""
    expected_key = get_internal_service_key()
    if not expected_key or not received_key:
        return False
    return hmac.compare_digest(str(received_key), expected_key)


def _decode_bearer_or_raise(request: Any) -> dict:
    token = extract_bearer_token(request)
    if not token:
        raise PermissionDenied("Authentication credentials were not provided.")
    try:
        return decode_jwt_token(token, expected_type="access", check_revoked=True)
    except jwt.ExpiredSignatureError:
        raise AuthenticationFailed("Authentication token has expired.")
    except (jwt.PyJWTError, ValueError, JWTConfigurationError) as exc:
        raise AuthenticationFailed(f"Invalid authentication token: {exc}")


class IsInternalService(BasePermission):
    """Restricts access strictly to internal microservices presenting a valid X-Internal-Service-Key."""

    def has_permission(self, request, view):
        received_key = request.headers.get("X-Internal-Service-Key")
        if not verify_internal_service_key(received_key):
            raise PermissionDenied("Access to internal endpoint requires valid X-Internal-Service-Key.")
        return True


class IsStaffOrAdmin(BasePermission):
    """Allows access to authenticated staff/superusers (Django user, access JWT, or internal key)."""

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if (
            user
            and getattr(user, "is_authenticated", False)
            and (getattr(user, "is_staff", False) or getattr(user, "is_superuser", False))
        ):
            return True

        if verify_internal_service_key(request.headers.get("X-Internal-Service-Key")):
            return True

        payload = _decode_bearer_or_raise(request)
        if not (payload.get("is_staff", False) or payload.get("is_superuser", False)):
            raise PermissionDenied("Access restricted. Administrator privileges required.")

        request.admin_user_id = payload.get("user_id")
        request.admin_email = payload.get("email")
        return True


# Backward-compatible alias for existing service imports during M3 transition
IsAdminOrStaffUser = IsStaffOrAdmin


class IsCourierOrAdmin(BasePermission):
    """Allows access to authenticated couriers/riders, staff/superusers, or internal services."""

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if user and getattr(user, "is_authenticated", False):
            role = str(getattr(user, "role", "")).lower()
            if (
                role in {"rider", "courier"}
                or getattr(user, "is_staff", False)
                or getattr(user, "is_superuser", False)
            ):
                return True

        if verify_internal_service_key(request.headers.get("X-Internal-Service-Key")):
            return True

        payload = _decode_bearer_or_raise(request)
        role = str(payload.get("role", "")).lower()
        if not (
            role in {"rider", "courier"}
            or payload.get("is_staff", False)
            or payload.get("is_superuser", False)
        ):
            raise PermissionDenied("Access restricted. Courier or administrator privileges required.")

        request.courier_user_id = payload.get("user_id")
        return True


class IsSuperUser(BasePermission):
    """Strictly requires an authenticated superuser (never satisfied by staff-only or internal key)."""

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        if user and getattr(user, "is_authenticated", False) and getattr(user, "is_superuser", False):
            return True

        payload = _decode_bearer_or_raise(request)
        if not payload.get("is_superuser", False):
            raise PermissionDenied("Access restricted. Superuser privileges required.")

        request.admin_user_id = payload.get("user_id")
        request.admin_email = payload.get("email")
        return True
