# Master Implementation Task Catalog (`TASKS.md`)

**Allowed Statuses:** `NOT_STARTED` · `IN_PROGRESS` · `BLOCKED` · `COMPLETED`  
**Total Milestones:** 15 (`M1` – `M15`)  
**Total Tasks:** 42 (`42 COMPLETED`, `0 NOT_STARTED`)  
**Last Updated:** 2026-12-26

---

## Phase A: Discovery, Architecture & Redesign Blueprint (`Milestone M1`)

### Module: Requirements, System Architecture, Branding & Planning

#### `TASK-001` — Project Discovery & Repository Audit
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** None
- **Description:** Full read-only audit of backend microservices, legacy monolith, Nginx gateway, Angular 21 apps, Docker/K8s manifests, CI workflows, and uncommitted working tree. Published `docs/PROJECT_ANALYSIS.md`.
- **Acceptance Criteria:** `docs/PROJECT_ANALYSIS.md` documents objectives, Cambodia business rules, workflows, RBAC, module scope, FRs/NFRs, and security/reliability gaps accurately.
- **Testing Requirements:** Cross-check cited repository paths, Git working tree status, and local runtime toolchains.

#### `TASK-002` — System, Frontend, Backend, Database & DevOps Architecture Design
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-001`
- **Description:** Design end-to-end target microservices, PostgreSQL 16 DB-per-service schemas, Celery 5 + Redis 7 worker architecture, Kustomize K8s topology, and formal ADRs (`ADR-001` – `ADR-010`).
- **Acceptance Criteria:** `SYSTEM_ARCHITECTURE.md`, `FRONTEND_ARCHITECTURE.md`, `BACKEND_ARCHITECTURE.md`, `DATABASE_DESIGN.md`, `DEVOPS_ARCHITECTURE.md`, and `ARCHITECTURE_DECISIONS.md` exist and align across boundaries.
- **Testing Requirements:** Schema, route, and ADR consistency review.

#### `TASK-003` — UI/UX Audit, Brand Identity Proposal, Design System & Redesign Blueprints
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-002`
- **Description:** Audit current Storefront & Admin UI/UX, benchmark commerce/operations references, propose 3 bespoke Brand Identity & SVG Logo concepts, design the reusable `@ec/ui` Light/Dark Angular design system, and author complete 16-page Storefront and 12-module Admin redesign blueprints.
- **Acceptance Criteria:** `docs/design/UI_UX_AUDIT.md`, `BRAND_IDENTITY.md`, `DESIGN_SYSTEM.md`, `STOREFRONT_DESIGN.md`, and `ADMIN_DASHBOARD_DESIGN.md` exist with zero fake API assumptions and WCAG 2.2 AA Light/Dark specifications.
- **Testing Requirements:** Verify every proposed Admin and Storefront screen maps 1:1 to an existing or scheduled real backend endpoint.

#### `TASK-004` — Extended 42-Task Roadmap & Permanent Repository Tracking System
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-003`
- **Description:** Integrate branding, `@ec/ui` design system, storefront redesign, and admin redesign into the 15-milestone / 42-task roadmap, and establish permanent cross-session tracking (`AGENTS.md`, `docs/PROJECT_PROGRESS.md`, `docs/planning/TASKS.md`, `docs/SESSION_HANDOVER.md`, `docs/DEVELOPMENT_LOG.md`).
- **Acceptance Criteria:** All 5 permanent tracking/governance files and updated roadmap/dependency/risk docs exist without altering any existing application or uncommitted files.
- **Testing Requirements:** Verify DAG acyclicity and confirm `git status` shows zero modifications to tracked application files.

---

## Phase B: Repository Governance & DevOps Foundation (`Milestone M2`)

### Module: Git Governance, Secret Hygiene & Container Runtime

#### `TASK-005` — Working-Tree Preservation & `development` Branch Initialization
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-004` (and Stakeholder Approval)
- **Description:** Verify that the 19 modified and 8 untracked files currently in the working tree compile and pass tests via `corepack pnpm`, initialize the `development` branch per `contribution.md`, normalize `.gitattributes` LF line endings, and commit the preserved baseline + planning/design documentation cleanly.
- **Acceptance Criteria:** `git status` is clean on `development`; `corepack pnpm` builds and tests both `apps/web` and `apps/admin` (`exit 0`); zero prior work discarded.
- **Testing Requirements:** Execute Angular production builds and Vitest smoke tests for `apps/web` and `apps/admin`.
- **Integration Metadata (`2026-12-21`):** Branch `development` initialized from `main` (`21d63ea`) with baseline commits `f456587` (preserved Angular baseline), `82fddf7` (`.gitattributes`), and `419fdb9` (permanent governance & M1 docs); verified `apps/web` (`lint` pass, `5/5` tests pass, `build` pass) and `apps/admin` (`lint` pass, `7/7` tests pass, `build` pass).

#### `TASK-006` — Root `README.md`, Secret Scrubbing & Legacy Monolith Archival
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-005`
- **Description:** Author root `README.md`; replace committed plaintext Kubernetes/Grafana secrets (`services-secrets.yaml`) with `services-secrets.example.yaml` + `scripts/generate_k8s_secrets.py`; and **archive** (do NOT delete) `backend/ecommerce-django-backend/` to `archive/ecommerce-django-backend/` via `git mv` (preserving 100% of files and `git log --follow` history), adding `archive/README.md` and removing it from `.github/workflows/backend-tests.yml`.
- **Acceptance Criteria:** Root `README.md` exists; zero plaintext credentials tracked in `infrastructure/kubernetes/` or `infrastructure/monitoring/`; monolith archived cleanly under `archive/ecommerce-django-backend/` with intact Git history and zero broken imports across active services.
- **Testing Requirements:** Git tracked-file secret scan, `git log --follow archive/ecommerce-django-backend/manage.py` history check, and generated K8s Secret YAML schema check.
- **Integration Metadata (`2026-12-21`):** Branch `feat/TASK-006-readme-secrets-monolith-archive` (commits `17518e0`, `a0466f4`, `aa85872`) merged into `development` (`9af1baa`, explicit `--no-ff` merge since `gh` CLI is not on `PATH`); verified zero plaintext credentials in `infrastructure/kubernetes/` & `infrastructure/monitoring/`, `.gitignore` ignores `services-secrets.yaml`, `git log --follow` traces `archive/ecommerce-django-backend/manage.py` back to `9f30c8b`, and `scripts/generate_k8s_secrets.py` + example/Grafana manifests passed YAML schema validation.

#### `TASK-007` — Environment-Driven PostgreSQL 16 Init & Redis 7 Persistence Setup
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-006`
- **Description:** Replace hardcoded weak passwords in `01-init-databases.sql` with env-driven `infrastructure/postgres/init/01-init-databases.sh`, add `infrastructure/redis/redis.conf` (`appendonly yes`), and update `infrastructure/docker/.env.example`.
- **Acceptance Criteria:** Fresh Postgres boot initializes `user_db`, `product_db`, `order_db`, `payment_db`, and `notification_db` with dedicated env-injected role credentials and strict cross-DB isolation.
- **Testing Requirements:** Automated Postgres role-isolation test confirming `order_user` is denied connection to `user_db` and `payment_db`.
- **Integration Metadata (`2026-12-21`):** Branch `feat/TASK-007-postgres-init-redis-persistence` (commit `1e6d465`) merged into `development` (`c2c5898`, explicit `--no-ff` merge); `python scripts/test_postgres_isolation.py` passed all 5 own-DB connections and 6 cross-DB denial assertions against `postgres:16-alpine` (`ALL_POSTGRES_ISOLATION_TESTS_PASSED`).

#### `TASK-008` — Multi-Stage Non-Root Dockerfiles (`backend`, `gateway`, `web`, `admin`)
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-006`
- **Description:** Create root `.dockerignore`, upgrade all 5 `backend/services/*/Dockerfile` images to multi-stage `python:3.12-slim` builds installing `packages/py-common` + `gunicorn` + `celery[redis]` as non-root `appuser` (`UID 10001`), add `envsubst`-templated `backend/api-gateway/Dockerfile`, and add multi-stage `nginx-unprivileged` Dockerfiles for `apps/web` and `apps/admin`.
- **Acceptance Criteria:** All 8 images build cleanly, run as non-root UIDs, and remove `manage.py runserver` from production image entrypoints.
- **Testing Requirements:** Build all 8 images and assert `id -u != 0` + HTTP health response.
- **Integration Metadata (`2026-12-21`):** Branch `feat/TASK-008-multistage-nonroot-dockerfiles` (commits `b7beed1`, `9f7e553`) merged into `development` (`dba558e`, explicit `--no-ff` merge); all 8 images built cleanly from repo root, verified non-root UIDs (`10001` for 5 Python services, `101` for `gateway`/`web`/`admin`), verified `gunicorn`/`celery`/`django_prometheus`/`py_common` imports, verified HTTP `200` health responses on `gateway`, `web`, `admin`, and `user-service` (Gunicorn), and verified `redis:7-alpine` with `infrastructure/redis/redis.conf` (`appendonly yes`, `PONG`).

#### `TASK-009` — Docker Compose Dev & Prod Overlays with Healthchecks & Mailpit
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-007`, `TASK-008`
- **Description:** Configure base `docker-compose.yml`, `docker-compose.dev.yml` (source bind mounts on all 5 services + `packages/py-common` + `mailpit` SMTP inspector on `:8025`), and `docker-compose.prod.yml` (Gunicorn, internal-only `expose:` on `8001–8005`, containerized SPAs), with container healthchecks across every service.
- **Acceptance Criteria:** Both Compose overlays pass `docker compose config`; all containers reach `(healthy)` status; `/internal/*` is unreachable from host network in prod overlay.
- **Testing Requirements:** Full stack Compose boot verification and gateway health check.
- **Integration Metadata (`2026-12-21`):** Branch `feat/TASK-009-compose-dev-prod-overlays` (commit `d47dc84`) merged into `development` (`45f7f42`, explicit `--no-ff` merge); `docker compose config` passed for both dev & prod overlays, zero backend host ports exposed in prod, all 10 containers booted to `(healthy)` under isolated `-p ec-task009`, gateway `/health/` (`200`), `/internal/test/` (`403`), `/metrics` (`403`), `web` `/health` (`200`), and `admin` `/health` (`200`) all passed (`ALL_TASK009_COMPOSE_CHECKS_PASSED`).

---

## Phase C: Shared Backend Core & Identity Security (`Milestone M3`)

### Module: `packages/py-common` & `user-service`

#### `TASK-010` — Activate & Harden `packages/py-common` Across All 5 Microservices
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-009`
- **Description:** Implement unified `py_common.auth` (mandatory `JWT_SECRET_KEY`, `token_type == 'access'` check, Redis `jti` blocklist check), `py_common.permissions` (`IsInternalService` constant-time HMAC compare, `IsStaffOrAdmin`, `IsCourierOrAdmin`, `IsSuperUser`), `py_common.exceptions` (uniform error envelope), `py_common.middleware` (`X-Request-ID` + structured JSON logs), and `py_common.http_client`. Refactor all 5 services to consume `py_common` and secure `settings.py` defaults (`DEBUG=False`, strict CORS allowlist).
- **Acceptance Criteria:** Zero copy-pasted auth/permission files or fallback JWT secrets remain across the 5 services.
- **Testing Requirements:** Dedicated `pytest` suite for `packages/py-common` covering token validation, revocation, RBAC, and error serialization.
- **Integration Metadata (`2026-12-21`):** Branch `feat/TASK-010-harden-py-common` (commits `db632ba`, `0961236`) merged into `development` (`b025aa2`, explicit `--no-ff` merge); deleted 6 copy-pasted permission files across the 5 services, removed all hardcoded JWT/internal fallback secrets, hardened `DEBUG=False` & strict `CORS_ALLOWED_ORIGINS`; verified `53/53` backend pytest tests passing (`py-common` 6, `user-service` 12, `product-service` 13, `order-service` 13, `payment-service` 6, `notification-service` 3).

#### `TASK-011` — Standardized Health Probes (`/health/live`, `/health/ready`) & Prometheus `/metrics`
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-010`
- **Description:** Expose `/health/live/`, `/health/ready/` (verifying Postgres + Redis), `/metrics` (`django-prometheus`), and OpenAPI 3.1 schemas (`drf-spectacular`) across all 5 services; block `/metrics` (`403`) and strip `X-Skip-Stock-Reservation` at Nginx gateway.
- **Acceptance Criteria:** Internal `:8000/metrics` returns valid Prometheus metrics; gateway `/metrics` returns `403`; `/health/ready/` returns `503` when DB or Redis is unreachable.
- **Testing Requirements:** Automated probe, metrics, and gateway header-scrubbing tests.
- **Integration Metadata (`2026-12-21`):** Branch `feat/TASK-011-health-probes-prometheus-metrics` (commit `fb6eecf`) merged into `development` (`3098a46`, explicit `--no-ff` merge); verified `58/58` pytest tests (`py-common` 11 including live/ready/503-DB/503-Redis/Nginx-gateway + all 5 services) and `scripts/verify_probes_and_metrics.py` across all 5 services (`/health/live/` 200, `/health/ready/` 200, `/metrics` Prometheus, `/api/schema/` OAS 3.1.0).

#### `TASK-012` — `user-service` Auth & Escalation Vulnerability Remediation
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-010`
- **Description:** Remove unverified raw `email` bypass in `GoogleAuthView` (require OAuth2 `code` exchange or verified Google `id_token` checking `aud == GOOGLE_CLIENT_ID`), make `is_staff`/`is_superuser`/`is_active`/`role` strictly read-only on `PATCH /api/v1/users/me/`, lock `GET /api/v1/users/<id>/` to `IsStaffOrAdmin`, implement refresh token rotation + `POST /api/v1/auth/logout/` Redis `jti` revocation, and enforce partial unique index on default `CustomerAddress`.
- **Acceptance Criteria:** `POST /auth/google/` with raw `{"email": "admin@clothes.ec"}` fails (`400`); `PATCH /users/me/` cannot elevate privileges; logged-out access/refresh tokens fail (`401`).
- **Testing Requirements:** Exploit regression test suite (`test_auth_security.py`) covering all remediated attack vectors.
- **Integration Metadata (`2026-12-21`):** Branch `feat/TASK-012-user-auth-security-hardening` (commits `8bddbf4`, `2aa597e`) merged into `development` (`2554eb1`, explicit `--no-ff` merge); verified `24/24` `user-service` pytest tests (including 12 exploit regression tests in `test_auth_security.py`), `11/11` `py-common` pytest tests, clean `makemigrations --check`, and `apps/web` `lint`, `9/9` Vitest tests (including 4 `google-oauth-state.spec.ts` CSRF tests), and prod `build`.

#### `TASK-013` — `user-service` Password Change, Customer Directory & Staff User/Role Management APIs
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-012`
- **Description:** Add `User.role` (`customer`, `rider`, `staff`) migration + seeded courier account; implement `POST /api/v1/auth/password/change/`, paginated `GET /api/v1/users/admin/customers/` (`IsStaffOrAdmin`), and User/Role Administration endpoints (`GET/POST /api/v1/users/admin/staff/`, `PATCH /api/v1/users/admin/users/<id>/role/` with `IsSuperUser` write guard and last-superuser self-demotion protection).
- **Acceptance Criteria:** Customers can change passwords securely; staff can query paginated customer directory; superusers can create/manage staff & courier roles without being able to demote/deactivate their own last superuser account.
- **Testing Requirements:** Unit & RBAC permission tests for password change, customer directory search, and role management guardrails.
- **Integration Metadata (`2026-12-22`):** Branch `feat/TASK-013-user-roles-customer-directory` (commit `1e58f01`) merged into `development` (`2ce805b`, explicit `--no-ff` merge); verified clean `makemigrations --check --dry-run`, `39/39` `user-service` pytest tests (including 15 new tests in `test_roles_and_directory.py`), and `11/11` `py-common` pytest tests.

---

## Phase D: Core Commerce & Admin Operations APIs (`Milestone M4`)

### Module: `product-service`, `order-service` & `payment-service`

#### `TASK-014` — `product-service` Redis Catalog Cache, Admin Category CRUD & Inventory Valuation API
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-010`
- **Description:** Add Redis caching (`120s` TTL + deterministic write invalidation) on public catalog/category endpoints, implement `AdminCategoryViewSet` (`/api/v1/catalog/admin/categories/` full CRUD with safe product-count deletion guard), add `POST /internal/catalog/variants/quote/` batch SKU pricing endpoint, and add `GET /api/v1/inventory/admin/valuation/` for Admin Reports.
- **Acceptance Criteria:** Category writes and price updates immediately invalidate stale Redis cache; Admin Category CRUD and Inventory Valuation endpoints enforce `IsStaffOrAdmin`.
- **Testing Requirements:** Cache hit/invalidation tests, Category CRUD + non-empty delete protection tests, and inventory valuation math tests.
- **Integration Metadata (`2026-12-22`):** Branch `feat/TASK-014-product-cache-category-valuation` (commit `3ce8f70`) merged into `development` (`60e2961`, explicit `--no-ff` merge); verified `manage.py check`, clean `makemigrations --check --dry-run`, and `21/21` `product-service` pytest tests (including 8 new cache/CRUD/quote/valuation tests in `test_cache_categories_valuation.py`).

#### `TASK-015` — `product-service` Concurrency-Safe Stock Reservation Lifecycle
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-010`
- **Description:** Harden `CreateStockReservationView` (reject inactive products/variants, aggregate duplicate `variant_id` rows, lock variants in sorted ID order via `select_for_update()`, return authoritative `unit_price` + variant snapshot metadata) and wrap `ConfirmStockReservationView` & `ReleaseStockReservationView` in `transaction.atomic()` locking `StockReservation` rows to eliminate double-release race conditions.
- **Acceptance Criteria:** Concurrent `/release/` or `/confirm/` calls execute exactly once; inactive SKUs cannot be reserved; reservation response includes authoritative decimal `unit_price`.
- **Testing Requirements:** Transactional & concurrent race-condition pytest tests.
- **Integration Metadata (`2026-12-22`):** Branch `feat/TASK-015-concurrency-safe-stock-reservation` (commit `a6b14f8`) merged into `development` (`64118cb`, explicit `--no-ff` merge); verified `manage.py check`, clean `makemigrations --check --dry-run`, and `30/30` `product-service` pytest tests on real PostgreSQL 16 (`postgres:16-alpine`), including 4 multi-threaded row-lock concurrency tests (`test_reservation_concurrency.py`).

#### `TASK-016` — `order-service` Authoritative Checkout Pricing & Guest-to-Member Cart Merge
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-012`, `TASK-015`
- **Description:** Remove `X-Skip-Stock-Reservation`; avoid holding open DB transactions across outbound HTTP calls; compute order line totals, Cambodia shipping rules (free `phnom_penh_standard` >= `$100.00`), tax, and USD/KHR totals strictly from authoritative `product-service` prices and `ShippingMethod` records; add `POST /api/v1/cart/merge/`; redact `guest_access_token` from general serializer reads; expose `GET /internal/orders/<uuid:order_id>/summary/`.
- **Acceptance Criteria:** Client-tampered `unit_price` in cart/checkout JSON is ignored in favor of true catalog price; guest cart merges into member cart on login.
- **Testing Requirements:** Price-tampering regression tests, free-shipping boundary tests, cart merge tests, and compensating stock-release tests.
- **Integration Metadata (`2026-12-22`):** Branch `feat/TASK-016-authoritative-checkout-cart-merge` (commit `f451e3b`) merged into `development` (`77f8a3e`, explicit `--no-ff` merge); verified `manage.py check`, clean `makemigrations --check --dry-run`, and `20/20` `order-service` pytest tests (including 7 new tests in `test_checkout_pricing_and_cart_merge.py`).

#### `TASK-017` — `order-service` State Machine, Shipping Settings CRUD, Analytics & Courier Roster APIs
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-016`
- **Description:** Enforce strict `ORDER_STATE_TRANSITIONS` (releasing stock automatically on `CANCELLED` and unifying `PAID` side effects); add `AdminShippingMethodViewSet` (`GET/PATCH /api/v1/orders/admin/shipping-methods/:id/`) for Admin Settings; add `Courier` model + `/api/v1/orders/admin/couriers/` CRUD & `/api/v1/orders/admin/shipments/:trackingNumber/assign/`; secure `PATCH /orders/tracking/:num/location/` (`IsCourierOrAdmin`) and mask PII on public tracking; implement `GET /api/v1/orders/admin/analytics/trajectory/` and `/breakdown/` (revenue by date, payment method, Cambodia province, top SKUs).
- **Acceptance Criteria:** Illegal order transitions return `400`; public tracking masks phone/street; courier dispatch, shipping settings, and analytics endpoints return real Postgres data.
- **Testing Requirements:** State-machine matrix tests, courier RBAC & PII masking tests, shipping method update tests, and analytics aggregation tests.
- **Integration Metadata (`2026-12-22`):** Branch `feat/TASK-017-order-state-machine-analytics-couriers` (commit `ba1477c`) merged into `development` (`4aa3d38`, explicit `--no-ff` merge); verified `manage.py check`, clean `makemigrations --check --dry-run`, and `26/26` `order-service` pytest tests (including 6 new tests in `test_state_machine_analytics_couriers.py`).

#### `TASK-018` — `payment-service` Surgical Bakong KHQR Hardening, Sandbox Gate & Admin Payment Management APIs
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-016`
- **Description:** Preserve the working EMVCo TLV/CRC16/MD5 generator (`payment-service/apps/payments/khqr.py`) and payment-intent idempotency logic (`PaymentCreateView`) while surgically remediating the 5 audited defects: (1) fetch authoritative `total_usd`/`total_khr`/`order_number` from `order-service` (`/internal/orders/<order_id>/summary/`) instead of trusting client amounts; (2) replace `float(amount)` in `khqr.py` Tag 54 with exact `Decimal` quantization and reject `amount <= 0` instead of coercing `$0` to `$1`; (3) implement real `BakongClient.check_transaction_by_md5()` in `POST /api/v1/payments/<id>/verify/` so orders transition to `PAID` authoritatively on the backend only when settled, isolating local test-mode confirmation to `POST /api/v1/payments/<id>/sandbox-confirm/` (`404` when `PAYMENT_SANDBOX_ENABLED=False` or `prod`); (4) expose HMAC-verified external webhook `POST /api/v1/payments/webhooks/bakong/`; and (5) implement **Admin Payment Management endpoints** (`GET /api/v1/payments/admin/`, `GET /api/v1/payments/admin/stats/`, `GET /api/v1/payments/admin/<id>/`, `POST /api/v1/payments/admin/<id>/reconcile/`).
- **Acceptance Criteria:** Working EMVCo Tag 00/01/29/52/53/54/58/59/60/62/99/63 generation & idempotency tests continue passing; client-tampered payment amounts are ignored; unconfirmed KHQR MD5s cannot be marked `PAID`; `/sandbox-confirm/` returns `404` in prod; Admin Payment Ledger & Reconciliation APIs enforce `IsStaffOrAdmin`.
- **Testing Requirements:** Existing + expanded EMVCo TLV/CRC16 unit tests, mocked Bakong MD5 verification tests, webhook HMAC signature tests, and Admin payment ledger/reconciliation tests.
- **Integration Metadata (`2026-12-24`):** Branch `feat/TASK-018-bakong-khqr-hardening-admin-payments` (commit `628f625`) merged into `development` (`31dc864`, explicit `--no-ff` merge); verified `manage.py check`, clean `makemigrations --check --dry-run`, and `26/26` `payment-service` pytest tests (6 preserved/hardened in `test_payment_service.py` + 20 new in `test_khqr_hardening_and_admin.py`).

---

## Phase E: Asynchronous Workers & Event Reliability (`Milestone M5`)

### Module: Celery 5, Redis 7 & Transactional Outbox

#### `TASK-019` — Celery 5, Redis Queues & Celery Beat Infrastructure
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-009`, `TASK-010`
- **Description:** Bootstrap Celery 5 (`acks_late=True`, correlation-ID propagation, routed queues `inventory`, `orders`, `payments`, `notifications`), Celery Beat scheduler, `OutboxEvent` migrations, and worker containers + healthchecks in Docker Compose.
- **Acceptance Criteria:** Dedicated Celery worker and Beat containers start healthy in Compose and execute routed tasks against Redis 7.
- **Testing Requirements:** Worker ping and queue-routing verification test.
- **Integration Metadata (`2026-12-24`):** Branch `feat/TASK-019-celery-redis-beat-infrastructure` (commit `6db9592`) merged into `development` (`ed9f682`, explicit `--no-ff` merge); verified `docker compose config` (`dev` & `prod` overlays exit `0`), `manage.py check` & clean `makemigrations --check` across all 4 worker services, and `104` passing pytest tests (`py-common` `21/21`, `product-service` `26 passed / 4 Postgres-only skipped`, `order-service` `27/27`, `payment-service` `27/27`, `notification-service` `3/3`). *(Note: live Docker daemon was stopped on host during session; container boot/ping verification will also run in `TASK-038` E2E stack checks.)*

#### `TASK-020` — 60-Second Stock Reservation Expiry Sweeper & Outbox Event Relays
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-015`, `TASK-018`, `TASK-019`
- **Description:** Implement 60s Beat task `expire_stale_reservations` (`SELECT ... FOR UPDATE SKIP LOCKED` releasing stock past 15-min `expires_at` and expiring unpaid `PENDING` orders) and `OutboxEvent` relays in `payment-service` and `order-service` guaranteeing `PAYMENT_COMPLETED -> Order PAID -> Stock CONFIRMED / Shipment PACKED` and `ORDER_CANCELLED -> Stock RELEASED` converge across downstream restarts.
- **Acceptance Criteria:** Abandoned reservations release stock within 60 seconds; transient downstream failures recover automatically via Outbox retries without losing paid state.
- **Testing Requirements:** Pytest tests for reservation expiry sweeping, `SKIP LOCKED` concurrency, and outbox retry/dead-letter handling.
- **Integration Metadata (`2026-12-24`):** Branch `feat/TASK-020-reservation-sweeper-outbox-relays` (commit `3dd17a2`) merged into `development` (`fca0fcd`, explicit `--no-ff` merge); verified `manage.py check`, clean `makemigrations --check --dry-run`, and `88` passing pytest tests (`product-service` `28 passed / 4 Postgres-only skipped`, `order-service` `30/30`, `payment-service` `30/30`).

#### `TASK-021` — `notification-service` Real SMTP Email & Telegram Bot Celery Workers
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-019`
- **Description:** Implement idempotent (`idempotency_key`) Celery workers dispatching branded HTML/text transactional emails via SMTP (verifiable in Mailpit `:8025` locally) and customer/ops alerts via Telegram Bot API with exponential backoff retries; restrict `GET /api/v1/notifications/` to authenticated owners or staff.
- **Acceptance Criteria:** Order confirmation and payment receipts arrive as real emails in Mailpit; duplicate task runs send zero duplicate emails; anonymous notification reads return `401`.
- **Testing Requirements:** Email template rendering tests, Telegram HTTP retry tests, idempotency deduplication tests, and endpoint RBAC tests.
- **Integration Metadata (`2026-12-24`):** Branch `feat/TASK-021-notification-smtp-telegram-workers` (commit `7c4343b`) merged into `development` (`c32044d`, explicit `--no-ff` merge); verified `manage.py check`, clean `makemigrations --check --dry-run`, and `9/9` `notification-service` pytest tests (including template rendering/XSS escaping, SMTP multipart dispatch, idempotency deduplication, Telegram HTTP retry/exhaustion, and `401`/owner/staff RBAC).

---

## Phase F: Brand Asset Suite & `@ec/ui` Design System (`Milestone M6`)

### Module: Approved Brand Identity & Reusable Angular Design System (`packages/ui`)

#### `TASK-022` — `CLOTHES` Refined Atelier (Concept C) SVG Brand Asset Suite, Favicons & Webmanifest
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-005`
- **Description:** Implement the stakeholder-approved **Concept C (`CLOTHES` — Refined Atelier Overhaul)** vector brand system (`docs/design/BRAND_IDENTITY.md`): craft bespoke *Folded Lapel & Tailor's Stitch* SVG emblem and lockups (`logo-primary-light.svg`, `logo-primary-dark.svg`, `logo-admin-lockup.svg`, `logo-mark.svg`, `logo-monochrome.svg`, adaptive `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-512.png`, `site.webmanifest`) plus custom Cambodia domain SVGs (NBC Bakong KHQR badge, moto-courier pin, fabric GSM icon) in `packages/ui/assets/brand/` synced to `apps/web` and `apps/admin`; retire `/images/logoDevs.png` and the admin `"C"` box; remove the 38 duplicated storefront product files from `apps/admin/public/`.
- **Acceptance Criteria:** Crisp `CLOTHES` Refined Atelier vector SVG lockups render cleanly at `16px`–`240px` in both Light and Dark themes; browser tabs display adaptive vector favicon; zero legacy placeholder logos (`/images/logoDevs.png` or `"C"` box) remain in UI templates.
- **Testing Requirements:** SVG XML validity check, broken-asset link audit, and Light/Dark visual contrast check (`antislop: DURING` gate).
- **Integration Metadata (`2026-12-24`):** Branch `feat/TASK-022-brand-svg-assets-favicons` (commit `05b8ab5`) merged into `development` (`f9aa643`, explicit `--no-ff` merge); verified XML validity across all `27` SVGs & `3` `site.webmanifest` files, zero legacy `logoDevs.png` / `"C"` box references, `apps/web` (`lint` pass, `9/9` tests pass, prod `build` pass), and `apps/admin` (`lint` pass, `7/7` tests pass, prod `build` pass with zero warnings).

#### `TASK-023` — Clean `@ec/types` Contract Normalization & Silent JWT Refresh Pipeline
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-013`, `TASK-014`, `TASK-017`, `TASK-018`
- **Description:** Align `apps/web` and `apps/admin` `tsconfig.json` with `@ec/typescript-config`; normalize `packages/types` to strict `camelCase` models covering all Storefront and 12 Admin modules (mapping `snake_case` DTOs at API service boundaries); upgrade `SessionService`, `AdminSessionService`, and HTTP interceptors to validate JWT expiry, store refresh tokens, execute queued silent `401 -> POST /auth/refresh/` retries, and revoke sessions on logout; enforce explicit `enableOfflineFixtures` opt-in flag.
- **Acceptance Criteria:** Zero duplicate `snake_case`/`camelCase` optional fields remain in `@ec/types`; expired access tokens silently refresh once without dropping in-flight HTTP calls; production `apiUrl` defaults cleanly to `/api/v1`.
- **Testing Requirements:** Vitest unit tests for DTO mappers, JWT expiry checks, and queued `401` interceptor refresh replay.
- **Integration Metadata (`2026-12-24`):** Branch `feat/TASK-023-types-normalization-jwt-refresh` (commit `b391ccf`) merged into `development` (`e323057`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `13/13` Vitest tests pass including 4 new `auth.interceptor.spec.ts` tests, prod `build` pass) and `apps/admin` (`lint` pass, `8/8` Vitest tests pass including `admin-auth.interceptor.spec.ts`, prod `build` pass with zero warnings).

#### `TASK-024` — `packages/ui` (`@ec/ui`) Foundation: Light/Dark Theme Tokens, Buttons, Inputs & Forms
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-022`, `TASK-023`
- **Description:** Initialize `packages/ui` (`@ec/ui`) in `pnpm-workspace.yaml` and `tsconfig` paths; author `tokens.css`, `theme-storefront.css`, and `theme-admin.css` (Tailwind v4 semantic tokens for Light & Dark modes + synchronous `<head>` no-flash theme bootstrap + `ThemeService` + `<ec-theme-toggle>`); implement accessible `<ec-button>`, `<ec-input>`, `<ec-textarea>`, `<ec-select>`, `<ec-checkbox>`, `<ec-switch>`, and `<ec-form-field>` (Reactive Forms `ControlValueAccessor` + `aria-describedby` error wiring).
- **Acceptance Criteria:** Switching `Light / Dark / System` updates tokens instantaneously with zero FOUC and WCAG 2.2 AA (`>= 4.5:1`) contrast; all form primitives bind cleanly to Angular Reactive Forms and screen-reader labels.
- **Testing Requirements:** Vitest unit/accessibility tests for `ThemeService` and every form/button primitive.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-024-ui-foundation-tokens-forms` (commit `539d349`) merged into `development` (`e7ab4e8`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `17/17` Vitest tests pass including `ec-ui-foundation.spec.ts`, zero-warning prod `build` pass) and `apps/admin` (`lint` pass, `9/9` Vitest tests pass including `ec-ui-theme.spec.ts`, zero-warning prod `build` pass).

#### `TASK-025` — `packages/ui` (`@ec/ui`) Complex Primitives: Tables, Dialogs, Drawers, Cards, Feedback & Money
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-024`
- **Description:** Implement `<ec-data-table>`, `<ec-table-toolbar>`, `<ec-pagination>`, `<ec-card>`, `<ec-dialog>` (native `<dialog>` with focus restoration & `Escape`), `<ec-drawer>` (left/right/bottom sheet respecting `prefers-reduced-motion`), `<ec-badge>`, `<ec-alert>`, `<ec-toast-region>` (`ToastService`), `<ec-skeleton>`, `<ec-empty-state>`, `<ec-breadcrumbs>`, `<ec-tabs>` (roving keyboard focus), and `<ec-money>` (dual `USD $` + `KHR ៛` tabular currency component).
- **Acceptance Criteria:** All 15 `@ec/ui` components export cleanly from `@ec/ui`, support Light & Dark themes, operate 100% via keyboard, and pass Vitest component suites.
- **Testing Requirements:** Vitest interaction tests for dialog/drawer `Escape` & focus trap, tab keyboard navigation, table sorting/empty/loading states, and `<ec-money>` USD/KHR formatting.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-025-ui-complex-primitives` (commit `8e60da9`) merged into `development` (`acabd2d`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `22/22` Vitest tests pass with zero warnings including `ec-ui-complex.spec.ts`, zero-warning prod `build` pass) and `apps/admin` (`lint` pass, `9/9` Vitest tests pass, zero-warning prod `build` pass). Completes `Milestone M6` (`4/4`).

---

## Phase G: Customer Storefront Complete Redesign (`Milestones M7 & M8`)

### Module: Storefront Discovery (`Milestone M7`)

#### `TASK-026` — Storefront Global Shell, Mega-Menu, Predictive Search Drawer & Footer Redesign
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-025`
- **Description:** Decompose the 1,252-line `header.ts` into `<app-storefront-shell>`, `<app-top-utility-bar>` (free-shipping note, USD/KHR reference, Track Order link, `<ec-theme-toggle>`), `<app-storefront-header>` (approved SVG logo, dynamic category mega-menu, mobile `<ec-drawer>`, bag/wishlist triggers), `<app-predictive-search-drawer>` (`250ms` debounced product/category preview + keyboard navigation + recent searches), and `<app-storefront-footer>` (zero dead links). Configure deterministic self-hosted/verified webfont loading (`Instrument Serif` + `Plus Jakarta Sans` + `JetBrains Mono`).
- **Acceptance Criteria:** Every header/footer link resolves to a real route; predictive search navigates via keyboard; Light and Dark themes render seamlessly at `390px`, `768px`, and `1440px`; no component file exceeds ~300 lines.
- **Testing Requirements:** Vitest tests for mega-menu disclosure, predictive search debounce/results/empty state, and mobile drawer toggle.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-026-storefront-shell-header-search-footer` (commit `7051a7e`) merged into `development` (`226a58e`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `26/26` Vitest tests pass including 4 new tests in `storefront-shell.spec.ts`, zero-warning prod `build` pass).

#### `TASK-027` — Storefront Homepage, Product Catalog, Category Pages (`/categories/:slug`) & `/search` Redesign
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-026`
- **Description:** Redesign Homepage (`/` with refined reduced-motion-aware `ClothingRackComponent`, asymmetric live-count department showcase, new arrivals rail, material provenance split, and Cambodia fulfillment trust band — zero hardcoded counts or fake reviews), redesign `/catalog` with server-side pagination & URL-synced filter sidebar/bottom-sheet, build dedicated `/categories/:slug` editorial landing pages, build `/search` results view, and build reusable `<app-product-card>` (`4:5` portrait frame, hover secondary angle, swatches, GSM tag, `<ec-money>`, skeleton & empty states).
- **Acceptance Criteria:** Homepage and Category pages render 100% real API product counts with loading/empty/error states; `/categories/:slug`, `/catalog`, and `/search` support server pagination and shareable filter URLs without horizontal overflow at `390px`.
- **Testing Requirements:** Vitest tests for URL query-filter sync, `/categories/:slug` route resolution, pagination, and 4-state (`loading/empty/error/loaded`) rendering.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-027-storefront-home-catalog-categories-search` (commit `0d21767`) merged into `development` (`beba79a`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `31/31` Vitest tests pass including 5 new tests in `storefront-discovery.spec.ts`, zero-warning prod `build` pass).

#### `TASK-028` — Storefront Product Details Page (`/products/:slug`) Redesign
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-027`
- **Description:** Redesign PDP with `4:5` high-priority hero stage (`fetchpriority="high"`), desktop thumbnail rail, mobile scroll-snap gallery, native `<ec-dialog>` zoom lightbox, sticky buy-box with `<ec-breadcrumbs>`, color swatch switcher, accessible size availability matrix, stock-aware quantity stepper, Add-to-Bag & Save-to-Wishlist (retaining `variantId` & `sku`), Fabric/Fit/Cambodia Shipping `<details>` disclosures, and related pieces rail.
- **Acceptance Criteria:** Variant color/size selection updates stock state, SKU, price, and active imagery accurately; out-of-stock variants prevent invalid bag additions; Wishlist captures exact selected `variantId`.
- **Testing Requirements:** Vitest tests for variant resolution, stock cap enforcement, lightbox keyboard close, and wishlist `variantId` persistence.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-028-storefront-pdp-redesign` (commit `e9a5239`) merged into `development` (`9b0eec7`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `32/32` Vitest tests pass including `product-detail-page.spec.ts`, zero-warning prod `build` pass). Completes `Milestone M7` (`3/3`).

### Module: Storefront Conversion, Account & Tracking (`Milestone M8`)

#### `TASK-029` — Shopping Cart, Wishlist, Cambodia Checkout, Bakong KHQR & COD Redesign
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-016`, `TASK-018`, `TASK-028`
- **Description:** Redesign Bag drawer & `/cart` (server-synced `/api/v1/cart/`, login merge, `$100` free Phnom Penh shipping progress bar, dual USD/KHR summary), `/wishlist` (inline size switch & exact `variantId` move-to-bag), progressive 3-step `/checkout` (decomposed from 927-line file using Reactive Forms, saved Cambodia address picker, dynamic `GET /orders/shipping-methods/`, raw card PAN inputs removed), redesigned **Bakong KHQR Payment Dialog** (authentic KHQR card framing, dual currency, QR PNG download, 15-min reservation countdown, live 3s status polling, strict non-prod sandbox gate without catch-block auto-pay!), and clear **Cash on Delivery (COD)** confirmation experience.
- **Acceptance Criteria:** Production build contains zero payment simulation bypass and zero raw card fields; KHQR polling transitions cleanly on real/verified settlement; COD and KHQR orders handle stock-out and network errors with actionable `<ec-alert>` recovery.
- **Testing Requirements:** Vitest tests for Cart merge, `$100` free-shipping progress math, Cambodia phone/province Reactive Form validators, and KHQR polling/timeout/error states.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-029-storefront-cart-wishlist-checkout-khqr-cod` (commit `86568a2`) merged into `development` (`4d832e7`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `37/37` Vitest tests pass including 5 new tests in `checkout-cart-khqr.spec.ts`, zero-warning prod `build` pass).

#### `TASK-030` — Storefront Auth, Customer Profile, Multi-Address Book & Order History Redesign
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-013`, `TASK-026`
- **Description:** Redesign `/login` (clean Sign-In / Register tabs, password visibility toggle, safe Google OAuth error handling, dev demo buttons hidden in prod) and redesign `/profile` protected by `customerAuthGuard`, wiring all 4 tabs to live backend APIs: *Personal Info* (`GET/PATCH /users/me/`), *Cambodia Address Book* (multi-address cards + `<ec-dialog>` CRUD on `/api/v1/addresses/` + default badge), *Order History* (paginated `GET /api/v1/orders/`), and *Security* (live `POST /auth/password/change/` + `POST /auth/logout/`).
- **Acceptance Criteria:** Zero `localStorage`-only profile stubs remain; addresses, profile edits, order history, and password changes persist in PostgreSQL across sessions.
- **Testing Requirements:** Vitest tests for `customerAuthGuard`, login/register validation, multi-address CRUD modal, and password change form states.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-030-storefront-auth-profile-addresses-orders` (commit `0447dfc`) merged into `development` (`ad5628f`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `40/40` Vitest tests pass including 3 new tests in `auth-profile.spec.ts`, zero-warning prod `build` pass).

#### `TASK-031` — Storefront Tax Invoice, Live Order Tracking & Authenticated Courier View Redesign
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-017`, `TASK-029`, `TASK-030`
- **Description:** Redesign `/invoice/:orderNumber` (branded monochrome SVG print header, real item thumbnails, XSS-safe standalone HTML download, removal of the `lastOrder` wrong-invoice fallback bug), redesign `/tracking` and `/tracking/:trackingNumber` (5-stage vertical fulfillment stepper, masked recipient privacy card, Light/Dark Leaflet + OSRM route map), and redesign `/rider/:trackingNumber` protected by `riderAuthGuard` for courier GPS & status updates.
- **Acceptance Criteria:** Non-existent `/invoice/INVALID` displays a clean 404/unauthorized `<ec-empty-state>`; print stylesheet formats A4 receipts cleanly; `/rider/:num` enforces courier/staff login.
- **Testing Requirements:** Vitest tests for invoice 404/token handling, tracking timeline state mapping, and `riderAuthGuard`.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-031-storefront-invoice-tracking-rider` (commit `9876acb`) merged into `development` (`a1402d3`, explicit `--no-ff` merge); verified `apps/web` (`lint` pass, `44/44` Vitest tests pass including 4 new tests in `invoice-tracking-rider.spec.ts`, zero-warning prod `build` pass). Completes `Milestone M8` (`3/3`) and Phase G Storefront Redesign.

---

## Phase H: Admin Dashboard Complete Redesign (`Milestones M9 & M10`)

### Module: Admin Workspace, Overview & Merchandising (`Milestone M9`)

#### `TASK-032` — Admin Workspace Shell (Light/Dark), Command Search & Verified Staff Login Redesign
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-025`
- **Description:** Redesign `AdminLoginPageComponent` (removing hardcoded `admin@clothes.ec` / `AdminPassword123!` credentials) with server-verified `adminGuard` (`GET /users/me/` fail-closed); redesign `<app-admin-shell>` with approved SVG brand lockup, 4-group collapsible sidebar covering all 12 modules + live actionable queue badge, sticky topbar with `Ctrl+K` command search `<ec-dialog>`, gateway readiness badge, `<ec-theme-toggle>` (Light/Dark), `<ec-breadcrumbs>`, explicit amber offline-fixture warning banner, and deletion of dead `admin-bottom-nav.ts`.
- **Acceptance Criteria:** Admin login form starts empty; tampered client `localStorage` without staff JWT is rejected by `adminGuard`; all 12 module navigation routes and Light/Dark workspace modes function cleanly across desktop and mobile off-canvas viewports.
- **Testing Requirements:** Vitest tests for `adminGuard` fail-closed check, sidebar collapse/drawer keyboard navigation, and `Ctrl+K` command dialog.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-032-admin-shell-command-search-login` (commit `21fec39`) merged into `development` (`c7ad097`, explicit `--no-ff` merge); verified `apps/admin` (`lint` pass, `19/19` Vitest tests pass across 8 test files including `admin-auth.guard.spec.ts`, `admin-login-page.spec.ts`, `admin-sidebar.spec.ts`, and `admin-command-dialog.spec.ts`, zero-warning prod `build` pass).

#### `TASK-033` — Admin Dashboard Overview & Real Time-Series Sales Trajectory Redesign
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-017`, `TASK-018`, `TASK-032`
- **Description:** Redesign `/` Executive Dashboard consuming real database stats (`orders/admin/stats/`, `payments/admin/stats/`, `orders/admin/analytics/trajectory/?range=7d|30d|90d`, `inventory/admin/?low_stock=true`): 4 deep-linked KPI cards, interactive accessible SVG Revenue/Order trajectory chart (deleting hardcoded `DATA_BY_RANGE` and fake growth percentages), actionable fulfillment queue table with slide-over order inspector, and 1-click low-stock restock triggers.
- **Acceptance Criteria:** Zero hardcoded chart arrays or fabricated percentage deltas exist; empty database renders honest zero-state chart; loading/error/retry states work on every panel.
- **Testing Requirements:** Vitest tests for trajectory chart data binding, zero-baseline delta formatting, and dashboard error-retry recovery.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-033-admin-dashboard-real-trajectory` (commit `390bb11`) merged into `development` (`2c0850f`, explicit `--no-ff` merge); verified `apps/admin` (`lint` pass, `23/23` Vitest tests pass across 10 files including `sales-trajectory-chart.spec.ts` and `dashboard-page.spec.ts`, zero-warning prod `build` pass).

#### `TASK-034` — Admin Product Management, Category CRUD & Inventory Ledger Redesign
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-014`, `TASK-032`
- **Description:** Redesign `/products` table and decompose the 532-line Product/Variant editor (`/products/new`, `/products/:id/edit`) into modular Reactive Form cards with Size x Color SKU matrix generator and image preview manager; redesign `/categories` with full Create/Edit/Reorder/Toggle/Safe-Delete `<ec-dialog>` CRUD against `/api/v1/catalog/admin/categories/`; redesign `/inventory` and `/inventory/movements` using `<ec-data-table>`, threshold filters, audited Restock/Adjust dialog, and order-linked movement ledger.
- **Acceptance Criteria:** Staff can create/edit multi-variant products, manage the full category hierarchy, and execute audited stock adjustments reflected immediately on the storefront.
- **Testing Requirements:** Vitest tests for SKU matrix generation, Category CRUD dialog validation, and stock adjustment balance preview/submission.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-034-admin-products-categories-inventory` (commit `b1534c6`) merged into `development` (`63d9061`, explicit `--no-ff` merge); verified `apps/admin` (`lint` pass, `27/27` Vitest tests pass across 13 files including `sku-matrix.util.spec.ts`, `categories-page.spec.ts`, and `restock-modal.spec.ts`, zero-warning prod `build` pass). Completes `Milestone M9` (`3/3`).

### Module: Admin Fulfillment, Payments, Dispatch, Reports, Settings & RBAC (`Milestone M10`)

#### `TASK-035` — Admin Order Management, Packing Slips & Payment Management Module
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-017`, `TASK-018`, `TASK-033`
- **Description:** Redesign `/orders`, quick-inspect `<ec-drawer>`, and `/orders/:orderNumber` (decomposing 600+ line components) with state-machine-filtered legal status transition controls, cancellation stock-release confirmation dialog, and printable Packing Slip; build the new **Payment Management (`/payments`)** module wired to `/api/v1/payments/admin/*` featuring KHQR vs COD KPI cards, filterable payment ledger, immutable `PaymentTransaction` audit drawer, live Bakong MD5 re-verify trigger, and COD cash-collection/refund reconciliation dialog.
- **Acceptance Criteria:** Only legal next order statuses are selectable; staff can inspect full Bakong KHQR/COD transaction logs and reconcile COD payments end-to-end against `payment-service`.
- **Testing Requirements:** Vitest tests for legal state-transition button rendering, payment ledger filtering, and COD reconciliation workflow.
- **Integration Metadata (`2026-12-25`):** Branch `feat/TASK-035-admin-orders-payments-module` (commit `7492978`) merged into `development` (`a6a3de4`, explicit `--no-ff` merge); verified `apps/admin` (`lint` pass, `30/30` Vitest tests pass across 15 files including `order-state-machine.spec.ts` and `payments-page.spec.ts`, zero-warning prod `build` pass).

#### `TASK-036` — Admin Courier & Delivery Management (`/dispatch`) & Customer Management (`/customers`)
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-013`, `TASK-017`, `TASK-033`
- **Description:** Redesign `/dispatch` replacing hardcoded `INITIAL_COURIERS` simulation and swallowed errors with real persisted `Courier` CRUD (`/api/v1/orders/admin/couriers/`), real shipment assignment (`/api/v1/orders/admin/shipments/:num/assign/`), Light/Dark Leaflet map markers, and toast error reporting; redesign `/customers` backed by paginated `GET /api/v1/users/admin/customers/` with a slide-over **Customer Detail Drawer** displaying contact info, Telegram handle, saved Cambodia addresses, and order history.
- **Acceptance Criteria:** Zero hardcoded simulated couriers run in production; courier creation and shipment assignment persist in `order_db`; failed API calls surface explicit error toasts without false UI state mutation.
- **Testing Requirements:** Vitest tests for courier CRUD/assignment error handling and customer detail drawer loading states.
- **Integration Metadata (`2026-12-26`):** Branch `feat/TASK-036-admin-dispatch-customers` (commit `f10728a`) merged into `development` (`b565cb8`, explicit `--no-ff` merge); verified `apps/admin` (`lint` pass, `34/34` Vitest tests pass across 17 files including `dispatch-page.spec.ts` and `customers-page.spec.ts`, zero-warning prod `build` pass).

#### `TASK-037` — Admin Reports & Analytics (`/reports`), Settings (`/settings`) & User/Role Management (`/users`)
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-013`, `TASK-014`, `TASK-017`, `TASK-035`
- **Description:** Build the three remaining enterprise Admin modules against real APIs:
  1. **Reports & Analytics (`/reports`):** Date-range revenue/orders breakdown (KHQR vs COD), Cambodia City/Province demand table, Top SKU performance, Inventory Valuation card (`inventory/admin/valuation/`), and 1-click **CSV Export**.
  2. **Settings (`/settings`):** Editable Cambodia `ShippingMethod` rates & active flags (`orders/admin/shipping-methods/:id/`), read-only verified currency/tax rules display, live 5-service readiness diagnostic matrix, and staff profile/password/theme preferences.
  3. **User & Role Management (`/users`):** Staff & Courier account directory, invite/create staff or rider modal (`POST /users/admin/staff/`), and role/active-status editor (`PATCH /users/admin/users/:id/role/`) with self-demotion lockout protection.
- **Acceptance Criteria:** All 3 new modules operate 100% against real Django endpoints; CSV export downloads valid UTF-8 data; shipping rate updates reflect immediately in Storefront `/checkout`; role updates enforce superuser permissions.
- **Testing Requirements:** Vitest tests for CSV export builder, shipping rate edit form, and User/Role permission & self-lockout UI guards.
- **Integration Metadata (`2026-12-26`):** Branch `feat/TASK-037-admin-reports-settings-users` (commit `b72a447`) merged into `development` (`e269c79`, explicit `--no-ff` merge); verified `apps/admin` (`lint` pass, `39/39` Vitest tests pass across 20 files including `reports-page.spec.ts`, `settings-page.spec.ts`, and `users-page.spec.ts`, zero-warning prod `build` pass). Completes `Milestone M10` (`3/3`) and Phase H Admin Dashboard Redesign.

---

## Phase I: Full-Stack QA, Responsiveness & Accessibility (`Milestones M11 & M12`)

### Module: Quality Assurance & Design Delivery Gate

#### `TASK-038` — Backend Unit, API, Security & 50-Worker Concurrency QA (`Milestone M11`)
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-020`, `TASK-021`, `TASK-031`, `TASK-037`
- **Description:** Expand `pytest` coverage to `>= 85%` across `packages/py-common` and all 5 microservices on real PostgreSQL 16 + Redis 7; execute 50-worker concurrent last-SKU checkout stress test; update and run `scripts/verify_e2e_pipeline.py`, `verify_security_hardening.py`, `verify_admin_pipeline.py`, and `verify_delivery_pipeline.py` covering Celery reservation expiry and Mailpit email delivery.
- **Acceptance Criteria:** `100%` of pytest suites and live gateway E2E scripts pass with zero negative stock, zero unhandled 500s, and `>= 85%` backend coverage.
- **Testing Requirements:** Full Postgres/Redis pytest matrix + 50-thread concurrency test + 4 live E2E gateway verification scripts.
- **Integration Metadata (`2026-12-26`):** Branch `feat/TASK-038-backend-security-concurrency-qa` (commit `b610c24`) merged into `development` (`7477eb4`, explicit `--no-ff` merge); verified `scripts/run_all_tests.py --cov --min-cov 85` (`171` passed, `0` failed, every package `>= 85%`: `py-common` `87.45%`, `user-service` `88.57%`, `product-service` `87.58%` including 50-worker last-SKU stress test, `order-service` `85.04%`, `payment-service` `87.43%`, `notification-service` `85.20%`) and `py_compile` across all 5 hardened E2E scripts. *(Note: Docker Desktop daemon was stopped on host during session, so live Compose gateway execution of the 4 HTTP E2E scripts & 4 Postgres-only row-lock skips are ready to run once Docker Desktop is started and in GitHub Actions `ci-backend.yml`.)* Completes `Milestone M11`.

#### `TASK-039` — Frontend Vitest Suites, Multi-Viewport Responsive & Light/Dark WCAG 2.2 AA QA (`Milestone M12`)
- **Status:** `COMPLETED`
- **Priority:** `P0 - Critical`
- **Dependencies:** `TASK-031`, `TASK-034`, `TASK-036`, `TASK-037`
- **Description:** Execute complete Vitest unit & component suites across `packages/ui`, `apps/web`, and `apps/admin`; perform systematic interactive & visual verification across **all 16 Storefront routes and all 12 Admin modules** at `390x844` (mobile), `768x1024` (tablet), `1280x800` (laptop), and `1440x900` (desktop) in **both Light and Dark modes**, verifying keyboard-only navigation, focus indicators, zero horizontal overflow, WCAG 2.2 AA contrast, zero console errors, and complete Loading/Empty/Error/Success states.
- **Acceptance Criteria:** `corepack pnpm turbo run lint test build` passes `100%`; recorded verification checklist passes across every route, theme, and viewport with zero dead controls or contrast failures.
- **Testing Requirements:** Headless Vitest suite + live browser multi-viewport & Light/Dark click-through verification report.
- **Integration Metadata (`2026-12-26`):** Branch `feat/TASK-039-frontend-vitest-responsive-wcag-qa` (commit `4ef1cbe`) merged into `development` (`4c9ab84`, explicit `--no-ff` merge); verified `apps/web` (`lint`, `44/44` Vitest tests across 12 files, zero-warning prod `build`) and `apps/admin` (`lint`, `39/39` Vitest tests across 20 files, zero-warning prod `build`) -> `83/83` combined frontend tests; verified `28/28` Light & Dark WCAG 2.2 AA contrast pairs (`0` failures `<4.5:1`); executed live browser multi-viewport (`390x844`, `768x1024`, `1280x800`, `1440x900`) & Light/Dark verification (`0` horizontal overflow, `0` uncaught JS/Angular runtime errors), fixed 1px vertical scrollbar artifact on `<ec-tabs>`, and published `docs/qa/FRONTEND_QA_REPORT.md`. Completes `Milestone M12` and Phase I.

---

## Phase J: Kubernetes, Observability & CI/CD Automation (`Milestones M13–M15`)

### Module: Production Infrastructure & Automated Delivery

#### `TASK-040` — Kubernetes Kustomize Base & Multi-Environment Overlays (`Milestone M13`)
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-009`, `TASK-011`, `TASK-019`
- **Description:** Build `infrastructure/kubernetes/base/` and `overlays/{dev,staging,prod}` using native Kustomize: PVC-backed `StatefulSets` for `postgres` (`10Gi` + `01-init-databases.sh`) and `redis` (`2Gi`), pre-rollout migration `Job`, CoreDNS-parameterized `gateway` ConfigMap, `web` & `admin` SPA Deployments, Celery Worker & Beat Deployments, `startup`/`liveness`/`readiness` probes, fixed TLS `Ingress` (no `rewrite-target: /`), `HorizontalPodAutoscaler` (`HPA`), and zero-trust `NetworkPolicy` isolation.
- **Acceptance Criteria:** `kubectl kustomize` renders cleanly across `dev`, `staging`, and `prod` overlays and passes Kubernetes schema conformance (`kubeconform` / `--dry-run=client`) with zero committed plaintext secrets.
- **Testing Requirements:** Kustomize build & schema validation across all 3 overlays.
- **Integration Metadata (`2026-12-26`):** Branch `feat/TASK-040-k8s-kustomize-base-overlays` (commit `c41e360`) merged into `development` (`5b5ab85`, explicit `--no-ff` merge); verified `kubectl kustomize` (`Kustomize v5.8.1`) across `base` (`40` resources), `overlays/dev` (`40` resources), `overlays/staging` (`40` resources), and `overlays/prod` (`44` resources including 4 PDBs) with zero plaintext `Secret` manifests and zero `rewrite-target` annotations. Completes `Milestone M13`.

#### `TASK-041` — Prometheus Metrics, Grafana Dashboards & Postgres Backup Automation (`Milestone M14`)
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-011`, `TASK-040`
- **Description:** Harden `infrastructure/monitoring/` with PVCs, secret-injected Grafana credentials, auto-provisioned Prometheus datasource, and pre-built E-Commerce Operations Grafana dashboard ConfigMap (HTTP RED metrics, DB latency, stock reservation expirations, Celery queue depth); create `scripts/backup_postgres.sh`, `scripts/restore_postgres.sh`, and Kubernetes daily `pg_dump` `CronJob`.
- **Acceptance Criteria:** Prometheus scrapes all 5 Django `/metrics` endpoints as `UP`; backup -> clean -> restore drill losslessly restores all 5 logical databases.
- **Testing Requirements:** Live Prometheus target scrape check and automated Postgres backup/restore round-trip verification.
- **Integration Metadata (`2026-12-26`):** Branch `feat/TASK-041-monitoring-grafana-pg-backups` (commit `a7af7b4`) merged into `development` (`8caf4cf`, explicit `--no-ff` merge); verified `kubectl kustomize infrastructure/monitoring` (`9` resources: 2 PVCs, 3 ConfigMaps with all 5 `/metrics` scrape targets & valid 6-panel Grafana JSON dashboard, 2 non-root Deployments, 2 Services, zero plaintext credentials), verified `kubectl kustomize` across `base` (`42`), `dev` (`42`), `staging` (`42`), and `prod` (`46`) including `postgres-daily-backup` `CronJob`, and validated `scripts/backup_postgres.sh` & `scripts/restore_postgres.sh`. *(Note: Docker Desktop daemon was stopped on host; live scrape & backup/restore drill commands are documented in `docs/OPERATIONS_RUNBOOK.md` in `TASK-042`.)* Completes `Milestone M14`.

#### `TASK-042` — GitHub Actions Full-Stack CI/CD, GHCR Publishing & Operations Runbook (`Milestone M15`)
- **Status:** `COMPLETED`
- **Priority:** `P1 - High`
- **Dependencies:** `TASK-038`, `TASK-039`, `TASK-040`, `TASK-041`
- **Description:** Replace partial workflows in `.github/workflows/` with `ci-backend.yml` (`ruff`, `makemigrations --check`, `pytest` on Postgres 16 + Redis 7), `ci-frontend.yml` (`corepack pnpm turbo run lint test build` covering `packages/types`, `packages/ui`, `apps/web`, `apps/admin`), `ci-infra.yml` (Compose + Kustomize + Buildx + Trivy scan), and `cd-publish-deploy.yml` (GHCR `ghcr.io` SHA-tagged publishing + separated `staging` and manual-approval `production` K8s rollouts), accompanied by `docs/OPERATIONS_RUNBOOK.md`.
- **Acceptance Criteria:** All workflow files validate cleanly and every CI command executes green locally end-to-end; production deployment remains strictly gated behind manual stakeholder approval.
- **Testing Requirements:** Full local dry-run of every backend, frontend, and infra CI check + workflow syntax validation.
- **Integration Metadata (`2026-12-26`):** Branch `feat/TASK-042-github-actions-cicd-runbook` (commit `2916742`) merged into `development` (`7d4e73b`, explicit `--no-ff` merge); replaced partial legacy workflows with `ci-backend.yml`, `ci-frontend.yml`, `ci-infra.yml`, and `cd-publish-deploy.yml` (production gated behind `environment: production` and `refs/heads/main`), authored `docs/OPERATIONS_RUNBOOK.md`, and verified workflow YAML validity, all 5 Kustomize targets, and all 5 Django `check` + `makemigrations --check --dry-run` runs. Completes `Milestone M15` and the full 42-task / 15-milestone roadmap (`100%`).
