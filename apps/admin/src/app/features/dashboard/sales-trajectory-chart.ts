import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { SalesTrajectoryPoint } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  formatUsd,
} from '@ec/ui';
import { LucideActivity } from '@lucide/angular';
import { AnalyticsRange } from '../../core/services/admin-api.service';

export type TrajectoryMetric = 'revenue' | 'orders';

/**
 * Computes period-over-period percentage delta by splitting the returned daily
 * time-series into two equal halves (prior half vs recent half).
 * Returns null honestly when the prior half baseline is zero or series is too short.
 */
export function computePeriodDeltaPercent(
  series: readonly SalesTrajectoryPoint[],
  metric: TrajectoryMetric,
): number | null {
  if (series.length < 2) {
    return null;
  }
  const mid = Math.floor(series.length / 2);
  const prior = series.slice(0, mid);
  const recent = series.slice(series.length - mid);

  const sumMetric = (pts: readonly SalesTrajectoryPoint[]) =>
    pts.reduce((acc, p) => acc + (metric === 'revenue' ? p.revenueUsd : p.ordersCount), 0);

  const priorSum = sumMetric(prior);
  const recentSum = sumMetric(recent);
  if (priorSum <= 0) {
    return null;
  }
  return Math.round(((recentSum - priorSum) / priorSum) * 1000) / 10;
}

export function formatDeltaLabel(delta: number | null): string {
  if (delta === null || !Number.isFinite(delta)) {
    return '--';
  }
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(1)}%`;
}

@Component({
  selector: 'app-sales-trajectory-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    LucideActivity,
  ],
  template: `
    <section
      aria-labelledby="trajectory-chart-heading"
      class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-5 sm:p-6"
    >
      <div
        class="flex flex-col gap-4 border-b border-[var(--ec-border-subtle)] pb-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <div class="flex items-center gap-2">
            <svg
              lucideActivity
              class="size-4 text-[var(--ec-accent-primary)]"
              aria-hidden="true"
            ></svg>
            <h2
              id="trajectory-chart-heading"
              class="text-sm font-bold text-[var(--ec-text-primary)]"
            >
              Revenue &amp; Order Trajectory
            </h2>
          </div>
          <p class="mt-0.5 text-xs text-[var(--ec-text-secondary)]">
            Verified daily order-service time-series across the selected window
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Chart metric"
            class="inline-flex rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-0.5 text-xs"
          >
            <button
              type="button"
              (click)="metric.set('revenue')"
              [attr.aria-pressed]="metric() === 'revenue'"
              [class]="
                'rounded px-2.5 py-1 font-semibold transition ' +
                (metric() === 'revenue'
                  ? 'bg-[var(--ec-bg-surface)] text-[var(--ec-text-primary)]'
                  : 'text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]')
              "
            >
              Revenue (USD)
            </button>
            <button
              type="button"
              (click)="metric.set('orders')"
              [attr.aria-pressed]="metric() === 'orders'"
              [class]="
                'rounded px-2.5 py-1 font-semibold transition ' +
                (metric() === 'orders'
                  ? 'bg-[var(--ec-bg-surface)] text-[var(--ec-text-primary)]'
                  : 'text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]')
              "
            >
              Orders
            </button>
          </div>

          <div
            role="group"
            aria-label="Date range"
            class="inline-flex rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-0.5 text-xs"
          >
            @for (r of ranges; track r.value) {
              <button
                type="button"
                (click)="rangeChange.emit(r.value)"
                [attr.aria-pressed]="range() === r.value"
                [class]="
                  'rounded px-2.5 py-1 font-semibold transition ' +
                  (range() === r.value
                    ? 'bg-[var(--ec-bg-surface)] text-[var(--ec-text-primary)]'
                    : 'text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]')
                "
              >
                {{ r.label }}
              </button>
            }
          </div>

          <ec-badge [tone]="deltaTone()" size="sm">
            <span class="ec-tabular-nums">Period delta: {{ deltaLabel() }}</span>
          </ec-badge>
        </div>
      </div>

      @if (loading()) {
        <div class="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12" aria-busy="true">
          <div class="lg:col-span-9">
            <ec-skeleton variant="rect" width="100%" height="13.5rem" />
          </div>
          <div class="space-y-3 lg:col-span-3">
            <ec-skeleton variant="rect" width="100%" height="13.5rem" />
          </div>
        </div>
      } @else if (error(); as err) {
        <div class="mt-5">
          <ec-alert tone="danger" title="Unable to load sales trajectory">
            <p>{{ err }}</p>
            <ec-button ecAlertAction variant="outline" size="sm" (pressed)="retry.emit()">
              Retry
            </ec-button>
          </ec-alert>
        </div>
      } @else if (!hasActivity()) {
        <div class="mt-5 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div class="lg:col-span-9">
            <svg
              [attr.viewBox]="'0 0 ' + svgWidth + ' ' + svgHeight"
              class="h-52 w-full overflow-visible"
              role="img"
              aria-label="Zero-activity sales trajectory baseline"
            >
              @for (lineY of gridLines; track lineY) {
                <line
                  [attr.x1]="padX"
                  [attr.y1]="lineY"
                  [attr.x2]="svgWidth - padX"
                  [attr.y2]="lineY"
                  stroke="var(--ec-border-subtle)"
                  stroke-width="1"
                  stroke-dasharray="3 3"
                />
              }
              <line
                [attr.x1]="padX"
                [attr.y1]="svgHeight - padBottom"
                [attr.x2]="svgWidth - padX"
                [attr.y2]="svgHeight - padBottom"
                stroke="var(--ec-border-strong)"
                stroke-width="2"
              />
            </svg>
          </div>
          <div
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-4 text-xs text-[var(--ec-text-secondary)] lg:col-span-3"
          >
            <p class="font-semibold text-[var(--ec-text-primary)]">No recorded activity</p>
            <p class="mt-1">
              Zero orders or settled revenue were recorded in this {{ range() }} window. Live data
              will plot automatically as orders are placed.
            </p>
          </div>
        </div>
      } @else {
        <div class="mt-5 grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div class="relative lg:col-span-9">
            <svg
              [attr.viewBox]="'0 0 ' + svgWidth + ' ' + svgHeight"
              class="h-56 w-full overflow-visible"
              role="img"
              [attr.aria-label]="chartAriaLabel()"
            >
              <defs>
                <linearGradient id="ecSalesAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="var(--ec-accent-primary)" stop-opacity="0.22" />
                  <stop offset="100%" stop-color="var(--ec-accent-primary)" stop-opacity="0" />
                </linearGradient>
              </defs>

              @for (lineY of gridLines; track lineY) {
                <line
                  [attr.x1]="padX"
                  [attr.y1]="lineY"
                  [attr.x2]="svgWidth - padX"
                  [attr.y2]="lineY"
                  stroke="var(--ec-border-subtle)"
                  stroke-width="1"
                  stroke-dasharray="3 3"
                />
              }

              <path [attr.d]="areaPath()" fill="url(#ecSalesAreaGrad)" />
              <path
                [attr.d]="linePath()"
                fill="none"
                stroke="var(--ec-accent-primary)"
                stroke-width="2.25"
                stroke-linecap="round"
                stroke-linejoin="round"
              />

              @for (pt of plotPoints(); track pt.date; let i = $index) {
                <g>
                  <circle
                    [attr.cx]="pt.x"
                    [attr.cy]="pt.y"
                    [attr.r]="activeIdx() === i ? 5.5 : 3.5"
                    [attr.fill]="
                      activeIdx() === i ? 'var(--ec-accent-primary)' : 'var(--ec-bg-surface)'
                    "
                    stroke="var(--ec-accent-primary)"
                    stroke-width="2"
                    tabindex="0"
                    role="button"
                    [attr.aria-label]="pointAriaLabel(pt)"
                    class="cursor-pointer transition-all"
                    (mouseenter)="activeIdx.set(i)"
                    (focus)="activeIdx.set(i)"
                    (click)="activeIdx.set(i)"
                    (keydown)="onPointKeydown($event, i)"
                  />
                  @if (pt.showAxisLabel) {
                    <text
                      [attr.x]="pt.x"
                      [attr.y]="svgHeight - 6"
                      text-anchor="middle"
                      fill="var(--ec-text-muted)"
                      class="text-[10px] font-medium"
                    >
                      {{ pt.shortDate }}
                    </text>
                  }
                </g>
              }
            </svg>
          </div>

          @if (selectedPoint(); as pt) {
            <div
              class="space-y-3 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-4 lg:col-span-3"
              aria-live="polite"
            >
              <div>
                <span
                  class="block text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ec-text-muted)]"
                >
                  Selected Day
                </span>
                <p class="ec-tabular-nums mt-0.5 text-sm font-bold text-[var(--ec-text-primary)]">
                  {{ pt.date }}
                </p>
              </div>
              <div class="border-t border-[var(--ec-border-subtle)] pt-3">
                <span class="block text-[11px] text-[var(--ec-text-secondary)]">
                  Settled Revenue
                </span>
                <ec-money
                  [amountUsd]="pt.revenueUsd"
                  [showKhr]="true"
                  size="lg"
                />
              </div>
              <div
                class="flex items-center justify-between border-t border-[var(--ec-border-subtle)] pt-3 text-xs"
              >
                <span class="text-[var(--ec-text-secondary)]">Orders Placed</span>
                <span class="ec-tabular-nums font-bold text-[var(--ec-text-primary)]">
                  {{ pt.ordersCount }}
                </span>
              </div>
              <div
                class="flex items-center justify-between border-t border-[var(--ec-border-subtle)] pt-3 text-xs"
              >
                <span class="text-[var(--ec-text-secondary)]">Paid Orders</span>
                <span class="ec-tabular-nums font-bold text-[var(--ec-text-primary)]">
                  {{ pt.paidOrdersCount }}
                </span>
              </div>
              <div
                class="flex items-center justify-between border-t border-[var(--ec-border-subtle)] pt-3 text-xs"
              >
                <span class="text-[var(--ec-text-secondary)]">Avg. Paid Ticket</span>
                <span class="ec-tabular-nums font-bold text-[var(--ec-text-primary)]">
                  {{ avgTicket(pt) }}
                </span>
              </div>
            </div>
          }
        </div>
      }
    </section>
  `,
})
export class SalesTrajectoryChartComponent {
  readonly series = input<readonly SalesTrajectoryPoint[]>([]);
  readonly range = input<AnalyticsRange>('30d');
  readonly loading = input<boolean>(false);
  readonly error = input<string | null>(null);

  readonly rangeChange = output<AnalyticsRange>();
  readonly retry = output<void>();

  protected readonly ranges: ReadonlyArray<{ value: AnalyticsRange; label: string }> = [
    { value: '7d', label: '7D' },
    { value: '30d', label: '30D' },
    { value: '90d', label: '90D' },
  ];

  protected readonly metric = signal<TrajectoryMetric>('revenue');
  protected readonly activeIdx = signal(0);

  protected readonly svgWidth = 720;
  protected readonly svgHeight = 200;
  protected readonly padX = 32;
  protected readonly padTop = 20;
  protected readonly padBottom = 28;
  protected readonly gridLines = [30, 75, 120, 165];

  constructor() {
    effect(() => {
      const pts = this.series();
      if (pts.length > 0) {
        this.activeIdx.set(pts.length - 1);
      } else {
        this.activeIdx.set(0);
      }
    });
  }

  protected readonly hasActivity = computed(() =>
    this.series().some((p) => p.revenueUsd > 0 || p.ordersCount > 0),
  );

  protected readonly periodDelta = computed(() =>
    computePeriodDeltaPercent(this.series(), this.metric()),
  );

  protected readonly deltaLabel = computed(() => formatDeltaLabel(this.periodDelta()));

  protected readonly deltaTone = computed(() => {
    const d = this.periodDelta();
    if (d === null) return 'neutral' as const;
    if (d > 0) return 'success' as const;
    if (d < 0) return 'danger' as const;
    return 'neutral' as const;
  });

  protected readonly plotPoints = computed(() => {
    const pts = this.series();
    const activeMetric = this.metric();
    const values = pts.map((p) => (activeMetric === 'revenue' ? p.revenueUsd : p.ordersCount));
    const maxVal = Math.max(...values, 1);
    const usableW = this.svgWidth - this.padX * 2;
    const usableH = this.svgHeight - this.padTop - this.padBottom;
    const labelStep = Math.max(1, Math.ceil(pts.length / 7));

    return pts.map((pt, idx) => {
      const val = activeMetric === 'revenue' ? pt.revenueUsd : pt.ordersCount;
      const x =
        pts.length === 1
          ? this.padX + usableW / 2
          : this.padX + (usableW * idx) / (pts.length - 1);
      const ratio = val / maxVal;
      const y = this.svgHeight - this.padBottom - ratio * usableH;
      const showAxisLabel = idx === 0 || idx === pts.length - 1 || idx % labelStep === 0;
      const shortDate = pt.date.length >= 10 ? pt.date.slice(5) : pt.date;
      return { ...pt, x, y, showAxisLabel, shortDate };
    });
  });

  protected readonly linePath = computed(() =>
    this.plotPoints()
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' '),
  );

  protected readonly areaPath = computed(() => {
    const pts = this.plotPoints();
    if (pts.length === 0) return '';
    const base = this.svgHeight - this.padBottom;
    const first = pts[0];
    const last = pts[pts.length - 1];
    return `${this.linePath()} L ${last.x.toFixed(1)} ${base} L ${first.x.toFixed(1)} ${base} Z`;
  });

  protected readonly selectedPoint = computed(() => {
    const pts = this.series();
    if (pts.length === 0) return null;
    const idx = Math.min(this.activeIdx(), pts.length - 1);
    return pts[Math.max(0, idx)];
  });

  protected readonly chartAriaLabel = computed(() => {
    const label = this.metric() === 'revenue' ? 'Revenue in USD' : 'Order volume';
    return `${label} trajectory over ${this.range()} window`;
  });

  protected pointAriaLabel(pt: SalesTrajectoryPoint): string {
    return `${pt.date}: ${formatUsd(pt.revenueUsd)}, ${pt.ordersCount} orders`;
  }

  protected avgTicket(pt: SalesTrajectoryPoint): string {
    if (pt.paidOrdersCount <= 0) return formatUsd(0);
    return formatUsd(pt.revenueUsd / pt.paidOrdersCount);
  }

  protected onPointKeydown(event: KeyboardEvent, idx: number): void {
    const count = this.series().length;
    if (count === 0) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.activeIdx.set((idx + 1) % count);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.activeIdx.set((idx - 1 + count) % count);
    }
  }
}
