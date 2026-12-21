"""Request-ID correlation and structured JSON access logging middleware."""

from __future__ import annotations

import contextvars
import json
import logging
import os
import time
import uuid
from typing import Callable

current_request_id: contextvars.ContextVar[str] = contextvars.ContextVar("current_request_id", default="")

logger = logging.getLogger("ec.access")


class RequestIDAndLoggingMiddleware:
    """Attach/propagate X-Request-ID and emit structured JSON access logs."""

    def __init__(self, get_response: Callable):
        self.get_response = get_response
        self.service_name = os.environ.get("SERVICE_NAME", "ec-service")

    def __call__(self, request):
        incoming_id = request.headers.get("X-Request-ID") if hasattr(request, "headers") else None
        req_id = (incoming_id or str(uuid.uuid4())).strip()
        request.request_id = req_id
        token = current_request_id.set(req_id)

        start = time.monotonic()
        try:
            response = self.get_response(request)
        finally:
            latency_ms = round((time.monotonic() - start) * 1000, 2)
            current_request_id.reset(token)

        response["X-Request-ID"] = req_id
        log_record = {
            "event": "http_request",
            "service": self.service_name,
            "request_id": req_id,
            "method": getattr(request, "method", ""),
            "path": getattr(request, "path", ""),
            "status_code": getattr(response, "status_code", 0),
            "latency_ms": latency_ms,
        }
        logger.info(json.dumps(log_record))
        return response
