# Customer Storefront Redesign Specification (`apps/web`)

**Application:** `apps/web` (`:4200`)  
**Design Read:** Editorial apparel & footwear D2C storefront for urban Cambodia shoppers, in an architectural warm-minimalist language (`ENERGY 2 / RHYTHM 3 / MOTION 2`).  
**Design System:** `@ec/ui` (`packages/ui`) + Tailwind CSS v4 (Light default + full Dark Mode toggle).

---

## 1. Complete Storefront Route & Page Architecture

| # | Experience | Route(s) | Guard | Real Backend API Integration |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Homepage** | `/` | Public | `GET /api/v1/catalog/categories/`, `GET /api/v1/catalog/products/?is_featured=true` |
| 2 | **Global Navigation & Footer** | Shell (`<app-storefront-shell>`) | Public | Live category tree + reactive Cart/Wishlist/Session signals |
| 3 | **Product Catalog** | `/catalog` | Public | `GET /api/v1/catalog/products/` (paginated, multi-filter, server sort) |
| 4 | **Category Landing Pages** | `/categories/:slug` | Public | `GET /api/v1/catalog/categories/`, `GET /api/v1/catalog/products/?category=:slug` |
| 5 | **Product Details (PDP)** | `/products/:slug` | Public | `GET /api/v1/catalog/products/:slug/`, `GET /api/v1/inventory/:variantId/` |
| 6 | **Product Search** | Header Predictive Drawer + `/search` (`?q=`) | Public | `GET /api/v1/catalog/products/?search=:q` (debounced `250ms` + recent searches) |
| 7 | **Shopping Cart** | `/cart` + Slide-over `<ec-drawer>` | Public / Member | `GET/POST/PATCH/DELETE /api/v1/cart/...`, `POST /api/v1/cart/merge/` |
| 8 | **Wishlist** | `/wishlist` + Slide-over `<ec-drawer>` | Public / Member | Client Signal store retaining exact `variantId` & SKU + live stock hydration |
| 9 | **Checkout** | `/checkout` | Guest or Member | `GET /api/v1/orders/shipping-methods/`, `GET /api/v1/addresses/`, `POST /api/v1/orders/checkout/` |
| 10 | **Bakong KHQR Experience** | Checkout `<ec-dialog>` + `/invoice/:orderNumber` | Owner JWT / Guest Token | `POST /api/v1/payments/`, `GET /api/v1/payments/:id/status/`, `POST /api/v1/payments/:id/verify/` |
| 11 | **Cash on Delivery (COD)** | `/checkout` -> `/invoice/:orderNumber` | Owner JWT / Guest Token | `POST /api/v1/orders/checkout/`, `POST /api/v1/payments/` (`payment_method: 'COD'`) |
| 12 | **Login & Registration** | `/login`, `/auth/callback/google` | `guestOnlyGuard` | `POST /api/v1/auth/{login,register,google,refresh,logout}/` |
| 13 | **Customer Profile & Security** | `/profile` (`?tab=info`, `?tab=security`) | `customerAuthGuard` | `GET/PATCH /api/v1/users/me/`, `POST /api/v1/auth/password/change/` |
| 14 | **Address Management** | `/profile?tab=addresses` | `customerAuthGuard` | `GET/POST/PATCH/DELETE /api/v1/addresses/` |
| 15 | **Order History & Invoice** | `/profile?tab=orders`, `/invoice/:orderNumber` | `customerAuthGuard` / Token | `GET /api/v1/orders/`, `GET /api/v1/orders/:orderNumber/` |
| 16 | **Order Tracking (& Rider)** | `/tracking`, `/tracking/:trackingNumber`, `/rider/:trackingNumber` | Public (`riderAuthGuard` on `/rider`) | `GET /api/v1/orders/tracking/:num/`, `PATCH /api/v1/orders/tracking/:num/location/` |

---

## 2. Page-by-Page Redesign Blueprints

### 2.1 Global Navigation & Footer (Decomposed from 1,252-line `header.ts`)
- **Top Utility Strip (`32px` height):** Phnom Penh complimentary delivery threshold (`"Complimentary Phnom Penh Standard delivery on orders over $100"`), currency reference (`USD $ / KHR ៛ @ 4,100`), Direct Order Tracking link (`/tracking`), and `<ec-theme-toggle>` (Light / Dark).
- **Main Sticky Header (`64px` height):**
  - Left: Primary SVG Brand Lockup (`logo-primary-light.svg` / `logo-primary-dark.svg`).
  - Center (Desktop `>= 1024px`): Dynamic Category & Audience Mega-Menu (`Men`, `Women`, `Unisex`, `Footwear`, `Accessories`, `Full Archive`) populated from real active categories—zero dead links!
  - Right: Predictive Search trigger (`/` or `Ctrl+K`), Wishlist drawer button with live badge, Account menu/avatar, and Shopping Bag drawer button with live count.
  - Mobile (`< 1024px`): Accessible `44x44px` menu trigger opening `<ec-drawer side="left">` with accordion departments, quick tracking link, and account entry.
- **Architectural Footer:** Brand manifesto & Phnom Penh studio hours (Toul Kork Hub), real route links only (Departments, Track Parcel, Account, Shipping & Returns summary), accepted payment marks (**NBC Bakong KHQR** & **Cash on Delivery USD/KHR**), and theme selector.

### 2.2 Homepage (`/`) — Varied Editorial Rhythm (`RHYTHM 3`)
Sections deliberately vary composition to avoid repetitive card-grid monotony:
1. **Interactive Tactile Hero (`ClothingRackComponent` Refined):** Preserves and refines the signature physics garment rack (`prefers-reduced-motion` static grid mode supported), paired with an editorial display headline (`--ec-font-display`), live capsule switcher (`Essential Linen`, `Heavyweight 450 GSM`, `Tailored Trousers`, `Footwear`), and direct `"Shop the Capsule"` CTA.
2. **Asymmetric Department Showcase (2-Column Editorial Split + Secondary Stack):** Large `4:5` hero frame for Apparel paired with stacked Footwear and Daily Accessories frames, dynamically displaying **real product counts** from `product-service` (never hardcoded `"14 Styles"`).
3. **Curated New Arrivals Rail (4-Up Desktop / 2-Up Mobile Product Grid):** Uses `<app-product-card>` (`4:5` portrait well, subtle secondary image hover crossfade, color swatch dots, fabric weight tag e.g. `280 GSM Organic Cotton`, and `<ec-money>` price).
4. **Material Craft & Provenance Strip (Editorial Split, Non-Card Layout):** Explains the three core fabrics actually present in the catalog (European Flax Linen, Heavyweight Loopback Cotton, Wrinkle-Resistant Travel Twill) with direct filter deep-links (`/catalog?search=linen`).
5. **Phnom Penh Fulfillment & Bakong Trust Band:** Concrete service commitments (1–3h Phnom Penh Express Rider, 24–48h 25-Province Delivery, Instant NBC Bakong KHQR & Doorstep COD). Zero fabricated customer quotes or fake star counts.

### 2.3 Product Catalog (`/catalog`), Category Pages (`/categories/:slug`) & Search (`/search`)
- **Category Landing Page (`/categories/:slug`):** Breadcrumb trail (`Home / Apparel / Tops & Shirts`), editorial category title & concise description from `Category.description`, horizontal subcategory quick-filter pills, active filter chips bar, result count + sort selector (`Featured`, `Price: Low to High`, `Price: High to Low`, `Newest`), and server-paginated 4-column desktop / 3-column tablet / 2-column mobile grid.
- **Desktop Filter Sidebar & Mobile Filter Bottom-Sheet:** Audience (`Men`, `Women`, `Unisex`, `Kids`), Department, Subcategory, Size availability, In-Stock toggle, and Price range—100% synchronized with URL query parameters so filtered views are shareable and browser-back-safe.
- **Predictive Search Drawer & `/search` Page:** Typing in the header search drawer previews up to 5 matching products (thumbnail, title, fabric, USD/KHR price) + matching categories after `250ms` debounce, with keyboard arrow navigation and `"View all X results for '...'"` routing to `/search?q=...`.

### 2.4 Product Details Page (`/products/:slug`)
- **Desktop 12-Column Split (`7 cols` Gallery / `5 cols` Sticky Buy Box):**
  - **Gallery:** Vertical thumbnail rail + high-resolution `4:5` primary stage (`fetchpriority="high"`) + click-to-zoom native `<ec-dialog>` lightbox; mobile uses CSS scroll-snap carousel with pagination counter (`1 / 4`).
  - **Buy Box:** Breadcrumbs, Category & Fabric pill, Product Title (`--ec-text-display-lg`), dual `<ec-money>` (`$58.00 · 237,800 ៛`), live stock status badge (`In Stock`, `Only 3 left in M`, or `Sold Out`), interactive Color Swatch selector (updating active variant images), tactile Size Matrix buttons (`XS`–`XL`, unavailable sizes crossed with `aria-disabled="true"`), Quantity stepper, full-width Terracotta **"Add to Bag"** button + **"Save to Wishlist"** button (preserving exact `variantId`!), and structured `<details>` disclosures for *Fabric & Care*, *Size & Fit Guide*, and *Cambodia Delivery Rates*.

### 2.5 Shopping Cart (`/cart` + Drawer) & Wishlist (`/wishlist` + Drawer)
- **Free Delivery Progress Indicator:** Visual progress bar calculating exact remaining USD needed to unlock **Free Phnom Penh Standard Delivery (`>= $100.00`)**.
- **Line Item Controls:** Checkbox partial-checkout selection, `4:5` thumbnail linked to PDP, color/size/SKU caption, live stock warning if requested quantity exceeds current `product-service` stock, quantity stepper, `"Move to Wishlist"`, and remove button.
- **Transparent Order Summary:** Displays Subtotal, estimated Cambodia shipping tier preview, server-aligned tax breakdown, and prominent dual total (`USD $` + `KHR ៛`).
- **Wishlist:** Supports size switching directly on saved cards and 1-click **"Move to Bag"** carrying the exact `variantId` and SKU.

### 2.6 Checkout (`/checkout`), Bakong KHQR & Cash on Delivery Experiences
- **Clean 2-Column Layout (`7 cols` Progressive Form / `5 cols` Sticky Order Summary; collapsible summary drawer on mobile):**
  1. **Step 1 — Contact & Cambodia Delivery Address:** If signed in, displays a 1-click **Saved Address Picker** (cards from `/api/v1/addresses/`) plus `"Use a new address"`. Reactive Form validates Full Name, Cambodia Phone (`0xx` / `+855`), optional Telegram `@handle` (for rider coordination), `City / Province` (Phnom Penh + 24 provinces), cascading Phnom Penh `Khan / District`, `Sangkat / Commune`, Street Address, and Delivery Landmark.
  2. **Step 2 — Delivery Method:** Live options fetched from `GET /api/v1/orders/shipping-methods/` (`Phnom Penh Express 1–3h $2.50`, `Phnom Penh Standard $1.50 / FREE >= $100`, `Provincial 24–48h $3.50`) with dynamic ETA badges.
  3. **Step 3 — Payment Method (Honest, High-Trust Selection):**
     - **Option A — NBC Bakong KHQR (Instant Mobile Banking):** Displays supported Cambodian bank apps (ABA Pay, ACLEDA, Wing, Bakong). Clicking **"Place Order & Generate KHQR"** creates the order & stock reservation (`15:00` countdown) and opens the redesigned **Bakong KHQR Payment Dialog**:
       - Official red-header KHQR card geometry with merchant name, exact `USD` & `KHR` amount, high-contrast QR canvas, downloadable QR PNG button (for mobile shoppers paying inside their banking app), live 3-second polling status indicator (`"Waiting for scan..."` -> `"Verifying with Bakong..."` -> `"Payment Confirmed"`), and explicit reservation expiry timer. *(Dev-only sandbox confirm button exists strictly when `!environment.production && sandboxEnabled`, clearly badged `DEV SANDBOX`).*
     - **Option B — Cash on Delivery (COD in USD or KHR):** Displays clear doorstep handoff instructions (exact dual USD/KHR total to prepare for courier, phone confirmation notice) and immediately transitions to the confirmed Order Receipt & Live Tracking page upon submission.

### 2.7 Authentication, Customer Profile, Address Book, Order History & Live Tracking
- **Auth (`/login`):** Focused tabbed card (`Sign In` / `Create Account`), password visibility toggle, verified Google OAuth 2.0 button (hidden or cleanly disabled with tooltip if `googleClientId` is unconfigured rather than throwing), and dev demo accounts hidden strictly behind `!environment.production`.
- **Customer Account Hub (`/profile`):**
  - **Personal Info:** Live `GET/PATCH /api/v1/users/me/` Reactive Form (`First Name`, `Last Name`, `Phone`, `Telegram`).
  - **Address Book:** Multi-card grid of saved Cambodia addresses with `Default` badge, `Set as Default`, `Edit` dialog, and `Delete` confirmation.
  - **Order History:** Server-paginated list from `GET /api/v1/orders/` showing status badge, payment state, dual total, item thumbnails, `"View Tax Invoice"`, and `"Track Shipment"`.
  - **Security:** Live Password Change form (`POST /api/v1/auth/password/change/`) with strength meter and `"Sign out of session"` (`POST /api/v1/auth/logout/`).
- **Order Tracking (`/tracking`, `/tracking/:trackingNumber`):** Clean lookup card by `KH-YYYYMMDD-XXXX` tracking code; split desktop/stacked mobile view pairing a vertical **5-stage Fulfillment Stepper** (`Order Confirmed -> Packed at Toul Kork Hub -> Picked Up -> Out for Delivery -> Delivered`), masked recipient privacy card, courier vehicle summary, and **Leaflet + OSRM Route Map** (dark-mode tile adaptation included).
