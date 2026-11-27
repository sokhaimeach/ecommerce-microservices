import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '@ec/types';
import { WishlistService } from '../../../core/services/wishlist.service';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <article class="group relative flex flex-col justify-between border-r border-b border-border bg-paper transition-colors hover:bg-backdrop">
      <button
        type="button"
        (click)="onToggleWishlist($event)"
        [attr.aria-label]="
          isFav() ? 'Remove ' + product().title + ' from wishlist' : 'Add ' + product().title + ' to wishlist'
        "
        [class]="
          'absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-200 cursor-pointer ' +
          (isFav()
            ? 'border-ctrl-red/40 bg-paper text-ctrl-red shadow-sm scale-105'
            : 'border-border/80 bg-paper/90 text-ink-soft hover:text-ctrl-red hover:border-ink/60 sm:opacity-0 group-hover:opacity-100 shadow-xs')
        "
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          [class]="
            'h-4 w-4 transition-transform duration-200 ' +
            (isFav() ? 'fill-ctrl-red scale-110' : 'fill-none stroke-current stroke-2')
          "
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
          />
        </svg>
      </button>

      <a
        [routerLink]="['/products', product().id]"
        class="relative flex h-52 sm:h-64 md:h-72 w-full items-center justify-center overflow-hidden p-4 sm:p-6 bg-backdrop/60"
      >
        <img
          [src]="product().thumbnail"
          [alt]="product().title"
          class="h-full w-full object-contain p-2 sm:p-3 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          loading="lazy"
        />
      </a>

      <div class="p-3.5 sm:p-4.5 pt-2.5 flex flex-col justify-between">
        <div>
          <a
            [routerLink]="['/products', product().id]"
            class="text-xs sm:text-sm font-medium tracking-tight text-ink hover:text-terracotta transition-colors block line-clamp-1"
          >
            {{ product().title }}
          </a>
          <p class="mt-0.5 text-[11px] text-ink-soft line-clamp-1">
            {{
              product().fabric
                ? 'Available in ' + product().fabric
                : 'Available in ' + product().category
            }}
          </p>
        </div>

        <div class="mt-2.5 pt-2.5 border-t border-border flex items-center justify-between">
          <span class="font-semibold text-ink text-xs sm:text-sm tabular-nums">
            {{ product().price | currency: 'USD' : 'symbol' : '1.2-2' }}
          </span>
          <a
            [routerLink]="['/products', product().id]"
            class="text-xs font-medium text-ink-soft group-hover:text-terracotta transition-colors flex items-center gap-1"
          >
            <span>View</span>
            <span aria-hidden="true" class="transition-transform group-hover:translate-x-0.5">→</span>
          </a>
        </div>
      </div>
    </article>
  `,
})
export class ProductCardComponent {
  private readonly wishlist = inject(WishlistService);

  readonly product = input.required<Product>();
  protected readonly isFav = computed(() => this.wishlist.isFavorite(this.product().id));

  protected onToggleWishlist(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.wishlist.toggleItem(this.product());
  }
}
