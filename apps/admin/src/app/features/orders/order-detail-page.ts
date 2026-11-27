import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminOrderDetail } from '@ec/types';
import {
  LucideAlertCircle,
  LucideArrowLeft,
  LucideCircleCheck,
  LucideClock,
  LucideCreditCard,
  LucideMapPin,
  LucideRotateCcw,
  LucideShieldAlert,
  LucideTruck,
  LucideUser,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';

@Component({
  selector: 'app-order-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    CurrencyPipe,
    DecimalPipe,
    LucideArrowLeft,
    LucideShieldAlert,
    LucideCircleCheck,
    LucideAlertCircle,
    LucideClock,
    LucideTruck,
    LucideCreditCard,
    LucideRotateCcw,
    LucideUser,
    LucideMapPin,
  ],
  template: `
    @if (isLoading()) {
      <div class="flex min-h-[50vh] items-center justify-center">
        <div class="flex flex-col items-center gap-2 text-xs text-slate-500">
          <div class="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800"></div>
          <span>Retrieving order #{{ orderNumber() }}...</span>
        </div>
      </div>
    } @else if (errorMessage() && !order()) {
      <div role="alert" class="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-800">
        <svg lucideShieldAlert class="mx-auto h-8 w-8 text-rose-600 mb-2" aria-hidden="true"></svg>
        <h1 class="font-bold text-sm">Failed to load order</h1>
        <p class="mt-1">{{ errorMessage() }}</p>
        <a
          routerLink="/orders"
          class="mt-4 inline-flex items-center gap-1 font-semibold text-slate-900 underline"
        >
          <svg lucideArrowLeft class="h-3 w-3" aria-hidden="true"></svg>
          <span>Back to Orders Queue</span>
        </a>
      </div>
    } @else if (order()) {
      <div class="space-y-6">
        <div>
          <a
            routerLink="/orders"
            class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2"
          >
            <svg lucideArrowLeft class="h-3 w-3" aria-hidden="true"></svg>
            <span>Back to Orders Queue</span>
          </a>

          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div class="flex flex-wrap items-center gap-3">
                <h1 class="text-2xl font-bold font-mono tracking-tight text-slate-900">
                  {{ resolvedOrderNumber() }}
                </h1>
                <span class="rounded-md bg-slate-900 px-2.5 py-0.5 text-xs font-bold text-white uppercase">
                  {{ currentStatus() }}
                </span>
                <span
                  [class]="
                    'rounded-md px-2 py-0.5 text-xs font-bold ' +
                    (paymentStatus() === 'PAID'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800')
                  "
                >
                  PAYMENT: {{ paymentStatus() }}
                </span>
              </div>
              <p class="mt-1 text-xs text-slate-500">Placed on {{ formattedCreatedAt() }}</p>
            </div>
          </div>
        </div>

        @if (successMessage(); as ok) {
          <div class="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
            <svg lucideCircleCheck class="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true"></svg>
            <span>{{ ok }}</span>
          </div>
        }

        @if (errorMessage(); as err) {
          <div role="alert" class="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <svg lucideAlertCircle class="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true"></svg>
            <span>{{ err }}</span>
          </div>
        }

        <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 class="text-xs font-bold uppercase tracking-wider text-slate-400">
                Fulfillment Stage Progression
              </h2>
              <p class="text-xs text-slate-600 mt-0.5">
                Advance the workflow step for this order.
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              @if (currentStatus() === 'PENDING') {
                <button
                  type="button"
                  (click)="handleStatusTransition('CONFIRMED')"
                  [disabled]="isUpdating()"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition cursor-pointer disabled:opacity-50"
                >
                  <svg lucideCircleCheck class="h-3.5 w-3.5" aria-hidden="true"></svg>
                  <span>Confirm Order</span>
                </button>
              }

              @if (currentStatus() === 'PENDING' || currentStatus() === 'CONFIRMED') {
                <button
                  type="button"
                  (click)="handleStatusTransition('PROCESSING')"
                  [disabled]="isUpdating()"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-700 transition cursor-pointer disabled:opacity-50"
                >
                  <svg lucideClock class="h-3.5 w-3.5" aria-hidden="true"></svg>
                  <span>Send to Warehouse Packing</span>
                </button>
              }

              @if (currentStatus() === 'CONFIRMED' || currentStatus() === 'PROCESSING') {
                <button
                  type="button"
                  (click)="handleStatusTransition('SHIPPED')"
                  [disabled]="isUpdating()"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer disabled:opacity-50"
                >
                  <svg lucideTruck class="h-3.5 w-3.5" aria-hidden="true"></svg>
                  <span>Dispatch / Hand to Courier</span>
                </button>
              }

              @if (currentStatus() === 'SHIPPED') {
                <button
                  type="button"
                  (click)="handleStatusTransition('DELIVERED')"
                  [disabled]="isUpdating()"
                  class="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                >
                  <svg lucideCircleCheck class="h-3.5 w-3.5" aria-hidden="true"></svg>
                  <span>Mark Delivered to Customer</span>
                </button>
              }

              @if (paymentStatus() !== 'PAID') {
                <button
                  type="button"
                  (click)="handlePaymentStatusUpdate('PAID')"
                  [disabled]="isUpdating()"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition cursor-pointer disabled:opacity-50"
                >
                  <svg lucideCreditCard class="h-3.5 w-3.5" aria-hidden="true"></svg>
                  <span>Mark Payment Paid</span>
                </button>
              }

              @if (currentStatus() !== 'CANCELLED' && currentStatus() !== 'DELIVERED') {
                <button
                  type="button"
                  (click)="handleStatusTransition('CANCELLED')"
                  [disabled]="isUpdating()"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-50"
                >
                  <svg lucideRotateCcw class="h-3.5 w-3.5" aria-hidden="true"></svg>
                  <span>Cancel Order</span>
                </button>
              }
            </div>
          </div>

          <div class="mt-3 border-t border-slate-100 pt-3">
            <label for="order-audit-note" class="visually-hidden">Audit note</label>
            <input
              id="order-audit-note"
              name="statusNote"
              type="text"
              placeholder="Audit note for this status change (e.g. Courier tracking assigned, inspected in packing)..."
              [(ngModel)]="statusNote"
              class="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:bg-white focus:outline-hidden"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div class="space-y-6 lg:col-span-2">
            <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
              <div class="border-b border-slate-200 px-6 py-4">
                <h2 id="order-items-heading" class="text-sm font-bold text-slate-900">
                  Order Items
                </h2>
              </div>

              <div
                tabindex="0"
                role="region"
                aria-labelledby="order-items-heading"
                class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
              >
                <table class="w-full text-left text-xs">
                  <caption class="visually-hidden">Line items for order {{ resolvedOrderNumber() }}</caption>
                  <thead class="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th scope="col" class="px-6 py-3">Product Item</th>
                      <th scope="col" class="px-4 py-3">SKU</th>
                      <th scope="col" class="px-4 py-3">Variant</th>
                      <th scope="col" class="px-4 py-3 text-right">Price</th>
                      <th scope="col" class="px-4 py-3 text-center">Qty</th>
                      <th scope="col" class="px-6 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    @for (item of itemsList(); track $index) {
                      @let unit = Number(item['unit_price'] ?? item['unitPrice'] ?? 0);
                      @let qty = Number(item['quantity'] ?? 1);
                      @let total = Number(item['line_total'] ?? item['lineTotal'] ?? unit * qty);
                      <tr class="hover:bg-slate-50/50">
                        <td class="px-6 py-3.5 font-bold text-slate-900">
                          {{ item['product_title'] || item['productTitle'] || 'Product' }}
                        </td>
                        <td class="px-4 py-3.5 font-mono text-slate-600">
                          {{ item['sku'] || '-' }}
                        </td>
                        <td class="px-4 py-3.5 text-slate-600">
                          @if (item['size']) {
                            <span class="font-semibold">{{ item['size'] }}</span>
                          }
                          @if (item['size'] && item['color']) {
                            <span> / </span>
                          }
                          @if (item['color']) {
                            <span>{{ item['color'] }}</span>
                          }
                        </td>
                        <td class="px-4 py-3.5 text-right font-medium text-slate-800">
                          {{ unit | currency: 'USD' : 'symbol' : '1.2-2' }}
                        </td>
                        <td class="px-4 py-3.5 text-center font-semibold text-slate-900">
                          {{ qty }}
                        </td>
                        <td class="px-6 py-3.5 text-right font-bold text-slate-900">
                          {{ total | currency: 'USD' : 'symbol' : '1.2-2' }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="border-t border-slate-200 bg-slate-50/50 px-6 py-4">
                <div class="flex flex-col items-end space-y-1.5 text-xs">
                  <div class="flex w-64 justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span class="font-medium text-slate-900">
                      {{ subtotalUsd() | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </span>
                  </div>
                  <div class="flex w-64 justify-between text-slate-600">
                    <span>Shipping Fee:</span>
                    <span class="font-medium text-slate-900">
                      {{ shippingUsd() | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </span>
                  </div>
                  <div class="flex w-64 justify-between text-slate-600">
                    <span>Tax:</span>
                    <span class="font-medium text-slate-900">
                      {{ taxUsd() | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </span>
                  </div>
                  <div class="flex w-64 justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                    <span>Grand Total:</span>
                    <span>{{ grandTotalUsd() | currency: 'USD' : 'symbol' : '1.2-2' }}</span>
                  </div>
                  @if (totalKhr() > 0) {
                    <div class="flex w-64 justify-between text-[11px] text-slate-500">
                      <span>In Khmer Riel (KHR):</span>
                      <span class="font-mono">{{ totalKhr() | number }} KHR</span>
                    </div>
                  }
                </div>
              </div>
            </div>

            <div class="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 class="text-sm font-bold text-slate-900 mb-4">
                Status Change History &amp; Audit Trail
              </h2>
              @if (statusHistory().length === 0) {
                <p class="text-xs text-slate-400">No status changes recorded yet.</p>
              } @else {
                <div class="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  @for (h of statusHistory(); track $index) {
                    <div class="relative">
                      <div class="absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white bg-slate-800 shadow-xs"></div>
                      <div class="text-xs">
                        <div class="flex items-center gap-2">
                          <span class="font-bold text-slate-900">
                            {{ String(h['from_status'] || h['fromStatus'] || 'START').toUpperCase() }} →
                            {{ String(h['to_status'] || h['toStatus'] || '').toUpperCase() }}
                          </span>
                          <span class="text-[11px] text-slate-400">
                            {{ formatHistoryDate(h) }}
                          </span>
                        </div>
                        <p class="text-slate-600 mt-0.5">{{ h['notes'] || 'Status updated' }}</p>
                      </div>
                    </div>
                  }
                </div>
              }
            </div>
          </div>

          <div class="space-y-6">
            <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs text-xs">
              <div class="flex items-center gap-2 font-bold text-slate-900 mb-3 text-sm">
                <svg lucideUser class="h-4 w-4 text-slate-500" aria-hidden="true"></svg>
                <span>Customer Information</span>
              </div>
              <div class="space-y-2 text-slate-700">
                <div>
                  <span class="text-slate-400 block text-[11px]">Full Name</span>
                  <span class="font-semibold text-slate-900">
                    {{ raw()['customer_name'] || raw()['customerName'] || 'Customer' }}
                  </span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[11px]">Contact Phone</span>
                  <span class="font-mono font-medium">
                    {{ raw()['customer_phone'] || raw()['customerPhone'] || 'N/A' }}
                  </span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[11px]">Email Address</span>
                  <span class="font-medium">
                    {{ raw()['customer_email'] || raw()['customerEmail'] || 'N/A' }}
                  </span>
                </div>
              </div>
            </div>

            <div class="rounded-xl border border-slate-200 bg-white p-5 shadow-xs text-xs">
              <div class="flex items-center gap-2 font-bold text-slate-900 mb-3 text-sm">
                <svg lucideMapPin class="h-4 w-4 text-slate-500" aria-hidden="true"></svg>
                <span>Delivery Address</span>
              </div>
              <div class="space-y-2 text-slate-700">
                <div>
                  <span class="text-slate-400 block text-[11px]">Street &amp; Landmark</span>
                  <p class="font-medium text-slate-900">
                    {{ raw()['street_address'] || raw()['streetAddress'] || '-' }}
                  </p>
                  @if (raw()['landmark']) {
                    <p class="text-[11px] text-slate-500 mt-0.5">Near: {{ raw()['landmark'] }}</p>
                  }
                </div>
                <div>
                  <span class="text-slate-400 block text-[11px]">District / Sangkat</span>
                  <p class="font-medium">{{ districtLine() }}</p>
                </div>
                <div>
                  <span class="text-slate-400 block text-[11px]">City / Province</span>
                  <p class="font-semibold text-slate-900">
                    {{ raw()['city_province'] || raw()['cityProvince'] || 'Phnom Penh' }}
                  </p>
                </div>
                @if (raw()['order_notes']) {
                  <div class="border-t border-slate-100 pt-2">
                    <span class="text-slate-400 block text-[11px]">Customer Notes</span>
                    <p class="italic text-slate-600">{{ raw()['order_notes'] }}</p>
                  </div>
                }
              </div>
            </div>

            @if (shipment(); as sh) {
              <div class="rounded-xl border border-blue-200 bg-blue-50/50 p-5 shadow-xs text-xs">
                <div class="flex items-center gap-2 font-bold text-blue-900 mb-3 text-sm">
                  <svg lucideTruck class="h-4 w-4 text-blue-600" aria-hidden="true"></svg>
                  <span>Courier Dispatch Details</span>
                </div>
                <div class="space-y-2.5 text-slate-700">
                  <div>
                    <span class="text-blue-700 block text-[11px] font-semibold">Tracking Number</span>
                    <span class="font-mono font-bold text-slate-900 text-sm">
                      {{ sh['tracking_number'] || sh['trackingNumber'] }}
                    </span>
                  </div>
                  <div>
                    <span class="text-slate-500 block text-[11px]">Courier / Service</span>
                    <span class="font-medium">
                      {{ sh['courier_name'] || sh['courierName'] }}
                      ({{ sh['courier_phone'] || sh['courierPhone'] }})
                    </span>
                  </div>
                  @if (sh['driver_name']) {
                    <div>
                      <span class="text-slate-500 block text-[11px]">Assigned Driver</span>
                      <span class="font-medium">
                        {{ sh['driver_name'] }} ({{ sh['driver_phone'] || 'No phone' }})
                      </span>
                    </div>
                  }
                  <div>
                    <span class="text-slate-500 block text-[11px]">Dispatch Status</span>
                    <span class="inline-block rounded bg-blue-100 px-2 py-0.5 font-bold text-blue-800 text-[11px]">
                      {{ sh['status'] }}
                    </span>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class OrderDetailPageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AdminApiService);
  private readonly titleService = inject(Title);

  protected readonly Number = Number;
  protected readonly String = String;

  protected readonly orderNumber = signal('');
  protected readonly order = signal<AdminOrderDetail | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isUpdating = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successMessage = signal<string | null>(null);
  protected statusNote = '';

  private routeSub: Subscription;

  constructor() {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const num = params.get('orderNumber') || '';
      this.orderNumber.set(num);
      if (num) {
        this.titleService.setTitle(`Order ${num} | Clothes EC Admin`);
        void this.loadDetail(num);
      } else {
        this.isLoading.set(false);
      }
    });
  }

  private async loadDetail(num: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const data = await this.api.fetchAdminOrderDetail(num);
      this.order.set(data);
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Failed to load order details.',
      );
    } finally {
      this.isLoading.set(false);
    }
  }

  protected async handleStatusTransition(newStatus: string): Promise<void> {
    const num = this.orderNumber();
    if (!num) return;
    this.isUpdating.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const updated = await this.api.updateAdminOrderStatus(num, {
        status: newStatus,
        notes: this.statusNote.trim() || `Advanced status to ${newStatus}`,
      });
      this.order.set(updated);
      this.successMessage.set(`Order fulfillment status updated to ${newStatus}.`);
      this.statusNote = '';
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Failed to update order status.',
      );
    } finally {
      this.isUpdating.set(false);
    }
  }

  protected async handlePaymentStatusUpdate(newPaymentStatus: string): Promise<void> {
    const num = this.orderNumber();
    if (!num) return;
    this.isUpdating.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    try {
      const updated = await this.api.updateAdminOrderStatus(num, {
        payment_status: newPaymentStatus,
        notes: `Payment status marked as ${newPaymentStatus}`,
      });
      this.order.set(updated);
      this.successMessage.set(`Payment status updated to ${newPaymentStatus}.`);
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Failed to update payment status.',
      );
    } finally {
      this.isUpdating.set(false);
    }
  }

  protected raw(): Record<string, unknown> {
    return (this.order() as unknown as Record<string, unknown>) ?? {};
  }

  protected resolvedOrderNumber(): string {
    return this.order()?.orderNumber || (this.raw()['order_number'] as string) || this.orderNumber();
  }

  protected currentStatus(): string {
    return String(this.order()?.status || 'PENDING').toUpperCase();
  }

  protected paymentStatus(): string {
    return String(this.raw()['payment_status'] || this.order()?.paymentStatus || 'PENDING').toUpperCase();
  }

  protected formattedCreatedAt(): string {
    const val = (this.order()?.createdAt || this.raw()['created_at']) as string | undefined;
    return val ? new Date(val).toLocaleString() : '-';
  }

  protected itemsList(): Record<string, unknown>[] {
    return (this.raw()['items'] as Record<string, unknown>[]) || [];
  }

  protected statusHistory(): Record<string, unknown>[] {
    return (
      (this.raw()['status_history'] as Record<string, unknown>[]) ||
      (this.raw()['statusHistory'] as Record<string, unknown>[]) ||
      []
    );
  }

  protected shipment(): Record<string, unknown> | null {
    return (this.raw()['shipment'] as Record<string, unknown>) || null;
  }

  protected subtotalUsd(): number {
    return Number(this.raw()['subtotal'] ?? this.raw()['total_usd'] ?? 0);
  }

  protected shippingUsd(): number {
    return Number(this.raw()['shipping_cost'] ?? 0);
  }

  protected taxUsd(): number {
    return Number(this.raw()['tax'] ?? 0);
  }

  protected grandTotalUsd(): number {
    return Number(this.raw()['total_usd'] ?? this.order()?.total ?? 0);
  }

  protected totalKhr(): number {
    return Number(this.raw()['total_khr'] ?? 0);
  }

  protected districtLine(): string {
    const parts = [this.raw()['khan_district'], this.raw()['sangkat_commune']].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : '-';
  }

  protected formatHistoryDate(h: Record<string, unknown>): string {
    const raw = (h['created_at'] || h['createdAt']) as string | undefined;
    return raw ? new Date(raw).toLocaleString() : '-';
  }

  ngOnDestroy(): void {
    this.routeSub.unsubscribe();
  }
}
