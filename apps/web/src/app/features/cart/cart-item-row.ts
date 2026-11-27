import { CurrencyPipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartItem } from '@ec/types';
import { CartService, getCartItemKey } from '../../core/services/cart.service';

@Component({
  selector: 'app-cart-item-row',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div
      [class]="
        'flex flex-col sm:flex-row sm:items-center gap-4 border border-border p-4 transition-colors ' +
        (item().selected !== false ? 'bg-paper' : 'bg-canvas/50 opacity-75')
      "
    >
      <div class="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
        <input
          type="checkbox"
          [checked]="item().selected !== false"
          (change)="cart.toggleSelectItem(itemKey)"
          [attr.aria-label]="'Select ' + item().title"
          class="mt-1 sm:mt-0 h-4 w-4 accent-ink cursor-pointer shrink-0"
        />

        <a
          [routerLink]="['/products', item().productId]"
          class="relative h-24 w-20 shrink-0 overflow-hidden border border-border bg-canvas"
        >
          <img [src]="item().thumbnail" [alt]="item().title" class="h-full w-full object-cover" />
        </a>

        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-start justify-between gap-2">
            <a
              [routerLink]="['/products', item().productId]"
              class="text-sm font-semibold text-ink hover:text-ctrl-red transition-colors line-clamp-2"
            >
              {{ item().title }}
            </a>
          </div>

          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
            @if (item().selectedSize) {
              <span>Size: <strong class="text-ink">{{ item().selectedSize }}</strong></span>
            }
            @if (item().selectedColor) {
              <span>Color: <strong class="text-ink">{{ item().selectedColor }}</strong></span>
            }
            @if (item().sku) {
              <span class="font-mono text-[11px]">{{ item().sku }}</span>
            }
          </div>

          <p class="text-xs font-medium text-ink-soft tabular-nums">
            Unit: {{ item().price | currency: 'USD' : 'symbol' : '1.2-2' }}
          </p>
        </div>
      </div>

      <div class="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 border-t sm:border-t-0 border-border pt-3 sm:pt-0">
        <div class="flex h-9 items-center border border-border bg-paper">
          <button
            type="button"
            (click)="cart.updateQty(itemKey, item().quantity - 1)"
            class="flex h-full w-9 items-center justify-center text-xs text-ink hover:bg-canvas cursor-pointer"
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span class="w-8 text-center text-xs font-bold tabular-nums text-ink">
            {{ item().quantity }}
          </span>
          <button
            type="button"
            (click)="cart.updateQty(itemKey, item().quantity + 1)"
            class="flex h-full w-9 items-center justify-center text-xs text-ink hover:bg-canvas cursor-pointer"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>

        <div class="w-20 text-right">
          <span class="text-sm font-bold text-ink tabular-nums">
            {{ item().price * item().quantity | currency: 'USD' : 'symbol' : '1.2-2' }}
          </span>
        </div>

        <button
          type="button"
          (click)="cart.removeItem(itemKey)"
          class="text-xs text-ink-soft hover:text-ctrl-red underline underline-offset-4 transition-colors cursor-pointer"
          [attr.aria-label]="'Remove ' + item().title"
        >
          Remove
        </button>
      </div>
    </div>
  `,
})
export class CartItemRowComponent {
  protected readonly cart = inject(CartService);
  readonly item = input.required<CartItem>();

  protected get itemKey(): string {
    return getCartItemKey(this.item());
  }
}
