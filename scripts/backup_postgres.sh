#!/usr/bin/env bash
set -euo pipefail

# Lossless PostgreSQL 16 logical backup script for all 5 CLOTHES microservice databases.
# Usage:
#   PGHOST=localhost PGPORT=5432 PGUSER=postgres PGPASSWORD=... ./scripts/backup_postgres.sh [output_dir]

BACKUP_ROOT="${1:-${BACKUP_DIR:-./backups/postgres}}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET_DIR="${BACKUP_ROOT}/${TIMESTAMP}"

DATABASES=("user_db" "product_db" "order_db" "payment_db" "notification_db")

: "${PGHOST:=localhost}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"

if [[ -z "${PGPASSWORD:-}" ]]; then
  echo "ERROR: PGPASSWORD must be set in the environment." >&2
  exit 1
fi

export PGHOST PGPORT PGUSER PGPASSWORD

mkdir -p "${TARGET_DIR}"

echo "[backup] Starting logical pg_dump into ${TARGET_DIR} (host=${PGHOST}:${PGPORT})"
for db in "${DATABASES[@]}"; do
  out_file="${TARGET_DIR}/${db}.dump"
  echo "[backup] Dumping database '${db}'..."
  pg_dump \
    --format=custom \
    --no-owner \
    --no-privileges \
    --dbname="${db}" \
    --file="${out_file}"
done

(
  cd "${TARGET_DIR}"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum ./*.dump > SHA256SUMS
  else
    shasum -a 256 ./*.dump > SHA256SUMS
  fi
)

if [[ "${RETENTION_DAYS}" =~ ^[0-9]+$ ]] && [[ "${RETENTION_DAYS}" -gt 0 ]]; then
  find "${BACKUP_ROOT}" -mindepth 1 -maxdepth 1 -type d -mtime +"${RETENTION_DAYS}" -exec rm -rf {} +
fi

echo "[backup] Completed successfully: ${TARGET_DIR}"
