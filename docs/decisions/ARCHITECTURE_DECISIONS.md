# Architecture Decision Records (ADRs)

This document records every major architectural and technology decision for the Clothes™ E-Commerce Platform, documenting rationale, evaluated alternatives, trade-offs, and operational cost.

---

## ADR-001: Preserve 5 Domain Microservices Behind Nginx API Gateway (Reject Further Splitting)

- **Selected Architecture:** Retain the 5 existing Django 6.1 microservices (`user-service`, `product-service`, `order-service`, `payment-service`, `notification-service`) behind a single Nginx API Gateway, while deprecating the legacy `ecommerce-django-backend` monolith.
- **Why Selected:** The 5 services are already extracted, tested, and aligned with clear domain boundaries (Identity, Catalog/Inventory, Orders/Fulfillment, Payments, Notifications). Consolidating back into the monolith would discard completed extraction work and violate the required microservices stack, whereas splitting further (e.g., separate `cart-service`, `inventory-service`, `shipping-service`) would introduce distributed transactions across tightly coupled entities.
- **Alternatives Considered:**
  1. *Revert to Modular Monolith (`ecommerce-django-backend`):* Simplest transactions, but discards completed microservice/K8s architecture and explicit project requirements.
  2. *Fine-Grained Microservices (8–10 services):* High network latency, distributed locking complexity between `catalog` and `inventory`, higher RAM cost.
- **Advantages:** Clear bounded contexts; independent horizontal scaling of read-heavy `product-service`; fault isolation for external bank/messaging I/O; preserves existing codebase investment.
- **Disadvantages:** Requires disciplined inter-service contract versioning, authoritative price hydration over internal HTTP, and Outbox eventual consistency.
- **Operational Cost & Complexity:** Moderate — 5 Python service codebases mitigated by sharing one common library (`packages/py-common`) and one standardized multi-stage Dockerfile template.

---

## ADR-002: Celery 5 + Redis 7 + Celery Beat for Background Processing & Caching

- **Selected Technology:** **Celery 5** workers + **Celery Beat** scheduler backed by **Redis 7 (`redis:7-alpine`)** as message broker, cache backend, and JWT revocation blocklist store, paired with PostgreSQL **Transactional Outbox** tables for critical financial/order events.
- **Why Selected:** The platform requires four concrete asynchronous capabilities: (1) non-blocking SMTP & Telegram notification dispatch with retries, (2) a 60-second periodic sweep to expire abandoned 15-minute `StockReservation` locks, (3) reliable cross-service `PAYMENT_COMPLETED` / `ORDER_CANCELLED` retries, and (4) catalog/JWT blocklist caching. Redis satisfies **both** brokering and caching in a single ~40 MB container.
- **Alternatives Considered:**
  1. *Celery + RabbitMQ (+ separate Redis for caching):* RabbitMQ offers native AMQP routing and broker-level DLXs, but adds ~200 MB RAM and a second stateful cluster (`Erlang/RabbitMQ` + `Redis`) unnecessary for D2C e-commerce throughput (<500 jobs/sec).
  2. *RQ (Redis Queue) or Django-Q2:* Simpler API, but weaker multi-queue routing, periodic Beat scheduling maturity, and Prometheus ecosystem support compared to Celery 5.
  3. *Apache Kafka:* Massive overengineering (>1 GB RAM, partition management) for transactional e-commerce workflows.
- **Advantages:** Dual-purpose Redis infrastructure; mature Django integration; per-queue worker isolation (`inventory`, `payments`, `orders`, `notifications`); built-in exponential backoff.
- **Disadvantages:** Redis broker messages can be lost on abrupt unpersisted crash if not configured properly — mitigated by enabling Redis AOF (`appendonly yes`), `task_acks_late = True`, and PostgreSQL `OutboxEvent` rows for payment/order state transitions.
- **Operational Cost & Complexity:** Low-to-Moderate — 1 Redis StatefulSet plus lightweight Celery worker deployments reusing existing service Docker images.

---

## ADR-003: PostgreSQL 16 with Logical Database-per-Service Isolation

- **Selected Technology:** **PostgreSQL 16** hosting 5 isolated logical databases (`user_db`, `product_db`, `order_db`, `payment_db`, `notification_db`), each owned by a dedicated DB user role with zero cross-database permissions.
- **Why Selected:** Enforces strict microservice schema autonomy and ACID guarantees (`SELECT ... FOR UPDATE SKIP LOCKED`, `CHECK` constraints, `JSONB` audit payloads) while avoiding the 5x memory overhead of running five separate PostgreSQL server processes in development, CI, and small Kubernetes clusters.
- **Alternatives Considered:**
  1. *5 Separate PostgreSQL Instances/Containers:* Complete compute isolation, but consumes 1.5–2.5 GB RAM idle in local Compose/Minikube. (Our connection config remains 100% env-var driven so high-scale production can point `PAYMENT_DB_HOST` to a dedicated managed instance with zero code changes.)
  2. *Shared Single Database & Schema:* Violates microservice autonomy and creates tight table-level coupling.
  3. *SQLite in Dev/CI + Postgres in Prod:* Currently used in GitHub Actions, masking Postgres locking and constraint behavior. Rejected for CI/Docker.
- **Advantages:** True logical isolation; zero code change needed to split onto separate cloud RDS/CloudSQL instances later; low local resource usage.
- **Disadvantages:** No cross-service `FOREIGN KEY` constraints; shared disk IOPS on a single host until split.
- **Operational Cost & Complexity:** Low — single `StatefulSet` (`10Gi` PVC) and unified `pg_dump` backup CronJob.

---

## ADR-004: Angular 21 Standalone + Signals State Architecture (No NgRx)

- **Selected Technology:** **Angular 21.2** with 100% Standalone Components, `ChangeDetectionStrategy.OnPush`, native **Angular Signals** (`signal`, `computed`) inside domain-scoped injectable services, **Reactive Forms**, **Tailwind CSS v4**, and **Vitest 4**, organized in a `pnpm` + **Turborepo** workspace (`apps/web`, `apps/admin`, `packages/types`).
- **Why Selected:** Commit `21d63ea` already established Angular 21 + Signals + Tailwind v4 across both `apps/web` and `apps/admin`. Angular Signals provide fine-grained reactivity and synchronous derived state without the action/reducer/selector boilerplate of NgRx for e-commerce CRUD, cart, and filter workflows.
- **Alternatives Considered:**
  1. *Introduce NgRx Store / Effects:* Strong DevTools time-travel debugging, but adds substantial ceremony and bundle weight to an already-working Signal service architecture.
  2. *Merge Storefront and Admin into One Angular App:* Simpler deployment (1 SPA), but mixes staff back-office routes, Leaflet fleet dispatch, and heavy admin tables into customer storefront attack surface and asset bundles.
- **Advantages:** Fast initial storefront load; strict isolation between public shopper UX and staff console; zero state-library lock-in; shared `@ec/types` contract safety.
- **Disadvantages:** Requires disciplined boundary normalization (mapping Django `snake_case` DTOs to clean `camelCase` `@ec/types` models inside API services).
- **Operational Cost & Complexity:** Low — two static Nginx-unprivileged SPA containers cached via CDN/Ingress.

---

## ADR-005: Shared Internal Python Package (`packages/py-common`) Over Copy-Paste or Private PyPI

- **Selected Technology:** Install `packages/py-common` (`ec-py-common`) directly from the monorepo build context into all 5 Django microservices and test suites.
- **Why Selected:** Audit revealed `packages/py-common` existed on disk with zero imports while JWT decoding, `IsInternalService`, and KHQR builders had drifted dangerously across services (including a hardcoded fallback JWT secret in `order-service`).
- **Alternatives Considered:**
  1. *Keep Copy-Pasting `apps/core` Per Service:* Caused critical security drift (`JWT_SECRET_KEY` fallback, missing `token_type` checks). Rejected.
  2. *Publish `ec-py-common` to External Private PyPI Registry:* Adds release token management and version-bump friction inside a single monorepo.
- **Advantages:** Single audited implementation of JWT validation, Redis JTI blocklist check, RBAC permissions, correlation-ID middleware, and uniform DRF error envelopes; atomic PR updates across library and consumers.
- **Disadvantages:** Docker build context for backend services must be set to repository root (`.`) with `-f backend/services/<svc>/Dockerfile`.
- **Operational Cost & Complexity:** Minimal — zero external infrastructure required.

---

## ADR-006: Authoritative Server-Side Pricing + Synchronous Stock Reservation with 15-Minute Async TTL

- **Selected Pattern:** Orchestrated Checkout Saga where `order-service` calls `product-service` synchronously during `POST /orders/checkout/` to lock stock (`StockReservation(PENDING, expires_at=+15m)`) and retrieve authoritative SKU prices, followed by asynchronous Outbox/Celery confirmation on payment or automatic Celery Beat release after 15 minutes.
- **Why Selected:** E-commerce customers require immediate synchronous feedback during checkout if a garment size just sold out; pure asynchronous checkout accepts orders that later fail fulfillment. Conversely, holding reservations without a background TTL permanently starves inventory when shoppers close the KHQR modal.
- **Alternatives Considered:**
  1. *Decrement Stock Only When Payment Completes (Optimistic):* Two shoppers can both pay via Bakong KHQR for the last shirt simultaneously, forcing manual bank refunds.
  2. *Two-Phase Commit (2PC / XA Distributed Transactions):* Fragile, poor scalability across HTTP microservices, blocking locks across DBs.
- **Advantages:** Zero overselling; zero client price-tampering; automatic self-healing of abandoned carts within 15 minutes.
- **Disadvantages:** `POST /orders/checkout/` depends on `product-service` availability (acceptable because checkout cannot validate catalog SKUs without `product-service`).
- **Operational Cost & Complexity:** Low — builds directly on existing `StockReservation` models in `product-service` + 1 periodic Celery task.

---

## ADR-007: Native Kustomize Over Helm for Kubernetes Configuration Management

- **Selected Technology:** **Kustomize** (`kubectl apply -k` with `base/` and `overlays/{dev,staging,prod}`).
- **Why Selected:** Built natively into `kubectl` (`v1.36+` verified on workstation) with zero extra CLI dependencies or Go-template syntax errors; cleanly patches replica counts, image tags (`kustomize edit set image`), resource limits, ingress hosts, and storage classes across Minikube/dev, staging, and production while keeping base YAML 100% readable and `kubeconform`-validatable.
- **Alternatives Considered:**
  1. *Helm Charts:* Ideal for distributing third-party shrink-wrapped software to external customers, but adds template indirection for an internal monorepo application (and `helm` CLI is not installed in the current environment).
  2. *Raw Flat YAML Manifests (Current State):* Cannot separate local Minikube settings from staging/production image registries, replicas, or TLS hosts without duplicating every file.
- **Advantages:** Zero extra tooling; declarative YAML patches; native ConfigMap/Secret hash suffixes triggering automatic rolling restarts on config change.
- **Disadvantages:** Less suited than Helm if packaging the entire platform for third-party multi-tenant distribution (not a requirement).
- **Operational Cost & Complexity:** Low.

---

## ADR-008: NBC Bakong KHQR + COD Primary Payments with Strict Sandbox Isolation

- **Selected Approach:** Support **NBC Bakong KHQR** (verified server-side via Bakong Open API `check_transaction_by_md5` + authenticated webhook) and **Cash on Delivery (COD)** as production payment methods; isolate sandbox simulation behind `PAYMENT_SANDBOX_ENABLED` (hard-disabled in `production`); remove raw credit-card PAN/CVC inputs from `apps/web` unless a hosted PCI-DSS provider (Stripe Elements / ABA PayWay Hosted Checkout) is configured.
- **Why Selected:** Bakong KHQR + COD represent the dominant real-world payment methods in Cambodia and already match the brand specification. Collecting raw 16-digit card numbers in Angular component memory violates PCI-DSS SAQ-A and introduces severe liability without an actual card processor backend.
- **Alternatives Considered:**
  1. *Keep Simulated Card Form & Public `/verify/` Endpoint:* Critical security vulnerability (free order exploit + PCI exposure). Rejected.
  2. *Integrate Stripe Checkout Immediately:* Can be added cleanly as a future payment adapter if international card acquiring is required, without blocking Cambodia launch.
- **Advantages:** Production-safe financial integrity; compliant with payment security standards; supports offline/university demo mode safely via explicit non-prod sandbox toggle.
- **Disadvantages:** Credit/debit cards require an external merchant account (ABA PayWay or Stripe) before re-enabling the Card radio option in production.
- **Operational Cost & Complexity:** Low.

---

## ADR-009: Shared Angular Design System Workspace Library (`packages/ui` / `@ec/ui`) with Light & Dark Theme Tokens

- **Selected Architecture:** Create a shared workspace library **`packages/ui` (`@ec/ui`)** inside the `pnpm` + Turborepo monorepo providing Tailwind CSS v4 semantic color/typography/spacing/elevation tokens, Light & Dark theme switching (`ThemeService` + `[data-theme="light"|"dark"]`), and 15 accessible Angular 21 Standalone + Signal UI primitives (`<ec-button>`, `<ec-input>`, `<ec-form-field>`, `<ec-data-table>`, `<ec-card>`, `<ec-dialog>`, `<ec-drawer>`, `<ec-badge>`, `<ec-alert>`, `<ec-toast-region>`, `<ec-skeleton>`, `<ec-empty-state>`, `<ec-breadcrumbs>`, `<ec-tabs>`, `<ec-money>`), paired with surface-specific density stylesheets (`theme-storefront.css` vs `theme-admin.css`).
- **Why Selected:** A complete redesign of both `apps/web` (16 customer experiences) and `apps/admin` (12 operational modules) requires 100% consistent accessibility, keyboard focus management, dual-currency `USD/KHR` formatting, Light/Dark contrast compliance, and 4-state handling (loading, empty, error, success) without duplicating primitives across two apps or forcing dense admin table styles onto editorial storefront pages.
- **Alternatives Considered:**
  1. *Duplicate UI Primitives Inside Both `apps/web/shared` and `apps/admin/shared`:* Causes styling drift, double maintenance, and duplicated Vitest test suites.
  2. *Adopt Heavy Third-Party Component Framework (Angular Material / PrimeNG / Bootstrap AdminLTE):* Clashes with Tailwind CSS v4, bloats bundle budgets, and imposes generic corporate styling that undermines a bespoke fashion storefront identity.
- **Advantages:** Single source of truth for WCAG 2.2 AA accessibility, Light/Dark theming, and brand SVG assets; zero external UI framework bloat; preserves distinct editorial vs. operational density via CSS token layers.
- **Disadvantages:** Requires configuring `@ec/ui` path mappings in `tsconfig` and building/testing `packages/ui` in Turborepo CI (handled natively by `pnpm` workspaces).
- **Operational Cost & Complexity:** Low.

---

## ADR-010: Approved `CLOTHES` Refined Atelier Brand Overhaul (Concept C) & Real-API Contract Rule

- **Selected Approach:** Execute **Concept C (`CLOTHES` — Refined Atelier Overhaul)** approved on `2026-12-20`: preserve the **`CLOTHES`** brand name and Cambodia business identity while replacing all legacy placeholder logos (`/images/logoDevs.png`, admin `"C"` square badge, legacy raster favicons) with a bespoke vector brand system (*Folded Lapel & Tailor's Stitch* SVG emblem, Light/Dark primary & admin lockups, monochrome invoice mark, adaptive `favicon.svg`, and webmanifest icons defined in `docs/design/BRAND_IDENTITY.md`). Every redesigned Storefront and Admin screen (including **Payment Management**, **Reports & Analytics**, **Settings**, and **User & Role Management**) binds exclusively to real, tested Django microservice endpoints.
- **Why Selected:** Visual credibility is essential for D2C apparel conversion, while enterprise operations consoles lose trust immediately if charts, couriers, or settings are fake static placeholders. Extending `user-service`, `product-service`, `order-service`, and `payment-service` with clean `IsStaffOrAdmin` endpoints is straightforward and keeps the entire platform production-authentic.
- **Alternatives Considered:**
  1. *Cosmetic CSS Skin Over Existing Templates & Mock Charts:* Leaves broken UX flows, 1,200-line monolithic components, placeholder `"C"` icons, and fake chart/courier arrays intact. Rejected.
  2. *Client-Only Mock Screens for New Admin Modules (`Payments`, `Reports`, `Settings`, `Users`):* Violates core production-engineering rules against fake implementations. Rejected.
- **Advantages:** Cohesive flagship visual identity; 100% functional parity between UI controls and PostgreSQL persistence across all 16 Storefront and 12 Admin views.
- **Disadvantages:** Adds dedicated design-system and frontend redesign milestones before final QA, which is mitigated by incremental component-by-component rollout and Vitest coverage.
- **Operational Cost & Complexity:** Moderate implementation effort; zero extra runtime infrastructure cost.

