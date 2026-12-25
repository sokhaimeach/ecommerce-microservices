import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
  resolveStatusBadge,
} from '@ec/ui';
import { LucideRefreshCw, LucideSearch, LucideTruck } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';
import { OrderDrawerComponent } from './order-drawer';

@Component({
  selector: 'app-orders-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FormsModule,
    OrderDrawerComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    LucideSearch,
    LucideRefreshCw,
    LucideTruck,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            id="orders-table-heading"
            class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl"
          >
            Orders &amp; Fulfillment Queue
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Filter orders, inspect slide-over details, and execute state-machine-verified status
            updates.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <a
            routerLink="/dispatch"
            class="inline-flex h-8 items-center gap-1.5 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)]"
          >
            <svg lucideTruck class="size-3.5" aria-hidden="true"></svg>
            <span>Courier dispatch</span>
          </a>
          <ec-button variant="primary" size="sm" [loading]="isLoading()" (pressed)="loadOrders()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Sync orders</span>
          </ec-button>
        </div>
      </div>

      <div
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative min-w-0 max-w-md flex-1">
            <label for="orders-search-input" class="ec-sr-only">Search orders</label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="orders-search-input"
              name="ordersSearch"
              type="search"
              spellcheck="false"
              placeholder="Search order #, customer name, phone, or email..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-4 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)] focus:border-[var(--ec-accent-primary)] focus:outline-none"
            />
          </div>

          <div class="flex items-center gap-2">
            <label for="orders-payment-filter" class="text-xs font-semibold text-[var(--ec-text-secondary)]">
              Payment:
            </label>
            <select
              id="orders-payment-filter"
              [ngModel]="paymentFilter()"
              (ngModelChange)="onPaymentChange($event)"
              class="h-9 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
            >
              <option value="ALL">All</option>
              <option value="PAID">Paid</option>
              <option value="UNPAID">Unpaid</option>
              <option value="REFUNDED">Refunded</option>
            </select>
            <span class="ec-tabular-nums text-xs text-[var(--ec-text-secondary)]">
              {{ totalCount() }} orders
            </span>
          </div>
        </div>

        <nav
          class="flex gap-1 overflow-x-auto border-t border-[var(--ec-border-subtle)] pt-3"
          aria-label="Order status filters"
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
            <ec-alert tone="danger" title="Could not load orders">
              <p>{{ err }}</p>
              <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadOrders()">
                Retry
              </ec-button>
            </ec-alert>
          </div>
        } @else if (isLoading()) {
          <div class="space-y-3 p-5" aria-busy="true">
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
          </div>
        } @else if (orders().length === 0) {
          <div class="p-8">
            <ec-empty-state
              title="No matching orders"
              description="Adjust your status or payment filter, or wait for new storefront checkouts."
            />
          </div>
        } @else {
          <div
            tabindex="0"
            role="region"
            aria-labelledby="orders-table-heading"
            class="overflow-x-auto"
          >
            <table class="min-w-[800px] w-full text-left text-xs">
              <caption class="ec-sr-only">Customer fulfillment orders queue</caption>
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-5 py-3">Order #</th>
                  <th scope="col" class="px-4 py-3">Customer</th>
                  <th scope="col" class="px-4 py-3">Destination</th>
                  <th scope="col" class="px-4 py-3">Total</th>
                  <th scope="col" class="px-4 py-3">Payment</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (ord of orders(); track ord.orderNumber) {
                  @let stBadge = statusBadge(ord.status);
                  @let payBadge = statusBadge(ord.paymentStatus);
                  <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]">
                    <td class="ec-tabular-nums px-5 py-3 font-semibold text-[var(--ec-text-primary)]">
                      <a [routerLink]="['/orders', ord.orderNumber]" class="hover:underline">
                        {{ ord.orderNumber }}
                      </a>
                      <p class="text-[10px] font-normal text-[var(--ec-text-muted)]">
                        {{ formatDate(ord.createdAt) }}
                      </p>
                    </td>
                    <td class="px-4 py-3">
                      <p class="font-semibold text-[var(--ec-text-primary)]">
                        {{ ord.customerName || 'Customer' }}
                      </p>
                      <p class="text-[11px] text-[var(--ec-text-muted)]">{{ ord.customerPhone }}</p>
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ ord.cityProvince || 'Phnom Penh' }}
                    </td>
                    <td class="px-4 py-3">
                      <ec-money [amountUsd]="ord.totalUsd" size="sm" />
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge [tone]="payBadge.tone" size="sm">{{ payBadge.label }}</ec-badge>
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge [tone]="stBadge.tone" size="sm">{{ stBadge.label }}</ec-badge>
                    </td>
                    <td class="px-5 py-3 text-right">
                      <div class="inline-flex items-center gap-2">
                        <button
                          type="button"
                          (click)="selectedOrderNumber.set(ord.orderNumber)"
                          class="rounded border border-[var(--ec-border-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)]"
                        >
                          Quick inspect
                        </button>
                        <a
                          [routerLink]="['/orders', ord.orderNumber]"
                          class="text-xs font-semibold text-[var(--ec-accent-primary)] hover:underline"
                        >
                          Detail
                        </a>
                      </div>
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

      <app-order-drawer
        [orderNumber]="selectedOrderNumber()"
        (closed)="selectedOrderNumber.set(null)"
        (updated)="loadOrders()"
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
  protected readonly error = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly statusFilter = signal('ALL');
  protected readonly paymentFilter = signal('ALL');
  protected readonly currentPage = signal(1);
  protected readonly selectedOrderNumber = signal<string | null>(null);
  protected readonly pageSize = 25;

  protected readonly statusTabs = [
    { id: 'ALL', label: 'All' },
    { id: 'PENDING', label: 'Pending' },
    { id: 'CONFIRMED', label: 'Confirmed' },
    { id: 'PROCESSING', label: 'Processing' },
    { id: 'SHIPPED', label: 'Shipped' },
    { id: 'DELIVERED', label: 'Delivered' },
    { id: 'CANCELLED', label: 'Cancelled' },
  ];

  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private querySub: Subscription | null = null;

  ngOnInit(): void {
    this.querySub = this.route.queryParamMap.subscribe((params) => {
      const q = params.get('search') || '';
      const st = params.get('status') || 'ALL';
      this.search.set(q);
      this.statusFilter.set(st.toUpperCase());
      this.currentPage.set(1);
      void this.loadOrders();
    });
  }

  protected async loadOrders(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const res = await this.api.fetchAdminOrders({
        status: this.statusFilter(),
        payment_status: this.paymentFilter(),
        search: this.search().trim() || undefined,
        limit: this.pageSize,
        offset: (this.currentPage() - 1) * this.pageSize,
      });
      this.orders.set(res.results);
      this.totalCount.set(res.count);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Unable to load orders.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSearchChange(val: string): void {
    this.search.set(val);
    this.currentPage.set(1);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadOrders(), 250);
  }

  protected onStatusTab(id: string): void {
    this.statusFilter.set(id);
    this.currentPage.set(1);
    void this.loadOrders();
  }

  protected onPaymentChange(val: string): void {
    this.paymentFilter.set(val);
    this.currentPage.set(1);
    void this.loadOrders();
  }

  protected onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.loadOrders();
  }

  protected formatDate(iso: string): string {
    return iso ? new Date(iso).toLocaleDateString() : '-';
  }

  protected statusBadge(status: string) {
    return resolveStatusBadge(status);
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }
}
