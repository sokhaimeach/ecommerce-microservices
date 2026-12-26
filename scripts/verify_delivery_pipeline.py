"""End-to-End Delivery Tracking, Public PII Masking & Authenticated Rider GPS Verification."""

import os
import requests

GATEWAY = os.environ.get("GATEWAY_API_URL", "http://localhost/api/v1").rstrip("/")
CUSTOMER_EMAIL = os.environ.get("E2E_CUSTOMER_EMAIL", "sophea.chan@gmail.com")
CUSTOMER_PASSWORD = os.environ.get("E2E_CUSTOMER_PASSWORD", "Password123!")
ADMIN_EMAIL = os.environ.get("E2E_ADMIN_EMAIL", "admin@clothes.ec")
ADMIN_PASSWORD = os.environ.get("E2E_ADMIN_PASSWORD", "AdminPassword123!")


def run_test() -> None:
    print("=================================================================")
    print("=== STARTING FULL DELIVERY & MAP PIPELINE VERIFICATION SUITE ===")
    print("=================================================================")

    # 1. Authenticate customer & admin/courier
    cust_login = requests.post(
        f"{GATEWAY}/auth/login/",
        json={"email": CUSTOMER_EMAIL, "password": CUSTOMER_PASSWORD},
        timeout=10,
    )
    assert cust_login.status_code == 200, f"Customer login failed: {cust_login.text}"
    cust_token = cust_login.json()["tokens"]["access"]
    cust_user = cust_login.json()["user"]

    staff_login = requests.post(
        f"{GATEWAY}/auth/admin/login/",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        timeout=10,
    )
    assert staff_login.status_code == 200, f"Staff login failed: {staff_login.text}"
    staff_token = staff_login.json()["tokens"]["access"]

    # 2. Fetch product variant and checkout
    p = requests.get(f"{GATEWAY}/catalog/products/", timeout=10).json()["results"][0]
    variant = requests.get(f"{GATEWAY}/catalog/products/{p['id']}/", timeout=10).json()["variants"][0]

    order_res = requests.post(
        f"{GATEWAY}/orders/checkout/",
        json={
            "name": "Sophea Chan",
            "email": cust_user["email"],
            "phone": "+85512889900",
            "city_province": "Phnom Penh",
            "khan_district": "Chamkarmon",
            "sangkat_commune": "Boeung Keng Kang I",
            "street_address": "House #42, Street 310",
            "shipping_method": "phnom_penh_express",
            "payment_method": "KHQR",
            "items": [{"variant_id": variant["id"], "quantity": 1}],
        },
        headers={"Authorization": f"Bearer {cust_token}"},
        timeout=10,
    )
    assert order_res.status_code == 201, f"Checkout failed: {order_res.text}"
    order = order_res.json()["order"]
    order_number = order["order_number"]

    # 3. Initiate & sandbox-confirm payment to trigger auto-fulfillment
    pay_res = requests.post(
        f"{GATEWAY}/payments/",
        json={"order_id": order["id"], "order_number": order_number, "payment_method": "KHQR"},
        headers={"Authorization": f"Bearer {cust_token}"},
        timeout=10,
    )
    assert pay_res.status_code in (200, 201)
    payment_id = pay_res.json()["id"]

    confirm_res = requests.post(
        f"{GATEWAY}/payments/{payment_id}/sandbox-confirm/",
        headers={"Authorization": f"Bearer {cust_token}"},
        timeout=10,
    )
    assert confirm_res.status_code == 200

    updated_order = requests.get(
        f"{GATEWAY}/orders/{order_number}/",
        headers={"Authorization": f"Bearer {cust_token}"},
        timeout=10,
    ).json()
    tracking_number = updated_order.get("tracking_number")
    assert tracking_number and tracking_number.startswith("KH-")

    # 4. Verify public tracking masks recipient PII
    track_res = requests.get(f"{GATEWAY}/orders/tracking/{tracking_number}/", timeout=10)
    assert track_res.status_code == 200
    shipment = track_res.json()
    assert "***" in shipment["recipient_phone"], f"Expected masked phone, got {shipment['recipient_phone']}"
    assert "***" in shipment["destination_address"], (
        f"Expected masked street address, got {shipment['destination_address']}"
    )
    print(f"  [PASS] Public tracking {tracking_number} masks recipient PII cleanly")

    # 5. Unauthenticated rider GPS ping MUST be rejected
    anon_loc = requests.patch(
        f"{GATEWAY}/orders/tracking/{tracking_number}/location/",
        json={"latitude": 11.562, "longitude": 104.915, "heading": 135.0, "speed": 28.5},
        timeout=10,
    )
    assert anon_loc.status_code in (401, 403), f"Expected 401/403 for anon GPS update, got {anon_loc.status_code}"
    print("  [PASS] Unauthenticated rider GPS ping rejected")

    # 6. Authenticated rider/staff GPS update transitions shipment to OUT_FOR_DELIVERY & order to SHIPPED
    auth_loc = requests.patch(
        f"{GATEWAY}/orders/tracking/{tracking_number}/location/",
        json={"latitude": 11.562, "longitude": 104.915, "heading": 135.0, "speed": 28.5},
        headers={"Authorization": f"Bearer {staff_token}"},
        timeout=10,
    )
    assert auth_loc.status_code == 200, f"Authenticated GPS update failed: {auth_loc.text}"
    assert auth_loc.json()["status"] == "OUT_FOR_DELIVERY"

    chk_order = requests.get(
        f"{GATEWAY}/orders/{order_number}/",
        headers={"Authorization": f"Bearer {cust_token}"},
        timeout=10,
    ).json()
    assert chk_order["status"] == "SHIPPED"
    print("  [PASS] Authenticated GPS update synchronized order to SHIPPED")

    print("\n=================================================================")
    print(">>> FULL DELIVERY PIPELINE VERIFICATION: 100% SUCCESSFUL <<<")
    print("=================================================================")


if __name__ == "__main__":
    run_test()
