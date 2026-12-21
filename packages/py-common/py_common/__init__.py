"""Shared Python package for Clothes Apparel Co. (ec-monorepo) microservices."""

from .auth import (
    JWTConfigurationError,
    StatelessJWTAuthentication,
    StatelessJWTUser,
    decode_jwt_token,
    extract_bearer_token,
    generate_jwt_tokens,
    get_jwt_payload_from_request,
    get_jwt_secret,
    is_token_revoked,
    revoke_token_jti,
)
from .exceptions import custom_exception_handler
from .http_client import InternalHTTPClient, get_internal_headers
from .khqr import crc16_ccitt, format_tlv, generate_khqr_payload
from .middleware import RequestIDAndLoggingMiddleware, current_request_id
from .permissions import (
    IsAdminOrStaffUser,
    IsCourierOrAdmin,
    IsInternalService,
    IsStaffOrAdmin,
    IsSuperUser,
    get_internal_service_key,
    verify_internal_service_key,
)
from .responses import api_error, api_success

__all__ = [
    "JWTConfigurationError",
    "StatelessJWTAuthentication",
    "StatelessJWTUser",
    "generate_jwt_tokens",
    "decode_jwt_token",
    "extract_bearer_token",
    "get_jwt_payload_from_request",
    "get_jwt_secret",
    "is_token_revoked",
    "revoke_token_jti",
    "custom_exception_handler",
    "InternalHTTPClient",
    "get_internal_headers",
    "generate_khqr_payload",
    "crc16_ccitt",
    "format_tlv",
    "RequestIDAndLoggingMiddleware",
    "current_request_id",
    "IsInternalService",
    "IsStaffOrAdmin",
    "IsAdminOrStaffUser",
    "IsCourierOrAdmin",
    "IsSuperUser",
    "get_internal_service_key",
    "verify_internal_service_key",
    "api_success",
    "api_error",
]
