# Clothes™ Apparel Co. — E-Commerce Platform (`ec-monorepo`)

Production-oriented full-stack e-commerce monorepo for **Clothes™ Apparel Co.** (Cambodia), built with Angular 21 + Tailwind CSS v4 frontends and five domain-isolated Django 6.1 microservices behind an Nginx API Gateway.

---

## Architecture Overview

- **Customer Storefront (`apps/web`):** Angular 21.2 standalone + Signals SPA with Tailwind CSS v4, dual USD/KHR pricing, Bakong KHQR & COD checkout, and live shipment tracking.
- **Operations Admin (`apps/admin`):** Angular 21.2 standalone + Signals SPA for merchandising, inventory, order fulfillment, courier dispatch, payments, and analytics.
- **API Gateway (`backend/api-gateway`):** Nginx reverse proxy routing `/api/v1/*` traffic to internal microservices.
- **Microservices (`backend/services/*`):**
  - `user-service` — Authentication, JWT/OAuth, customer profiles, addresses, and RBAC.
  - `product-service` — Catalog, categories, variants, inventory, and stock reservations.
  - `order-service` — Shopping cart, authoritative checkout, orders, shipping, and tracking.
  - `payment-service` — NBC Bakong KHQR generation/verification, COD, and payment ledger.
  - `notification-service` — Transactional email and Telegram alerts.
- **Data & Infrastructure (`infrastructure/`):** PostgreSQL 16 (logical DB-per-service), Redis 7, Docker Compose, Kubernetes manifests, and Prometheus/Grafana monitoring.

---

## Repository Structure

```text
ec-monorepo/
├── apps/
│   ├── web/                       # Customer Storefront (Angular 21 + Tailwind v4)
│   └── admin/                     # Admin Operations Portal (Angular 21 + Tailwind v4)
├── packages/
│   ├── types/                     # Shared TypeScript contracts (@ec/types)
│   ├── typescript-config/         # Shared tsconfig presets
│   └── py-common/                 # Shared Python auth, RBAC, and middleware package
├── backend/
│   ├── api-gateway/               # Nginx API gateway configuration
│   └── services/
│       ├── user-service/
│       ├── product-service/
│       ├── order-service/
│       ├── payment-service/
│       └── notification-service/
├── infrastructure/
│   ├── docker/                    # Docker Compose topologies & .env.example
│   ├── kubernetes/                # Kubernetes manifests & secret templates
│   └── monitoring/                # Prometheus & Grafana manifests
├── scripts/                       # Utility, verification, and K8s secret generator scripts
├── docs/                          # Architecture, design blueprints, roadmap & tracking docs
├── archive/
│   └── ecommerce-django-backend/  # Archived legacy Django monolith (preserved via git mv)
├── AGENTS.md                      # Permanent AI & developer repository governance
└── contribution.md                # Branching and PR contribution policy
```

---

## Prerequisites

- **Node.js** `22+` (with Corepack enabled for `pnpm@10.30.0`)
- **Python** `3.12+` (`pytest`, `pytest-django`)
- **Docker** & **Docker Compose** `v2+`
- **kubectl** `v1.30+` (for Kubernetes manifest validation/deployment)

---

## Quick Start

### 1. Frontend Workspace (`apps/web` & `apps/admin`)

Install dependencies and run verification checks (use `corepack pnpm` if `pnpm` is not directly on `PATH`):

```bash
corepack pnpm install

# Storefront (http://localhost:4200)
corepack pnpm --filter web lint
corepack pnpm --filter web test
corepack pnpm --filter web build
corepack pnpm --filter web dev

# Admin Portal (http://localhost:4201)
corepack pnpm --filter admin lint
corepack pnpm --filter admin test
corepack pnpm --filter admin build
corepack pnpm --filter admin dev
```

### 2. Backend Microservices & Docker Stack

```bash
# Start full local backend stack (PostgreSQL, Redis, 5 services, Nginx gateway)
docker compose -f infrastructure/docker/docker-compose.yml up -d

# Run backend unit tests for a service
cd backend/services/order-service
pytest --tb=short
```

### 3. Kubernetes Secrets Management

Real credentials are **never** committed to Git. Use the template at `infrastructure/kubernetes/secrets/services-secrets.example.yaml` or generate a local untracked `Secret` manifest with:

```bash
python scripts/generate_k8s_secrets.py --output infrastructure/kubernetes/secrets/services-secrets.yaml
```

Generated `services-secrets.yaml` files are ignored by `.gitignore` and must never be committed.

---

## Git Workflow & Governance

This repository follows a strict `development` integration branch model with protected `main`:

- Branch from `development` using `feat/<task-id>-<short-description>`, `fix/...`, `refactor/...`, `docs/...`, or `hotfix/...`.
- Never commit directly to `main` or `development`, and never use blind `git add .` / `git add -A`.
- See [`AGENTS.md`](AGENTS.md) and [`contribution.md`](contribution.md) for complete branching, commit, testing, PR/merge, and release rules.

---

## Documentation Index

- **Project Progress & Tasks:** [`docs/PROJECT_PROGRESS.md`](docs/PROJECT_PROGRESS.md), [`docs/planning/TASKS.md`](docs/planning/TASKS.md), [`docs/SESSION_HANDOVER.md`](docs/SESSION_HANDOVER.md)
- **System & Architecture Specs:** [`docs/architecture/SYSTEM_ARCHITECTURE.md`](docs/architecture/SYSTEM_ARCHITECTURE.md), [`docs/architecture/BACKEND_ARCHITECTURE.md`](docs/architecture/BACKEND_ARCHITECTURE.md), [`docs/architecture/FRONTEND_ARCHITECTURE.md`](docs/architecture/FRONTEND_ARCHITECTURE.md), [`docs/architecture/DATABASE_DESIGN.md`](docs/architecture/DATABASE_DESIGN.md), [`docs/architecture/DEVOPS_ARCHITECTURE.md`](docs/architecture/DEVOPS_ARCHITECTURE.md)
- **Architecture Decisions:** [`docs/decisions/ARCHITECTURE_DECISIONS.md`](docs/decisions/ARCHITECTURE_DECISIONS.md)
- **Brand & Design System:** [`docs/design/BRAND_IDENTITY.md`](docs/design/BRAND_IDENTITY.md), [`docs/design/DESIGN_SYSTEM.md`](docs/design/DESIGN_SYSTEM.md), [`docs/design/STOREFRONT_DESIGN.md`](docs/design/STOREFRONT_DESIGN.md), [`docs/design/ADMIN_DASHBOARD_DESIGN.md`](docs/design/ADMIN_DASHBOARD_DESIGN.md)
