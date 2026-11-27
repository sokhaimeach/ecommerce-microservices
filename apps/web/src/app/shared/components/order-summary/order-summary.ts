import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-order-summary',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="border border-border bg-paper p-6 shadow-sm">
      <h2 class="type-label text-base text-ink">Order Summary</h2>

      <div class="mt-4 border border-border bg-backdrop p-3.5">
        <div class="flex items-center justify-between text-xs">
          <span class="text-ink">
            @if (subtotal() >= freeShippingThreshold) {
              <span class="text-sage font-semibold flex items-center gap-1">
                <span aria-hidden="true">✓</span> Complimentary Standard Shipping Unlocked
              </span>
            } @else if (subtotal() > 0) {
              <span>
                Add
                <span class="font-bold text-ctrl-red tabular-nums">
                  {{ freeShippingThreshold - subtotal() | currency: 'USD' : 'symbol' : '1.2-2' }}
                </span>
                for complimentary shipping
              </span>
            } @else {
              <span class="text-ink-soft">Add $100.00 for complimentary shipping</span>
            }
          </span>
          <span class="text-[11px] font-semibold tabular-nums text-ink-soft">
            {{ progressPercent() }}%
          </span>
        </div>
        <div class="mt-2 h-1 w-full overflow-hidden bg-border-strong">
          <div
            class="h-full bg-ink transition-all duration-300"
            [style.width.%]="progressPercent()"
          ></div>
        </div>
      </div>

      <div class="mt-5 space-y-3 text-xs">
        <div class="flex justify-between text-ink-soft">
          <span>Subtotal ({{ itemCount() }} {{ itemCount() === 1 ? 'piece' : 'pieces' }})</span>
          <span class="font-semibold tabular-nums text-ink">
            {{ subtotal() | currency: 'USD' : 'symbol' : '1.2-2' }}
          </span>
        </div>

        <div class="flex justify-between text-ink-soft">
          <span>Tax (VAT Included)</span>
          <span class="font-semibold tabular-nums text-ink">
            {{ tax() | currency: 'USD' : 'symbol' : '1.2-2' }}
          </span>
        </div>

        <div class="flex justify-between text-ink-soft">
          <span>Courier Shipping</span>
          <span class="font-semibold text-ink">
            {{
              subtotal() === 0
                ? '$0.00'
                : subtotal() >= freeShippingThreshold
                  ? 'Complimentary'
                  : 'At checkout'
            }}
          </span>
        </div>

        <div class="border-t border-border pt-3">
          <div class="flex justify-between text-sm">
            <span class="type-label text-sm text-ink">Total Due</span>
            <span class="font-bold tabular-nums text-ink text-base">
              {{ total() | currency: 'USD' : 'symbol' : '1.2-2' }} USD
            </span>
          </div>
          <p class="mt-1 text-[11px] text-ink-soft">
            Complimentary packaging &amp; doorstep delivery.
          </p>
        </div>
      </div>

      @if (showCheckoutButton()) {
        <div class="mt-6">
          @if (isDisabled()) {
            <button
              type="button"
              disabled
              class="type-label flex h-13 w-full items-center justify-center bg-border py-3.5 text-center text-xs uppercase tracking-widest text-ink-soft/70 cursor-not-allowed select-none font-semibold"
            >
              <span>Select Items to Checkout</span>
            </button>
          } @else if (!auth.user()) {
            <a
              routerLink="/login"
              [queryParams]="{ redirect: '/checkout' }"
              class="type-label flex h-13 w-full items-center justify-center bg-ink py-3.5 text-center text-xs text-paper uppercase tracking-widest shadow-sm transition-all hover:bg-ink-soft"
            >
              <span>Sign In to Checkout ({{ itemCount() }})</span>
            </a>
          } @else {
            <a
              routerLink="/checkout"
              class="type-label flex h-13 w-full items-center justify-center bg-ink py-3.5 text-center text-xs text-paper uppercase tracking-widest shadow-sm transition-all hover:bg-ink-soft"
            >
              <span>Proceed to Express Checkout ({{ itemCount() }})</span>
            </a>
          }
        </div>
      }
    </div>
  `,
})
export class OrderSummaryComponent {
  protected readonly auth = inject(AuthService);

  readonly subtotal = input.required<number>();
  readonly tax = input.required<number>();
  readonly total = input.required<number>();
  readonly itemCount = input.required<number>();
  readonly showCheckoutButton = input(false);
  readonly disabledCheckout = input(false);

  protected readonly freeShippingThreshold = 100;
  protected readonly progressPercent = computed(() =>
    this.subtotal() > 0
      ? Math.min(100, Math.round((this.subtotal() / this.freeShippingThreshold) * 100))
      : 0,
  );
  protected readonly isDisabled = computed(
    () => this.disabledCheckout() || this.itemCount() === 0,
  );
}
