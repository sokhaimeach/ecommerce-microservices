# Chronological Development Log (`DEVELOPMENT_LOG.md`)

This document maintains an append-only chronological engineering ledger of major milestones, architectural decisions, commits, and verified deliverables across the lifecycle of the repository.

---

## `2026-12-20` — Milestone `M1`: Complete Discovery, System Architecture, Branding & 42-Task Redesign Roadmap

- **Phase / Milestone:** `Phase A` / `Milestone M1` (`TASK-001`, `TASK-002`, `TASK-003`, `TASK-004` -> `COMPLETED`)
- **Summary of Engineering Work:**
  - Inspected the existing `ec-monorepo` codebase (Angular 21.2 `apps/web` & `apps/admin`, 5 extracted Django 6.1 microservices, Nginx API Gateway, Docker/Kubernetes/Prometheus manifests, GitHub Actions, and 27 pre-existing uncommitted working-tree paths).
  - Identified critical security, data-consistency, DevOps, and UI/UX gaps (`docs/PROJECT_ANALYSIS.md`, `docs/design/UI_UX_AUDIT.md`) without modifying any existing source files.
  - Designed end-to-end production architecture (`docs/architecture/*.md`) and recorded 10 Architecture Decision Records (`ADR-001` – `ADR-010` in `docs/decisions/ARCHITECTURE_DECISIONS.md`), selecting PostgreSQL 16 logical DB-per-service, Celery 5 + Redis 7 + Beat + Transactional Outbox, unified `packages/py-common`, non-root multi-stage Gunicorn/Nginx Dockerfiles, and Kustomize Kubernetes overlays.
  - Designed complete brand identity overhaul with 3 logo/brand concepts (`docs/design/BRAND_IDENTITY.md`), reusable `@ec/ui` Light/Dark Angular design system (`docs/design/DESIGN_SYSTEM.md`), 16-experience Storefront redesign (`docs/design/STOREFRONT_DESIGN.md`), and 12-module real-API Admin Dashboard redesign (`docs/design/ADMIN_DASHBOARD_DESIGN.md`).
  - Established permanent cross-session tracking system (`AGENTS.md`, `docs/PROJECT_PROGRESS.md`, `docs/planning/TASKS.md`, `docs/SESSION_HANDOVER.md`, `docs/DEVELOPMENT_LOG.md`) covering **15 Milestones (`M1`–`M15`)** and **42 Tasks (`TASK-001`–`TASK-042`)**.
- **Commits:** Pending initial branch creation in `TASK-005` (`development` branch initialization after stakeholder approval).
- **Stakeholder Approvals Recorded (`2026-12-20`):**
  - Roadmap (`10 Phases`, `15 Milestones`, `42 Tasks`) approved.
  - Brand Identity: **Concept C (`CLOTHES` — Refined Atelier Overhaul)** approved.
  - Legacy Monolith: Archive via `git mv backend/ecommerce-django-backend archive/ecommerce-django-backend` (preserving history; zero deletion).
  - Payments & Scope: NBC Bakong KHQR (preserving working EMVCo generator, hardening authoritative backend verification) + COD; remove raw card PAN inputs; defer Coupons & Reviews to Phase 2.
  - UI Quality Enforcement: `antislop` mode set to **`DURING`** implementation.
- **Next Scheduled Milestone:** `Milestone M2` (`TASK-005` Git preservation & baseline plan presented for review before execution).

---

## `2026-12-21` — `TASK-005`: Permanent Git Governance, Working-Tree Preservation & `development` Branch Initialization

- **Phase / Milestone:** `Phase B` / `Milestone M2` (`TASK-005` -> `COMPLETED`)
- **Branch:** `development` (initialized cleanly from `main` at `21d63ea`; `main` untouched)
- **Summary of Engineering Work:**
  - Embedded the complete 11-part Permanent Git Branching, Commit, Push & Merge Workflow in `AGENTS.md` and aligned `contribution.md` Step 6 to prohibit blind `git add .` / `git add -A`.
  - Verified all pre-existing Angular 21 + Tailwind v4 working-tree files before committing:
    - `corepack pnpm --filter web lint` (`tsc --noEmit` -> `exit 0`), `corepack pnpm --filter web test` (`2 files`, `5/5 tests` passed), `corepack pnpm --filter web build` (`exit 0`, `466.62 kB` raw / `114.24 kB` transfer).
    - `corepack pnpm --filter admin lint` (`tsc --noEmit` -> `exit 0`), `corepack pnpm --filter admin test` (`3 files`, `7/7 tests` passed), `corepack pnpm --filter admin build` (`exit 0`, `610.80 kB` raw / `116.29 kB` transfer).
  - Created `.gitattributes` enforcing cross-platform LF line endings (CRLF reserved for `.bat`/`.cmd`, binary markers for media/fonts).
  - Created 3 logical, explicit-path baseline commits on `development` (`f456587`, `82fddf7`, `419fdb9`), updated all 4 tracking docs, and pushed `development` to `origin/development`.
- **Commits on `development`:**
  - `f456587` — `feat(frontend): preserve verified Angular storefront and admin baseline (TASK-005)`
  - `82fddf7` — `chore(git): add .gitattributes for cross-platform LF normalization (TASK-005)`
  - `419fdb9` — `docs(governance): add permanent Git workflow, architecture, design, and roadmap docs (TASK-005)`
- **Environment Notes:** `turbo` cannot spawn `pnpm` directly when `pnpm` is only available via Corepack; use `corepack pnpm --filter <pkg> <script>` on this Windows host. `gh` CLI is not currently on `PATH`.
- **Next Scheduled Task:** `TASK-006` — Root `README.md`, Secret Scrubbing & Legacy Monolith Archival (`feat/TASK-006-readme-secrets-monolith-archive`).

---

## `2026-12-21` — `TASK-006`: Root `README.md`, Secret Scrubbing & Legacy Monolith Archival

- **Phase / Milestone:** `Phase B` / `Milestone M2` (`TASK-006` -> `COMPLETED`)
- **Task Branch:** `feat/TASK-006-readme-secrets-monolith-archive` (merged into `development` via `9af1baa`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Archived `backend/ecommerce-django-backend/` to `archive/ecommerce-django-backend/` via `git mv` (88 files renamed at 100% similarity, full `git log --follow` history preserved back to `9f30c8b`), added `archive/README.md`, and removed the legacy monolith from `.github/workflows/backend-tests.yml`.
  - Removed plaintext `infrastructure/kubernetes/secrets/services-secrets.yaml`, added `infrastructure/kubernetes/secrets/services-secrets.example.yaml` and `scripts/generate_k8s_secrets.py`, updated `infrastructure/monitoring/grafana/deployment.yaml` to reference `services-secrets`/`GRAFANA_ADMIN_PASSWORD` via `secretKeyRef`, and added generated K8s secret paths to `.gitignore`.
  - Authored root `README.md` covering architecture, monorepo layout, local quickstart (`corepack pnpm`), Docker/backend testing, secret generation, Git workflow, and documentation index.
- **Commits & Merge:**
  - `17518e0` — `chore(monolith): archive legacy Django monolith to archive/ (TASK-006)`
  - `a0466f4` — `fix(security): scrub plaintext K8s and Grafana secrets and add secret generator (TASK-006)`
  - `aa85872` — `docs(readme): add root repository README (TASK-006)`
  - `9af1baa` — `merge: integrate TASK-006 root README, secret scrubbing, and monolith archival` (on `development`)
- **Verification:** Tracked-file secret scan (zero plaintext credentials), `.gitignore` check (`services-secrets.yaml` ignored), `git log --follow archive/ecommerce-django-backend/manage.py` (`17518e0`, `9f30c8b`), and Python `yaml.safe_load` schema validation on generated Secret, example template, and Grafana deployment all passed.
- **Next Scheduled Task:** `TASK-007` — Environment-Driven PostgreSQL 16 Init & Redis 7 Persistence Setup (`feat/TASK-007-postgres-init-redis-persistence`).

---

## `2026-12-21` — `TASK-007`: Environment-Driven PostgreSQL 16 Init & Redis 7 Persistence Setup

- **Phase / Milestone:** `Phase B` / `Milestone M2` (`TASK-007` -> `COMPLETED`)
- **Task Branch:** `feat/TASK-007-postgres-init-redis-persistence` (commit `1e6d465`, merged into `development` via `c2c5898`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Removed hardcoded `infrastructure/postgres/init/01-init-databases.sql` and replaced it with executable, env-driven `infrastructure/postgres/init/01-init-databases.sh` that fails fast on missing DB passwords, creates 5 non-superuser roles, revokes `PUBLIC` privileges on all 5 databases and `postgres`, and grants exclusive ownership/connect to each service role.
  - Added `infrastructure/redis/redis.conf` with AOF persistence (`appendonly yes`, `appendfsync everysec`), RDB snapshots, and `maxmemory-policy noeviction` for Celery durability.
  - Updated `infrastructure/docker/.env.example` with per-service DB password variables, Redis/Celery URLs, Mailpit SMTP dev defaults, and Bakong webhook/sandbox settings.
  - Added and executed `scripts/test_postgres_isolation.py` against `postgres:16-alpine` (`ALL_POSTGRES_ISOLATION_TESTS_PASSED`).
- **Next Scheduled Task:** `TASK-008` — Multi-Stage Non-Root Dockerfiles (`backend`, `gateway`, `web`, `admin`).

---

## `2026-12-21` — `TASK-008`: Multi-Stage Non-Root Dockerfiles (`backend`, `gateway`, `web`, `admin`)

- **Phase / Milestone:** `Phase B` / `Milestone M2` (`TASK-008` -> `COMPLETED`)
- **Task Branch:** `feat/TASK-008-multistage-nonroot-dockerfiles` (commits `b7beed1`, `9f7e553`, merged into `development` via `dba558e`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Created root `.dockerignore` excluding `.git`, `node_modules`, `dist`, `.env*`, `*.sqlite3`, `docs/`, and `archive/`.
  - Upgraded all 5 `backend/services/*/Dockerfile` images to multi-stage `python:3.12-slim` builds compiling wheels for `packages/py-common`, service requirements, `gunicorn`, `celery[redis]`, and `django-prometheus`, running as non-root `appuser` (`UID 10001`) with `chown -R 10001:10001 /app` and Gunicorn production entrypoints (zero `manage.py runserver`).
  - Added non-root `nginxinc/nginx-unprivileged:1.27-alpine` (`UID 101`) `backend/api-gateway/Dockerfile` with `envsubst` template `backend/api-gateway/templates/default.conf.template` (blocking `/internal/` and `/metrics` with `403`, stripping `X-Internal-Service-Key`, `X-User-Role`, and `X-Skip-Stock-Reservation`).
  - Added multi-stage `node:22-alpine` -> `nginxinc/nginx-unprivileged:1.27-alpine` (`UID 101`) Dockerfiles and SPA `nginx.conf` for `apps/web` and `apps/admin`.
  - Built all 8 images cleanly, verified `id -u` (`10001` / `101`), runtime imports, HTTP `200` health probes (`gateway`, `web`, `admin`, `user-service`), and `redis:7-alpine` with `infrastructure/redis/redis.conf` (`appendonly yes`, `PONG`).
- **Next Scheduled Task:** `TASK-009` — Docker Compose Dev & Prod Overlays with Healthchecks & Mailpit.

---

## `2026-12-21` — `TASK-009`: Docker Compose Dev & Prod Overlays with Healthchecks & Mailpit (`Milestone M2 COMPLETED`)

- **Phase / Milestone:** `Phase B` / `Milestone M2` (`TASK-009` -> `COMPLETED`; **Milestone `M2` COMPLETED `5/5`**)
- **Task Branch:** `feat/TASK-009-compose-dev-prod-overlays` (commit `d47dc84`, merged into `development` via `45f7f42`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Upgraded `infrastructure/docker/docker-compose.yml` to a hardened base topology using env-driven Postgres 16 + Redis 7 AOF persistence, Gunicorn entrypoints, `expose: ["8000"]` (zero host port bindings on backend services), and container healthchecks across every service.
  - Added `infrastructure/docker/docker-compose.dev.yml` with bind mounts across all 5 microservices + `packages/py-common`, localhost-only debug ports (`127.0.0.1:8001..8005`), hot-reload dev servers, and `axllent/mailpit` (`:1025` SMTP / `:8025` UI).
  - Added `infrastructure/docker/docker-compose.prod.yml` enforcing `DJANGO_DEBUG=False`, `PAYMENT_SANDBOX_ENABLED=False`, internal-only backend ports, and containerized `web` (`:4200`) & `admin` (`:4201`) SPAs.
  - Verified both overlays via `docker compose config`, asserted zero backend host ports in prod, booted all 10 containers to `(healthy)` under `-p ec-task009`, and verified gateway `/health/` (`200`), `/internal/test/` (`403`), `/metrics` (`403`), `web` `/health` (`200`), and `admin` `/health` (`200`) (`ALL_TASK009_COMPOSE_CHECKS_PASSED`).
- **Next Scheduled Task:** `TASK-010` — Activate & Harden `packages/py-common` Across All 5 Microservices (`Milestone M3`).

---

## `2026-12-21` — `TASK-010`: Activate & Harden `packages/py-common` Across All 5 Microservices

- **Phase / Milestone:** `Phase C` / `Milestone M3` (`TASK-010` -> `COMPLETED`)
- **Task Branch:** `feat/TASK-010-harden-py-common` (commits `db632ba`, `0961236`, merged into `development` via `b025aa2`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Implemented hardened `packages/py-common` modules: `py_common.auth` (mandatory `JWT_SECRET_KEY`, `token_type == 'access'` enforcement, Redis `jti` revocation blocklist, `StatelessJWTAuthentication`), `py_common.permissions` (`IsInternalService` using `hmac.compare_digest`, `IsStaffOrAdmin`, `IsCourierOrAdmin`, `IsSuperUser`), `py_common.exceptions` (uniform DRF error envelope with lazy DRF import), `py_common.middleware` (`X-Request-ID` propagation + structured JSON access logging), and `py_common.http_client` (`InternalHTTPClient` + `get_internal_headers`).
  - Removed 6 copy-pasted permission files (`apps/core/permissions.py` and `admin_permissions.py`) across `product-service`, `order-service`, `payment-service`, and `notification-service`; refactored `user-service/apps/accounts/authentication.py`, `order-service/apps/cart/views.py`, `order-service/apps/orders/client.py`, and `payment-service/apps/payments/client.py` to consume `py_common` with zero fallback secrets.
  - Hardened all 5 `config/settings.py` defaults (`DJANGO_DEBUG=False`, strict `CORS_ALLOWED_ORIGINS`, `RequestIDAndLoggingMiddleware`, `custom_exception_handler`) and updated `.github/workflows/backend-tests.yml` to install `packages/py-common`.
  - Verified `53/53` backend pytest tests passing in `python:3.12-slim` (`py-common` 6, `user-service` 12, `product-service` 13, `order-service` 13, `payment-service` 6, `notification-service` 3).
- **Next Scheduled Task:** `TASK-011` — Standardized Health Probes (`/health/live`, `/health/ready`) & Prometheus `/metrics`.

---

## `2026-12-21` — `TASK-011`: Standardized Health Probes (`/health/live`, `/health/ready`), Prometheus `/metrics` & OpenAPI 3.1

- **Phase / Milestone:** `Phase C` / `Milestone M3` (`TASK-011` -> `COMPLETED`)
- **Task Branch:** `feat/TASK-011-health-probes-prometheus-metrics` (commit `fb6eecf`, merged into `development` via `3098a46`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added shared `packages/py-common/py_common/health.py` (`LivenessProbeView`, `ReadinessProbeView` verifying DB `SELECT 1` + Redis `PING` with `503` on failure, `make_health_urlpatterns`).
  - Wired `/health/live/`, `/health/ready/`, `/metrics` (`django-prometheus`), and `/api/schema/` (`drf-spectacular` OpenAPI `3.1.0`) across all 5 microservices (`settings.py`, `urls.py`, `requirements.txt`), and updated `infrastructure/docker/docker-compose.yml` healthcheck to `/health/live/`.
  - Hardened both `backend/api-gateway/nginx.conf` and `backend/api-gateway/templates/default.conf.template` to return `403` on `/metrics` and strip `X-Skip-Stock-Reservation`, `X-Internal-Service-Key`, and `X-User-Role`.
  - Added `packages/py-common/tests/test_health_and_gateway.py` and `scripts/verify_probes_and_metrics.py`; verified `58/58` pytest tests and all 5 services' live/ready/metrics/schema endpoints passing (`ALL_TASK011_CHECKS_PASSED`).
- **Next Scheduled Task:** `TASK-012` — `user-service` Auth & Escalation Vulnerability Remediation.

---

## `2026-12-21` — `TASK-012`: `user-service` Auth & Escalation Vulnerability Remediation

- **Phase / Milestone:** `Phase C` / `Milestone M3` (`TASK-012` -> `COMPLETED`)
- **Task Branch:** `feat/TASK-012-user-auth-security-hardening` (commits `8bddbf4`, `2aa597e`, merged into `development` via `2554eb1`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Hardened `GoogleAuthSerializer` and `GoogleAuthView`: removed unverified raw-email bypass (`400`), removed legacy `http://localhost:3000` redirect URI fallback (requiring explicit `redirect_uri` for `code` exchange), enforced `email_verified` on both `userinfo` and `tokeninfo`, and enforced `aud == GOOGLE_CLIENT_ID` on `id_token` verification.
  - Locked `is_staff`, `is_superuser`, and `is_active` strictly read-only on `UserDetailSerializer` (`PATCH /api/v1/users/me/`) and locked `GET /api/v1/users/<id>/` to `IsStaffOrAdmin`.
  - Implemented refresh token rotation in `POST /api/v1/auth/refresh/`, added `POST /api/v1/auth/logout/` revoking both access and refresh JTIs in Redis, and added `authenticate_header() -> "Bearer"` to `JWTAuthentication` and `StatelessJWTAuthentication` so revoked/invalid tokens return proper HTTP `401 Unauthorized`.
  - Added partial unique constraint `unique_default_address_per_user` on `CustomerAddress` (`0002_unique_default_address.py`).
  - Added Angular OAuth CSRF `state` nonce protection (`apps/web/src/app/core/utils/google-oauth-state.ts`, `google-oauth-state.spec.ts`, `login-page.ts`, `google-callback-page.ts`) and removed unnecessary `access_type=offline`.
  - Added 12 exploit regression tests in `backend/services/user-service/tests/test_auth_security.py`; verified `24/24` `user-service` tests, `11/11` `py-common` tests, clean `makemigrations --check`, and `apps/web` `lint`, `9/9` Vitest tests, and prod `build`.
- **Next Scheduled Task:** `TASK-013` — `user-service` Password Change, Customer Directory & Staff User/Role Management APIs.

---

## `2026-12-22` — `TASK-013`: `user-service` Password Change, Customer Directory & Staff User/Role Management APIs (`Milestone M3 COMPLETED`)

- **Phase / Milestone:** `Phase C` / `Milestone M3` (`TASK-013` -> `COMPLETED`; **Milestone `M3` COMPLETED `4/4`**)
- **Task Branch:** `feat/TASK-013-user-roles-customer-directory` (commit `1e58f01`, merged into `development` via `2ce805b`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added `User.role` (`customer`, `rider`, `staff`) with indexed `TextChoices` field, automatic staff-role alignment on save, read-only enforcement on `UserDetailSerializer` (`PATCH /api/v1/users/me/`), and migration `0003_user_role.py` backfilling existing staff/superusers.
  - Updated `seed_users` management command with an idempotent seeded courier account (`rider@clothes.ec`, `role='rider'`) and fixed in-place dict mutation so repeated runs remain safe.
  - Implemented `POST /api/v1/auth/password/change/` (`PasswordChangeSerializer` + `PasswordChangeView`) enforcing current-password verification, confirmation check, difference check, Django `AUTH_PASSWORD_VALIDATORS`, and fresh JWT issuance.
  - Implemented paginated `GET /api/v1/users/admin/customers/` (`IsStaffOrAdmin`) with `?search=`, `?is_active=`, `?city_province=`, and `?page_size=` filtering.
  - Implemented `GET/POST /api/v1/users/admin/staff/` (`IsStaffOrAdmin` read / `IsSuperUser` write) and `PATCH /api/v1/users/admin/users/<id>/role/` (`IsSuperUser`) with transactional `select_for_update()` self-demotion/self-deactivation and last-active-superuser protection.
  - Added 15 unit & RBAC permission tests in `backend/services/user-service/tests/test_roles_and_directory.py` and expanded `test_auth_security.py`; verified clean `makemigrations --check --dry-run`, `39/39` `user-service` pytest tests, and `11/11` `py-common` pytest tests.
- **Next Scheduled Task:** `TASK-014` — `product-service` Redis Catalog Cache, Admin Category CRUD & Inventory Valuation API (`Milestone M4`).

---

## `2026-12-22` — Backend Architecture Standardization & Environment Configuration

- **Branch:** `refactor/backend-architecture-env-standardization` (commits `43441c6`, `246eed9`, `005d974`, merged into `development` via `116036e`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added `packages/py-common/py_common/env.py` (`get_django_env`, non-overriding `load_service_dotenv` disabled in `production`/`test`, `build_database_config`, and fail-fast `validate_production_settings`) and removed misplaced Bakong payment module `packages/py-common/py_common/khqr.py`.
  - Replaced flat `config/settings.py` across all 5 microservices with standardized `config/settings/{__init__,base,dev,prod,test}.py` packages enforcing `DEBUG=False`, JSON-only DRF renderers, and fail-fast `ImproperlyConfigured` checks in production.
  - Standardized all 5 per-service `.env.example` templates to list only each service's required variables and wired explicit `DJANGO_ENV` in `infrastructure/docker/docker-compose.{yml,dev.yml,prod.yml}` and `.env.example`.
  - Refactored `user-service/apps/accounts/views.py` (~500 -> ~275 lines) by extracting `apps/accounts/services.py` and `apps/accounts/selectors.py`; added Django `admin.py` registrations across `accounts`, `catalog`, `inventory`, `payments`, and `notifications`; preserved `CustomerAddress` in `user-service/apps/accounts` to keep migration history intact.
  - Updated `backend/services/README.md` and `docs/architecture/BACKEND_ARCHITECTURE.md`.
  - Verified Django system checks (dev & prod), `makemigrations --check`, production fail-fast checks, `91/91` backend pytest tests (`17` `py-common`, `39` `user-service`, `13` `product-service`, `13` `order-service`, `6` `payment-service`, `3` `notification-service`), Docker Compose config & secret-isolation audit, and fresh Docker image build + startup check.
- **Next Scheduled Task:** `TASK-014` — `product-service` Redis Catalog Cache, Admin Category CRUD & Inventory Valuation API (`Milestone M4`).

---

## `2026-12-22` — `TASK-014`: `product-service` Redis Catalog Cache, Admin Category CRUD & Inventory Valuation API

- **Phase / Milestone:** `Phase D` / `Milestone M4` (`TASK-014` -> `COMPLETED`; `M4` `1/5`)
- **Task Branch:** `feat/TASK-014-product-cache-category-valuation` (commit `3ce8f70`, merged into `development` via `60e2961`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Configured Django `CACHES` in `product-service` (`RedisCache` when `REDIS_URL` is set, `LocMemCache` fallback in test/local mode) with `120s` TTL and added `apps/catalog/cache.py` + `apps/catalog/signals.py` for O(1) versioned cache invalidation on `Category`, `Product`, `ProductVariant`, and `ProductImage` mutations.
  - Wired cached responses on public `GET /api/v1/catalog/categories/`, `GET /api/v1/catalog/products/`, and `GET /api/v1/catalog/products/<slug>/`.
  - Implemented `AdminCategoryViewSet` (`/api/v1/catalog/admin/categories/`) protected by `IsStaffOrAdmin` with auto-slug generation, `product_count`/`children_count` annotations, circular-parent validation, and `409 Conflict` deletion protection for non-empty or parent categories.
  - Implemented `POST /internal/catalog/variants/quote/` (`IsInternalService`) returning authoritative decimal `unit_price`, `line_total`, availability flags, and `missing_variant_ids`.
  - Implemented `GET /api/v1/inventory/admin/valuation/` (`IsStaffOrAdmin`, backed by `apps/inventory/selectors.py`) returning exact `Decimal` USD/KHR retail valuation, SKU stock-health counts, and department/category breakdowns.
  - Added 8 unit & RBAC tests in `backend/services/product-service/tests/test_cache_categories_valuation.py`; verified `manage.py check`, clean `makemigrations --check`, and `21/21` `product-service` pytest tests.
- **Next Scheduled Task:** `TASK-015` — `product-service` Concurrency-Safe Stock Reservation Lifecycle.

---

## `2026-12-22` — `TASK-015`: `product-service` Concurrency-Safe Stock Reservation Lifecycle

- **Phase / Milestone:** `Phase D` / `Milestone M4` (`TASK-015` -> `COMPLETED`; `M4` `2/5`)
- **Task Branch:** `feat/TASK-015-concurrency-safe-stock-reservation` (commit `a6b14f8`, merged into `development` via `64118cb`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Extracted transactional inventory lifecycle services into `backend/services/product-service/apps/inventory/services.py` (`create_stock_reservation`, `release_stock_reservation`, `confirm_stock_reservation`, `expire_stale_reservations`), keeping PostgreSQL as the sole authoritative inventory source (never consulting Redis catalog cache).
  - Hardened `CreateStockReservationView`: aggregates duplicate `variant_id` items, locks `ProductVariant` rows in ascending ID order via `select_for_update(of=('self',))`, rejects inactive products/variants (`VARIANT_INACTIVE`), enforces non-negative stock and idempotent retry for non-empty `order_id`, and returns authoritative decimal `unit_price`, `line_total`, and variant snapshot metadata in `StockReservationItemSerializer`.
  - Hardened `ReleaseStockReservationView` and `ConfirmStockReservationView`: locks `StockReservation` rows via `select_for_update()` inside `transaction.atomic()` to eliminate double-release and double-confirm races, handles `EXPIRED` reservations idempotently on `/release/`, commits overdue `EXPIRED` stock restoration before returning `400 RESERVATION_EXPIRED` on `/confirm/`, and adds `SKIP LOCKED` `expire_stale_reservations()` for `TASK-020`.
  - Added 9 transactional & multi-threaded PostgreSQL concurrency tests in `backend/services/product-service/tests/test_reservation_concurrency.py`; verified `manage.py check`, clean `makemigrations --check`, and `30/30` `product-service` tests passing on real `postgres:16-alpine`.
- **Next Scheduled Task:** `TASK-016` — `order-service` Authoritative Checkout Pricing & Guest-to-Member Cart Merge.

---

## `2026-12-22` — `TASK-016`: `order-service` Authoritative Checkout Pricing & Guest-to-Member Cart Merge

- **Phase / Milestone:** `Phase D` / `Milestone M4` (`TASK-016` -> `COMPLETED`; `M4` `3/5`)
- **Task Branch:** `feat/TASK-016-authoritative-checkout-cart-merge` (commit `f451e3b`, merged into `development` via `77f8a3e`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Removed `X-Skip-Stock-Reservation` bypass from `CheckoutView` and `CheckoutService.process_checkout()`, and decorated outbound-HTTP views (`CheckoutView`, `CartItemAddView`, `CartMergeView`) with `transaction.non_atomic_requests` so DB transactions are never held open across HTTP calls.
  - Refactored `CheckoutService.process_checkout()` to aggregate duplicate `variant_id` entries, reserve stock synchronously via `ProductServiceClient.reserve_stock()`, compute line totals, Cambodia shipping rules (`phnom_penh_standard` free iff subtotal >= `$100.00`), tax, and USD/KHR totals strictly from authoritative `product-service` prices (ignoring client-supplied `unit_price`), and trigger compensating `release_stock()` on any post-reservation failure.
  - Added `ProductServiceClient.quote_variants()` and `apps/cart/services.py` enforcing authoritative catalog pricing & active-variant validation on `POST /api/v1/cart/items/` and implementing idempotent, ownership-guarded `POST /api/v1/cart/merge/` (`user_id__isnull=True` guest scoping, quantity aggregation, inactive-variant skipping).
  - Redacted `guest_access_token` from `OrderSerializer` (issued once at top level of `POST /api/v1/orders/checkout/` only) and exposed `GET /internal/orders/<uuid:order_id>/summary/` (`IsInternalService`).
  - Added 7 regression, shipping-boundary, merge, ownership, redaction, and internal-summary tests in `backend/services/order-service/tests/test_checkout_pricing_and_cart_merge.py`; verified `manage.py check`, clean `makemigrations --check`, and `20/20` `order-service` pytest tests.
- **Next Scheduled Task:** `TASK-017` — `order-service` State Machine, Shipping Settings CRUD, Analytics & Courier Roster APIs.

---

## `2026-12-22` — `TASK-017`: `order-service` State Machine, Shipping Settings CRUD, Analytics & Courier Roster APIs

- **Phase / Milestone:** `Phase D` / `Milestone M4` (`TASK-017` -> `COMPLETED`; `M4` `4/5`)
- **Task Branch:** `feat/TASK-017-order-state-machine-analytics-couriers` (commit `ba1477c`, merged into `development` via `4aa3d38`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added `Courier` model, `DeliveryShipment.courier` FK, `Order.payment_method` (`KHQR`/`COD`), and migration `0004_courier_and_order_payment_method.py` (with Django Admin registrations).
  - Implemented strict `ORDER_STATE_TRANSITIONS` (`transition_order_status()` + `OrderStateTransitionError` returning `400 INVALID_STATE_TRANSITION`) unifying `CANCELLED` stock release and `PAID` stock confirmation / fulfillment / notification side effects across admin and internal status views; disabled blanket `ATOMIC_REQUESTS` in `order-service` so outbound S2S HTTP calls never hold open DB transactions.
  - Implemented `AdminShippingMethodViewSet` (`/api/v1/orders/admin/shipping-methods/`, `IsStaffOrAdmin`, with `409` delete protection when linked to orders), `AdminCourierViewSet` (`/api/v1/orders/admin/couriers/`), and `AdminShipmentAssignCourierView` (`/api/v1/orders/admin/shipments/<tracking_number>/assign/`).
  - Secured `PATCH /api/v1/orders/tracking/<tracking_number>/location/` with `IsCourierOrAdmin`, restricted public tracking strictly to `tracking_number`, and masked recipient phone & street address via `PublicDeliveryShipmentSerializer`.
  - Implemented real DB analytics endpoints `GET /api/v1/orders/admin/analytics/trajectory/` and `/breakdown/` (`apps/orders/selectors.py`) covering revenue by date, payment method, Cambodia province, and top SKUs.
  - Added 6 tests in `backend/services/order-service/tests/test_state_machine_analytics_couriers.py` and updated `test_delivery_api.py`; verified `manage.py check`, clean `makemigrations --check`, and `26/26` `order-service` pytest tests.
- **Next Scheduled Task:** `TASK-018` — `payment-service` Surgical Bakong KHQR Hardening, Sandbox Gate & Admin Payment Management APIs.

---

## `2026-12-24` — `TASK-018`: `payment-service` Surgical Bakong KHQR Hardening, Sandbox Gate & Admin Payment Management APIs (`Milestone M4 COMPLETED`)

- **Phase / Milestone:** `Phase D` / `Milestone M4` (`TASK-018` -> `COMPLETED`; **Milestone `M4` COMPLETED `5/5`**)
- **Task Branch:** `feat/TASK-018-bakong-khqr-hardening-admin-payments` (commit `628f625`, merged into `development` via `31dc864`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added `Payment.expires_at` (15-minute KHQR TTL), `payment_amount_usd_non_negative` `CheckConstraint`, and `unique_completed_payment_per_order` partial `UniqueConstraint` (`0002_payment_expires_at_and_constraints.py`); disabled blanket `ATOMIC_REQUESTS` in `payment-service` so outbound `order-service` and Bakong HTTP calls never hold open DB transactions.
  - Preserved the working EMVCo TLV/CRC16/MD5 generator in `apps/payments/khqr.py` while replacing `float(amount)` in Tag 54 with exact `Decimal` quantization (`format_khqr_amount`) and rejecting `amount <= 0` instead of coercing `$0` to `$1`.
  - Refactored `PaymentCreateView` to fetch authoritative `total_usd`, `total_khr`, and `order_number` from `order-service` (`GET /internal/orders/<order_id>/summary/`) outside any DB transaction, ignoring client-tampered amounts while preserving idempotent pending-intent reuse.
  - Implemented `BakongClient.check_transaction_by_md5()` and transactional `apps/payments/services.py` (`complete_payment`, `refund_payment`, `fail_payment`, `is_sandbox_enabled`) so `POST /api/v1/payments/<id>/verify/` only settles payments confirmed by NBC Bakong; isolated local test-mode settlement to `POST /api/v1/payments/<id>/sandbox-confirm/` returning `404` when `PAYMENT_SANDBOX_ENABLED=False` or `DJANGO_ENV=production`.
  - Exposed HMAC-SHA256 verified external webhook `POST /api/v1/payments/webhooks/bakong/` (`X-Bakong-Signature`), locked `/internal/payments/callback/` to `IsInternalService`, and implemented `IsStaffOrAdmin` Admin Payment Management APIs (`GET /api/v1/payments/admin/`, `GET /api/v1/payments/admin/stats/`, `GET /api/v1/payments/admin/<id>/`, `POST /api/v1/payments/admin/<id>/reconcile/`).
  - Verified `manage.py check`, clean `makemigrations --check --dry-run`, and `26/26` `payment-service` pytest tests (6 preserved/updated in `test_payment_service.py` + 20 new in `test_khqr_hardening_and_admin.py`).
- **Next Scheduled Task:** `TASK-019` — Celery 5, Redis Queues & Celery Beat Infrastructure (`Milestone M5`).

---

## `2026-12-24` — `TASK-019`: Celery 5, Redis Queues & Celery Beat Infrastructure

- **Phase / Milestone:** `Phase E` / `Milestone M5` (`TASK-019` -> `COMPLETED`; `M5` `1/3`)
- **Task Branch:** `feat/TASK-019-celery-redis-beat-infrastructure` (commit `6db9592`, merged into `development` via `ed9f682`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Implemented shared `packages/py-common/py_common/celery.py` (`build_celery_settings`, `create_celery_app`, `connect_correlation_signals`) enforcing `acks_late=True`, `reject_on_worker_lost=True`, `worker_prefetch_multiplier=1`, JSON serialization, `Asia/Phnom_Penh` timezone, canonical queue routing (`inventory`, `orders`, `payments`, `notifications`), `X-Request-ID` correlation propagation across Celery signals, and a routed `ping` task.
  - Added `config/celery.py`, `config/__init__.py` exports, `celery[redis]>=5.4.0,<6.0.0` requirements, Beat schedules (`expire-stale-reservations-every-60s`, `relay-order-outbox-every-30s`, `relay-payment-outbox-every-30s`), and eager test settings across `product-service`, `order-service`, `payment-service`, and `notification-service`.
  - Added `OutboxEvent` models + partial pending-retry indexes and initial migrations (`apps/core/migrations/0001_initial.py`) in `order-service` and `payment-service`.
  - Added 7 Celery worker & Beat containers (`product-worker`, `product-beat`, `order-worker`, `order-beat`, `payment-worker`, `payment-beat`, `notification-worker`) with worker `inspect ping` and beat `/tmp/celerybeat.pid` healthchecks across `docker-compose.yml`, `docker-compose.dev.yml`, and `docker-compose.prod.yml`.
  - Verified `docker compose config` (`dev` & `prod` overlays exit `0`), `manage.py check` & clean `makemigrations --check` across all 4 worker services, and `104` passing pytest tests (`py-common` `21/21`, `product-service` `26 passed / 4 Postgres-only skipped`, `order-service` `27/27`, `payment-service` `27/27`, `notification-service` `3/3`).
- **Next Scheduled Task:** `TASK-020` — 60-Second Stock Reservation Expiry Sweeper & Outbox Event Relays.

---

## `2026-12-24` — `TASK-020`: 60-Second Stock Reservation Expiry Sweeper & Outbox Event Relays

- **Phase / Milestone:** `Phase E` / `Milestone M5` (`TASK-020` -> `COMPLETED`; `M5` `2/3`)
- **Task Branch:** `feat/TASK-020-reservation-sweeper-outbox-relays` (commit `3dd17a2`, merged into `development` via `fca0fcd`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Implemented `backend/services/product-service/apps/inventory/tasks.py` (`expire_stale_reservations` 60s Beat sweeper + `release_cancelled_order_stock`), extending `expire_stale_reservations()` (`SELECT ... FOR UPDATE SKIP LOCKED`) to return expired reservation/order IDs and notify `order-service` via `POST /internal/orders/expire-unpaid/`.
  - Implemented `backend/services/payment-service/apps/payments/tasks.py` (`dispatch_payment_outbox_event`, `process_payment_outbox_batch`, `relay_payment_outbox_events`) and updated `complete_payment()` / `refund_payment()` to atomically persist `PAYMENT_COMPLETED` / `PAYMENT_REFUNDED` `OutboxEvent` rows inside the payment DB transaction, with exponential backoff retries and `DEAD_LETTER` exhaustion (`MAX_OUTBOX_RETRIES = 10`).
  - Implemented `backend/services/order-service/apps/orders/tasks.py` (`dispatch_order_outbox_event`, `process_order_outbox_batch`, `relay_order_outbox_events`, `confirm_or_release_stock_async`), updated `transition_order_status()` to atomically persist `ORDER_PAID` / `ORDER_CANCELLED` `OutboxEvent` rows, and added `POST /internal/orders/expire-unpaid/` (`InternalExpireUnpaidOrdersView`, `IsInternalService`) to cancel unpaid `PENDING` orders whose reservations expired.
  - Verified `manage.py check`, clean `makemigrations --check --dry-run`, and `88` passing pytest tests (`product-service` `28 passed / 4 Postgres-only skipped`, `order-service` `30/30`, `payment-service` `30/30`).
- **Next Scheduled Task:** `TASK-021` — `notification-service` Real SMTP Email & Telegram Bot Celery Workers (`Milestone M5` final task `3/3`).

---

## `2026-12-24` — `TASK-021`: `notification-service` Real SMTP Email & Telegram Bot Celery Workers (`Milestone M5 COMPLETED`)

- **Phase / Milestone:** `Phase E` / `Milestone M5` (`TASK-021` -> `COMPLETED`; **Milestone `M5` COMPLETED `3/3` — `21 / 42` Tasks Complete (`50.0%`)**)
- **Task Branch:** `feat/TASK-021-notification-smtp-telegram-workers` (commit `7c4343b`, merged into `development` via `c32044d`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added unique `Notification.idempotency_key` + migration `0002_notification_idempotency_key.py` and configured Django SMTP `EmailBackend` (Mailpit `:1025` in dev, `locmem` in tests) + `StatelessJWTAuthentication` in `notification-service`.
  - Created XSS-safe branded CLOTHES Refined Atelier HTML + plain-text transactional email renderer (`apps/notifications/templates.py`).
  - Implemented row-locked, idempotent Celery workers (`apps/notifications/tasks.py`: `send_email_notification` and `send_telegram_notification`) with exponential backoff retries (`10s -> 30s -> 90s -> 270s -> 600s`, `max_retries=5`) and zero duplicate sends across duplicate API requests or task replays.
  - Restricted `GET /api/v1/notifications/` and `GET /api/v1/notifications/<id>/` to `StatelessJWTAuthentication` + `IsAuthenticated` (`401 Unauthorized` for anonymous callers, strict `user_id == request.user.id` scoping for customers, full visibility for staff).
  - Verified `manage.py check`, clean `makemigrations --check --dry-run`, and `9/9` `notification-service` pytest tests.
- **Next Scheduled Task:** `TASK-022` — `CLOTHES` Refined Atelier (Concept C) SVG Brand Asset Suite, Favicons & Webmanifest (`Milestone M6`).

---

## `2026-12-24` — `TASK-022`: `CLOTHES` Refined Atelier (Concept C) SVG Brand Asset Suite, Favicons & Webmanifest

- **Phase / Milestone:** `Phase F` / `Milestone M6` (`TASK-022` -> `COMPLETED`; `M6` `1/4`)
- **Task Branch:** `feat/TASK-022-brand-svg-assets-favicons` (commit `05b8ab5`, merged into `development` via `f9aa643`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Crafted the approved **Concept C (`CLOTHES` — Refined Atelier Overhaul)** *Folded Lapel & Tailor's Stitch* SVG asset suite in `packages/ui/assets/brand/` (`logo-mark.svg`, `logo-monochrome.svg`, `logo-primary-light.svg`, `logo-primary-dark.svg`, `logo-admin-lockup.svg`, adaptive Light/Dark `favicon.svg`) plus 3 bespoke Cambodia domain SVGs (`bakong-khqr-badge.svg`, `moto-courier-pin.svg`, `fabric-gsm-icon.svg`).
  - Generated multi-size `favicon.ico` (`16x16` + `32x32`), `apple-touch-icon.png` (`180x180`), `icon-512.png` (`512x512`), and tailored `site.webmanifest` files, syncing `packages/ui/assets/brand/` cleanly to `apps/web/public/brand/` and `apps/admin/public/brand/`.
  - Wired vector lockups and adaptive favicons across `apps/web` (`index.html`, `header.ts`, `footer.ts`, `invoice-template.ts`) and `apps/admin` (`index.html`, `admin-sidebar.ts`, `admin-login-page.ts`), retiring `/images/logoDevs.png` and all `"C"` placeholder boxes.
  - Deleted 38 duplicated storefront product/image files from `apps/admin/public/` (`collection/`, `images/`, `products/`).
  - Passed `antislop: DURING` Delivery Gate: verified XML validity across `27` SVGs & `3` manifests, zero legacy logo references, `apps/web` (`lint`, `9/9` tests, prod `build`), and `apps/admin` (`lint`, `7/7` tests, prod `build` with zero warnings).
- **Next Scheduled Task:** `TASK-023` — Clean `@ec/types` Contract Normalization & Silent JWT Refresh Pipeline.

---

## `2026-12-24` — `TASK-023`: Clean `@ec/types` Contract Normalization & Silent JWT Refresh Pipeline

- **Phase / Milestone:** `Phase F` / `Milestone M6` (`TASK-023` -> `COMPLETED`; `M6` `2/4`)
- **Task Branch:** `feat/TASK-023-types-normalization-jwt-refresh` (commit `b391ccf`, merged into `development` via `e323057`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Aligned `apps/web/tsconfig.json` and `apps/admin/tsconfig.json` to extend `packages/typescript-config/base.json`.
  - Normalized `packages/types/src/index.ts` to 100% strict `camelCase` models covering all Storefront and 12 Admin modules (zero duplicate `snake_case`/`camelCase` optional fields), added pure `snake_case` -> `camelCase` DTO mappers (`packages/types/src/mappers.ts`) and browser-safe JWT decoder/expiry helpers (`packages/types/src/jwt.ts`), and mapped responses at the API service boundaries (`admin-api.service.ts`, `api.service.ts`).
  - Upgraded `SessionService`, `AdminSessionService`, `AuthService`, `AdminAuthService`, `authInterceptor`, and `adminAuthInterceptor` to store refresh tokens, validate JWT expiry, execute single-flight queued `401 -> POST /auth/refresh/` retries without dropping concurrent in-flight calls, and revoke sessions via `POST /auth/logout/` on logout.
  - Enforced explicit `enableOfflineFixtures: false` opt-in across both apps and defaulted production `apiUrl` cleanly to `/api/v1`.
  - Verified `apps/web` (`lint`, `13/13` Vitest tests including 4 new `auth.interceptor.spec.ts` tests, prod `build`) and `apps/admin` (`lint`, `8/8` Vitest tests including `admin-auth.interceptor.spec.ts`, prod `build` with zero warnings).
- **Next Scheduled Task:** `TASK-024` — `packages/ui` (`@ec/ui`) Foundation: Light/Dark Theme Tokens, Buttons, Inputs & Forms.


---

## `2026-12-25` — `TASK-024`: `packages/ui` (`@ec/ui`) Foundation: Light/Dark Theme Tokens, Buttons, Inputs & Forms

- **Phase / Milestone:** `Phase F` / `Milestone M6` (`TASK-024` -> `COMPLETED`; `M6` `3/4`)
- **Task Branch:** `feat/TASK-024-ui-foundation-tokens-forms` (commit `539d349`, merged into `development` via `e7ab4e8`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Initialized `packages/ui` (`@ec/ui`) workspace package (`package.json`, `tsconfig.json`) and registered `@ec/ui` in `apps/web` & `apps/admin` `package.json`, `tsconfig.json`, and `pnpm-lock.yaml`.
  - Authored `packages/ui/styles/tokens.css`, `theme-storefront.css`, and `theme-admin.css` with Light (`#FAF8F5` Raw Alabaster / `#9E4F3B` Mekong Terracotta) and Dark (`#121211` Obsidian Loom / `#C86D55` Kiln Terracotta with `#121211` ink for WCAG 2.2 AA `>= 4.5:1` contrast) semantic tokens, modular typography, control density separation, and accessible focus/pointer/reduced-motion defaults.
  - Implemented `ThemeService` (`light | dark | system`, `localStorage` persistence, SSR-safe `matchMedia` listener cleanup), `provideEcTheme` (`'light'` default for storefront, `'system'` default for admin), `<ec-theme-toggle>` (segmented `role="radiogroup"` + compact icon mode), and synchronous no-flash `<head>` theme bootstrap scripts in `apps/web/src/index.html` and `apps/admin/src/index.html`.
  - Built accessible standalone `OnPush` primitives: `<ec-button>` + `a[ecButton]`, `<ec-form-field>` (`EC_FORM_FIELD_CONTEXT` auto-wiring `label[for]`, `aria-describedby`, `aria-invalid`, and `role="alert"` errors), `<ec-input>` (password toggle + search clear), `<ec-textarea>` (character counter), `<ec-select>`, `<ec-checkbox>` (indeterminate support), and `<ec-switch>` (`role="switch"`), all implementing `ControlValueAccessor` for Angular Reactive Forms.
  - Verified `apps/web` (`lint`, `17/17` Vitest tests including `ec-ui-foundation.spec.ts`, zero-warning prod `build`) and `apps/admin` (`lint`, `9/9` Vitest tests including `ec-ui-theme.spec.ts`, zero-warning prod `build`).
- **Next Scheduled Task:** `TASK-025` — `packages/ui` (`@ec/ui`) Complex Primitives: Tables, Dialogs, Drawers, Cards, Feedback & Money.


---

## `2026-12-25` — `TASK-025`: `packages/ui` (`@ec/ui`) Complex Primitives: Tables, Dialogs, Drawers, Cards, Feedback & Money (Milestone `M6` Complete)

- **Phase / Milestone:** `Phase F` / `Milestone M6` (`TASK-025` -> `COMPLETED`; **`M6` COMPLETED `4/4`**)
- **Task Branch:** `feat/TASK-025-ui-complex-primitives` (commit `8e60da9`, merged into `development` via `acabd2d`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Implemented and exported the full `@ec/ui` complex primitive suite from `packages/ui/src/index.ts`:
    - Surfaces & Feedback: `<ec-card>`, `<ec-badge>` (canonical `@ec/types` order/payment/stock status mapper), `<ec-alert>`, `ToastService` + `<ec-toast-region>` (hover/focus pause & `role="status"`/`"alert"`), `<ec-skeleton>` (`product-card`, `table-row`, `kpi-card`, `text`, `rect`, `circle`), `<ec-spinner>`, `<ec-empty-state>`, and `<ec-money>` (dual `USD $` + `KHR ៛` tabular currency display with `formatUsd`/`formatKhr` helpers).
    - Navigation & Overlays: `<ec-breadcrumbs>` (`aria-current="page"`), `<ec-tabs>` (`role="tablist"` with `ArrowLeft`/`ArrowRight`/`Home`/`End` roving keyboard focus), `<ec-dialog>` (native `<dialog>` with `Escape`, backdrop click, `preventClose`, and focus restoration), and `<ec-drawer>` (`right`/`left`/`bottom` GPU-composited sheet respecting `prefers-reduced-motion` with `Escape` and focus restoration).
    - Data Display: `<ec-data-table>` (semantic `<table>`, `<caption class="ec-sr-only">`, `aria-sort`, selectable rows, sticky right actions column, loading skeleton rows, empty state), `<ec-table-toolbar>`, and `<ec-pagination>`.
  - Verified `apps/web` (`lint`, `22/22` Vitest tests with zero warnings including 5 new interaction tests in `ec-ui-complex.spec.ts`, zero-warning prod `build`) and `apps/admin` (`lint`, `9/9` Vitest tests, zero-warning prod `build`).
- **Next Scheduled Task:** `TASK-026` — Storefront Global Shell, Mega-Menu, Predictive Search Drawer & Footer Redesign (`Milestone M7`).


---

## `2026-12-25` — `TASK-026`: Storefront Global Shell, Mega-Menu, Predictive Search Drawer & Footer Redesign

- **Phase / Milestone:** `Phase G` / `Milestone M7` (`TASK-026` -> `COMPLETED`; `M7` `1/3`)
- **Task Branch:** `feat/TASK-026-storefront-shell-header-search-footer` (commit `7051a7e`, merged into `development` via `226a58e`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Decomposed the 1,249-line `header.ts` into focused standalone `OnPush` components: `<app-storefront-shell>`, `<app-top-utility-bar>` (Phnom Penh `$100` free delivery note, USD/KHR reference, Track Order link, `<ec-theme-toggle>`), `<app-storefront-header>` (adaptive Light/Dark SVG lockup, dynamic desktop category mega-menu with `aria-expanded`/`Escape`, mobile `<ec-drawer>`, live bag & wishlist badges), `<app-predictive-search-drawer>` (`250ms` debounced product/category preview, `ArrowDown`/`ArrowUp`/`Enter` keyboard navigation, recent searches in `localStorage`, loading/empty/error states), and `<app-storefront-footer>` (real route links only, Bakong KHQR + COD badges, theme selector; removed fake `WELCOME10` newsletter coupon).
  - Configured deterministic webfont loading (`Instrument Serif`, `Plus Jakarta Sans`, `JetBrains Mono`) in `apps/web/src/index.html` and added global `/` & `Ctrl+K` search shortcuts in `<app-storefront-shell>`.
  - Verified `apps/web` (`lint` pass, `26/26` Vitest tests pass including 4 new tests in `storefront-shell.spec.ts`, zero-warning prod `build` pass).
- **Next Scheduled Task:** `TASK-027` — Storefront Homepage, Product Catalog, Category Pages (`/categories/:slug`) & `/search` Redesign (`Milestone M7` `2/3`).


---

## `2026-12-25` — `TASK-027`: Storefront Homepage, Product Catalog, Category Pages (`/categories/:slug`) & `/search` Redesign

- **Phase / Milestone:** `Phase G` / `Milestone M7` (`TASK-027` -> `COMPLETED`; `M7` `2/3`)
- **Task Branch:** `feat/TASK-027-storefront-home-catalog-categories-search` (commit `0d21767`, merged into `development` via `beba79a`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added server-paginated `ApiService.fetchCatalogPage()` (`page`, `page_size`, `audience`, `department`, `category`, `subcategory`, `size`, `in_stock`, `sort`, `search`) surfacing real errors for UI retry states.
  - Redesigned `<app-product-card>` (`4:5` portrait frame, subtle hover secondary variant image, color swatch dots, fabric/GSM caption, stock `<ec-badge>`, dual USD/KHR `<ec-money>`, accessible wishlist toggle).
  - Redesigned Homepage (`/`) with varied editorial rhythm: refined hero + `ClothingRackComponent`, asymmetric Department Showcase showing **100% live API counts**, New Arrivals rail with `<ec-skeleton>` / `<ec-alert>` / `<ec-empty-state>`, Material Provenance editorial split, and Phnom Penh fulfillment & Bakong KHQR trust band.
  - Redesigned `/catalog` with URL-synced desktop filter sidebar, mobile `<ec-drawer side="bottom">` filter sheet, active filter chips, and `<ec-pagination>`.
  - Built dedicated `/categories/:slug` (`CategoryPageComponent`) and `/search` (`SearchPageComponent`) routes and wired mega-menu and predictive search drawer links to them.
  - Verified `apps/web` (`lint` pass, `31/31` Vitest tests pass including 5 new tests in `storefront-discovery.spec.ts`, zero-warning prod `build` pass).
- **Next Scheduled Task:** `TASK-028` — Storefront Product Details Page (`/products/:slug`) Redesign (`Milestone M7` `3/3`).


---

## `2026-12-25` — `TASK-028`: Storefront Product Details Page (`/products/:slug`) Redesign (Milestone `M7` Complete)

- **Phase / Milestone:** `Phase G` / `Milestone M7` (`TASK-028` -> `COMPLETED`; **`M7` COMPLETED `3/3`**)
- **Task Branch:** `feat/TASK-028-storefront-pdp-redesign` (commit `e9a5239`, merged into `development` via `9b0eec7`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Upgraded `WishlistService` (`addItem`/`toggleItem`) to capture and persist exact `variantId`, `sku`, `selectedSize`, `selectedColor`, `price`, and `stock`.
  - Redesigned `ProductDetailPageComponent` with a 12-column desktop split (`7 cols` gallery / `5 cols` sticky buy-box): `4:5` `fetchpriority="high"` hero stage, desktop vertical thumbnail rail, mobile scroll-snap gallery strip with counter, native `<ec-dialog>` zoom lightbox, `<ec-breadcrumbs>`, dual USD/KHR `<ec-money>`, color swatch selector, accessible size availability matrix (crossing out & disabling sold-out sizes), stock-capped quantity stepper, Add-to-Bag & Save-to-Wishlist CTAs, Fabric/Fit/Cambodia Delivery `<details>` disclosures, related pieces rail, and 4-state UI.
  - Verified `apps/web` (`lint` pass, `32/32` Vitest tests pass including `product-detail-page.spec.ts`, zero-warning prod `build` pass).
- **Next Scheduled Task:** `TASK-029` — Shopping Cart, Wishlist, Cambodia Checkout, Bakong KHQR & COD Redesign (`Milestone M8` `1/3`).


---

## `2026-12-25` — `TASK-029`: Shopping Cart, Wishlist, Cambodia Checkout, Bakong KHQR & COD Redesign

- **Phase / Milestone:** `Phase G` / `Milestone M8` (`TASK-029` -> `COMPLETED`; `M8` `1/3`)
- **Task Branch:** `feat/TASK-029-storefront-cart-wishlist-checkout-khqr-cod` (commit `86568a2`, merged into `development` via `4d832e7`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added `apps/web/src/app/core/validators/cambodia.validators.ts` (`cambodiaPhoneValidator`, `cambodiaProvinceValidator`, `FREE_PP_SHIPPING_THRESHOLD_USD`, `computeFreeShippingProgress`) and wired `mergeServerCart()`, `sandboxConfirmPayment()`, and `fetchSavedAddresses()` in `ApiService` / `CartService`.
  - Redesigned `/cart` with `$100` Free Phnom Penh Standard delivery progress bar, dual USD/KHR `<ec-money>` summary, and `<ec-empty-state>`.
  - Redesigned `/wishlist` with inline size switcher, `<ec-dialog>` clear confirmation, and 1-click Move-to-Bag retaining exact `variantId` and `sku`.
  - Redesigned `/checkout` (replacing the 927-line template-driven file) with Reactive Forms, saved Cambodia address picker, live shipping methods, **NBC Bakong KHQR** and **Cash on Delivery (COD)** only (removed raw card PAN inputs and local fake order fallback), and `<ec-alert>` stock-out/network error recovery.
  - Hardened `KhqrModalComponent` on native `<ec-dialog>` with QR PNG export, 15-minute reservation countdown, 3-second polling, zero catch-block auto-pay, and strict `!environment.production && allowSandbox()` DEV SANDBOX gate.
  - Verified `apps/web` (`lint` pass, `37/37` Vitest tests pass including 5 new tests in `checkout-cart-khqr.spec.ts`, zero-warning prod `build` pass).
- **Next Scheduled Task:** `TASK-030` — Storefront Auth, Customer Profile, Multi-Address Book & Order History Redesign (`Milestone M8` `2/3`).


---

## `2026-12-25` — `TASK-030`: Storefront Auth, Customer Profile, Multi-Address Book & Order History Redesign

- **Phase / Milestone:** `Phase G` / `Milestone M8` (`TASK-030` -> `COMPLETED`; `M8` `2/3`)
- **Task Branch:** `feat/TASK-030-storefront-auth-profile-addresses-orders` (commit `0447dfc`, merged into `development` via `ad5628f`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added functional `customerAuthGuard` and `guestOnlyGuard` (`apps/web/src/app/core/guards/auth.guard.ts`) protecting `/profile` and `/login`, and removed the hardcoded default `'Password123!'` parameter in `AuthService`.
  - Added live `fetchCurrentUserProfile()`, `updateCurrentUserProfile()`, `changePassword()`, `createAddress()`, `updateAddress()`, `deleteAddress()`, and `fetchCustomerOrders()` methods in `ApiService`.
  - Redesigned `/login` with Reactive Forms `<ec-tabs>` (`Sign In` / `Create Account`), password visibility toggle, CSRF-protected Google OAuth redirect (safely disabled when unconfigured), open-redirect guard, and post-login guest cart merge.
  - Redesigned `/profile` wiring all 4 tabs (`info`, `addresses`, `orders`, `security`) to live PostgreSQL APIs with zero `localStorage`-only stubs, including Cambodia Address Book `<ec-dialog>` CRUD, paginated Order History with invoice/tracking links, and live Password Change + Logout.
  - Verified `apps/web` (`lint` pass, `40/40` Vitest tests pass including 3 new tests in `auth-profile.spec.ts`, zero-warning prod `build` pass).
- **Next Scheduled Task:** `TASK-031` — Storefront Tax Invoice, Live Order Tracking & Authenticated Courier View Redesign (`Milestone M8` `3/3`).


---

## `2026-12-25` — `TASK-031`: Storefront Tax Invoice, Live Order Tracking & Authenticated Courier View Redesign (Milestone `M8` Complete)

- **Phase / Milestone:** `Phase G` / `Milestone M8` (`TASK-031` -> `COMPLETED`; **`M8` COMPLETED `3/3`** — Completes Phase G Customer Storefront Redesign)
- **Task Branch:** `feat/TASK-031-storefront-invoice-tracking-rider` (commit `9876acb`, merged into `development` via `a1402d3`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added `riderAuthGuard` (`apps/web/src/app/core/guards/auth.guard.ts`) enforcing authenticated `rider` or `staff` JWT claims on `/rider/:trackingNumber`.
  - Redesigned `/invoice/:orderId`: removed the `lastOrder` wrong-invoice fallback bug (displaying clean 404/unauthorized `<ec-empty-state>` instead), added branded monochrome SVG print header, real item thumbnails, dual USD/KHR `<ec-money>`, and XSS-safe standalone HTML export (`apps/web/src/app/core/utils/safe-invoice-html.ts`).
  - Redesigned `/tracking` (clean `KH-YYYYMMDD-XXXX` lookup) and `/tracking/:trackingNumber` (5-stage vertical fulfillment stepper with `mapTrackingStageIndex()`, masked recipient privacy card, and Leaflet + OSRM route map).
  - Redesigned `/rider/:trackingNumber` courier GPS broadcast console with `<ec-card>`, `<ec-badge>`, `<ec-button>`, and `<ec-alert>`.
  - Verified `apps/web` (`lint` pass, `44/44` Vitest tests pass including 4 new tests in `invoice-tracking-rider.spec.ts`, zero-warning prod `build` pass).
- **Next Scheduled Task:** `TASK-032` — Admin Workspace Shell (Light/Dark), Command Search & Verified Staff Login Redesign (`Phase H` / `Milestone M9` `1/3`).

---

## `2026-12-25` — `TASK-032`: Admin Workspace Shell (Light/Dark), Command Search & Verified Staff Login Redesign

- **Phase / Milestone:** `Phase H` / `Milestone M9` (`TASK-032` -> `COMPLETED`, `1/3`)
- **Branch:** `feat/TASK-032-admin-shell-command-search-login` (commit `21fec39`, merged into `development` via `c7ad097` explicit `--no-ff` merge)
- **Summary of Engineering Work:**
  - Hardened `AdminAuthService.verifyCurrentSession()` to fail-closed against `GET /api/v1/users/me/` (clearing tampered or non-staff `localStorage` sessions) and wired `adminGuard` + `guestAdminGuard` to enforce server verification.
  - Redesigned `AdminLoginPageComponent` using Reactive Forms and `@ec/ui` primitives (`<ec-card>`, `<ec-form-field>`, `<ec-input>`, `<ec-button>`, `<ec-alert>`, `<ec-theme-toggle>`), removing hardcoded `admin@clothes.ec` / `AdminPassword123!` credentials and adding accessible password visibility toggle.
  - Redesigned `<app-admin-shell>`, `<app-admin-sidebar>`, `<app-admin-header>`, `<app-admin-page-header>`, and `<app-admin-footer>` using semantic `@ec/ui` Light/Dark tokens (`--ec-bg-canvas`, `--ec-bg-surface`, `--ec-border-subtle`, `--ec-accent-primary`), 4-group 12-module collapsible rail + mobile `<ec-drawer>` + live pending order queue badge, sticky topbar with `Ctrl+K` `<app-admin-command-dialog>` (`<ec-dialog>`), gateway readiness badge, `<ec-theme-toggle>`, `<ec-breadcrumbs>`, `<ec-toast-region>`, and amber `<ec-alert tone="warning">` offline-fixture warning banner.
  - Registered all 12 admin module routes in `app.routes.ts` (with honest `AdminModulePlaceholderPageComponent` views for Milestone M10 routes `/payments`, `/reports`, `/settings`, `/users`) and deleted dead `admin-bottom-nav.ts`.
- **Verification:** `corepack pnpm --filter admin lint` (`tsc --noEmit` exit `0`), `corepack pnpm --filter admin test` (`8/8` files, `19/19` Vitest tests passed), and `corepack pnpm --filter admin build` (zero-warning prod build).
- **Next Scheduled Task:** `TASK-033` — Admin Dashboard Overview & Real Time-Series Sales Trajectory Redesign (`feat/TASK-033-admin-dashboard-real-trajectory`).

---

## `2026-12-25` — `TASK-033`: Admin Dashboard Overview & Real Time-Series Sales Trajectory Redesign

- **Phase / Milestone:** `Phase H` / `Milestone M9` (`TASK-033` -> `COMPLETED`, `2/3`)
- **Branch:** `feat/TASK-033-admin-dashboard-real-trajectory` (commit `390bb11`, merged into `development` via `2c0850f` explicit `--no-ff` merge)
- **Summary of Engineering Work:**
  - Added typed `fetchSalesTrajectory(range)` (`GET /api/v1/orders/admin/analytics/trajectory/?range=7d|30d|90d`) and `fetchAdminPaymentStats()` (`GET /api/v1/payments/admin/stats/`) plus `lowStock` filter support to `AdminApiService`.
  - Replaced hardcoded `DATA_BY_RANGE` and fake `+14.2% Growth` in `SalesTrajectoryChartComponent` with real daily time-series binding, Revenue (USD) / Orders metric toggle, `7D | 30D | 90D` range selector, keyboard-navigable SVG points, honest zero-state baseline, and period-over-period delta calculation (`--` when prior baseline is zero).
  - Redesigned `StatCardComponent` and `DashboardPageComponent` in Light/Dark `@ec/ui` tokens with 4 deep-linked KPI cards (Gross Settled Revenue with KHR subtext, Orders Awaiting Fulfillment, KHQR Settled / COD Pending, Low-Stock Variants), slide-over `<app-order-drawer>` inspection, 1-click `<app-restock-modal>` triggers, and independent loading/error/retry/empty states per panel.
- **Verification:** `corepack pnpm --filter admin lint` (`tsc --noEmit` exit `0`), `corepack pnpm --filter admin test` (`10/10` files, `23/23` Vitest tests passed), and `corepack pnpm --filter admin build` (zero-warning prod build).
- **Next Scheduled Task:** `TASK-034` — Admin Product Management, Category CRUD & Inventory Ledger Redesign (`feat/TASK-034-admin-products-categories-inventory`).

---

## `2026-12-25` — `TASK-034`: Admin Product Management, Category CRUD & Inventory Ledger Redesign (Completes Milestone `M9`)

- **Phase / Milestone:** `Phase H` / `Milestone M9` (`TASK-034` -> `COMPLETED`, **Milestone `M9` COMPLETED `3/3`**)
- **Branch:** `feat/TASK-034-admin-products-categories-inventory` (commit `b1534c6`, merged into `development` via `63d9061` explicit `--no-ff` merge)
- **Summary of Engineering Work:**
  - Added `fetchAdminCategories`, `createAdminCategory`, `updateAdminCategory`, and `deleteAdminCategory` to `AdminApiService` targeting `/api/v1/catalog/admin/categories/`.
  - Replaced the read-only `/categories` view with full Create/Edit/Reorder/Toggle-Active/Safe-Delete `<ec-dialog>` Reactive Forms CRUD (surfacing `409 Conflict` protection when products are attached).
  - Decomposed the 532-line Product/Variant editor (`ProductFormComponent`) into Reactive Form cards + pure Size x Color SKU matrix generator (`sku-matrix.util.ts`), `VariantMatrixEditorComponent`, and `ProductImageManagerComponent`; redesigned `/products` table in Light/Dark `@ec/ui` tokens with inline visibility toggle and pagination.
  - Redesigned `/inventory`, audited `<app-restock-modal>` (`<ec-dialog>` with live resulting balance preview and mandatory audit note), and `/inventory/movements` with clickable order reference links (`/orders/:orderNumber`).
- **Verification:** `corepack pnpm --filter admin lint` (`tsc --noEmit` exit `0`), `corepack pnpm --filter admin test` (`13/13` files, `27/27` Vitest tests passed), and `corepack pnpm --filter admin build` (zero-warning prod build).
- **Next Scheduled Task:** `TASK-035` — Admin Order Management, Packing Slips & Payment Management Module (`/payments`) (`Milestone M10` `1/3`, branch `feat/TASK-035-admin-orders-payments-module`).

---

## `2026-12-25` — `TASK-035`: Admin Order Management, Packing Slips & Payment Management Module (`/payments`)

- **Phase / Milestone:** `Phase H` / `Milestone M10` (`TASK-035` -> `COMPLETED`, `1/3`)
- **Branch:** `feat/TASK-035-admin-orders-payments-module` (commit `7492978`, merged into `development` via `a6a3de4` explicit `--no-ff` merge)
- **Summary of Engineering Work:**
  - Added `order-state-machine.util.ts` enforcing legal `order-service` state transitions (`PENDING`, `CONFIRMED`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`).
  - Decomposed and redesigned `/orders`, `<app-order-drawer>` (`<ec-drawer>`), and `/orders/:orderNumber` in Light/Dark `@ec/ui` tokens with legal-only status transition buttons, cancellation stock-release confirmation `<ec-dialog>`, status audit history, and printable branded Packing Slip.
  - Added `fetchAdminPayments`, `fetchAdminPaymentDetail`, and `reconcileAdminPayment` to `AdminApiService` and built the new **Payment Management (`/payments`)** module (`PaymentsPageComponent` + `PaymentAuditDrawerComponent`) with KHQR/COD KPI cards, filterable payment ledger, copyable references, immutable `PaymentTransaction` audit timeline, live Bakong MD5 re-verify (`REVERIFY_KHQR`), and COD cash-collection/refund reconciliation dialogs (`MARK_COD_COLLECTED`, `MARK_REFUNDED`).
- **Verification:** `corepack pnpm --filter admin lint` (`tsc --noEmit` exit `0`), `corepack pnpm --filter admin test` (`15/15` files, `30/30` Vitest tests passed), and `corepack pnpm --filter admin build` (zero-warning prod build).
- **Next Scheduled Task:** `TASK-036` — Admin Courier & Delivery Management (`/dispatch`) & Customer Management (`/customers`) (`feat/TASK-036-admin-dispatch-customers`).


---

## `2026-12-26` — `TASK-036`: Admin Courier & Delivery Management (`/dispatch`) & Customer Management (`/customers`)

- **Phase / Milestone:** `Phase H` / `Milestone M10` (`TASK-036` -> `COMPLETED`; `M10` `2/3`)
- **Task Branch:** `feat/TASK-036-admin-dispatch-customers` (commit `f10728a`, merged into `development` via `b565cb8`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Wired real persisted Courier CRUD (`GET/POST/PATCH/DELETE /api/v1/orders/admin/couriers/`), real shipment assignment (`POST /api/v1/orders/admin/shipments/:trackingNumber/assign/`), and paginated Customer directory (`GET /api/v1/users/admin/customers/`) methods into `AdminApiService`.
  - Redesigned `/dispatch` (`DispatchPageComponent`, `FleetDispatchMapComponent`, `CourierFormDialogComponent`, `CourierTelemetryDrawerComponent`): removed hardcoded `INITIAL_COURIERS`, random GPS jitter intervals, and swallowed API errors; added Light/Dark Leaflet tile synchronization (`ThemeService`), real persisted courier create/edit dialogs, shipment assignment drawer with explicit `ToastService` error reporting (no false UI mutations on failure), and full 4-state UI handling.
  - Redesigned `/customers` (`CustomersPageComponent`, `CustomerDetailDrawerComponent`): replaced order-derived aggregation with real server-paginated `user-service` customer queries (`search`, `is_active`, Cambodia `city_province` filters) and a slide-over Customer Detail Drawer displaying contact info, Telegram handle, saved Cambodia addresses, and live order history with retryable error handling.
- **Verification:** `corepack pnpm --filter admin lint` (`tsc --noEmit` -> `exit 0`), `corepack pnpm --filter admin test` (`17/17` test files, `34/34` Vitest tests passed including `dispatch-page.spec.ts` and `customers-page.spec.ts`), and `corepack pnpm --filter admin build` (zero-warning prod bundle) all passed.
- **Next Scheduled Task:** `TASK-037` — Admin Reports & Analytics (`/reports`), Settings (`/settings`) & User/Role Management (`/users`).


---

## `2026-12-26` — `TASK-037`: Admin Reports & Analytics (`/reports`), Settings (`/settings`) & User/Role Management (`/users`) (`Milestone M10 COMPLETED`)

- **Phase / Milestone:** `Phase H` / `Milestone M10` (`TASK-037` -> `COMPLETED`; **Milestone `M10` COMPLETED `3/3`**, completing Phase H Admin Dashboard Redesign across all 12 real-API modules)
- **Task Branch:** `feat/TASK-037-admin-reports-settings-users` (commit `b72a447`, merged into `development` via `e269c79`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Wired `AdminApiService` methods for `GET /api/v1/orders/admin/analytics/breakdown/`, `GET /api/v1/inventory/admin/valuation/`, `GET/PATCH /api/v1/orders/admin/shipping-methods/`, `GET/PATCH /api/v1/users/me/`, `POST /api/v1/auth/password/change/`, 5-service readiness probes, `GET/POST /api/v1/users/admin/staff/`, and `PATCH /api/v1/users/admin/users/:id/role/`.
  - Built **Reports & Analytics (`/reports`)** (`reports-page.ts`, `reports-csv.util.ts`) with `7d|30d|90d|all` range switching, KHQR vs COD breakdown, Cambodia province demand table, Top Selling SKUs, Inventory Valuation by department, and RFC 4180 formula-safe UTF-8 CSV export.
  - Built **Settings (`/settings`)** (`settings-page.ts`, `shipping-method-dialog.ts`) with editable Cambodia `ShippingMethod` tiers, verified store/currency/tax/TTL rules display, live 5-service readiness diagnostic matrix, and staff profile/password/theme controls.
  - Built **User & Role Management (`/users`)** (`users-page.ts`, `staff-account-dialog.ts`) with paginated staff/rider directory, superuser-gated creation & role editor dialogs, and self-demotion/self-deactivation lockout protection.
  - Replaced all 3 remaining placeholder routes in `apps/admin/src/app/app.routes.ts`.
- **Verification:** `corepack pnpm --filter admin lint` (`tsc --noEmit` -> `exit 0`), `corepack pnpm --filter admin test` (`20/20` test files, `39/39` Vitest tests passed including `reports-page.spec.ts`, `settings-page.spec.ts`, and `users-page.spec.ts`), and `corepack pnpm --filter admin build` (zero-warning prod bundle) all passed.
- **Next Scheduled Task:** `TASK-038` — Backend Unit, API, Security & 50-Worker Concurrency QA (`Milestone M11`).


---

## `2026-12-26` — `TASK-038`: Backend Unit, API, Security & 50-Worker Concurrency QA (`Milestone M11 COMPLETED`)

- **Phase / Milestone:** `Phase I` / `Milestone M11` (`TASK-038` -> `COMPLETED`; **Milestone `M11` COMPLETED `1/1`**)
- **Task Branch:** `feat/TASK-038-backend-security-concurrency-qa` (commit `b610c24`, merged into `development` via `7477eb4`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Added targeted QA coverage suites in `packages/py-common/tests/test_qa_coverage.py`, `backend/services/product-service/tests/test_qa_coverage.py` (including the 50-worker last-SKU concurrency stress test asserting exactly 1 winner, 49 `INSUFFICIENT_STOCK` rejections, and 0 negative stock), and `backend/services/payment-service/tests/test_qa_coverage.py`.
  - Upgraded `scripts/run_all_tests.py` to execute `packages/py-common` + all 5 microservices with `--cov --min-cov 85` enforcement.
  - Updated all 4 E2E gateway verification scripts (`verify_e2e_pipeline.py`, `verify_security_hardening.py`, `verify_admin_pipeline.py`, `verify_delivery_pipeline.py`) to match hardened auth/OAuth/logout revocation, authoritative price-tampering protection, dev `sandbox-confirm/`, Mailpit inbox checks, public tracking PII masking, authenticated rider GPS updates, and all 12 Admin API surfaces.
- **Verification:** `scripts/run_all_tests.py --cov --min-cov 85` passed `100%` (`171` passing tests, `0` failed): `py-common` `87.45%`, `user-service` `88.57%`, `product-service` `87.58%`, `order-service` `85.04%`, `payment-service` `87.43%`, `notification-service` `85.20%`; `py_compile` passed across all 5 scripts. *(Docker Desktop daemon was stopped on host; live Compose gateway E2E execution & 4 Postgres-only row-lock skips are ready to run once Docker Desktop is started.)*
- **Next Scheduled Task:** `TASK-039` — Frontend Vitest Suites, Multi-Viewport Responsive & Light/Dark WCAG 2.2 AA QA (`Milestone M12`).


---

## `2026-12-26` — `TASK-039`: Frontend Vitest Suites, Multi-Viewport Responsive & Light/Dark WCAG 2.2 AA QA (`Milestone M12 COMPLETED`)

- **Phase / Milestone:** `Phase I` / `Milestone M12` (`TASK-039` -> `COMPLETED`; **Milestone `M12` COMPLETED `1/1`**, completing Phase I Full-Stack QA)
- **Task Branch:** `feat/TASK-039-frontend-vitest-responsive-wcag-qa` (commit `4ef1cbe`, merged into `development` via `4c9ab84`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Verified full frontend lint, test, and production build across `apps/web` (`12/12` files, `44/44` Vitest tests, zero-warning build) and `apps/admin` (`20/20` files, `39/39` Vitest tests, zero-warning build) -> **`83/83` tests passing**.
  - Mathematically verified all `28/28` Light & Dark semantic token pairs in `packages/ui/styles/tokens.css` against WCAG 2.2 AA (`>= 4.5:1` normal text) with `0` failures.
  - Executed live browser multi-viewport (`390x844`, `768x1024`, `1280x800`, `1440x900`) and Light/Dark verification across `http://127.0.0.1:4200` and `http://127.0.0.1:4201`, confirming `0` horizontal overflow, `0` uncaught JS/Angular runtime errors, working Light/Dark theme toggles, mobile nav & predictive search drawers, empty Admin login credentials, and fail-closed `adminGuard` redirects.
  - Fixed a 1px vertical scrollbar artifact on `<ec-tabs>` (`packages/ui/src/components/tabs/tabs.component.ts`) discovered during mobile dark-mode screenshot inspection and published `docs/qa/FRONTEND_QA_REPORT.md`.
- **Next Scheduled Task:** `TASK-040` — Kubernetes Kustomize Base & Multi-Environment Overlays (`Phase J` / `Milestone M13`).


---

## `2026-12-26` — `TASK-040`: Kubernetes Kustomize Base & Multi-Environment Overlays (`Milestone M13 COMPLETED`)

- **Phase / Milestone:** `Phase J` / `Milestone M13` (`TASK-040` -> `COMPLETED`; **Milestone `M13` COMPLETED `1/1`**)
- **Task Branch:** `feat/TASK-040-k8s-kustomize-base-overlays` (commit `c41e360`, merged into `development` via `5b5ab85`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Authored complete native Kustomize manifests under `infrastructure/kubernetes/base/` (`namespace.yaml`, `services-config`, CoreDNS-parameterized `gateway-nginx-template`, `postgres-init-script`, PVC-backed `postgres` `10Gi` & `redis` `2Gi` StatefulSets, 5-service pre-rollout `db-migrations` Job, non-root Deployments for all 5 APIs + 4 routed Celery workers + Celery Beat + Gateway + `web`/`admin` SPAs with `startup`/`liveness`/`readiness` probes, ClusterIP/Headless Services, 4 HPAs, 5 zero-trust NetworkPolicies, and fixed TLS `platform-ingress` without `rewrite-target: /`).
  - Added `overlays/dev`, `overlays/staging`, and `overlays/prod` (including `PodDisruptionBudgets`, `minReplicas: 2`, and strict `PAYMENT_SANDBOX_ENABLED=False` in staging/prod).
- **Verification:** `kubectl kustomize` (`Kustomize v5.8.1`) + YAML schema & security invariant checks passed across `base` (`40` resources), `dev` (`40`), `staging` (`40`), and `prod` (`44` resources) with zero plaintext `Secret` manifests.
- **Next Scheduled Task:** `TASK-041` — Prometheus Metrics, Grafana Dashboards & Postgres Backup Automation (`Milestone M14`).


---

## `2026-12-26` — `TASK-041`: Prometheus Metrics, Grafana Dashboards & Postgres Backup Automation (`Milestone M14 COMPLETED`)

- **Phase / Milestone:** `Phase J` / `Milestone M14` (`TASK-041` -> `COMPLETED`; **Milestone `M14` COMPLETED `1/1`**)
- **Task Branch:** `feat/TASK-041-monitoring-grafana-pg-backups` (commit `a7af7b4`, merged into `development` via `8caf4cf`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Hardened `infrastructure/monitoring/` with PVC-backed Prometheus (`5Gi` TSDB, `15d` retention, `v2.55.1`, scraping all 5 Django `/metrics` targets) and Grafana (`2Gi` PVC, `11.4.0`, secret-injected `GF_SECURITY_ADMIN_PASSWORD`, auto-provisioned Prometheus datasource, and a 6-panel E-Commerce Operations JSON dashboard ConfigMap), plus `infrastructure/monitoring/kustomization.yaml`.
  - Created `scripts/backup_postgres.sh` (logical `pg_dump --format=custom` across all 5 databases + `SHA256SUMS` + retention pruning), `scripts/restore_postgres.sh` (SHA-256 verification + `pg_restore --clean --if-exists`), and PVC-backed Kubernetes daily `postgres-daily-backup` `CronJob` (`0 2 * * *` UTC) wired into `infrastructure/kubernetes/base/kustomization.yaml`.
- **Verification:** `kubectl kustomize infrastructure/monitoring` (`9` resources), `kubectl kustomize` across `base` (`42`), `dev` (`42`), `staging` (`42`), and `prod` (`46` resources), Grafana JSON schema validation, and backup/restore script invariant checks all passed.
- **Next Scheduled Task:** `TASK-042` — GitHub Actions Full-Stack CI/CD, GHCR Publishing & Operations Runbook (`Milestone M15` — final task).


---

## `2026-12-26` — `TASK-042`: GitHub Actions Full-Stack CI/CD, GHCR Publishing & Operations Runbook (`Milestone M15` & `42/42` Roadmap COMPLETED)

- **Phase / Milestone:** `Phase J` / `Milestone M15` (`TASK-042` -> `COMPLETED`; **15 / 15 Milestones & 42 / 42 Tasks COMPLETED `100%`**)
- **Task Branch:** `feat/TASK-042-github-actions-cicd-runbook` (commit `2916742`, merged into `development` via `7d4e73b`, then deleted locally and on `origin`)
- **Summary of Engineering Work:**
  - Removed partial legacy workflows (`backend-tests.yml`, `build-images.yml`) and replaced them with `.github/workflows/ci-backend.yml` (Postgres 16 + Redis 7, `ruff`, `manage.py check`, `makemigrations --check`, `run_all_tests.py --cov --min-cov 85`), `ci-frontend.yml` (`corepack pnpm turbo run lint test build`), `ci-infra.yml` (Compose dev/prod config, Kustomize + `kubeconform`, 8-image Buildx + Trivy scan), and `cd-publish-deploy.yml` (GHCR SHA-tagged publishing, staging auto-deploy on `development`, and manual-approval `environment: production` rollout on `main`).
  - Authored `docs/OPERATIONS_RUNBOOK.md` covering service topology, secret generation/rotation, Docker Compose, Kustomize deploy/rollback, Prometheus/Grafana observability, PostgreSQL 16 backup/restore drills, and incident triage playbooks.
- **Verification:** Workflow YAML validation across all 4 files, production manual-approval gate assertion, all 5 Kustomize targets (`base`, `dev`, `staging`, `prod`, `monitoring`), and all 5 microservice `manage.py check` + `makemigrations --check --dry-run` checks passed (`ALL_TASK042_CI_DRY_RUNS_PASSED`).
- **Next Action:** Present Release Report and await explicit stakeholder approval before merging `development` into protected `main`.
