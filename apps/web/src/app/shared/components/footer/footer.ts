import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <footer class="w-full bg-ink text-paper border-t border-paper/10" aria-label="Site Footer">
      <div class="mx-auto max-w-7xl px-[clamp(1.25rem,4vw,3.5rem)] py-[clamp(2.5rem,5vw,4.5rem)]">
        <div class="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start lg:gap-16">
          <div class="lg:col-span-7 flex flex-col gap-5">
            <div class="flex items-center gap-3">
              <div class="relative h-9 w-12 shrink-0">
                <img
                  src="/images/logoDevs.png"
                  alt="Clothes™ Logo"
                  class="h-full w-full object-contain brightness-0 invert opacity-95"
                />
              </div>
              <span class="type-label text-sm tracking-widest text-paper/80">CLOTHES™ CAMBODIA</span>
            </div>

            <h2 class="type-display text-[clamp(2.25rem,5.5vw,4.25rem)] leading-[0.94] text-paper">
              Minimalism<br />
              in Everyday Wear<span class="text-ctrl-red">.</span>
            </h2>

            <p class="max-w-xl text-sm leading-relaxed text-paper/70 font-sans">
              Accessible conscious luxury crafted for contemporary everyday living. Spun from
              breathable 280 GSM long-staple organic cotton, natural European flax linen, and
              structured silhouettes tailored for comfort and durability in Cambodia's climate.
            </p>
          </div>

          <div class="lg:col-span-5 flex flex-col justify-between rounded-sm border border-paper/15 bg-paper/[0.03] p-6 sm:p-7 backdrop-blur-sm">
            <div>
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-semibold uppercase tracking-widest text-ctrl-red">
                  Private Client Capsule
                </span>
                <span class="text-[10px] font-medium text-paper/40">EST. PHNOM PENH</span>
              </div>
              <h3 class="mt-2 text-base font-medium text-paper">
                Receive Early Access &amp; Editorial Drops
              </h3>
              <p class="mt-1.5 text-xs text-paper/60 leading-relaxed font-sans">
                Subscribe for private capsule drop alerts, priority restocks, and local styling
                advice. Enjoy 10% off your inaugural order.
              </p>
            </div>

            <div class="mt-5">
              @if (isSubscribed()) {
                <div class="rounded border border-sage/40 bg-sage/10 p-3.5 text-xs text-paper">
                  <div class="flex items-center gap-2 text-emerald-400">
                    <span aria-hidden="true">✓</span>
                    <span class="font-semibold uppercase tracking-wider">Welcome to the Capsule</span>
                  </div>
                  <p class="mt-1 text-[11px] text-paper/80">
                    Use code
                    <strong class="text-paper underline tracking-wider font-bold">WELCOME10</strong> at
                    checkout for 10% off.
                  </p>
                </div>
              } @else {
                <form (ngSubmit)="onSubscribe()" class="flex flex-col sm:flex-row gap-2">
                  <label for="footer-capsule-email" class="visually-hidden">
                    Email address for private drops
                  </label>
                  <input
                    id="footer-capsule-email"
                    name="email"
                    type="email"
                    required
                    autocomplete="email"
                    spellcheck="false"
                    [(ngModel)]="email"
                    placeholder="Enter email for private drops..."
                    class="flex-1 rounded-none border border-paper/20 bg-paper/5 px-3.5 py-2.5 text-xs text-paper placeholder:text-paper/40 focus:border-paper focus:bg-paper/10 focus:outline-none transition-colors"
                  />
                  <button
                    type="submit"
                    class="type-label cursor-pointer whitespace-nowrap bg-paper px-5 py-2.5 text-xs tracking-wider text-ink hover:bg-ctrl-red hover:text-paper transition-colors font-medium shrink-0"
                  >
                    Join Capsule
                  </button>
                </form>
              }
              <span class="mt-2.5 block text-[10px] text-paper/40">
                No spam. Unsubscribe anytime with one tap.
              </span>
            </div>
          </div>
        </div>

        <div class="my-[clamp(2.5rem,4vw,3.5rem)] h-px w-full bg-paper/10"></div>

        <nav
          class="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8 font-sans"
          aria-label="Footer Navigation Directory"
        >
          <div class="flex flex-col gap-3.5">
            <h4 class="text-[11px] font-semibold uppercase tracking-widest text-paper/50">
              01 / Wardrobe Catalog
            </h4>
            <ul class="flex flex-col gap-2.5 text-xs">
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ audience: 'men' }"
                  class="text-paper/75 hover:text-paper hover:translate-x-0.5 inline-flex transition-all"
                >
                  Men's Collection
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ audience: 'women' }"
                  class="text-paper/75 hover:text-paper hover:translate-x-0.5 inline-flex transition-all"
                >
                  Women's Collection
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ audience: 'unisex' }"
                  class="text-paper/75 hover:text-paper hover:translate-x-0.5 inline-flex transition-all"
                >
                  Modern Unisex
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ dept: 'shoes' }"
                  class="text-paper/75 hover:text-paper hover:translate-x-0.5 inline-flex transition-all"
                >
                  Curated Footwear
                </a>
              </li>
              <li>
                <a
                  routerLink="/catalog"
                  [queryParams]="{ dept: 'accessories' }"
                  class="text-paper/75 hover:text-paper hover:translate-x-0.5 inline-flex transition-all"
                >
                  Capsule Accessories
                </a>
              </li>
              <li>
                <a
                  routerLink="/"
                  fragment="pieces"
                  class="text-ctrl-red font-medium hover:underline inline-flex items-center gap-1 transition-all"
                >
                  Curated Capsule Lookbook ↑
                </a>
              </li>
            </ul>
          </div>

          <div class="flex flex-col gap-3.5">
            <h4 class="text-[11px] font-semibold uppercase tracking-widest text-paper/50">
              02 / Delivery &amp; Concierge
            </h4>
            <ul class="flex flex-col gap-2.5 text-xs">
              <li>
                <a
                  routerLink="/cart"
                  class="text-paper/75 hover:text-paper hover:translate-x-0.5 inline-flex transition-all"
                >
                  Shopping Bag
                </a>
              </li>
              <li>
                <a
                  routerLink="/login"
                  class="text-paper/75 hover:text-paper hover:translate-x-0.5 inline-flex transition-all"
                >
                  Customer Account &amp; Order Status
                </a>
              </li>
              <li>
                <a
                  routerLink="/tracking"
                  class="text-ctrl-red font-medium hover:text-paper hover:translate-x-0.5 inline-flex items-center gap-1.5 transition-all"
                >
                  <span>Track Your Delivery (Live GPS)</span>
                  <span aria-hidden="true">→</span>
                </a>
              </li>
              <li class="text-paper/75">
                <span class="text-paper/90 font-medium">Phnom Penh Express Delivery</span>
                <span class="block text-[11px] text-paper/50">Same-Day Rider &amp; Next-Day Doorstep</span>
              </li>
              <li class="text-paper/75">
                <span class="text-paper/90 font-medium">24 Provincial Delivery</span>
                <span class="block text-[11px] text-paper/50">Siem Reap, Battambang, Sihanoukville &amp; more</span>
              </li>
              <li class="pt-1 border-t border-paper/10 text-paper/60 text-[11px]">
                <div class="text-paper/90 flex items-center gap-1.5">
                  <span class="text-sky-400">●</span>
                  <span>Telegram Concierge:</span>
                  <a
                    href="https://t.me/clothesconcierge"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-ctrl-red underline hover:text-paper transition-colors"
                  >
                    &#64;clothesconcierge
                  </a>
                </div>
                <a href="tel:+85512345678" class="hover:text-ctrl-red transition-colors block mt-1 text-paper/80">
                  Hotline: +855 (0) 12 345 678
                </a>
                <a
                  href="mailto:concierge@clothesbrand.com"
                  class="hover:text-ctrl-red transition-colors block mt-0.5 text-paper/60"
                >
                  concierge&#64;clothesbrand.com
                </a>
              </li>
            </ul>
          </div>

          <div class="flex flex-col gap-3.5">
            <h4 class="text-[11px] font-semibold uppercase tracking-widest text-paper/50">
              03 / Studio &amp; Showroom
            </h4>
            <div class="flex flex-col gap-3 text-xs text-paper/75">
              <div>
                <p class="font-medium text-paper">Phnom Penh Flagship Studio</p>
                <p class="mt-0.5 text-[11px] text-paper/60 leading-relaxed">
                  Boeng Keng Kang 1 (BKK1)<br />
                  Phnom Penh, Kingdom of Cambodia
                </p>
              </div>
              <div>
                <p class="font-medium text-paper">Opening &amp; Fitting Hours</p>
                <p class="mt-0.5 text-[11px] text-paper/60 leading-relaxed">
                  Mon – Sat: 9:00 AM – 8:00 PM<br />
                  Sunday: 10:00 AM – 6:00 PM
                </p>
              </div>
              <div class="pt-1.5 border-t border-paper/10 text-[11px] text-paper/50">
                <p class="text-ctrl-red">Direct Rider Location Pin via Telegram</p>
                <p class="mt-0.5">30-Day Easy Size Exchanges</p>
              </div>
            </div>
          </div>

          <div class="flex flex-col gap-3.5">
            <h4 class="text-[11px] font-semibold uppercase tracking-widest text-paper/50">
              04 / Payment &amp; Standards
            </h4>
            <div class="flex flex-col gap-2.5 text-xs text-paper/75">
              <div class="rounded border border-paper/10 bg-paper/[0.02] p-3 space-y-1">
                <div class="flex items-center gap-1.5">
                  <span class="rounded-xs bg-ctrl-red px-1.5 py-0.5 text-[9px] font-bold text-paper">
                    KHQR
                  </span>
                  <p class="font-semibold text-paper text-[11px] uppercase tracking-wider">
                    Bakong Instant Scan
                  </p>
                </div>
                <p class="text-[11px] text-paper/60 leading-relaxed">
                  ABA Mobile, Wing, ACLEDA, or any Bakong bank app. Zero processing fees.
                </p>
              </div>

              <div class="rounded border border-paper/10 bg-paper/[0.02] p-3 space-y-1">
                <p class="font-semibold text-paper text-[11px] uppercase tracking-wider">
                  Cash On Delivery (COD)
                </p>
                <p class="text-[11px] text-paper/60 leading-relaxed">
                  Inspect parcel at doorstep before paying delivery rider in USD or KHR.
                </p>
              </div>
            </div>
          </div>
        </nav>

        <div class="my-[clamp(2rem,3.5vw,3rem)] h-px w-full bg-paper/10"></div>

        <div class="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between text-xs text-paper/60 font-sans">
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p class="text-paper/80 text-[11px]">
              © {{ currentYear }} Clothes™ Cambodia. All Rights Reserved.
            </p>
            <span class="hidden sm:inline text-paper/30">•</span>
            <span class="text-[11px] text-paper/50">
              BKK1, Phnom Penh — Nationwide Cambodia Delivery
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <span class="text-[10px] font-semibold text-paper/40 uppercase tracking-widest mr-1">
              Payment:
            </span>
            <span class="inline-flex items-center justify-center rounded border border-ctrl-red/40 bg-ctrl-red/10 px-2 py-1 text-[10px] font-semibold tracking-wider text-ctrl-red">
              KHQR
            </span>
            <span class="inline-flex items-center justify-center rounded border border-paper/15 bg-paper/5 px-2 py-1 text-[10px] font-semibold tracking-wider text-paper/80">
              ABA BANK
            </span>
            <span class="inline-flex items-center justify-center rounded border border-paper/15 bg-paper/5 px-2 py-1 text-[10px] font-semibold tracking-wider text-paper/80">
              WING
            </span>
            <span class="inline-flex items-center justify-center rounded border border-paper/15 bg-paper/5 px-2 py-1 text-[10px] font-semibold tracking-wider text-paper/80">
              ACLEDA
            </span>
            <span class="inline-flex items-center justify-center rounded border border-paper/15 bg-paper/5 px-2 py-1 text-[10px] font-semibold tracking-wider text-paper/80">
              COD ($ / ៛)
            </span>
          </div>

          <div class="flex items-center justify-between sm:justify-end gap-6 pt-2 lg:pt-0 border-t border-paper/10 lg:border-t-0">
            <button
              type="button"
              (click)="scrollToTop()"
              class="type-label cursor-pointer text-xs text-paper/70 hover:text-paper hover:underline underline-offset-4 flex items-center gap-1.5 transition-colors"
              aria-label="Scroll back to top of page"
            >
              <span>Back to top</span>
              <span class="text-sm" aria-hidden="true">↑</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  `,
})
export class FooterComponent {
  protected email = '';
  protected readonly isSubscribed = signal(false);
  protected readonly currentYear = new Date().getFullYear();

  protected onSubscribe(): void {
    if (this.email.trim() && this.email.includes('@')) {
      this.isSubscribed.set(true);
    }
  }

  protected scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
