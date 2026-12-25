import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EcThemeToggleComponent, ThemeService } from '@ec/ui';

@Component({
  selector: 'app-storefront-footer, app-footer',
  standalone: true,
  imports: [RouterLink, EcThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer
      class="w-full border-t border-ec-border bg-ec-surface text-ec-ink"
      aria-label="Site Footer"
    >
      <div class="mx-auto max-w-[1360px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
        <div class="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
          <!-- Brand & Studio Information -->
          <div class="flex flex-col gap-4 lg:col-span-5">
            <a routerLink="/" class="inline-flex w-fit items-center" aria-label="CLOTHES Home">
              <img
                [src]="themeService.isDark() ? '/brand/logo-primary-dark.svg' : '/brand/logo-primary-light.svg'"
                alt="CLOTHES Refined Atelier"
                width="160"
                height="32"
                class="h-8 w-auto"
              />
            </a>

            <p class="max-w-md text-sm leading-relaxed text-ec-ink-secondary">
              Accessible conscious luxury tailored for Cambodia's tropical climate. Crafted in
              breathable European flax linen, heavyweight organic cotton, and structured everyday
              footwear.
            </p>

            <div class="flex flex-col gap-1 text-xs text-ec-ink-secondary">
              <p class="font-semibold text-ec-ink">Phnom Penh Studio &amp; Fulfillment Hub</p>
              <p>Toul Kork, Phnom Penh · Mon–Sat, 09:00–19:00 ICT</p>
              <p>1–3h Phnom Penh Express · 24–48h 25-Province Delivery</p>
            </div>
          </div>

          <!-- Departments -->
          <nav class="flex flex-col gap-3 lg:col-span-2" aria-label="Departments">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
              Departments
            </h2>
            <ul class="flex flex-col gap-2 text-sm">
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ audience: 'men' }"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Men
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ audience: 'women' }"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Women
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ audience: 'unisex' }"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Unisex
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ dept: 'shoes' }"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Footwear
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ dept: 'accessories' }"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Accessories
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  class="font-medium text-ec-ink transition-colors hover:text-ec-accent"
                >
                  Full Archive
                </a>
              </li>
            </ul>
          </nav>

          <!-- Customer Services -->
          <nav class="flex flex-col gap-3 lg:col-span-2" aria-label="Customer Services">
            <h2 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
              Client Services
            </h2>
            <ul class="flex flex-col gap-2 text-sm">
              <li>
                <a
                  routerLink="/tracking"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Track Your Order
                </a>
              </li>
              <li>
                <a
                  routerLink="/cart"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Shopping Bag
                </a>
              </li>
              <li>
                <a
                  routerLink="/wishlist"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Saved Wishlist
                </a>
              </li>
              <li>
                <a
                  routerLink="/profile"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Member Profile
                </a>
              </li>
              <li>
                <a
                  routerLink="/login"
                  class="text-ec-ink-secondary transition-colors hover:text-ec-ink"
                >
                  Sign In / Register
                </a>
              </li>
            </ul>
          </nav>

          <!-- Payments & Theme -->
          <div class="flex flex-col gap-4 lg:col-span-3">
            <div class="flex flex-col gap-2">
              <h2 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Accepted Payments
              </h2>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  class="inline-flex items-center gap-2 rounded-[6px] border border-ec-border bg-ec-subtle px-2.5 py-1.5 text-xs font-semibold text-ec-ink"
                >
                  <img
                    src="/brand/bakong-khqr-badge.svg"
                    alt="NBC Bakong KHQR"
                    width="18"
                    height="18"
                    class="h-4.5 w-4.5"
                  />
                  Bakong KHQR
                </span>
                <span
                  class="inline-flex items-center rounded-[6px] border border-ec-border bg-ec-subtle px-2.5 py-1.5 text-xs font-semibold text-ec-ink"
                >
                  Cash on Delivery (USD / KHR)
                </span>
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Appearance
              </span>
              <ec-theme-toggle mode="segmented" size="sm" />
            </div>
          </div>
        </div>

        <div
          class="mt-10 flex flex-col items-start justify-between gap-3 border-t border-ec-border pt-6 text-xs text-ec-ink-secondary sm:flex-row sm:items-center"
        >
          <p>&copy; {{ currentYear }} CLOTHES Apparel Co. Phnom Penh, Cambodia.</p>
          <p class="ec-tabular-nums">Dual Currency Checkout · USD $ &amp; KHR ៛</p>
        </div>
      </div>
    </footer>
  `,
})
export class FooterComponent {
  protected readonly themeService = inject(ThemeService);
  protected readonly currentYear = new Date().getFullYear();
}
