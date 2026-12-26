"""Additional QA coverage tests for py_common responses, HTTP client, exceptions, and RBAC."""

from unittest.mock import MagicMock, patch

from rest_framework import exceptions, status
from rest_framework.test import APIRequestFactory

from py_common.exceptions import _extract_message, custom_exception_handler
from py_common.http_client import InternalHTTPClient, get_internal_headers
from py_common.middleware import current_request_id
from py_common.permissions import IsCourierOrAdmin, IsSuperUser
from py_common.responses import api_error, api_success


def test_api_success_and_error_envelopes():
    res_ok = api_success(data={"count": 3}, message="Loaded", status_code=status.HTTP_201_CREATED)
    assert res_ok.status_code == 201
    assert res_ok.data == {"success": True, "message": "Loaded", "data": {"count": 3}}

    res_empty = api_success()
    assert res_empty.status_code == 200
    assert "data" not in res_empty.data

    res_err = api_error(message="Bad input", error={"field": "invalid"}, status_code=status.HTTP_422_UNPROCESSABLE_ENTITY)
    assert res_err.status_code == 422
    assert res_err.data == {"success": False, "message": "Bad input", "error": {"field": "invalid"}}

    res_err_min = api_error()
    assert res_err_min.status_code == 400
    assert "error" not in res_err_min.data


def test_internal_http_client_methods_and_correlation_headers(monkeypatch):
    monkeypatch.setenv("INTERNAL_SERVICE_KEY", "test-s2s-secret-key")
    token = current_request_id.set("req-corr-123")
    try:
        headers = get_internal_headers(extra={"X-Custom": "1"})
        assert headers["X-Internal-Service-Key"] == "test-s2s-secret-key"
        assert headers["X-Request-ID"] == "req-corr-123"
        assert headers["X-Custom"] == "1"

        client = InternalHTTPClient("http://order-service:8000/", default_timeout=4.0)
        fake_resp = MagicMock(status_code=200)
        with patch("py_common.http_client.requests.request", return_value=fake_resp) as mock_req:
            assert client.get("/internal/orders/1/") is fake_resp
            assert client.post("internal/orders/", json={"a": 1}) is fake_resp
            assert client.patch("/internal/orders/1/", json={"status": "PAID"}) is fake_resp
            assert client.delete("/internal/orders/1/") is fake_resp
            assert mock_req.call_count == 4
            assert mock_req.call_args_list[0].kwargs["url"] == "http://order-service:8000/internal/orders/1/"
            assert mock_req.call_args_list[0].kwargs["timeout"] == 4.0
    finally:
        current_request_id.reset(token)


def test_extract_message_and_custom_exception_handler():
    assert _extract_message({"detail": "Denied"}) == "Denied"
    assert _extract_message({"message": "Custom msg"}) == "Custom msg"
    assert _extract_message({"email": ["Already taken"]}) == "email: Already taken"
    assert _extract_message({"count": 0}) == "count: 0"
    assert _extract_message(["List error"]) == "List error"
    assert _extract_message("") == "An unexpected error occurred."

    # Non-DRF exception returns None so Django handles 500
    assert custom_exception_handler(RuntimeError("boom"), {}) is None

    # Custom APIException with unmapped status code uses default_code
    class TeapotError(exceptions.APIException):
        status_code = 418
        default_detail = "Short and stout"
        default_code = "teapot"

    req = APIRequestFactory().get("/test/")
    req.request_id = "req-418"
    resp = custom_exception_handler(TeapotError(), {"request": req})
    assert resp is not None
    assert resp.status_code == 418
    assert resp.data["error"]["code"] == "TEAPOT"
    assert resp.data["error"]["request_id"] == "req-418"


def test_courier_and_superuser_permissions_edge_cases():
    import pytest

    factory = APIRequestFactory()
    perm_courier = IsCourierOrAdmin()
    perm_super = IsSuperUser()

    req_anon = factory.get("/")
    with pytest.raises(exceptions.PermissionDenied):
        perm_courier.has_permission(req_anon, None)
    with pytest.raises(exceptions.PermissionDenied):
        perm_super.has_permission(req_anon, None)

    req_rider = factory.get("/")
    req_rider.user = MagicMock(is_authenticated=True, role="rider", is_staff=False, is_superuser=False)
    assert perm_courier.has_permission(req_rider, None) is True
    with pytest.raises((exceptions.NotAuthenticated, exceptions.AuthenticationFailed, exceptions.PermissionDenied)):
        perm_super.has_permission(req_rider, None)

    req_super = factory.get("/")
    req_super.user = MagicMock(is_authenticated=True, role="staff", is_staff=True, is_superuser=True)
    assert perm_courier.has_permission(req_super, None) is True
    assert perm_super.has_permission(req_super, None) is True
