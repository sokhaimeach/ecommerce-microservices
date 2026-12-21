import { CurrencyPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Order } from '@ec/types';
import { getOrders } from '../../core/utils/orders-storage';

@Component({
  selector: 'app-order-history-tab',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="border border-border bg-paper p-6 sm:p-8 shadow-xs space-y-6">
      <div class="border-b border-border pb-4 flex items-center justify-between">
        <div>
          <h2 class="type-display text-xl font-bold text-ink">Order History</h2>
          <p class="mt-1 text-xs text-ink-soft">
            Orders saved on this device, with receipts and available delivery links.
          </p>
        </div>
        <span class="text-xs font-semibold tabular-nums text-ink-soft">
          {{ orders().length }} {{ orders().length === 1 ? 'order' : 'orders' }}
        </span>
      </div>

      @if (orders().length === 0) {
        <div class="py-12 text-center space-y-4">
          <p class="text-sm text-ink-soft">You have not placed any orders on this device yet.</p>
          <a
            routerLink="/catalog"
            class="type-label inline-flex bg-ink px-6 py-3 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft"
          >
            Browse Catalog
          </a>
        </div>
      } @else {
        <div class="space-y-4">
          @for (order of orders(); track order.id) {
            <div class="border border-border bg-backdrop/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-bold text-sm text-ink tabular-nums">{{ order.id }}</span>
                  <span class="border border-border bg-paper px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest">
                    {{ order.status || 'confirmed' }}
                  </span>
                </div>
                <p class="text-xs text-ink-soft">
                  {{ formatDate(order.createdAt) }} · {{ order.items.length }}
                  {{ order.items.length === 1 ? 'item' : 'items' }} ·
                  <strong class="text-ink uppercase">{{ order.customer.paymentMethod }}</strong>
                </p>
                @if (order.trackingNumber) {
                  <p class="text-[11px] font-mono text-ink-soft">
                    Tracking: {{ order.trackingNumber }}
                  </p>
                }
              </div>

              <div class="flex flex-wrap items-center gap-3 sm:justify-end">
                <span class="text-sm font-bold text-ink tabular-nums">
                  {{ order.total | currency: 'USD' : 'symbol' : '1.2-2' }}
                </span>
                @if (order.trackingNumber) {
                  <a
                    [routerLink]="['/tracking', order.trackingNumber]"
                    class="type-label border border-border bg-paper px-3.5 py-2 text-[11px] uppercase tracking-wider text-ink hover:border-ink"
                  >
                    Track
                  </a>
                }
                <a
                  [routerLink]="['/invoice', order.id]"
                  class="type-label bg-ink px-4 py-2 text-[11px] uppercase tracking-wider text-paper hover:bg-ink-soft"
                >
                  View Receipt
                </a>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class OrderHistoryTabComponent {
  protected readonly orders = signal<Order[]>(getOrders());

  protected formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }
}
