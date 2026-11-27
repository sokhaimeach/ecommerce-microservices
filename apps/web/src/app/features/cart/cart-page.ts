import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService, getCartItemKey } from '../../core/services/cart.service';
import { OrderStepperComponent } from '../../shared/components/order-stepper/order-stepper';
import { OrderSummaryComponent } from '../../shared/components/order-summary/order-summary';
import { CartItemRowComponent } from './cart-item-row';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [RouterLink, OrderStepperComponent, OrderSummaryComponent, CartItemRowComponent],
  template: `
    <div class="min-h-screen bg-backdrop py-10 sm:py-14">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <app-order-stepper [currentStep]="1" />

        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <span class="type-label text-[11px] uppercase tracking-widest text-ctrl-red font-semibold">
              Your Selection
            </span>
            <h1 class="type-display mt-1 text-3xl sm:text-4xl font-bold text-ink">
              Shopping Bag
            </h1>
          </div>
          <a
            routerLink="/catalog"
            class="type-label text-xs uppercase tracking-wider text-ink underline underline-offset-4 hover:text-ctrl-red"
          >
            Continue Shopping →
          </a>
        </div>

        @if (cart.items().length === 0) {
          <div class="mt-12 border border-border bg-paper p-12 text-center space-y-5 shadow-xs">
            <h2 class="type-display text-2xl font-bold text-ink">Your shopping bag is empty.</h2>
            <p class="mx-auto max-w-md text-sm text-ink-soft">
              Explore our curated collection of 280 GSM cotton essentials, tailored linen shirts,
              and modern silhouettes.
            </p>
            <div class="pt-2">
              <a
                routerLink="/catalog"
                class="type-label inline-flex items-center justify-center bg-ink px-8 py-3.5 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft"
              >
                Explore the Collection
              </a>
            </div>
          </div>
        } @else {
          <div class="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            <div class="lg:col-span-8 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3 border border-border bg-paper px-4 py-3 text-xs">
                <label class="flex items-center gap-2.5 cursor-pointer select-none font-semibold text-ink">
                  <input
                    type="checkbox"
                    [checked]="cart.isAllSelected()"
                    (change)="cart.toggleSelectAll()"
                    class="h-4 w-4 accent-ink cursor-pointer"
                  />
                  <span>
                    Select All ({{ cart.selectedItemCount() }} of {{ cart.itemCount() }} selected)
                  </span>
                </label>

                <button
                  type="button"
                  (click)="cart.clearCart()"
                  class="text-xs font-medium text-ink-soft hover:text-ctrl-red underline underline-offset-4 cursor-pointer"
                >
                  Clear Bag
                </button>
              </div>

              <div class="space-y-3">
                @for (item of cart.items(); track getItemKey(item)) {
                  <app-cart-item-row [item]="item" />
                }
              </div>
            </div>

            <div class="lg:col-span-4 lg:sticky lg:top-24">
              <app-order-summary
                [subtotal]="cart.selectedSubtotal()"
                [tax]="cart.selectedTax()"
                [total]="cart.selectedTotal()"
                [itemCount]="cart.selectedItemCount()"
                [showCheckoutButton]="true"
                [disabledCheckout]="!cart.hasSelectedItems()"
              />
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class CartPageComponent {
  protected readonly cart = inject(CartService);

  protected getItemKey = getCartItemKey;
}
