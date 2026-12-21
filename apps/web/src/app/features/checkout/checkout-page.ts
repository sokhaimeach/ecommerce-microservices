import { CurrencyPipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Order, PaymentMethod, ShippingMethod } from '@ec/types';
import { ApiService } from '../../core/services/api.service';
import { AuthService, DEMO_USERS } from '../../core/services/auth.service';
import { CartService, getCartItemKey } from '../../core/services/cart.service';
import { ToastService } from '../../core/services/toast.service';
import { CAMBODIA_PROVINCES, PHNOM_PENH_KHANS, toKhr } from '../../core/utils/cambodia-locations';
import { saveOrder } from '../../core/utils/orders-storage';
import {
  CheckoutFormState,
  ValidationErrors,
  validateCustomer,
} from '../../core/utils/validation';
import { KhqrModalComponent } from '../../shared/components/khqr-modal/khqr-modal';
import { OrderStepperComponent } from '../../shared/components/order-stepper/order-stepper';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [FormsModule, RouterLink, CurrencyPipe, OrderStepperComponent, KhqrModalComponent],
  template: `
    <div class="min-h-screen bg-backdrop py-10 sm:py-14">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <app-order-stepper [currentStep]="2" />

        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <span class="type-label text-[11px] uppercase tracking-widest text-ctrl-red font-semibold">
              Cambodia Express Fulfillment
            </span>
            <h1 class="type-display mt-1 text-3xl sm:text-4xl font-bold text-ink">
              Delivery &amp; Payment
            </h1>
          </div>

          @if (isDevelopment) {
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-[11px] text-ink-soft font-medium">Demo Autofill:</span>
              @for (demo of demoUsers; track demo.id) {
                <button
                  type="button"
                  (click)="applyDemoProfile($index)"
                  class="border border-border bg-paper px-3 py-1.5 text-[11px] font-semibold text-ink hover:border-ink transition-colors cursor-pointer"
                >
                  {{ demo.name }}
                </button>
              }
            </div>
          }
        </div>

        @if (isDevelopment) {
          <div class="mt-4 flex items-start gap-3 border border-amber-300/70 bg-amber-50 px-4 py-3 text-xs text-amber-950" role="status">
            <span class="mt-0.5 size-2 shrink-0 rounded-full bg-amber-500"></span>
            <p><strong>Checkout sandbox:</strong> if the API is unavailable, this development build creates a clearly local order so the checkout, KHQR, invoice, and account flows remain testable.</p>
          </div>
        }

        <form
          (ngSubmit)="handleSubmit()"
          novalidate
          class="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start"
        >
          <div class="lg:col-span-7 space-y-8">
            <section class="border border-border bg-paper p-6 space-y-5 shadow-xs" aria-labelledby="recipient-heading">
              <h2 id="recipient-heading" class="type-label text-sm uppercase tracking-wider text-ink">
                1. Recipient Information
              </h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label for="checkout-name" class="block text-xs font-semibold text-ink mb-1">
                    Full Name <span class="text-ctrl-red">*</span>
                  </label>
                  <p id="hint-name" class="text-[11px] text-ink-soft mb-1.5">
                    Recipient name for courier verification.
                  </p>
                  <input
                    id="checkout-name"
                    name="name"
                    type="text"
                    autocomplete="name"
                    required
                    [ngModel]="form().name"
                    (ngModelChange)="updateField('name', $event)"
                    (blur)="markTouched('name')"
                    aria-describedby="hint-name error-name"
                    [attr.aria-invalid]="fieldError('name') ? 'true' : null"
                    placeholder="Sokha Dara"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                  />
                  @if (fieldError('name'); as err) {
                    <p id="error-name" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                  }
                </div>

                <div>
                  <label for="checkout-phone" class="block text-xs font-semibold text-ink mb-1">
                    Mobile Phone <span class="text-ctrl-red">*</span>
                  </label>
                  <p id="hint-phone" class="text-[11px] text-ink-soft mb-1.5">
                    Format: 012 345 678 or +855 12 345 678
                  </p>
                  <input
                    id="checkout-phone"
                    name="phone"
                    type="tel"
                    inputmode="tel"
                    autocomplete="tel"
                    required
                    [ngModel]="form().phone"
                    (ngModelChange)="updateField('phone', $event)"
                    (blur)="markTouched('phone')"
                    aria-describedby="hint-phone error-phone"
                    [attr.aria-invalid]="fieldError('phone') ? 'true' : null"
                    placeholder="012 889 977"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                  />
                  @if (fieldError('phone'); as err) {
                    <p id="error-phone" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                  }
                </div>

                <div>
                  <label for="checkout-email" class="block text-xs font-semibold text-ink mb-1">
                    Email Receipt
                  </label>
                  <p id="hint-email" class="text-[11px] text-ink-soft mb-1.5">
                    Optional digital invoice copy.
                  </p>
                  <input
                    id="checkout-email"
                    name="email"
                    type="email"
                    inputmode="email"
                    autocomplete="email"
                    spellcheck="false"
                    [ngModel]="form().email"
                    (ngModelChange)="updateField('email', $event)"
                    (blur)="markTouched('email')"
                    aria-describedby="hint-email error-email"
                    [attr.aria-invalid]="fieldError('email') ? 'true' : null"
                    placeholder="you@example.com"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                  />
                  @if (fieldError('email'); as err) {
                    <p id="error-email" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                  }
                </div>

                <div>
                  <label for="checkout-telegram" class="block text-xs font-semibold text-ink mb-1">
                    Telegram Username
                  </label>
                  <p id="hint-telegram" class="text-[11px] text-ink-soft mb-1.5">
                    For fast courier pin drops (optional).
                  </p>
                  <input
                    id="checkout-telegram"
                    name="telegram"
                    type="text"
                    spellcheck="false"
                    [ngModel]="form().telegram"
                    (ngModelChange)="updateField('telegram', $event)"
                    placeholder="@username"
                    aria-describedby="hint-telegram"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                  />
                </div>
              </div>
            </section>

            <section class="border border-border bg-paper p-6 space-y-5 shadow-xs" aria-labelledby="address-heading">
              <h2 id="address-heading" class="type-label text-sm uppercase tracking-wider text-ink">
                2. Cambodia Delivery Address
              </h2>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label for="checkout-cityProvince" class="block text-xs font-semibold text-ink mb-1">
                    City / Province <span class="text-ctrl-red">*</span>
                  </label>
                  <select
                    id="checkout-cityProvince"
                    name="cityProvince"
                    autocomplete="address-level1"
                    [ngModel]="form().cityProvince"
                    (ngModelChange)="onProvinceChange($event)"
                    (blur)="markTouched('cityProvince')"
                    [attr.aria-invalid]="fieldError('cityProvince') ? 'true' : null"
                    aria-describedby="error-cityProvince"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
                  >
                    @for (prov of provinces; track prov) {
                      <option [value]="prov">{{ prov }}</option>
                    }
                  </select>
                  @if (fieldError('cityProvince'); as err) {
                    <p id="error-cityProvince" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                  }
                </div>

                <div>
                  <label for="checkout-khanDistrict" class="block text-xs font-semibold text-ink mb-1">
                    Khan / District @if (form().cityProvince === 'Phnom Penh') { <span class="text-ctrl-red">*</span> }
                  </label>
                  @if (form().cityProvince === 'Phnom Penh') {
                    <select
                      id="checkout-khanDistrict"
                      name="khanDistrict"
                      autocomplete="address-level2"
                      [ngModel]="form().khanDistrict"
                      (ngModelChange)="updateField('khanDistrict', $event)"
                      (blur)="markTouched('khanDistrict')"
                      [attr.aria-invalid]="fieldError('khanDistrict') ? 'true' : null"
                      aria-describedby="error-khanDistrict"
                      class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink"
                    >
                      <option value="">Select Khan in Phnom Penh</option>
                      @for (khan of phnomPenhKhans; track khan) {
                        <option [value]="khan">{{ khan }}</option>
                      }
                    </select>
                  } @else {
                    <input
                      id="checkout-khanDistrict"
                      name="khanDistrict"
                      type="text"
                      autocomplete="address-level2"
                      [ngModel]="form().khanDistrict"
                      (ngModelChange)="updateField('khanDistrict', $event)"
                      placeholder="District / Town"
                      class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                    />
                  }
                  @if (fieldError('khanDistrict'); as err) {
                    <p id="error-khanDistrict" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                  }
                </div>

                <div>
                  <label for="checkout-sangkatCommune" class="block text-xs font-semibold text-ink mb-1">
                    Sangkat / Commune
                  </label>
                  <input
                    id="checkout-sangkatCommune"
                    name="sangkatCommune"
                    type="text"
                    autocomplete="address-level3"
                    [ngModel]="form().sangkatCommune"
                    (ngModelChange)="updateField('sangkatCommune', $event)"
                    placeholder="e.g. Boeung Keng Kang 1"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                  />
                </div>

                <div>
                  <label for="checkout-landmark" class="block text-xs font-semibold text-ink mb-1">
                    Nearby Landmark
                  </label>
                  <input
                    id="checkout-landmark"
                    name="landmark"
                    type="text"
                    [ngModel]="form().landmark"
                    (ngModelChange)="updateField('landmark', $event)"
                    placeholder="e.g. Behind Brown Coffee"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                  />
                </div>

                <div class="sm:col-span-2">
                  <label for="checkout-streetAddress" class="block text-xs font-semibold text-ink mb-1">
                    Street Address / House # <span class="text-ctrl-red">*</span>
                  </label>
                  <p id="hint-street" class="text-[11px] text-ink-soft mb-1.5">
                    Include building floor, borey gate, or street number.
                  </p>
                  <input
                    id="checkout-streetAddress"
                    name="streetAddress"
                    type="text"
                    autocomplete="street-address"
                    required
                    [ngModel]="form().streetAddress"
                    (ngModelChange)="updateField('streetAddress', $event)"
                    (blur)="markTouched('streetAddress')"
                    aria-describedby="hint-street error-streetAddress"
                    [attr.aria-invalid]="fieldError('streetAddress') ? 'true' : null"
                    placeholder="House #42, Street 310"
                    class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-placeholder"
                  />
                  @if (fieldError('streetAddress'); as err) {
                    <p id="error-streetAddress" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                  }
                </div>

                <div class="sm:col-span-2">
                  <label for="checkout-notes" class="block text-xs font-semibold text-ink mb-1">
                    Delivery Notes (Optional)
                  </label>
                  <textarea
                    id="checkout-notes"
                    name="orderNotes"
                    rows="2"
                    [ngModel]="form().orderNotes"
                    (ngModelChange)="updateField('orderNotes', $event)"
                    placeholder="Leave at reception desk if unavailable..."
                    class="w-full border border-border bg-paper px-3.5 py-2 text-sm text-ink placeholder:text-placeholder"
                  ></textarea>
                </div>
              </div>
            </section>

            <section class="border border-border bg-paper p-6 space-y-4 shadow-xs" aria-labelledby="shipping-heading">
              <h2 id="shipping-heading" class="type-label text-sm uppercase tracking-wider text-ink">
                3. Courier Method
              </h2>

              <div class="grid grid-cols-1 gap-3">
                @for (opt of shippingOptions; track opt.code) {
                  <label
                    [class]="
                      'flex items-center justify-between border p-4 cursor-pointer transition-colors ' +
                      (form().shippingMethod === opt.code
                        ? 'border-ink bg-backdrop'
                        : 'border-border bg-paper hover:border-ink-soft')
                    "
                  >
                    <div class="flex items-start gap-3">
                      <input
                        type="radio"
                        name="shippingMethod"
                        [value]="opt.code"
                        [checked]="form().shippingMethod === opt.code"
                        (change)="updateField('shippingMethod', opt.code)"
                        class="mt-1 accent-ink"
                      />
                      <div>
                        <span class="block text-xs font-bold text-ink">{{ opt.label }}</span>
                        <span class="block text-[11px] text-ink-soft mt-0.5">{{ opt.eta }}</span>
                      </div>
                    </div>
                    <span class="text-xs font-bold text-ink tabular-nums">
                      {{ getOptionPrice(opt.code) === 0 ? 'Complimentary' : (getOptionPrice(opt.code) | currency: 'USD' : 'symbol' : '1.2-2') }}
                    </span>
                  </label>
                }
              </div>
            </section>

            <section class="border border-border bg-paper p-6 space-y-4 shadow-xs" aria-labelledby="payment-heading">
              <h2 id="payment-heading" class="type-label text-sm uppercase tracking-wider text-ink">
                4. Payment Method
              </h2>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label
                  [class]="
                    'flex flex-col justify-between border p-4 cursor-pointer transition-colors ' +
                    (form().paymentMethod === 'khqr'
                      ? 'border-ink bg-backdrop'
                      : 'border-border bg-paper hover:border-ink-soft')
                  "
                >
                  <div class="flex items-center justify-between">
                    <span class="bg-ctrl-red text-paper text-[10px] font-bold px-2 py-0.5 uppercase tracking-wider">
                      KHQR
                    </span>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="khqr"
                      [checked]="form().paymentMethod === 'khqr'"
                      (change)="updateField('paymentMethod', 'khqr')"
                      class="accent-ink"
                    />
                  </div>
                  <div class="mt-3">
                    <span class="block text-xs font-bold text-ink">Bakong / ABA Pay</span>
                    <span class="block text-[11px] text-ink-soft mt-0.5">Instant dynamic QR</span>
                  </div>
                </label>

                <label
                  [class]="
                    'flex flex-col justify-between border p-4 cursor-pointer transition-colors ' +
                    (form().paymentMethod === 'cod'
                      ? 'border-ink bg-backdrop'
                      : 'border-border bg-paper hover:border-ink-soft')
                  "
                >
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-ink uppercase tracking-wider">COD</span>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      [checked]="form().paymentMethod === 'cod'"
                      (change)="updateField('paymentMethod', 'cod')"
                      class="accent-ink"
                    />
                  </div>
                  <div class="mt-3">
                    <span class="block text-xs font-bold text-ink">Cash on Delivery</span>
                    <span class="block text-[11px] text-ink-soft mt-0.5">Pay rider in USD/KHR</span>
                  </div>
                </label>

                <label
                  [class]="
                    'flex flex-col justify-between border p-4 cursor-pointer transition-colors ' +
                    (form().paymentMethod === 'card'
                      ? 'border-ink bg-backdrop'
                      : 'border-border bg-paper hover:border-ink-soft')
                  "
                >
                  <div class="flex items-center justify-between">
                    <span class="text-xs font-bold text-ink uppercase tracking-wider">CARD</span>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="card"
                      [checked]="form().paymentMethod === 'card'"
                      (change)="updateField('paymentMethod', 'card')"
                      class="accent-ink"
                    />
                  </div>
                  <div class="mt-3">
                    <span class="block text-xs font-bold text-ink">Visa / Mastercard</span>
                    <span class="block text-[11px] text-ink-soft mt-0.5">Card authorization</span>
                  </div>
                </label>
              </div>

              @if (form().paymentMethod === 'card') {
                <div class="mt-4 border-t border-border pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div class="sm:col-span-2">
                    <label for="checkout-cardNumber" class="block text-xs font-semibold text-ink mb-1">
                      Card Number <span class="text-ctrl-red">*</span>
                    </label>
                    <p id="hint-cardNumber" class="text-[11px] text-ink-soft mb-1.5">
                      16 digits, spaces optional.
                    </p>
                    <input
                      id="checkout-cardNumber"
                      name="cardNumber"
                      type="text"
                      inputmode="numeric"
                      autocomplete="cc-number"
                      spellcheck="false"
                      [ngModel]="form().cardNumber"
                      (ngModelChange)="updateField('cardNumber', $event)"
                      (blur)="markTouched('cardNumber')"
                      aria-describedby="hint-cardNumber error-cardNumber"
                      [attr.aria-invalid]="fieldError('cardNumber') ? 'true' : null"
                      placeholder="4242 4242 4242 4242"
                      class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm font-mono text-ink placeholder:text-placeholder"
                    />
                    @if (fieldError('cardNumber'); as err) {
                      <p id="error-cardNumber" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                    }
                  </div>

                  <div>
                    <label for="checkout-cardExpiry" class="block text-xs font-semibold text-ink mb-1">
                      Expiry Date <span class="text-ctrl-red">*</span>
                    </label>
                    <p id="hint-cardExpiry" class="text-[11px] text-ink-soft mb-1.5">Format: MM/YY</p>
                    <input
                      id="checkout-cardExpiry"
                      name="cardExpiry"
                      type="text"
                      inputmode="numeric"
                      autocomplete="cc-exp"
                      spellcheck="false"
                      [ngModel]="form().cardExpiry"
                      (ngModelChange)="updateField('cardExpiry', $event)"
                      (blur)="markTouched('cardExpiry')"
                      aria-describedby="hint-cardExpiry error-cardExpiry"
                      [attr.aria-invalid]="fieldError('cardExpiry') ? 'true' : null"
                      placeholder="12/28"
                      class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm font-mono text-ink placeholder:text-placeholder"
                    />
                    @if (fieldError('cardExpiry'); as err) {
                      <p id="error-cardExpiry" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                    }
                  </div>

                  <div>
                    <label for="checkout-cardCvc" class="block text-xs font-semibold text-ink mb-1">
                      Security Code (CVC) <span class="text-ctrl-red">*</span>
                    </label>
                    <p id="hint-cardCvc" class="text-[11px] text-ink-soft mb-1.5">3 or 4 digits</p>
                    <input
                      id="checkout-cardCvc"
                      name="cardCvc"
                      type="text"
                      inputmode="numeric"
                      autocomplete="cc-csc"
                      spellcheck="false"
                      [ngModel]="form().cardCvc"
                      (ngModelChange)="updateField('cardCvc', $event)"
                      (blur)="markTouched('cardCvc')"
                      aria-describedby="hint-cardCvc error-cardCvc"
                      [attr.aria-invalid]="fieldError('cardCvc') ? 'true' : null"
                      placeholder="123"
                      class="w-full border border-border bg-paper px-3.5 py-2.5 text-sm font-mono text-ink placeholder:text-placeholder"
                    />
                    @if (fieldError('cardCvc'); as err) {
                      <p id="error-cardCvc" class="mt-1 text-xs font-medium text-ctrl-red">{{ err }}</p>
                    }
                  </div>
                </div>
              }
            </section>
          </div>

          <div class="lg:col-span-5 lg:sticky lg:top-24 border border-border bg-paper p-6 space-y-5 shadow-sm">
            <div class="flex items-center justify-between border-b border-border pb-3">
              <h2 class="type-label text-sm uppercase tracking-wider text-ink">Order Overview</h2>
              <a routerLink="/cart" class="text-xs text-ink-soft hover:text-ink underline">Edit Bag</a>
            </div>

            <div class="max-h-72 overflow-y-auto divide-y divide-border pr-1">
              @for (item of cart.selectedItems(); track getItemKey(item)) {
                <div class="flex items-center gap-3 py-3">
                  <div class="h-14 w-12 shrink-0 border border-border bg-canvas overflow-hidden">
                    <img [src]="item.thumbnail" [alt]="item.title" class="h-full w-full object-cover" />
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-xs font-semibold text-ink">{{ item.title }}</p>
                    <p class="text-[11px] text-ink-soft">
                      Qty {{ item.quantity }}
                      @if (item.selectedSize) { · Size {{ item.selectedSize }} }
                    </p>
                  </div>
                  <span class="text-xs font-bold tabular-nums text-ink">
                    {{ item.price * item.quantity | currency: 'USD' : 'symbol' : '1.2-2' }}
                  </span>
                </div>
              }
            </div>

            <div class="border-t border-border pt-4 space-y-2.5 text-xs">
              <div class="flex justify-between text-ink-soft">
                <span>Subtotal ({{ cart.selectedItemCount() }} pieces)</span>
                <span class="font-semibold text-ink tabular-nums">
                  {{ cart.selectedSubtotal() | currency: 'USD' : 'symbol' : '1.2-2' }}
                </span>
              </div>
              <div class="flex justify-between text-ink-soft">
                <span>Courier Shipping</span>
                <span class="font-semibold text-ink tabular-nums">
                  {{ shippingCost() === 0 ? 'Complimentary' : (shippingCost() | currency: 'USD' : 'symbol' : '1.2-2') }}
                </span>
              </div>
              <div class="border-t border-border pt-3 flex items-baseline justify-between">
                <span class="type-label text-sm text-ink">Total Payable</span>
                <div class="text-right">
                  <span class="block text-lg font-bold text-ink tabular-nums">
                    {{ grandTotal() | currency: 'USD' : 'symbol' : '1.2-2' }} USD
                  </span>
                  <span class="text-[11px] text-ink-soft tabular-nums">
                    ≈ {{ toKhrString(grandTotal()) }}
                  </span>
                </div>
              </div>
            </div>

            @if (submitError(); as err) {
              <div
                role="alert"
                class="border border-ctrl-red/40 bg-ctrl-red/5 px-4 py-3 text-xs text-ctrl-red font-medium"
              >
                {{ err }}
              </div>
            }

            <button
              type="submit"
              [disabled]="isSubmitting()"
              class="type-label flex h-13 w-full items-center justify-center bg-ink text-xs uppercase tracking-widest text-paper shadow-sm hover:bg-ink-soft disabled:opacity-50 cursor-pointer"
            >
              @if (isSubmitting()) {
                <span>Processing Order...</span>
              } @else if (form().paymentMethod === 'khqr') {
                <span>Generate Bakong KHQR &amp; Pay</span>
              } @else {
                <span>Place Order Now</span>
              }
            </button>
          </div>
        </form>
      </div>
    </div>

    <app-khqr-modal
      [isOpen]="khqrState().open"
      [paymentId]="khqrState().paymentId"
      [orderNumber]="khqrState().orderNumber"
      [khqrPayload]="khqrState().khqrPayload"
      [amountUsd]="khqrState().amountUsd"
      [amountKhr]="khqrState().amountKhr"
      (closed)="onKhqrClosed()"
      (succeeded)="onKhqrPaid($event)"
    />
  `,
})
export class CheckoutPageComponent {
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  private readonly toast = inject(ToastService);

  protected readonly demoUsers = DEMO_USERS;
  protected readonly provinces = CAMBODIA_PROVINCES;
  protected readonly phnomPenhKhans = PHNOM_PENH_KHANS;
  protected readonly getItemKey = getCartItemKey;
  protected readonly toKhrString = toKhr;
  protected readonly isDevelopment = !environment.production;

  protected readonly shippingOptions: ReadonlyArray<{
    code: ShippingMethod;
    label: string;
    eta: string;
  }> = [
    {
      code: 'phnom_penh_express',
      label: 'Phnom Penh Express (Same-Day Rider)',
      eta: '2 - 4 hours within Phnom Penh Khans',
    },
    {
      code: 'phnom_penh_standard',
      label: 'Phnom Penh Standard Delivery',
      eta: 'Next business day · Free over $100',
    },
    {
      code: 'provincial',
      label: 'Cambodia Provincial Courier (25 Provinces)',
      eta: '1 - 3 business days via Virak Buntham / J&T',
    },
  ];

  protected readonly form = signal<CheckoutFormState>({
    name: '',
    email: '',
    phone: '',
    telegram: '',
    address: '',
    cityProvince: 'Phnom Penh',
    khanDistrict: 'Chamkarmon',
    sangkatCommune: '',
    streetAddress: '',
    landmark: '',
    shippingMethod: 'phnom_penh_express',
    paymentMethod: 'khqr',
    orderNotes: '',
    cardNumber: '',
    cardExpiry: '',
    cardCvc: '',
  });

  protected readonly touched = signal<Record<string, boolean>>({});
  protected readonly submitted = signal(false);
  protected readonly isSubmitting = signal(false);
  protected readonly submitError = signal<string | null>(null);

  protected readonly khqrState = signal<{
    open: boolean;
    paymentId: string;
    orderNumber: string;
    khqrPayload: string;
    amountUsd: number;
    amountKhr: number;
    guestToken?: string;
  }>({
    open: false,
    paymentId: '',
    orderNumber: '',
    khqrPayload: '',
    amountUsd: 0,
    amountKhr: 0,
  });

  protected readonly validation = computed(() => validateCustomer(this.form()));

  protected readonly shippingCost = computed(() =>
    this.getOptionPrice(this.form().shippingMethod || 'phnom_penh_express'),
  );

  protected readonly grandTotal = computed(() =>
    Number((this.cart.selectedSubtotal() + this.shippingCost()).toFixed(2)),
  );

  constructor() {
    effect(() => {
      if (!this.auth.isLoaded()) return;
      if (!this.auth.user()) {
        void this.router.navigate(['/login'], { queryParams: { redirect: '/checkout' } });
        return;
      }
      if (this.cart.selectedItems().length === 0 && !this.khqrState().open) {
        void this.router.navigate(['/cart']);
      }
    });

    effect(() => {
      const u = this.auth.user();
      if (!u) return;
      this.form.update((curr) => {
        if (curr.name || curr.phone) return curr;
        return {
          ...curr,
          name: u.name || '',
          email: u.email || '',
          phone: u.phone || '',
          telegram: u.telegram || '',
          cityProvince: u.address?.cityProvince || 'Phnom Penh',
          khanDistrict: u.address?.khanDistrict || '',
          sangkatCommune: u.address?.sangkatCommune || '',
          streetAddress: u.address?.streetAddress || '',
          landmark: u.address?.landmark || '',
        };
      });
    });
  }

  protected getOptionPrice(code: ShippingMethod): number {
    const sub = this.cart.selectedSubtotal();
    if (code === 'phnom_penh_standard') {
      return sub >= 100 ? 0 : 1.5;
    }
    if (code === 'phnom_penh_express') {
      return 2.5;
    }
    return 3.5;
  }

  protected updateField<K extends keyof CheckoutFormState>(
    field: K,
    value: CheckoutFormState[K],
  ): void {
    this.form.update((curr) => ({ ...curr, [field]: value }));
  }

  protected onProvinceChange(province: string): void {
    this.form.update((curr) => ({
      ...curr,
      cityProvince: province,
      shippingMethod:
        province === 'Phnom Penh'
          ? curr.shippingMethod === 'provincial'
            ? 'phnom_penh_express'
            : curr.shippingMethod
          : 'provincial',
      khanDistrict: province === 'Phnom Penh' ? curr.khanDistrict : '',
    }));
  }

  protected markTouched(field: string): void {
    this.touched.update((prev) => ({ ...prev, [field]: true }));
  }

  protected fieldError(field: keyof ValidationErrors): string | null {
    if (!this.submitted() && !this.touched()[field]) return null;
    return this.validation().errors[field] ?? null;
  }

  protected applyDemoProfile(index: number): void {
    const demo = DEMO_USERS[index] || DEMO_USERS[0];
    const city = demo.address?.cityProvince || 'Phnom Penh';
    this.form.update((curr) => ({
      ...curr,
      name: demo.name,
      email: demo.email,
      phone: demo.phone || '012889977',
      telegram: demo.telegram || '',
      cityProvince: city,
      khanDistrict: demo.address?.khanDistrict || '',
      sangkatCommune: demo.address?.sangkatCommune || '',
      streetAddress: demo.address?.streetAddress || '',
      landmark: demo.address?.landmark || '',
      shippingMethod: city === 'Phnom Penh' ? 'phnom_penh_express' : 'provincial',
    }));
    this.toast.show(`Autofilled delivery profile for ${demo.name}.`);
  }

  protected async handleSubmit(): Promise<void> {
    this.submitted.set(true);
    this.submitError.set(null);

    const { isValid, errors } = this.validation();
    if (!isValid) {
      const firstInvalid = Object.keys(errors)[0];
      if (firstInvalid) {
        document.getElementById(`checkout-${firstInvalid}`)?.focus();
      }
      this.toast.show('Please check the highlighted delivery or payment fields.');
      return;
    }

    const items = this.cart.selectedItems();
    if (items.length === 0) {
      void this.router.navigate(['/cart']);
      return;
    }

    this.isSubmitting.set(true);
    const data = this.form();

    try {
      const customerPayload = {
        ...data,
        shippingCost: this.shippingCost(),
        cardNumberLast4: data.cardNumber ? data.cardNumber.replace(/\s/g, '').slice(-4) : undefined,
      };

      const res = await this.api.submitOrderCheckout({
        customer: customerPayload,
        items,
      });

      const orderNumber = res.order.order_number;
      const totalUsd = Number(res.order.total_usd) || this.grandTotal();
      const totalKhr = res.order.total_khr || Math.round(totalUsd * 4100);
      const guestToken = res.order.guest_access_token;

      const localOrder: Order = {
        id: orderNumber,
        createdAt: res.order.created_at || new Date().toISOString(),
        customer: customerPayload,
        items: [...items],
        subtotal: this.cart.selectedSubtotal(),
        shippingCost: this.shippingCost(),
        tax: 0,
        total: totalUsd,
        totalKhr,
        trackingNumber: res.order.tracking_number,
        status: 'confirmed',
        paymentStatus: data.paymentMethod === 'card' ? 'COMPLETED' : 'PENDING',
      };
      saveOrder(localOrder);

      if (data.paymentMethod === 'khqr') {
        this.khqrState.set({
          open: true,
          paymentId: res.payment?.id || `local-${orderNumber}`,
          orderNumber,
          khqrPayload: res.payment?.khqr_payload || '',
          amountUsd: totalUsd,
          amountKhr: totalKhr,
          guestToken,
        });
      } else {
        this.cart.removeSelectedItems();
        await this.navigateToInvoice(orderNumber, guestToken);
      }
    } catch (err) {
      if (environment.production) {
        this.submitError.set(
          err instanceof Error
            ? err.message
            : 'We could not place your order. Please check your connection and try again.',
        );
        return;
      }
      const fallbackOrderNum = `ORD-${Date.now().toString().slice(-6)}`;
      const totalUsd = this.grandTotal();
      const localOrder: Order = {
        id: fallbackOrderNum,
        createdAt: new Date().toISOString(),
        customer: { ...data, shippingCost: this.shippingCost() },
        items: [...items],
        subtotal: this.cart.selectedSubtotal(),
        shippingCost: this.shippingCost(),
        tax: 0,
        total: totalUsd,
        totalKhr: Math.round(totalUsd * 4100),
        trackingNumber: `KH-${fallbackOrderNum.slice(-6)}`,
        status: 'confirmed',
        paymentStatus: data.paymentMethod === 'card' ? 'COMPLETED' : 'PENDING',
      };
      saveOrder(localOrder);

      if (data.paymentMethod === 'khqr') {
        this.khqrState.set({
          open: true,
          paymentId: `local-${fallbackOrderNum}`,
          orderNumber: fallbackOrderNum,
          khqrPayload: '',
          amountUsd: totalUsd,
          amountKhr: Math.round(totalUsd * 4100),
        });
        this.toast.show('Backend unavailable — switched to sandbox KHQR mode.');
      } else {
        this.cart.removeSelectedItems();
        this.toast.show('API unavailable — created a local sandbox order.');
        await this.navigateToInvoice(fallbackOrderNum);
      }
    } finally {
      this.isSubmitting.set(false);
    }
  }

  protected onKhqrClosed(): void {
    this.khqrState.update((s) => ({ ...s, open: false }));
  }

  protected async onKhqrPaid(orderNum: string): Promise<void> {
    const token = this.khqrState().guestToken;
    this.khqrState.update((s) => ({ ...s, open: false }));
    this.cart.removeSelectedItems();
    await this.navigateToInvoice(orderNum, token);
  }

  private async navigateToInvoice(orderNumber: string, guestToken?: string): Promise<void> {
    await this.router.navigate(['/invoice', orderNumber], {
      queryParams: guestToken ? { token: guestToken } : undefined,
    });
  }
}
