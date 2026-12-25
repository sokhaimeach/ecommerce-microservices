import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '@ec/types';
import { EcBadgeComponent, EcMoneyComponent } from '@ec/ui';
import { WishlistService } from '../../../core/services/wishlist.service';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, EcMoneyComponent, EcBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="group relative flex h-full flex-col overflow-hidden rounded-[10px] border border-ec-border bg-ec-surface transition-colors hover:border-ec-border-strong"
    >
      <!-- Wishlist Trigger -->
      <button
        type="button"
        (click)="onToggleWishlist($event)"
        [attr.aria-label]="
          isFav()
            ? 'Remove ' + product().title + ' from wishlist'
            : 'Save ' + product().title + ' to wishlist'
        "
        [attr.aria-pressed]="isFav()"
        class="absolute top-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-[6px] border border-ec-border bg-ec-surface/90 text-ec-ink transition-colors hover:border-ec-accent hover:text-ec-accent"
        [class.text-ec-accent]="isFav()"
        [class.border-ec-accent]="isFav()"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M12 20.25S4.5 15.2 4.5 9.6A4.1 4.1 0 0 1 8.6 5.5c1.5 0 2.75.75 3.4 1.9.65-1.15 1.9-1.9 3.4-1.9a4.1 4.1 0 0 1 4.1 4.1c0 5.6-7.5 10.65-7.5 10.65Z"
            [attr.fill]="isFav() ? 'currentColor' : 'none'"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linejoin="round"
          />
        </svg>
      </button>

      <!-- Stock Status Pill -->
      @if (stockBadgeStatus(); as stockStatus) {
        <div class="absolute top-3 left-3 z-10">
          <ec-badge [status]="stockStatus" />
        </div>
      }

      <!-- 4:5 Portrait Image Well -->
      <a
        [routerLink]="productLink()"
        class="relative block aspect-[4/5] w-full overflow-hidden bg-ec-subtle"
      >
        <img
          [src]="product().thumbnail || '/brand/logo-mark.svg'"
          [alt]="product().title"
          width="400"
          height="500"
          loading="lazy"
          class="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        @if (secondaryImage(); as hoverImg) {
          <img
            [src]="hoverImg"
            alt=""
            width="400"
            height="500"
            loading="lazy"
            aria-hidden="true"
            class="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100"
          />
        }
      </a>

      <!-- Card Metadata -->
      <div class="flex flex-1 flex-col justify-between gap-3 p-3.5 sm:p-4">
        <div class="flex flex-col gap-1">
          <p class="truncate text-[11px] font-medium uppercase tracking-wider text-ec-ink-secondary">
            {{ product().fabric || product().category }}
          </p>
          <a
            [routerLink]="productLink()"
            class="line-clamp-2 text-sm font-semibold leading-snug text-ec-ink transition-colors hover:text-ec-accent"
          >
            {{ product().title }}
          </a>
        </div>

        <div class="flex flex-col gap-2.5 border-t border-ec-border pt-2.5">
          @if (swatches().length > 0) {
            <div class="flex items-center gap-1.5" aria-label="Available colors">
              @for (swatch of swatches(); track swatch.hex) {
                <span
                  class="h-3.5 w-3.5 rounded-[4px] border border-ec-border-strong"
                  [style.backgroundColor]="swatch.hex"
                  [attr.title]="swatch.name"
                ></span>
              }
              @if (extraSwatchCount() > 0) {
                <span class="ec-tabular-nums text-[11px] font-medium text-ec-ink-secondary">
                  +{{ extraSwatchCount() }}
                </span>
              }
            </div>
          }

          <div class="flex items-end justify-between gap-2">
            <ec-money [amountUsd]="product().price" layout="stacked" size="sm" />
            <a
              [routerLink]="productLink()"
              class="text-xs font-semibold text-ec-ink-secondary transition-colors group-hover:text-ec-accent"
            >
              Details
            </a>
          </div>
        </div>
      </div>
    </article>
  `,
})
export class ProductCardComponent {
  private readonly wishlist = inject(WishlistService);

  readonly product = input.required<Product>();

  protected readonly isFav = computed(() => this.wishlist.isFavorite(this.product().id));
  protected readonly productLink = computed(() => [
    '/products',
    this.product().slug || this.product().id,
  ]);

  protected readonly stockBadgeStatus = computed<string | null>(() => {
    const stock = this.product().stock;
    if (stock <= 0) {
      return 'OUT_OF_STOCK';
    }
    if (stock <= 5) {
      return 'LOW_STOCK';
    }
    return null;
  });

  protected readonly secondaryImage = computed<string | null>(() => {
    const prod = this.product();
    const altVariant = prod.variants?.find((v) => v.thumbnail && v.thumbnail !== prod.thumbnail);
    return altVariant?.thumbnail ?? null;
  });

  private readonly uniqueSwatches = computed(() => {
    const seen = new Set<string>();
    const list: { hex: string; name: string }[] = [];
    for (const v of this.product().variants ?? []) {
      if (v.colorHex && !seen.has(v.colorHex.toLowerCase())) {
        seen.add(v.colorHex.toLowerCase());
        list.push({ hex: v.colorHex, name: v.color || v.colorHex });
      }
    }
    return list;
  });

  protected readonly swatches = computed(() => this.uniqueSwatches().slice(0, 4));
  protected readonly extraSwatchCount = computed(() =>
    Math.max(0, this.uniqueSwatches().length - 4),
  );

  protected onToggleWishlist(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.wishlist.toggleItem(this.product());
  }
}
