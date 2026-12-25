import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminInventoryItem } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
} from '@ec/ui';
import { LucideHistory, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';
import { RestockModalComponent } from './restock-modal';

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FormsModule,
    RestockModalComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    LucideSearch,
    LucideHistory,
    LucideRefreshCw,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Inventory Stock Matrix
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Monitor SKU stock levels, filter shortages, and execute audited restock adjustments.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <a
            routerLink="/inventory/movements"
            class="inline-flex h-8 items-center gap-1.5 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)]"
          >
            <svg lucideHistory class="size-3.5" aria-hidden="true"></svg>
            <span>Movements ledger</span>
          </a>
          <ec-button variant="primary" size="sm" [loading]="isLoading()" (pressed)="loadData()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Sync matrix</span>
          </ec-button>
        </div>
      </div>

      <div
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative min-w-0 max-w-md flex-1">
            <label for="inventory-search-input" class="ec-sr-only">
              Search SKU or product title
            </label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="inventory-search-input"
              name="inventorySearch"
              type="search"
              spellcheck="false"
              placeholder="Search SKU or product title..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-4 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)] focus:border-[var(--ec-accent-primary)] focus:outline-none"
            />
          </div>

          <span class="ec-tabular-nums text-xs text-[var(--ec-text-secondary)]">
            Total SKUs: <strong class="text-[var(--ec-text-primary)]">{{ totalCount() }}</strong>
          </span>
        </div>

        <nav class="flex gap-1 overflow-x-auto border-t border-[var(--ec-border-subtle)] pt-3" aria-label="Stock status filters">
          @for (tab of tabs; track tab.id) {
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
            <ec-alert tone="danger" title="Failed to load inventory">
              <p>{{ err }}</p>
              <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadData()">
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
        } @else if (items().length === 0) {
          <div class="p-8">
            <ec-empty-state
              title="No matching SKUs"
              description="Adjust your stock status tab or search term to inspect variants."
            />
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-[780px] w-full text-left text-xs">
              <caption class="ec-sr-only">Warehouse inventory stock matrix</caption>
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-5 py-3">SKU</th>
                  <th scope="col" class="px-4 py-3">Product</th>
                  <th scope="col" class="px-4 py-3">Variant</th>
                  <th scope="col" class="px-4 py-3">Unit Price</th>
                  <th scope="col" class="px-4 py-3">Available Stock</th>
                  <th scope="col" class="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (item of items(); track item.id) {
                  <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]">
                    <td class="ec-tabular-nums px-5 py-3 font-semibold text-[var(--ec-text-primary)]">
                      {{ item.sku }}
                    </td>
                    <td class="px-4 py-3">
                      <p class="font-semibold text-[var(--ec-text-primary)]">
                        {{ item.productTitle }}
                      </p>
                      <p class="text-[11px] text-[var(--ec-text-muted)]">
                        {{ item.categoryName || item.department }}
                      </p>
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      <span>{{ item.size || 'Std' }}</span>
                      @if (item.color) {
                        <span> · {{ item.color }}</span>
                      }
                    </td>
                    <td class="px-4 py-3">
                      <ec-money [amountUsd]="item.effectivePrice" size="sm" />
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge
                        [tone]="item.stock === 0 ? 'danger' : item.stock <= 5 ? 'warning' : 'success'"
                        size="sm"
                      >
                        <span class="ec-tabular-nums">{{ item.stock }} units</span>
                      </ec-badge>
                    </td>
                    <td class="px-5 py-3 text-right">
                      <button
                        type="button"
                        (click)="handleOpenRestock(item)"
                        class="rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:border-[var(--ec-accent-primary)] hover:text-[var(--ec-accent-primary)]"
                      >
                        Restock / Adjust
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

      <app-restock-modal
        [isOpen]="isModalOpen()"
        [item]="selectedItem()"
        (closed)="isModalOpen.set(false)"
        (succeeded)="loadData()"
      />
    </div>
  `,
})
export class InventoryPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly items = signal<AdminInventoryItem[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly isLoading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly statusFilter = signal('all');
  protected readonly currentPage = signal(1);
  protected readonly pageSize = 25;

  protected readonly isModalOpen = signal(false);
  protected readonly selectedItem = signal<AdminInventoryItem | null>(null);

  protected readonly tabs = [
    { id: 'all', label: 'All SKUs' },
    { id: 'low', label: 'Low Stock (1-5)' },
    { id: 'out', label: 'Out of Stock (0)' },
  ];

  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private querySub: Subscription | null = null;

  ngOnInit(): void {
    this.querySub = this.route.queryParamMap.subscribe((params) => {
      const q = params.get('search') || '';
      const st = params.get('status') || 'all';
      this.search.set(q);
      this.statusFilter.set(st);
      this.currentPage.set(1);
      void this.loadData();
    });
  }

  protected async loadData(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const offset = (this.currentPage() - 1) * this.pageSize;
      const res = await this.api.fetchInventory({
        status: this.statusFilter(),
        search: this.search().trim() || undefined,
        limit: this.pageSize,
        offset,
      });
      this.items.set(res.results);
      this.totalCount.set(res.count);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Unable to load inventory.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSearchChange(val: string): void {
    this.search.set(val);
    this.currentPage.set(1);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadData(), 250);
  }

  protected onStatusTab(tabId: string): void {
    this.statusFilter.set(tabId);
    this.currentPage.set(1);
    void this.loadData();
  }

  protected onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.loadData();
  }

  protected handleOpenRestock(item: AdminInventoryItem): void {
    this.selectedItem.set(item);
    this.isModalOpen.set(true);
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }
}
