# Current Website & Admin Dashboard UI/UX Audit

**Date:** 2026-12-20  
**Applications Audited:** `apps/web` (Customer Storefront, Angular 21.2) and `apps/admin` (Admin Operations Portal, Angular 21.2)  
**Scope:** Step 1 (Audit Current Website) and Step 2 (E-Commerce & Operations Design References) of the Redesign Workflow.

---

## 1. Executive Summary of Current Visual & UX State

Both Angular 21 applications compile cleanly and demonstrate strong foundational engineering (100% standalone components, lazy-loaded routes, Tailwind CSS v4, native `<dialog>` scroll containment, and Cambodia-localized checkout fields). However, the current visual layer reads as an **unfinished patchwork of iterations** rather than a cohesive, flagship e-commerce brand and enterprise operations suite:

1. **Placeholder Brand Identity:** The brand uses the generic literal word **"Clothes™"** with a plain rounded square letter `"C"` in the admin sidebar (`apps/admin/src/app/shared/components/admin-sidebar/admin-sidebar.ts`), default favicon bitmaps, and zero bespoke SVG brand marks or lockups.
2. **Typography & Token Drift:** `apps/web/docs/BRAND_DOCUMENTATION.md` specifies `Playfair Display` + `Inter`, while `apps/web/src/index.html` loads `Plus Jakarta Sans` + `Inter`. Spacing, border radii, button heights, and form input treatments are hardcoded as ad-hoc Tailwind utility chains across dozens of templates instead of consuming a shared Angular design system.
3. **No Theme Architecture:** Neither `apps/web` nor `apps/admin` supports dark mode or structured semantic surface/elevation tokens (`bg-white`, `bg-[#FAFAFA]`, `text-slate-900`, and CSS variables are mixed arbitrarily).
4. **Missing Core Storefront & Admin Journeys:**
   - Storefront lacks dedicated **Category Landing Pages** (`/categories/:slug`) with editorial category headers, dedicated **Predictive Search & Search Results** experience, unified form field validation components, and real backend-connected `/profile` tabs.
   - Admin Dashboard lacks **Payment Management**, **Reports & Analytics**, **System/Shipping Settings**, and **User & Role Management**, while existing Sales Trajectory charts and Fleet Dispatch couriers display hardcoded mock data.
5. **Monolithic Single-File Components:** `header.ts` (1,252 lines), `checkout-page.ts` (927 lines), `order-drawer.ts` (693 lines), `order-detail-page.ts` (606 lines), and `dashboard-page.ts` (591 lines) mix data orchestration, raw inline SVGs, and dense markup, causing styling drift across views.

---

## 2. Storefront (`apps/web`) Screen-by-Screen UI/UX Audit

| Area / Route | What Works Today | Concrete UI/UX & Craftsmanship Deficits |
| :--- | :--- | :--- |
| **Brand & Header** (`shared/components/header/header.ts`) | Sticky positioning, desktop mega-menu categories, mobile drawer, bag/wishlist badge counters. | 1,252-line monolith; search overlay is a basic single text input with zero live product/category previews or recent searches; plain text wordmark lacks distinctive logo mark; no light/dark theme control; inline SVG icons duplicated dozens of times. |
| **Homepage** (`features/home/home-page.ts`) | Interactive physics `ClothingRackComponent` gives the hero genuine tactile character; warm canvas `#FAFAF8` avoids harsh clinical white. | Hardcoded category style counts (`"14 Styles"`, `"12 Styles"`), hardcoded customer reviews, and dead Telegram link (`href="https://t.me/"`); lacks real loading/error states when catalog API fails in production; section rhythm below the rack drops into repetitive uniform card grids. |
| **Catalog & Category Browsing** (`features/catalog/*`) | URL query-param synchronization (`audience`, `dept`, `subcategory`, `search`, `sort`) and mobile filter drawer. | No dedicated `/categories/:slug` route with category storytelling, breadcrumb trail, or subcategory pills; fetches single unpaginated batch and filters client-side; product cards lack quick-swatch hover preview and consistent out-of-stock badge hierarchy. |
| **Product Detail (PDP)** (`features/product-detail/*`) | Variant size/color selection, stock-capped quantity control, fabric metadata callout. | Gallery lacks structured multi-angle thumbnail rail / zoom dialog; size guide and Cambodia delivery/return commitments need clearer scannable accordion disclosure; moving to wishlist loses selected `variantId`. |
| **Cart & Wishlist** (`features/cart/*`, `features/wishlist/*`) | Slide-over quick drawers plus full `/cart` and `/wishlist` routes; partial item checkbox checkout selection. | Cart does not display free-shipping progress bar toward the `$100.00` Phnom Penh Standard threshold; dual `USD` + `KHR (៛)` summary should be visible earlier before checkout; wishlist drops SKU variant selection when moving items to bag. |
| **Checkout, KHQR & COD** (`features/checkout/*`, `shared/components/khqr-modal/*`) | Structured Cambodia `city_province` / `khan_district` selectors and dynamic EMVCo QR canvas rendering with countdown timer. | 927-line single form lacks clear stepped visual hierarchy (1. Contact & Cambodia Delivery -> 2. Shipping Tier -> 3. Payment Method); includes raw 16-digit card inputs without PCI tokenization; KHQR modal exposes a `"Simulate Bakong Pay (Test Mode)"` button unconditionally; COD lacks clear cash-preparation summary (exact USD / KHR change guidance for courier). |
| **Auth & Customer Profile** (`features/login/*`, `features/profile/*`) | Clean 4-tab layout (`Personal Info`, `Addresses`, `Orders`, `Security`). | Login page mixes dev demo buttons into primary hierarchy; Profile tabs operate strictly on `localStorage` with disabled password form and single-address limitation instead of multi-address CRUD cards. |
| **Invoice & Order Tracking** (`features/invoice/*`, `features/tracking/*`) | Printable receipt layout, standalone HTML invoice download, live Leaflet + OSRM map. | Invoice lookup bug returns browser's `lastOrder` for invalid order IDs and hardcodes blazer thumbnail on remote items; tracking search and detail screens need clearer visual milestone stepper and courier contact card. |

---

## 3. Admin Dashboard (`apps/admin`) UI/UX Audit

| Area / Module | Current State | Concrete Operational UX Deficits |
| :--- | :--- | :--- |
| **Shell & Navigation** (`admin-shell.ts`, `admin-sidebar.ts`, `admin-header.ts`) | Collapsible dark sidebar (`#0f172a`), topbar with gateway health badge and `Ctrl+K` shortcut, mobile off-canvas drawer. | Generic `"C"` badge logo; navigation lacks badges for actionable queues (pending orders, low-stock count, failed payments); dead `admin-bottom-nav.ts` remains in codebase; no dark-mode workspace theme for night warehouse/dispatch shifts. |
| **Dashboard Overview** (`/`) | 4 KPI cards, SVG area chart, recent orders table, low-stock list. | `SalesTrajectoryChartComponent` displays **100% hardcoded static numbers** and hardcoded `+5.8%` / `92.4% of goal` badges; lacks real date-range comparison, payment method split (KHQR vs COD), and direct one-click action triggers. |
| **Products & Categories** (`/products`, `/categories`) | Product table, active toggle, multi-variant matrix form; read-only category cards. | Categories page is **read-only** (no create, edit, parent-hierarchy, sort-order, or active toggle UI); product form (532 lines) lacks structured image preview reordering, SKU auto-generation helper, and inline field error components. |
| **Inventory Management** (`/inventory`, `/inventory/movements`) | Inline stock delta editing, restock modal, movement ledger. | Needs clearer low-stock threshold filtering, batch restock workflow, stock valuation summary, and clickable reference links from `StockMovement` rows directly to the originating `Order`. |
| **Order Management** (`/orders`, `/orders/:orderNumber`) | Status filter tabs, slide-over quick-inspect drawer, detail page. | Allows selecting illegal status transitions (e.g., `CANCELLED -> DELIVERED`) because UI is not driven by an explicit state-machine transition map; lacks prominent payment verification state and print packing-slip action. |
| **Customer Management** (`/customers`) | Searchable table with order count and lifetime spend. | Derived by downloading 500 orders client-side; lacks dedicated customer detail drawer showing verified profile, saved Cambodia delivery zones, and full order history. |
| **Payment Management** | **Missing Module** | Staff currently have zero dedicated view to inspect Bakong KHQR transactions, MD5 hashes, pending/expired payment intents, COD cash-collection reconciliation, or webhook logs. |
| **Courier & Delivery Management** (`/dispatch`) | Leaflet Phnom Penh map, courier drawer, pending orders dock. | Couriers (`INITIAL_COURIERS`), battery levels, and random-walk GPS timers are **100% fake hardcoded simulation**, and failed assignment API calls are silently swallowed. Needs real courier roster management and real shipment assignment. |
| **Reports & Analytics** | **Missing Module** | No dedicated reporting view for revenue by period, category/SKU performance, Cambodia province demand heatmap, or CSV export for accounting. |
| **Settings & User/Role Management** | **Missing Modules** | No UI to manage `ShippingMethod` rates/thresholds, inspect live microservice health/config status, or manage staff & courier user roles (`customer`, `rider`, `staff`). |

---

## 4. Curated Design References & Structural Takeaways

Per Step 2 of the Design Workflow (and without cloning any third-party brand), we benchmark functional mechanics from best-in-class commerce and operations systems while crafting an original Phnom Penh architectural identity:

1. **Tactile Minimalist Apparel Retail (Reference Mechanics: *COS*, *Auralee*, *SSENSE* Catalog Architecture):**
   - *What we adapt:* Editorial typographic contrast paired with generous structural whitespace (`4:5` portrait garment aspect ratios, zero decorative card drop-shadows on product grids, subtle second-angle hover crossfade, immediate size-availability matrix on hover/tap, fabric GSM & origin prominent above the fold).
2. **Localized Southeast Asian Instant-QR Checkout (Reference Mechanics: *ABA PayWay / Bakong Modern Retail Flows*):**
   - *What we adapt:* High-trust bank QR presentation card with crisp KHQR corner framing, dual `USD ($)` and `KHR (៛)` tabular figures side-by-side, real-time 15-minute reservation countdown synced to backend `expires_at`, live polling indicator, and mobile deep-link / QR download option.
3. **High-Density Commerce Operations Plane (Reference Mechanics: *Shopify Polaris Admin* & *AdminLTE 4* Structural Hierarchy):**
   - *What we adapt:* Crisp `1px` structural borders instead of heavy floating shadows; compact `36px` (`h-9`) operational controls and `44px` mobile touch targets; saved filter tabs on data tables; keyboard-navigable slide-over detail drawers; explicit semantic status badges pairing icon + label + contrast-verified tint (never color alone).

---

## 5. Non-Negotiable Craftsmanship & Anti-Slop Quality Gates

Every screen created in the redesign will be verified against these hard engineering standards:
- **Zero Fake Numbers or Testimonials:** Every dashboard KPI, growth delta, category count, courier marker, and order row comes from a real database query (or displays an honest empty state when zero records exist).
- **Complete 4-State Coverage:** Every data-driven component implements **Loading** (geometry-matched skeleton), **Empty** (actionable guidance), **Error** (specific message + retry button), and **Success** states.
- **WCAG 2.2 AA Contrast & Keyboard Operation:** Minimum `4.5:1` normal text contrast and `3:1` UI/large-text contrast verified in **both Light and Dark themes**; visible `:focus-visible` ring; native `<button>`, `<a href>`, and `<dialog>` semantics; `prefers-reduced-motion: reduce` respected on all animations (including the homepage garment rack).
- **Natural Human Copy:** Crisp, factual merchandising and operational microcopy with zero AI marketing buzzwords and zero em-dash overuse.
