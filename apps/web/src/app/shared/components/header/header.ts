import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { EcDrawerComponent, EcThemeToggleComponent, ThemeService } from '@ec/ui';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { WishlistService } from '../../../core/services/wishlist.service';
import { SearchCategoryShortcut } from '../predictive-search-drawer/predictive-search-drawer';

type MegaMenuKey = 'men' | 'women' | 'footwear' | null;

interface MegaMenuLink {
  readonly label: string;
  readonly queryParams: Readonly<Record<string, string>>;
}

const MEGA_MENU_GROUPS: Readonly<Record<Exclude<MegaMenuKey, null>, {
  readonly title: string;
  readonly description: string;
  readonly links: readonly MegaMenuLink[];
}>> = {
  men: {
    title: "Men's Wardrobe",
    description: 'Breathable linen shirting, heavyweight organic cotton tees, and tailored trousers.',
    links: [
      { label: 'All Men', queryParams: { audience: 'men' } },
      { label: 'Tops & Shirts', queryParams: { audience: 'men', dept: 'clothes', subcategory: 'tops' } },
      { label: 'Trousers & Bottoms', queryParams: { audience: 'men', dept: 'clothes', subcategory: 'bottoms' } },
      { label: 'Outerwear', queryParams: { audience: 'men', dept: 'clothes', subcategory: 'outerwear' } },
      { label: "Men's Footwear", queryParams: { audience: 'men', dept: 'shoes' } },
    ],
  },
  women: {
    title: "Women's Wardrobe",
    description: 'Fluid natural flax silhouettes and structured everyday essentials for Phnom Penh.',
    links: [
      { label: 'All Women', queryParams: { audience: 'women' } },
      { label: 'Tops & Blouses', queryParams: { audience: 'women', dept: 'clothes', subcategory: 'tops' } },
      { label: 'Dresses & Sets', queryParams: { audience: 'women', dept: 'clothes', subcategory: 'dresses' } },
      { label: 'Trousers & Skirts', queryParams: { audience: 'women', dept: 'clothes', subcategory: 'bottoms' } },
      { label: "Women's Footwear", queryParams: { audience: 'women', dept: 'shoes' } },
    ],
  },
  footwear: {
    title: 'Footwear & Daily Goods',
    description: 'Minimalist leather sneakers, leather sandals, and structured travel accessories.',
    links: [
      { label: 'All Footwear', queryParams: { dept: 'shoes' } },
      { label: 'Sneakers & Trainers', queryParams: { dept: 'shoes', subcategory: 'sneakers' } },
      { label: 'Sandals & Loafers', queryParams: { dept: 'shoes', subcategory: 'sandals' } },
      { label: 'All Accessories', queryParams: { dept: 'accessories' } },
    ],
  },
};

@Component({
  selector: 'app-storefront-header, app-header',
  standalone: true,
  imports: [RouterLink, EcDrawerComponent, EcThemeToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      class="sticky top-0 z-40 w-full border-b border-ec-border bg-ec-canvas/95 backdrop-blur-sm"
      (mouseleave)="closeMegaMenu()"
    >
      <div
        class="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-8 lg:px-12"
      >
        <!-- Left: Mobile Trigger + Brand Lockup -->
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="inline-flex h-11 w-11 items-center justify-center rounded-[6px] border border-transparent text-ec-ink transition-colors hover:bg-ec-subtle lg:hidden"
            aria-label="Open navigation menu"
            [attr.aria-expanded]="mobileMenuOpen()"
            (click)="mobileMenuOpen.set(true)"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M4 7H20M4 12H20M4 17H20"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
              />
            </svg>
          </button>

          <a routerLink="/" class="inline-flex items-center" aria-label="CLOTHES Home">
            <img
              [src]="themeService.isDark() ? '/brand/logo-primary-dark.svg' : '/brand/logo-primary-light.svg'"
              alt="CLOTHES Refined Atelier"
              width="150"
              height="30"
              class="h-7 w-auto sm:h-8"
            />
          </a>
        </div>

        <!-- Center: Desktop Navigation & Mega-Menu Disclosures -->
        <nav class="hidden items-center gap-1 lg:flex" aria-label="Primary Navigation">
          @for (item of megaTriggers; track item.key) {
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-[6px] px-3 py-2 text-sm font-medium text-ec-ink transition-colors hover:bg-ec-subtle"
              [class.bg-ec-subtle]="activeMegaMenu() === item.key"
              [attr.aria-expanded]="activeMegaMenu() === item.key"
              aria-controls="storefront-mega-menu"
              (mouseenter)="activeMegaMenu.set(item.key)"
              (click)="toggleMegaMenu(item.key)"
            >
              <span>{{ item.label }}</span>
              <svg class="h-3.5 w-3.5 text-ec-ink-secondary" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M4.25 6.25L8 10L11.75 6.25"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          }

          <a
            routerLink="/catalog"
            [queryParams]="{ audience: 'unisex' }"
            class="rounded-[6px] px-3 py-2 text-sm font-medium text-ec-ink transition-colors hover:bg-ec-subtle"
            (mouseenter)="closeMegaMenu()"
          >
            Unisex
          </a>
          <a
            routerLink="/catalog"
            [queryParams]="{ dept: 'accessories' }"
            class="rounded-[6px] px-3 py-2 text-sm font-medium text-ec-ink transition-colors hover:bg-ec-subtle"
            (mouseenter)="closeMegaMenu()"
          >
            Accessories
          </a>
          <a
            routerLink="/catalog"
            class="rounded-[6px] px-3 py-2 text-sm font-semibold text-ec-accent transition-colors hover:bg-ec-accent-soft"
            (mouseenter)="closeMegaMenu()"
          >
            Full Archive
          </a>
        </nav>

        <!-- Right: Search, Wishlist, Account, Bag -->
        <div class="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            class="inline-flex h-10 items-center gap-2 rounded-[6px] border border-ec-border bg-ec-surface px-2.5 text-xs font-medium text-ec-ink-secondary transition-colors hover:border-ec-border-strong hover:text-ec-ink sm:px-3"
            aria-label="Open catalog search"
            (click)="searchRequested.emit()"
          >
            <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.75" />
              <path d="M20 20L16.5 16.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" />
            </svg>
            <span class="hidden sm:inline">Search</span>
            <kbd
              class="hidden rounded-[4px] border border-ec-border bg-ec-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ec-ink-secondary md:inline"
            >
              /
            </kbd>
          </button>

          <button
            type="button"
            class="relative inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-ec-ink transition-colors hover:bg-ec-subtle"
            aria-label="Open saved wishlist"
            (click)="wishlistService.openDrawer()"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 20.25S4.5 15.2 4.5 9.6A4.1 4.1 0 0 1 8.6 5.5c1.5 0 2.75.75 3.4 1.9.65-1.15 1.9-1.9 3.4-1.9a4.1 4.1 0 0 1 4.1 4.1c0 5.6-7.5 10.65-7.5 10.65Z"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linejoin="round"
              />
            </svg>
            @if (wishlistService.itemCount() > 0) {
              <span
                class="ec-tabular-nums absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-ec-accent px-1 text-[10px] font-bold text-ec-accent-ink"
              >
                {{ wishlistService.itemCount() }}
              </span>
            }
          </button>

          <a
            [routerLink]="authService.isAuthenticated() ? '/profile' : '/login'"
            class="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-ec-ink transition-colors hover:bg-ec-subtle"
            [attr.aria-label]="authService.isAuthenticated() ? 'Member profile' : 'Sign in'"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="12" cy="8.25" r="3.75" stroke="currentColor" stroke-width="1.75" />
              <path
                d="M5.25 19.25C6.2 16 8.85 14.25 12 14.25s5.8 1.75 6.75 5"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
              />
            </svg>
          </a>

          <button
            type="button"
            class="relative inline-flex h-10 items-center gap-2 rounded-[6px] bg-ec-ink px-3 text-xs font-semibold text-ec-ink-inverse transition-opacity hover:opacity-90"
            aria-label="Open shopping bag"
            (click)="cartService.openDrawer()"
          >
            <svg class="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M6.5 8.5H17.5L18.5 19.5H5.5L6.5 8.5Z"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linejoin="round"
              />
              <path
                d="M9 8.5V6.75a3 3 0 0 1 6 0V8.5"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
              />
            </svg>
            <span class="hidden sm:inline">Bag</span>
            <span class="ec-tabular-nums">({{ cartService.itemCount() }})</span>
          </button>
        </div>
      </div>

      <!-- Desktop Mega-Menu Disclosure Panel -->
      @if (activeMegaPanel(); as panel) {
        <div
          id="storefront-mega-menu"
          class="hidden border-t border-ec-border bg-ec-surface shadow-lg lg:block"
        >
          <div class="mx-auto grid max-w-[1360px] grid-cols-12 gap-8 px-12 py-8">
            <div class="col-span-4 flex flex-col gap-2">
              <h2 class="text-lg font-semibold text-ec-ink">{{ panel.title }}</h2>
              <p class="text-sm leading-relaxed text-ec-ink-secondary">{{ panel.description }}</p>
            </div>

            <div class="col-span-4 flex flex-col gap-2">
              <h3 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Curated Edit
              </h3>
              <ul class="flex flex-col gap-1.5">
                @for (link of panel.links; track link.label) {
                  <li>
                    <button
                      type="button"
                      class="w-full rounded-[6px] px-2.5 py-1.5 text-left text-sm font-medium text-ec-ink transition-colors hover:bg-ec-subtle"
                      (click)="navigateWithQuery(link.queryParams)"
                    >
                      {{ link.label }}
                    </button>
                  </li>
                }
              </ul>
            </div>

            <div class="col-span-4 flex flex-col gap-2">
              <h3 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Active Categories
              </h3>
              @if (categories().length > 0) {
                <ul class="grid grid-cols-2 gap-1.5">
                  @for (cat of categories().slice(0, 8); track cat.slug) {
                    <li>
                      <button
                        type="button"
                        class="w-full truncate rounded-[6px] px-2.5 py-1.5 text-left text-sm text-ec-ink-secondary transition-colors hover:bg-ec-subtle hover:text-ec-ink"
                        (click)="navigateToCategory(cat.slug)"
                      >
                        {{ cat.name }}
                      </button>
                    </li>
                  }
                </ul>
              } @else {
                <p class="text-xs text-ec-ink-secondary">Browse the full catalog archive.</p>
              }
            </div>
          </div>
        </div>
      }
    </header>

    <!-- Mobile Navigation Drawer -->
    <ec-drawer
      [open]="mobileMenuOpen()"
      side="left"
      title="Navigation"
      (closed)="mobileMenuOpen.set(false)"
    >
      <nav class="flex flex-col gap-5" aria-label="Mobile Navigation">
        <div class="flex flex-col gap-1">
          <a
            routerLink="/catalog"
            [queryParams]="{ audience: 'men' }"
            class="rounded-[6px] px-3 py-2.5 text-sm font-medium text-ec-ink hover:bg-ec-subtle"
            (click)="mobileMenuOpen.set(false)"
          >
            Men
          </a>
          <a
            routerLink="/catalog"
            [queryParams]="{ audience: 'women' }"
            class="rounded-[6px] px-3 py-2.5 text-sm font-medium text-ec-ink hover:bg-ec-subtle"
            (click)="mobileMenuOpen.set(false)"
          >
            Women
          </a>
          <a
            routerLink="/catalog"
            [queryParams]="{ audience: 'unisex' }"
            class="rounded-[6px] px-3 py-2.5 text-sm font-medium text-ec-ink hover:bg-ec-subtle"
            (click)="mobileMenuOpen.set(false)"
          >
            Unisex
          </a>
          <a
            routerLink="/catalog"
            [queryParams]="{ dept: 'shoes' }"
            class="rounded-[6px] px-3 py-2.5 text-sm font-medium text-ec-ink hover:bg-ec-subtle"
            (click)="mobileMenuOpen.set(false)"
          >
            Footwear
          </a>
          <a
            routerLink="/catalog"
            [queryParams]="{ dept: 'accessories' }"
            class="rounded-[6px] px-3 py-2.5 text-sm font-medium text-ec-ink hover:bg-ec-subtle"
            (click)="mobileMenuOpen.set(false)"
          >
            Accessories
          </a>
          <a
            routerLink="/catalog"
            class="rounded-[6px] px-3 py-2.5 text-sm font-semibold text-ec-accent hover:bg-ec-accent-soft"
            (click)="mobileMenuOpen.set(false)"
          >
            Full Archive
          </a>
        </div>

        <div class="h-px bg-ec-border"></div>

        <div class="flex flex-col gap-1">
          <a
            routerLink="/tracking"
            class="rounded-[6px] px-3 py-2.5 text-sm font-medium text-ec-ink hover:bg-ec-subtle"
            (click)="mobileMenuOpen.set(false)"
          >
            Track Order
          </a>
          <a
            [routerLink]="authService.isAuthenticated() ? '/profile' : '/login'"
            class="rounded-[6px] px-3 py-2.5 text-sm font-medium text-ec-ink hover:bg-ec-subtle"
            (click)="mobileMenuOpen.set(false)"
          >
            {{ authService.isAuthenticated() ? 'Member Profile' : 'Sign In / Register' }}
          </a>
        </div>

        <div class="h-px bg-ec-border"></div>

        <div class="flex flex-col gap-2 px-3">
          <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
            Theme
          </span>
          <ec-theme-toggle mode="segmented" size="sm" />
        </div>
      </nav>
    </ec-drawer>
  `,
})
export class HeaderComponent {
  private readonly router = inject(Router);
  protected readonly themeService = inject(ThemeService);
  protected readonly authService = inject(AuthService);
  protected readonly cartService = inject(CartService);
  protected readonly wishlistService = inject(WishlistService);

  readonly categories = input<readonly SearchCategoryShortcut[]>([]);
  readonly searchRequested = output<void>();

  protected readonly activeMegaMenu = signal<MegaMenuKey>(null);
  protected readonly mobileMenuOpen = signal<boolean>(false);

  protected readonly megaTriggers: readonly { key: Exclude<MegaMenuKey, null>; label: string }[] = [
    { key: 'men', label: 'Men' },
    { key: 'women', label: 'Women' },
    { key: 'footwear', label: 'Footwear' },
  ];

  protected readonly activeMegaPanel = computed(() => {
    const key = this.activeMegaMenu();
    return key ? MEGA_MENU_GROUPS[key] : null;
  });

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closeMegaMenu();
  }

  protected toggleMegaMenu(key: Exclude<MegaMenuKey, null>): void {
    this.activeMegaMenu.update((current) => (current === key ? null : key));
  }

  protected closeMegaMenu(): void {
    this.activeMegaMenu.set(null);
  }

  protected navigateWithQuery(queryParams: Readonly<Record<string, string>>): void {
    this.closeMegaMenu();
    void this.router.navigate(['/catalog'], { queryParams });
  }

  protected navigateToCategory(slug: string): void {
    this.closeMegaMenu();
    void this.router.navigate(['/categories', slug]);
  }
}
