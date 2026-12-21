#!/usr/bin/env bash
set -euo pipefail

# Environment-driven PostgreSQL 16 initialization script.
# Enforces logical Database-per-Service with strict cross-database isolation:
# each microservice role can ONLY connect to its own database.

require_env() {
  local var_name="$1"
  if [[ -z "${!var_name:-}" ]]; then
    echo "ERROR: Required environment variable '${var_name}' is not set or empty." >&2
    exit 1
  fi
}

require_env "USER_DB_PASSWORD"
require_env "PRODUCT_DB_PASSWORD"
require_env "ORDER_DB_PASSWORD"
require_env "PAYMENT_DB_PASSWORD"
require_env "NOTIFICATION_DB_PASSWORD"

create_isolated_service_db() {
  local db_name="$1"
  local role_name="$2"
  local role_password="$3"

  echo "Initializing isolated database '${db_name}' for role '${role_name}'..."

  psql -v ON_ERROR_STOP=1 \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    --set=role_name="$role_name" \
    --set=role_password="$role_password" \
    --set=db_name="$db_name" <<'EOSQL'
SELECT format(
  'CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD %L',
  :'role_name',
  :'role_password'
)
WHERE NOT EXISTS (
  SELECT 1 FROM pg_roles WHERE rolname = :'role_name'
)\gexec

SELECT format(
  'CREATE DATABASE %I OWNER %I',
  :'db_name',
  :'role_name'
)
WHERE NOT EXISTS (
  SELECT 1 FROM pg_database WHERE datname = :'db_name'
)\gexec

SELECT format('REVOKE ALL ON DATABASE %I FROM PUBLIC', :'db_name')\gexec
SELECT format('GRANT CONNECT, TEMP ON DATABASE %I TO %I', :'db_name', :'role_name')\gexec
EOSQL

  psql -v ON_ERROR_STOP=1 \
    --username "$POSTGRES_USER" \
    --dbname "$db_name" \
    --set=role_name="$role_name" <<'EOSQL'
REVOKE ALL ON SCHEMA public FROM PUBLIC;
SELECT format('GRANT ALL ON SCHEMA public TO %I', :'role_name')\gexec
SELECT format('ALTER SCHEMA public OWNER TO %I', :'role_name')\gexec
EOSQL
}

# Restrict default postgres database from non-superuser roles
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'EOSQL'
REVOKE ALL ON DATABASE postgres FROM PUBLIC;
EOSQL

create_isolated_service_db "user_db" "user_user" "$USER_DB_PASSWORD"
create_isolated_service_db "product_db" "product_user" "$PRODUCT_DB_PASSWORD"
create_isolated_service_db "order_db" "order_user" "$ORDER_DB_PASSWORD"
create_isolated_service_db "payment_db" "payment_user" "$PAYMENT_DB_PASSWORD"
create_isolated_service_db "notification_db" "notification_user" "$NOTIFICATION_DB_PASSWORD"

echo "All 5 isolated microservice databases initialized successfully."
