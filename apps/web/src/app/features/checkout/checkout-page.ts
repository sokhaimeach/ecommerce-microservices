import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ShippingMethod } from '@ec/types';
import {
  EcAlertComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcEmptyStateComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcMoneyComponent,
  EcSelectComponent,
  EcSelectOption,
  EcTextareaComponent,
} from '@ec/ui';
import { environment } from '../../../environments/environment';
import { ApiService, CheckoutApiResponse } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService, getCartItemKey } from '../../core/services/cart.service';
import { CAMBODIA_PROVINCES, PHNOM_PENH_KHANS } from '../../core/utils/cambodia-locations';
import {
  FREE_PP_SHIPPING_THRESHOLD_USD,
  cambodiaPhoneValidator,
  cambodiaProvinceValidator,
} from '../../core/validators/cambodia.validators';
import { KhqrModalComponent } from '../../shared/components/khqr-modal/khqr-modal';
import { OrderStepperComponent } from '../../shared/components/order-stepper/order-stepper';

interface ShippingOption {
  readonly code: ShippingMethod;
  readonly name: string;
  readonly eta: string;
  readonly rateUsd: number;
}

interface SavedAddressItem {
  readonly id: number;
  readonly label?: string;
  readonly recipient_name: string;
  readonly phone: string;
  readonly city_province: string;
  readonly khan_district?: string;
  readonly sangkat_commune?: string;
  readonly street_address: string;
  readonly landmark?: string;
  readonly is_default?: boolean;
}

const DEFAULT_SHIPPING_OPTIONS: readonly ShippingOption[] = [
  {
    code: 'phnom_penh_express',
    name: 'Phnom Penh Express Rider',
    eta: '1–3 hours from Toul Kork Hub',
    rateUsd: 2.5,
  },
  {
    code: 'phnom_penh_standard',
    name: 'Phnom Penh Standard',
    eta: 'Same / next day · Free over $100',
    rateUsd: 1.5,
  },
  {
    code: 'provincial',
    name: '25-Province Nationwide Delivery',
    eta: '24–48 hours via provincial partner',
    rateUsd: 3.5,
  },
];

@Component({
  selector: 'app-checkout-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    OrderStepperComponent,
    KhqrModalComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcSelectComponent,
    EcTextareaComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcMoneyComponent,
    EcAlertComponent,
    EcEmptyStateComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
      <app-order-stepper [currentStep]="2" />

      <header class="mt-4 border-b border-ec-border pb-6">
        <h1
          class="text-ec-ink"
          style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
        >
          Delivery &amp; Payment
        </h1>
        <p class="mt-1 text-sm text-ec-ink-secondary">
          Complete your Cambodia delivery details and pay with NBC Bakong KHQR or Cash on Delivery.
        </p>
      </header>

      @if (cart.selectedItems().length === 0) {
        <div class="mt-10">
          <ec-empty-state
            title="No items selected for checkout"
            description="Return to your shopping bag to select garments before checking out."
          >
            <div ecEmptyAction>
              <a ecButton ecButtonVariant="primary" routerLink="/cart">Return to Bag</a>
            </div>
          </ec-empty-state>
        </div>
      } @else {
        @if (checkoutError()) {
          <div class="mt-6">
            <ec-alert tone="danger" title="Checkout could not be completed">
              {{ checkoutError() }}
            </ec-alert>
          </div>
        }

        <form
          [formGroup]="checkoutForm"
          (ngSubmit)="onSubmit()"
          novalidate
          class="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12"
        >
          <!-- Left: 3-Step Progressive Form -->
          <div class="flex flex-col gap-6 lg:col-span-7">
            <!-- Step 1: Contact & Cambodia Delivery Address -->
            <section
              class="flex flex-col gap-5 rounded-[10px] border border-ec-border bg-ec-surface p-6"
              aria-labelledby="step-address-heading"
            >
              <h2 id="step-address-heading" class="text-base font-semibold text-ec-ink">
                1. Contact &amp; Cambodia Delivery Address
              </h2>

              @if (savedAddresses().length > 0) {
                <div class="flex flex-col gap-2">
                  <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                    Saved Addresses
                  </span>
                  <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    @for (addr of savedAddresses(); track addr.id) {
                      <button
                        type="button"
                        class="rounded-[6px] border p-3 text-left text-xs transition-colors"
                        [class.border-ec-accent]="selectedSavedAddressId() === addr.id"
                        [class.bg-ec-subtle]="selectedSavedAddressId() === addr.id"
                        [class.border-ec-border]="selectedSavedAddressId() !== addr.id"
                        (click)="applySavedAddress(addr)"
                      >
                        <p class="font-semibold text-ec-ink">{{ addr.recipient_name }}</p>
                        <p class="mt-0.5 text-ec-ink-secondary">
                          {{ addr.street_address }}, {{ addr.city_province }}
                        </p>
                      </button>
                    }
                  </div>
                </div>
              }

              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ec-form-field
                  label="Full Name"
                  [required]="true"
                  [error]="fieldError('name')"
                >
                  <ec-input formControlName="name" autocomplete="name" placeholder="Sokha Meas" />
                </ec-form-field>

                <ec-form-field
                  label="Email Address"
                  [required]="true"
                  [error]="fieldError('email')"
                >
                  <ec-input
                    formControlName="email"
                    type="email"
                    autocomplete="email"
                    placeholder="sokha@example.com"
                  />
                </ec-form-field>

                <ec-form-field
                  label="Cambodia Phone"
                  hint="Format: 012 345 678 or +85512345678"
                  [required]="true"
                  [error]="fieldError('phone')"
                >
                  <ec-input
                    formControlName="phone"
                    type="tel"
                    autocomplete="tel"
                    placeholder="012 345 678"
                  />
                </ec-form-field>

                <ec-form-field label="Telegram Handle" optionalText="Optional">
                  <ec-input formControlName="telegram" placeholder="@sokha" />
                </ec-form-field>
              </div>

              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ec-form-field
                  label="City / Province"
                  [required]="true"
                  [error]="fieldError('cityProvince')"
                >
                  <ec-select
                    formControlName="cityProvince"
                    [options]="provinceOptions"
                    (valueChange)="onProvinceChange($event)"
                  />
                </ec-form-field>

                @if (isPhnomPenh()) {
                  <ec-form-field label="Khan / District">
                    <ec-select
                      formControlName="khanDistrict"
                      placeholder="Select Khan"
                      [options]="khanOptions"
                    />
                  </ec-form-field>
                } @else {
                  <ec-form-field label="District / Town" optionalText="Optional">
                    <ec-input formControlName="khanDistrict" placeholder="District or town" />
                  </ec-form-field>
                }

                <ec-form-field label="Sangkat / Commune" optionalText="Optional">
                  <ec-input formControlName="sangkatCommune" placeholder="Sangkat Boeung Kak" />
                </ec-form-field>

                <ec-form-field label="Delivery Landmark" optionalText="Optional">
                  <ec-input formControlName="landmark" placeholder="Near TK Avenue" />
                </ec-form-field>
              </div>

              <ec-form-field
                label="Street Address"
                [required]="true"
                [error]="fieldError('streetAddress')"
              >
                <ec-input
                  formControlName="streetAddress"
                  autocomplete="street-address"
                  placeholder="House #12, Street 315"
                />
              </ec-form-field>

              <ec-form-field label="Order Notes" optionalText="Optional">
                <ec-textarea
                  formControlName="orderNotes"
                  [rows]="2"
                  placeholder="Gate code or preferred handoff time..."
                />
              </ec-form-field>
            </section>

            <!-- Step 2: Delivery Method -->
            <section
              class="flex flex-col gap-4 rounded-[10px] border border-ec-border bg-ec-surface p-6"
              aria-labelledby="step-shipping-heading"
            >
              <h2 id="step-shipping-heading" class="text-base font-semibold text-ec-ink">
                2. Delivery Method
              </h2>

              <div class="flex flex-col gap-2.5" role="radiogroup" aria-label="Delivery method">
                @for (option of shippingOptions(); track option.code) {
                  <button
                    type="button"
                    role="radio"
                    class="flex items-center justify-between gap-4 rounded-[6px] border p-3.5 text-left transition-colors"
                    [class.border-ec-accent]="selectedShipping() === option.code"
                    [class.bg-ec-subtle]="selectedShipping() === option.code"
                    [class.border-ec-border]="selectedShipping() !== option.code"
                    [attr.aria-checked]="selectedShipping() === option.code"
                    (click)="selectShipping(option.code)"
                  >
                    <div>
                      <p class="text-sm font-semibold text-ec-ink">{{ option.name }}</p>
                      <p class="text-xs text-ec-ink-secondary">{{ option.eta }}</p>
                    </div>
                    <span class="ec-tabular-nums text-sm font-semibold text-ec-ink">
                      {{ effectiveShippingRate(option) === 0 ? 'FREE' : '$' + effectiveShippingRate(option).toFixed(2) }}
                    </span>
                  </button>
                }
              </div>
            </section>

            <!-- Step 3: Payment Method (Bakong KHQR & COD only — zero raw card PAN) -->
            <section
              class="flex flex-col gap-4 rounded-[10px] border border-ec-border bg-ec-surface p-6"
              aria-labelledby="step-payment-heading"
            >
              <h2 id="step-payment-heading" class="text-base font-semibold text-ec-ink">
                3. Payment Method
              </h2>

              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Payment method">
                <button
                  type="button"
                  role="radio"
                  class="flex flex-col gap-2 rounded-[6px] border p-4 text-left transition-colors"
                  [class.border-ec-accent]="selectedPayment() === 'khqr'"
                  [class.bg-ec-subtle]="selectedPayment() === 'khqr'"
                  [class.border-ec-border]="selectedPayment() !== 'khqr'"
                  [attr.aria-checked]="selectedPayment() === 'khqr'"
                  (click)="selectPayment('khqr')"
                >
                  <div class="flex items-center gap-2">
                    <img
                      src="/brand/bakong-khqr-badge.svg"
                      alt="NBC Bakong KHQR"
                      width="20"
                      height="20"
                      class="h-5 w-5"
                    />
                    <span class="text-sm font-semibold text-ec-ink">NBC Bakong KHQR</span>
                  </div>
                  <p class="text-xs text-ec-ink-secondary">
                    Instant mobile banking scan with ABA, ACLEDA, Wing, or Bakong.
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  class="flex flex-col gap-2 rounded-[6px] border p-4 text-left transition-colors"
                  [class.border-ec-accent]="selectedPayment() === 'cod'"
                  [class.bg-ec-subtle]="selectedPayment() === 'cod'"
                  [class.border-ec-border]="selectedPayment() !== 'cod'"
                  [attr.aria-checked]="selectedPayment() === 'cod'"
                  (click)="selectPayment('cod')"
                >
                  <span class="text-sm font-semibold text-ec-ink">Cash on Delivery (COD)</span>
                  <p class="text-xs text-ec-ink-secondary">
                    Pay in exact USD or KHR cash upon courier handoff at your doorstep.
                  </p>
                </button>
              </div>
            </section>
          </div>

          <!-- Right: Sticky Order Summary -->
          <aside
            class="flex flex-col gap-4 rounded-[10px] border border-ec-border bg-ec-surface p-6 lg:sticky lg:top-24 lg:col-span-5"
            aria-label="Checkout summary"
          >
            <h2 class="text-base font-semibold text-ec-ink">
              Order Summary ({{ cart.selectedItemCount() }})
            </h2>

            <ul class="flex max-h-64 flex-col gap-3 overflow-y-auto border-y border-ec-border py-4">
              @for (item of cart.selectedItems(); track getItemKey(item)) {
                <li class="flex items-center justify-between gap-3 text-sm">
                  <div class="min-w-0 flex-1">
                    <p class="truncate font-medium text-ec-ink">{{ item.title }}</p>
                    <p class="text-xs text-ec-ink-secondary">
                      Qty {{ item.quantity }}
                      @if (item.selectedSize) {
                        · {{ item.selectedSize }}
                      }
                    </p>
                  </div>
                  <ec-money [amountUsd]="item.price * item.quantity" [showKhr]="false" size="sm" />
                </li>
              }
            </ul>

            <div class="flex flex-col gap-2 text-sm">
              <div class="flex justify-between">
                <span class="text-ec-ink-secondary">Subtotal</span>
                <ec-money [amountUsd]="cart.selectedSubtotal()" [showKhr]="false" size="sm" />
              </div>
              <div class="flex justify-between">
                <span class="text-ec-ink-secondary">Delivery</span>
                <span class="ec-tabular-nums font-semibold text-ec-ink">
                  {{ shippingCostUsd() === 0 ? 'FREE' : '$' + shippingCostUsd().toFixed(2) }}
                </span>
              </div>
            </div>

            <div class="flex items-end justify-between border-t border-ec-border pt-4">
              <span class="text-sm font-semibold text-ec-ink">Total Due</span>
              <ec-money
                [amountUsd]="grandTotalUsd()"
                [amountKhr]="grandTotalKhr()"
                layout="stacked"
                size="lg"
              />
            </div>

            <ec-button
              type="submit"
              variant="primary"
              size="lg"
              [fullWidth]="true"
              [loading]="submitting()"
            >
              {{
                selectedPayment() === 'khqr'
                  ? 'Place Order & Generate KHQR'
                  : 'Place COD Order'
              }}
            </ec-button>
          </aside>
        </form>
      }
    </div>

    <app-khqr-modal
      [open]="khqrOpen()"
      [orderNumber]="activeCheckout()?.order?.order_number ?? ''"
      [amountUsd]="activeCheckoutAmountUsd()"
      [amountKhr]="activeCheckoutAmountKhr()"
      [paymentId]="activeCheckout()?.payment?.id ?? null"
      [khqrPayload]="activeCheckout()?.payment?.khqr_payload ?? null"
      [allowSandbox]="!isProduction"
      (paid)="onKhqrPaid()"
      (closed)="khqrOpen.set(false)"
    />
  `,
})
export class CheckoutPageComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  private readonly router = inject(Router);

  protected readonly getItemKey = getCartItemKey;
  protected readonly isProduction = environment.production;

  protected readonly provinceOptions: readonly EcSelectOption[] = CAMBODIA_PROVINCES.map((p) => ({
    value: p,
    label: p,
  }));
  protected readonly khanOptions: readonly EcSelectOption[] = PHNOM_PENH_KHANS.map((k) => ({
    value: k,
    label: k,
  }));

  protected readonly shippingOptions = signal<readonly ShippingOption[]>(DEFAULT_SHIPPING_OPTIONS);
  protected readonly savedAddresses = signal<readonly SavedAddressItem[]>([]);
  protected readonly selectedSavedAddressId = signal<number | null>(null);
  protected readonly selectedShipping = signal<ShippingMethod>('phnom_penh_express');
  protected readonly selectedPayment = signal<'khqr' | 'cod'>('khqr');
  protected readonly submitting = signal<boolean>(false);
  protected readonly checkoutError = signal<string | null>(null);
  protected readonly khqrOpen = signal<boolean>(false);
  protected readonly activeCheckout = signal<CheckoutApiResponse | null>(null);

  readonly checkoutForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, cambodiaPhoneValidator()]],
    telegram: [''],
    cityProvince: ['Phnom Penh', [Validators.required, cambodiaProvinceValidator()]],
    khanDistrict: ['Toul Kork'],
    sangkatCommune: [''],
    streetAddress: ['', [Validators.required, Validators.minLength(4)]],
    landmark: [''],
    orderNotes: [''],
  });

  protected readonly isPhnomPenh = computed(
    () => this.checkoutForm.controls.cityProvince.value === 'Phnom Penh',
  );

  protected readonly shippingCostUsd = computed(() => {
    const code = this.selectedShipping();
    const opt =
      this.shippingOptions().find((item) => item.code === code) ?? this.shippingOptions()[0];
    return opt ? this.effectiveShippingRate(opt) : 0;
  });

  protected readonly grandTotalUsd = computed(() =>
    Number((this.cart.selectedSubtotal() + this.shippingCostUsd()).toFixed(2)),
  );

  protected readonly grandTotalKhr = computed(() => Math.round(this.grandTotalUsd() * 4100));

  protected readonly activeCheckoutAmountUsd = computed(() => {
    const raw = this.activeCheckout()?.order?.total_usd;
    const parsed = typeof raw === 'string' ? Number.parseFloat(raw) : Number(raw ?? 0);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : this.grandTotalUsd();
  });

  protected readonly activeCheckoutAmountKhr = computed<number>(() => {
    const khr = this.activeCheckout()?.order?.total_khr;
    return typeof khr === 'number' && Number.isFinite(khr) && khr > 0
      ? khr
      : Math.round(this.activeCheckoutAmountUsd() * 4100);
  });

  ngOnInit(): void {
    const user = this.auth.user();
    if (user) {
      this.checkoutForm.patchValue({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
      });
      void this.loadSavedAddresses();
    }
    void this.loadShippingMethods();
  }

  protected effectiveShippingRate(option: ShippingOption): number {
    if (
      option.code === 'phnom_penh_standard' &&
      this.cart.selectedSubtotal() >= FREE_PP_SHIPPING_THRESHOLD_USD
    ) {
      return 0;
    }
    return option.rateUsd;
  }

  protected selectShipping(code: ShippingMethod): void {
    this.selectedShipping.set(code);
  }

  protected selectPayment(method: 'khqr' | 'cod'): void {
    this.selectedPayment.set(method);
  }

  protected onProvinceChange(province: string): void {
    if (province !== 'Phnom Penh') {
      this.checkoutForm.controls.khanDistrict.setValue('');
      this.selectedShipping.set('provincial');
    } else if (this.selectedShipping() === 'provincial') {
      this.selectedShipping.set('phnom_penh_express');
    }
  }

  protected applySavedAddress(addr: SavedAddressItem): void {
    this.selectedSavedAddressId.set(addr.id);
    this.checkoutForm.patchValue({
      name: addr.recipient_name,
      phone: addr.phone,
      cityProvince: addr.city_province,
      khanDistrict: addr.khan_district || '',
      sangkatCommune: addr.sangkat_commune || '',
      streetAddress: addr.street_address,
      landmark: addr.landmark || '',
    });
    this.onProvinceChange(addr.city_province);
  }

  protected fieldError(controlName: keyof typeof this.checkoutForm.controls): string | null {
    const ctrl = this.checkoutForm.controls[controlName];
    if (!ctrl.touched && !ctrl.dirty) {
      return null;
    }
    if (ctrl.hasError('required')) return 'This field is required.';
    if (ctrl.hasError('email')) return 'Enter a valid email address.';
    if (ctrl.hasError('minlength')) return 'Value is too short.';
    if (ctrl.hasError('cambodiaPhone')) return String(ctrl.getError('cambodiaPhone'));
    if (ctrl.hasError('cambodiaProvince')) return String(ctrl.getError('cambodiaProvince'));
    return null;
  }

  protected async onSubmit(): Promise<void> {
    this.checkoutError.set(null);
    if (this.checkoutForm.invalid) {
      this.checkoutForm.markAllAsTouched();
      return;
    }

    const v = this.checkoutForm.getRawValue();
    this.submitting.set(true);

    try {
      const result = await this.api.submitOrderCheckout({
        customer: {
          name: v.name,
          email: v.email,
          phone: v.phone,
          telegram: v.telegram,
          address: `${v.streetAddress}, ${v.cityProvince}`,
          cityProvince: v.cityProvince,
          khanDistrict: v.khanDistrict,
          sangkatCommune: v.sangkatCommune,
          streetAddress: v.streetAddress,
          landmark: v.landmark,
          shippingMethod: this.selectedShipping(),
          shippingCost: this.shippingCostUsd(),
          paymentMethod: this.selectedPayment(),
          orderNotes: v.orderNotes,
        },
        items: this.cart.selectedItems(),
      });

      this.activeCheckout.set(result);

      if (this.selectedPayment() === 'khqr') {
        this.khqrOpen.set(true);
      } else {
        this.completeAndRedirect(result);
      }
    } catch (err: unknown) {
      const apiDetail =
        typeof err === 'object' &&
        err !== null &&
        'error' in err &&
        typeof (err as { error?: { detail?: string; message?: string } }).error === 'object'
          ? (err as { error?: { detail?: string; message?: string } }).error?.detail ||
            (err as { error?: { detail?: string; message?: string } }).error?.message
          : null;
      this.checkoutError.set(
        apiDetail || 'Unable to place your order right now. Check stock availability and try again.',
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected onKhqrPaid(): void {
    const checkout = this.activeCheckout();
    this.khqrOpen.set(false);
    if (checkout) {
      this.completeAndRedirect(checkout);
    }
  }

  private completeAndRedirect(checkout: CheckoutApiResponse): void {
    this.cart.removeSelectedItems();
    const orderNumber = checkout.order.order_number;
    const token = checkout.order.guest_access_token;
    void this.router.navigate(['/invoice', orderNumber], {
      queryParams: token ? { token } : undefined,
    });
  }

  private async loadShippingMethods(): Promise<void> {
    const raw = await this.api.fetchShippingMethods();
    if (raw.length === 0) {
      return;
    }
    const mapped: ShippingOption[] = raw
      .map((item) => ({
        code: String(item['code'] ?? '') as ShippingMethod,
        name: String(item['name'] ?? ''),
        eta: String(item['estimated_delivery_days'] ?? item['description'] ?? ''),
        rateUsd: Number.parseFloat(String(item['rate_usd'] ?? '0')) || 0,
      }))
      .filter((item) => item.code.length > 0 && item.name.length > 0);
    if (mapped.length > 0) {
      this.shippingOptions.set(mapped);
    }
  }

  private async loadSavedAddresses(): Promise<void> {
    const list = await this.api.fetchSavedAddresses();
    this.savedAddresses.set(list);
    const defaultAddr = list.find((a) => a.is_default) ?? list[0];
    if (defaultAddr) {
      this.applySavedAddress(defaultAddr);
    }
  }
}
