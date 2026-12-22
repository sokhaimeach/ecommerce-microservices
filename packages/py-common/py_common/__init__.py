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
from .env import (
    build_database_config,
    env_bool,
    env_int,
    env_list,
    get_django_env,
    is_insecure_placeholder,
    is_test_mode,
    load_service_dotenv,
    validate_production_settings,
)
from .exceptions import custom_exception_handler
from .http_client import InternalHTTPClient, get_internal_headers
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
    "build_database_config",
    "env_bool",
    "env_int",
    "env_list",
    "get_django_env",
    "is_insecure_placeholder",
    "is_test_mode",
    "load_service_dotenv",
    "validate_production_settings",
    "custom_exception_handler",
    "InternalHTTPClient",
    "get_internal_headers",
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
