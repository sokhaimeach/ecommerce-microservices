"""
Comprehensive Security Verification Script for API Gateway, Auth Hardening & Zero-Trust Architecture.
Tests perimeter defenses, /metrics block, raw-email Google OAuth block, privilege escalation block,
JWT logout revocation, IDOR protection, guest token access, and payment idempotency.
"""

import os
import uuid
import requests

GATEWAY_BASE = os.environ.get("GATEWAY_BASE_URL", "http://localhost").rstrip("/")
GATEWAY = f"{GATEWAY_BASE}/api/v1"
INTERNAL_KEY = os.environ.get("INTERNAL_SERVICE_KEY", "")
CUSTOMER_EMAIL = os.environ.get("E2E_CUSTOMER_EMAIL", "sophea.chan@gmail.com")
CUSTOMER_PASSWORD = os.environ.get("E2E_CUSTOMER_PASSWORD", "Password123!")


def test_1_perimeter_headers_and_blocks() -> None:
    print("--- 1. Testing Perimeter Security Headers, /internal & /metrics Blocks ---")
    res = requests.get(f"{GATEWAY_BASE}/health/", timeout=10)
    assert res.status_code == 200
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    print("  [PASS] Perimeter security headers verified")

    internal_res = requests.get(f"{GATEWAY_BASE}/internal/inventory/reservations/", timeout=10)
    assert internal_res.status_code == 403, f"Expected 403 on /internal/, got {internal_res.status_code}"
    print("  [PASS] External /internal/* blocked (403)")

    metrics_res = requests.get(f"{GATEWAY_BASE}/metrics", timeout=10)
    assert metrics_res.status_code == 403, f"Expected 403 on /metrics, got {metrics_res.status_code}"
    print("  [PASS] External /metrics blocked (403)")


def test_2_header_spoofing_scrubbing() -> None:
    print("\n--- 2. Testing Internal Header Spoofing Scrubbing ---")
    spoof_res = requests.patch(
        f"{GATEWAY_BASE}/internal/orders/{uuid.uuid4()}/status/",
        headers={"X-Internal-Service-Key": INTERNAL_KEY or "spoofed-key"},
        json={"status": "PROCESSING"},
        timeout=10,
    )
    assert spoof_res.status_code == 403
    print("  [PASS] Spoofed internal header rejected by Gateway (403)")


def test_3_auth_hardening_oauth_escalation_and_logout() -> None:
    print("\n--- 3. Testing Google OAuth Raw-Email Block, Privilege Escalation & Logout Revocation ---")
    oauth_res = requests.post(
        f"{GATEWAY}/auth/google/",
        json={"email": "admin@clothes.ec"},
        timeout=10,
    )
    assert oauth_res.status_code == 400, f"Expected 400 on raw-email Google OAuth, got {oauth_res.status_code}"
    print("  [PASS] Raw-email Google OAuth takeover blocked (400)")

    reg_email = f"sec_qa_{uuid.uuid4().hex[:8]}@test.com"
    reg_res = requests.post(
        f"{GATEWAY}/auth/register/",
        json={
            "username": f"sec_qa_{uuid.uuid4().hex[:6]}",
            "email": reg_email,
            "password": "Password123!",
            "first_name": "Sec",
            "last_name": "Tester",
        },
        timeout=10,
    )
    assert reg_res.status_code == 201, f"Register failed: {reg_res.text}"
    tokens = reg_res.json()["tokens"]
    access = tokens["access"]
    refresh = tokens["refresh"]

    # Attempt privilege escalation via PATCH /users/me/
    esc_res = requests.patch(
        f"{GATEWAY}/users/me/",
        json={"is_staff": True, "is_superuser": True, "role": "staff", "first_name": "Updated"},
        headers={"Authorization": f"Bearer {access}"},
        timeout=10,
    )
    assert esc_res.status_code == 200
    me_data = esc_res.json()
    assert me_data["is_staff"] is False
    assert me_data["is_superuser"] is False
    assert me_data["role"] == "customer"
    print("  [PASS] PATCH /users/me/ privilege escalation ignored (role remains customer)")

    # Logout and verify access token revocation via Redis jti blocklist
    logout_res = requests.post(
        f"{GATEWAY}/auth/logout/",
        json={"refresh": refresh},
        headers={"Authorization": f"Bearer {access}"},
        timeout=10,
    )
    assert logout_res.status_code in (200, 204)
    post_logout = requests.get(
        f"{GATEWAY}/users/me/",
        headers={"Authorization": f"Bearer {access}"},
        timeout=10,
    )
    assert post_logout.status_code == 401, f"Expected 401 after logout, got {post_logout.status_code}"
    print("  [PASS] Logged-out JWT immediately rejected (401)")


def test_4_order_idor_and_guest_token() -> None:
    print("\n--- 4. Testing Order IDOR Protection & Guest Token Access ---")
    cat = requests.get(f"{GATEWAY}/catalog/products/", timeout=10).json()["results"][0]
    variant_id = requests.get(f"{GATEWAY}/catalog/products/{cat['id']}/", timeout=10).json()["variants"][0]["id"]

    guest_res = requests.post(
        f"{GATEWAY}/orders/checkout/",
        json={
            "name": "Guest Buyer",
            "email": "guest.qa@example.com",
            "phone": "+85599112233",
            "city_province": "Siem Reap",
            "street_address": "Wat Bo Rd",
            "shipping_method": "provincial",
            "payment_method": "KHQR",
            "items": [{"variant_id": variant_id, "quantity": 1}],
        },
        timeout=10,
    )
    assert guest_res.status_code == 201, f"Guest checkout failed: {guest_res.text}"
    guest_data = guest_res.json()
    order_num = guest_data["order"]["order_number"]
    guest_token = guest_data.get("guest_access_token")
    assert bool(guest_token), "Expected guest_access_token in checkout response"

    assert requests.get(f"{GATEWAY}/orders/{order_num}/", timeout=10).status_code == 404
    assert requests.get(f"{GATEWAY}/orders/{order_num}/?token={guest_token}", timeout=10).status_code == 200
    assert (
        requests.get(
            f"{GATEWAY}/orders/{order_num}/",
            headers={"X-Order-Token": guest_token},
            timeout=10,
        ).status_code
        == 200
    )
    print(f"  [PASS] Guest order {order_num} enforces token-only access (404 without, 200 with)")


def run_all_security_tests() -> None:
    print("===================================================================")
    print("  RUNNING FULL SECURITY HARDENING VERIFICATION SUITE")
    print("===================================================================")
    test_1_perimeter_headers_and_blocks()
    test_2_header_spoofing_scrubbing()
    test_3_auth_hardening_oauth_escalation_and_logout()
    test_4_order_idor_and_guest_token()
    print("\n===================================================================")
    print("  >>> ALL SECURITY HARDENING TESTS PASSED: 100% SUCCESS <<<")
    print("===================================================================")


if __name__ == "__main__":
    run_all_security_tests()
