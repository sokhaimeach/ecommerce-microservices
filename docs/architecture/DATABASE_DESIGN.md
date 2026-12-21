# Database Architecture & Schema Specification

**Database Engine:** PostgreSQL 16 (`postgres:16-alpine`)  
**Isolation Pattern:** Logical Database-per-Service (`user_db`, `product_db`, `order_db`, `payment_db`, `notification_db`)  
**Cache & Ephemeral Store:** Redis 7 (`redis:7-alpine`)

---

## 1. Database Technology & Ownership Boundary

Each microservice connects exclusively to its own PostgreSQL database using a dedicated least-privilege PostgreSQL role. **Cross-database SQL joins and cross-service foreign keys are strictly prohibited.** Cross-service associations are stored as indexed scalar identifiers (`user_id: BIGINT`, `variant_id: BIGINT`, `order_id: UUID`, `stock_reservation_id: UUID`) paired with immutable point-in-time business snapshots where historical accuracy is required (such as `OrderItem` prices and shipping addresses).

| Database | Dedicated Role | Exclusive Owner Service | Core Tables |
| :--- | :--- | :--- | :--- |
| `user_db` | `user_user` | `user-service` | `accounts_user`, `accounts_customeraddress` |
| `product_db` | `product_user` | `product-service` | `catalog_category`, `catalog_product`, `catalog_productvariant`, `catalog_productimage`, `inventory_stockmovement`, `inventory_stockreservation`, `inventory_stockreservationitem` |
| `order_db` | `order_user` | `order-service` | `cart_cart`, `cart_cartitem`, `orders_shippingmethod`, `orders_order`, `orders_orderitem`, `orders_orderstatushistory`, `orders_courier`, `orders_deliveryshipment`, `orders_deliverytimelineevent`, `core_outboxevent` |
| `payment_db` | `payment_user` | `payment-service` | `payments_payment`, `payments_paymenttransaction`, `core_outboxevent` |
| `notification_db` | `notification_user` | `notification-service` | `notifications_notification` |

> **Eliminating Dev/CI SQLite Drift:** While `pytest` supports fast local execution, CI pipelines and Docker environments run exclusively against **PostgreSQL 16** so PostgreSQL-specific `SELECT ... FOR UPDATE SKIP LOCKED`, `CheckConstraint`, and isolation behaviors are continuously verified.

---

## 2. Entity-Relationship Diagrams by Bounded Context

### 2.1 `user_db` (`user-service`)

```mermaid
erDiagram
    USER ||--o{ CUSTOMER_ADDRESS : "owns"
    USER {
        bigint id PK
        varchar email UK "Unique login identifier"
        varchar password
        varchar first_name
        varchar last_name
        varchar phone
        varchar telegram
        varchar role "customer | rider | staff"
        boolean is_staff
        boolean is_superuser
        boolean is_active
        timestamptz date_joined
    }
    CUSTOMER_ADDRESS {
        bigint id PK
        bigint user_id FK
        varchar full_name
        varchar phone
        varchar telegram
        varchar city_province "Default Phnom Penh"
        varchar khan_district
        varchar sangkat_commune
        varchar street_address
        varchar landmark
        boolean is_default
        timestamptz created_at
        timestamptz updated_at
    }
```

### 2.2 `product_db` (`product-service`)

```mermaid
erDiagram
    CATEGORY ||--o{ CATEGORY : "parent"
    CATEGORY ||--o{ PRODUCT : "classifies"
    PRODUCT ||--|{ PRODUCT_VARIANT : "has SKUs"
    PRODUCT ||--o{ PRODUCT_IMAGE : "displays"
    PRODUCT_VARIANT ||--o{ PRODUCT_IMAGE : "swatch image"
    PRODUCT_VARIANT ||--o{ STOCK_MOVEMENT : "ledger"
    STOCK_RESERVATION ||--|{ STOCK_RESERVATION_ITEM : "locks"
    PRODUCT_VARIANT ||--o{ STOCK_RESERVATION_ITEM : "reserved SKU"

    CATEGORY {
        bigint id PK
        varchar name
        varchar slug UK
        bigint parent_id FK
        varchar department "all|clothes|shoes|accessories"
        varchar audience "all|men|women|kids|unisex"
        boolean is_active
        int sort_order
    }
    PRODUCT {
        bigint id PK
        bigint category_id FK
        varchar title
        varchar slug UK
        varchar audience
        varchar department
        varchar subcategory
        varchar fabric
        numeric base_price "CHECK >= 0.00"
        boolean is_active
        boolean is_featured
    }
    PRODUCT_VARIANT {
        bigint id PK
        bigint product_id FK
        varchar sku UK
        varchar size
        varchar color
        varchar color_hex
        numeric price_override "Nullable"
        int stock "CHECK >= 0"
        boolean is_active
        boolean is_default
    }
    STOCK_MOVEMENT {
        bigint id PK
        bigint variant_id FK
        int quantity_change
        varchar movement_type "PURCHASE|RESTOCK|RETURN|ADJUSTMENT|RESERVATION|RELEASE"
        varchar reference_id
        int balance_after
        text notes
        timestamptz created_at
    }
    STOCK_RESERVATION {
        uuid id PK
        varchar order_id "External scalar ref"
        varchar status "PENDING|CONFIRMED|RELEASED|EXPIRED"
        timestamptz expires_at "15m TTL"
        timestamptz created_at
    }
    STOCK_RESERVATION_ITEM {
        bigint id PK
        uuid reservation_id FK
        bigint variant_id FK
        int quantity "CHECK >= 1"
    }
```

### 2.3 `order_db` (`order-service`)

```mermaid
erDiagram
    CART ||--o{ CART_ITEM : "contains"
    SHIPPING_METHOD ||--o{ ORDER : "prices"
    ORDER ||--|{ ORDER_ITEM : "snapshots"
    ORDER ||--o{ ORDER_STATUS_HISTORY : "audits"
    ORDER ||--o| DELIVERY_SHIPMENT : "fulfills"
    COURIER ||--o{ DELIVERY_SHIPMENT : "assigned"
    DELIVERY_SHIPMENT ||--|{ DELIVERY_TIMELINE_EVENT : "tracks"

    CART {
        uuid id PK
        bigint user_id "Nullable external ref"
        varchar session_key
        boolean is_active
    }
    CART_ITEM {
        bigint id PK
        uuid cart_id FK
        bigint variant_id "External SKU ref"
        int quantity "CHECK >= 1"
        boolean is_selected
    }
    ORDER {
        uuid id PK
        varchar order_number UK
        bigint user_id "Nullable external ref"
        varchar guest_access_token "Hashed/opaque token"
        uuid stock_reservation_id "External reservation ref"
        bigint shipping_method_id FK
        varchar customer_name
        varchar customer_email
        varchar customer_phone
        varchar city_province
        varchar khan_district
        varchar sangkat_commune
        varchar street_address
        numeric subtotal
        numeric shipping_cost
        numeric tax
        numeric total_usd
        bigint total_khr
        int khr_exchange_rate
        varchar status "PENDING..CANCELLED"
        varchar payment_status "UNPAID|PAID|REFUNDED"
        timestamptz created_at
    }
    ORDER_ITEM {
        bigint id PK
        uuid order_id FK
        bigint variant_id
        varchar product_title
        varchar sku
        varchar size
        varchar color
        numeric unit_price
        int quantity
        numeric line_total
    }
    COURIER {
        bigint id PK
        bigint user_id "Optional rider user_id"
        varchar name
        varchar phone
        varchar vehicle_type "MOTO|TUKTUK|VAN"
        varchar vehicle_plate
        boolean is_active
        numeric last_lat
        numeric last_lng
    }
    DELIVERY_SHIPMENT {
        uuid id PK
        uuid order_id FK "Unique OneToOne"
        bigint courier_id FK "Nullable"
        varchar tracking_number UK
        varchar status "PENDING_DISPATCH..DELIVERED"
        numeric origin_lat
        numeric origin_lng
        numeric dest_lat
        numeric dest_lng
        numeric current_lat
        numeric current_lng
        timestamptz estimated_delivery_at
        timestamptz delivered_at
    }
```

### 2.4 `payment_db` (`payment-service`) & `notification_db` (`notification-service`)

```mermaid
erDiagram
    PAYMENT ||--o{ PAYMENT_TRANSACTION : "logs"

    PAYMENT {
        uuid id PK
        uuid order_id "External order ref"
        varchar order_number
        varchar payment_method "KHQR|COD"
        numeric amount_usd "CHECK >= 0.00"
        bigint amount_khr
        varchar status "PENDING|COMPLETED|FAILED|REFUNDED"
        varchar transaction_reference UK
        varchar khqr_md5
        text khqr_payload
        timestamptz expires_at
        timestamptz paid_at
    }
    PAYMENT_TRANSACTION {
        bigint id PK
        uuid payment_id FK
        varchar action "CREATED|BAKONG_CHECK|WEBHOOK|CONFIRMED|FAILED"
        jsonb raw_data
        timestamptz created_at
    }
    OUTBOX_EVENT {
        uuid id PK
        varchar event_type
        varchar aggregate_id
        jsonb payload
        varchar status "PENDING|PUBLISHED|DEAD_LETTER"
        int retry_count
        timestamptz next_retry_at
        timestamptz created_at
    }
    NOTIFICATION {
        uuid id PK
        bigint user_id "Nullable"
        uuid order_id "Nullable"
        varchar idempotency_key UK
        varchar channel "EMAIL|TELEGRAM"
        varchar recipient
        varchar subject
        text message
        varchar status "PENDING|SENT|FAILED"
        int retry_count
        text error_message
        timestamptz sent_at
    }
```

---

## 3. Data Consistency, Constraints & Indexing Strategy

### 3.1 ACID & Distributed Consistency Model
- **Intra-Service Strong Consistency:** Enforced via PostgreSQL `READ COMMITTED` transactions paired with pessimistic row locks (`SELECT ... FOR UPDATE`) on `ProductVariant`, `StockReservation`, `Order`, and `Payment`.
- **Inter-Service Eventual Consistency (Saga + Outbox):**
  - Checkout uses a **Synchronous Reservation + Compensating Release** step (`order-service <-> product-service`), backed by a **15-minute Reservation Expiry Sweeper** so crashed clients or network partitions always self-heal to 100% accurate stock.
  - Payment confirmation writes `Payment(status='COMPLETED')` and `OutboxEvent(event_type='PAYMENT_COMPLETED')` in **one atomic `payment_db` transaction**, ensuring `order-service` is guaranteed to receive the paid transition even across restarts.

### 3.2 Critical Constraints & Indexes
- **Integrity Constraints:**
  - `catalog_product`: `CHECK (base_price >= 0.00)`
  - `catalog_productvariant`: `UNIQUE (product_id, size, color)`, `UNIQUE (sku)`, `CHECK (stock >= 0)`
  - `accounts_customeraddress`: Partial unique index `UNIQUE (user_id) WHERE is_default = TRUE` (prevents race-condition dual default addresses)
  - `cart_cartitem`: `UNIQUE (cart_id, variant_id)`, `CHECK (quantity >= 1)`
  - `payments_payment`: Partial unique index `UNIQUE (order_id) WHERE status = 'COMPLETED'` (prevents double-charging/double-completion for a single order)
  - `notifications_notification`: `UNIQUE (idempotency_key)` (e.g., `order_paid_email:<order_id>` prevents duplicate emails on Celery retries)
- **Performance Indexes:**
  - `catalog_product`: `(department, audience, is_active)`, `(category_id, is_active)`, GIN/trigram or indexed `slug`
  - `inventory_stockreservation`: Partial index `(expires_at) WHERE status = 'PENDING'` (makes the 60-second Celery Beat sweep `O(expired)` instead of full-table scan)
  - `orders_order`: `(user_id, -created_at)`, `(status, payment_status, -created_at)`, `(order_number)`
  - `core_outboxevent`: Partial index `(next_retry_at) WHERE status = 'PENDING'`

---

## 4. Database Migrations, Backup & Recovery

1. **Migration Discipline:**
   - Every schema change is committed as an atomic, backward-compatible Django migration file (`apps/<app>/migrations/000X_*.py`).
   - CI enforces `python manage.py makemigrations --check --dry-run` across all 5 services so unmigrated model drift fails the PR immediately.
   - In Kubernetes, migrations execute in a dedicated **pre-rollout `Job` / `initContainer`** (`python manage.py migrate --noinput`) using a PostgreSQL advisory lock, never via `runserver` inside web pods.
2. **Environment-Driven Initialization:**
   - Replace static plaintext `infrastructure/postgres/init/01-init-databases.sql` with `01-init-databases.sh` reading per-service credentials (`USER_DB_PASSWORD`, `PRODUCT_DB_PASSWORD`, etc.) from injected environment secrets.
3. **Backup & Disaster Recovery:**
   - **Logical Backups:** Scheduled Kubernetes `CronJob` (and `scripts/backup_databases.sh` for Docker) running daily `pg_dump --format=custom` across all 5 logical databases to compressed `.dump` archives with 14-day retention and SHA-256 checksum verification.
   - **Recovery Drill:** Documented `pg_restore --clean --if-exists` runbook targeting `RPO <= 24h` (or `< 5m` when paired with managed CloudSQL/RDS WAL archiving in cloud production) and `RTO <= 30m`.
