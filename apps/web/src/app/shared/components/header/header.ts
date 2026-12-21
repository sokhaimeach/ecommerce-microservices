import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { CartService } from '../../../core/services/cart.service';
import { WishlistService } from '../../../core/services/wishlist.service';

type MegaMenuKey = 'men' | 'women' | 'footwear' | null;

interface FilterParams {
  audience?: string;
  dept?: string;
  subcategory?: string;
  search?: string;
  sort?: string;
}

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <header
      class="sticky top-0 z-40 w-full border-b border-border bg-backdrop/95 backdrop-blur-md relative"
      (mouseleave)="onMouseLeave()"
    >
      @if (isSearchOpen()) {
        <div
          #searchOverlay
          class="absolute inset-0 z-50 flex items-center bg-paper/98 backdrop-blur-md px-4 sm:px-6 lg:px-8 border-b border-border shadow-md"
        >
          <div class="mx-auto flex h-full w-full max-w-7xl items-center gap-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4 shrink-0 text-ink"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>

            <form (ngSubmit)="onSearchSubmit()" class="flex-1 flex items-center gap-2">
              <label for="header-search-input" class="visually-hidden">Search catalog</label>
              <input
                #searchInput
                id="header-search-input"
                name="searchQuery"
                type="search"
                [(ngModel)]="searchQuery"
                spellcheck="false"
                enterkeyhint="search"
                placeholder="Search pieces, fabrics, styles, or collections (e.g. linen shirt, denim, relaxed blazer)..."
                class="w-full bg-transparent text-xs sm:text-sm font-sans tracking-tight text-ink placeholder:text-placeholder focus:outline-none"
              />
              @if (searchQuery.trim().length > 0) {
                <button
                  type="button"
                  (click)="searchQuery = ''"
                  class="p-1 text-ink-soft hover:text-ink transition-colors cursor-pointer"
                  aria-label="Clear search input"
                >
                  <svg
                    class="h-3.5 w-3.5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    stroke-width="2"
                    aria-hidden="true"
                  >
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              }
              <button
                type="submit"
                class="shrink-0 rounded bg-ink px-3 py-1.5 text-xs font-medium text-paper hover:bg-ink/90 transition-colors cursor-pointer"
              >
                Search
              </button>
            </form>

            <button
              type="button"
              (click)="isSearchOpen.set(false)"
              aria-label="Close search"
              class="shrink-0 flex items-center gap-1.5 rounded border border-border bg-canvas/50 px-2.5 py-1 text-xs font-medium text-ink-soft hover:text-ink hover:bg-canvas transition-colors cursor-pointer"
            >
              <span>Close</span>
              <kbd
                class="hidden sm:inline rounded border border-border bg-paper px-1 py-0.5 text-[9px] text-ink-soft"
              >
                ESC
              </kbd>
            </button>
          </div>

          <div
            class="absolute top-full left-0 w-full border-b border-border bg-paper/98 backdrop-blur-md shadow-lg py-2.5 px-4 sm:px-6 lg:px-8"
          >
            <div class="mx-auto flex max-w-7xl flex-wrap items-center gap-2">
              <span class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft mr-1">
                Trending:
              </span>
              @for (tag of trendingTags; track tag) {
                <button
                  type="button"
                  (click)="navigateFilter({ search: tag })"
                  class="rounded-full border border-border bg-canvas/50 px-2.5 py-0.5 text-[11px] font-medium text-ink transition-colors hover:border-ink hover:bg-canvas cursor-pointer"
                >
                  {{ tag }}
                </button>
              }
            </div>
          </div>
        </div>
      }

      <div class="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div class="flex items-center gap-4 lg:gap-8">
          <button
            type="button"
            (click)="openMobileMenu()"
            aria-label="Open Navigation Menu"
            [attr.aria-expanded]="isMobileMenuOpen()"
            aria-controls="mobile-navigation"
            class="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center -ml-2 p-2 text-ink hover:text-ctrl-red transition-colors cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="1.8"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <a
            routerLink="/"
            class="flex items-center gap-2.5 text-ink transition-opacity hover:opacity-85"
          >
            <div class="relative h-7 w-9 shrink-0">
              <img
                src="/images/logoDevs.png"
                alt="Clothes™ Logo"
                class="h-full w-full object-contain"
              />
            </div>
            <span class="type-display text-2xl font-semibold tracking-tight">
              Clothes<span class="text-xs align-super font-sans text-ink-soft">™</span>
            </span>
          </a>

          <nav
            aria-label="Primary"
            class="hidden lg:flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-ink-soft"
          >
            <a
              routerLink="/catalog"
              class="px-3 py-4 transition-colors hover:text-ink font-semibold text-ink"
            >
              Catalog
            </a>

            <a
              routerLink="/"
              fragment="pieces"
              class="px-3 py-4 transition-colors hover:text-ink flex items-center gap-1.5 relative group"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-ctrl-red animate-pulse"></span>
              <span>Capsule</span>
            </a>

            <div class="relative" (mouseenter)="onMenuEnter('men')">
              <button
                type="button"
                (click)="navigateFilter({ audience: 'men' })"
                [class]="
                  'px-3 py-4 transition-colors hover:text-ink flex items-center gap-1 cursor-pointer ' +
                  (activeMenu() === 'men' ? 'text-ink font-semibold' : '')
                "
              >
                <span>Men</span>
                <span
                  [class]="
                    'text-[9px] transition-transform duration-200 ' +
                    (activeMenu() === 'men' ? 'rotate-180' : '')
                  "
                  aria-hidden="true"
                >
                  ▾
                </span>
              </button>
            </div>

            <div class="relative" (mouseenter)="onMenuEnter('women')">
              <button
                type="button"
                (click)="navigateFilter({ audience: 'women' })"
                [class]="
                  'px-3 py-4 transition-colors hover:text-ink flex items-center gap-1 cursor-pointer ' +
                  (activeMenu() === 'women' ? 'text-ink font-semibold' : '')
                "
              >
                <span>Women</span>
                <span
                  [class]="
                    'text-[9px] transition-transform duration-200 ' +
                    (activeMenu() === 'women' ? 'rotate-180' : '')
                  "
                  aria-hidden="true"
                >
                  ▾
                </span>
              </button>
            </div>

            <div class="relative" (mouseenter)="onMenuEnter('footwear')">
              <button
                type="button"
                (click)="navigateFilter({ dept: 'shoes' })"
                [class]="
                  'px-3 py-4 transition-colors hover:text-ink flex items-center gap-1 cursor-pointer ' +
                  (activeMenu() === 'footwear' ? 'text-ink font-semibold' : '')
                "
              >
                <span>Footwear</span>
                <span
                  [class]="
                    'text-[9px] transition-transform duration-200 ' +
                    (activeMenu() === 'footwear' ? 'rotate-180' : '')
                  "
                  aria-hidden="true"
                >
                  ▾
                </span>
              </button>
            </div>

            <a routerLink="/" fragment="pieces" class="px-3 py-4 transition-colors hover:text-ink">
              Editorial
            </a>

            <button
              type="button"
              (click)="navigateFilter({ sort: 'price-asc' })"
              class="px-3 py-4 transition-colors hover:text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <span>Archive</span>
              <span
                class="rounded bg-terracotta/10 px-1.5 py-0.5 text-[9px] font-semibold text-terracotta"
              >
                Sale
              </span>
            </button>
          </nav>
        </div>

        <div class="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            (click)="isSearchOpen.set(true)"
            aria-label="Search catalog"
            class="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 p-2 text-ink-soft hover:text-ink transition-colors cursor-pointer shrink-0 group"
            title="Search catalog (Press /)"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-4 w-4 shrink-0 transition-transform group-hover:scale-105"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <span class="type-label text-[11px] hidden xl:inline text-ink-soft font-medium">
              Search
            </span>
          </button>

          @if (auth.user(); as currentUser) {
            <a
              routerLink="/profile"
              class="hidden shrink-0 whitespace-nowrap sm:flex items-center gap-1.5 border border-border bg-paper px-2.5 py-1 text-xs text-ink shadow-sm hover:border-ink transition-colors"
              title="View Customer Profile"
            >
              <span
                class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-ink text-paper text-[9px] font-semibold"
              >
                {{ currentUser.name.charAt(0) }}
              </span>
              <span
                class="type-label text-[11px] whitespace-nowrap hidden sm:inline max-w-[80px] truncate"
              >
                {{ currentUser.name.split(' ')[0] }}
              </span>
            </a>
          } @else {
            <a
              routerLink="/login"
              class="type-label hidden shrink-0 whitespace-nowrap sm:flex items-center gap-1.5 border border-border bg-paper px-2.5 py-1 text-xs text-ink shadow-sm hover:border-ink hover:bg-canvas transition-colors"
              title="Member Sign In"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="h-3.5 w-3.5 shrink-0 text-ink-soft"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
              <span class="text-[11px] whitespace-nowrap hidden sm:inline">Sign In</span>
            </a>
          }

          <button
            type="button"
            (click)="wishlist.openDrawer()"
            [attr.aria-label]="'Saved wishlist with ' + wishlist.itemCount() + ' items'"
            class="hidden shrink-0 whitespace-nowrap group relative sm:flex items-center gap-1.5 border border-border bg-paper px-2.5 py-1 text-xs font-semibold text-ink shadow-sm transition-all hover:border-ink hover:bg-canvas active:scale-95 cursor-pointer"
            title="View Saved Pieces"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              [class]="
                'h-3.5 w-3.5 shrink-0 transition-colors ' +
                (wishlist.itemCount() > 0
                  ? 'fill-ctrl-red text-ctrl-red'
                  : 'fill-none text-ink group-hover:text-ctrl-red')
              "
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
              />
            </svg>
            <span class="type-label text-[11px] whitespace-nowrap hidden sm:inline">Saved</span>
            @if (wishlist.itemCount() > 0) {
              <span
                class="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-ctrl-red px-1 text-[10px] font-bold text-paper tabular-nums"
              >
                {{ wishlist.itemCount() }}
              </span>
            }
          </button>

          <button
            type="button"
            (click)="cart.openDrawer()"
            [attr.aria-label]="'Shopping bag with ' + cart.itemCount() + ' items'"
            class="shrink-0 whitespace-nowrap group relative flex items-center gap-2 border border-border bg-paper px-3 py-1 text-xs font-semibold text-ink shadow-sm transition-all hover:border-ink hover:bg-canvas active:scale-95 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              class="h-3.5 w-3.5 shrink-0 text-ink transition-colors"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
              />
            </svg>
            <span class="type-label text-[11px] whitespace-nowrap hidden sm:inline">Bag</span>
            @if (cart.itemCount() > 0) {
              <span
                class="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-ctrl-red px-1 text-[10px] font-bold text-paper tabular-nums"
              >
                {{ cart.itemCount() }}
              </span>
            }
          </button>
        </div>
      </div>

      @if (activeMenu(); as menu) {
        <div
          class="absolute top-full left-0 w-full border-b border-border bg-paper/98 backdrop-blur-md shadow-xl transition-all duration-200 z-50"
          (mouseenter)="clearMenuTimeout()"
          (mouseleave)="onMouseLeave()"
        >
          <div class="mx-auto max-w-7xl px-8 py-8">
            @if (menu === 'men') {
              <div class="grid grid-cols-12 gap-8">
                <div class="col-span-3 space-y-4">
                  <h3
                    class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft border-b border-border pb-2"
                  >
                    Apparel &amp; Knitwear
                  </h3>
                  <ul class="space-y-2.5 text-xs">
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men', subcategory: 'tshirt' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Heavyweight Long-Staple Tees
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men', subcategory: 'sweater' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Thermal Knitwear &amp; Sweaters
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men', subcategory: 'hoodies' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        French Terry Relaxed Hoodies
                      </button>
                    </li>
                    <li class="pt-2">
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men', dept: 'clothes' })"
                        class="text-[11px] font-semibold text-ctrl-red hover:underline block text-left cursor-pointer"
                      >
                        View All Men's Apparel →
                      </button>
                    </li>
                  </ul>
                </div>

                <div class="col-span-3 space-y-4">
                  <h3
                    class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft border-b border-border pb-2"
                  >
                    Tailoring &amp; Trousers
                  </h3>
                  <ul class="space-y-2.5 text-xs">
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men', subcategory: 'sweater' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Double Pleated Raw Denim
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men', dept: 'shoes' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Curated Footwear &amp; Icons
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men', dept: 'accessories' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Signature Leather Accessories
                      </button>
                    </li>
                    <li class="pt-2">
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'men' })"
                        class="text-[11px] font-semibold text-ctrl-red hover:underline block text-left cursor-pointer"
                      >
                        Complete Men's Catalog →
                      </button>
                    </li>
                  </ul>
                </div>

                <div class="col-span-6 border-l border-border pl-8">
                  <div
                    class="border border-border bg-canvas/40 p-5 flex items-center justify-between gap-6"
                  >
                    <div class="space-y-2 max-w-xs">
                      <span
                        class="text-[10px] font-semibold uppercase tracking-wider text-ctrl-red"
                      >
                        Capsule Spotlight
                      </span>
                      <h4 class="type-display text-base font-semibold text-ink">
                        The Autumn Menswear Uniform
                      </h4>
                      <p class="text-xs text-ink-soft leading-relaxed">
                        Handcrafted raw denim jackets paired with waffle thermal layers. Designed
                        for understated poise.
                      </p>
                      <button
                        type="button"
                        (click)="scrollToPieces()"
                        class="type-label inline-flex items-center gap-1.5 text-xs text-ink hover:text-ctrl-red font-semibold pt-1 cursor-pointer"
                      >
                        <span>Explore Autumn Lookbook</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                    <div
                      class="relative h-28 w-24 shrink-0 overflow-hidden border border-border bg-paper"
                    >
                      <img
                        src="/collection/ctrl-blazer.webp"
                        alt="Autumn Menswear Look"
                        class="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            } @else if (menu === 'women') {
              <div class="grid grid-cols-12 gap-8">
                <div class="col-span-3 space-y-4">
                  <h3
                    class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft border-b border-border pb-2"
                  >
                    Essentials &amp; Linen
                  </h3>
                  <ul class="space-y-2.5 text-xs">
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women', subcategory: 'tshirt' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Organic Cotton Everyday Tees
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women', subcategory: 'sweater' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Tactile Fine-Knit Sweaters
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women', subcategory: 'hoodies' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Cropped &amp; Oversized Layers
                      </button>
                    </li>
                    <li class="pt-2">
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women', dept: 'clothes' })"
                        class="text-[11px] font-semibold text-ctrl-red hover:underline block text-left cursor-pointer"
                      >
                        View All Women's Tops →
                      </button>
                    </li>
                  </ul>
                </div>

                <div class="col-span-3 space-y-4">
                  <h3
                    class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft border-b border-border pb-2"
                  >
                    Silhouettes &amp; Footwear
                  </h3>
                  <ul class="space-y-2.5 text-xs">
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women', dept: 'clothes' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Relaxed Pleated Trousers
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women', dept: 'shoes' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Curated Low-Profile Trainers
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women', dept: 'accessories' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Minimalist Wool Scarves &amp; Hats
                      </button>
                    </li>
                    <li class="pt-2">
                      <button
                        type="button"
                        (click)="navigateFilter({ audience: 'women' })"
                        class="text-[11px] font-semibold text-ctrl-red hover:underline block text-left cursor-pointer"
                      >
                        Complete Women's Catalog →
                      </button>
                    </li>
                  </ul>
                </div>

                <div class="col-span-6 border-l border-border pl-8">
                  <div
                    class="border border-border bg-canvas/40 p-5 flex items-center justify-between gap-6"
                  >
                    <div class="space-y-2 max-w-xs">
                      <span class="text-[10px] font-semibold uppercase tracking-wider text-sage">
                        Conscious Material
                      </span>
                      <h4 class="type-display text-base font-semibold text-ink">
                        Accessible Conscious Luxury
                      </h4>
                      <p class="text-xs text-ink-soft leading-relaxed">
                        Natural European linen and chemical-free dyes. Silhouettes tailored to drape
                        naturally day-to-night.
                      </p>
                      <button
                        type="button"
                        (click)="scrollToPieces()"
                        class="type-label inline-flex items-center gap-1.5 text-xs text-ink hover:text-ctrl-red font-semibold pt-1 cursor-pointer"
                      >
                        <span>Discover Capsule Pieces</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                    <div
                      class="relative h-28 w-24 shrink-0 overflow-hidden border border-border bg-paper"
                    >
                      <img
                        src="/collection/ctrl-sweater.webp"
                        alt="Women's Sustainable Knit"
                        class="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            } @else {
              <div class="grid grid-cols-12 gap-8">
                <div class="col-span-3 space-y-4">
                  <h3
                    class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft border-b border-border pb-2"
                  >
                    Curated Icon Series
                  </h3>
                  <ul class="space-y-2.5 text-xs">
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ dept: 'shoes', subcategory: 'lifestyle' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Low-Profile Retro Trainers
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ dept: 'shoes', subcategory: 'running' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Heritage Runner Silhouettes
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        (click)="navigateFilter({ dept: 'shoes', subcategory: 'basketball' })"
                        class="text-ink hover:text-ctrl-red transition-colors block text-left cursor-pointer"
                      >
                        Court Heritage Icons
                      </button>
                    </li>
                    <li class="pt-2">
                      <button
                        type="button"
                        (click)="navigateFilter({ dept: 'shoes' })"
                        class="text-[11px] font-semibold text-ctrl-red hover:underline block text-left cursor-pointer"
                      >
                        View Entire Footwear Rack →
                      </button>
                    </li>
                  </ul>
                </div>

                <div class="col-span-4 space-y-4">
                  <h3
                    class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft border-b border-border pb-2"
                  >
                    Editorial Fit Guides &amp; Care
                  </h3>
                  <div class="space-y-3 text-xs">
                    <div class="border border-border bg-canvas/30 p-3">
                      <p class="font-semibold text-ink text-[11px]">
                        The Samba &amp; Retro Fit Chart
                      </p>
                      <p class="text-[11px] text-ink-soft mt-0.5">
                        True-to-size recommendations for low-profile leather classics.
                      </p>
                    </div>
                    <div class="border border-border bg-canvas/30 p-3">
                      <p class="font-semibold text-ink text-[11px]">
                        Natural Suede &amp; Leather Care
                      </p>
                      <p class="text-[11px] text-ink-soft mt-0.5">
                        Preserving tactile nap and patina through seasonal wear.
                      </p>
                    </div>
                  </div>
                </div>

                <div class="col-span-5 border-l border-border pl-8">
                  <div
                    class="border border-border bg-canvas/40 p-5 flex items-center justify-between gap-6"
                  >
                    <div class="space-y-2 max-w-xs">
                      <span
                        class="text-[10px] font-semibold uppercase tracking-wider text-ctrl-red"
                      >
                        Curated Footwear
                      </span>
                      <h4 class="type-display text-base font-semibold text-ink">
                        Icons Reimagined
                      </h4>
                      <p class="text-xs text-ink-soft leading-relaxed">
                        Hand-selected sneaker icons paired effortlessly with our relaxed tailoring.
                      </p>
                      <button
                        type="button"
                        (click)="navigateFilter({ dept: 'shoes' })"
                        class="type-label inline-flex items-center gap-1.5 text-xs text-ink hover:text-ctrl-red font-semibold pt-1 cursor-pointer"
                      >
                        <span>Shop Verified Footwear</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                    <div
                      class="relative h-28 w-24 shrink-0 overflow-hidden border border-border bg-paper"
                    >
                      <img
                        src="/collection/ctrl-jeans.webp"
                        alt="Footwear and Trousers Curation"
                        class="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <dialog
        #mobileDialog
        id="mobile-navigation"
        aria-label="Navigation Menu"
        closedby="any"
        (close)="onMobileNativeClose()"
        (pointerdown)="onMobilePointerDown($event)"
        (pointerup)="onMobilePointerUp($event)"
        class="inset-0 m-0 mr-auto h-[100dvh] max-h-none w-full max-w-xs border-0 border-r border-border bg-paper p-0 shadow-2xl open:flex flex-col lg:hidden"
      >
        <div class="flex h-full w-full flex-col bg-paper">
          <div class="flex items-center justify-between p-4 border-b border-border bg-canvas/40">
            <div class="flex items-center gap-2">
              <div class="relative h-6 w-8">
                <img
                  src="/images/logoDevs.png"
                  alt="Clothes Logo"
                  class="h-full w-full object-contain"
                />
              </div>
              <span class="type-display text-lg font-semibold text-ink">Clothes™</span>
            </div>
            <button
              type="button"
              autofocus
              (click)="closeMobileMenu()"
              aria-label="Close Navigation Menu"
              class="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 text-ink-soft hover:text-ink text-base cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div class="p-4 border-b border-border">
            <form
              (ngSubmit)="onSearchSubmit()"
              class="flex items-center border border-border bg-canvas/30 rounded px-3 py-1.5"
            >
              <label for="mobile-search-input" class="visually-hidden">Search catalog</label>
              <input
                id="mobile-search-input"
                name="mobileSearchQuery"
                type="search"
                [(ngModel)]="searchQuery"
                placeholder="Search catalog..."
                class="w-full text-xs text-ink placeholder:text-placeholder focus:outline-none bg-transparent"
              />
              <button
                type="submit"
                class="text-xs font-sans text-ink-soft cursor-pointer"
                aria-label="Submit search"
              >
                ↵
              </button>
            </form>
          </div>

          <div class="flex-1 overflow-y-auto p-4 space-y-4">
            @if (auth.user(); as currentUser) {
              <a
                routerLink="/profile"
                (click)="closeMobileMenu()"
                class="flex w-full items-center justify-between border-b border-border py-2 text-left text-xs font-semibold uppercase tracking-wider text-ink"
              >
                <span>My account</span>
                <span
                  class="max-w-32 truncate text-[11px] normal-case tracking-normal text-ink-soft"
                >
                  {{ currentUser.name }}
                </span>
              </a>
            } @else {
              <a
                routerLink="/login"
                (click)="closeMobileMenu()"
                class="flex w-full items-center justify-between border-b border-border py-2 text-left text-xs font-semibold uppercase tracking-wider text-ink"
              >
                <span>Sign in / Register</span>
                <span aria-hidden="true">→</span>
              </a>
            }

            <button
              type="button"
              (click)="closeMobileMenu(); wishlist.openDrawer()"
              class="flex items-center justify-between w-full py-2 text-xs font-semibold uppercase tracking-wider text-ink border-b border-border cursor-pointer text-left"
            >
              <span class="flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  [class]="
                    'h-4 w-4 shrink-0 transition-colors ' +
                    (wishlist.itemCount() > 0
                      ? 'fill-ctrl-red text-ctrl-red'
                      : 'fill-none text-ink')
                  "
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  stroke-width="2"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                  />
                </svg>
                Saved Pieces / Wishlist
              </span>
              <span
                class="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-ctrl-red px-1.5 text-[10px] font-bold text-paper tabular-nums"
              >
                {{ wishlist.itemCount() }}
              </span>
            </button>

            <a
              routerLink="/"
              fragment="pieces"
              (click)="closeMobileMenu()"
              class="flex items-center justify-between py-2 text-xs font-semibold uppercase tracking-wider text-ink border-b border-border"
            >
              <span class="flex items-center gap-2">
                <span class="h-1.5 w-1.5 rounded-full bg-ctrl-red"></span>
                Autumn Capsule
              </span>
              <span class="text-[10px] text-ctrl-red font-semibold">NEW</span>
            </a>

            <div class="border-b border-border pb-3">
              <button
                type="button"
                (click)="toggleMobileAccordion('men')"
                class="flex w-full items-center justify-between py-2 text-xs font-semibold uppercase tracking-wider text-ink cursor-pointer"
              >
                <span>Men</span>
                <span class="text-xs">{{ mobileAccordion() === 'men' ? '−' : '+' }}</span>
              </button>
              @if (mobileAccordion() === 'men') {
                <div class="pl-3 pt-2 space-y-2 text-xs text-ink-soft">
                  <button
                    type="button"
                    (click)="navigateFilter({ audience: 'men', subcategory: 'tshirt' })"
                    class="block text-left py-1 hover:text-ink cursor-pointer"
                  >
                    Long-Staple Tees
                  </button>
                  <button
                    type="button"
                    (click)="navigateFilter({ audience: 'men', subcategory: 'sweater' })"
                    class="block text-left py-1 hover:text-ink cursor-pointer"
                  >
                    Thermal Sweaters &amp; Knits
                  </button>
                  <button
                    type="button"
                    (click)="navigateFilter({ audience: 'men', subcategory: 'hoodies' })"
                    class="block text-left py-1 hover:text-ink cursor-pointer"
                  >
                    French Terry Hoodies
                  </button>
                  <button
                    type="button"
                    (click)="navigateFilter({ audience: 'men' })"
                    class="block text-left py-1 font-semibold text-ctrl-red cursor-pointer"
                  >
                    All Men's Silhouettes →
                  </button>
                </div>
              }
            </div>

            <div class="border-b border-border pb-3">
              <button
                type="button"
                (click)="toggleMobileAccordion('women')"
                class="flex w-full items-center justify-between py-2 text-xs font-semibold uppercase tracking-wider text-ink cursor-pointer"
              >
                <span>Women</span>
                <span class="text-xs">{{ mobileAccordion() === 'women' ? '−' : '+' }}</span>
              </button>
              @if (mobileAccordion() === 'women') {
                <div class="pl-3 pt-2 space-y-2 text-xs text-ink-soft">
                  <button
                    type="button"
                    (click)="navigateFilter({ audience: 'women', subcategory: 'tshirt' })"
                    class="block text-left py-1 hover:text-ink cursor-pointer"
                  >
                    Organic Cotton Tops
                  </button>
                  <button
                    type="button"
                    (click)="navigateFilter({ audience: 'women', subcategory: 'sweater' })"
                    class="block text-left py-1 hover:text-ink cursor-pointer"
                  >
                    Fine-Knit Sweaters
                  </button>
                  <button
                    type="button"
                    (click)="navigateFilter({ audience: 'women' })"
                    class="block text-left py-1 font-semibold text-ctrl-red cursor-pointer"
                  >
                    All Women's Silhouettes →
                  </button>
                </div>
              }
            </div>

            <div class="border-b border-border pb-3">
              <button
                type="button"
                (click)="toggleMobileAccordion('shoes')"
                class="flex w-full items-center justify-between py-2 text-xs font-semibold uppercase tracking-wider text-ink cursor-pointer"
              >
                <span>Footwear</span>
                <span class="text-xs">{{ mobileAccordion() === 'shoes' ? '−' : '+' }}</span>
              </button>
              @if (mobileAccordion() === 'shoes') {
                <div class="pl-3 pt-2 space-y-2 text-xs text-ink-soft">
                  <button
                    type="button"
                    (click)="navigateFilter({ dept: 'shoes', subcategory: 'lifestyle' })"
                    class="block text-left py-1 hover:text-ink cursor-pointer"
                  >
                    Lifestyle Classics
                  </button>
                  <button
                    type="button"
                    (click)="navigateFilter({ dept: 'shoes', subcategory: 'running' })"
                    class="block text-left py-1 hover:text-ink cursor-pointer"
                  >
                    Vintage Runners
                  </button>
                  <button
                    type="button"
                    (click)="navigateFilter({ dept: 'shoes' })"
                    class="block text-left py-1 font-semibold text-ctrl-red cursor-pointer"
                  >
                    All Footwear →
                  </button>
                </div>
              }
            </div>

            <a
              routerLink="/"
              fragment="pieces"
              (click)="closeMobileMenu()"
              class="block py-2 text-xs font-semibold uppercase tracking-wider text-ink"
            >
              Editorial Lookbook
            </a>
            <button
              type="button"
              (click)="navigateFilter({ sort: 'price-asc' })"
              class="flex items-center justify-between w-full py-2 text-xs font-semibold uppercase tracking-wider text-ink cursor-pointer"
            >
              <span>Archive Clearance</span>
              <span
                class="rounded bg-terracotta/10 px-1.5 py-0.5 text-[9px] font-semibold text-terracotta"
              >
                -30%
              </span>
            </button>
          </div>

          <div
            class="p-4 border-t border-border bg-canvas/40 space-y-2 text-[11px] font-sans text-ink-soft"
          >
            <div class="flex items-center justify-between">
              <span>Currency:</span>
              <span class="font-semibold text-ink">USD ($)</span>
            </div>
            <div>
              <span>Concierge: concierge&#64;clothes.com</span>
            </div>
          </div>
        </div>
      </dialog>
    </header>
  `,
})
export class HeaderComponent implements OnDestroy {
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);
  protected readonly wishlist = inject(WishlistService);
  private readonly router = inject(Router);

  protected readonly activeMenu = signal<MegaMenuKey>(null);
  protected readonly isSearchOpen = signal(false);
  protected readonly isMobileMenuOpen = signal(false);
  protected readonly mobileAccordion = signal<string | null>('men');
  protected searchQuery = '';

  protected readonly trendingTags = [
    'Linen Overshirt',
    'Raw Denim',
    'Relaxed Blazer',
    'Heavyweight Tee',
    'Kampot Robe',
    'Khmer Kroma',
  ];

  private readonly searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly searchOverlayRef = viewChild<ElementRef<HTMLDivElement>>('searchOverlay');
  private readonly mobileDialogRef = viewChild<ElementRef<HTMLDialogElement>>('mobileDialog');

  private menuTimeout: ReturnType<typeof setTimeout> | null = null;
  private mobilePressedOutside = false;

  constructor() {
    effect(() => {
      if (this.isSearchOpen()) {
        setTimeout(() => this.searchInputRef()?.nativeElement.focus(), 0);
      }
    });

    effect(() => {
      const dialog = this.mobileDialogRef()?.nativeElement;
      const open = this.isMobileMenuOpen();
      if (!dialog) return;
      if (open && !dialog.open) {
        dialog.showModal();
      } else if (!open && dialog.open) {
        dialog.close();
      }
    });
  }

  @HostListener('window:keydown', ['$event'])
  protected onWindowKeydown(e: KeyboardEvent): void {
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
      e.preventDefault();
      this.isSearchOpen.set(true);
    }
    if (e.key === 'Escape' && this.isSearchOpen()) {
      this.isSearchOpen.set(false);
    }
  }

  @HostListener('document:mousedown', ['$event'])
  protected onDocumentMouseDown(e: MouseEvent): void {
    const overlay = this.searchOverlayRef()?.nativeElement;
    if (this.isSearchOpen() && overlay && !overlay.contains(e.target as Node)) {
      this.isSearchOpen.set(false);
    }
  }

  protected clearMenuTimeout(): void {
    if (this.menuTimeout) {
      clearTimeout(this.menuTimeout);
      this.menuTimeout = null;
    }
  }

  protected onMenuEnter(key: MegaMenuKey): void {
    this.clearMenuTimeout();
    this.activeMenu.set(key);
  }

  protected onMouseLeave(): void {
    this.menuTimeout = setTimeout(() => {
      this.activeMenu.set(null);
    }, 150);
  }

  protected toggleMobileAccordion(section: string): void {
    this.mobileAccordion.update((cur) => (cur === section ? null : section));
  }

  protected openMobileMenu(): void {
    this.isMobileMenuOpen.set(true);
  }

  protected closeMobileMenu(): void {
    const dialog = this.mobileDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    } else {
      this.isMobileMenuOpen.set(false);
    }
  }

  protected onMobileNativeClose(): void {
    const dialog = this.mobileDialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    if (this.isMobileMenuOpen()) {
      this.isMobileMenuOpen.set(false);
    }
  }

  private isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
    const r = dialog.getBoundingClientRect();
    return (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    );
  }

  protected onMobilePointerDown(event: PointerEvent): void {
    const dialog = this.mobileDialogRef()?.nativeElement;
    if (dialog) this.mobilePressedOutside = this.isOutsideDialog(event, dialog);
  }

  protected onMobilePointerUp(event: PointerEvent): void {
    const dialog = this.mobileDialogRef()?.nativeElement;
    if (dialog && this.mobilePressedOutside && this.isOutsideDialog(event, dialog)) {
      this.closeMobileMenu();
    }
    this.mobilePressedOutside = false;
  }

  protected navigateFilter(params: FilterParams): void {
    this.activeMenu.set(null);
    this.closeMobileMenu();
    this.isSearchOpen.set(false);

    const queryParams: Record<string, string> = {};
    if (params.audience) queryParams['audience'] = params.audience;
    if (params.dept) queryParams['dept'] = params.dept;
    if (params.subcategory) queryParams['subcategory'] = params.subcategory;
    if (params.search) queryParams['q'] = params.search;
    if (params.sort) queryParams['sort'] = params.sort;

    void this.router.navigate(['/catalog'], { queryParams });
  }

  protected scrollToPieces(): void {
    this.activeMenu.set(null);
    const elem = document.getElementById('pieces');
    if (elem) {
      elem.scrollIntoView({ behavior: 'smooth' });
    } else {
      void this.router.navigate(['/'], { fragment: 'pieces' });
    }
  }

  protected onSearchSubmit(): void {
    const trimmed = this.searchQuery.trim();
    if (!trimmed) return;
    this.navigateFilter({ search: trimmed });
    this.searchQuery = '';
  }

  ngOnDestroy(): void {
    this.clearMenuTimeout();
  }
}
