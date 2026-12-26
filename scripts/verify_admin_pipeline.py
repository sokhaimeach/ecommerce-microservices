"""End-to-End Admin Control Pipeline Verification across all 12 Admin API surfaces."""

import os
import sys
import uuid
import requests

GATEWAY = os.environ.get("GATEWAY_API_URL", "http://localhost/api/v1").rstrip("/")
ADMIN_EMAIL = os.environ.get("E2E_ADMIN_EMAIL", "admin@clothes.ec")
ADMIN_PASSWORD = os.environ.get("E2E_ADMIN_PASSWORD", "AdminPassword123!")
CUSTOMER_EMAIL = os.environ.get("E2E_CUSTOMER_EMAIL", "sophea.chan@gmail.com")
CUSTOMER_PASSWORD = os.environ.get("E2E_CUSTOMER_PASSWORD", "Password123!")


def run_verification() -> None:
    print("=" * 70)
    print("=== STARTING END-TO-END ADMIN CONTROL PIPELINE VERIFICATION ===")
    print("=" * 70)

    print("\n[Step 1] Verifying Admin Authentication & RBAC...")
    admin_login_res = requests.post(
        f"{GATEWAY}/auth/admin/login/",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        timeout=10,
    )
    assert admin_login_res.status_code == 200, f"Admin login failed: {admin_login_res.text}"
    admin_data = admin_login_res.json()
    admin_token = admin_data["tokens"]["access"]
    assert admin_data["user"]["is_staff"] is True
    auth_headers = {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}

    non_staff = requests.post(
        f"{GATEWAY}/auth/admin/login/",
        json={"email": CUSTOMER_EMAIL, "password": CUSTOMER_PASSWORD},
        timeout=10,
    )
    assert non_staff.status_code == 403
    print("  [PASS] Staff login succeeded; non-staff blocked with 403")

    print("\n[Step 2] Verifying Dashboard Stats, Analytics Trajectory/Breakdown & Inventory Valuation...")
    assert requests.get(f"{GATEWAY}/orders/admin/stats/", headers=auth_headers, timeout=10).status_code == 200
    assert (
        requests.get(f"{GATEWAY}/orders/admin/analytics/trajectory/?range=30d", headers=auth_headers, timeout=10).status_code
        == 200
    )
    assert (
        requests.get(f"{GATEWAY}/orders/admin/analytics/breakdown/?range=30d", headers=auth_headers, timeout=10).status_code
        == 200
    )
    assert requests.get(f"{GATEWAY}/inventory/admin/valuation/", headers=auth_headers, timeout=10).status_code == 200
    print("  [PASS] Stats, trajectory, breakdown, and inventory valuation endpoints healthy")

    print("\n[Step 3] Verifying Payments Ledger, Customer Directory, Staff Directory & Shipping Methods...")
    assert requests.get(f"{GATEWAY}/payments/admin/stats/", headers=auth_headers, timeout=10).status_code == 200
    assert requests.get(f"{GATEWAY}/payments/admin/?limit=10", headers=auth_headers, timeout=10).status_code == 200
    assert requests.get(f"{GATEWAY}/users/admin/customers/?limit=10", headers=auth_headers, timeout=10).status_code == 200
    assert requests.get(f"{GATEWAY}/users/admin/staff/?limit=10", headers=auth_headers, timeout=10).status_code == 200
    assert requests.get(f"{GATEWAY}/orders/admin/shipping-methods/", headers=auth_headers, timeout=10).status_code == 200
    print("  [PASS] Payments, customers, staff/roles, and shipping settings endpoints verified")

    print("\n[Step 4] Verifying Persisted Courier CRUD...")
    courier_res = requests.post(
        f"{GATEWAY}/orders/admin/couriers/",
        json={
            "name": f"QA Courier {uuid.uuid4().hex[:5]}",
            "phone": "+855 12 999 888",
            "vehicle_type": "Motorbike",
            "plate_number": "1QA-0001",
            "zone": "Phnom Penh",
            "status": "AVAILABLE",
            "is_active": True,
        },
        headers=auth_headers,
        timeout=10,
    )
    assert courier_res.status_code == 201, f"Courier create failed: {courier_res.text}"
    courier_id = courier_res.json()["id"]
    del_courier = requests.delete(f"{GATEWAY}/orders/admin/couriers/{courier_id}/", headers=auth_headers, timeout=10)
    assert del_courier.status_code == 204
    print(f"  [PASS] Created and cleaned up persisted Courier #{courier_id}")

    print("\n[Step 5] Verifying Inventory Adjustment & Movements Ledger...")
    inv_res = requests.get(f"{GATEWAY}/inventory/admin/?limit=5", headers=auth_headers, timeout=10)
    assert inv_res.status_code == 200
    target = inv_res.json()["results"][0]
    adj_res = requests.post(
        f"{GATEWAY}/inventory/admin/adjust/",
        json={
            "variant_id": target["id"],
            "quantity_change": 1,
            "movement_type": "RESTOCK",
            "notes": "QA E2E verification",
        },
        headers=auth_headers,
        timeout=10,
    )
    assert adj_res.status_code == 200
    assert adj_res.json()["balance_after"] == target["stock"] + 1
    print(f"  [PASS] Stock adjusted and audited for SKU {target['sku']}")

    print("\n" + "=" * 70)
    print("ALL ADMIN CONTROL PIPELINE CHECKS PASSED! (100%)")
    print("=" * 70)


if __name__ == "__main__":
    try:
        run_verification()
    except Exception as exc:
        print(f"\n[FATAL ERROR] {exc}", file=sys.stderr)
        sys.exit(1)
