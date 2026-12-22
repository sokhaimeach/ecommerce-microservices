# Backend Microservices Guide (`backend/services/`)

This directory houses the 5 independent Django 6.1 microservices for **Clothes Apparel Co.** (`ec-monorepo`), sharing technical infrastructure from `packages/py-common` (`ec-py-common`).

---

## 1. Service Ownership & Domain Boundaries

| Service | Dev Port | Database (`Role`) | Domain Apps | Core Responsibilities |
| :--- | :--- | :--- | :--- | :--- |
| **`user-service/`** | `:8001` | `user_db` (`user_user`) | `apps/core`, `apps/accounts` | User accounts, JWT issue/refresh/revocation, Google OAuth2 exchange, RBAC roles (`customer`, `rider`, `staff`), `CustomerAddress` book, staff Customer Directory & User/Role Admin APIs. |
| **`product-service/`** | `:8002` | `product_db` (`product_user`) | `apps/core`, `apps/catalog`, `apps/inventory` | Categories, products, SKU variants, images, stock ledger (`StockMovement`), and 15-minute `StockReservation` locking. |
| **`order-service/`** | `:8003` | `order_db` (`order_user`) | `apps/core`, `apps/cart`, `apps/orders` | Guest/member carts, Cambodia shipping methods, checkout orchestration, immutable order snapshots, order status history, and delivery shipment tracking. |
| **`payment-service/`** | `:8004` | `payment_db` (`payment_user`) | `apps/core`, `apps/payments` | Payment intents, immutable `PaymentTransaction` logs, Bakong EMVCo KHQR generation (`khqr.py`), verification, and callbacks. |
| **`notification-service/`** | `:8005` | `notification_db` (`notification_user`) | `apps/core`, `apps/notifications` | Transactional Email (SMTP / Mailpit) and Telegram Bot notification delivery & history. |

> **Address Management Ownership:** `CustomerAddress` is owned by `user-service/apps/accounts` (with migrations `0001_initial` and `0002_unique_default_address` and endpoints `/api/v1/addresses/`). Keeping it inside `apps/accounts` preserves migration history and avoids unnecessary cross-app table surgery.

---

## 2. Standardized Django Service Folder Structure

Every microservice follows a consistent, feature-oriented layout without empty boilerplate folders:

```text
<service-name>/
├── apps/
│   ├── core/                # Abstract base models (TimeStampedModel, UUIDModel)
│   └── <domain>/
│       ├── models.py        # Database models
│       ├── serializers.py   # DRF request/response validation & mapping
│       ├── views.py         # Thin HTTP controllers delegating to services/selectors
│       ├── services.py      # Complex business workflows & transactions (where justified)
│       ├── selectors.py     # Complex filtered/annotated read queries (where justified)
│       ├── urls.py          # App-level URL routing
│       ├── admin.py         # Django Admin registrations
│       ├── migrations/      # Versioned Django migrations (never deleted)
│       └── management/      # Idempotent seed/ops commands (where applicable)
├── config/
│   ├── settings/
│   │   ├── __init__.py      # Selects dev / prod / test from DJANGO_ENV
│   │   ├── base.py          # Shared service settings + non-overriding dotenv loader
│   │   ├── dev.py           # Local development defaults
│   │   ├── prod.py          # DEBUG=False, JSON-only DRF, fail-fast secret validation
│   │   └── test.py          # Isolated fast test configuration
│   ├── urls.py              # /health/live/, /health/ready/, /metrics, /api/schema/, /api/v1/*
│   ├── wsgi.py              # Gunicorn WSGI entrypoint
│   └── asgi.py              # ASGI entrypoint
├── tests/                   # Pytest unit, API, security & RBAC test suites
├── .env.example             # Documented template of ONLY this service's required env vars
├── Dockerfile               # Multi-stage non-root (UID 10001) Gunicorn image
├── manage.py
├── pytest.ini
└── requirements.txt
```

Shared technical infrastructure lives in `packages/py-common/py_common/`:
- `env.py`, `auth.py`, `permissions.py`, `health.py`, `exceptions.py`, `middleware.py`, `http_client.py`, `responses.py`
- Service-specific domain logic (e.g., Bakong KHQR in `payment-service`) is strictly kept out of `packages/py-common`.

---

## 3. Environment Configuration Architecture

### Precedence & Safety Rules
1. **Docker Compose (Single Source of Truth for Local Full-Stack):**
   - Use `infrastructure/docker/.env` (copied from `infrastructure/docker/.env.example`, never committed).
   - `docker-compose.yml` injects **only** the variables each service requires (each service gets its own `DJANGO_SECRET_KEY` and DB credentials; third-party secrets such as `GOOGLE_CLIENT_SECRET`, `BAKONG_API_TOKEN`, and `TELEGRAM_BOT_TOKEN` are scoped strictly to their owning service).
2. **Direct Local Development (Outside Docker):**
   - Copy `<service>/.env.example` to `<service>/.env` only if running `python manage.py runserver` directly on the host.
   - `py_common.env.load_service_dotenv(BASE_DIR)` loads `<service>/.env` with `override=False`, never walks parent directories, and is completely disabled when `DJANGO_ENV=production` or during `pytest`. Docker/OS environment variables **always** take precedence.
3. **Production (`DJANGO_ENV=production`):**
   - Never reads local `.env` files.
   - Enforces `DEBUG=False`, JSON-only DRF renderers, security headers, and `PAYMENT_SANDBOX_ENABLED=False` (on `payment-service`).
   - **Fails fast (`ImproperlyConfigured`)** at startup if `DJANGO_SECRET_KEY`, `JWT_SECRET_KEY`, `INTERNAL_SERVICE_KEY`, `DB_PASSWORD` (Postgres), or `DJANGO_ALLOWED_HOSTS` (no `*` wildcard) are missing or contain placeholder strings (`change-me`, `insecure`, etc.).

---

## 4. Quick Start & Verification

### Docker Compose (Recommended)
```bash
# 1. Copy central Docker env template once
cp infrastructure/docker/.env.example infrastructure/docker/.env

# 2. Boot local development stack (hot-reload + Mailpit on :8025 + Postgres + Redis)
docker compose -f infrastructure/docker/docker-compose.yml -f infrastructure/docker/docker-compose.dev.yml up --build -d

# 3. Validate production-parity overlay (requires strong non-placeholder secrets in env)
docker compose -f infrastructure/docker/docker-compose.yml -f infrastructure/docker/docker-compose.prod.yml config --quiet
```

### Running Checks & Tests per Service
```bash
# Ensure packages/py-common is installed (pip install -e packages/py-common)
export JWT_SECRET_KEY="test-jwt-secret-key-at-least-32-chars-long"
export INTERNAL_SERVICE_KEY="ec-internal-shared-secret-key-2026"

cd backend/services/user-service && python manage.py check && python manage.py makemigrations --check --dry-run && pytest
cd backend/services/product-service && python manage.py check && python manage.py makemigrations --check --dry-run && pytest
cd backend/services/order-service && python manage.py check && python manage.py makemigrations --check --dry-run && pytest
cd backend/services/payment-service && python manage.py check && python manage.py makemigrations --check --dry-run && pytest
cd backend/services/notification-service && python manage.py check && python manage.py makemigrations --check --dry-run && pytest
```
