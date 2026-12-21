# Frontend Architecture Specification

**Applications:** `apps/web` (Customer Storefront) & `apps/admin` (Operations Console)  
**Shared Packages:** `packages/types` (`@ec/types`), `packages/typescript-config`  
**Framework Stack:** Angular 21.2 (Standalone + Signals) · Tailwind CSS v4 · Vitest 4 · Turborepo + `pnpm`

---

## 1. Monorepo Workspace & Application Structure

Both applications reside inside the `pnpm` + Turborepo workspace and share TypeScript domain contracts without coupling customer storefront bundles to staff back-office dependencies (such as AdminLTE layout shells or `@lucide/angular` icon sets).

```text
ecommerce/
├── apps/
│   ├── web/                          # Customer Storefront (:4200)
│   │   └── src/
│   │       ├── app/
│   │       │   ├── core/             # Singleton services, interceptors, guards, utils
│   │       │   ├── shared/           # Reusable UI components (header, footer, drawers, modals, maps)
│   │       │   ├── features/         # Lazy-loaded route pages (home, catalog, product-detail, cart,
│   │       │   │                     #   wishlist, checkout, invoice, login, profile, tracking, rider)
│   │       │   ├── app.config.ts     # Functional router + HttpClient + interceptor providers
│   │       │   └── app.routes.ts     # Lazy route table with functional route guards
│   │       ├── environments/         # Build-time environment configs (dev, staging, production)
│   │       └── styles.css            # Tailwind CSS v4 @theme tokens (Clothes™ editorial palette)
│   └── admin/                        # Operations & Fulfillment Console (:4201)
│       └── src/
│           ├── app/
│           │   ├── core/             # AdminApiService, AdminAuthService, AdminSessionService, guards
│           │   ├── shared/           # AdminShellComponent, sidebar, header, stat cards, badges
│           │   ├── features/         # dashboard, orders, products, categories, inventory,
│           │   │                     #   dispatch, customers, login
│           │   ├── app.config.ts
│           │   └── app.routes.ts
│           ├── environments/
│           └── styles.css            # Tailwind CSS v4 operational high-density palette
└── packages/
    ├── ui/                           # @ec/ui shared design system (Light/Dark tokens, brand SVGs, 15 accessible Angular primitives)
    ├── types/                        # @ec/types canonical normalized TypeScript interfaces
    └── typescript-config/            # Shared strict base tsconfig extended by all TS projects
```

> **Detailed Visual & UX Blueprints:** See `docs/design/UI_UX_AUDIT.md`, `docs/design/BRAND_IDENTITY.md`, `docs/design/DESIGN_SYSTEM.md`, `docs/design/STOREFRONT_DESIGN.md`, and `docs/design/ADMIN_DASHBOARD_DESIGN.md` for full brand concepts, token tables, Light/Dark theme rules, and screen-by-screen specifications.

### Architectural Standards
1. **100% Standalone & OnPush Change Detection:** All new and refactored components use `standalone: true`, Angular Signal inputs/outputs (`input()`, `output()`), and `ChangeDetectionStrategy.OnPush` for predictable rendering performance.
2. **Component Size Ceiling:** Decompose monolithic single-file components exceeding ~350 lines (specifically `header.ts` at 1,252 lines, `checkout-page.ts` at 927 lines, `order-drawer.ts` at 693 lines, and `dashboard-page.ts` at 591 lines) into focused presentational subcomponents.
3. **Eliminate Static Asset Duplication:** Storefront editorial assets remain in `apps/web/public/`, while catalog product imagery is served via canonical URLs/media storage rather than duplicating 38 image files inside `apps/admin/public/`.

---

## 2. Storefront Architecture (`apps/web`)

### 2.1 Functional Modules & Route Protection
All routes use lazy `loadComponent` and functional `CanActivateFn` guards (`core/guards/auth.guard.ts`) instead of ad-hoc constructor redirects:

| Route | Access Policy | Backend Integration Target |
| :--- | :--- | :--- |
| `/`, `/catalog`, `/products/:slug` | Public | `GET /api/v1/catalog/categories/`, `GET /api/v1/catalog/products/` (with server pagination, query params & metadata) |
| `/cart`, `/wishlist` | Public / Member | Cart syncs with `/api/v1/cart/` (via `X-Session-Key` for guests, Bearer JWT for members, merged on login); Wishlist retains `variantId` + SKU |
| `/login`, `/auth/callback/google` | `guestOnlyGuard` | `POST /api/v1/auth/{login,register,google,refresh}/` |
| `/checkout` | Public or `customerAuthGuard` (configurable guest checkout supported by backend) | `GET /api/v1/orders/shipping-methods/`, `GET /api/v1/addresses/`, `POST /api/v1/orders/checkout/`, `POST /api/v1/payments/` |
| `/invoice/:orderNumber` | Owner JWT or `?token=<guest_access_token>` | `GET /api/v1/orders/:orderNumber/`, `GET /api/v1/payments/order/:orderId/` (remove wrong-order `last_order` fallback bug!) |
| `/profile` (`info`, `addresses`, `orders`, `security`) | `customerAuthGuard` | **Full real API wiring:** `GET/PATCH /api/v1/users/me/`, `POST /api/v1/auth/password/change/`, `CRUD /api/v1/addresses/`, `GET /api/v1/orders/` |
| `/tracking`, `/tracking/:trackingNumber` | Public | `GET /api/v1/orders/tracking/:trackingNumber/` (renders redacted delivery timeline + Leaflet/OSRM map) |
| `/rider/:trackingNumber` | `riderAuthGuard` (courier JWT or signed dispatch PIN/token) | `PATCH /api/v1/orders/tracking/:trackingNumber/location/` |

---

## 3. Admin Dashboard Architecture (`apps/admin`)

- **Layout Shell:** `AdminShellComponent` provides a responsive collapsible sidebar, sticky top bar with live gateway health indicator, keyboard-accessible command search, breadcrumb header, and main `<router-outlet>`.
- **Real Backend Data Contracts (Eliminating Production Mock Leakage):**
  - **Dashboard (`/`):** Combines `GET /api/v1/orders/admin/stats/` with a new `GET /api/v1/orders/admin/analytics/trajectory/?range=7d|30d|90d` endpoint to replace hardcoded SVG arrays in `SalesTrajectoryChartComponent`.
  - **Orders (`/orders`, `/orders/:orderNumber`):** Server-paginated order queue, status-machine-aware transition buttons (only rendering legal next states), and audit history timeline.
  - **Catalog & Categories (`/products`, `/categories`):** Full CRUD for both Products/Variants and Categories (`POST/PATCH/DELETE /api/v1/catalog/admin/categories/`).
  - **Inventory (`/inventory`, `/inventory/movements`):** Inline SKU stock adjustment modal enforcing mandatory reason codes and movement ledger filtering.
  - **Fleet Dispatch (`/dispatch`):** Replaces hardcoded simulated `INITIAL_COURIERS` with server-persisted couriers/active `DeliveryShipment` records from `order-service`, propagating API errors via toast notifications instead of silently swallowing failures.
  - **Customers (`/customers`):** Calls dedicated staff-only `GET /api/v1/users/admin/customers/` + order LTV summary instead of downloading 500 raw orders into the browser.
- **Development Fixtures Policy:** `withDevelopmentFallback()` in `AdminApiService` and `catalog-fixtures.ts` in `apps/web` must be gated behind **both** `!environment.production` **and** an explicit opt-in flag (`environment.enableOfflineFixtures`), displaying a prominent non-dismissible `"OFFLINE FIXTURE MODE"` banner whenever active so mock data is never mistaken for live state.

---

## 4. State Management, API Communication & Type Normalization

- **Signal-Based Service Stores:** State is managed via domain-scoped root injectable services (`SessionService`, `CartService`, `WishlistService`, `CatalogStateService`, `ToastNotificationService`) exposing **read-only Signals** (`readonly items = this._items.asReadonly()`) and computed selectors (`subtotal`, `itemCount`, `isAuthenticated`).
- **Boundary Mapping & Clean `@ec/types`:**
  - Remove duplicate `camelCase` + `snake_case` optional properties from `packages/types/src/index.ts`.
  - `@ec/types` defines strict `camelCase` domain models (`AdminOrderSummary`, `StockMovement`, `Product`, `Order`), while dedicated mapper functions in `ApiService` / `AdminApiService` transform Django `snake_case` DTOs at the HTTP boundary.
- **Unified HTTP Pipeline:**
  - `authInterceptor`: Attaches `Authorization: Bearer <access_token>`, `X-Session-Key` (UUID generated once per guest browser session for server cart continuity), and `X-Request-ID`.
  - **Automatic Silent Token Refresh:** On HTTP `401` (excluding `/auth/login` and `/auth/refresh`), the interceptor queues concurrent requests (`BehaviorSubject` / lock promise), exchanges the refresh token at `POST /api/v1/auth/refresh/`, retries the failed request once, and only clears session + redirects to `/login?redirect=...` if refresh fails.

---

## 5. Authentication, Authorization, Validation & Error Handling

1. **Zero Hardcoded Credentials or Payment Bypasses:**
   - Remove pre-populated `admin@clothes.ec` / `AdminPassword123!` from `AdminLoginPageComponent` and default passwords from `AuthService`.
   - Remove `"Simulate Bakong Pay"` from production builds (`@if (allowSandboxSimulation)` strictly bound to non-production environment + server `sandbox_enabled` flag) and never mark an order paid inside a `catch` block.
   - Remove raw credit-card PAN/CVC inputs from `CheckoutPageComponent`; production checkout exposes **NBC Bakong KHQR** and **Cash on Delivery (COD)** until an external PCI-DSS hosted payment iframe is configured.
2. **Server-Verified Admin Guard:** `adminGuard` calls `AdminAuthService.verifyCurrentSession()` (`GET /api/v1/users/me/`) once on initial application bootstrap (cached in memory for session lifetime) and fails **closed** (redirects to `/login`) on `401`/`403` rather than trusting `localStorage` `is_staff`.
3. **Reactive Forms & Cambodia Validation:** Migrate complex forms (`Checkout`, `Profile`, `Address`, `ProductForm`, `AdminLogin`) to strongly typed Angular **Reactive Forms** (`FormBuilder.nonNullable`) with reusable validators for Cambodia phone formats (`^(\+855|0)[1-9]\d{7,8}$`), province/khan dependency resets, SKU uniqueness, and non-negative decimal prices.
4. **Global Error Handling:** Central `errorInterceptor` + accessible toast/alert feedback mapping DRF structured error envelopes (`{ error: { code, message, details } }`) to field-level validation errors and actionable user retry states.

---

## 6. UI Design System

- **Storefront (`apps/web` — Clothes™ Editorial Luxury):**
  - Palette tokens in `apps/web/src/styles.css`: Warm Canvas `#FAFAF8`, Surface `#F3F2EE`, Charcoal Slate `#1A1A1A`, Muted Stone `#666560`, Signature Terracotta `#A35C49` (hover `#864433`), Sage Forest `#2B5B3C` (stock/verified badges).
  - Typography: Reconcile brand typography (`Playfair Display` editorial headings + `Inter` UI/body + tabular numbers `tabular-nums` for USD/KHR pricing).
- **Admin Console (`apps/admin` — High-Density Operations):**
  - Neutral slate surfaces, semantic status pills (`PENDING`, `PROCESSING`, `SHIPPED`, `DELIVERED`, `CANCELLED`), sticky table headers, responsive drawer sheets, and WCAG AA contrast (`>= 4.5:1`) with full keyboard focus rings and `<dialog>` semantics.
