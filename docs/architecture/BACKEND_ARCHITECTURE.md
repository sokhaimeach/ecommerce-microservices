# Backend & Worker Microservices Architecture Specification

**Runtime Stack:** Python 3.12+ · Django 6.1 · Django REST Framework 3.15+ · Gunicorn · Celery 5 · Redis 7  
**Shared Library:** `packages/py-common` (`ec-py-common`)  
**API Gateway:** Nginx (`backend/api-gateway`)

---

## 1. Microservice Boundaries & Justifications

Each service represents an autonomous business capability with independent deployment, scaling profile, and PostgreSQL database ownership:

| Service | Internal Port | Database | Core Domain Ownership | Why It Exists Independently |
| :--- | :--- | :--- | :--- | :--- |
| **`user-service`** | `8000` (`:8001` dev) | `user_db` | Users, credentials, Google OAuth2 exchange, JWT issue/refresh/revocation, RBAC roles (`customer`, `rider`, `staff`), `CustomerAddress` book, staff Customer Directory & User/Role Admin APIs. | Isolates authentication secrets and customer PII from high-surface-area catalog and third-party webhook services. |
| **`product-service`** | `8000` (`:8002` dev) | `product_db` | Categories (public + Admin CRUD), Products, Variants (SKU/size/color), Images, Stock levels, Inventory Valuation summary, `StockMovement` ledger, `StockReservation` TTL locking. | Handles `90%+` of read traffic (cacheable) while serializing high-contention SKU row locks in a single ACID database. |
| **`order-service`** | `8000` (`:8003` dev) | `order_db` | Guest/Member `Cart`, `ShippingMethod` rules (public + Admin Settings CRUD), Checkout orchestration, immutable `Order` snapshots, State Machine, Revenue/Geo Breakdown Analytics, `Courier` roster, `DeliveryShipment` & rider GPS tracking. | Coordinates multi-step order lifecycles and Cambodia fulfillment tracking without coupling historical receipts to mutable catalog rows. |
| **`payment-service`** | `8000` (`:8004` dev) | `payment_db` | `Payment` intents, `PaymentTransaction` audit log, Bakong EMVCo KHQR generation, NBC Bakong MD5 verification, payment webhooks, Admin Payment Ledger & COD/KHQR Reconciliation APIs, Outbox relay. | Isolates financial state, bank API tokens, and external payment callbacks behind strict idempotency controls. |
| **`notification-service`** | `8000` (`:8005` dev) | `notification_db` | `Notification` templates, delivery status tracking, Celery workers for SMTP email and Telegram Bot API dispatch. | Absorbs slow/flaky external messaging providers asynchronously without impacting checkout or payment P95 latency. |

### Legacy Monolith Disposition (`backend/ecommerce-django-backend/`)
The pre-extraction SQLite monolith is **deprecated** and must be removed from active CI runtime paths (archived or excluded after stakeholder confirmation) so bug fixes and security patches are applied cleanly to `backend/services/*` + `packages/py-common`.

---

## 2. Standard Django Microservice Structure & `packages/py-common`

To eliminate the copy-pasted, divergent auth and permission files discovered during audit, **`packages/py-common` (`ec-py-common`)** is promoted to an active, versioned dependency installed into every microservice virtual environment and Docker image:

```text
packages/py-common/
└── py_common/
    ├── env.py              # Environment resolution (DJANGO_ENV), non-overriding dotenv loader, DB builder, fail-fast prod validator
    ├── auth.py             # Unified PyJWT decode, token_type=='access' check, Redis JTI blocklist check
    ├── permissions.py      # IsInternalService (hmac.compare_digest), IsStaffOrAdmin, IsCourierOrAdmin, IsSuperUser
    ├── health.py           # Standardized /health/live/ & /health/ready/ (DB + Redis) probes
    ├── exceptions.py       # Standardized DRF exception_handler -> {success: false, error: {code, message, details}}
    ├── middleware.py       # RequestIDAndLoggingMiddleware (X-Request-ID propagation) + JSON structured access logging
    ├── http_client.py      # InternalHTTPClient (timeouts, X-Request-ID, X-Internal-Service-Key)
    └── responses.py        # Standardized api_success / api_error helpers
```

Every microservice in `backend/services/<service-name>/` follows an identical layout:
```text
<service-name>/
├── apps/                   # Domain Django apps (models, serializers, views, services, selectors, admin, urls)
├── config/
│   ├── settings/           # __init__.py, base.py, dev.py, prod.py (fail-fast secret validation), test.py
│   ├── celery.py           # Celery app bootstrap & queue routing (scheduled M5)
│   ├── urls.py             # /health/live/, /health/ready/, /metrics, /api/schema/, /api/v1/*, /internal/*
│   └── wsgi.py             # Gunicorn WSGI entrypoint
├── tests/                  # Unit, API, permission, and concurrency pytest suites
├── .env.example            # Service-scoped env template (for direct non-Docker local runs only)
├── Dockerfile              # Multi-stage non-root Gunicorn/Celery production image
└── requirements.txt        # Pinned dependencies including gunicorn, celery[redis], django-prometheus, drf-spectacular
```

### Environment Configuration Precedence & Production Fail-Fast Policy
- **Central Docker Development (`infrastructure/docker/.env`):** Single source of truth for Docker Compose; each service receives only its own DB credentials, Django secret, and domain-specific integration keys.
- **Direct Local Host Development (`<service>/.env.example`):** `py_common.env.load_service_dotenv(BASE_DIR)` loads `<service>/.env` with `override=False` (never overriding Docker/OS env vars, never walking parent directories, and completely disabled in `production` and `test`).
- **Production (`DJANGO_ENV=production`):** Enforces `DEBUG=False`, JSON-only DRF renderers, and raises `ImproperlyConfigured` at startup if `DJANGO_SECRET_KEY`, `JWT_SECRET_KEY`, `INTERNAL_SERVICE_KEY`, `DB_PASSWORD`, or explicit `DJANGO_ALLOWED_HOSTS` (no `*`) are missing or contain placeholder values.

---

## 3. API Versioning, Documentation & Error Handling

- **URL Versioning:** All public/client endpoints live under `/api/v1/<domain>/...`. Breaking contract changes require `/api/v2/` alongside deprecation headers. Internal cluster endpoints live under `/internal/<domain>/...`.
- **OpenAPI 3.1 Documentation:** Each service integrates `drf-spectacular` exposing `/api/v1/<service>/schema/` and Swagger UI (enabled in dev/staging), enabling automated contract verification against `packages/types`.
- **Uniform Error Envelope:** Custom DRF `EXCEPTION_HANDLER` in `py_common.exceptions` guarantees all `4xx`/`5xx` responses return:
  ```json
  {
    "success": false,
    "error": {
      "code": "INSUFFICIENT_STOCK",
      "message": "Variant SKU-TEE-BLK-M has only 1 unit available.",
      "details": { "variant_id": 42, "available": 1 },
      "request_id": "req_9f8c2b1a"
    }
  }
  ```

---

## 4. Authentication, Authorization & Remediation of Audit Vulnerabilities

1. **JWT Lifecycle:**
   - **Access Token (`30 minutes`):** Claims `{sub, user_id, email, role, is_staff, is_superuser, token_type: "access", jti, iat, exp}` signed with a mandatory strong `JWT_SECRET_KEY` (zero hardcoded fallback strings; startup raises `ImproperlyConfigured` if missing).
   - **Refresh Token (`7 days`):** Claims `{sub, user_id, token_type: "refresh", jti, iat, exp}`. `POST /api/v1/auth/refresh/` rotates refresh tokens and blacklists used/logged-out `jti` values in Redis (`POST /api/v1/auth/logout/`).
2. **Critical Security Fixes Included in Architecture:**
   - **Google OAuth Hardening (`user-service`):** Remove the raw `email` bypass from `GoogleAuthSerializer` and `GoogleAuthView`. Require a valid OAuth2 `code` (exchanged server-side with `GOOGLE_CLIENT_SECRET`) or cryptographically verified Google `id_token` checking `iss`, `aud == GOOGLE_CLIENT_ID`, and `email_verified is True`.
   - **Profile Mass-Assignment Fix (`user-service`):** Lock `UserProfileUpdateSerializer` to explicit editable fields (`first_name`, `last_name`, `phone`, `telegram`); `is_staff`, `is_superuser`, and `is_active` are strictly non-writable. Restrict `/api/v1/users/<id>/` to `IsStaffOrAdmin`. Add `POST /api/v1/auth/password/change/`.
   - **Authoritative Pricing & Stock Reservation Enforcement (`order-service`):** Remove `X-Skip-Stock-Reservation` bypass header completely (and scrub in Nginx). During checkout and cart hydration, `order-service` takes only `{variant_id, quantity}` from clients; `product-service` `/internal/inventory/reservations/` validates `product.is_active` and `variant.is_active` and returns authoritative `unit_price`, `title`, `sku`, `size`, and `color`.
   - **Bakong Payment Verification Hardening (`payment-service`):** `PaymentCreateView` fetches authoritative `total_usd`/`total_khr` from `order-service` (`/internal/orders/<id>/summary/`). `PaymentVerifyView` calls `BakongClient.check_transaction_by_md5(payment.khqr_md5)`. Sandbox auto-approval is isolated to `POST /api/v1/payments/<id>/sandbox-confirm/` which returns `404` unless `PAYMENT_SANDBOX_ENABLED=True` **and** `DJANGO_ENV != 'production'`. External Bakong webhook moves from blocked `/internal/payments/callback/` to `/api/v1/payments/webhooks/bakong/` protected by HMAC signature / webhook secret verification.
   - **Courier & Notification Privacy (`order-service`, `notification-service`):** `PATCH /api/v1/orders/tracking/<tracking_number>/location/` requires `IsCourierOrAdmin` (or signed shipment dispatch token). Public `GET /api/v1/orders/tracking/<tracking_number>/` matches **only** `tracking_number` and masks recipient phone/street (`012 *** 789`). `GET /api/v1/notifications/` requires `IsAuthenticated` and scopes results strictly to `request.user.id` (or all records for `IsStaffOrAdmin`).

---

## 5. Service-to-Service Communication & Transaction Management

### Synchronous vs. Asynchronous Boundaries
- **Synchronous Internal HTTP (`InternalServiceSession`, 3s connect / 5s read timeout):** Used **only** where the caller requires an immediate synchronous decision before responding to the user:
  1. `order-service -> product-service`: Quote prices & atomically create `StockReservation` during `POST /orders/checkout/`.
  2. `payment-service -> order-service`: Read authoritative order summary during `POST /payments/`.
- **Database Transaction Rules:**
  - Disable blanket `ATOMIC_REQUESTS = True` on views that make outbound HTTP calls (holding open a PostgreSQL transaction across a 5-second network call exhausts connection pools!). Instead, wrap pure local DB mutations in explicit `with transaction.atomic():` blocks.
  - Lock rows in deterministic primary-key order (`ORDER BY id`) using `select_for_update()` for stock reservation, confirmation, release, and payment completion.
- **Strict Order State Machine (`order-service`):**
  - Enforces explicit legal transitions:
    - `PENDING -> CONFIRMED | PROCESSING | CANCELLED`
    - `CONFIRMED -> PROCESSING | CANCELLED`
    - `PROCESSING -> SHIPPED | CANCELLED`
    - `SHIPPED -> DELIVERED` (terminal)
    - `CANCELLED` (terminal; entering `CANCELLED` dispatches an outbox/Celery task to release/restock reserved SKU inventory in `product-service`).

---

## 6. Background Worker Architecture (Celery 5 + Redis 7)

### 6.1 Technology Evaluation Summary
**Selected:** **Celery 5 + Redis 7 (`redis:7-alpine`) + Celery Beat**  
Redis provides both low-latency task brokering and application caching / JWT revocation blocklists in a single lightweight stateful component (~40 MB RAM), avoiding the operational and memory overhead of running Erlang/RabbitMQ alongside Redis. Durability for critical state transitions is guaranteed by persisting **Database Outbox rows** (`OutboxEvent`) inside the same PostgreSQL ACID transaction as domain mutations.

### 6.2 Worker Queues, Tasks & Schedules

| Queue | Consumer Service | Tasks | Trigger / Schedule | Retry & Failure Policy |
| :--- | :--- | :--- | :--- | :--- |
| `inventory` | `product-service` worker | `expire_stale_reservations`<br/>`release_cancelled_order_stock` | **Celery Beat every 60s** + event trigger | `acks_late=True`, `max_retries=5`, exponential backoff (`2^n * 5s`), `select_for_update(skip_locked=True)`. |
| `payments` | `payment-service` worker | `relay_payment_outbox_events`<br/>`reconcile_pending_khqr_payments` | Immediate `.delay()` on commit (`transaction.on_commit`) + **Beat every 30s** | Retries failed `order-service` paid callbacks up to 10 times; marks `OutboxEvent.status='DEAD_LETTER'` & alerts ops on exhaustion. |
| `orders` | `order-service` worker | `relay_order_outbox_events`<br/>`confirm_or_release_stock_async` | `transaction.on_commit` + **Beat every 30s** | Idempotent `reservation_id` confirmation/release and notification enqueueing. |
| `notifications` | `notification-service` worker | `send_email_notification`<br/>`send_telegram_notification` | Triggered on `Notification(PENDING)` creation | `max_retries=5` with jitter (`10s -> 30s -> 90s -> 270s -> 600s`); records exact `error_message`, `retry_count`, and `sent_at` in `notification_db`. |

### 6.3 Worker Idempotency & Monitoring
- **Idempotency Guarantees:**
  - `send_email_notification(notification_id)` acquires `Notification.objects.select_for_update()` and exits immediately if `status == 'SENT'`.
  - `confirm_stock(reservation_id)` and `release_stock(reservation_id)` lock `StockReservation` inside `transaction.atomic()` and become strict no-ops if already `CONFIRMED` or `RELEASED`/`EXPIRED` (closing the concurrent double-release race condition found in audit).
  - `InternalOrderStatusUpdateView` checks `if order.payment_status == 'PAID': return 200` before side effects.
- **Worker Health & Monitoring:**
  - Liveness checks via `celery -A config inspect ping`; queue depth (`LLEN celery`, `LLEN notifications`, etc.) and failed task counters exported to Prometheus/Grafana.
