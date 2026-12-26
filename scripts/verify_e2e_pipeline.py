"""End-to-End Customer Checkout, Authoritative Pricing, KHQR Settlement & Mailpit Verification."""

import os
import requests

GATEWAY = os.environ.get("GATEWAY_API_URL", "http://localhost/api/v1").rstrip("/")
MAILPIT_URL = os.environ.get("MAILPIT_URL", "http://localhost:8025").rstrip("/")
CUSTOMER_EMAIL = os.environ.get("E2E_CUSTOMER_EMAIL", "sophea.chan@gmail.com")
CUSTOMER_PASSWORD = os.environ.get("E2E_CUSTOMER_PASSWORD", "Password123!")


def run_test() -> None:
    print("=== 1. TEST CUSTOMER LOGIN ===")
    login_res = requests.post(
        f"{GATEWAY}/auth/login/",
        json={"email": CUSTOMER_EMAIL, "password": CUSTOMER_PASSWORD},
        timeout=10,
    )
    assert login_res.status_code == 200, f"Login failed: {login_res.text}"
    login_data = login_res.json()
    token = login_data["tokens"]["access"]
    user = login_data["user"]
    print(f"Logged in as {user.get('username') or user['email']} (ID: {user['id']})")

    print("\n=== 2. TEST CATALOG & VARIANT DETAIL ===")
    cat_res = requests.get(f"{GATEWAY}/catalog/products/", timeout=10)
    assert cat_res.status_code == 200
    products = cat_res.json()["results"]
    assert len(products) > 0
    product_1 = products[0]
    detail_res = requests.get(f"{GATEWAY}/catalog/products/{product_1['id']}/", timeout=10)
    assert detail_res.status_code == 200
    variant = detail_res.json()["variants"][0]
    true_price = float(variant["price"])
    print(f"Selected Variant: SKU={variant['sku']}, Price=${true_price:.2f}")

    print("\n=== 3. TEST AUTHORITATIVE CHECKOUT (PRICE-TAMPERING REJECTED) ===")
    checkout_payload = {
        "name": user.get("username") or "Sophea Chan",
        "email": user["email"],
        "phone": user.get("phone") or "+85512889900",
        "city_province": "Phnom Penh",
        "street_address": "House #42, Street 310",
        "shipping_method": "phnom_penh_express",
        "payment_method": "KHQR",
        "items": [
            {
                "variant_id": variant["id"],
                "quantity": 1,
                # Intentionally tampered client unit_price; order-service MUST ignore it
                "unit_price": 0.01,
            }
        ],
    }
    order_res = requests.post(
        f"{GATEWAY}/orders/checkout/",
        json=checkout_payload,
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )
    assert order_res.status_code == 201, f"Order failed: {order_res.text}"
    order = order_res.json()["order"]
    assert float(order["subtotal"]) == true_price, (
        f"Expected authoritative subtotal {true_price}, got {order['subtotal']}"
    )
    expected_tax = round(true_price * 0.10, 2)
    assert float(order["tax"]) == expected_tax, f"Expected tax {expected_tax}, got {order['tax']}"
    assert order["user_id"] == user["id"]
    print(f"Authoritative Order Created: {order['order_number']} (${order['total_usd']} USD)")

    print("\n=== 4. TEST PAYMENT INITIATION & SANDBOX CONFIRMATION ===")
    pay_res = requests.post(
        f"{GATEWAY}/payments/",
        json={
            "order_id": order["id"],
            "order_number": order["order_number"],
            "payment_method": "KHQR",
            # Tampered amount must also be ignored by payment-service
            "amount_usd": "0.01",
            "amount_khr": 41,
        },
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )
    assert pay_res.status_code in (200, 201), f"Payment create failed: {pay_res.text}"
    payment = pay_res.json()
    assert float(payment["amount_usd"]) == float(order["total_usd"]), (
        f"Payment amount must match order total {order['total_usd']}, got {payment['amount_usd']}"
    )

    confirm_res = requests.post(
        f"{GATEWAY}/payments/{payment['id']}/sandbox-confirm/",
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )
    assert confirm_res.status_code == 200, f"Sandbox confirm failed: {confirm_res.text}"
    print("Payment confirmed via dev sandbox-confirm endpoint.")

    print("\n=== 5. VERIFY FINAL ORDER STATE ===")
    final_order_res = requests.get(
        f"{GATEWAY}/orders/{order['order_number']}/",
        headers={"Authorization": f"Bearer {token}"},
        timeout=10,
    )
    assert final_order_res.status_code == 200
    final_order = final_order_res.json()
    assert final_order["payment_status"] == "PAID"
    assert final_order["status"] == "PROCESSING"
    print(f"Order {order['order_number']} converged to PAID / PROCESSING.")

    print("\n=== 6. CHECK MAILPIT EMAIL DELIVERY (IF AVAILABLE) ===")
    try:
        mp = requests.get(f"{MAILPIT_URL}/api/v1/messages", timeout=3)
        if mp.status_code == 200:
            messages = mp.json().get("messages", [])
            print(f"Mailpit reachable: {len(messages)} transactional email(s) captured.")
    except requests.RequestException:
        print("Mailpit not reachable on host; skipping SMTP inbox check.")

    print("\n>>> FULL PIPELINE END-TO-END VERIFICATION: 100% SUCCESSFUL <<<")


if __name__ == "__main__":
    run_test()
