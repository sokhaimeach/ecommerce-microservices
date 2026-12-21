# System Architecture Specification

**Project:** Clothes™ E-Commerce Platform (`ec-monorepo`)  
**Version:** 1.0  
**Date:** 2026-12-20

---

## 1. Architectural Style & Guiding Principles

The platform implements a **Pragmatic Domain-Aligned Microservices Architecture** packaged inside a **Polyglot Monorepo**:
- **Two Standalone Angular 21 Single-Page Applications (`apps/web`, `apps/admin`)** tailored to distinct user personas (shoppers vs. operations staff), sharing strongly typed contracts via `packages/types`.
- **Single Nginx API Gateway (`backend/api-gateway`)** providing unified `/api/v1/*` ingress, perimeter rate limiting, security headers, correlation ID injection (`X-Request-ID`), and strict blocking of `/internal/*` and `/metrics` paths.
- **Five Domain Microservices (`backend/services/*`)** built on Python 3.12 + Django 6.1 + Django REST Framework, each owning an isolated PostgreSQL 16 database (`Database-per-Service`) and sharing verified cross-cutting primitives (`packages/py-common`).
- **Asynchronous Event & Background Processing Layer (`Redis 7` + `Celery 5` + `Celery Beat`)** decoupling external I/O (SMTP email, Telegram Bot API, Bakong KHQR reconciliation), enforcing time-bounded stock reservation expiry, and guaranteeing eventual consistency across service boundaries via retryable outbox relays.

### Why Keep 5 Microservices (and Not Split Further)?
The repository has already extracted 5 bounded contexts (`user`, `product`, `order`, `payment`, `notification`). Preserving and hardening these 5 boundaries respects existing engineering work while maintaining clean separation of concerns:
1. **`user-service`** isolates authentication credentials, PII, and JWT issuance.
2. **`product-service`** isolates high-read catalog traffic (`90%+` of storefront requests) and high-contention SKU row locks (`SELECT ... FOR UPDATE`).
3. **`order-service`** owns transactional checkout orchestration, immutable order snapshots, and Cambodia delivery fulfillment.
4. **`payment-service`** isolates financial ledger state, EMVCo KHQR cryptography, and external bank API credentials/webhooks.
5. **`notification-service`** isolates third-party messaging channels (SMTP, Telegram) and retry queues from core commerce latency.

Splitting additional microservices (e.g., separate `cart-service`, `inventory-service`, `shipping-service`, or `wishlist-service`) is **explicitly rejected** because cart and fulfillment share immediate lifecycle transitions with orders, and SKU stock locking must execute inside the same ACID database transaction as variant records in `product_db`.

---

## 2. High-Level System Topology

```mermaid
flowchart TB
    subgraph Clients["Client Layer"]
        Web["Storefront SPA\n(Angular 21 :4200)"]
        Admin["Admin Console SPA\n(Angular 21 :4201)"]
        Rider["Courier Mobile Web\n(/rider/:trackingNumber)"]
        BakongWH["NBC Bakong / Webhook"]
    end

    subgraph Edge["API Edge / Ingress"]
        Ingress["K8s TLS Ingress"]
        GW["Nginx API Gateway (:80)\nRate Limit + Header Scrub + /api/v1 Routing"]
    end

    subgraph Services["Backend Microservices (Django 6.1 + DRF + Gunicorn)"]
        US["user-service\nAuth, RBAC, Profiles, Addresses"]
        PS["product-service\nCatalog, Variants, Inventory, Reservations"]
        OS["order-service\nCart, Checkout Saga, Orders, Shipments"]
        PMS["payment-service\nKHQR EMVCo, Verification, Ledger"]
        NS["notification-service\nNotification Audit & Templates"]
    end

    subgraph Async["Async & Cache Layer"]
        Redis[("Redis 7\nBroker + Cache + Token Blocklist")]
        CW_Prod["Celery Worker (inventory)\nReservation Expiry"]
        CW_Order["Celery Worker (orders/payments)\nOutbox Relay & Bakong Poll"]
        CW_Notif["Celery Worker (notifications)\nSMTP & Telegram Dispatch"]
        Beat["Celery Beat\nPeriodic Scheduler (60s)"]
    end

    subgraph Data["Isolated Persistence (PostgreSQL 16)"]
        UDB[("user_db")]
        PDB[("product_db")]
        ODB[("order_db")]
        PMDB[("payment_db")]
        NDB[("notification_db")]
    end

    subgraph External["External Integrations"]
        Google["Google OAuth 2.0"]
        Bakong["NBC Bakong API"]
        SMTP["SMTP Server / Mailpit"]
        TG["Telegram Bot API"]
        OSRM["OSRM / OSM Tiles"]
    end

    Web & Admin & Rider --> Ingress --> GW
    BakongWH --> Ingress
    Web & Admin -.->|"Map Tiles & Route Polyline"| OSRM

    GW -->|"/api/v1/auth, /users, /addresses"| US
    GW -->|"/api/v1/catalog, /inventory"| PS
    GW -->|"/api/v1/cart, /orders"| OS
    GW -->|"/api/v1/payments"| PMS
    GW -->|"/api/v1/notifications (Auth)"| NS

    US --> UDB
    PS --> PDB
    OS --> ODB
    PMS --> PMDB
    NS --> NDB

    OS -->|"Sync Internal HTTP\nQuote Prices + Reserve Stock"| PS
    PMS -->|"Sync + Outbox Retry\nConfirm Order Paid"| OS
    OS -->|"Async Enqueue / Internal HTTP"| NS

    US & PS & OS & PMS & NS <--> Redis
    Beat --> Redis
    Redis --> CW_Prod --> PDB
    Redis --> CW_Order --> ODB & PMDB
    Redis --> CW_Notif --> NDB

    US --> Google
    PMS & CW_Order --> Bakong
    CW_Notif --> SMTP & TG
```

---

## 3. Core Cross-Service Sequence Flows

### 3.1 Authoritative Checkout & KHQR Payment Saga

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer (apps/web)
    participant GW as Nginx Gateway
    participant OS as order-service
    participant PS as product-service
    participant PMS as payment-service
    participant Redis as Redis / Celery
    participant NS as notification-service

    C->>GW: POST /api/v1/orders/checkout/ (variant_ids, qtys, shipping_code, address)
    GW->>OS: Forward (scrubbed X-Internal-Service-Key)
    OS->>PS: POST /internal/inventory/reservations/ (items, ttl=15m)
    Note over PS: transaction.atomic() + SELECT FOR UPDATE<br/>Verify active + return authoritative unit_prices<br/>Decrement stock & create StockReservation(PENDING)
    PS-->>OS: 201 {reservation_id, priced_items, expires_at}
    Note over OS: Compute authoritative subtotal, shipping, tax, USD/KHR<br/>Persist Order(PENDING, UNPAID) + OrderItems
    OS-->>C: 201 {order_id, order_number, total_usd, total_khr, guest_access_token}

    C->>GW: POST /api/v1/payments/ {order_id, payment_method: "KHQR"}
    GW->>PMS: Forward
    PMS->>OS: GET /internal/orders/<order_id>/summary/ (authoritative amount & status)
    OS-->>PMS: 200 {order_number, total_usd, total_khr, payment_status: "UNPAID"}
    Note over PMS: Generate EMVCo KHQR TLV + CRC16 + MD5<br/>Save Payment(PENDING)
    PMS-->>C: 201 {payment_id, khqr_payload, khqr_md5, expires_at}

    loop Poll every 3s (or Webhook callback)
        C->>GW: GET /api/v1/payments/<payment_id>/status/
        PMS->>PMS: Check status / query Bakong check_transaction_by_md5
    end

    Note over PMS: Bakong confirms MD5 settled -> Payment(COMPLETED) + OutboxEvent
    PMS->>OS: PATCH /internal/orders/<order_id>/status/ {payment_status: "PAID"} (with Celery retry)
    OS->>PS: POST /internal/inventory/reservations/<reservation_id>/confirm/
    Note over OS: Order -> PAID / PROCESSING<br/>Create DeliveryShipment(PACKED) + Timeline
    OS->>Redis: Trigger notification dispatch (or POST /internal/notifications/)
    Redis->>NS: Celery Worker sends Email + Telegram receipt -> Notification(SENT)
```

### 3.2 Abandoned Checkout Recovery Flow (Celery Beat)
1. Every **60 seconds**, `celery-beat` schedules `inventory.tasks.expire_stale_reservations` on queue `inventory`.
2. Worker selects batches of `StockReservation` in `product_db` where `status = 'PENDING' AND expires_at <= now()` using `select_for_update(skip_locked=True)`.
3. For each expired reservation, worker atomically increments `ProductVariant.stock`, inserts `StockMovement(RELEASE)`, marks `reservation.status = 'EXPIRED'`, and notifies `order-service` (`/internal/orders/by-reservation/<id>/expire/`) to transition unpaid `PENDING` orders to `CANCELLED`.

---

## 4. Trust Boundaries, Security & Observability Architecture

| Layer | Security & Operational Controls |
| :--- | :--- |
| **Public Edge (Ingress + Nginx)** | TLS termination; rate limiting (`auth_limit` 10r/s, `api_limit` 50r/s); `/internal/*` and `/metrics` hard-blocked (`403`); spoofable headers (`X-Internal-Service-Key`, `X-User-Role`, `X-Skip-Stock-Reservation`) stripped; `X-Request-ID` generated if absent. |
| **Authentication & RBAC** | `user-service` issues HS256 (upgradable to RS256) Access JWTs (`30m` TTL, `token_type='access'`) and Refresh JWTs (`7d` TTL, `jti` tracked for rotation/logout blocklist in Redis). All services validate tokens through unified `ec_py_common.auth`. |
| **Service-to-Service (`/internal/*`)** | Restricted to private Docker/Kubernetes cluster network (`NetworkPolicy`) + mandatory `X-Internal-Service-Key` validated via constant-time `hmac.compare_digest`. |
| **Observability** | Structured JSON logs (`timestamp`, `service`, `level`, `request_id`, `path`, `status_code`, `duration_ms`); `django-prometheus` `/metrics` scraped internally by Prometheus; Grafana dashboards for HTTP RED metrics (Rate, Errors, Duration), Postgres connections, and Celery queue depth. |
