import { CurrencyPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import {
  LucideChevronRight,
  LucideCircleCheck,
  LucideClock,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideSearch,
  LucideShoppingBag,
  LucideSlidersHorizontal,
  LucideTruck,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';
import { OrderDrawerComponent } from './order-drawer';

@Component({
  selector: 'app-orders-page',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    CurrencyPipe,
    OrderDrawerComponent,
    LucideShoppingBag,
    LucideSearch,
    LucideRefreshCw,
    LucideClock,
    LucideCircleCheck,
    LucideTruck,
    LucideRotateCcw,
    LucideSlidersHorizontal,
    LucideChevronRight,
  ],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="orders-table-heading" class="text-2xl font-bold tracking-tight text-neutral-900">
            Orders &amp; Fulfillment Queue
          </h1>
          <p class="mt-1 text-xs text-neutral-500">
            Monitor, inspect, and advance customer orders through fulfillment stages.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <a
            routerLink="/dispatch"
            class="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 transition"
          >
            <svg lucideTruck class="h-3.5 w-3.5 text-neutral-500" aria-hidden="true"></svg>
            <span>Fleet Telemetry</span>
          </a>
          <button
            type="button"
            (click)="loadOrders()"
            class="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 transition cursor-pointer"
          >
            <svg
              lucideRefreshCw
              [class]="'h-3.5 w-3.5 ' + (isLoading() ? 'animate-spin' : '')"
              aria-hidden="true"
            ></svg>
            <span>Sync Orders</span>
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative flex-1 max-w-md">
            <label for="orders-search-input" class="visually-hidden">Search orders</label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400"
              aria-hidden="true"
            ></svg>
            <input
              id="orders-search-input"
              name="ordersSearch"
              type="search"
              spellcheck="false"
              placeholder="Search by Order #, Customer, Phone, or Email..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 pl-9 pr-4 py-2 text-xs text-neutral-800 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-hidden"
            />
          </div>

          <div class="flex items-center gap-2">
            <svg lucideSlidersHorizontal class="w-3.5 h-3.5 text-neutral-400" aria-hidden="true"></svg>
            <label for="orders-payment-filter" class="text-xs font-semibold text-neutral-500">
              Payment:
            </label>
            <select
              id="orders-payment-filter"
              name="paymentFilter"
              [ngModel]="paymentFilter()"
              (ngModelChange)="onPaymentChange($event)"
              class="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-800 focus:border-neutral-900 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">All Payments</option>
              <option value="PAID">Paid Only</option>
              <option value="PENDING">Pending Payment</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        <div class="border-b border-neutral-200 -mb-1 pt-1">
          <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Order Status Tabs">
            @for (tab of tabs; track tab.id) {
              <button
                type="button"
                (click)="onStatusTab(tab.id)"
                [class]="
                  'whitespace-nowrap px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ' +
                  (statusTab() === tab.id
                    ? 'border-neutral-900 text-neutral-900'
                    : 'border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300')
                "
              >
                {{ tab.label }}
              </button>
            }
          </nav>
        </div>
      </div>

      <div class="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
        <div
          tabindex="0"
          role="region"
          aria-labelledby="orders-table-heading"
          class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
        >
          <table class="w-full text-left text-xs min-w-[760px]">
            <caption class="visually-hidden">Customer fulfillment orders table</caption>
            <thead class="border-b border-neutral-200 bg-neutral-50/80 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <tr>
                <th scope="col" class="px-6 py-3.5">Order Number</th>
                <th scope="col" class="px-4 py-3.5">Date</th>
                <th scope="col" class="px-4 py-3.5">Customer</th>
                <th scope="col" class="px-4 py-3.5">Destination</th>
                <th scope="col" class="px-4 py-3.5 text-center">Items</th>
                <th scope="col" class="px-4 py-3.5">Total Amount</th>
                <th scope="col" class="px-4 py-3.5">Payment</th>
                <th scope="col" class="px-4 py-3.5">Status</th>
                <th scope="col" class="px-6 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-100">
              @if (isLoading()) {
                <tr>
                  <td colspan="9" class="px-6 py-12 text-center text-neutral-400">
                    <div class="flex items-center justify-center gap-2">
                      <div class="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-800"></div>
                      <span>Loading orders queue...</span>
                    </div>
                  </td>
                </tr>
              } @else if (orders().length === 0) {
                <tr>
                  <td colspan="9" class="px-6 py-12 text-center text-neutral-400">
                    <svg lucideShoppingBag class="mx-auto h-8 w-8 text-neutral-300 mb-2" aria-hidden="true"></svg>
                    <p class="font-semibold text-neutral-700">No orders match filter criteria</p>
                    <p class="text-[11px] mt-0.5 text-neutral-400">
                      Try resetting search query or status tab.
                    </p>
                  </td>
                </tr>
              } @else {
                @for (o of orders(); track getOrderNum(o)) {
                  @let orderNum = getOrderNum(o);
                  @let pay = (o.payment_status || o.paymentStatus || 'PENDING').toUpperCase();
                  @let st = (o.status || 'PENDING').toUpperCase();
                  <tr
                    (click)="selectedOrderNumber.set(orderNum)"
                    class="hover:bg-neutral-50/80 transition-colors cursor-pointer group"
                  >
                    <td class="px-6 py-3.5 font-bold font-mono text-neutral-900 whitespace-nowrap">
                      <span class="group-hover:text-[#944434] transition-colors">
                        {{ orderNum }}
                      </span>
                    </td>
                    <td class="px-4 py-3.5 text-neutral-500 whitespace-nowrap">
                      {{ formatOrderDate(o) }}
                    </td>
                    <td class="px-4 py-3.5 max-w-[160px]">
                      <div class="font-semibold text-neutral-900 truncate">
                        {{ o.customer_name || o.customerName || 'Customer' }}
                      </div>
                      <div class="text-[11px] text-neutral-400 truncate">
                        {{ o.customer_phone || o.customerPhone || '-' }}
                      </div>
                    </td>
                    <td class="px-4 py-3.5 text-neutral-600 max-w-[140px] truncate">
                      {{ o.city_province || o.cityProvince || 'Phnom Penh' }}
                    </td>
                    <td class="px-4 py-3.5 text-center text-neutral-700 font-medium whitespace-nowrap">
                      <span class="inline-block px-2 py-0.5 bg-neutral-100 rounded-md font-mono text-[11px]">
                        {{ o.items_count || o.itemsCount || 1 }}
                      </span>
                    </td>
                    <td class="px-4 py-3.5 font-bold font-mono text-neutral-900 tabular-nums">
                      {{ getTotal(o) | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </td>
                    <td class="px-4 py-3.5">
                      <span
                        [class]="
                          'inline-flex items-center rounded px-2 py-0.5 text-[10px] font-bold ring-1 ' +
                          (pay === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                            : pay === 'FAILED'
                              ? 'bg-rose-50 text-rose-700 ring-rose-600/20'
                              : 'bg-amber-50 text-amber-700 ring-amber-600/20')
                        "
                      >
                        {{ pay }}
                      </span>
                    </td>
                    <td class="px-4 py-3.5">
                      <span
                        [class]="
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ' +
                          getStatusPillClass(st)
                        "
                      >
                        @switch (st) {
                          @case ('DELIVERED') {
                            <svg lucideCircleCheck class="h-3 w-3" aria-hidden="true"></svg>
                          }
                          @case ('SHIPPED') {
                            <svg lucideTruck class="h-3 w-3" aria-hidden="true"></svg>
                          }
                          @case ('CANCELLED') {
                            <svg lucideRotateCcw class="h-3 w-3" aria-hidden="true"></svg>
                          }
                          @default {
                            <svg lucideClock class="h-3 w-3" aria-hidden="true"></svg>
                          }
                        }
                        <span>{{ st }}</span>
                      </span>
                    </td>
                    <td class="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        (click)="selectedOrderNumber.set(orderNum); $event.stopPropagation()"
                        class="inline-flex items-center gap-1 text-xs font-semibold text-neutral-700 group-hover:text-[#944434] transition-colors cursor-pointer"
                      >
                        <span>Inspect</span>
                        <svg lucideChevronRight class="h-3.5 w-3.5" aria-hidden="true"></svg>
                      </button>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <div class="flex items-center justify-between border-t border-neutral-200 bg-neutral-50/50 px-6 py-3 text-xs text-neutral-500">
          <div>
            Showing <strong class="text-neutral-800">{{ orders().length }}</strong> of
            <strong class="text-neutral-800">{{ totalCount() }}</strong> orders
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="prevPage()"
              [disabled]="offset() === 0 || isLoading()"
              class="rounded-lg border border-neutral-200 bg-white px-3 py-1 font-semibold text-neutral-700 disabled:opacity-40 hover:bg-neutral-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              (click)="nextPage()"
              [disabled]="offset() + pageSize >= totalCount() || isLoading()"
              class="rounded-lg border border-neutral-200 bg-white px-3 py-1 font-semibold text-neutral-700 disabled:opacity-40 hover:bg-neutral-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <app-order-drawer
        [orderNumber]="selectedOrderNumber()"
        (closed)="selectedOrderNumber.set(null)"
        (statusChanged)="loadOrders()"
      />
    </div>
  `,
})
export class OrdersPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly orders = signal<AdminOrderSummary[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly isLoading = signal(true);
  protected readonly search = signal('');
  protected readonly statusTab = signal('ALL');
  protected readonly paymentFilter = signal('ALL');
  protected readonly offset = signal(0);
  protected readonly selectedOrderNumber = signal<string | null>(null);
  protected readonly pageSize = 25;

  protected readonly tabs = [
    { id: 'ALL', label: 'All Orders' },
    { id: 'PENDING', label: 'Pending' },
    { id: 'CONFIRMED', label: 'Confirmed' },
    { id: 'PROCESSING', label: 'Processing' },
    { id: 'SHIPPED', label: 'Shipped' },
    { id: 'DELIVERED', label: 'Delivered' },
    { id: 'CANCELLED', label: 'Cancelled' },
  ];

  private querySub?: Subscription;

  ngOnInit(): void {
    this.querySub = this.route.queryParamMap.subscribe((qp) => {
      const qSearch = qp.get('search');
      if (qSearch !== null && qSearch !== this.search()) {
        this.search.set(qSearch);
        this.offset.set(0);
      }
      void this.loadOrders();
    });
  }

  protected async loadOrders(): Promise<void> {
    this.isLoading.set(true);
    try {
      const res = await this.api.fetchAdminOrders({
        status: this.statusTab(),
        payment_status: this.paymentFilter(),
        search: this.search().trim() || undefined,
        limit: this.pageSize,
        offset: this.offset(),
      });
      this.orders.set(res.results || []);
      this.totalCount.set(res.count || 0);
    } catch (err) {
      console.error('Failed to fetch admin orders:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSearchChange(val: string): void {
    this.search.set(val);
    this.offset.set(0);
    void this.loadOrders();
  }

  protected onPaymentChange(val: string): void {
    this.paymentFilter.set(val);
    this.offset.set(0);
    void this.loadOrders();
  }

  protected onStatusTab(tabId: string): void {
    this.statusTab.set(tabId);
    this.offset.set(0);
    void this.loadOrders();
  }

  protected prevPage(): void {
    this.offset.update((o) => Math.max(0, o - this.pageSize));
    void this.loadOrders();
  }

  protected nextPage(): void {
    this.offset.update((o) => o + this.pageSize);
    void this.loadOrders();
  }

  protected getOrderNum(o: AdminOrderSummary): string {
    return o.order_number || o.orderNumber || o.id;
  }

  protected formatOrderDate(o: AdminOrderSummary): string {
    const val = o.created_at || o.createdAt;
    return val ? new Date(val).toLocaleDateString() : '-';
  }

  protected getTotal(o: AdminOrderSummary): number {
    return o.total_usd ?? o.totalUsd ?? 0;
  }

  protected getStatusPillClass(status: string): string {
    switch (status) {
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

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }
}
