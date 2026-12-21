#!/usr/bin/env python3
"""Generate an untracked Kubernetes Secret manifest for ec-monorepo services.

Usage:
    python scripts/generate_k8s_secrets.py --output infrastructure/kubernetes/secrets/services-secrets.yaml
    python scripts/generate_k8s_secrets.py --env-file infrastructure/docker/.env --stdout
"""

from __future__ import annotations

import argparse
import os
import secrets
import sys
from pathlib import Path

REQUIRED_GENERATED_KEYS: tuple[tuple[str, int], ...] = (
    ("POSTGRES_MASTER_PASSWORD", 32),
    ("USER_DB_PASSWORD", 32),
    ("PRODUCT_DB_PASSWORD", 32),
    ("ORDER_DB_PASSWORD", 32),
    ("PAYMENT_DB_PASSWORD", 32),
    ("NOTIFICATION_DB_PASSWORD", 32),
    ("DJANGO_SECRET_KEY", 48),
    ("JWT_SECRET_KEY", 48),
    ("INTERNAL_SERVICE_SECRET", 48),
    ("GRAFANA_ADMIN_PASSWORD", 24),
    ("BAKONG_WEBHOOK_SECRET", 32),
)

OPTIONAL_EXTERNAL_KEYS: tuple[str, ...] = (
    "BAKONG_API_TOKEN",
    "SMTP_PASSWORD",
    "TELEGRAM_BOT_TOKEN",
)

FORBIDDEN_VALUES = {
    "",
    "admin",
    "admin123",
    "password",
    "changeme",
    "postgres_master_password",
    "user_password",
    "product_password",
    "order_password",
    "payment_password",
    "notification_password",
}


def parse_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key:
            values[key] = val
    return values


def yaml_quote(value: str) -> str:
    escaped = value.replace("\\", "\\\\").replace('"', '\\"')
    return f'"{escaped}"'


def is_weak_or_placeholder(value: str) -> bool:
    lowered = value.strip().lower()
    if lowered in FORBIDDEN_VALUES:
        return True
    if "replace_with" in lowered or "replace-in-production" in lowered or "change-in-production" in lowered:
        return True
    return False


def build_secret_data(env_overrides: dict[str, str], allow_empty_external: bool = True) -> dict[str, str]:
    data: dict[str, str] = {}
    for key, nbytes in REQUIRED_GENERATED_KEYS:
        supplied = env_overrides.get(key) or os.environ.get(key)
        if supplied is not None and supplied != "":
            if is_weak_or_placeholder(supplied):
                raise ValueError(f"Secret '{key}' contains a weak or placeholder value.")
            data[key] = supplied
        else:
            data[key] = secrets.token_urlsafe(nbytes)

    for key in OPTIONAL_EXTERNAL_KEYS:
        supplied = env_overrides.get(key) or os.environ.get(key) or ""
        if supplied and is_weak_or_placeholder(supplied):
            raise ValueError(f"Secret '{key}' contains a weak or placeholder value.")
        if not supplied and not allow_empty_external:
            raise ValueError(f"Required external secret '{key}' is missing.")
        data[key] = supplied

    return data


def render_k8s_secret_yaml(name: str, namespace: str, string_data: dict[str, str]) -> str:
    lines = [
        "# Auto-generated Kubernetes Secret manifest — DO NOT COMMIT TO GIT",
        "apiVersion: v1",
        "kind: Secret",
        "metadata:",
        f"  name: {name}",
        f"  namespace: {namespace}",
        "type: Opaque",
        "stringData:",
    ]
    for key, value in string_data.items():
        lines.append(f"  {key}: {yaml_quote(value)}")
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Generate an untracked Kubernetes Secret YAML manifest for Clothes Apparel Co. microservices."
    )
    parser.add_argument("--name", default="services-secrets", help="Kubernetes Secret metadata.name")
    parser.add_argument("--namespace", default="ecommerce-microservices", help="Kubernetes namespace")
    parser.add_argument("--env-file", type=Path, help="Optional .env file to read secret overrides from")
    parser.add_argument("--output", type=Path, help="Write manifest to file path (gitignored)")
    parser.add_argument("--stdout", action="store_true", help="Print manifest to stdout")
    parser.add_argument(
        "--require-external",
        action="store_true",
        help="Fail if optional external tokens (BAKONG_API_TOKEN, SMTP_PASSWORD, TELEGRAM_BOT_TOKEN) are empty",
    )
    args = parser.parse_args(argv)

    if not args.output and not args.stdout:
        parser.error("Specify either --output <path> or --stdout.")

    env_overrides: dict[str, str] = {}
    if args.env_file:
        if not args.env_file.is_file():
            print(f"Error: env file not found: {args.env_file}", file=sys.stderr)
            return 1
        env_overrides = parse_env_file(args.env_file)

    try:
        secret_data = build_secret_data(
            env_overrides=env_overrides,
            allow_empty_external=not args.require_external,
        )
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    manifest = render_k8s_secret_yaml(args.name, args.namespace, secret_data)

    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(manifest, encoding="utf-8", newline="\n")
        try:
            os.chmod(args.output, 0o600)
        except OSError:
            pass
        print(f"Wrote Kubernetes Secret manifest to {args.output}", file=sys.stderr)

    if args.stdout:
        sys.stdout.write(manifest)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
