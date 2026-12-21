# Brand Identity & Visual Guidelines

**Status:** **APPROVED — Concept C: `CLOTHES` (Refined Atelier Overhaul)** *(Approved 2026-12-20)*  
**Scope:** Step 3 (Brand Identity) & Step 4 (Approved Logo Direction & SVG Asset System) of the Design Workflow.

> **Stakeholder Decision Recorded (2026-12-20):** **Concept C (`CLOTHES` — Refined Atelier Overhaul)** is selected as the official brand identity. We retain the **`CLOTHES`** brand name and Cambodia Accessible Conscious Luxury business identity while executing a **100% professional visual transformation**—retiring `/images/logoDevs.png` and the plain `"C"` admin square box permanently in favor of the bespoke **Folded Lapel & Tailor's Stitch SVG Emblem**, custom wordmark lockups, Light/Dark color tokens, editorial + geometric typography, and adaptive favicon suite in `TASK-022`.

---

## 1. Critique of Existing Brand ("Clothes™")

The existing documentation (`apps/web/docs/BRAND_DOCUMENTATION.md`) establishes a thoughtful strategic niche: **Accessible Conscious Luxury** focused on breathable natural linens, heavyweight organic cottons, and curated footwear for urban Cambodia professionals.

However, the visual execution suffers from three major brand weaknesses:
1. **Generic Placeholder Naming & Mark:** Naming the store `"Clothes™"` and rendering a plain rounded box containing the letter `"C"` in the admin portal looks like an unbranded wireframe starter template rather than a flagship label.
2. **Disconnected Cultural Place:** Despite deeply localized Cambodia engineering (Phnom Penh Khans/Sangkats, NBC Bakong KHQR, dual USD/KHR pricing, Telegram courier handoff), the visual identity has zero connection to modern Phnom Penh architectural craft or textile heritage.
3. **Unresolved Typography:** Documentation prescribes `Playfair Display`, live HTML loads `Plus Jakarta Sans`, and numeric currency tables lack consistent monospaced/tabular alignment for dual `$` / `៛` pricing.

---

## 2. Three Brand & Logo Concepts for Stakeholder Selection

We present **three distinct, high-craft brand directions**—two elevated brand identities and one heritage evolution that preserves the existing `"Clothes"` name if preferred:

### Concept A (Recommended): **KROMA** (`KROMA ATELIER`)
- **Brand Story & Positioning:** Named in quiet homage to Cambodia's iconic woven textile (*Kroma*), reinterpreted through **contemporary Phnom Penh architectural minimalism** (inspired by New Khmer Architecture's clean sun-breaker geometry and tactile raw materials: terracotta clay, limestone, and unbleached linen).
- **Tagline:** *Architectural Essentials for Tropical Living.*
- **Logo Concept — "The Warp & Weft Monogram":**
  - **Symbol Geometry (`24x24` SVG grid):** Two interlocking orthogonal woven bands forming both an abstract textile loom corner and a subtle architectural `"K"` aperture, constructed with crisp `2.25px` geometric strokes and `45°` tailored miter cuts. Works crisply from `16x16px` favicon up to garment woven labels.
  - **Wordmark:** Custom-kerned uppercase geometric serif/grotesque lockup `K R O M A` with a subtle micro-weaver bar on the crossbar of the `A`.

```text
   Concept A Symbol Blueprint (24x24 Vector Grid)
   ┌──────────────────────┐
   │  ███    ██████████   │   <- Horizontal weft beam (terracotta accent optional)
   │  ███    ███          │
   │  ███ ██████          │   <- Interlocking loom knot / architectural K-joint
   │  ██████ ███          │
   │  ███    ███          │
   │  ███    ██████████   │
   └──────────────────────┘
   Lockup: [Loom Mark]  K R O M A
   Sub-lockup (Admin):  [Loom Mark]  KROMA · Atelier Ops
```

### Concept B: **SOVANN** (`SOVANN STUDIO`)
- **Brand Story & Positioning:** Derived from *Sovann* (golden/radiant craft), positioned as an **quiet-luxury Southeast Asian resort & tailored wardrobe house** emphasizing natural flax, raw silk-cotton blends, and relaxed architectural tailoring.
- **Logo Concept — "The Sun-Screen Colonnade Mark":**
  - **Symbol Geometry:** Three vertical architectural louvers angled at `18°` inside a square tailored frame, forming negative-space `"S"` light channels inspired by Phnom Penh mid-century tropical brise-soleil facades.
  - **Accent Shift:** Replaces terracotta with **Burnished Ochre / Raw Umber (`#8F5B34`)** on warm travertine stone (`#F9F7F2`).

### Concept C: **CLOTHES™** (*Refined Atelier Overhaul — Keep Existing Name*)
- **Brand Story & Positioning:** Preserves the exact name **`CLOTHES`** for 100% continuity with existing academic/project documentation while **eliminating every generic placeholder look**.
- **Logo Concept — "The Folded Lapel & Seam Mark":**
  - **Symbol Geometry:** A continuous geometric ribbon folding at `90°` into a tailored garment lapel / collar silhouette forming an abstract `"C"` aperture with two precision tailor's bar-tack stitch ticks.
  - **Lockup:** `[Folded Lapel Mark]  CLOTHES` (Storefront) and `[Folded Lapel Mark]  CLOTHES · Operations` (Admin), retiring the plain `"C"` square box permanently.

---

## 3. Brand Color Architecture (Light & Dark Modes)

Designed around **3 core neutrals + 1 deliberate signature accent** (compliant with WCAG 2.2 AA `>= 4.5:1` contrast in both Light and Dark themes):

### 3.1 Core Brand Palette (Shared DNA, Calibrated per Surface)

| Semantic Role | Token Name | Light Mode Hex | Dark Mode Hex | Purpose & Contrast Guarantee |
| :--- | :--- | :--- | :--- | :--- |
| **Canvas (Page Bg)** | `--ec-bg-canvas` | `#FAF8F5` *(Raw Alabaster)* | `#121211` *(Obsidian Loom)* | Warm organic base that flatters garment photography without harsh blue-white glare. |
| **Surface (Card/Panel)** | `--ec-bg-surface` | `#FFFFFF` *(Crisp Cotton)* | `#1B1A19` *(Charcoal Weave)* | Primary container surface for checkout, drawers, and admin tables. |
| **Subtle Surface** | `--ec-bg-subtle` | `#F2EFE9` *(Warm Limestone)* | `#242321` *(Basalt Stone)* | Product image wells (`4:5`), filter chips, table headers. |
| **Primary Ink** | `--ec-text-primary` | `#161615` *(Sumi Charcoal)* | `#F5F3EE` *(Chalk Linen)* | `> 15:1` contrast against canvas and surface in both modes. |
| **Secondary Ink** | `--ec-text-secondary` | `#575551` *(Weathered Stone)* | `#B5B1A8` *(Raw Flax)* | `>= 6.2:1` WCAG AA contrast for descriptions, labels, and metadata. |
| **Structural Border** | `--ec-border-subtle` | `#E5E0D8` *(Flax Thread)* | `#2E2C29` *(Dark Seam)* | Crisp `1px` architectural hairlines separating layout zones. |
| **Brand Accent** | `--ec-accent-primary` | `#9E4F3B` *(Mekong Terracotta)* | `#C86D55` *(Kiln Terracotta)* | Reserved **strictly** for primary conversion CTAs, active indicators, and focus rings (`>= 4.6:1` contrast). |
| **Accent Hover** | `--ec-accent-hover` | `#813D2C` *(Deep Clay)* | `#D9826B` *(Lit Clay)* | Tactile hover/active state feedback. |

### 3.2 Functional & Semantic Status Tokens

| Status | Light Text / Bg / Border | Dark Text / Bg / Border | Usage |
| :--- | :--- | :--- | :--- |
| **Success / Verified** | `#1F5135` / `#ECF5F0` / `#B9DEC8` | `#86D4A5` / `#132A1E` / `#234D36` | Paid KHQR, In-Stock, Delivered, Healthy Gateway |
| **Warning / Pending** | `#854D0E` / `#FEF9E7` / `#F5D98E` | `#F5C469` / `#2B1F0B` / `#573E14` | Low Stock (`<= 5`), Pending KHQR Scan, Out for Delivery |
| **Danger / Critical** | `#9F1D2C` / `#FDF0F1` / `#F2B8BF` | `#F48995` / `#2D1115` / `#5C2129` | Out of Stock, Cancelled, Failed Payment, Validation Error |
| **Info / Dispatch** | `#1E4E79` / `#EFF6FC` / `#B8D4EE` | `#8CC2F2` / `#112336` / `#224568` | Shipped, Courier Telemetry Active, Return Movement |

---

## 4. Typography System

Every typeface is chosen for a specific functional role and loaded deterministically with `font-display: swap` and metric-compatible fallbacks to prevent Cumulative Layout Shift (CLS):

1. **Editorial Display (`--ec-font-display`): `Instrument Serif` (or `Newsreader` optical size 36–72pt)**
   - *Reason:* High-contrast editorial serif proportions bring recognizable fashion-house authority to Storefront hero headlines, collection titles, and category headers, distinguishing the storefront from generic SaaS templates. *(Not used in dense Admin data tables).*
2. **UI & Body Sans (`--ec-font-sans`): `Plus Jakarta Sans` (weights `400, 500, 600, 700`)**
   - *Reason:* Clean geometric-humanist proportions with open counters ensure effortless legibility across product cards, Cambodia address forms, and high-density Admin operations tables at `13px–16px`.
3. **Tabular Precision Mono (`--ec-font-mono`): `JetBrains Mono` (`font-variant-numeric: tabular-nums`)**
   - *Reason:* Enforces vertical digit alignment for dual `USD ($)` / `KHR (៛)` prices, SKU codes (`KRM-LIN-SHT-M`), order numbers (`ORD-20261220-8492`), tracking codes (`KH-...`), and KHQR MD5 hashes.

---

## 5. Iconography & Imagery Guidelines

- **Iconography Rules:**
  - Unified `1.75px` stroke weight on a `24x24` (`20x20` compact admin) optical grid via `@lucide/angular` across **both** `apps/web` and `apps/admin` (eliminating 40+ copy-pasted inline SVGs), supplemented by **custom bespoke SVGs** exclusively for Cambodia domain symbols: **NBC Bakong KHQR Emblem**, **Cambodia Moto-Courier Marker**, **Garment Fabric Weave/GSM Icon**, and **Brand Monogram**.
  - Zero decorative AI icons (no sparkles, stars, lightning bolts, or pointless button arrows). Every icon is `aria-hidden="true"` paired with visible text or an explicit `aria-label`.
- **Product Photography Framing:**
  - All catalog imagery uses a disciplined **`4:5` vertical portrait aspect ratio** (`aspect-[4/5]`) set against `--ec-bg-subtle` (`#F2EFE9` light / `#242321` dark) with `width` and `height` attributes set to eliminate layout shift, and `fetchpriority="high"` on the primary LCP hero/PDP image.

---

## 6. Brand Asset Deliverables Suite (To Be Generated in `TASK-021` Upon Concept Approval)

All vector brand assets will reside in a single shared asset source (`packages/ui/assets/brand/` synced cleanly to `apps/web/public/brand/` and `apps/admin/public/brand/`):

| File | Format & Dimensions | Purpose |
| :--- | :--- | :--- |
| `logo-primary-light.svg` | Vector SVG (viewBox `0 0 180 36`) | Storefront primary header lockup (Light theme) |
| `logo-primary-dark.svg` | Vector SVG (viewBox `0 0 180 36`) | Storefront dark theme & footer lockup |
| `logo-admin-lockup.svg` | Vector SVG (viewBox `0 0 200 36`) | Admin expanded sidebar lockup (`Brand · Operations`) |
| `logo-mark.svg` | Vector SVG (`24x24` / `64x64` grid) | Collapsed mini-sidebar emblem, invoice watermark, KHQR header badge |
| `logo-monochrome.svg` | `currentColor` Vector SVG | Printable thermal/A4 tax invoices & monochrome embroidery spec |
| `favicon.svg` | Adaptive SVG Favicon (`prefers-color-scheme`) | Crisp vector browser tab icon adapting automatically to OS light/dark tab bars |
| `favicon.ico` | Multi-size `16x16` + `32x32` ICO | Legacy browser fallback |
| `apple-touch-icon.png` & `icon-512.png` | `180x180` & `512x512` PNG + `site.webmanifest` | iOS home-screen & PWA installable app icons |
