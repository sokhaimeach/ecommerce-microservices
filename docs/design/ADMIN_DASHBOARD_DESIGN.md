# Admin Dashboard Redesign Specification (`apps/admin`)

**Application:** `apps/admin` (`:4201`)  
**Design Read:** High-density commerce & logistics operations console for staff administrators, in a crisp architectural workspace language (`ENERGY 1 / RHYTHM 1 / MOTION 1`).  
**Design System:** `@ec/ui` (`packages/ui`) + Tailwind CSS v4 (System default + 1-click Light / Dark workspace toggle).

> **Strict Real-API Rule:** Every table, chart, KPI, and action across all **12 Admin Modules** maps 1:1 to an authoritative microservice endpoint. Where the current backend lacked an admin endpoint (`Payment Management`, `User & Role Management`, `Category CRUD`, `Customer Directory`, `Courier Roster`, `Shipping Settings`, `Sales Trajectory`), concrete backend tasks (`TASK-012`, `TASK-013`, `TASK-016`, `TASK-017`) implement those endpoints in Django + DRF **before** the corresponding Admin UI is wired.

---

## 1. Complete 12-Module Admin Navigation & Endpoint Matrix

| # | Admin Module | Route(s) | Required Role | Authoritative Backend Endpoints |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Dashboard Overview** | `/` | `is_staff` | `GET /api/v1/orders/admin/stats/`, `GET /api/v1/orders/admin/analytics/trajectory/`, `GET /api/v1/inventory/admin/?low_stock=true`, `GET /api/v1/payments/admin/stats/` |
| 2 | **Sidebar, Topbar & Command Nav** | `<app-admin-shell>` | `is_staff` | Live `/health/ready/` badge, `Ctrl+K` quick jump, `<ec-theme-toggle>`, pending order counter |
| 3 | **Product Management** | `/products`, `/products/new`, `/products/:id/edit` | `is_staff` | `GET/POST /api/v1/catalog/admin/products/`, `GET/PUT/PATCH/DELETE /api/v1/catalog/admin/products/:id/` |
| 4 | **Category Management** | `/categories` | `is_staff` | `GET/POST /api/v1/catalog/admin/categories/`, `PATCH/DELETE /api/v1/catalog/admin/categories/:id/` |
| 5 | **Inventory Management** | `/inventory`, `/inventory/movements` | `is_staff` | `GET /api/v1/inventory/admin/`, `POST /api/v1/inventory/admin/adjust/`, `GET /api/v1/inventory/admin/movements/` |
| 6 | **Order Management** | `/orders`, `/orders/:orderNumber` | `is_staff` | `GET /api/v1/orders/admin/`, `GET /api/v1/orders/admin/:orderNumber/`, `PATCH /api/v1/orders/admin/:orderNumber/status/` |
| 7 | **Customer Management** | `/customers` (+ Detail Drawer) | `is_staff` | `GET /api/v1/users/admin/customers/`, `GET /api/v1/orders/admin/?user_id=:id` |
| 8 | **Payment Management** *(New)* | `/payments` (+ Transaction Drawer) | `is_staff` | `GET /api/v1/payments/admin/`, `GET /api/v1/payments/admin/stats/`, `GET /api/v1/payments/admin/:id/`, `POST /api/v1/payments/admin/:id/reconcile/` |
| 9 | **Courier & Delivery Management** | `/dispatch` | `is_staff` | `GET/POST/PATCH /api/v1/orders/admin/couriers/`, `POST /api/v1/orders/admin/shipments/:trackingNumber/assign/`, `GET /api/v1/orders/admin/?status=PROCESSING,SHIPPED` |
| 10 | **Reports & Analytics** *(New)* | `/reports` | `is_staff` | `GET /api/v1/orders/admin/analytics/trajectory/`, `GET /api/v1/orders/admin/analytics/breakdown/`, `GET /api/v1/inventory/admin/valuation/` + CSV Export |
| 11 | **Settings** *(New)* | `/settings` | `is_staff` | `GET/PATCH /api/v1/orders/admin/shipping-methods/:id/`, `PATCH /api/v1/users/me/`, `POST /api/v1/auth/password/change/`, `GET /health/ready/` |
| 12 | **User & Role Management** *(New)* | `/users` | `is_staff` (`is_superuser` for role writes) | `GET/POST /api/v1/users/admin/staff/`, `PATCH /api/v1/users/admin/users/:id/role/` |

---

## 2. Module-by-Module Operational UX Specifications

### 2.1 Shell, Sidebar & Global Topbar (`<app-admin-shell>`)
- **5-Region Structural Workspace (AdminLTE 4 IA rendered purely in `@ec/ui` + Tailwind v4):**
  - **Collapsible Left Sidebar (`256px` expanded / `68px` icon-rail collapsed; off-canvas `<ec-drawer>` on `< 1024px`):** Displays the approved SVG Brand Emblem + `Operations` sub-lockup, grouped logically into 4 operational sections:
    1. *Overview:* Dashboard, Reports & Analytics
    2. *Fulfillment:* Orders (with live `PENDING/PROCESSING` badge), Payments, Courier Dispatch
    3. *Merchandising:* Products, Categories, Inventory & Ledger
    4. *Administration:* Customers, Users & Roles, Settings
  - **Sticky Topbar (`56px`):** Sidebar collapse toggle, `Ctrl+K` global search dialog (searches order numbers, tracking numbers, SKUs, and customer emails), live API Gateway health indicator, `<ec-theme-toggle>` (Light/Dark), external `"Open Storefront"` link, and authenticated staff profile menu.
  - **Page Header Region:** Dynamic route title, `<ec-breadcrumbs>`, and primary page action slot (e.g., `"+ New Product"`, `"Export CSV"`).
  - **Offline Fixture Safeguard:** If dev fixture fallback is explicitly enabled while backend containers are stopped, a high-contrast amber `<ec-alert variant="warning">` banner pins across the top of the shell (`"DEVELOPMENT FIXTURE MODE — Mutations are not saved to PostgreSQL"`).

### 2.2 Dashboard Overview (`/`)
- **KPI Strip (4 Real Database Cards):** *Gross Settled Revenue (`USD` + `KHR` subtext)*, *Orders Awaiting Fulfillment*, *KHQR Settlement Rate / COD Pending*, and *Low-Stock Variants (`<= 5` units)* — all clickable to jump directly to the filtered operational queue.
- **Real Time-Series Revenue & Order Chart:** SVG responsive chart powered by `GET /api/v1/orders/admin/analytics/trajectory/?range=7d|30d|90d`, featuring accessible keyboard/hover data-point tooltips, USD/Order Count metric toggle, and real period-over-period delta calculation (displaying `"—"` honestly when prior-period baseline is zero).
- **Action Split Below Fold (`8 cols` Actionable Order Queue / `4 cols` Critical Low-Stock Alerts):** One-click quick-inspect drawer on recent orders and quick `"Restock"` modal trigger on depleted SKUs.

### 2.3 Product Management (`/products`, `/products/new`, `/products/:id/edit`) & Category Management (`/categories`)
- **Products Table:** `<ec-data-table>` with search, department/audience/status filter pills, thumbnail + title + category, variant count, total stock badge, `<ec-money>` base price, inline active switch, and edit link.
- **Decomposed Product & Variant Matrix Editor:** Breaks the 532-line form into clean cards: *Core Details*, *Taxonomy & Fabric*, *Variant Matrix Generator* (auto-generates `SKU` rows across selected Sizes x Color swatches with bulk price/stock apply), and *Image Gallery Manager* (primary image flag + sort order + live preview).
- **Category Management (`/categories`):** Replaces the read-only summary with a full hierarchy table + `<ec-dialog>` Reactive Form to **Create, Edit, Reorder (`sort_order`), Toggle Active, and Safely Delete** categories (blocking deletion gracefully if products are attached).

### 2.4 Inventory Management (`/inventory`, `/inventory/movements`)
- **Stock Control Matrix:** Filter by *All*, *Low Stock (`1–5`)*, *Out of Stock (`0`)*, or Department. Supports quick `+ Restock / Adjust` `<ec-dialog>` requiring movement type (`RESTOCK`, `ADJUSTMENT`, `RETURN`), signed quantity delta, live resulting balance preview, and mandatory audit note.
- **Immutable Movements Ledger (`/inventory/movements`):** Filterable by SKU, movement type badge, date range, and reference ID (clicking an Order reference opens that order directly).

### 2.5 Order Management (`/orders`, `/orders/:orderNumber`)
- **Queue View:** Saved status tabs (`All`, `Pending`, `Confirmed`, `Processing`, `Shipped`, `Delivered`, `Cancelled`), payment status filter (`Paid`, `Unpaid`, `Refunded`), payment method filter (`KHQR`, `COD`), search by order number/phone/email, and slide-over `<ec-drawer>` quick inspector.
- **State-Machine Driven Controls:** Status transition buttons render **only legal next transitions** allowed by `order-service` (e.g., `PROCESSING` offers `Mark Shipped` or `Cancel & Release Stock`, never jumping arbitrarily from `CANCELLED` to `DELIVERED`). Includes printable **Packing Slip / Tax Invoice** view.

### 2.6 Payment Management (`/payments` — New Real-API Module)
- **KPI Summary:** *Total Settled KHQR*, *Pending COD Collection*, *Pending/Expired KHQR Intents*, and *Refunded Volume*.
- **Payments Ledger Table:** Lists `order_number`, `payment_method` (`KHQR` / `COD`), dual `amount_usd` & `amount_khr`, `status` badge, `transaction_reference` / `khqr_md5` (truncated monospace with copy button), and `paid_at` timestamp.
- **Transaction Audit Drawer:** Inspects full immutable `PaymentTransaction` event timeline (`CREATED -> BAKONG_CHECK / WEBHOOK -> CONFIRMED`), allows triggering a live **Re-Verify with Bakong** check on pending KHQR payments, or recording **COD Cash Collected / Refunded** reconciliation (`POST /api/v1/payments/admin/:id/reconcile/`).

### 2.7 Courier & Delivery Management (`/dispatch`)
- **Persisted Courier Roster & Live Map:** Split workspace pairing the Phnom Penh / Cambodia Leaflet map (`dark`/`light` tile sync) with **real `Courier` records** from `order-service` (replacing hardcoded `INITIAL_COURIERS` simulation!).
- **Workflows:** Staff can add/edit couriers (`Name`, `Phone`, `Vehicle Type: Moto / TukTuk / Van`, `License Plate`, linked `Rider User Account`, `Active` status), assign `PROCESSING` orders to an available courier (`POST /api/v1/orders/admin/shipments/:trackingNumber/assign/`), and view real-time GPS pings sent from the authenticated courier view (`/rider/:trackingNumber`).

### 2.8 Customer Management (`/customers`) & User/Role Management (`/users` — New Real-API Module)
- **Customer Directory (`/customers`):** Server-paginated table from `GET /api/v1/users/admin/customers/` enriched with order count and lifetime value; clicking a row opens a **Customer Detail Drawer** showing contact info, Telegram handle, saved Cambodia delivery addresses, and recent orders.
- **User & Role Management (`/users`):** Dedicated access-control table listing all staff (`is_staff`), delivery riders (`role='rider'`), and administrators (`is_superuser`). Superusers can create new staff/rider accounts, assign roles (`customer | rider | staff`), and deactivate compromised accounts (`is_active=False`, immediately revoking active sessions via Redis blocklist), with UI + API guardrails preventing self-demotion of the active superuser.

### 2.9 Reports & Analytics (`/reports`) & Settings (`/settings`) — New Real-API Modules
- **Reports & Analytics (`/reports`):** Date-range selector (`7D`, `30D`, `90D`, `Custom`) rendering real database breakdowns:
  1. *Revenue & Order Volume Over Time* (KHQR vs COD split).
  2. *Geographic Demand by Cambodia City/Province* (Phnom Penh vs Siem Reap, Battambang, Preah Sihanouk, etc., aggregated from `Order.city_province`).
  3. *Top Selling Products & Variants* + *Inventory Valuation Summary* (`total_units`, `retail_value_usd`).
  4. **1-Click CSV Export** generating clean accounting CSVs directly from the queried dataset.
- **Settings (`/settings`):**
  1. *Cambodia Shipping Tiers & Thresholds:* Real editable table/dialogs wired to `GET/PATCH /api/v1/orders/admin/shipping-methods/:id/` (rates in USD, estimated delivery days, active toggle).
  2. *Currency & Store Rules Display:* Read-only verified display of active `KHR_EXCHANGE_RATE` (`4,100 ៛`), `DEFAULT_TAX_RATE`, and reservation TTL (`15 min`).
  3. *Microservice & Worker Health Diagnostics:* Live readiness matrix probing Gateway, User, Product, Order, Payment, and Notification endpoints.
  4. *Administrator Profile & Password Security:* Live profile update, password change, and workspace theme preference.
