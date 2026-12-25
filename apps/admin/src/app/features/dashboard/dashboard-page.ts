import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AdminDashboardStats,
  AdminInventoryItem,
  AdminOrderSummary,
  SalesTrajectoryPoint,
} from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  formatKhr,
  formatUsd,
  resolveStatusBadge,
} from '@ec/ui';
import {
  LucideArrowRight,
  LucideBoxes,
  LucideChevronDown,
  LucideChevronRight,
  LucideRefreshCw,
  LucideTruck,
} from '@lucide/angular';
import {
  AdminApiService,
  AdminPaymentStatsResponse,
  AnalyticsRange,
} from '../../core/services/admin-api.service';
import { RestockModalComponent } from '../inventory/restock-modal';
import { OrderDrawerComponent } from '../orders/order-drawer';
import { SalesTrajectoryChartComponent } from './sales-trajectory-chart';
import { StatCardComponent } from './stat-card';

interface CriticalStockGroup {
  key: string;
  productTitle: string;
  categoryName?: string;
  variants: AdminInventoryItem[];
  totalStock: number;
  outOfStockCount: number;
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    StatCardComponent,
    SalesTrajectoryChartComponent,
    OrderDrawerComponent,
    RestockModalComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    LucideRefreshCw,
    LucideTruck,
    LucideArrowRight,
    LucideBoxes,
    LucideChevronDown,
    LucideChevronRight,
  ],
  template: `
    <div class="w-full space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Operations Control Center
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Live order revenue, Bakong KHQR and COD settlement, fulfillment queue, and stock alerts.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <ec-button
            variant="outline"
            size="sm"
            [loading]="isRefreshing()"
            (pressed)="refreshAll()"
          >
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Refresh</span>
          </ec-button>

          <a
            routerLink="/dispatch"
            class="inline-flex h-8 items-center gap-1.5 rounded-[var(--ec-radius-sm)] bg-[var(--ec-accent-primary)] px-3 text-xs font-semibold text-[var(--ec-accent-ink)] transition hover:bg-[var(--ec-accent-hover)]"
          >
            <svg lucideTruck class="size-3.5" aria-hidden="true"></svg>
            <span>Dispatch hub</span>
          </a>
        </div>
      </div>

      @if (ordersError(); as err) {
        <ec-alert tone="danger" title="Order telemetry unavailable">
          <p>{{ err }}</p>
          <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadOrderStats()">
            Retry
          </ec-button>
        </ec-alert>
      }

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <app-stat-card
          title="Gross Settled Revenue"
          [value]="formattedRevenue()"
          [subtext]="revenueSubtext()"
          route="/reports"
          icon="currency"
          [loading]="ordersLoading()"
        />

        <app-stat-card
          title="Orders Awaiting Fulfillment"
          [value]="pendingFulfillment()"
          [subtext]="dispatchedCount() + ' shipments en route · ' + totalOrders() + ' total'"
          route="/orders"
          [queryParams]="{ status: 'PROCESSING' }"
          icon="truck"
          [badgeText]="pendingFulfillment() > 0 ? 'Action' : null"
          badgeTone="warning"
          [loading]="ordersLoading()"
        />

        <app-stat-card
          title="KHQR Settled / COD Pending"
          [value]="formattedKhqrSettled()"
          [subtext]="paymentSubtext()"
          route="/payments"
          icon="payment"
          [badgeText]="paymentError() ? 'Offline' : null"
          badgeTone="danger"
          [loading]="paymentLoading()"
        />

        <app-stat-card
          title="Low-Stock Variants"
          [value]="lowStockItems().length"
          [subtext]="lowStockSubtext()"
          route="/inventory"
          [queryParams]="{ status: 'low' }"
          icon="alert"
          [badgeText]="lowStockItems().length > 0 ? 'Restock' : 'Healthy'"
          [badgeTone]="lowStockItems().length > 0 ? 'danger' : 'success'"
          [loading]="inventoryLoading()"
        />
      </div>

      <app-sales-trajectory-chart
        [series]="trajectorySeries()"
        [range]="selectedRange()"
        [loading]="trajectoryLoading()"
        [error]="trajectoryError()"
        (rangeChange)="onRangeChange($event)"
        (retry)="loadTrajectory()"
      />

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- Actionable Fulfillment Queue (8 cols) -->
        <section
          aria-labelledby="recent-orders-heading"
          class="min-w-0 overflow-hidden rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] lg:col-span-8"
        >
          <div
            class="flex items-center justify-between border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-5 py-3.5"
          >
            <div>
              <h2
                id="recent-orders-heading"
                class="text-sm font-bold text-[var(--ec-text-primary)]"
              >
                Actionable Order Queue
              </h2>
              <p class="text-[11px] text-[var(--ec-text-secondary)]">
                Click Inspect to open the slide-over order drawer
              </p>
            </div>
            <a
              routerLink="/orders"
              class="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ec-accent-primary)] hover:underline"
            >
              <span>All orders</span>
              <svg lucideArrowRight class="size-3.5" aria-hidden="true"></svg>
            </a>
          </div>

          @if (ordersLoading()) {
            <div class="space-y-3 p-5" aria-busy="true">
              <ec-skeleton variant="text" width="100%" height="2.25rem" />
              <ec-skeleton variant="text" width="100%" height="2.25rem" />
              <ec-skeleton variant="text" width="100%" height="2.25rem" />
            </div>
          } @else if (ordersError()) {
            <div class="p-5">
              <ec-alert tone="danger" title="Could not load recent orders">
                <p>{{ ordersError() }}</p>
                <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadOrderStats()">
                  Retry
                </ec-button>
              </ec-alert>
            </div>
          } @else if (recentOrders().length === 0) {
            <div class="p-6">
              <ec-empty-state
                title="No orders placed yet"
                description="Customer orders will appear here as soon as storefront checkouts are completed."
              />
            </div>
          } @else {
            <div
              tabindex="0"
              role="region"
              aria-labelledby="recent-orders-heading"
              class="overflow-x-auto"
            >
              <table class="min-w-[640px] w-full text-left text-xs">
                <caption class="ec-sr-only">
                  Recent storefront orders awaiting fulfillment
                </caption>
                <thead
                  class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
                >
                  <tr>
                    <th scope="col" class="px-5 py-3">Order #</th>
                    <th scope="col" class="px-3 py-3">Customer</th>
                    <th scope="col" class="px-3 py-3">Date</th>
                    <th scope="col" class="px-3 py-3">Total</th>
                    <th scope="col" class="px-3 py-3">Payment</th>
                    <th scope="col" class="px-3 py-3">Status</th>
                    <th scope="col" class="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                  @for (order of recentOrders(); track getOrderNum(order)) {
                    @let orderNum = getOrderNum(order);
                    @let payBadge = statusBadge(order.paymentStatus || 'PENDING');
                    @let ordBadge = statusBadge(order.status || 'PENDING');
                    <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]">
                      <td class="ec-tabular-nums px-5 py-3 font-semibold text-[var(--ec-text-primary)]">
                        <a [routerLink]="['/orders', orderNum]" class="hover:underline">
                          {{ orderNum }}
                        </a>
                      </td>
                      <td class="px-3 py-3 font-medium text-[var(--ec-text-primary)]">
                        {{ order.customerName || 'Customer' }}
                      </td>
                      <td class="whitespace-nowrap px-3 py-3 text-[var(--ec-text-secondary)]">
                        {{ formatOrderDate(order) }}
                      </td>
                      <td class="px-3 py-3">
                        <ec-money [amountUsd]="order.totalUsd" size="sm" />
                      </td>
                      <td class="px-3 py-3">
                        <ec-badge [tone]="payBadge.tone" size="sm">{{ payBadge.label }}</ec-badge>
                      </td>
                      <td class="px-3 py-3">
                        <ec-badge [tone]="ordBadge.tone" size="sm">{{ ordBadge.label }}</ec-badge>
                      </td>
                      <td class="px-5 py-3 text-right">
                        <button
                          type="button"
                          (click)="inspectOrder(orderNum)"
                          class="text-xs font-semibold text-[var(--ec-accent-primary)] hover:underline"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <!-- Critical Low-Stock Alerts (4 cols) -->
        <section
          aria-labelledby="critical-stock-heading"
          class="flex min-w-0 flex-col justify-between overflow-hidden rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] lg:col-span-4"
        >
          <div>
            <div
              class="flex items-center justify-between border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-5 py-3.5"
            >
              <div>
                <h2
                  id="critical-stock-heading"
                  class="text-sm font-bold text-[var(--ec-text-primary)]"
                >
                  Critical Low Stock
                </h2>
                <p class="text-[11px] text-[var(--ec-text-secondary)]">
                  One-click SKU replenishment
                </p>
              </div>
              <a
                routerLink="/inventory"
                class="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ec-accent-primary)] hover:underline"
              >
                <span>Manage</span>
                <svg lucideArrowRight class="size-3" aria-hidden="true"></svg>
              </a>
            </div>

            <div class="space-y-2 p-3">
              @if (inventoryLoading()) {
                <div class="space-y-2 p-2" aria-busy="true">
                  <ec-skeleton variant="rect" width="100%" height="3.25rem" />
                  <ec-skeleton variant="rect" width="100%" height="3.25rem" />
                </div>
              } @else if (inventoryError(); as invErr) {
                <div class="p-2">
                  <ec-alert tone="danger" title="Inventory check failed">
                    <p>{{ invErr }}</p>
                    <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadInventory()">
                      Retry
                    </ec-button>
                  </ec-alert>
                </div>
              } @else if (groupedCriticalStock().length === 0) {
                <div class="p-4">
                  <ec-empty-state
                    title="Healthy stock levels"
                    description="No active variants are currently below the low-stock threshold."
                  />
                </div>
              } @else {
                @for (group of groupedCriticalStock(); track group.key) {
                  @let expanded = !!expandedProducts()[group.key];
                  <div
                    class="overflow-hidden rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)]"
                  >
                    <button
                      type="button"
                      (click)="toggleProductExpand(group.key)"
                      [attr.aria-expanded]="expanded"
                      class="flex w-full items-center justify-between gap-2 p-3 text-left transition hover:bg-[var(--ec-bg-subtle)]"
                    >
                      <div class="flex min-w-0 flex-1 items-center gap-2">
                        @if (expanded) {
                          <svg
                            lucideChevronDown
                            class="size-4 shrink-0 text-[var(--ec-text-muted)]"
                            aria-hidden="true"
                          ></svg>
                        } @else {
                          <svg
                            lucideChevronRight
                            class="size-4 shrink-0 text-[var(--ec-text-muted)]"
                            aria-hidden="true"
                          ></svg>
                        }
                        <div class="min-w-0 flex-1">
                          <p class="truncate text-xs font-semibold text-[var(--ec-text-primary)]">
                            {{ group.productTitle }}
                          </p>
                          <p class="text-[11px] text-[var(--ec-text-secondary)]">
                            {{ group.variants.length }}
                            {{ group.variants.length === 1 ? 'variant' : 'variants' }} low
                          </p>
                        </div>
                      </div>
                      <ec-badge
                        [tone]="group.totalStock === 0 ? 'danger' : 'warning'"
                        size="sm"
                      >
                        <span class="ec-tabular-nums">{{ group.totalStock }} units</span>
                      </ec-badge>
                    </button>

                    @if (expanded) {
                      <div
                        class="divide-y divide-[var(--ec-border-subtle)] border-t border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)]"
                      >
                        @for (v of group.variants; track v.id) {
                          <div class="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                            <div class="min-w-0">
                              <span
                                class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]"
                              >
                                {{ v.size || 'Std' }}
                              </span>
                              @if (v.color) {
                                <span class="ml-1.5 text-[var(--ec-text-secondary)]">
                                  {{ v.color }}
                                </span>
                              }
                              <p class="ec-tabular-nums truncate text-[10px] text-[var(--ec-text-muted)]">
                                {{ v.sku }}
                              </p>
                            </div>
                            <div class="flex shrink-0 items-center gap-2">
                              <ec-badge [tone]="v.stock === 0 ? 'danger' : 'warning'" size="sm">
                                {{ v.stock }} left
                              </ec-badge>
                              <button
                                type="button"
                                (click)="openRestockModal(v)"
                                class="rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--ec-text-primary)] transition hover:border-[var(--ec-accent-primary)] hover:text-[var(--ec-accent-primary)]"
                              >
                                Restock
                              </button>
                            </div>
                          </div>
                        }
                      </div>
                    }
                  </div>
                }
              }
            </div>
          </div>

          <div
            class="border-t border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-4 py-2.5 text-center"
          >
            <a
              routerLink="/inventory"
              class="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]"
            >
              <svg lucideBoxes class="size-3.5" aria-hidden="true"></svg>
              <span>Open full inventory matrix</span>
            </a>
          </div>
        </section>
      </div>
    </div>

    <app-order-drawer
      [orderNumber]="inspectedOrderNumber()"
      (closed)="inspectedOrderNumber.set(null)"
      (updated)="loadOrderStats()"
    />

    <app-restock-modal
      [isOpen]="restockItem() !== null"
      [item]="restockItem()"
      (closed)="restockItem.set(null)"
      (adjusted)="loadInventory()"
    />
  `,
})
export class DashboardPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);

  protected readonly stats = signal<AdminDashboardStats | null>(null);
  protected readonly paymentStats = signal<AdminPaymentStatsResponse | null>(null);
  protected readonly trajectorySeries = signal<readonly SalesTrajectoryPoint[]>([]);
  protected readonly lowStockItems = signal<AdminInventoryItem[]>([]);

  protected readonly selectedRange = signal<AnalyticsRange>('30d');
  protected readonly expandedProducts = signal<Record<string, boolean>>({});
  protected readonly inspectedOrderNumber = signal<string | null>(null);
  protected readonly restockItem = signal<AdminInventoryItem | null>(null);

  protected readonly ordersLoading = signal(true);
  protected readonly paymentLoading = signal(true);
  protected readonly trajectoryLoading = signal(true);
  protected readonly inventoryLoading = signal(true);
  protected readonly isRefreshing = signal(false);

  protected readonly ordersError = signal<string | null>(null);
  protected readonly paymentError = signal<string | null>(null);
  protected readonly trajectoryError = signal<string | null>(null);
  protected readonly inventoryError = signal<string | null>(null);

  protected readonly revenue = computed(() => this.stats()?.totalRevenue ?? 0);
  protected readonly formattedRevenue = computed(() => formatUsd(this.revenue()));
  protected readonly revenueSubtext = computed(
    () => `${formatKhr(Math.round(this.revenue() * 4100))} approx. settled`,
  );

  protected readonly totalOrders = computed(() => this.stats()?.totalOrders ?? 0);
  protected readonly pendingFulfillment = computed(
    () => this.stats()?.pendingFulfillmentCount ?? 0,
  );
  protected readonly dispatchedCount = computed(() => this.stats()?.dispatchedCount ?? 0);
  protected readonly recentOrders = computed<AdminOrderSummary[]>(
    () => this.stats()?.recentOrders ?? [],
  );

  protected readonly formattedKhqrSettled = computed(() =>
    formatUsd(this.paymentStats()?.totalSettledKhqrUsd ?? 0),
  );
  protected readonly paymentSubtext = computed(() => {
    if (this.paymentError()) return 'Payment service unreachable';
    const p = this.paymentStats();
    if (!p) return 'Awaiting payment telemetry';
    return `COD pending: ${formatUsd(p.pendingCodUsd)} (${p.pendingCodCount})`;
  });

  protected readonly lowStockSubtext = computed(() => {
    if (this.inventoryError()) return 'Inventory service unreachable';
    const oos = this.lowStockItems().filter((i) => i.stock === 0).length;
    return oos > 0 ? `${oos} out of stock right now` : 'Variants at or below threshold';
  });

  protected readonly groupedCriticalStock = computed<CriticalStockGroup[]>(() => {
    const map = new Map<string, CriticalStockGroup>();
    for (const item of this.lowStockItems()) {
      const title = item.productTitle || 'Product';
      const key = String(item.productId || title);
      const existing = map.get(key);
      if (existing) {
        existing.variants.push(item);
        existing.totalStock += item.stock;
        if (item.stock === 0) existing.outOfStockCount += 1;
      } else {
        map.set(key, {
          key,
          productTitle: title,
          categoryName: item.categoryName,
          variants: [item],
          totalStock: item.stock,
          outOfStockCount: item.stock === 0 ? 1 : 0,
        });
      }
    }
    return Array.from(map.values());
  });

  ngOnInit(): void {
    void this.refreshAll(false);
  }

  protected async refreshAll(showRefreshSpinner = true): Promise<void> {
    if (showRefreshSpinner) {
      this.isRefreshing.set(true);
    }
    await Promise.all([
      this.loadOrderStats(),
      this.loadPaymentStats(),
      this.loadTrajectory(),
      this.loadInventory(),
    ]);
    this.isRefreshing.set(false);
  }

  protected async loadOrderStats(): Promise<void> {
    this.ordersLoading.set(true);
    this.ordersError.set(null);
    try {
      this.stats.set(await this.api.fetchAdminDashboardStats());
    } catch (err) {
      this.ordersError.set(
        err instanceof Error ? err.message : 'Failed to load order statistics.',
      );
    } finally {
      this.ordersLoading.set(false);
    }
  }

  protected async loadPaymentStats(): Promise<void> {
    this.paymentLoading.set(true);
    this.paymentError.set(null);
    try {
      this.paymentStats.set(await this.api.fetchAdminPaymentStats());
    } catch (err) {
      this.paymentError.set(
        err instanceof Error ? err.message : 'Failed to load payment statistics.',
      );
    } finally {
      this.paymentLoading.set(false);
    }
  }

  protected async loadTrajectory(): Promise<void> {
    this.trajectoryLoading.set(true);
    this.trajectoryError.set(null);
    try {
      const res = await this.api.fetchSalesTrajectory(this.selectedRange());
      this.trajectorySeries.set(res.series);
    } catch (err) {
      this.trajectoryError.set(
        err instanceof Error ? err.message : 'Failed to load revenue trajectory.',
      );
    } finally {
      this.trajectoryLoading.set(false);
    }
  }

  protected async loadInventory(): Promise<void> {
    this.inventoryLoading.set(true);
    this.inventoryError.set(null);
    try {
      const res = await this.api.fetchInventory({ status: 'low', lowStock: true, limit: 20 });
      this.lowStockItems.set(res.results || []);
    } catch (err) {
      this.inventoryError.set(
        err instanceof Error ? err.message : 'Failed to load low-stock inventory.',
      );
    } finally {
      this.inventoryLoading.set(false);
    }
  }

  protected onRangeChange(next: AnalyticsRange): void {
    if (this.selectedRange() === next) return;
    this.selectedRange.set(next);
    void this.loadTrajectory();
  }

  protected toggleProductExpand(key: string): void {
    this.expandedProducts.update((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  protected inspectOrder(orderNumber: string): void {
    this.inspectedOrderNumber.set(orderNumber);
  }

  protected openRestockModal(item: AdminInventoryItem): void {
    this.restockItem.set(item);
  }

  protected getOrderNum(order: AdminOrderSummary): string {
    return order.orderNumber || order.id;
  }

  protected formatOrderDate(order: AdminOrderSummary): string {
    return order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '-';
  }

  protected statusBadge(status: string) {
    return resolveStatusBadge(status);
  }
}
