"""User Service DRF JWT authentication delegating strictly to py_common.auth."""

import jwt
from django.conf import settings
from rest_framework import authentication, exceptions

from apps.accounts.models import User
from py_common.auth import (
    JWTConfigurationError,
    decode_jwt_token,
    extract_bearer_token,
    generate_jwt_tokens,
)


def generate_tokens_for_user(user):
    return generate_jwt_tokens(
        user_id=user.id,
        email=user.email,
        username=user.username,
        expiration_hours=getattr(settings, "JWT_EXPIRATION_HOURS", 24),
        is_staff=user.is_staff,
        is_superuser=user.is_superuser,
        role=getattr(user, "role", "staff" if user.is_staff or user.is_superuser else "customer"),
    )


def decode_token(token, token_type="access"):
    try:
        return decode_jwt_token(token, expected_type=token_type, check_revoked=True)
    except jwt.ExpiredSignatureError:
        raise exceptions.AuthenticationFailed("Token has expired")
    except (jwt.PyJWTError, ValueError, JWTConfigurationError) as exc:
        raise exceptions.AuthenticationFailed(f"Invalid token: {exc}")


class JWTAuthentication(authentication.BaseAuthentication):
    def authenticate_header(self, request):
        return "Bearer"

    def authenticate(self, request):
        token = extract_bearer_token(request)
        if not token:
            return None
        payload = decode_token(token, token_type="access")
        user_id = payload.get("user_id")
        try:
            user = User.objects.get(id=user_id)
        except User.DoesNotExist:
            raise exceptions.AuthenticationFailed("User not found")
        if not user.is_active:
            raise exceptions.AuthenticationFailed("User is inactive")
        return (user, token)
