#!/usr/bin/env python3
"""Verify /health/live/, /health/ready/, /metrics, and /api/schema/ (OpenAPI 3.1) for a Django microservice."""

from __future__ import annotations

import os
import sys

import django


def main() -> int:
    service_name = sys.argv[1] if len(sys.argv) > 1 else "service"
    sys.path.insert(0, os.getcwd())
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
    django.setup()

    from django.test import Client

    client = Client()

    live = client.get("/health/live/")
    assert live.status_code == 200 and live.json().get("status") == "alive", (
        f"{service_name} /health/live/ failed: {live.status_code} {live.content}"
    )

    ready = client.get("/health/ready/")
    assert ready.status_code == 200 and ready.json().get("status") == "ready", (
        f"{service_name} /health/ready/ failed: {ready.status_code} {ready.content}"
    )

    metrics = client.get("/metrics")
    assert metrics.status_code == 200 and b"python_info" in metrics.content, (
        f"{service_name} /metrics failed: {metrics.status_code}"
    )

    schema = client.get("/api/schema/")
    assert schema.status_code == 200 and b"3.1.0" in schema.content, (
        f"{service_name} /api/schema/ failed: {schema.status_code}"
    )

    print(f"[PASS] {service_name}: /health/live/ (200), /health/ready/ (200), /metrics (Prometheus), /api/schema/ (OAS 3.1.0)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
