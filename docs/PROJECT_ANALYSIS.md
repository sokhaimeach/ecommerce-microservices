# Phase 1: Project Discovery & Comprehensive Analysis

**Project:** Clothes™ E-Commerce Platform (`ec-monorepo`)  
**Domain:** Direct-to-Consumer (D2C) Minimalist Apparel, Footwear & Accessories (Cambodia Market)  
**Date:** 2026-12-20  
**Status:** Discovery Complete — Pending Architecture & Roadmap Approval

---

## 1. Repository Inspection & Current Baseline

An exhaustive audit of the repository confirms this is **an existing, active polyglot monorepo** mid-transition from an academic prototype to a distributed microservices platform, rather than an empty greenfield workspace.

### 1.1 Current Monorepo Topology
- **Frontend Workspace (`pnpm` + Turborepo):**
  - `apps/web`: Customer-facing storefront built with **Angular 21.2** (100% standalone components, Angular Signals) and **Tailwind CSS v4** (`:4200`).
  - `apps/admin`: Operations & fulfillment dashboard built with **Angular 21.2** and **Tailwind CSS v4** in an AdminLTE-inspired collapsible sidebar shell (`:4201`).
  - `packages/types` (`@ec/types`): Shared TypeScript interfaces used across `apps/web` (30 files) and `apps/admin` (13 files).
  - `packages/typescript-config`: Base `tsconfig` package (currently underutilized by `apps/*`).
- **Backend Microservices (`backend/services/*`, Python 3.12+ / Django 6.1 / DRF 3.15+):**
  - `user-service` (`:8001`, `user_db`): Custom `User`, JWT issuing, Google OAuth2 endpoint, `CustomerAddress`.
  - `product-service` (`:8002`, `product_db`): `Category`, `Product`, `ProductVariant`, `ProductImage`, `StockMovement`, `StockReservation`.
  - `order-service` (`:8003`, `order_db`): `Cart`, `CartItem`, `ShippingMethod`, `Order`, `OrderItem`, `OrderStatusHistory`, `DeliveryShipment`, `DeliveryTimelineEvent`.
  - `payment-service` (`:8004`, `payment_db`): `Payment`, `PaymentTransaction`, pure-Python EMVCo Bakong KHQR payload & CRC16 generator.
  - `notification-service` (`:8005`, `notification_db`): `Notification` persistence model (dispatch currently stubbed).
- **API Gateway & Shared Backend Code:**
  - `backend/api-gateway/nginx.conf`: Nginx reverse proxy routing `/api/v1/*`, rate-limiting requests, blocking `/internal/*` externally, and scrubbing internal headers.
  - `packages/py-common`: Intended shared Python library (`auth.py`, `permissions.py`, `khqr.py`, `responses.py`) — **currently unused (zero imports)**, with code copy-pasted across services.
  - `backend/ecommerce-django-backend/`: Legacy pre-extraction single-SQLite Django monolith retained with migration handoff notes.
- **Infrastructure & CI/CD:**
  - `infrastructure/docker/docker-compose.yml` & `infrastructure/postgres/init/01-init-databases.sql`: Local 7-container topology (`postgres:16-alpine`, 5 Django services, Nginx gateway).
  - `infrastructure/kubernetes/**` & `infrastructure/monitoring/**`: Starter Kubernetes manifests (Deployments, Services, ConfigMap, Secrets, Ingress) plus Prometheus & Grafana manifests.
  - `.github/workflows/`: `backend-tests.yml` (pytest matrix on SQLite) and `build-images.yml` (Docker build check without registry push or deployment).

### 1.2 Git Working Tree & Branch Findings
- **Active Branch:** `main` (`remotes/origin/main` -> `https://github.com/sokhaimeach/ecommerce-microservices.git`), 2 commits (`9f30c8b`, `21d63ea`).
- **Governance Mismatch:** `contribution.md` specifies `development` as the mandatory integration branch and forbids commits to `main`, yet `development` does not exist in Git yet.
- **Uncommitted Work Present:** 19 modified files and 8 untracked paths exist in `apps/web`, `apps/admin`, and `docs/frontend-architecture-analysis.md` (implementing Angular development fixture fallbacks, AdminLTE shell navigation, and read-only Categories/Customers admin views). Per **Rule 6**, all uncommitted work must be preserved, audited, and cleanly integrated onto a proper branch before feature engineering proceeds.

### 1.3 Gap Summary Between Current State and Production Readiness
While the functional skeleton and visual UX are well-developed, the audit uncovered **critical gaps preventing production deployment**:
1. **Security Defects:** Unverified email fallback in `POST /api/v1/auth/google/` allowing zero-click account takeover; `is_staff` writable on `PATCH /api/v1/users/me/` allowing privilege escalation; unauthenticated `POST /api/v1/payments/<id>/verify/` & frontend `"Simulate Bakong Pay"` button exposed in production; client-supplied `unit_price` trusted during checkout; `X-Skip-Stock-Reservation` header accepted from external clients; hardcoded admin credentials pre-filled in `admin-login-page.ts`; plaintext secrets committed in `infrastructure/kubernetes/secrets/services-secrets.yaml`.
2. **Missing Background Worker Infrastructure:** Zero Celery, Redis, or RabbitMQ components exist. Expired 15-minute `StockReservation` records are never released (permanently leaking inventory), notifications are simulated no-ops, and inter-service HTTP callbacks fail silently without retry.
3. **Frontend-to-Backend Disconnects:** Storefront `/profile` tabs (Personal Info, Address Book, Order History, Password Security) and Shopping Cart operate exclusively on `localStorage` instead of calling existing backend APIs; Admin Sales Trajectory chart and Fleet Dispatch couriers use hardcoded client-side mock arrays.
4. **Broken Kubernetes & DevOps Runtime:** All Dockerfiles run single-threaded `manage.py runserver` as `root`; Kubernetes `gateway` fails to mount `nginx.conf`; Kubernetes `postgres` has no `PersistentVolumeClaim` or database init script; `Ingress` rewrites all `/api/v1/*` paths to `/`; Prometheus scrapes `/metrics` endpoints that return `404`.

---

## 2. Project Objectives

1. **Business Objective:** Deliver a reliable, localized D2C e-commerce platform for **Clothes™ Apparel Co.** tailored to Cambodian shoppers—supporting dual-currency (`USD` / `KHR` at `1 USD = 4,100 KHR`), NBC Bakong KHQR instant bank payments, Cash on Delivery (COD), and Cambodia-specific doorstep fulfillment (Phnom Penh Khans/Sangkats + 25 Provinces) with live courier tracking.
2. **Engineering Objective:** Transform the existing Angular 21 + Django 6.1 microservices codebase into a **secure, consistent, observable, and production-oriented system** by closing security vulnerabilities, establishing asynchronous background processing (Celery + Redis), completing real API integrations across Storefront and Admin, hardening Docker/Kubernetes deployments, and automating full-stack CI/CD.

---

## 3. Business Requirements

- **Brand & Merchandising Taxonomy:**
  - **4 Audience Pillars:** Men (`men`), Women (`women`), Unisex (`unisex`), Kids & Youth (`kids`).
  - **3 Core Departments:** Apparel (`clothes`), Footwear (`shoes`), Accessories (`accessories`), organized into subcategories (`tops`, `hoodies`, `jackets`, `pants`, `shorts`, `footwear`, `bags`, `headwear`, `socks`) with fabric/GSM metadata and SKU-level size/color variants.
- **Currency & Pricing Rules:**
  - Base catalog prices stored and calculated authoritatively on the server in **USD (`Decimal(10, 2)`)**.
  - Automatic **KHR (`៛`)** equivalent calculated deterministically at checkout and invoicing (`total_khr = round(total_usd * 4100)`), configurable via environment/settings.
  - Tax calculation governed strictly by server configuration (`DEFAULT_TAX_RATE`, reconciled consistently between storefront estimate and backend order snapshot).
- **Cambodia Localization & Shipping Rules:**
  - Structured Cambodia address capture: `city_province` (Phnom Penh + 24 provinces), `khan_district`, `sangkat_commune`, `street_address`, `landmark`, Cambodian phone validation (`0xx` / `+855`), and optional Telegram `@username` for rider coordination.
  - Three shipping tiers stored in `order_db` (`ShippingMethod`):
    1. **Phnom Penh Express (`phnom_penh_express`):** `$2.50` (1–3 hours same-day rider).
    2. **Phnom Penh Standard (`phnom_penh_standard`):** `$1.50`, **free for orders with subtotal ≥ `$100.00`** (same/next-day doorstep).
    3. **Provincial Delivery (`provincial`):** `$3.50` (24–48 hours via inter-province logistics partner).
- **Payment Rules:**
  - **NBC Bakong KHQR:** Dynamic EMVCo QR code generated with exact order USD/KHR total and bill number (`order_number`), verified server-side against Bakong's MD5 transaction check / authenticated webhook before transitioning `payment_status -> PAID`.
  - **Cash on Delivery (COD):** Order enters fulfillment immediately (`payment_status = UNPAID`, `status = CONFIRMED/PROCESSING`), collected upon physical delivery and reconciled to `PAID` on delivery confirmation.
  - **Card Payments:** Must either integrate a PCI-compliant hosted checkout/tokenization flow or be disabled in production (raw 16-digit PAN collection in Angular memory is prohibited).

---

## 4. End-to-End Workflows

### 4.1 Customer Workflows
1. **Discovery & Product Selection:** Browse editorial home rack or `/catalog` -> filter by audience, department, subcategory, search query, or price sort -> inspect PDP (`/products/:slug`) with live variant stock per color/size -> add SKU variant to Bag or Wishlist.
2. **Authentication & Profile Management:** Register with email/password or sign in via Google OAuth 2.0 Authorization Code flow -> manage personal profile, default Cambodia delivery addresses, password security, and view paginated server-backed order history under `/profile`.
3. **Cart & Checkout:** Review selected items in `/cart` (synced with server cart for authenticated users and session-keyed for guests; merged upon login) -> proceed to `/checkout` -> select saved Cambodia address or enter new address -> choose shipping method -> select Bakong KHQR or COD -> server validates active variants, fetches authoritative prices from `product-service`, reserves stock atomically (15-min TTL), and creates immutable `Order` snapshot.
4. **Payment & Receipt:**
   - *KHQR Path:* `payment-service` creates `Payment` + EMVCo KHQR payload -> customer scans QR in ABA/Wing/ACLEDA mobile app -> frontend polls payment status while backend verifies transaction -> on confirmation, payment marks `COMPLETED`, order advances to `PAID`/`PROCESSING`, stock reservation confirms (`PURCHASE`), shipment dispatches, and email/Telegram receipt queues via Celery -> customer views/downloads invoice (`/invoice/:orderNumber`).
   - *Abandoned KHQR Path:* If unpaid after 15 minutes, Celery Beat expires `StockReservation`, restores SKU inventory, and cancels stale payment/order intent.
   - *COD Path:* Shipment record created immediately (`PACKED`), confirmation notification queued, customer redirected to printable invoice and tracking link.
5. **Post-Purchase Delivery Tracking:** Customer opens `/tracking/:trackingNumber` -> views redacted shipment status timeline, estimated arrival, courier contact, and live Leaflet route map without exposing full residential PII to unauthenticated scrapers.

### 4.2 Admin & Courier Workflows
1. **Operations Overview (`/`):** Staff signs in via `/login` (`is_staff=True`) -> monitors real-time revenue, paid/pending order counts, time-series sales trajectory (7D/30D/90D), recent orders, and low-stock SKU alerts (`stock <= threshold`).
2. **Catalog & Category Management (`/products`, `/categories`):** Create/update products, manage multi-variant SKU matrices (size, color, hex swatch, price override, initial stock), upload/attach product imagery, toggle active/featured flags, and manage category taxonomy.
3. **Inventory Control (`/inventory`, `/inventory/movements`):** Perform audited stock restocks, returns, and manual adjustments (`select_for_update`) with mandatory reason notes; inspect immutable `StockMovement` ledger by SKU and reference ID.
4. **Order Fulfillment & Fleet Dispatch (`/orders`, `/dispatch`, `/rider/:trackingNumber`):** Inspect order queue -> advance order through validated state transitions (`PENDING -> CONFIRMED -> PROCESSING -> SHIPPED -> DELIVERED` or `CANCELLED` with automatic stock release) -> assign order to an authenticated courier -> courier broadcasts live GPS coordinates and marks delivery complete (reconciling COD collection if applicable).

---

## 5. User Roles and Permissions Matrix

| Role | Identity Claim | Allowed Capabilities | Explicitly Denied |
| :--- | :--- | :--- | :--- |
| **Guest Shopper** | Anonymous + `X-Session-Key` / `guest_access_token` | Read active catalog/categories/stock; manage session cart; guest or prompt-login checkout; view own order/invoice via cryptographic `guest_access_token`; view masked parcel tracking by `tracking_number`. | Accessing other customers' orders/addresses, admin APIs, rider telemetry mutation, or notification logs. |
| **Registered Customer** | Valid Access JWT (`is_staff=False`) | All guest capabilities + `/users/me/` profile update (non-privileged fields only), CRUD own `CustomerAddress` book, view own order history, save member cart/wishlist, change own password. | Modifying `is_staff`/`is_superuser`, viewing `/users/<other_id>/`, accessing `/admin/*` or `/internal/*`. |
| **Delivery Rider / Courier** | Valid Access JWT (`role='rider'` or signed shipment dispatch token) | Read assigned shipments; update GPS telemetry (`current_lat`, `current_lng`, `heading`, `speed`) and delivery progression (`PICKED_UP`, `OUT_FOR_DELIVERY`, `DELIVERED`, `FAILED_ATTEMPT`) for assigned `tracking_number`. | Accessing catalog/inventory admin, financial KPIs, or unassigned customer records. |
| **Operations Staff (`is_staff`)** | Valid Access JWT (`is_staff=True`) | Access `apps/admin`; manage catalog, categories, inventory adjustments, order status transitions, courier dispatch, and view customer directory & dashboard analytics. | Modifying superuser/staff privileges of other administrators or bypassing audit logs. |
| **Superuser (`is_superuser`)** | Valid Access JWT (`is_superuser=True`) | Full operational + staff role assignment and system configuration management. | Direct unlogged mutation of immutable financial/stock ledgers. |
| **Internal Microservice** | `X-Internal-Service-Key` (cluster-internal network only) | Call `/internal/*` endpoints (stock reserve/confirm/release, internal order paid transition, internal notification enqueue). Blocked at Nginx edge (`403`). | External internet ingress. |

---

## 6. Module Scope Evaluation

Per engineering principles (*"Do not automatically implement every module. Determine which modules are necessary from the actual requirements"*), every candidate e-commerce module has been evaluated against Clothes™ business requirements and the existing codebase:

| Module | Scope Decision | Justification & Current State |
| :--- | :--- | :--- |
| **User Authentication & Google OAuth** | **MVP — Harden** | Implemented in `user-service` & both Angular apps, but requires critical security fixes (Google auth bypass, refresh token rotation/use, logout revocation). |
| **Customer Profile & Address Management** | **MVP — Complete Integration** | Backend APIs exist (`user-service`), UI tabs exist (`apps/web/src/app/features/profile/*`), but UI is currently stubbed to `localStorage`. Must wire end-to-end + add password change endpoint. |
| **Product Catalog, Categories & Variants** | **MVP — Harden & Complete** | Implemented in `product-service`, `apps/web`, and `apps/admin`. Needs server-side pagination support in storefront and admin category CRUD. |
| **Inventory & Stock Reservations** | **MVP — Harden + Worker** | Core competitive requirement. Exists in `product-service`, but requires row-lock hardening on release/confirm and Celery Beat task to expire stale 15-min reservations. |
| **Shopping Cart** | **MVP — Unify** | Exists in `order-service` (`/api/v1/cart/`) and `apps/web` (`localStorage`). Must synchronize cart validation with server stock/prices and support guest-to-member cart merge. |
| **Wishlist** | **MVP (Lightweight)** | Exists in `apps/web`. Fix `variantId`/SKU retention bug when moving items to cart; keep client-persisted with live catalog hydration (no separate microservice needed). |
| **Checkout & Cambodia Shipping** | **MVP — Critical Fix** | Core revenue flow. Must enforce server-authoritative pricing & shipping calculation in `order-service` instead of trusting client JSON prices. |
| **Payment Integration (Bakong KHQR & COD)** | **MVP — Harden** | Essential for Cambodia market. Keep KHQR + COD; implement real Bakong MD5 verification client + strict dev-only sandbox toggle; remove raw card PAN form unless external hosted gateway is added. |
| **Order Management & Invoicing** | **MVP — Harden** | Implemented across `order-service`, `apps/web`, `apps/admin`. Needs strict state-machine transition rules, stock release on cancel, and fix for `orders-storage.ts` wrong-invoice fallback bug. |
| **Order Fulfillment & Live Delivery Tracking** | **MVP — Harden** | Already built with Cambodia coordinates & Leaflet/OSRM maps. Needs authenticated courier telemetry (`PATCH .../location/`), PII masking on public tracking, and persistent courier assignment in `order-service` replacing hardcoded admin mock couriers. |
| **Transactional Notifications** | **MVP — Implement Real Dispatch** | `notification-service` currently fakes delivery. Must implement real Celery-backed SMTP email + Telegram Bot API dispatch with retries. |
| **Reporting & Admin Analytics** | **MVP — Replace Mock Chart** | `apps/admin` KPI endpoint exists, but `SalesTrajectoryChartComponent` uses hardcoded fake arrays. Add real time-series aggregation endpoint in `order-service`. |
| **Admin Customer Directory** | **MVP — Proper Endpoint** | `apps/admin/features/customers` currently downloads 500 orders client-side to infer customers. Add paginated staff-only customer list endpoint in `user-service` + order summary join. |
| **Promotions / Discount Coupons** | **Phase 2 (Deferred)** | Not present in backend or Clothes™ minimalist luxury spec. Avoid premature complexity during security/infrastructure stabilization; design `Order.discount_amount` hook for clean future extension. |
| **Customer Reviews & Star Ratings** | **Phase 2 (Deferred)** | Explicitly stripped in prior UI cleanup (`2026-11-22-ui-slop-cleanup-design.md`) to avoid fake ratings; homepage uses curated editorial testimonials. Defer verified-buyer reviews until post-launch. |

---

## 7. Functional Requirements (FR)

- **FR-01 (Identity & Auth):** Users shall register and authenticate via email/password or verified Google OAuth 2.0 Authorization Code flow, receiving short-lived Access JWTs (`15m–60m`) and rotatable Refresh tokens (`7d`).
- **FR-02 (Staff & Rider RBAC):** Admin endpoints shall require verified `is_staff=True` claims; rider location updates shall require authenticated courier credentials or a signed per-shipment dispatch token.
- **FR-03 (Profile & Cambodia Addresses):** Authenticated customers shall view/update their profile (`first_name`, `last_name`, `phone`, `telegram`), change their password, manage multiple Cambodia addresses with single-default enforcement, and view paginated server-side order history.
- **FR-04 (Catalog Discovery):** Shoppers shall browse, search, filter (audience, department, category, subcategory), and sort active products with paginated responses, variant stock availability, and fabric specifications.
- **FR-05 (Authoritative Checkout):** Upon checkout, `order-service` shall query `product-service` to verify every SKU variant is active, fetch authoritative `unit_price`, reserve stock atomically (`15m` TTL), compute shipping (including free `phnom_penh_standard` ≥ `$100.00`) and tax, and persist an immutable USD/KHR `Order` snapshot.
- **FR-06 (KHQR & COD Payments):** `payment-service` shall fetch authoritative order totals from `order-service`, generate valid EMVCo Bakong KHQR payloads, verify payment completion via Bakong API or authenticated webhook, and trigger idempotent order confirmation.
- **FR-07 (Reservation Expiry & Order Cancellation):** A scheduled background job shall release unconfirmed `StockReservation` records past `expires_at` every 60 seconds; cancelling an unpaid or processing order shall atomically release/restore its reserved stock.
- **FR-08 (Fulfillment & Delivery Tracking):** Confirmed COD and paid KHQR orders shall automatically generate a `DeliveryShipment` with Cambodia district/province coordinates and timeline events, supporting real courier assignment and GPS tracking.
- **FR-09 (Asynchronous Notifications):** Order confirmation, payment receipt, and shipment status updates shall be dispatched asynchronously via SMTP email and Telegram Bot API with automatic exponential backoff retries and delivery status logging.
- **FR-10 (Admin Operations):** Staff users shall manage products/variants/categories, adjust inventory with audit notes, transition order statuses within valid state-machine rules, assign deliveries, and view real database-backed KPI and time-series revenue charts.

---

## 8. Non-Functional, Security, Performance & Scalability Requirements

### 8.1 Security Requirements (SEC)
- **SEC-01:** Zero hardcoded credentials, JWT secrets, or fallback dev secrets in application code, Angular components, or committed Kubernetes manifests.
- **SEC-02:** Strict server-side trust boundary — client requests never dictate item prices, tax rates, payment amounts, `is_staff` flags, or stock-reservation bypass headers.
- **SEC-03:** Google OAuth must validate authorization codes or ID tokens cryptographically (including `aud == GOOGLE_CLIENT_ID` and `email_verified == True`); raw email-only login payloads must be rejected with `400`.
- **SEC-04:** Internal service endpoints (`/internal/*`) must be unreachable from public networks (Nginx `403` + Docker internal-only port exposure + Kubernetes `NetworkPolicy`) and authenticated via rotated `X-Internal-Service-Key` or mTLS/service tokens.
- **SEC-05:** Public parcel tracking (`/api/v1/orders/tracking/<tracking_number>/`) must look up strictly by `tracking_number` (not sequential/guessable identifiers) and mask sensitive recipient PII (phone digits & street number) unless accompanied by owner JWT or `guest_access_token`.
- **SEC-06:** Strict CORS allowlisting per environment (`CORS_ALLOWED_ORIGINS`), `DJANGO_DEBUG=False` in all non-local builds, non-root container execution, CSRF/XSS security headers, and rate limiting on auth, checkout, and payment verification endpoints.

### 8.2 Performance & Scalability Requirements (PERF)
- **PERF-01 (API Latency):** Read endpoints (`/catalog/products/`, `/catalog/categories/`, `/inventory/<id>/`) target `p95 < 150ms` via composite B-Tree indexes, `prefetch_related('variants', 'images')`, and Redis caching (`60s–300s` TTL with write invalidation).
- **PERF-02 (Write Latency & Decoupling):** Checkout and payment confirmation endpoints target `p95 < 400ms` by offloading SMTP, Telegram, and secondary reconciliation work to Celery workers.
- **PERF-03 (Concurrency Correctness):** Zero negative stock (`CheckConstraint(stock >= 0)`) and zero lost updates under 50+ concurrent checkouts for the last SKU unit, guaranteed by deterministic variant lock ordering + `SELECT ... FOR UPDATE`.
- **PERF-04 (Horizontal Scalability):** All Django API pods (`gunicorn` multi-worker) and Nginx gateway pods remain 100% stateless, scaling horizontally via Kubernetes `HorizontalPodAutoscaler` (`2–6` replicas) independent of Celery worker scaling.

### 8.3 Reliability, Maintainability & Observability Requirements (OPS)
- **OPS-01 (Idempotency & Eventual Consistency):** Every internal mutation and Celery task must be idempotent (keyed by `order_id`, `reservation_id`, or `idempotency_key`), backed by an Outbox / retry mechanism so transient container restarts never strand paid orders.
- **OPS-02 (Observability):** Structured JSON request/task logging with `X-Request-ID` correlation across gateway, microservices, and Celery tasks; `/health/live` and `/health/ready` probes checking DB/Redis connectivity; internal `/metrics` scraped by Prometheus and visualized in provisioned Grafana dashboards.
- **OPS-03 (Data Durability):** Persistent storage (`PersistentVolumeClaim`) and automated logical `pg_dump` backup/restore procedures for all 5 PostgreSQL databases.

---

## 9. External Integrations

| Integration | Purpose | Protocol & Failure Handling |
| :--- | :--- | :--- |
| **NBC Bakong Open API** (`api-bakong.nbc.gov.kh`) | Verify KHQR MD5 payment settlement (`check_transaction_by_md5`) | HTTPS REST (`payment-service` only) with `BAKONG_API_TOKEN`, 5s timeout, circuit-breaker/retry in Celery reconciliation task, and strict dev-only mock adapter when offline. |
| **Google OAuth 2.0** (`oauth2.googleapis.com`) | Customer social sign-in | Server-side Authorization Code exchange in `user-service`; strict `redirect_uri` & `aud` verification. |
| **SMTP Mail Provider** (e.g., SendGrid / Gmail SMTP / Mailpit in dev) | Order confirmations, invoices, shipping alerts | Async dispatch from `notification-service` Celery worker; Mailpit container in local Docker Compose for zero-cost local verification. |
| **Telegram Bot API** (`api.telegram.org`) | Instant customer & ops order notifications (widely used in Cambodia) | Async HTTPS POST from `notification-service` Celery worker with rate-limit/429 retry handling. |
| **OpenStreetMap / OSRM** | Delivery map tiles & road route polyline rendering | Leaflet client tile rendering; OSRM route geometry with straight-line polyline graceful fallback on timeout. |
| **GitHub Container Registry (`ghcr.io`)** | Versioned Docker image storage for CI/CD & Kubernetes | Automated build & push via GitHub Actions `GITHUB_TOKEN`. |

---

## 10. Potential Technical Risks (Summary)

*(Detailed mitigation plan tracked in `docs/planning/RISKS.md`.)*
1. **Distributed Data Inconsistency (Saga / Partial Failure Risk):** Payment succeeds in `payment_db` while `order-service` is momentarily unreachable. *Mitigation:* Transactional Outbox / Celery retry loop + idempotent internal state endpoints.
2. **Inventory Starvation via Abandoned Checkouts:** Unpaid KHQR checkouts locking stock indefinitely. *Mitigation:* 15-minute `expires_at` enforced by `celery-beat` every 60 seconds.
3. **Working-Tree & Branch Drift:** Uncommitted Angular modifications on `main` conflicting with `contribution.md` rules. *Mitigation:* Task 1 explicitly snapshots, audits, tests, and branches `development` cleanly before new feature changes.
4. **Shared Code Drift Across 5 Django Services:** Copy-pasted JWT/permission utilities diverging across services. *Mitigation:* Package and install `packages/py-common` properly into every service image and test suite.
5. **External Sandbox/Credential Availability (Bakong / Google / Telegram):** University or staging environments may lack live bank merchant tokens. *Mitigation:* Clean adapter pattern with explicit `PAYMENT_SANDBOX_ENABLED` (default `False`, forbidden when `ENVIRONMENT=production`) and local Mailpit for email verification.
