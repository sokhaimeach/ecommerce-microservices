import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminOrderDetail } from '@ec/types';
import {
  LucideAlertCircle,
  LucideArrowRight,
  LucideCircleCheck,
  LucideClock,
  LucideCreditCard,
  LucideExternalLink,
  LucideLoader2,
  LucideMapPin,
  LucidePackage,
  LucidePhone,
  LucideRotateCcw,
  LucideTruck,
  LucideUser,
  LucideX,
} from '@lucide/angular';
import { AdminApiService } from '../../core/services/admin-api.service';

interface RawOrderItem {
  id?: number | string;
  productTitle?: string;
  product_title?: string;
  title?: string;
  colorName?: string;
  color_name?: string;
  colorHex?: string;
  color_hex?: string;
  size?: string;
  selectedSize?: string;
  quantity?: number;
  unitPrice?: number;
  unit_price?: number;
  price?: number;
  totalPrice?: number;
  total_price?: number;
}

@Component({
  selector: 'app-order-drawer',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    LucideX,
    LucideExternalLink,
    LucideClock,
    LucideCircleCheck,
    LucideTruck,
    LucideRotateCcw,
    LucideCreditCard,
    LucideMapPin,
    LucideUser,
    LucidePackage,
    LucideArrowRight,
    LucideLoader2,
    LucideAlertCircle,
    LucidePhone,
  ],
  template: `
    <dialog
      #dialogEl
      aria-labelledby="order-drawer-title"
      closedby="any"
      (close)="onNativeClose()"
      (pointerdown)="onPointerDown($event)"
      (pointerup)="onPointerUp($event)"
      class="inset-0 m-0 ml-auto h-[100dvh] max-h-none w-full max-w-xl border-0 border-l border-neutral-200 bg-white p-0 shadow-2xl open:flex flex-col"
    >
      <div class="flex h-full w-full flex-col bg-white">
        <div class="px-4 sm:px-6 py-4 sm:py-5 border-b border-neutral-200 flex items-center justify-between bg-neutral-50/70">
          <div>
            <div class="flex items-center gap-2.5">
              <h1 id="order-drawer-title" class="text-lg font-bold text-neutral-900 font-mono">
                {{ resolvedOrderNumber() }}
              </h1>
              <span
                [class]="
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ' +
                  statusBadgeClass()
                "
              >
                {{ statusUpper() }}
              </span>
            </div>
            <p class="text-xs text-neutral-500 mt-1 flex items-center gap-1.5">
              <svg lucideClock class="w-3 h-3 text-neutral-400" aria-hidden="true"></svg>
              <span>Placed {{ formattedDate() }}</span>
            </p>
          </div>

          <div class="flex items-center gap-2">
            @if (orderNumber()) {
              <a
                [routerLink]="['/orders', resolvedOrderNumber()]"
                (click)="close()"
                class="p-2 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                title="Open full page"
                aria-label="Open dedicated order page"
              >
                <svg lucideExternalLink class="w-4 h-4" aria-hidden="true"></svg>
              </a>
            }
            <button
              type="button"
              autofocus
              (click)="close()"
              class="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
              aria-label="Close drawer"
            >
              <svg lucideX class="w-5 h-5" aria-hidden="true"></svg>
            </button>
          </div>
        </div>

        <div class="p-4 sm:p-6 space-y-5 sm:space-y-6 flex-1 overflow-y-auto">
          @if (isLoading()) {
            <div class="flex flex-col items-center justify-center py-20 text-neutral-400 gap-3">
              <svg lucideLoader2 class="w-6 h-6 animate-spin text-neutral-800" aria-hidden="true"></svg>
              <span class="text-xs font-medium">Fetching order #{{ orderNumber() }}...</span>
            </div>
          } @else if (error(); as err) {
            <div role="alert" class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-start gap-3">
              <svg lucideAlertCircle class="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true"></svg>
              <div>
                <p class="font-semibold">Unable to display order</p>
                <p class="mt-0.5 text-rose-700">{{ err }}</p>
                @if (orderNumber(); as num) {
                  <button
                    type="button"
                    (click)="loadOrderDetail(num)"
                    class="mt-2 inline-flex items-center gap-1 font-semibold text-rose-900 underline cursor-pointer"
                  >
                    Try Again
                  </button>
                }
              </div>
            </div>
          } @else {
            @if (successNote(); as msg) {
              <div class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center justify-between">
                <div class="flex items-center gap-2">
                  <svg lucideCircleCheck class="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true"></svg>
                  <span>{{ msg }}</span>
                </div>
                <button
                  type="button"
                  (click)="successNote.set(null)"
                  class="text-emerald-700 hover:text-emerald-900 text-xs font-semibold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            }

            <div class="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold text-neutral-600 uppercase tracking-wider">
                  Fulfillment Workflow
                </span>
                @if (isUpdating()) {
                  <span class="text-[11px] text-neutral-500 flex items-center gap-1">
                    <svg lucideLoader2 class="w-3 h-3 animate-spin" aria-hidden="true"></svg>
                    <span>Updating...</span>
                  </span>
                }
              </div>

              <div class="flex flex-wrap items-center gap-2">
                @if (statusUpper() === 'PENDING') {
                  <button
                    type="button"
                    [disabled]="isUpdating()"
                    (click)="handleTransition('CONFIRMED')"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                  >
                    <svg lucideCircleCheck class="w-3.5 h-3.5 text-emerald-400" aria-hidden="true"></svg>
                    <span>Confirm Order</span>
                  </button>
                }

                @if (statusUpper() === 'CONFIRMED') {
                  <button
                    type="button"
                    [disabled]="isUpdating()"
                    (click)="handleTransition('PROCESSING')"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                  >
                    <svg lucidePackage class="w-3.5 h-3.5 text-amber-400" aria-hidden="true"></svg>
                    <span>Send to Packing</span>
                  </button>
                }

                @if (statusUpper() === 'PROCESSING') {
                  <button
                    type="button"
                    [disabled]="isUpdating()"
                    (click)="handleTransition('SHIPPED')"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-neutral-900 hover:bg-neutral-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                  >
                    <svg lucideTruck class="w-3.5 h-3.5 text-blue-400" aria-hidden="true"></svg>
                    <span>Dispatch Courier</span>
                  </button>
                  <a
                    routerLink="/dispatch"
                    [queryParams]="{ orderNumber: resolvedOrderNumber() }"
                    (click)="close()"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors"
                  >
                    Assign on Map →
                  </a>
                }

                @if (statusUpper() === 'SHIPPED') {
                  <button
                    type="button"
                    [disabled]="isUpdating()"
                    (click)="handleTransition('DELIVERED')"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 transition-colors shadow-xs cursor-pointer"
                  >
                    <svg lucideCircleCheck class="w-3.5 h-3.5" aria-hidden="true"></svg>
                    <span>Mark Delivered</span>
                  </button>
                  <a
                    routerLink="/dispatch"
                    [queryParams]="{ orderNumber: resolvedOrderNumber() }"
                    (click)="close()"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors"
                  >
                    Track Live Courier →
                  </a>
                }

                @if (statusUpper() === 'DELIVERED') {
                  <span class="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                    <svg lucideCircleCheck class="w-4 h-4 text-emerald-600" aria-hidden="true"></svg>
                    <span>Fulfillment Completed</span>
                  </span>
                }

                @if (paymentUpper() !== 'PAID') {
                  <button
                    type="button"
                    [disabled]="isUpdating()"
                    (click)="handleMarkPaid()"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <svg lucideCreditCard class="w-3.5 h-3.5 text-emerald-600" aria-hidden="true"></svg>
                    <span>Mark as Paid</span>
                  </button>
                }

                @if (statusUpper() !== 'DELIVERED' && statusUpper() !== 'CANCELLED') {
                  @if (!confirmingCancel()) {
                    <button
                      type="button"
                      [disabled]="isUpdating()"
                      (click)="confirmingCancel.set(true)"
                      class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 transition-colors cursor-pointer ml-auto"
                    >
                      <svg lucideRotateCcw class="w-3.5 h-3.5" aria-hidden="true"></svg>
                      <span>Cancel Order</span>
                    </button>
                  } @else {
                    <div class="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        (click)="confirmingCancel.set(false)"
                        class="px-2.5 py-1 text-[11px] font-semibold border border-neutral-200 bg-white rounded-md text-neutral-600 cursor-pointer"
                      >
                        Keep
                      </button>
                      <button
                        type="button"
                        [disabled]="isUpdating()"
                        (click)="handleTransition('CANCELLED')"
                        class="px-2.5 py-1 text-[11px] font-semibold bg-rose-600 text-white rounded-md hover:bg-rose-700 cursor-pointer"
                      >
                        Confirm Cancel
                      </button>
                    </div>
                  }
                }
              </div>
            </div>

            <div class="space-y-3">
              <h2 class="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Customer &amp; Delivery Details
              </h2>
              <div class="grid grid-cols-2 gap-4 text-xs bg-white p-4 rounded-xl border border-neutral-200">
                <div>
                  <span class="text-[11px] text-neutral-400 block font-medium">Customer Name</span>
                  <span class="font-semibold text-neutral-900 flex items-center gap-1.5 mt-0.5">
                    <svg lucideUser class="w-3.5 h-3.5 text-neutral-400" aria-hidden="true"></svg>
                    <span>{{ customerName() }}</span>
                  </span>
                  @if (customerEmail() !== '-') {
                    <span class="text-[11px] text-neutral-500 block mt-0.5">{{ customerEmail() }}</span>
                  }
                </div>

                <div>
                  <span class="text-[11px] text-neutral-400 block font-medium">Phone Number</span>
                  <span class="font-semibold text-neutral-900 flex items-center gap-1.5 mt-0.5">
                    <svg lucidePhone class="w-3.5 h-3.5 text-neutral-400" aria-hidden="true"></svg>
                    <span>{{ customerPhone() }}</span>
                  </span>
                </div>

                <div class="col-span-2 pt-2 border-t border-neutral-100">
                  <span class="text-[11px] text-neutral-400 block font-medium">Delivery Address</span>
                  <span class="font-medium text-neutral-800 flex items-start gap-1.5 mt-0.5">
                    <svg lucideMapPin class="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" aria-hidden="true"></svg>
                    <span>{{ deliveryAddress() }}, {{ city() }}</span>
                  </span>
                </div>
              </div>
            </div>

            <div class="space-y-3">
              <h2 class="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                Ordered Items ({{ lineItems().length }})
              </h2>

              <div class="border border-neutral-200 rounded-xl overflow-hidden bg-white divide-y divide-neutral-100">
                @if (lineItems().length === 0) {
                  <div class="p-4 text-center text-xs text-neutral-400">
                    No line items in order
                  </div>
                } @else {
                  @for (item of lineItems(); track item.id ?? $index) {
                    @let qty = item.quantity || 1;
                    @let unit = Number(item.unitPrice ?? item.unit_price ?? item.price ?? 0);
                    @let total = Number(item.totalPrice ?? item.total_price ?? unit * qty);
                    <div class="p-3.5 flex items-center justify-between text-xs">
                      <div class="flex items-center gap-3">
                        @if (item.colorHex || item.color_hex) {
                          <span
                            class="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0"
                            [style.backgroundColor]="item.colorHex || item.color_hex"
                          ></span>
                        } @else {
                          <div class="w-7 h-7 rounded-lg bg-neutral-100 border border-neutral-200 flex items-center justify-center text-neutral-500 shrink-0">
                            <svg lucidePackage class="w-3.5 h-3.5" aria-hidden="true"></svg>
                          </div>
                        }

                        <div>
                          <div class="font-semibold text-neutral-900">
                            {{ item.productTitle || item.product_title || item.title || 'Item' }}
                          </div>
                          <div class="text-[11px] text-neutral-500 flex items-center gap-2 mt-0.5">
                            <span>Size: {{ item.size || item.selectedSize || 'Std' }}</span>
                            <span>•</span>
                            <span>Color: {{ item.colorName || item.color_name || '-' }}</span>
                            <span>•</span>
                            <span>Qty: {{ qty }}</span>
                          </div>
                        </div>
                      </div>

                      <div class="text-right font-mono">
                        <div class="font-bold text-neutral-900">
                          {{ total | currency: 'USD' : 'symbol' : '1.2-2' }}
                        </div>
                        <div class="text-[10px] text-neutral-400">
                          {{ unit | currency: 'USD' : 'symbol' : '1.2-2' }} ea
                        </div>
                      </div>
                    </div>
                  }
                }
              </div>
            </div>

            <div class="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2 text-xs">
              <div class="flex items-center justify-between text-neutral-600">
                <span>Subtotal</span>
                <span class="font-mono font-semibold">
                  {{ subtotalAmount() | currency: 'USD' : 'symbol' : '1.2-2' }}
                </span>
              </div>
              <div class="flex items-center justify-between text-neutral-600">
                <span>Delivery &amp; Handling</span>
                <span class="font-mono font-semibold text-emerald-700">
                  {{ shippingCost() > 0 ? (shippingCost() | currency: 'USD' : 'symbol' : '1.2-2') : 'FREE' }}
                </span>
              </div>
              <div class="flex items-center justify-between text-neutral-600">
                <span>Payment Status</span>
                <span
                  [class]="
                    'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-bold ' +
                    (paymentUpper() === 'PAID'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800')
                  "
                >
                  {{ paymentUpper() }}
                </span>
              </div>
              <div class="pt-2 border-t border-neutral-200 flex items-center justify-between font-bold text-neutral-900 text-sm">
                <span>Total Amount (USD)</span>
                <span class="font-mono font-bold">
                  {{ totalAmount() | currency: 'USD' : 'symbol' : '1.2-2' }}
                </span>
              </div>
            </div>
          }
        </div>

        <div class="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-neutral-200 bg-neutral-50 flex items-center justify-between">
          <a
            [routerLink]="['/orders', resolvedOrderNumber()]"
            (click)="close()"
            class="inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 hover:text-neutral-700 underline"
          >
            <span>Open Dedicated Order Page</span>
            <svg lucideArrowRight class="w-3.5 h-3.5" aria-hidden="true"></svg>
          </a>
          <button
            type="button"
            (click)="close()"
            class="px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-200 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </dialog>
  `,
})
export class OrderDrawerComponent {
  private readonly api = inject(AdminApiService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');

  readonly orderNumber = input<string | null>(null);
  readonly closed = output<void>();
  readonly statusChanged = output<string>();

  protected readonly Number = Number;
  protected readonly order = signal<AdminOrderDetail | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly isUpdating = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly successNote = signal<string | null>(null);
  protected readonly confirmingCancel = signal(false);

  private pressedOutside = false;

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const num = this.orderNumber();

      if (num) {
        this.confirmingCancel.set(false);
        this.successNote.set(null);
        void this.loadOrderDetail(num);
        if (dialog && !dialog.open) {
          dialog.showModal();
        }
      } else {
        this.order.set(null);
        if (dialog && dialog.open) {
          dialog.close();
        }
      }
    });
  }

  protected async loadOrderDetail(num: string): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const data = await this.api.fetchAdminOrderDetail(num);
      this.order.set(data);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Failed to load order details.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected async handleTransition(newStatus: string): Promise<void> {
    const num = this.orderNumber();
    if (!num) return;
    this.isUpdating.set(true);
    this.error.set(null);
    this.successNote.set(null);
    this.confirmingCancel.set(false);
    try {
      const updated = await this.api.updateAdminOrderStatus(num, {
        status: newStatus,
        notes: `Advanced to ${newStatus} via Quick Drawer`,
      });
      this.order.set(updated);
      this.successNote.set(`Status transitioned to ${newStatus}`);
      this.statusChanged.emit(newStatus);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Failed to update order status.');
    } finally {
      this.isUpdating.set(false);
    }
  }

  protected async handleMarkPaid(): Promise<void> {
    const num = this.orderNumber();
    if (!num) return;
    this.isUpdating.set(true);
    this.error.set(null);
    this.successNote.set(null);
    try {
      const updated = await this.api.updateAdminOrderStatus(num, {
        payment_status: 'PAID',
        notes: 'Marked payment as PAID via Quick Drawer',
      });
      this.order.set(updated);
      this.successNote.set('Payment marked as PAID');
      this.statusChanged.emit(this.statusUpper());
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Failed to update payment status.');
    } finally {
      this.isUpdating.set(false);
    }
  }

  protected close(): void {
    this.dialogRef()?.nativeElement.close();
  }

  protected onNativeClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    this.closed.emit();
  }

  private isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
    const r = dialog.getBoundingClientRect();
    return (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    );
  }

  protected onPointerDown(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    this.pressedOutside = Boolean(dialog && this.isOutsideDialog(event, dialog));
  }

  protected onPointerUp(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog && this.pressedOutside && this.isOutsideDialog(event, dialog)) {
      this.pressedOutside = false;
      this.close();
      return;
    }
    this.pressedOutside = false;
  }

  private raw(): Record<string, unknown> {
    return (this.order() as unknown as Record<string, unknown>) ?? {};
  }

  protected resolvedOrderNumber(): string {
    const r = this.raw();
    return (
      this.order()?.orderNumber ||
      (r['order_number'] as string) ||
      (r['id'] as string) ||
      this.orderNumber() ||
      ''
    );
  }

  protected statusUpper(): string {
    return String(this.order()?.status || 'PENDING').toUpperCase();
  }

  protected paymentUpper(): string {
    const r = this.raw();
    return String(this.order()?.paymentStatus || r['payment_status'] || 'PENDING').toUpperCase();
  }

  protected statusBadgeClass(): string {
    switch (this.statusUpper()) {
      case 'DELIVERED':
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case 'SHIPPED':
        return 'bg-blue-50 text-blue-700 ring-blue-600/20';
      case 'PROCESSING':
        return 'bg-purple-50 text-purple-700 ring-purple-600/20';
      case 'CONFIRMED':
        return 'bg-indigo-50 text-indigo-700 ring-indigo-600/20';
      case 'CANCELLED':
        return 'bg-rose-50 text-rose-700 ring-rose-600/20';
      default:
        return 'bg-amber-50 text-amber-700 ring-amber-600/20';
    }
  }

  protected formattedDate(): string {
    const r = this.raw();
    const rawDate = (this.order()?.createdAt || r['created_at']) as string | undefined;
    return rawDate ? new Date(rawDate).toLocaleString() : '-';
  }

  protected customerName(): string {
    const r = this.raw();
    return (
      this.order()?.customer?.name ||
      (r['customer_name'] as string) ||
      (r['customerName'] as string) ||
      'Customer'
    );
  }

  protected customerPhone(): string {
    const r = this.raw();
    return (
      this.order()?.customer?.phone ||
      (r['customer_phone'] as string) ||
      (r['customerPhone'] as string) ||
      '-'
    );
  }

  protected customerEmail(): string {
    const r = this.raw();
    return (
      this.order()?.customer?.email ||
      (r['customer_email'] as string) ||
      (r['customerEmail'] as string) ||
      '-'
    );
  }

  protected deliveryAddress(): string {
    const r = this.raw();
    return (
      this.order()?.customer?.address ||
      this.order()?.customer?.streetAddress ||
      (r['street_address'] as string) ||
      (r['shipping_address'] as string) ||
      'Phnom Penh, Cambodia'
    );
  }

  protected city(): string {
    const r = this.raw();
    return (
      this.order()?.customer?.cityProvince ||
      (r['city_province'] as string) ||
      'Phnom Penh'
    );
  }

  protected lineItems(): RawOrderItem[] {
    return (this.order()?.items as unknown as RawOrderItem[]) || [];
  }

  protected totalAmount(): number {
    const r = this.raw();
    return Number(
      this.order()?.total ?? r['total_usd'] ?? r['totalUsd'] ?? r['totalAmount'] ?? 0,
    );
  }

  protected subtotalAmount(): number {
    const r = this.raw();
    return Number(this.order()?.subtotal ?? r['subtotal_usd'] ?? this.totalAmount());
  }

  protected shippingCost(): number {
    const r = this.raw();
    return Number(this.order()?.shippingCost ?? r['shipping_cost'] ?? r['shipping_fee_usd'] ?? 0);
  }
}
