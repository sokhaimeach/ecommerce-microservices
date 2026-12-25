import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
  ToastService,
  formatKhr,
  formatUsd,
  resolveStatusBadge,
} from '@ec/ui';
import { LucideCopy, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import {
  AdminApiService,
  AdminPaymentRecord,
  AdminPaymentStatsResponse,
} from '../../core/services/admin-api.service';
import { PaymentAuditDrawerComponent } from './payment-audit-drawer';

@Component({
  selector: 'app-payments-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    PaymentAuditDrawerComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    LucideRefreshCw,
    LucideSearch,
    LucideCopy,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Payment Management
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Inspect NBC Bakong KHQR settlements, verify pending MD5 hashes, and reconcile COD cash
            collections.
          </p>
        </div>

        <ec-button variant="primary" size="sm" [loading]="loading()" (pressed)="refreshAll()">
          <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
          <span>Sync ledger</span>
        </ec-button>
      </div>

      <section aria-label="Payment KPI summary" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4">
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Settled KHQR
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ formatUsd(stats()?.totalSettledKhqrUsd ?? 0) }}
          </p>
          <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            {{ formatKhr(stats()?.totalSettledKhqrKhr ?? 0) }} · {{ stats()?.settledKhqrCount ?? 0 }} paid
          </p>
        </article>

        <article class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4">
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Pending COD Collection
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ formatUsd(stats()?.pendingCodUsd ?? 0) }}
          </p>
          <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            {{ stats()?.pendingCodCount ?? 0 }} awaiting cash handoff
          </p>
        </article>

        <article class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4">
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Pending / Expired KHQR
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ stats()?.pendingKhqrCount ?? 0 }}
          </p>
          <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            {{ stats()?.expiredKhqrCount ?? 0 }} expired intents
          </p>
        </article>

        <article class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4">
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Refunded Volume
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ formatUsd(stats()?.refundedUsd ?? 0) }}
          </p>
          <p class="ec-tabular-nums mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            {{ stats()?.refundedCount ?? 0 }} refunded transactions
          </p>
        </article>
      </section>

      <div
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative min-w-0 max-w-md flex-1">
            <label for="payments-search-input" class="ec-sr-only">
              Search order number, MD5 hash, or reference
            </label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="payments-search-input"
              type="search"
              spellcheck="false"
              placeholder="Search order #, KHQR MD5, or reference..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-4 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)]"
            />
          </div>

          <div class="flex items-center gap-2">
            <label for="payments-method-filter" class="text-xs font-semibold text-[var(--ec-text-secondary)]">
              Method:
            </label>
            <select
              id="payments-method-filter"
              [ngModel]="methodFilter()"
              (ngModelChange)="onMethodChange($event)"
              class="h-9 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
            >
              <option value="ALL">All methods</option>
              <option value="KHQR">Bakong KHQR</option>
              <option value="COD">Cash on Delivery</option>
            </select>
          </div>
        </div>

        <nav
          class="flex gap-1 overflow-x-auto border-t border-[var(--ec-border-subtle)] pt-3"
          aria-label="Payment status filters"
        >
          @for (tab of statusTabs; track tab.id) {
            <button
              type="button"
              (click)="onStatusTab(tab.id)"
              [attr.aria-pressed]="statusFilter() === tab.id"
              [class]="
                'whitespace-nowrap rounded-[var(--ec-radius-sm)] px-3 py-1.5 text-xs font-semibold transition ' +
                (statusFilter() === tab.id
                  ? 'bg-[var(--ec-accent-primary)] text-[var(--ec-accent-ink)]'
                  : 'text-[var(--ec-text-secondary)] hover:bg-[var(--ec-bg-subtle)] hover:text-[var(--ec-text-primary)]')
              "
            >
              {{ tab.label }}
            </button>
          }
        </nav>
      </div>

      <section
        class="overflow-hidden rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)]"
      >
        @if (error(); as err) {
          <div class="p-4">
            <ec-alert tone="danger" title="Unable to load payments ledger">
              <p>{{ err }}</p>
              <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadPayments()">
                Retry
              </ec-button>
            </ec-alert>
          </div>
        } @else if (loading()) {
          <div class="space-y-3 p-5" aria-busy="true">
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
          </div>
        } @else if (payments().length === 0) {
          <div class="p-8">
            <ec-empty-state
              title="No payment transactions found"
              description="Adjust your method or status filters to inspect Bakong KHQR or COD records."
            />
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-[820px] w-full text-left text-xs">
              <caption class="ec-sr-only">Payment management ledger</caption>
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-5 py-3">Order #</th>
                  <th scope="col" class="px-4 py-3">Method</th>
                  <th scope="col" class="px-4 py-3">Amount (USD / KHR)</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3">Reference / KHQR MD5</th>
                  <th scope="col" class="px-4 py-3">Paid At</th>
                  <th scope="col" class="px-5 py-3 text-right">Audit</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (pay of payments(); track pay.id) {
                  @let badge = statusBadge(pay.status);
                  @let refVal = pay.khqrMd5 || pay.transactionReference;
                  <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]">
                    <td class="ec-tabular-nums px-5 py-3 font-semibold text-[var(--ec-text-primary)]">
                      @if (pay.orderNumber) {
                        <a [routerLink]="['/orders', pay.orderNumber]" class="hover:underline">
                          {{ pay.orderNumber }}
                        </a>
                      } @else {
                        <span>{{ pay.orderId }}</span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge tone="neutral" size="sm">{{ pay.paymentMethod }}</ec-badge>
                    </td>
                    <td class="px-4 py-3">
                      <ec-money [amountUsd]="pay.amountUsd" [showKhr]="true" size="sm" />
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge [tone]="badge.tone" size="sm">{{ badge.label }}</ec-badge>
                    </td>
                    <td class="px-4 py-3">
                      @if (refVal) {
                        <div class="inline-flex items-center gap-1.5">
                          <code class="ec-tabular-nums text-[11px] text-[var(--ec-text-secondary)]">
                            {{ refVal.length > 16 ? refVal.slice(0, 16) + '...' : refVal }}
                          </code>
                          <button
                            type="button"
                            (click)="copyReference(refVal)"
                            aria-label="Copy payment reference"
                            class="inline-flex size-6 items-center justify-center rounded text-[var(--ec-text-muted)] hover:bg-[var(--ec-bg-subtle)] hover:text-[var(--ec-text-primary)]"
                          >
                            <svg lucideCopy class="size-3" aria-hidden="true"></svg>
                          </button>
                        </div>
                      } @else {
                        <span class="text-[var(--ec-text-muted)]">--</span>
                      }
                    </td>
                    <td class="ec-tabular-nums whitespace-nowrap px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ pay.paidAt ? formatDate(pay.paidAt) : '--' }}
                    </td>
                    <td class="px-5 py-3 text-right">
                      <button
                        type="button"
                        (click)="selectedPaymentId.set(pay.id)"
                        class="rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:border-[var(--ec-accent-primary)] hover:text-[var(--ec-accent-primary)]"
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

      @if (totalCount() > pageSize) {
        <ec-pagination
          [page]="currentPage()"
          [pageSize]="pageSize"
          [totalItems]="totalCount()"
          (pageChange)="onPageChange($event)"
        />
      }

      <app-payment-audit-drawer
        [paymentId]="selectedPaymentId()"
        (closed)="selectedPaymentId.set(null)"
        (reconciled)="refreshAll()"
      />
    </div>
  `,
})
export class PaymentsPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);

  protected readonly stats = signal<AdminPaymentStatsResponse | null>(null);
  protected readonly payments = signal<AdminPaymentRecord[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected readonly search = signal('');
  protected readonly statusFilter = signal('ALL');
  protected readonly methodFilter = signal('ALL');
  protected readonly currentPage = signal(1);
  protected readonly selectedPaymentId = signal<string | null>(null);
  protected readonly pageSize = 25;

  protected readonly statusTabs = [
    { id: 'ALL', label: 'All' },
    { id: 'PENDING', label: 'Pending' },
    { id: 'COMPLETED', label: 'Completed' },
    { id: 'FAILED', label: 'Failed' },
    { id: 'REFUNDED', label: 'Refunded' },
  ];

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    void this.refreshAll();
  }

  protected async refreshAll(): Promise<void> {
    await Promise.all([this.loadStats(), this.loadPayments()]);
  }

  private async loadStats(): Promise<void> {
    try {
      this.stats.set(await this.api.fetchAdminPaymentStats());
    } catch {
      this.stats.set(null);
    }
  }

  protected async loadPayments(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const res = await this.api.fetchAdminPayments({
        status: this.statusFilter(),
        payment_method: this.methodFilter(),
        search: this.search().trim() || undefined,
        limit: this.pageSize,
        offset: (this.currentPage() - 1) * this.pageSize,
      });
      this.payments.set(res.results);
      this.totalCount.set(res.count);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Failed to load payments ledger.');
    } finally {
      this.loading.set(false);
    }
  }

  protected onSearchChange(val: string): void {
    this.search.set(val);
    this.currentPage.set(1);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadPayments(), 250);
  }

  protected onStatusTab(id: string): void {
    this.statusFilter.set(id);
    this.currentPage.set(1);
    void this.loadPayments();
  }

  protected onMethodChange(val: string): void {
    this.methodFilter.set(val);
    this.currentPage.set(1);
    void this.loadPayments();
  }

  protected onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.loadPayments();
  }

  protected copyReference(value: string): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      this.toast.show({ tone: 'info', title: 'Copied reference', description: value });
    }
  }

  protected formatUsd = formatUsd;
  protected formatKhr = formatKhr;

  protected formatDate(iso: string): string {
    return iso ? new Date(iso).toLocaleString() : '--';
  }

  protected statusBadge(status: string) {
    return resolveStatusBadge(status);
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }
}
