"""Uniform DRF error envelope for all Clothes Apparel Co. microservices."""

from __future__ import annotations

from typing import Any

from rest_framework import exceptions, status
from rest_framework.response import Response

from .middleware import current_request_id


_ERROR_CODE_MAP = {
    status.HTTP_400_BAD_REQUEST: "VALIDATION_ERROR",
    status.HTTP_401_UNAUTHORIZED: "AUTHENTICATION_FAILED",
    status.HTTP_403_FORBIDDEN: "PERMISSION_DENIED",
    status.HTTP_404_NOT_FOUND: "NOT_FOUND",
    status.HTTP_405_METHOD_NOT_ALLOWED: "METHOD_NOT_ALLOWED",
    status.HTTP_409_CONFLICT: "CONFLICT",
    status.HTTP_429_TOO_MANY_REQUESTS: "RATE_LIMITED",
}


def _extract_message(data: Any) -> str:
    if isinstance(data, dict):
        if "detail" in data:
            return str(data["detail"])
        if "message" in data:
            return str(data["message"])
        for key, value in data.items():
            if isinstance(value, list) and value:
                return f"{key}: {value[0]}"
            return f"{key}: {value}"
    if isinstance(data, list) and data:
        return str(data[0])
    return str(data) if data else "An unexpected error occurred."


def custom_exception_handler(exc: Exception, context: dict) -> Response | None:
    """Wrap DRF exceptions in a consistent error envelope while preserving status codes."""
    from rest_framework.views import exception_handler as drf_default_exception_handler

    response = drf_default_exception_handler(exc, context)
    if response is None:
        return None

    request = context.get("request")
    request_id = getattr(request, "request_id", None) or current_request_id.get() or ""
    status_code = response.status_code
    code = _ERROR_CODE_MAP.get(status_code, "API_ERROR")
    if isinstance(exc, exceptions.APIException) and getattr(exc, "default_code", None):
        if status_code not in _ERROR_CODE_MAP:
            code = str(exc.default_code).upper()

    original_data = response.data
    message = _extract_message(original_data)

    payload: dict[str, Any] = {
        "success": False,
        "error": {
            "code": code,
            "message": message,
            "details": original_data,
            "request_id": request_id,
        },
        # Preserve top-level detail for standard DRF clients/tests that inspect response.data["detail"]
        "detail": message,
    }
    response.data = payload
    return response
