"""Shared internal service-to-service HTTP client with correlation-ID propagation."""

from __future__ import annotations

from typing import Any, Dict, Optional

import requests

from .middleware import current_request_id
from .permissions import get_internal_service_key


def get_internal_headers(request_id: Optional[str] = None, extra: Optional[Dict[str, str]] = None) -> Dict[str, str]:
    """Build standard JSON + X-Internal-Service-Key + X-Request-ID headers for internal S2S calls."""
    headers: Dict[str, str] = {
        "Content-Type": "application/json",
        "X-Internal-Service-Key": get_internal_service_key(),
    }
    corr_id = request_id or current_request_id.get()
    if corr_id:
        headers["X-Request-ID"] = corr_id
    if extra:
        headers.update(extra)
    return headers


class InternalHTTPClient:
    """Thin wrapper over requests for consistent timeouts and internal S2S headers."""

    def __init__(self, base_url: str, default_timeout: float = 5.0):
        self.base_url = base_url.rstrip("/")
        self.default_timeout = default_timeout

    def request(
        self,
        method: str,
        path: str,
        *,
        json: Any = None,
        params: Optional[Dict[str, Any]] = None,
        timeout: Optional[float] = None,
        headers: Optional[Dict[str, str]] = None,
    ) -> requests.Response:
        url = f"{self.base_url}/{path.lstrip('/')}"
        merged_headers = get_internal_headers(extra=headers)
        return requests.request(
            method=method.upper(),
            url=url,
            json=json,
            params=params,
            headers=merged_headers,
            timeout=timeout if timeout is not None else self.default_timeout,
        )

    def get(self, path: str, **kwargs: Any) -> requests.Response:
        return self.request("GET", path, **kwargs)

    def post(self, path: str, **kwargs: Any) -> requests.Response:
        return self.request("POST", path, **kwargs)

    def patch(self, path: str, **kwargs: Any) -> requests.Response:
        return self.request("PATCH", path, **kwargs)

    def delete(self, path: str, **kwargs: Any) -> requests.Response:
        return self.request("DELETE", path, **kwargs)
