#!/usr/bin/env bash
set -euo pipefail

# Verified PostgreSQL 16 restore script for all 5 CLOTHES microservice databases.
# Usage:
#   PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=... ./scripts/restore_postgres.sh <backup_dir>

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <backup_timestamp_directory>" >&2
  exit 1
fi

SOURCE_DIR="$1"
DATABASES=("user_db" "product_db" "order_db" "payment_db" "notification_db")

: "${PGHOST:=localhost}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"

if [[ -z "${PGPASSWORD:-}" ]]; then
  echo "ERROR: PGPASSWORD must be set in the environment." >&2
  exit 1
fi

if [[ ! -d "${SOURCE_DIR}" ]]; then
  echo "ERROR: Backup directory '${SOURCE_DIR}' does not exist." >&2
  exit 1
fi

export PGHOST PGPORT PGUSER PGPASSWORD

if [[ -f "${SOURCE_DIR}/SHA256SUMS" ]]; then
  echo "[restore] Verifying SHA-256 checksums..."
  (
    cd "${SOURCE_DIR}"
    if command -v sha256sum >/dev/null 2>&1; then
      sha256sum -c SHA256SUMS
    else
      shasum -a 256 -c SHA256SUMS
    fi
  )
fi

for db in "${DATABASES[@]}"; do
  dump_file="${SOURCE_DIR}/${db}.dump"
  if [[ ! -f "${dump_file}" ]]; then
    echo "ERROR: Missing dump file '${dump_file}'." >&2
    exit 1
  fi
  echo "[restore] Restoring database '${db}' from '${dump_file}'..."
  pg_restore \
    --clean \
    --if-exists \
    --no-owner \
    --no-privileges \
    --dbname="${db}" \
    "${dump_file}"
done

echo "[restore] All 5 logical databases restored successfully from ${SOURCE_DIR}."
