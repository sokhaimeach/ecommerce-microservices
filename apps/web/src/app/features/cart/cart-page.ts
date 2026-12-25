import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  EcButtonComponent,
  EcButtonLinkDirective,
  EcCheckboxComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
} from '@ec/ui';
import { CartService, getCartItemKey } from '../../core/services/cart.service';
import { OrderStepperComponent } from '../../shared/components/order-stepper/order-stepper';
import { CartItemRowComponent } from './cart-item-row';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [
    RouterLink,
    OrderStepperComponent,
    CartItemRowComponent,
    EcMoneyComponent,
    EcCheckboxComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcEmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
      <app-order-stepper [currentStep]="1" />

      <header
        class="mt-4 flex flex-col justify-between gap-4 border-b border-ec-border pb-6 sm:flex-row sm:items-end"
      >
        <div>
          <h1
            class="text-ec-ink"
            style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
          >
            Shopping Bag
          </h1>
          <p class="mt-1 ec-tabular-nums text-xs font-semibold text-ec-ink-secondary">
            {{ cart.itemCount() }} {{ cart.itemCount() === 1 ? 'piece' : 'pieces' }} in bag
          </p>
        </div>

        <a routerLink="/catalog" class="text-sm font-semibold text-ec-accent hover:underline">
          Continue shopping
        </a>
      </header>

      @if (cart.items().length === 0) {
        <div class="mt-10">
          <ec-empty-state
            title="Your shopping bag is empty"
            description="Explore breathable European flax linen, 280 GSM cotton essentials, and everyday footwear."
          >
            <div ecEmptyAction>
              <a ecButton ecButtonVariant="primary" ecButtonSize="lg" routerLink="/catalog">
                Browse Catalog
              </a>
            </div>
          </ec-empty-state>
        </div>
      } @else {
        <!-- $100 Free Phnom Penh Standard Delivery Progress Bar -->
        <div
          class="mt-6 rounded-[10px] border border-ec-border bg-ec-surface p-4"
          aria-live="polite"
        >
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            @if (cart.freeShippingProgress().unlocked) {
              <span class="font-semibold text-ec-success-text">
                Complimentary Phnom Penh Standard delivery unlocked ($100+ threshold met)
              </span>
            } @else {
              <span class="text-ec-ink-secondary">
                Add
                <strong class="ec-tabular-nums text-ec-ink">
                  \${{ cart.freeShippingProgress().remainingUsd.toFixed(2) }}
                </strong>
                more to unlock complimentary Phnom Penh Standard delivery
              </span>
            }
            <span class="ec-tabular-nums font-semibold text-ec-ink">
              {{ cart.freeShippingProgress().progressPercent }}%
            </span>
          </div>
          <div
            class="mt-2 h-2 w-full overflow-hidden rounded-full bg-ec-subtle"
            role="progressbar"
            [attr.aria-valuenow]="cart.freeShippingProgress().progressPercent"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-label="Free Phnom Penh Standard shipping progress"
          >
            <div
              class="h-full rounded-full bg-ec-accent transition-all duration-300"
              [style.width.%]="cart.freeShippingProgress().progressPercent"
            ></div>
          </div>
        </div>

        <div class="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          <!-- Line Items -->
          <div class="flex flex-col gap-4 lg:col-span-8">
            <div
              class="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-ec-border bg-ec-surface px-4 py-3 text-xs"
            >
              <ec-checkbox
                [label]="'Select all (' + cart.selectedItemCount() + ' of ' + cart.itemCount() + ' selected)'"
                (checkedChange)="cart.toggleSelectAll()"
              />

              <ec-button variant="ghost" size="sm" (pressed)="cart.clearCart()">
                Clear Bag
              </ec-button>
            </div>

            <div class="flex flex-col gap-3">
              @for (item of cart.items(); track getItemKey(item)) {
                <app-cart-item-row [item]="item" />
              }
            </div>
          </div>

          <!-- Dual-Currency Summary -->
          <aside
            class="flex flex-col gap-4 rounded-[10px] border border-ec-border bg-ec-surface p-6 lg:sticky lg:top-24 lg:col-span-4"
            aria-label="Order summary"
          >
            <h2 class="text-base font-semibold text-ec-ink">Order Summary</h2>

            <div class="flex flex-col gap-2.5 border-y border-ec-border py-4 text-sm">
              <div class="flex items-center justify-between">
                <span class="text-ec-ink-secondary">
                  Selected subtotal ({{ cart.selectedItemCount() }})
                </span>
                <ec-money [amountUsd]="cart.selectedSubtotal()" [showKhr]="false" size="sm" />
              </div>

              <div class="flex items-center justify-between text-xs text-ec-ink-secondary">
                <span>Phnom Penh Standard Shipping</span>
                <span>
                  {{ cart.freeShippingProgress().unlocked ? 'FREE' : 'Calculated at checkout' }}
                </span>
              </div>
            </div>

            <div class="flex items-end justify-between">
              <span class="text-sm font-semibold text-ec-ink">Estimated Total</span>
              <ec-money [amountUsd]="cart.selectedTotal()" layout="stacked" size="lg" />
            </div>

            @if (cart.hasSelectedItems()) {
              <a
                ecButton
                ecButtonVariant="primary"
                ecButtonSize="lg"
                [ecButtonFullWidth]="true"
                routerLink="/checkout"
              >
                Proceed to Checkout
              </a>
            } @else {
              <ec-button variant="primary" size="lg" [fullWidth]="true" [disabled]="true">
                Select items to checkout
              </ec-button>
            }

            <p class="text-center text-xs text-ec-ink-secondary">
              Accepting NBC Bakong KHQR and Cash on Delivery (USD / KHR).
            </p>
          </aside>
        </div>
      }
    </div>
  `,
})
export class CartPageComponent {
  protected readonly cart = inject(CartService);
  protected readonly getItemKey = getCartItemKey;
}
