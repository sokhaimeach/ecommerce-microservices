#!/usr/bin/env python3
"""Automated PostgreSQL 16 role-isolation verification for TASK-007.

Boots an ephemeral postgres:16-alpine container with infrastructure/postgres/init/01-init-databases.sh,
verifies all 5 microservice roles connect to their own databases, and asserts that cross-database
connections (e.g. order_user -> user_db, order_user -> payment_db) are strictly denied.
"""

from __future__ import annotations

import secrets
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
INIT_DIR = REPO_ROOT / "infrastructure" / "postgres" / "init"
CONTAINER_NAME = f"ec-pg-isolation-test-{secrets.token_hex(4)}"


def run(cmd: list[str], check: bool = True) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, capture_output=True, text=True, check=check)


def wait_for_postgres(container: str, timeout_s: int = 45) -> None:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        res = run(["docker", "exec", container, "pg_isready", "-U", "postgres"], check=False)
        if res.returncode == 0:
            # Verify init scripts finished by checking order_db exists
            db_check = run(
                [
                    "docker",
                    "exec",
                    container,
                    "psql",
                    "-U",
                    "postgres",
                    "-tAc",
                    "SELECT 1 FROM pg_database WHERE datname='notification_db'",
                ],
                check=False,
            )
            if db_check.returncode == 0 and db_check.stdout.strip() == "1":
                return
        time.sleep(1)
    logs = run(["docker", "logs", container], check=False)
    raise RuntimeError(f"PostgreSQL failed to become ready.\nSTDOUT:\n{logs.stdout}\nSTDERR:\n{logs.stderr}")


def try_connect(container: str, user: str, password: str, dbname: str) -> subprocess.CompletedProcess[str]:
    return run(
        [
            "docker",
            "exec",
            "-e",
            f"PGPASSWORD={password}",
            container,
            "psql",
            "-h",
            "127.0.0.1",
            "-U",
            user,
            "-d",
            dbname,
            "-tAc",
            "SELECT current_database(), current_user;",
        ],
        check=False,
    )


def main() -> int:
    passwords = {
        "POSTGRES_PASSWORD": secrets.token_urlsafe(18),
        "USER_DB_PASSWORD": secrets.token_urlsafe(18),
        "PRODUCT_DB_PASSWORD": secrets.token_urlsafe(18),
        "ORDER_DB_PASSWORD": secrets.token_urlsafe(18),
        "PAYMENT_DB_PASSWORD": secrets.token_urlsafe(18),
        "NOTIFICATION_DB_PASSWORD": secrets.token_urlsafe(18),
    }

    docker_cmd = [
        "docker",
        "run",
        "-d",
        "--rm",
        "--name",
        CONTAINER_NAME,
        "-v",
        f"{INIT_DIR}:/docker-entrypoint-initdb.d:ro",
    ]
    for k, v in passwords.items():
        docker_cmd.extend(["-e", f"{k}={v}"])
    docker_cmd.append("postgres:16-alpine")

    try:
        run(docker_cmd)
        wait_for_postgres(CONTAINER_NAME)

        # 1. Verify each service role CAN connect to its own database
        service_matrix = [
            ("user_user", passwords["USER_DB_PASSWORD"], "user_db"),
            ("product_user", passwords["PRODUCT_DB_PASSWORD"], "product_db"),
            ("order_user", passwords["ORDER_DB_PASSWORD"], "order_db"),
            ("payment_user", passwords["PAYMENT_DB_PASSWORD"], "payment_db"),
            ("notification_user", passwords["NOTIFICATION_DB_PASSWORD"], "notification_db"),
        ]
        for user, pwd, db in service_matrix:
            res = try_connect(CONTAINER_NAME, user, pwd, db)
            assert res.returncode == 0, f"Expected {user} -> {db} to succeed, got: {res.stderr}"
            print(f"[PASS] {user} connected to own DB '{db}'")

        # 2. Verify strict cross-DB isolation (order_user denied user_db & payment_db, etc.)
        denied_pairs = [
            ("order_user", passwords["ORDER_DB_PASSWORD"], "user_db"),
            ("order_user", passwords["ORDER_DB_PASSWORD"], "payment_db"),
            ("order_user", passwords["ORDER_DB_PASSWORD"], "product_db"),
            ("order_user", passwords["ORDER_DB_PASSWORD"], "postgres"),
            ("user_user", passwords["USER_DB_PASSWORD"], "order_db"),
            ("payment_user", passwords["PAYMENT_DB_PASSWORD"], "user_db"),
        ]
        for user, pwd, target_db in denied_pairs:
            res = try_connect(CONTAINER_NAME, user, pwd, target_db)
            assert res.returncode != 0, f"SECURITY FAILURE: {user} was allowed to connect to {target_db}!"
            assert "permission denied for database" in res.stderr.lower(), (
                f"Unexpected error for {user} -> {target_db}: {res.stderr}"
            )
            print(f"[PASS] {user} denied access to '{target_db}'")

        print("ALL_POSTGRES_ISOLATION_TESTS_PASSED")
        return 0
    finally:
        run(["docker", "rm", "-f", CONTAINER_NAME], check=False)


if __name__ == "__main__":
    raise SystemExit(main())
