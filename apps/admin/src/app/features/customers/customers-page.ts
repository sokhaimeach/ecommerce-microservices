import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
  ToastService,
} from '@ec/ui';
import { LucideRefreshCw, LucideSearch, LucideUsers } from '@lucide/angular';
import { AdminApiService, AdminCustomerRecord } from '../../core/services/admin-api.service';
import { CustomerDetailDrawerComponent } from './customer-detail-drawer';

const CAMBODIA_PROVINCE_FILTERS = [
  'ALL',
  'Phnom Penh',
  'Siem Reap',
  'Battambang',
  'Preah Sihanouk',
  'Kampot',
  'Kandal',
  'Kampong Cham',
];

function extractError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
      if (typeof rec['error'] === 'string' && rec['error']) return rec['error'];
      if (typeof rec['message'] === 'string' && rec['message']) return rec['message'];
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-customers-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    FormsModule,
    CustomerDetailDrawerComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    LucideRefreshCw,
    LucideSearch,
    LucideUsers,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Customer Directory
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Paginated customer accounts from user-service with Cambodia delivery addresses and order
            history.
          </p>
        </div>

        <ec-button variant="outline" size="sm" [loading]="loading()" (pressed)="load()">
          <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
          <span>Refresh directory</span>
        </ec-button>
      </div>

      <section
        aria-label="Customer summary"
        class="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Matching Customers
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ totalCount() }}
          </p>
          <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            Registered accounts matching current filters
          </p>
        </article>

        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Active on Page
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ activeOnPageCount() }}
          </p>
          <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            Of {{ customers().length }} displayed rows
          </p>
        </article>

        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            With Saved Address
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ withAddressesCount() }}
          </p>
          <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            Customers with Cambodia address book entries
          </p>
        </article>
      </section>

      <section
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
      >
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div class="relative min-w-0 max-w-md flex-1">
            <label for="customers-search-input" class="ec-sr-only">
              Search customers by name, email, phone, or username
            </label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="customers-search-input"
              type="search"
              spellcheck="false"
              placeholder="Search name, email, phone, or username..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-4 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)]"
            />
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <label for="customers-status-filter" class="ec-sr-only">Account status</label>
            <select
              id="customers-status-filter"
              [ngModel]="activeFilter()"
              (ngModelChange)="onActiveFilterChange($event)"
              class="h-9 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
            >
              <option value="all">All statuses</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
            </select>

            <label for="customers-province-filter" class="ec-sr-only">City or province</label>
            <select
              id="customers-province-filter"
              [ngModel]="provinceFilter()"
              (ngModelChange)="onProvinceChange($event)"
              class="h-9 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
            >
              @for (prov of provinceOptions; track prov) {
                <option [value]="prov">
                  {{ prov === 'ALL' ? 'All provinces' : prov }}
                </option>
              }
            </select>
          </div>
        </div>

        @if (error(); as err) {
          <ec-alert tone="danger" title="Could not load customers">
            <p>{{ err }}</p>
            <ec-button ecAlertAction variant="outline" size="sm" (pressed)="load()">
              Retry
            </ec-button>
          </ec-alert>
        } @else if (loading()) {
          <div class="space-y-2.5" aria-busy="true">
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
          </div>
        } @else if (customers().length === 0) {
          <ec-empty-state
            title="No customers found"
            description="No registered customer accounts match your current search or province filter."
          >
            <svg ecEmptyIcon lucideUsers class="size-7" aria-hidden="true"></svg>
          </ec-empty-state>
        } @else {
          <div
            tabindex="0"
            role="region"
            aria-label="Customer directory table"
            class="overflow-x-auto rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ec-border-focus)]"
          >
            <table class="w-full min-w-[780px] text-left text-xs">
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-4 py-3">Customer</th>
                  <th scope="col" class="px-4 py-3">Contact</th>
                  <th scope="col" class="px-4 py-3">Telegram</th>
                  <th scope="col" class="px-4 py-3">Primary Province</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3">Joined</th>
                  <th scope="col" class="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (customer of customers(); track customer.id) {
                  <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]/70">
                    <td class="px-4 py-3">
                      <button
                        type="button"
                        (click)="selectedCustomer.set(customer)"
                        class="flex cursor-pointer items-center gap-3 text-left"
                      >
                        <span
                          class="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--ec-bg-subtle)] text-[11px] font-bold text-[var(--ec-text-primary)] ring-1 ring-[var(--ec-border-subtle)]"
                          aria-hidden="true"
                        >
                          {{ initials(customer.fullName) }}
                        </span>
                        <div class="min-w-0">
                          <div class="font-semibold text-[var(--ec-text-primary)] hover:underline">
                            {{ customer.fullName }}
                          </div>
                          @if (customer.username) {
                            <div class="font-mono text-[11px] text-[var(--ec-text-muted)]">
                              &#64;{{ customer.username }}
                            </div>
                          }
                        </div>
                      </button>
                    </td>
                    <td class="px-4 py-3">
                      <div class="text-[var(--ec-text-primary)]">{{ customer.email }}</div>
                      <div class="ec-tabular-nums mt-0.5 text-[11px] text-[var(--ec-text-secondary)]">
                        {{ customer.phone || 'No phone' }}
                      </div>
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ customer.telegram || 'Not set' }}
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ primaryProvince(customer) }}
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge [tone]="customer.isActive ? 'success' : 'danger'" size="sm">
                        {{ customer.isActive ? 'Active' : 'Inactive' }}
                      </ec-badge>
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ customer.dateJoined ? (customer.dateJoined | date: 'mediumDate') : 'Unknown' }}
                    </td>
                    <td class="px-4 py-3 text-right">
                      <ec-button
                        variant="ghost"
                        size="sm"
                        (pressed)="selectedCustomer.set(customer)"
                      >
                        Inspect
                      </ec-button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <ec-pagination
            [page]="page()"
            [pageSize]="pageSize"
            [totalItems]="totalCount()"
            (pageChange)="onPageChange($event)"
          />
        }
      </section>

      <app-customer-detail-drawer
        [customer]="selectedCustomer()"
        (closed)="selectedCustomer.set(null)"
      />
    </div>
  `,
})
export class CustomersPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);

  protected readonly provinceOptions = CAMBODIA_PROVINCE_FILTERS;
  protected readonly pageSize = 20;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly customers = signal<AdminCustomerRecord[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly page = signal(1);
  protected readonly search = signal('');
  protected readonly activeFilter = signal('all');
  protected readonly provinceFilter = signal('ALL');
  protected readonly selectedCustomer = signal<AdminCustomerRecord | null>(null);

  protected readonly activeOnPageCount = computed(
    () => this.customers().filter((c) => c.isActive).length,
  );
  protected readonly withAddressesCount = computed(
    () => this.customers().filter((c) => c.addresses.length > 0).length,
  );

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    void this.load();
  }

  protected onSearchChange(value: string): void {
    this.search.set(value);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.page.set(1);
      void this.load();
    }, 250);
  }

  protected onActiveFilterChange(value: string): void {
    this.activeFilter.set(value);
    this.page.set(1);
    void this.load();
  }

  protected onProvinceChange(value: string): void {
    this.provinceFilter.set(value);
    this.page.set(1);
    void this.load();
  }

  protected onPageChange(nextPage: number): void {
    this.page.set(nextPage);
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const offset = (this.page() - 1) * this.pageSize;
      const res = await this.api.fetchAdminCustomers({
        search: this.search().trim() || undefined,
        is_active: this.activeFilter(),
        city_province: this.provinceFilter(),
        limit: this.pageSize,
        offset,
      });
      this.customers.set(res.results || []);
      this.totalCount.set(res.count ?? res.results.length);
    } catch (err) {
      const msg = extractError(err, 'Unable to load customer directory from user-service.');
      this.error.set(msg);
      this.toast.error('Directory load failed', msg);
    } finally {
      this.loading.set(false);
    }
  }

  protected initials(name: string): string {
    return (
      name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase() || 'CU'
    );
  }

  protected primaryProvince(customer: AdminCustomerRecord): string {
    const def = customer.addresses.find((a) => a.isDefault) || customer.addresses[0];
    return def?.cityProvince || 'Not set';
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }
}
