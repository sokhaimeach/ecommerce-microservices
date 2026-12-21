# Reusable Angular Design System Specification (`@ec/ui`)

**Package Path:** `packages/ui` (`@ec/ui`)  
**Framework:** Angular 21.2 Standalone + Signals (`OnPush`) · Tailwind CSS v4 Semantic Tokens  
**Themes:** Full **Light** and **Dark** Mode Support (`[data-theme="light"]` / `[data-theme="dark"]` + `system` preference sync)  
**Accessibility Target:** WCAG 2.2 Level AA

---

## 1. Architecture: Shared Primitives, Distinct Surface Personalities

To eliminate duplicated buttons, inputs, modals, drawers, toasts, and skeletons across `apps/web` and `apps/admin`—while keeping the **Storefront** warm and editorial and the **Admin Console** crisp and high-density—we introduce a lightweight workspace package **`packages/ui` (`@ec/ui`)** structured in two layers:

```text
packages/ui/
├── package.json                  # "@ec/ui", workspace peerDependencies (@angular/core ^21.2.0)
├── tsconfig.json                 # Extends @ec/typescript-config/base.json
├── styles/
│   ├── tokens.css                # Core CSS variables, Light/Dark palettes, spacing, radii, shadows, motion
│   ├── theme-storefront.css      # Storefront density & editorial display typography bindings
│   └── theme-admin.css           # Admin compact operational density & table/panel bindings
└── src/
    ├── index.ts                  # Public barrel export
    ├── theme/
    │   └── theme.service.ts      # Signal-based ThemeService ('light' | 'dark' | 'system') + localStorage + SSR-safe media listener
    └── components/
        ├── button/               # <ec-button>
        ├── input/                # <ec-input>, <ec-textarea>, <ec-select>, <ec-checkbox>, <ec-switch>
        ├── form-field/           # <ec-form-field> (label, hint, accessible aria-describedby error message)
        ├── badge/                # <ec-badge> (semantic status pills with optional leading status dot/icon)
        ├── card/                 # <ec-card> (surface, subtle, interactive, bordered)
        ├── dialog/               # <ec-dialog> (native <dialog> modal with Escape, backdrop click & focus restoration)
        ├── drawer/               # <ec-drawer> (left/right/bottom sheet with focus trap & reduced-motion support)
        ├── data-table/           # <ec-data-table>, <ec-pagination>, <ec-table-toolbar>
        ├── alert/                # <ec-alert> (inline contextual info/success/warning/danger callouts)
        ├── toast/                # <ec-toast-region> + ToastService (aria-live="polite" notifications)
        ├── skeleton/             # <ec-skeleton> & <ec-spinner>
        ├── empty-state/          # <ec-empty-state> (icon, heading, concise explanation, primary recovery CTA)
        ├── breadcrumbs/          # <ec-breadcrumbs>
        ├── tabs/                 # <ec-tabs> (routed or signal-controlled WAI-ARIA tablist)
        └── money/                # <ec-money> (consistent dual USD $ + KHR ៛ tabular display pipe/component)
```

---

## 2. Foundation Design Tokens (`packages/ui/styles/tokens.css`)

### 2.1 Typography Scale
Bounded modular scale preventing arbitrary one-off font sizes:

| Token | Size / Line-Height | Tracking | Weight | Primary Usage |
| :--- | :--- | :--- | :--- | :--- |
| `--ec-text-display-xl` | `clamp(2.25rem, 4vw, 3.5rem)` / `1.08` | `-0.02em` | `400` (`--ec-font-display`) | Storefront Hero & Editorial Collection H1 |
| `--ec-text-display-lg` | `clamp(1.75rem, 2.8vw, 2.5rem)` / `1.14` | `-0.015em` | `400` (`--ec-font-display`) | Storefront Category / Section H2 |
| `--ec-text-h1` | `1.5rem` (`24px`) / `1.25` | `-0.02em` | `700` (`--ec-font-sans`) | Admin Page H1, Checkout & Profile H1 |
| `--ec-text-h2` | `1.125rem` (`18px`) / `1.35` | `-0.01em` | `600` (`--ec-font-sans`) | Card/Panel Titles, Drawer Headers |
| `--ec-text-body-lg` | `1rem` (`16px`) / `1.6` | `0` | `400` | PDP Descriptions, Storefront Form Inputs (`>=16px` prevents iOS zoom!) |
| `--ec-text-body` | `0.875rem` (`14px`) / `1.5` | `0` | `400/500` | Standard UI copy, product card titles, Admin controls |
| `--ec-text-caption` | `0.75rem` (`12px`) / `1.4` | `0.02em` | `500/600` | Table column headers, timestamps, SKU/KHR secondary sub-labels |

### 2.2 Spacing, Grid & Sizing Scale (`4px` Base Unit)
- **Control Heights (Intentional Density Separation):**
  - `sm` (`32px` / `2rem`): Compact admin table action buttons & filter pills (`>= 44px` hit area on coarse touch pointers via `@media (pointer: coarse)`).
  - `md` (`40px` / `2.5rem`): Default Admin inputs & buttons.
  - `lg` (`46px` / `2.875rem`): Default Storefront inputs, size selectors, and primary conversion CTAs.
- **Container Grids:**
  - Storefront (`--ec-container-store`): `max-w-[1360px]` with `16px` mobile / `32px` tablet / `48px` desktop horizontal gutters; 4-column mobile, 8-column tablet, 12-column desktop layout grid.
  - Admin (`--ec-container-admin`): Fluid full-width workspace (`max-w-[1680px]`) inside the sidebar shell for wide order/inventory data tables and split dispatch maps.

### 2.3 Border Radius & Elevation Hierarchy (Purpose-Driven, Never Pill-Everywhere)
- `--ec-radius-xs` (`4px`): Swatches, inline SKU tags, checkboxes.
- `--ec-radius-sm` (`6px`): Inputs, buttons, select controls, status badges (architectural tailored corners, **never** full pills on inputs or cards).
- `--ec-radius-md` (`10px`): Cards, dialogs, dropdown menus, KHQR payment frame.
- `--ec-radius-lg` (`16px`): Mobile bottom sheets and slide-over drawers.
- **Elevation (3 Strict Levels Only):**
  - `Level 0 (Flat + 1px Border)`: Product cards, data tables, KPI cards, form sections (clean editorial/operational hierarchy without floating card soup).
  - `Level 1 (--ec-shadow-popover)`: Sticky header on scroll, dropdown menus, map tooltips.
  - `Level 2 (--ec-shadow-modal)`: Slide-over drawers (`<ec-drawer>`), modal `<ec-dialog>`, and toast notifications.

---

## 3. Core Component Contracts (All 15 Primitives)

| Component | Variants & Sizes | Accessibility & Behavioral Contract |
| :--- | :--- | :--- |
| **1. Buttons (`<ec-button>`)** | `variant`: `'primary'` (Terracotta CTA), `'secondary'` (Charcoal/Ink), `'outline'`, `'ghost'`, `'danger'`<br/>`size`: `'sm' \| 'md' \| 'lg'`<br/>`loading`: `boolean` | Native `<button>` (or `<a ecButton>` for links); locks width and shows inline spinner + `aria-busy="true"` when `loading()`; enforces `cursor: pointer` and `disabled` `cursor: not-allowed`. |
| **2. Inputs (`<ec-input>`, `<ec-select>`, `<ec-textarea>`)** | Text, email, password (with show/hide toggle button), search, number, Cambodia phone, native/custom select | Implements Angular `ControlValueAccessor` + Signal inputs; `16px` mobile font floor on storefront; clear button on search inputs; `aria-invalid` bound automatically to Reactive Form control state. |
| **3. Form Fields (`<ec-form-field>`)** | Wraps label, optional badge, input slot, helper hint, and field error | Automatically links `<label [for]="id">` and `<p [id]="errorId" role="alert">` via `aria-describedby` so screen readers announce exact validation guidance immediately. |
| **4. Data Tables (`<ec-data-table>`)** | Sortable columns, sticky header, row selection checkboxes, compact/comfortable density, mobile responsive disclosure | Semantic `<table>`, `<caption class="visually-hidden">`, `<th scope="col" [attr.aria-sort]>`; horizontal keyboard-accessible scroll container (`tabindex="0"`) with sticky right action column; built-in loading skeleton rows and empty-state slot. |
| **5. Cards (`<ec-card>`)** | `'default'` (bordered surface), `'subtle'` (limestone well), `'interactive'` (hover border contrast) | Semantic `<article>` or `<section>` wrapper with optional header, body, and footer content projection slots. |
| **6. Dialogs (`<ec-dialog>`)** | `'sm'` (`420px` confirm), `'md'` (`560px` KHQR / restock), `'lg'` (`760px` category/user editor) | Built on native HTML `<dialog>` (`showModal()`); traps focus, closes on `Escape` (unless `preventClose` during active payment commit), locks background scroll, and restores focus to trigger element on close. |
| **7. Drawers (`<ec-drawer>`)** | `side`: `'right'` (Bag, Wishlist, Order Quick-Inspect, Courier Telemetry), `'left'` (Mobile Nav), `'bottom'` (Mobile Filter Sheet) | Smooth GPU-composited `transform: translate3d` (`220ms cubic-bezier(0.16, 1, 0.3, 1)`), instant under `prefers-reduced-motion: reduce`; `Escape` & backdrop dismiss; `aria-modal="true"`. |
| **8. Navigation Primitives** | `<ec-breadcrumbs>`, `<ec-tabs>`, `<ec-pagination>`, Skip-to-content link | `aria-current="page"` on active breadcrumb/nav link; arrow-key roving tabindex on `<ec-tabs>`; URL query-synced page links on `<ec-pagination>`. |
| **9. Alerts (`<ec-alert>`)** | `'info'`, `'success'`, `'warning'`, `'danger'` (e.g., Sandbox/Offline Fixture Mode banner, payment failure callout) | Paired status icon + high-contrast border/tint (never color alone); optional retry action slot. |
| **10. Notifications / Toasts (`ToastService`)** | Non-blocking stacked notifications (`top-right` desktop, `bottom-center` mobile) | `role="status"` (`aria-live="polite"`) for confirmations ("Added to bag") and `role="alert"` for errors; pauses auto-dismiss timer on `:hover` and `:focus-within`. |
| **11. Loading Indicators (`<ec-skeleton>`, `<ec-spinner>`)** | Product card skeleton (`4:5` ratio), table row skeleton, KPI card skeleton, inline button spinner | Geometry matches loaded content `1:1` to guarantee `CLS = 0`; shimmer animation disabled under `prefers-reduced-motion`. |
| **12. Empty States (`<ec-empty-state>`)** | Empty bag, empty wishlist, zero filter matches, zero orders, zero stock movements | Minimal purposeful line icon, clear human explanation ("No pieces match your selected filters"), and 1 primary recovery button ("Clear all filters"). |
| **13. Status Badges (`<ec-badge>`)** | Order (`PENDING..CANCELLED`), Payment (`UNPAID`, `PAID`, `REFUNDED`), Stock (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`) | Canonical single mapping from `@ec/types` enums to verified light/dark semantic tokens so Storefront and Admin always show identical status language. |
| **14. Dual-Currency Money (`<ec-money>`)** | Primary USD (`$49.00`) + optional inline/stacked KHR (`200,900 ៛`) | Centralizes `khrExchangeRate` (`4100` default or order snapshot rate) and `tabular-nums` formatting across Product Cards, Cart, Checkout, KHQR, Invoices, and Admin ledgers. |
| **15. Theme Switcher (`<ec-theme-toggle>`)** | `'light' \| 'dark' \| 'system'` | Accessible segmented control / button updating `<html data-theme="...">` before first paint via inline bootstrap script in `index.html` (zero flash of wrong theme!). |

---

## 4. Light & Dark Theme Strategy

- **Storefront Default:** Defaults to **Light Mode** (*Raw Alabaster `#FAF8F5`*) because natural linen and earth-toned apparel photography reads truest on warm daylight paper, while providing a **1-click Light / Dark / System toggle** in the header utility bar and footer (with every page, drawer, KHQR card, and Leaflet map container verified in Dark Mode).
- **Admin Dashboard Default:** Respects **System Preference** (`prefers-color-scheme`) with a prominent **1-click Light / Dark toggle** in the Admin topbar, enabling zero-glare Dark Mode (`#121211` / `#1B1A19`) for warehouse inventory teams and evening Phnom Penh courier dispatchers.
