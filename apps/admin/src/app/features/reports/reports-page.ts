import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  ToastService,
  formatKhr,
  formatUsd,
} from '@ec/ui';
import { LucideBarChart3, LucideDownload, LucideRefreshCw } from '@lucide/angular';
import {
  AdminApiService,
  AdminInventoryValuationResponse,
  AdminSalesBreakdownResponse,
  AnalyticsRange,
} from '../../core/services/admin-api.service';
import { buildAnalyticsCsv, downloadUtf8Csv } from './reports-csv.util';

type ReportRange = AnalyticsRange | 'all';

function extractError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
      if (typeof rec['error'] === 'string' && rec['error']) return rec['error'];
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-reports-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    LucideBarChart3,
    LucideDownload,
    LucideRefreshCw,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Reports &amp; Analytics
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Real PostgreSQL revenue breakdowns by payment method, Cambodia province demand, top
            SKUs, and live inventory valuation.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Date range"
            class="inline-flex rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-0.5"
          >
            @for (opt of rangeOptions; track opt.value) {
              <button
                type="button"
                (click)="setRange(opt.value)"
                [class]="
                  'cursor-pointer rounded-[var(--ec-radius-sm)] px-2.5 py-1 text-xs font-semibold transition ' +
                  (range() === opt.value
                    ? 'bg-[var(--ec-bg-surface)] text-[var(--ec-text-primary)] shadow-2xs'
                    : 'text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]')
                "
              >
                {{ opt.label }}
              </button>
            }
          </div>

          <ec-button variant="outline" size="sm" [loading]="loading()" (pressed)="loadAll()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Refresh</span>
          </ec-button>

          <ec-button
            variant="primary"
            size="sm"
            [disabled]="loading() || !breakdown()"
            (pressed)="exportCsv()"
          >
            <svg lucideDownload class="size-3.5" aria-hidden="true"></svg>
            <span>Export CSV</span>
          </ec-button>
        </div>
      </div>

      @if (error(); as err) {
        <ec-alert tone="danger" title="Could not load analytics report">
          <p>{{ err }}</p>
          <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadAll()">
            Retry
          </ec-button>
        </ec-alert>
      }

      <section
        aria-label="Report summary metrics"
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        @if (loading()) {
          <ec-skeleton variant="rect" width="100%" height="5.75rem" />
          <ec-skeleton variant="rect" width="100%" height="5.75rem" />
          <ec-skeleton variant="rect" width="100%" height="5.75rem" />
          <ec-skeleton variant="rect" width="100%" height="5.75rem" />
        } @else {
          <article
            class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
          >
            <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
              Settled Revenue
            </p>
            <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
              {{ formatUsd(breakdown()?.summary?.totalRevenueUsd ?? 0) }}
            </p>
            <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
              {{ formatKhr((breakdown()?.summary?.totalRevenueUsd ?? 0) * 4100) }}
            </p>
          </article>

          <article
            class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
          >
            <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
              Paid / Total Orders
            </p>
            <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
              {{ breakdown()?.summary?.paidOrders ?? 0 }} /
              {{ breakdown()?.summary?.totalOrders ?? 0 }}
            </p>
            <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
              {{ breakdown()?.summary?.cancelledOrders ?? 0 }} cancelled in range
            </p>
          </article>

          <article
            class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
          >
            <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
              Average Order Value
            </p>
            <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
              {{ formatUsd(breakdown()?.summary?.averageOrderValueUsd ?? 0) }}
            </p>
            <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
              Across settled orders
            </p>
          </article>

          <article
            class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
          >
            <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
              Inventory Valuation
            </p>
            <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
              {{ formatUsd(valuation()?.totalRetailValueUsd ?? 0) }}
            </p>
            <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
              {{ valuation()?.totalUnits ?? 0 }} units · {{ valuation()?.totalSkus ?? 0 }} active SKUs
            </p>
          </article>
        }
      </section>

      <section
        aria-label="Payment method split"
        class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 space-y-3"
      >
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">
            Revenue by Payment Method (KHQR vs COD)
          </h2>
          @if (breakdown(); as b) {
            <span class="ec-tabular-nums text-[11px] text-[var(--ec-text-muted)]">
              {{ b.startDate || 'All time' }} to {{ b.endDate }}
            </span>
          }
        </div>

        @if (loading()) {
          <ec-skeleton variant="rect" width="100%" height="4.5rem" />
        } @else if ((breakdown()?.byPaymentMethod?.length ?? 0) === 0) {
          <ec-empty-state
            title="No payment activity in range"
            description="Orders recorded within this date range will appear here."
          >
            <svg ecEmptyIcon lucideBarChart3 class="size-6" aria-hidden="true"></svg>
          </ec-empty-state>
        } @else {
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            @for (pm of breakdown()!.byPaymentMethod; track pm.paymentMethod) {
              <article
                class="flex items-center justify-between gap-4 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-4"
              >
                <div>
                  <ec-badge [tone]="pm.paymentMethod === 'KHQR' ? 'info' : 'neutral'" size="sm">
                    {{ pm.paymentMethod === 'KHQR' ? 'Bakong KHQR' : pm.paymentMethod }}
                  </ec-badge>
                  <p class="ec-tabular-nums mt-2 text-xs text-[var(--ec-text-secondary)]">
                    {{ pm.paidOrdersCount }} paid of {{ pm.ordersCount }} orders
                  </p>
                </div>
                <ec-money [amountUsd]="pm.revenueUsd" [showKhr]="true" size="md" />
              </article>
            }
          </div>
        }
      </section>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-label="Cambodia province demand"
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 space-y-3"
        >
          <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">
            Demand by Cambodia City / Province
          </h2>

          @if (loading()) {
            <ec-skeleton variant="rect" width="100%" height="10rem" />
          } @else if ((breakdown()?.byProvince?.length ?? 0) === 0) {
            <p class="py-6 text-center text-xs text-[var(--ec-text-secondary)]">
              No provincial order data for this date window.
            </p>
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead
                  class="border-b border-[var(--ec-border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
                >
                  <tr>
                    <th scope="col" class="py-2 pr-3">Province</th>
                    <th scope="col" class="px-3 py-2 text-center">Orders</th>
                    <th scope="col" class="py-2 pl-3 text-right">Settled Revenue</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                  @for (prov of breakdown()!.byProvince; track prov.cityProvince) {
                    <tr>
                      <td class="py-2.5 pr-3">
                        <div class="font-medium text-[var(--ec-text-primary)]">
                          {{ prov.cityProvince }}
                        </div>
                        <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ec-bg-subtle)]">
                          <div
                            class="h-full rounded-full bg-[var(--ec-accent-primary)]"
                            [style.width.%]="provinceShare(prov.revenueUsd)"
                          ></div>
                        </div>
                      </td>
                      <td class="ec-tabular-nums px-3 py-2.5 text-center text-[var(--ec-text-secondary)]">
                        {{ prov.ordersCount }}
                      </td>
                      <td class="ec-tabular-nums py-2.5 pl-3 text-right font-semibold text-[var(--ec-text-primary)]">
                        {{ formatUsd(prov.revenueUsd) }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>

        <section
          aria-label="Top selling SKUs"
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 space-y-3"
        >
          <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">Top Selling SKUs</h2>

          @if (loading()) {
            <ec-skeleton variant="rect" width="100%" height="10rem" />
          } @else if ((breakdown()?.topSkus?.length ?? 0) === 0) {
            <p class="py-6 text-center text-xs text-[var(--ec-text-secondary)]">
              No settled SKU sales recorded in this range.
            </p>
          } @else {
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead
                  class="border-b border-[var(--ec-border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
                >
                  <tr>
                    <th scope="col" class="py-2 pr-3">SKU &amp; Product</th>
                    <th scope="col" class="px-3 py-2 text-center">Units</th>
                    <th scope="col" class="py-2 pl-3 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                  @for (sku of breakdown()!.topSkus; track sku.sku) {
                    <tr>
                      <td class="py-2.5 pr-3">
                        <div class="font-medium text-[var(--ec-text-primary)]">
                          {{ sku.productTitle }}
                        </div>
                        <div class="ec-tabular-nums font-mono text-[11px] text-[var(--ec-text-muted)]">
                          {{ sku.sku }}
                        </div>
                      </td>
                      <td class="ec-tabular-nums px-3 py-2.5 text-center font-semibold text-[var(--ec-text-primary)]">
                        {{ sku.unitsSold }}
                      </td>
                      <td class="ec-tabular-nums py-2.5 pl-3 text-right font-semibold text-[var(--ec-text-primary)]">
                        {{ formatUsd(sku.revenueUsd) }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        </section>
      </div>

      <section
        aria-label="Inventory valuation breakdown"
        class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 space-y-3"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">
            Inventory Valuation by Department
          </h2>
          @if (valuation(); as v) {
            <div class="flex flex-wrap items-center gap-2 text-[11px]">
              <ec-badge tone="success" size="sm">{{ v.inStockSkus }} in stock</ec-badge>
              <ec-badge tone="warning" size="sm">{{ v.lowStockSkus }} low stock</ec-badge>
              <ec-badge tone="danger" size="sm">{{ v.outOfStockSkus }} out of stock</ec-badge>
            </div>
          }
        </div>

        @if (valuationError(); as vErr) {
          <ec-alert tone="warning" title="Inventory valuation unavailable">
            {{ vErr }}
          </ec-alert>
        } @else if (loading()) {
          <ec-skeleton variant="rect" width="100%" height="6rem" />
        } @else if ((valuation()?.byDepartment?.length ?? 0) === 0) {
          <p class="py-4 text-xs text-[var(--ec-text-secondary)]">
            No active catalog variants available for valuation.
          </p>
        } @else {
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead
                class="border-b border-[var(--ec-border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="py-2 pr-3">Department</th>
                  <th scope="col" class="px-3 py-2 text-center">Active SKUs</th>
                  <th scope="col" class="px-3 py-2 text-center">Total Units</th>
                  <th scope="col" class="py-2 pl-3 text-right">Retail Value (USD)</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (dept of valuation()!.byDepartment; track dept.department) {
                  <tr>
                    <td class="py-2.5 pr-3 font-medium capitalize text-[var(--ec-text-primary)]">
                      {{ dept.department }}
                    </td>
                    <td class="ec-tabular-nums px-3 py-2.5 text-center text-[var(--ec-text-secondary)]">
                      {{ dept.skuCount }}
                    </td>
                    <td class="ec-tabular-nums px-3 py-2.5 text-center text-[var(--ec-text-secondary)]">
                      {{ dept.totalUnits }}
                    </td>
                    <td class="ec-tabular-nums py-2.5 pl-3 text-right font-semibold text-[var(--ec-text-primary)]">
                      {{ formatUsd(dept.retailValueUsd) }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </div>
  `,
})
export class ReportsPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);

  protected readonly rangeOptions: ReadonlyArray<{ value: ReportRange; label: string }> = [
    { value: '7d', label: '7D' },
    { value: '30d', label: '30D' },
    { value: '90d', label: '90D' },
    { value: 'all', label: 'All' },
  ];

  protected readonly range = signal<ReportRange>('30d');
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly valuationError = signal<string | null>(null);
  protected readonly breakdown = signal<AdminSalesBreakdownResponse | null>(null);
  protected readonly valuation = signal<AdminInventoryValuationResponse | null>(null);

  protected readonly maxProvinceRevenue = computed(() => {
    const list = this.breakdown()?.byProvince ?? [];
    return list.reduce((max, item) => Math.max(max, item.revenueUsd), 0);
  });

  protected readonly formatUsd = formatUsd;
  protected readonly formatKhr = formatKhr;

  ngOnInit(): void {
    void this.loadAll();
  }

  protected setRange(next: ReportRange): void {
    if (this.range() === next) return;
    this.range.set(next);
    void this.loadAll();
  }

  protected async loadAll(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.valuationError.set(null);

    const [breakdownRes, valuationRes] = await Promise.allSettled([
      this.api.fetchSalesBreakdown(this.range()),
      this.api.fetchInventoryValuation(),
    ]);

    if (breakdownRes.status === 'fulfilled') {
      this.breakdown.set(breakdownRes.value);
    } else {
      const msg = extractError(breakdownRes.reason, 'Unable to load sales breakdown.');
      this.error.set(msg);
      this.breakdown.set(null);
    }

    if (valuationRes.status === 'fulfilled') {
      this.valuation.set(valuationRes.value);
    } else {
      this.valuationError.set(
        extractError(valuationRes.reason, 'Unable to load inventory valuation.'),
      );
      this.valuation.set(null);
    }

    this.loading.set(false);
  }

  protected provinceShare(revenueUsd: number): number {
    const max = this.maxProvinceRevenue();
    if (max <= 0) return 0;
    return Math.max(4, Math.round((revenueUsd / max) * 100));
  }

  protected exportCsv(): void {
    const current = this.breakdown();
    if (!current) return;
    const csv = buildAnalyticsCsv(current, this.valuation());
    const dateStamp = current.endDate || new Date().toISOString().slice(0, 10);
    downloadUtf8Csv(`clothes-analytics-${current.range}-${dateStamp}.csv`, csv);
    this.toast.success('CSV exported', `Downloaded analytics report for range ${current.range}.`);
  }
}
