import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminDashboardStats, AdminInventoryItem, AdminOrderSummary } from '@ec/types';
import {
  LucideAlertTriangle,
  LucideArrowRight,
  LucideBoxes,
  LucideChevronDown,
  LucideChevronRight,
  LucideCircleCheck,
  LucideClock,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideTruck,
} from '@lucide/angular';
import { AdminApiService } from '../../core/services/admin-api.service';
import { ProductThumbnailComponent } from '../../shared/components/product-thumbnail/product-thumbnail';
import { SalesTrajectoryChartComponent } from './sales-trajectory-chart';
import { StatCardComponent } from './stat-card';

interface CriticalStockGroup {
  key: string;
  productTitle: string;
  categoryName?: string;
  thumbnail?: string;
  variants: AdminInventoryItem[];
  totalStock: number;
  outOfStockCount: number;
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    StatCardComponent,
    SalesTrajectoryChartComponent,
    ProductThumbnailComponent,
    LucideRefreshCw,
    LucideTruck,
    LucideAlertTriangle,
    LucideArrowRight,
    LucideBoxes,
    LucideChevronDown,
    LucideChevronRight,
    LucideCircleCheck,
    LucideClock,
    LucideRotateCcw,
  ],
  template: `
    <div class="space-y-8 w-full pb-10">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">
            Operations Control Center
          </h1>
          <p class="mt-1 text-xs text-neutral-500">
            Real-time revenue telemetry, fulfillment queue, and inventory stock monitoring.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="loadDashboardData(true)"
            [disabled]="isRefreshing()"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-white hover:bg-neutral-50 border border-neutral-200 rounded-xl shadow-xs cursor-pointer transition-colors disabled:opacity-50"
            title="Refresh Dashboard Metrics"
          >
            <svg
              lucideRefreshCw
              [class]="'w-3.5 h-3.5 text-neutral-500 ' + (isRefreshing() ? 'animate-spin text-neutral-900' : '')"
              aria-hidden="true"
            ></svg>
            <span>Refresh</span>
          </button>

          <a
            routerLink="/dispatch"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#944434] hover:bg-[#7E3729] rounded-xl shadow-xs transition-colors"
          >
            <svg lucideTruck class="w-3.5 h-3.5" aria-hidden="true"></svg>
            <span>Dispatch Hub</span>
          </a>
        </div>
      </div>

      @if (errorMessage(); as err) {
        <div role="alert" class="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-xs text-rose-800 shadow-xs">
          <div class="flex items-center gap-2 font-bold">
            <svg lucideAlertTriangle class="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true"></svg>
            <span>Telemetry Fetch Warning</span>
          </div>
          <p class="mt-1 text-rose-700">{{ err }}</p>
        </div>
      }

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <app-stat-card
          title="Total Sales (MTD)"
          [value]="formattedRevenue()"
          [trendPercent]="5.8"
          trendLabel="vs last month"
          subtext="Target reached: 92.4% of goal"
          icon="currency"
          [loading]="isLoading()"
        />

        <app-stat-card
          title="Total Orders Placed"
          [value]="totalOrders()"
          [subtext]="'En route dispatched: ' + dispatchedCount()"
          icon="orders"
          [loading]="isLoading()"
        />

        <app-stat-card
          title="Pending Fulfillment"
          [value]="pendingFulfillment()"
          [trendPercent]="pendingFulfillment() > 10 ? -pendingFulfillment() : null"
          trendLabel="Needs Packing"
          subtext="Confirmed orders ready to ship"
          icon="truck"
          [loading]="isLoading()"
        />

        <app-stat-card
          title="Low Stock Alerts"
          [value]="lowStockItems().length"
          [trendPercent]="lowStockItems().length > 0 ? lowStockItems().length : null"
          trendLabel="Action Req."
          subtext="Variants with ≤ 10 units"
          icon="alert"
          [loading]="isLoading()"
        />
      </div>

      <app-sales-trajectory-chart />

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div class="rounded-2xl border border-neutral-200/80 bg-white shadow-xs lg:col-span-2 min-w-0 overflow-hidden">
          <div class="flex items-center justify-between border-b border-neutral-200/70 px-6 py-4 bg-neutral-50/40">
            <div>
              <h2 id="recent-orders-heading" class="text-sm font-bold text-neutral-900">
                Recent Customer Orders
              </h2>
              <p class="text-[11px] text-neutral-500">Live checkout telemetry from storefront</p>
            </div>
            <a
              routerLink="/orders"
              class="inline-flex items-center gap-1 text-xs font-semibold text-[#944434] hover:text-[#7E3729] transition"
            >
              <span>View All Orders</span>
              <svg lucideArrowRight class="h-3.5 w-3.5" aria-hidden="true"></svg>
            </a>
          </div>

          <div
            tabindex="0"
            role="region"
            aria-labelledby="recent-orders-heading"
            class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
          >
            <table class="w-full text-left text-xs min-w-[640px]">
              <caption class="visually-hidden">Recent storefront customer orders</caption>
              <thead class="border-b border-neutral-200/70 bg-neutral-50 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                <tr>
                  <th scope="col" class="px-6 py-3.5">Order #</th>
                  <th scope="col" class="px-4 py-3.5">Customer</th>
                  <th scope="col" class="px-4 py-3.5">Date</th>
                  <th scope="col" class="px-4 py-3.5">Items</th>
                  <th scope="col" class="px-4 py-3.5">Amount</th>
                  <th scope="col" class="px-4 py-3.5">Payment</th>
                  <th scope="col" class="px-4 py-3.5">Status</th>
                  <th scope="col" class="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-neutral-100">
                @if (isLoading()) {
                  <tr>
                    <td colspan="8" class="px-6 py-12 text-center text-neutral-400">
                      <div class="flex items-center justify-center gap-2">
                        <div class="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-800"></div>
                        <span>Loading orders queue...</span>
                      </div>
                    </td>
                  </tr>
                } @else if (recentOrders().length === 0) {
                  <tr>
                    <td colspan="8" class="px-6 py-10 text-center text-neutral-400">
                      No customer orders placed yet.
                    </td>
                  </tr>
                } @else {
                  @for (order of recentOrders(); track getOrderNum(order)) {
                    @let orderNum = getOrderNum(order);
                    <tr class="hover:bg-neutral-50/70 transition-colors">
                      <td class="px-6 py-3.5 font-bold font-mono text-neutral-900">
                        <a [routerLink]="['/orders', orderNum]" class="hover:underline">
                          {{ orderNum }}
                        </a>
                      </td>
                      <td class="px-4 py-3.5 text-neutral-700 font-medium">
                        {{ order.customer_name || order.customerName || 'Customer' }}
                      </td>
                      <td class="px-4 py-3.5 text-neutral-500 whitespace-nowrap">
                        {{ formatOrderDate(order) }}
                      </td>
                      <td class="px-4 py-3.5 text-neutral-600 font-mono">
                        {{ order.items_count || order.itemsCount || 1 }}
                      </td>
                      <td class="px-4 py-3.5 font-semibold text-neutral-900 font-mono tabular-nums">
                        {{ getOrderTotal(order) | currency: 'USD' : 'symbol' : '1.2-2' }}
                      </td>
                      <td class="px-4 py-3.5">
                        @let pay = (order.payment_status || order.paymentStatus || 'PENDING').toUpperCase();
                        <span
                          [class]="
                            'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ring-1 ' +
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
                        @let st = (order.status || 'PENDING').toUpperCase();
                        <span
                          [class]="
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ' +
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
                        <a
                          [routerLink]="['/orders', orderNum]"
                          class="font-semibold text-[#944434] hover:text-[#7E3729] underline text-xs"
                        >
                          Inspect
                        </a>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="rounded-2xl border border-neutral-200/80 bg-white shadow-xs min-w-0 overflow-hidden flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between border-b border-neutral-200/70 px-6 py-4 bg-neutral-50/40">
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="text-sm font-bold text-neutral-900">Critical Stock</h2>
                  @if (groupedCriticalStock().length > 0) {
                    <span class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      {{ groupedCriticalStock().length }}
                      {{ groupedCriticalStock().length === 1 ? 'Product' : 'Products' }}
                    </span>
                  }
                </div>
                <p class="text-[11px] text-neutral-500">Variants nearing replenishment</p>
              </div>

              <div class="flex items-center gap-2.5">
                @if (groupedCriticalStock().length > 0) {
                  <button
                    type="button"
                    (click)="toggleAllExpanded()"
                    class="text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                  >
                    {{ areAllExpanded() ? 'Collapse All' : 'Expand All' }}
                  </button>
                }
                <a
                  routerLink="/inventory"
                  class="text-xs font-semibold text-[#944434] hover:text-[#7E3729] flex items-center gap-1"
                >
                  <span>Manage</span>
                  <svg lucideArrowRight class="h-3 w-3" aria-hidden="true"></svg>
                </a>
              </div>
            </div>

            <div class="p-3 space-y-2">
              @if (isLoading()) {
                <div class="py-12 text-center text-xs text-neutral-400">
                  Checking inventory levels...
                </div>
              } @else if (groupedCriticalStock().length === 0) {
                <div class="py-12 text-center">
                  <svg lucideBoxes class="mx-auto h-8 w-8 text-emerald-500 mb-2" aria-hidden="true"></svg>
                  <p class="text-xs font-semibold text-neutral-700">Healthy Stock Levels</p>
                  <p class="text-[11px] text-neutral-400 mt-1">
                    No items currently below threshold.
                  </p>
                </div>
              } @else {
                @for (group of groupedCriticalStock(); track group.key) {
                  @let expanded = !!expandedProducts()[group.key];
                  <div class="overflow-hidden rounded-xl border border-neutral-200/80 bg-white transition-all hover:border-neutral-300">
                    <button
                      type="button"
                      (click)="toggleProductExpand(group.key)"
                      [attr.aria-expanded]="expanded"
                      class="w-full text-left p-3 flex items-center justify-between gap-3 hover:bg-neutral-50/80 transition-colors cursor-pointer select-none"
                    >
                      <div class="flex items-center gap-2.5 min-w-0 flex-1">
                        <div class="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600">
                          @if (expanded) {
                            <svg lucideChevronDown class="h-3.5 w-3.5" aria-hidden="true"></svg>
                          } @else {
                            <svg lucideChevronRight class="h-3.5 w-3.5" aria-hidden="true"></svg>
                          }
                        </div>

                        @if (group.thumbnail) {
                          <app-product-thumbnail
                            [src]="group.thumbnail"
                            [alt]="group.productTitle"
                            className="h-7 w-7 rounded-md object-cover bg-neutral-100 border border-neutral-200 shrink-0"
                            fallbackClassName="hidden"
                          />
                        }

                        <div class="min-w-0 flex-1">
                          <div class="flex items-center gap-1.5 flex-wrap">
                            <p class="truncate text-xs font-bold text-neutral-900">
                              {{ group.productTitle }}
                            </p>
                            @if (group.outOfStockCount > 0) {
                              <span class="shrink-0 rounded bg-rose-50 px-1.5 py-0.5 text-[9px] font-bold text-rose-700 ring-1 ring-rose-600/20">
                                {{ group.outOfStockCount }} OOS
                              </span>
                            }
                          </div>
                          <div class="mt-0.5 flex items-center gap-2 text-[10px] text-neutral-500">
                            <span class="font-medium text-neutral-600">
                              {{ group.variants.length }}
                              {{ group.variants.length === 1 ? 'variant' : 'variants' }} low
                            </span>
                            @if (group.categoryName) {
                              <span>• {{ group.categoryName }}</span>
                            }
                          </div>
                        </div>
                      </div>

                      <span
                        [class]="
                          'shrink-0 inline-block rounded-md px-2 py-0.5 text-xs font-bold font-mono ' +
                          (group.totalStock === 0
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800')
                        "
                      >
                        {{ group.totalStock }} units
                      </span>
                    </button>

                    @if (expanded) {
                      <div class="border-t border-neutral-100 bg-neutral-50/60 p-2.5 space-y-1.5">
                        <div class="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 px-1">
                          Low Stock Sizes &amp; Variants
                        </div>
                        <div class="divide-y divide-neutral-200/60 rounded-lg border border-neutral-200/70 bg-white overflow-hidden">
                          @for (v of group.variants; track v.id) {
                            @let colorHex = v.color_hex || v.colorHex;
                            <div class="flex items-center justify-between px-3 py-2 text-xs">
                              <div class="flex items-center gap-2 min-w-0 pr-2">
                                <span class="inline-flex items-center rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-neutral-800 border border-neutral-200">
                                  {{ v.size || 'Std' }}
                                </span>
                                @if (v.color) {
                                  <span class="flex items-center gap-1 text-[11px] text-neutral-600 truncate">
                                    @if (colorHex) {
                                      <span
                                        class="inline-block h-2.5 w-2.5 rounded-full border border-black/10 shrink-0"
                                        [style.backgroundColor]="colorHex"
                                      ></span>
                                    }
                                    <span class="truncate">{{ v.color }}</span>
                                  </span>
                                }
                                <span class="font-mono text-[10px] text-neutral-400 truncate">
                                  {{ v.sku }}
                                </span>
                              </div>

                              <div class="flex items-center gap-2 shrink-0">
                                <span
                                  [class]="
                                    'font-mono text-[11px] font-bold px-2 py-0.5 rounded ' +
                                    (v.stock === 0 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800')
                                  "
                                >
                                  {{ v.stock }} left
                                </span>
                                <a
                                  routerLink="/inventory"
                                  [queryParams]="{ search: v.sku }"
                                  class="text-[10px] font-semibold text-[#944434] hover:underline"
                                >
                                  Restock
                                </a>
                              </div>
                            </div>
                          }
                        </div>
                      </div>
                    }
                  </div>
                }
              }
            </div>
          </div>

          <div class="border-t border-neutral-100 bg-neutral-50/60 p-3 text-center">
            <a
              routerLink="/inventory"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-900"
            >
              <svg lucideBoxes class="h-3.5 w-3.5 text-neutral-500" aria-hidden="true"></svg>
              <span>Full Stock Inventory Table</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DashboardPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);

  protected readonly stats = signal<AdminDashboardStats | null>(null);
  protected readonly lowStockItems = signal<AdminInventoryItem[]>([]);
  protected readonly expandedProducts = signal<Record<string, boolean>>({});
  protected readonly isLoading = signal(true);
  protected readonly isRefreshing = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly revenue = computed(
    () => this.stats()?.total_revenue ?? this.stats()?.totalRevenue ?? 0,
  );
  protected readonly formattedRevenue = computed(() =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(this.revenue()),
  );
  protected readonly totalOrders = computed(
    () => this.stats()?.total_orders ?? this.stats()?.totalOrders ?? 0,
  );
  protected readonly pendingFulfillment = computed(
    () =>
      this.stats()?.pending_fulfillment_count ?? this.stats()?.pendingFulfillmentCount ?? 0,
  );
  protected readonly dispatchedCount = computed(
    () => this.stats()?.dispatched_count ?? this.stats()?.dispatchedCount ?? 0,
  );
  protected readonly recentOrders = computed<AdminOrderSummary[]>(
    () => this.stats()?.recent_orders || this.stats()?.recentOrders || [],
  );

  protected readonly groupedCriticalStock = computed<CriticalStockGroup[]>(() => {
    const map = new Map<string, CriticalStockGroup>();
    for (const item of this.lowStockItems()) {
      const title = item.product_title || item.productTitle || 'Product';
      const key = String(item.product_id || title);
      const existing = map.get(key);
      if (existing) {
        existing.variants.push(item);
        existing.totalStock += item.stock;
        if (item.stock === 0) existing.outOfStockCount += 1;
      } else {
        map.set(key, {
          key,
          productTitle: title,
          categoryName: item.category_name || item.categoryName,
          thumbnail: undefined,
          variants: [item],
          totalStock: item.stock,
          outOfStockCount: item.stock === 0 ? 1 : 0,
        });
      }
    }
    return Array.from(map.values());
  });

  protected readonly areAllExpanded = computed(() => {
    const groups = this.groupedCriticalStock();
    return groups.length > 0 && groups.every((g) => this.expandedProducts()[g.key]);
  });

  ngOnInit(): void {
    void this.loadDashboardData();
  }

  protected async loadDashboardData(refresh = false): Promise<void> {
    if (refresh) {
      this.isRefreshing.set(true);
    } else {
      this.isLoading.set(true);
    }
    this.errorMessage.set(null);

    try {
      const [statsData, inventoryData] = await Promise.all([
        this.api.fetchAdminDashboardStats(),
        this.api.fetchInventory({ status: 'low', limit: 20 }),
      ]);
      this.stats.set(statsData);
      this.lowStockItems.set(inventoryData.results || []);
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Failed to load dashboard metrics.',
      );
    } finally {
      this.isLoading.set(false);
      this.isRefreshing.set(false);
    }
  }

  protected toggleProductExpand(key: string): void {
    this.expandedProducts.update((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  protected toggleAllExpanded(): void {
    const expandNext = !this.areAllExpanded();
    const nextState: Record<string, boolean> = {};
    for (const g of this.groupedCriticalStock()) {
      nextState[g.key] = expandNext;
    }
    this.expandedProducts.set(nextState);
  }

  protected getOrderNum(order: AdminOrderSummary): string {
    return order.order_number || order.orderNumber || order.id;
  }

  protected formatOrderDate(order: AdminOrderSummary): string {
    const val = order.created_at || order.createdAt;
    return val ? new Date(val).toLocaleDateString() : '-';
  }

  protected getOrderTotal(order: AdminOrderSummary): number {
    return order.total_usd ?? order.totalUsd ?? 0;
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
}
