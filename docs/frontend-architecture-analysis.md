# Frontend Architecture and UI Redesign Analysis

Last reviewed: 2026-12-17

## Purpose and scope

This document records the repository state before the frontend redesign. It is based on the checked-in Angular applications, shared TypeScript package, Django service routes/models, gateway configuration, tests, and existing product/design documentation.

The redesign scope is the two Angular applications under `apps/`. The five Django microservices, their schemas, migrations, API routes, and gateway topology are out of scope for modification.

## Executive summary

The repository is a pnpm/Turborepo monorepo with two separate Angular 21.2 standalone applications:

- `apps/web`: the customer storefront, served on port 4200.
- `apps/admin`: the protected operations portal, served on port 4201.

Both applications already contain substantial functionality and real gateway integrations. This differs from the original brief's statement that the backend is only initialized. The repository includes implemented authentication, catalog, inventory, cart, checkout, order, delivery, payment, and notification APIs with tests. The redesign must therefore preserve existing contracts rather than assume that the frontend is purely static.

The storefront already has a distinct warm editorial brand direction. Its primary issues are maintainability, component size, incomplete UI-state consistency, and limited test coverage rather than a total absence of design. The admin portal is functional but does not currently use the defining AdminLTE layout: it has a sticky top bar and floating bottom navigation instead of a responsive sidebar, content header/breadcrumbs, fluid main area, and footer.

Baseline verification on 2026-12-17:

- Storefront production build: passed.
- Admin production build: passed.
- Storefront unit tests: 2 passed.
- Admin unit tests: 2 passed.
- Automated component/interaction coverage is insufficient for a redesign of this size.
- Headless Chrome rendering was completed after applying environment-specific GPU flags. Mobile behavior was verified with Chrome device-metrics emulation at a true 390px CSS viewport; the inspected home and catalog pages both reported `scrollWidth === clientWidth === 390`.

## 1. Current project architecture

```text
ec-monorepo
├── apps
│   ├── web                 Angular 21 customer storefront
│   └── admin               Angular 21 operations portal
├── packages
│   ├── types               Shared TypeScript commerce/admin contracts
│   ├── py-common           Shared Python auth/permissions/response helpers
│   └── typescript-config   Shared TypeScript configuration
├── backend
│   ├── api-gateway         Nginx routing to five services
│   ├── services
│   │   ├── user-service
│   │   ├── product-service
│   │   ├── order-service
│   │   ├── payment-service
│   │   └── notification-service
│   └── ecommerce-django-backend
│       └── Legacy/migration reference implementation and handoff docs
├── infrastructure          Docker, Kubernetes, PostgreSQL, monitoring
└── docs                    Existing design and implementation plans
```

The root workspace uses pnpm 10 and Turborepo. Each Angular app has its own Angular CLI workspace configuration. Shared commerce/admin types are imported through `@ec/types`.

### Frontend runtime flow

```text
Customer browser (web :4200) ─┐
                              ├─> Nginx API gateway /api/v1
Admin browser (admin :4201) ──┘       ├─> user-service
                                      ├─> product-service
                                      ├─> order-service
                                      ├─> payment-service
                                      └─> notification-service
```

Both Angular applications use environment-defined gateway URLs. Functional HTTP interceptors attach authentication and handle token behavior. The admin additionally uses route guards.

## 2. Five microservices and evidenced responsibilities

### User service

Repository evidence: `backend/services/user-service/apps/accounts`.

Responsibilities:

- Customer registration and login.
- Separate administrator login.
- Google authentication exchange.
- Access-token refresh.
- Current-user retrieval/update.
- Authenticated user detail retrieval.
- Customer delivery-address CRUD.
- User profile data including phone and Telegram contact fields.

### Product service

Repository evidence: `backend/services/product-service/apps/catalog` and `apps/inventory`.

Responsibilities:

- Public category and product browsing.
- Admin product CRUD.
- Product categories, audience, department, subcategory, fabric, pricing, and merchandising flags.
- Product variants with SKU, size, color, override pricing, stock, and active/default states.
- Admin inventory listing and stock adjustment.
- Stock-movement history.
- Internal stock reservation, confirmation, and release for checkout coordination.

### Order service

Repository evidence: `backend/services/order-service/apps/cart` and `apps/orders`.

Responsibilities:

- Session/user carts and cart-item operations.
- Shipping-method discovery.
- Checkout and order creation.
- Customer/guest order lists and order details.
- Admin order queue, detail, status updates, and dashboard statistics.
- Order status history.
- Delivery shipment creation/state, courier/driver metadata, route coordinates, and timeline events.
- Public shipment tracking and rider location updates.
- Internal order/shipment status callbacks.

### Payment service

Repository evidence: `backend/services/payment-service/apps/payments`.

Responsibilities:

- Payment creation and lookup.
- Payment status and verification.
- Order-to-payment lookup.
- Bakong KHQR payload generation.
- Payment transaction references and audit events.
- Internal payment callbacks to the order workflow.

### Notification service

Repository evidence: `backend/services/notification-service/apps/notifications`.

Responsibilities:

- Internal notification creation.
- Notification list/detail retrieval.
- Channel, recipient, subject, status, retry, failure, and sent-time tracking.
- Current model choices include Telegram-oriented delivery.

## 3. Current Angular frontend assessment

### Technology and conventions

- Angular 21.2 with standalone components and functional providers.
- All routed pages are lazy-loaded with `loadComponent`.
- Angular signals/computed/effect are used extensively for local UI state.
- Tailwind CSS 4 is the styling system in both apps.
- RxJS 7.8 is present for HTTP and subscriptions.
- Leaflet supports customer tracking and admin dispatch maps.
- `qrcode` supports KHQR rendering in the storefront.
- Lucide Angular is installed only in the admin app.
- Most components use large inline templates; some single files exceed 500 lines and the storefront header exceeds 1,100 lines.

### Storefront structure and implemented routes

| Route                       | Current responsibility                                 | Redesign priority         |
| --------------------------- | ------------------------------------------------------ | ------------------------- |
| `/`                         | Editorial home, clothing rack/collections              | High                      |
| `/catalog`                  | Product grid, query-driven filters and drawer          | High                      |
| `/products/:id`             | Product detail and add-to-cart interaction             | High                      |
| `/cart`                     | Cart selection, quantities, summary                    | High                      |
| `/wishlist`                 | Saved products, audience filtering, move to cart       | Medium                    |
| `/checkout`                 | Authenticated delivery/payment form and KHQR flow      | High                      |
| `/invoice/:orderId`         | Printable order invoice/receipt                        | Medium                    |
| `/login`                    | Combined sign-in/registration/demo entry               | High                      |
| `/auth/callback/google`     | Google OAuth callback state                            | Preserve/low visual scope |
| `/profile`                  | Personal info, addresses, order history, security tabs | High                      |
| `/tracking`                 | Tracking-number search                                 | Medium                    |
| `/tracking/:trackingNumber` | Delivery detail, timeline, map                         | Medium                    |
| `/rider/:trackingNumber`    | Rider dispatch telemetry/update view                   | Medium                    |
| wildcard                    | Not-found state                                        | Low                       |

Implemented cross-page behavior that must be preserved:

- JWT/session handling and Google authentication.
- API-backed product and category data with current fallback behavior.
- Local cart and wishlist persistence.
- Cart/wishlist drawers and toast feedback.
- Query-parameter-driven catalog filters.
- Product variants, quantities, and cart selection.
- Cambodia-specific addresses and shipping choices.
- KHQR generation/verification and invoice generation.
- Guest-access order tokens where supported.
- Delivery tracking, Leaflet maps, and rider telemetry.
- Responsive header/footer and skip-link behavior.

### Admin structure and implemented routes

| Route                  | Current responsibility                            | Redesign priority |
| ---------------------- | ------------------------------------------------- | ----------------- |
| `/login`               | Admin sign-in                                     | High              |
| `/`                    | Stats, sales trajectory, recent orders, low stock | High              |
| `/orders`              | Search/filter/pagination and detail drawer        | High              |
| `/orders/:orderNumber` | Full order detail and status management           | High              |
| `/products`            | Product catalog and active-state management       | High              |
| `/products/new`        | Product creation form                             | High              |
| `/products/:id/edit`   | Product editing and variant matrix                | High              |
| `/inventory`           | Stock matrix and restock entry                    | High              |
| `/inventory/movements` | Stock movement ledger                             | Medium            |
| `/dispatch`            | Courier map, telemetry, and pending assignment    | High              |

Implemented admin behavior that must be preserved:

- Admin authentication, session restoration, guard, and interceptor.
- Gateway health polling.
- Global order/product search shortcut.
- API-backed dashboard statistics.
- Orders, order detail/drawer, and status updates.
- Product CRUD and variant editing.
- Inventory filtering, adjustments, and movements.
- Dispatch map, courier selection, and telemetry UI.
- Loading, error, and empty-state handling already present on many pages.

### What is working well

- Storefront and admin are already separated at application boundaries.
- Routes are lazy-loaded and components are standalone, matching Angular 21 guidance.
- Shared domain contracts exist in `packages/types`.
- Semantic labels, table captions, skip links, focus styles, and native dialogs appear in multiple areas.
- Existing brand documentation gives the storefront a concrete voice, palette, and merchandising direction.
- Real APIs are abstracted behind `ApiService`, `AuthService`, and `AdminApiService` rather than called directly from templates.
- Builds are within configured budgets and pass before redesign work begins.

### Current UI and maintainability problems

1. **Admin shell does not match AdminLTE's defining information architecture.** There is no persistent responsive sidebar, content header/breadcrumb region, or footer. The floating bottom navigation limits scalability and consumes mobile focus/viewport space.
2. **Admin styles are visually consistent but template-specific.** Repeated hard-coded colors, card shells, controls, badges, and page headings should become shared admin patterns/tokens.
3. **Storefront design tokens are incomplete.** Global color variables exist, but spacing, radii, elevation, control heights, and state colors are still repeated as utility strings.
4. **Very large inline components raise change risk.** The storefront header, checkout, admin dashboard, order drawer/detail, product form, and several map/interaction components combine markup, presentation, and orchestration in one file.
5. **Brand typography is inconsistent with its documentation.** The live CSS names Plus Jakarta Sans/Inter while brand documentation calls for Playfair Display/Inter, and no robust local or configured web-font loading strategy is evident. The redesign should choose one verified direction and avoid invisible font assumptions.
6. **State treatment is uneven.** Some pages have polished loading/error/empty states; other forms and profile tabs rely on toast-only feedback or native validity without a consistent field-error component.
7. **Potentially misleading offline checkout behavior exists.** Checkout currently creates a local order after an API failure and continues toward invoice/KHQR sandbox flow. This is useful for demos but must be visibly labeled and isolated as demo/offline behavior so it cannot resemble a successful production API transaction.
8. **Tests cover only application-shell smoke behavior.** Critical catalog, cart, checkout, auth, filters, dialogs, admin guards, status changes, and responsive navigation have no focused automated coverage.
9. **Architecture naming is partially generic.** `core/services` and `shared/components` are workable at the current size, but future extraction should stay feature-oriented rather than becoming a broad dumping ground.
10. **The brief and repository state conflict.** Backend behavior is already implemented. Destructive replacement with mock-only services would break working integration.

## 4. Proposed frontend architecture

Keep the two-application boundary. Do not merge storefront and admin into one router or force their visual systems to share components.

### Storefront

```text
apps/web/src/app
├── core
│   ├── auth and HTTP infrastructure
│   ├── persistence adapters
│   └── application-wide feedback
├── layout
│   ├── storefront-header
│   ├── storefront-footer
│   └── storefront-shell concerns
├── features
│   ├── home
│   ├── catalog
│   ├── product-detail
│   ├── cart
│   ├── checkout
│   ├── wishlist
│   ├── account
│   └── tracking
└── shared
    ├── commerce UI (product card, price, quantity, status)
    └── generic UI only when reused by multiple features
```

The proposed folders describe the target direction, not a requirement for a broad file move. Extraction should occur only while a touched component benefits from it.

### Admin

```text
apps/admin/src/app
├── core
│   ├── auth/guards/interceptors
│   └── admin API facade
├── layout
│   ├── admin-shell
│   ├── admin-topbar
│   ├── admin-sidebar
│   ├── admin-page-header
│   └── admin-footer
├── features
│   ├── dashboard
│   ├── orders
│   ├── products
│   ├── inventory
│   └── dispatch
└── shared
    └── admin UI primitives used by multiple features
```

### Shared package boundary

Retain `packages/types` for API/domain contracts shared by both apps. Do not create a cross-app visual component library: the storefront and admin have different users, density, navigation, and brand requirements.

## 5. Design direction

### Storefront: warm editorial commerce

- Preserve the existing Clothes brand palette: warm canvas, charcoal, terracotta, and restrained forest success color.
- Favor product imagery, editorial pacing, and clear commerce actions over decorative dashboard-like cards.
- Use a compact announcement bar, calm responsive navigation, useful search, and predictable cart/wishlist access.
- Use a deliberate typographic pair that is actually loaded and measurable. If external font delivery is not desired, use a high-quality system-serif/system-sans fallback pair and document it.
- Establish consistent responsive product grids, filter patterns, price/availability hierarchy, form fields, and checkout progress.
- Preserve Cambodia-specific shipping, Bakong KHQR, Telegram contact, and delivery-tracking context.
- Ensure complete loading, empty, error, success, disabled, hover, and focus states.

### Admin: AdminLTE 4 structure with project-specific styling

AdminLTE 4's official layout has five regions: wrapper, header, sidebar, main content, and footer. The redesign will follow that information architecture with:

- Fixed desktop sidebar with collapse-to-mini behavior.
- Off-canvas sidebar on small screens with backdrop, Escape handling, and focus-safe controls.
- Top navbar with menu toggle, search, gateway state, storefront link, and user actions.
- Page-header/breadcrumb region driven by router metadata or a small shared component.
- Fluid content area optimized for tables, forms, charts, and maps.
- Footer with environment/build context where available.
- Clear sidebar active states and grouped navigation.

The implementation should be AdminLTE-inspired and structurally compatible while rendered with the existing Tailwind 4 stack. Installing AdminLTE would also introduce Bootstrap's CSS/runtime conventions, producing two competing frameworks. No AdminLTE or Bootstrap dependency should be added unless a later prototype proves that the benefits outweigh collision and bundle risks.

AdminLTE 5 is alpha as of this review; the stable production reference is AdminLTE 4.

## 6. Design-system foundations

Create separate token namespaces for storefront and admin. At minimum, define:

- Canvas, surface, elevated surface, border, text, muted text, primary action, success, warning, and danger colors.
- Sans/display typography families and a bounded type scale.
- 4px-based spacing scale.
- Control heights for compact, default, and touch contexts.
- Small/medium/large radii used intentionally rather than making every surface rounded.
- Two or three elevation levels.
- Responsive breakpoints aligned with current Tailwind defaults.
- Visible focus ring and reduced-motion behavior.

Reusable patterns should be extracted when two or more real pages need them. Immediate candidates are:

- Admin sidebar, topbar, page header/breadcrumb, footer, status badge, table toolbar, pagination, loading skeleton, empty state, and confirmation dialog.
- Storefront product card/grid, price display, quantity control, breadcrumbs, filter controls, form field/error, order status, and feedback states.

## 7. Dependency decisions

### Retain

- Angular 21.2 and Angular CLI/build tooling.
- TypeScript 5.9 and RxJS 7.8.
- Tailwind CSS 4 as the only utility/CSS framework.
- `@ec/types` shared contracts.
- Leaflet for existing map experiences.
- `qrcode` for current KHQR rendering.
- Lucide Angular in admin for consistent operations icons.

### Do not add initially

- Bootstrap or the AdminLTE runtime package, because they overlap with Tailwind and would increase CSS/runtime integration risk.
- A second component framework.
- A charting package solely for the current lightweight sales visualization.
- A global state library while signals/services remain adequate.

### Review later

- Whether the storefront should also use Lucide Angular instead of maintaining repeated inline icons.
- Whether large templates should move to external HTML/CSS files as they are refactored. Angular's style guide supports colocated files and recommends smaller, focused concepts.

## 8. Accessibility and responsive baseline

Target WCAG 2.2 AA for the redesign:

- Keep skip links, descriptive page titles, meaningful heading order, form labels, captions, and live status semantics.
- Maintain visible focus and ensure sticky headers/bottom controls do not obscure focused content.
- Give primary touch controls at least a practical 44px target where layout permits; never fall below the WCAG 2.2 minimum target rules.
- Make wide tables keyboard-scrollable and offer responsive disclosure/card views only when they preserve data meaning.
- Support keyboard and Escape behavior in drawers/dialogs and restore focus on close.
- Respect `prefers-reduced-motion` for rack animations, skeletons, and sidebar transitions.
- Verify 390px mobile, 768px tablet, 1280px desktop, and 1440px wide-desktop layouts during each major phase.

## 9. Technical risks

| Risk                                  | Impact                                           | Mitigation                                                                                   |
| ------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| Brief/backend mismatch                | Working APIs could be replaced by mocks          | Treat repository routes and services as authoritative                                        |
| User-modified `apps/web/angular.json` | Accidental overwrite of local work               | Preserve the existing modification and avoid unrelated edits                                 |
| Tailwind/AdminLTE collision           | Specificity, bundle, and interaction regressions | Implement AdminLTE structure with project Tailwind tokens; avoid Bootstrap runtime initially |
| Giant inline components               | High regression surface                          | Extract incrementally behind stable inputs/outputs; avoid broad rewrites                     |
| Silent offline checkout success       | User trust and production correctness            | Make demo/offline state explicit and environment-controlled                                  |
| Sparse tests                          | Regressions can pass build                       | Add focused tests around each redesigned interaction before/with refactors                   |
| Real API availability during UI work  | Loading/error behavior may be hard to verify     | Preserve API facades and provide explicit feature-level fixtures/demo adapters               |
| Mobile map/table complexity           | Overflow and focus traps                         | Test real viewport constraints and keyboard scroll regions                                   |
| Font assumptions                      | Layout shift or fallback inconsistency           | Use an explicit, tested loading strategy or system fallbacks                                 |

## 10. Phased implementation plan

### Phase 1 — audit and baseline (complete)

- Inventory applications, routes, services, components, types, styles, and backend boundaries.
- Establish build/test baseline.
- Record current risks and dependency decision.

Exit criteria: this analysis is accepted as the implementation baseline; both apps still build and test.

### Phase 2 — design foundations and admin shell

- Expand admin tokens and shared layout styles.
- Replace floating bottom navigation with AdminLTE 4-style sidebar/topbar/main/footer shell.
- Add responsive collapse/off-canvas behavior, active states, breadcrumbs/page header, and accessibility behavior.
- Keep all existing admin routes and API logic unchanged.

Exit criteria: every admin route renders inside the new shell at mobile and desktop widths; build/tests pass.

### Phase 3 — admin dashboard and reusable operations UI

- Normalize page heading/actions, statistics, cards, charts, tables, filters, badges, pagination, and feedback states.
- Redesign dashboard, then orders, products, inventory, movements, and dispatch using shared patterns.
- Keep operational density appropriate for admin users.

Exit criteria: consistent AdminLTE-inspired language across all existing admin pages; core interactions covered by tests.

### Phase 4 — storefront foundations and global layout

- Finalize storefront tokens, typography, controls, form/error styles, and reduced-motion behavior.
- Refactor the oversized header/footer into focused layout components without changing navigation behavior.
- Normalize drawers, toast feedback, and global responsive spacing.

Exit criteria: global storefront shell is consistent and accessible at target viewports.

### Phase 5 — discovery and merchandising

- Redesign home, catalog, filters/sort, product cards, and product detail.
- Preserve query parameters, API-backed data, variants, wishlist, and add-to-cart behavior.
- Add complete loading/empty/error states and focused interaction tests.

Exit criteria: product discovery works with both API data and explicit demo fixtures.

### Phase 6 — conversion flow

- Redesign cart, checkout, KHQR dialog, invoice, and authentication.
- Separate production API failure from intentional sandbox/demo checkout behavior.
- Improve field validation, summary hierarchy, mobile sticky actions, and confirmation feedback.

Exit criteria: cart-to-invoice flow is keyboard usable, responsive, and does not imply false production success.

### Phase 7 — account and post-purchase

- Redesign profile tabs, addresses, order history, security, tracking search/detail, delivery timeline/map, and rider UI.
- Reuse storefront field, status, empty-state, and page-heading patterns.

Exit criteria: all existing customer routes share the design system and preserve current data behavior.

### Phase 8 — quality assurance and cleanup

- Run production builds, type checks, unit tests, and relevant backend contract checks.
- Perform browser QA at mobile/tablet/desktop sizes.
- Check keyboard navigation, focus restoration, contrast, reduced motion, overflow, and console errors.
- Remove only code proven unused after route/import analysis.

Exit criteria: both apps build, focused interaction tests pass, and visual/accessibility QA findings are resolved or documented.

## 11. Implementation status after the redesign

Completed across the redesign increments:

- Added an AdminLTE 4-inspired admin shell with a fixed/collapsible desktop sidebar, mobile off-canvas navigation, topbar, route-aware breadcrumbs, fluid content area, and footer.
- Preserved the existing guards, interceptors, API services, product forms, fulfillment actions, inventory adjustments, dispatch map, and route behavior.
- Completed the admin dashboard and operations surface: statistics, sales visualization, recent-order queue, stock alerts, orders/detail drawer, products/create/edit, inventory, stock movements, and dispatch.
- Added category management and customer management routes. Categories summarize existing catalog/product data; customers aggregate existing order summaries. Both remain intentionally read-only where the repository has no corresponding write endpoint.
- Added a non-production admin fixture adapter behind the existing API facade so dashboard, order transitions, product edits, filters, stock adjustments, and movements can be exercised when the services are offline. Production remains API-only and the header reports the offline gateway state.
- Corrected the storefront mobile header hierarchy and kept navigation, search, account, wishlist, and bag access available at touch sizes.
- Added a 16-product development fixture catalog behind the storefront API facade, with a visible `Demo catalog` label and no production fallback.
- Refined the home, catalog/filter/sort, product detail, cart, wishlist, checkout, invoice, authentication, account tabs, order history, tracking, rider, and not-found routes within the established warm editorial system.
- Removed the duplicate catalog heading and synchronized audience, department, subcategory, search, and sort state with URL query parameters.
- Made checkout and Google fallback behavior environment-controlled. Development checkout is explicitly labeled as a sandbox; production API failure now remains an error and never creates a false successful order/session.
- Added inline personal-information and address validation. Password management is honestly presented as read-only because the repository exposes no supported password-update operation.
- Kept order history accurately labeled as device-local data rather than implying a server-wide customer record.

Verification completed on 2026-12-17:

- Browser smoke coverage: 72 combinations covering every storefront and authenticated admin route at 1440×900 desktop, 820×1180 tablet, and 390×844 mobile.
- Every route produced the expected page heading and title, had meaningful content, raised no runtime exception, and had no document-level horizontal overflow.
- Catalog search interaction updated the URL to `?search=merino` at the mobile viewport.
- Admin production build and TypeScript check: passed.
- Admin unit tests: passed, including sidebar navigation and development fixture behavior.
- Storefront production build and TypeScript check: passed.
- Storefront unit tests: 5 passed across 2 test files.
- Root Turbo commands remain unavailable in this environment because Turbo cannot resolve a standalone `pnpm` binary; pnpm is available through Corepack and the equivalent per-application commands pass.

No major existing frontend route remains undesigned. Future scope depends on backend contracts not present in the repository: category writes, a dedicated customer endpoint, password updates, and persistence of development fixture mutations across reloads. These are documented constraints rather than frontend placeholders.

## 12. External references used

- Angular style guide: https://angular.dev/style-guide
- Angular lazy-route guidance: https://angular.dev/reference/migrations/route-lazy-loading
- AdminLTE 4 layout: https://adminlte.io/themes/v4/docs/layout.html
- AdminLTE releases: https://github.com/ColorlibHQ/AdminLTE/releases
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
