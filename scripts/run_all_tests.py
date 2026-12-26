"""Run unit, API, security, and concurrency pytest suites across py-common and all 5 microservices."""

import argparse
import os
import subprocess
import sys
from pathlib import Path

SERVICES = [
    "user-service",
    "product-service",
    "order-service",
    "payment-service",
    "notification-service",
]


def main() -> None:
    parser = argparse.ArgumentParser(description="Run backend pytest suites.")
    parser.add_argument(
        "--cov",
        action="store_true",
        help="Collect coverage and enforce >= 85% coverage per package/service.",
    )
    parser.add_argument(
        "--min-cov",
        type=int,
        default=85,
        help="Minimum coverage percentage when --cov is enabled (default: 85).",
    )
    args = parser.parse_args()

    root_dir = Path(__file__).resolve().parent.parent
    services_dir = root_dir / "backend" / "services"

    env = os.environ.copy()
    env.setdefault("JWT_SECRET_KEY", "test-jwt-secret-key-for-pytest-only-2026-32bytes")
    env.setdefault("INTERNAL_SERVICE_KEY", "ec-internal-shared-secret-key-2026")
    env.setdefault("PAYMENT_SANDBOX_ENABLED", "true")

    all_passed = True

    print("=" * 64)
    print("RUNNING BACKEND PYTEST SUITES (py-common + 5 MICROSERVICES)")
    print("=" * 64)

    # 1. packages/py-common
    py_common_cmd = [sys.executable, "-m", "pytest", "packages/py-common/tests", "-v"]
    if args.cov:
        py_common_cmd.extend(
            ["--cov=py_common", "--cov-report=term", f"--cov-fail-under={args.min_cov}"]
        )
    print("\n---> Testing packages/py-common...")
    if subprocess.run(py_common_cmd, cwd=str(root_dir), env=env).returncode != 0:
        print("[FAIL] packages/py-common tests failed")
        all_passed = False
    else:
        print("[PASS] packages/py-common tests passed")

    # 2. All 5 microservices
    for service in SERVICES:
        svc_path = services_dir / service
        print(f"\n---> Testing {service} ({svc_path})...")
        cmd = [sys.executable, "-m", "pytest", "-v", "-W", "ignore::DeprecationWarning"]
        if args.cov:
            cmd.extend(["--cov=apps", "--cov-report=term", f"--cov-fail-under={args.min_cov}"])
        result = subprocess.run(cmd, cwd=str(svc_path), env=env)
        if result.returncode != 0:
            print(f"[FAIL] {service} tests failed with exit code {result.returncode}")
            all_passed = False
        else:
            print(f"[PASS] {service} tests passed successfully!")

    print("\n" + "=" * 64)
    if all_passed:
        print("ALL BACKEND TEST SUITES PASSED! (100%)")
        sys.exit(0)
    print("SOME TESTS FAILED! PLEASE REVIEW OUTPUT ABOVE.")
    sys.exit(1)


if __name__ == "__main__":
    main()
