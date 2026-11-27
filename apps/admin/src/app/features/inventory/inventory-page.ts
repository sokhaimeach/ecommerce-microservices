import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminInventoryItem } from '@ec/types';
import { LucideBoxes, LucideHistory, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';
import { RestockModalComponent } from './restock-modal';
import { VariantStockMatrixComponent } from './variant-stock-matrix';

@Component({
  selector: 'app-inventory-page',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    RestockModalComponent,
    VariantStockMatrixComponent,
    LucideBoxes,
    LucideSearch,
    LucideHistory,
    LucideRefreshCw,
  ],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">
            Stock &amp; Inventory Matrix
          </h1>
          <p class="mt-1 text-xs text-neutral-500">
            Manage variant warehouse stock levels, replenish shortages, and inline-edit allocations.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <a
            routerLink="/inventory/movements"
            class="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 transition"
          >
            <svg lucideHistory class="h-3.5 w-3.5 text-neutral-500" aria-hidden="true"></svg>
            <span>Audit Movements</span>
          </a>
          <button
            type="button"
            (click)="loadData()"
            class="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-neutral-800 transition cursor-pointer"
          >
            <svg
              lucideRefreshCw
              [class]="'h-3.5 w-3.5 ' + (isLoading() ? 'animate-spin' : '')"
              aria-hidden="true"
            ></svg>
            <span>Sync Matrix</span>
          </button>
        </div>
      </div>

      <div class="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative flex-1 min-w-0 max-w-md">
            <label for="inventory-search-input" class="visually-hidden">
              Search SKU or product title
            </label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400"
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
              class="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 pl-9 pr-4 py-2 text-xs text-neutral-800 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-hidden"
            />
          </div>

          <div class="flex items-center gap-2 text-xs text-neutral-500">
            <svg lucideBoxes class="w-4 h-4 text-neutral-400" aria-hidden="true"></svg>
            <span>
              Total Catalog SKUs:
              <strong class="text-neutral-800 font-mono">{{ totalCount() }}</strong>
            </span>
          </div>
        </div>

        <div class="border-b border-neutral-200 -mb-1 pt-1">
          <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Stock Status Tabs">
            @for (tab of tabs; track tab.id) {
              <button
                type="button"
                (click)="onStatusTab(tab.id)"
                [class]="
                  'whitespace-nowrap px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ' +
                  (statusFilter() === tab.id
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

      <app-variant-stock-matrix
        [items]="items()"
        [isLoading]="isLoading()"
        (stockSaved)="loadData()"
        (openAdvancedAdjust)="handleOpenRestock($event)"
      />

      <div class="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-6 py-3.5 text-xs text-neutral-500 shadow-xs">
        <div>
          Showing <strong class="text-neutral-800">{{ items().length }}</strong> of
          <strong class="text-neutral-800">{{ totalCount() }}</strong> variants
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="prevPage()"
            [disabled]="pageOffset() === 0 || isLoading()"
            class="rounded-lg border border-neutral-200 bg-white px-3 py-1 font-semibold text-neutral-700 disabled:opacity-40 hover:bg-neutral-50 cursor-pointer"
          >
            Previous
          </button>
          <button
            type="button"
            (click)="nextPage()"
            [disabled]="pageOffset() + pageSize >= totalCount() || isLoading()"
            class="rounded-lg border border-neutral-200 bg-white px-3 py-1 font-semibold text-neutral-700 disabled:opacity-40 hover:bg-neutral-50 cursor-pointer"
          >
            Next
          </button>
        </div>
      </div>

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
  protected readonly search = signal('');
  protected readonly statusFilter = signal('all');
  protected readonly pageOffset = signal(0);
  protected readonly pageSize = 25;

  protected readonly selectedItem = signal<AdminInventoryItem | null>(null);
  protected readonly isModalOpen = signal(false);

  protected readonly tabs = [
    { id: 'all', label: 'All Variants' },
    { id: 'low', label: 'Low Stock (<10)' },
    { id: 'out', label: 'Out of Stock' },
    { id: 'healthy', label: 'Healthy' },
  ];

  private querySub?: Subscription;

  ngOnInit(): void {
    this.querySub = this.route.queryParamMap.subscribe((qp) => {
      const qSearch = qp.get('search');
      if (qSearch !== null && qSearch !== this.search()) {
        this.search.set(qSearch);
        this.pageOffset.set(0);
      }
      void this.loadData();
    });
  }

  protected async loadData(): Promise<void> {
    this.isLoading.set(true);
    try {
      const res = await this.api.fetchInventory({
        status: this.statusFilter(),
        search: this.search().trim() || undefined,
        limit: this.pageSize,
        offset: this.pageOffset(),
      });
      this.items.set(res.results || []);
      this.totalCount.set(res.count || 0);
    } catch (err) {
      console.error('Failed to load inventory:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSearchChange(val: string): void {
    this.search.set(val);
    this.pageOffset.set(0);
    void this.loadData();
  }

  protected onStatusTab(id: string): void {
    this.statusFilter.set(id);
    this.pageOffset.set(0);
    void this.loadData();
  }

  protected prevPage(): void {
    this.pageOffset.update((o) => Math.max(0, o - this.pageSize));
    void this.loadData();
  }

  protected nextPage(): void {
    this.pageOffset.update((o) => o + this.pageSize);
    void this.loadData();
  }

  protected handleOpenRestock(item: AdminInventoryItem): void {
    this.selectedItem.set(item);
    this.isModalOpen.set(true);
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }
}
