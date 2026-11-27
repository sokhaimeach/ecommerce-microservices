import { CurrencyPipe } from '@angular/common';
import { Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DeliveryShipment, Order } from '@ec/types';
import { Subscription } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiService } from '../../core/services/api.service';
import { toKhr } from '../../core/utils/cambodia-locations';
import { downloadInvoice } from '../../core/utils/download-invoice';
import { buildBakongKhqr } from '../../core/utils/khqr';
import { getOrderById } from '../../core/utils/orders-storage';
import { BakongKhqrCardComponent } from '../../shared/components/bakong-khqr-card/bakong-khqr-card';
import { DeliveryTrackingCardComponent } from '../../shared/components/delivery-tracking-card/delivery-tracking-card';
import { OrderStepperComponent } from '../../shared/components/order-stepper/order-stepper';

@Component({
  selector: 'app-invoice-page',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    OrderStepperComponent,
    BakongKhqrCardComponent,
    DeliveryTrackingCardComponent,
  ],
  template: `
    <div class="min-h-screen bg-backdrop py-10 sm:py-14">
      <div class="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <app-order-stepper [currentStep]="3" />

        @if (isLoading() && !order()) {
          <div class="border border-border bg-paper p-12 text-center animate-pulse">
            <p class="type-label text-xs uppercase tracking-widest text-ink-soft">
              Loading Official Receipt...
            </p>
          </div>
        } @else if (order(); as ord) {
          <div class="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="type-label text-[10px] uppercase tracking-widest text-forest font-semibold">
                Order Confirmed
              </span>
              <h1 class="type-display text-2xl sm:text-3xl font-bold text-ink">
                Official Tax Invoice
              </h1>
            </div>

            <div class="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                (click)="printPage()"
                class="type-label border border-border bg-paper px-4 py-2 text-xs uppercase tracking-wider text-ink hover:border-ink cursor-pointer"
              >
                Print Invoice
              </button>
              <button
                type="button"
                (click)="handleDownload(ord)"
                class="type-label border border-border bg-paper px-4 py-2 text-xs uppercase tracking-wider text-ink hover:border-ink cursor-pointer"
              >
                Download HTML
              </button>
              <a
                routerLink="/catalog"
                class="type-label bg-ink px-4 py-2 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft"
              >
                Continue Shopping
              </a>
            </div>
          </div>

          @if (shipment(); as liveShipment) {
            <div class="no-print">
              <app-delivery-tracking-card [initialShipment]="liveShipment" [showMapByDefault]="false" />
            </div>
          }

          <article class="printable-invoice-card border border-border bg-paper p-6 sm:p-10 shadow-sm space-y-8">
            <header class="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-border pb-6">
              <div>
                <p class="type-display text-2xl font-bold text-ink">Clothes™</p>
                <p class="text-[11px] uppercase tracking-widest text-ink-soft mt-0.5">
                  Cambodia Flagship Atelier · Phnom Penh
                </p>
              </div>
              <div class="sm:text-right space-y-1 text-xs">
                <p class="font-bold text-ink tabular-nums">Invoice #{{ ord.id }}</p>
                <p class="text-ink-soft">{{ formattedDate() }}</p>
                @if (ord.trackingNumber) {
                  <p class="text-ink-soft">
                    Tracking:
                    <a
                      [routerLink]="['/tracking', ord.trackingNumber]"
                      class="font-mono font-semibold text-ctrl-red hover:underline"
                    >
                      {{ ord.trackingNumber }}
                    </a>
                  </p>
                }
              </div>
            </header>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
              <div class="space-y-1">
                <h2 class="type-label text-[10px] uppercase tracking-widest text-ink-soft mb-2">
                  Billed &amp; Shipped To
                </h2>
                <p class="font-bold text-sm text-ink">{{ ord.customer.name }}</p>
                <p class="text-ink-soft">{{ ord.customer.phone }}</p>
                @if (ord.customer.email) {
                  <p class="text-ink-soft">{{ ord.customer.email }}</p>
                }
                <p class="text-ink pt-1">
                  {{ ord.customer.streetAddress }}
                  @if (ord.customer.sangkatCommune) { , {{ ord.customer.sangkatCommune }} }
                  @if (ord.customer.khanDistrict) { , {{ ord.customer.khanDistrict }} }
                </p>
                <p class="text-ink font-medium">{{ ord.customer.cityProvince }}, Cambodia</p>
              </div>

              <div class="space-y-2 sm:text-right">
                <h2 class="type-label text-[10px] uppercase tracking-widest text-ink-soft mb-2">
                  Payment &amp; Fulfillment
                </h2>
                <p class="text-ink">
                  Method:
                  <strong class="uppercase">{{ ord.customer.paymentMethod }}</strong>
                </p>
                <p class="text-ink">
                  Payment Status:
                  <span
                    [class]="
                      'inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ' +
                      (ord.paymentStatus === 'COMPLETED'
                        ? 'bg-forest/10 text-forest'
                        : 'bg-amber-500/10 text-amber-700')
                    "
                  >
                    {{ ord.paymentStatus || 'CONFIRMED' }}
                  </span>
                </p>
              </div>
            </div>

            <div
              tabindex="0"
              role="region"
              aria-labelledby="invoice-items-caption"
              class="overflow-x-auto border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-ink"
            >
              <table class="w-full text-left border-collapse text-xs">
                <caption id="invoice-items-caption" class="visually-hidden">
                  Itemized garments purchased in invoice {{ ord.id }}
                </caption>
                <thead>
                  <tr class="border-b border-border bg-canvas/60 text-[10px] uppercase tracking-wider text-ink-soft">
                    <th scope="col" class="px-4 py-3 font-semibold">SKU</th>
                    <th scope="col" class="px-4 py-3 font-semibold">Piece Description</th>
                    <th scope="col" class="px-4 py-3 font-semibold text-center">Qty</th>
                    <th scope="col" class="px-4 py-3 font-semibold text-right">Unit Price</th>
                    <th scope="col" class="px-4 py-3 font-semibold text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-border">
                  @for (item of ord.items; track item.id || item.productId + '-' + $index) {
                    <tr>
                      <td class="px-4 py-3.5 font-mono text-[11px] text-ink-soft">
                        {{ item.sku || 'CLO-' + item.productId.toString().padStart(4, '0') }}
                      </td>
                      <td class="px-4 py-3.5">
                        <span class="font-semibold text-ink block">{{ item.title }}</span>
                        @if (item.selectedSize || item.selectedColor) {
                          <span class="text-[11px] text-ink-soft">
                            @if (item.selectedSize) { Size: {{ item.selectedSize }} }
                            @if (item.selectedColor) { · Color: {{ item.selectedColor }} }
                          </span>
                        }
                      </td>
                      <td class="px-4 py-3.5 text-center tabular-nums text-ink">
                        {{ item.quantity }}
                      </td>
                      <td class="px-4 py-3.5 text-right tabular-nums text-ink-soft">
                        {{ item.price | currency: 'USD' : 'symbol' : '1.2-2' }}
                      </td>
                      <td class="px-4 py-3.5 text-right font-bold tabular-nums text-ink">
                        {{ item.price * item.quantity | currency: 'USD' : 'symbol' : '1.2-2' }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-12 gap-8 items-start pt-2">
              @if (ord.customer.paymentMethod === 'khqr') {
                <div class="md:col-span-6 no-print">
                  <app-bakong-khqr-card
                    [payload]="khqrPayload()"
                    [merchantName]="merchantName"
                    [amount]="ord.total"
                    [amountKhr]="ord.totalKhr || Math.round(ord.total * 4100)"
                    currency="USD"
                    [size]="160"
                  />
                </div>
              }

              <div [class]="ord.customer.paymentMethod === 'khqr' ? 'md:col-span-6 space-y-2.5 text-xs' : 'md:col-span-12 max-w-xs ml-auto w-full space-y-2.5 text-xs'">
                <div class="flex justify-between text-ink-soft">
                  <span>Subtotal</span>
                  <span class="font-semibold text-ink tabular-nums">
                    {{ ord.subtotal | currency: 'USD' : 'symbol' : '1.2-2' }}
                  </span>
                </div>
                <div class="flex justify-between text-ink-soft">
                  <span>Courier Shipping</span>
                  <span class="font-semibold text-ink tabular-nums">
                    {{ ord.shippingCost === 0 ? 'Complimentary' : (ord.shippingCost | currency: 'USD' : 'symbol' : '1.2-2') }}
                  </span>
                </div>
                <div class="flex justify-between text-ink-soft">
                  <span>Tax (VAT Included)</span>
                  <span class="font-semibold text-ink tabular-nums">
                    {{ ord.tax | currency: 'USD' : 'symbol' : '1.2-2' }}
                  </span>
                </div>
                <div class="border-t border-border pt-3 flex items-baseline justify-between">
                  <span class="type-label text-sm text-ink">Total Paid</span>
                  <div class="text-right">
                    <span class="block text-xl font-bold text-ink tabular-nums">
                      {{ ord.total | currency: 'USD' : 'symbol' : '1.2-2' }} USD
                    </span>
                    <span class="text-[11px] text-ink-soft tabular-nums">
                      ≈ {{ toKhrString(ord.total) }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </article>
        } @else {
          <div class="border border-border bg-paper p-12 text-center space-y-4">
            <h1 class="type-display text-2xl font-bold text-ink">Invoice Not Found</h1>
            <p class="text-sm text-ink-soft">
              We could not retrieve an order matching reference {{ orderIdParam() }}.
            </p>
            <a
              routerLink="/profile"
              class="type-label inline-flex bg-ink px-6 py-3 text-xs uppercase tracking-wider text-paper"
            >
              View Order History
            </a>
          </div>
        }
      </div>
    </div>
  `,
})
export class InvoicePageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly titleService = inject(Title);

  protected readonly Math = Math;
  protected readonly toKhrString = toKhr;
  protected readonly merchantName = environment.bakongMerchantName || 'Clothes Apparel Co';

  protected readonly orderIdParam = signal('');
  protected readonly order = signal<Order | null>(null);
  protected readonly shipment = signal<DeliveryShipment | null>(null);
  protected readonly isLoading = signal(true);

  protected readonly formattedDate = computed(() => {
    const o = this.order();
    if (!o) return '';
    return new Date(o.createdAt).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  });

  protected readonly khqrPayload = computed(() => {
    const o = this.order();
    if (!o) return '';
    return buildBakongKhqr({
      accountId: environment.bakongAccountId || 'clothes@abaa',
      merchantName: this.merchantName,
      merchantCity: 'Phnom Penh',
      amount: o.total,
      currency: 'USD',
      billNumber: o.id,
    }).qr;
  });

  private routeSub: Subscription;

  constructor() {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('orderId') || '';
      const token = this.route.snapshot.queryParamMap.get('token') || undefined;
      this.orderIdParam.set(id);
      if (id) {
        void this.loadInvoice(id, token);
      } else {
        this.isLoading.set(false);
      }
    });
  }

  private async loadInvoice(orderId: string, token?: string): Promise<void> {
    this.isLoading.set(true);
    this.shipment.set(null);
    const local = getOrderById(orderId);
    if (local) {
      this.order.set(local);
      this.titleService.setTitle(`Invoice ${local.id} | Clothes™`);
    }

    try {
      const remote = await this.api.fetchOrderDetail(orderId, token);
      if (remote) {
        this.order.set(remote);
        this.titleService.setTitle(`Invoice ${remote.id} | Clothes™`);
        if (remote.trackingNumber) {
          const track = await this.api.fetchDeliveryTracking(remote.trackingNumber);
          if (track) this.shipment.set(track);
        }
      } else if (local?.trackingNumber) {
        const track = await this.api.fetchDeliveryTracking(local.trackingNumber);
        if (track) this.shipment.set(track);
      }
    } finally {
      this.isLoading.set(false);
    }
  }

  protected printPage(): void {
    window.print();
  }

  protected handleDownload(ord: Order): void {
    downloadInvoice(ord);
  }

  ngOnDestroy(): void {
    this.routeSub.unsubscribe();
  }
}
