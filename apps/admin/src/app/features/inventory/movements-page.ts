import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StockMovement } from '@ec/types';
import {
  LucideArrowLeft,
  LucideArrowLeftRight,
  LucideMinusCircle,
  LucidePlusCircle,
  LucideRefreshCw,
  LucideRotateCcw,
  LucideSearch,
} from '@lucide/angular';
import { AdminApiService } from '../../core/services/admin-api.service';

@Component({
  selector: 'app-movements-page',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    LucideArrowLeft,
    LucideArrowLeftRight,
    LucideSearch,
    LucideRefreshCw,
    LucidePlusCircle,
    LucideMinusCircle,
    LucideRotateCcw,
  ],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <a
            routerLink="/inventory"
            class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-1"
          >
            <svg lucideArrowLeft class="h-3 w-3" aria-hidden="true"></svg>
            <span>Back to Stock Inventory</span>
          </a>
          <h1 id="movements-table-heading" class="text-2xl font-bold tracking-tight text-slate-900">
            Stock Movements Audit Ledger
          </h1>
          <p class="mt-1 text-xs text-slate-500">
            Historical transaction ledger of inbound shipments, inventory adjustments, and order
            allocations.
          </p>
        </div>

        <button
          type="button"
          (click)="loadMovements()"
          class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 transition cursor-pointer self-start sm:self-auto"
        >
          <svg
            lucideRefreshCw
            [class]="'h-3.5 w-3.5 ' + (isLoading() ? 'animate-spin' : '')"
            aria-hidden="true"
          ></svg>
          <span>Refresh Ledger</span>
        </button>
      </div>

      <div class="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div class="relative flex-1 max-w-sm">
          <label for="movements-sku-search" class="visually-hidden">Filter by SKU</label>
          <svg
            lucideSearch
            class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
            aria-hidden="true"
          ></svg>
          <input
            id="movements-sku-search"
            name="skuSearch"
            type="search"
            spellcheck="false"
            placeholder="Filter by SKU..."
            [ngModel]="skuSearch()"
            (ngModelChange)="onSkuChange($event)"
            class="w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-9 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:bg-white focus:outline-hidden"
          />
        </div>

        <div class="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 text-xs">
          @for (tab of tabs; track tab.id) {
            <button
              type="button"
              (click)="onTypeChange(tab.id)"
              [class]="
                'rounded-md px-3 py-1.5 font-semibold transition cursor-pointer whitespace-nowrap ' +
                (movementType() === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900')
              "
            >
              {{ tab.label }}
            </button>
          }
        </div>
      </div>

      <div class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div
          tabindex="0"
          role="region"
          aria-labelledby="movements-table-heading"
          class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
        >
          <table class="w-full text-left text-xs min-w-[740px]">
            <caption class="visually-hidden">Inventory stock movement transactions</caption>
            <thead class="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" class="px-6 py-3.5">Timestamp</th>
                <th scope="col" class="px-4 py-3.5">SKU</th>
                <th scope="col" class="px-4 py-3.5">Product Title</th>
                <th scope="col" class="px-4 py-3.5">Movement Type</th>
                <th scope="col" class="px-4 py-3.5">Quantity Change</th>
                <th scope="col" class="px-4 py-3.5">Balance After</th>
                <th scope="col" class="px-6 py-3.5">Reference &amp; Notes</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              @if (isLoading()) {
                <tr>
                  <td colspan="7" class="px-6 py-12 text-center text-slate-400">
                    <div class="flex items-center justify-center gap-2">
                      <div class="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800"></div>
                      <span>Loading movements ledger...</span>
                    </div>
                  </td>
                </tr>
              } @else if (movements().length === 0) {
                <tr>
                  <td colspan="7" class="px-6 py-12 text-center text-slate-400">
                    <svg lucideArrowLeftRight class="mx-auto h-8 w-8 text-slate-300 mb-2" aria-hidden="true"></svg>
                    <p class="font-semibold text-slate-600">No stock movements recorded yet</p>
                    <p class="text-[11px] mt-0.5">
                      Movements will appear here once adjustments or restocks occur.
                    </p>
                  </td>
                </tr>
              } @else {
                @for (m of movements(); track m.id) {
                  @let qty = m.quantity_change ?? m.quantityChange ?? 0;
                  @let balance = m.balance_after ?? m.balanceAfter ?? 0;
                  @let mType = (m.movement_type ?? m.movementType ?? '').toUpperCase();
                  <tr class="hover:bg-slate-50/75 transition-colors">
                    <td class="px-6 py-3.5 text-slate-500 whitespace-nowrap">
                      {{ formatTimestamp(m) }}
                    </td>
                    <td class="px-4 py-3.5 font-mono font-bold text-slate-900">{{ m.sku }}</td>
                    <td class="px-4 py-3.5 font-medium text-slate-800 max-w-xs truncate">
                      {{ m.product_title || m.productTitle || '-' }}
                    </td>
                    <td class="px-4 py-3.5">
                      <span
                        [class]="
                          'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ring-1 ' +
                          getBadgeClass(mType)
                        "
                      >
                        @switch (mType) {
                          @case ('RESTOCK') {
                            <svg lucidePlusCircle class="h-3 w-3" aria-hidden="true"></svg>
                          }
                          @case ('ADJUSTMENT') {
                            <svg lucideArrowLeftRight class="h-3 w-3" aria-hidden="true"></svg>
                          }
                          @case ('RETURN') {
                            <svg lucideRotateCcw class="h-3 w-3" aria-hidden="true"></svg>
                          }
                          @default {
                            <svg lucideMinusCircle class="h-3 w-3" aria-hidden="true"></svg>
                          }
                        }
                        <span>{{ mType || 'OTHER' }}</span>
                      </span>
                    </td>
                    <td class="px-4 py-3.5">
                      <span
                        [class]="
                          'font-mono font-bold text-xs ' +
                          (qty > 0
                            ? 'text-emerald-600'
                            : qty < 0
                              ? 'text-rose-600'
                              : 'text-slate-600')
                        "
                      >
                        {{ qty > 0 ? '+' + qty : qty }} units
                      </span>
                    </td>
                    <td class="px-4 py-3.5 font-mono font-semibold text-slate-900">
                      {{ balance }} units
                    </td>
                    <td class="px-6 py-3.5 text-slate-600 max-w-xs truncate">
                      {{ m.notes || m.reference_id || m.referenceId || 'Standard adjustment' }}
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <div class="flex items-center justify-between border-t border-slate-200 bg-slate-50/50 px-6 py-3 text-xs text-slate-500">
          <div>
            Showing <strong class="text-slate-800">{{ movements().length }}</strong> of
            <strong class="text-slate-800">{{ totalCount() }}</strong> movements
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="prevPage()"
              [disabled]="offset() === 0 || isLoading()"
              class="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              (click)="nextPage()"
              [disabled]="offset() + pageSize >= totalCount() || isLoading()"
              class="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class MovementsPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);

  protected readonly movements = signal<StockMovement[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly isLoading = signal(true);
  protected readonly movementType = signal('all');
  protected readonly skuSearch = signal('');
  protected readonly offset = signal(0);
  protected readonly pageSize = 30;

  protected readonly tabs = [
    { id: 'all', label: 'All Movements' },
    { id: 'RESTOCK', label: 'Restock' },
    { id: 'ADJUSTMENT', label: 'Adjustment' },
    { id: 'RETURN', label: 'Return' },
    { id: 'PURCHASE', label: 'Purchase' },
  ];

  ngOnInit(): void {
    void this.loadMovements();
  }

  protected async loadMovements(): Promise<void> {
    this.isLoading.set(true);
    try {
      const res = await this.api.fetchStockMovements({
        movement_type: this.movementType(),
        sku: this.skuSearch().trim() || undefined,
        limit: this.pageSize,
        offset: this.offset(),
      });
      this.movements.set(res.results || []);
      this.totalCount.set(res.count || 0);
    } catch (err) {
      console.error('Failed to load stock movements:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSkuChange(val: string): void {
    this.skuSearch.set(val);
    this.offset.set(0);
    void this.loadMovements();
  }

  protected onTypeChange(tabId: string): void {
    this.movementType.set(tabId);
    this.offset.set(0);
    void this.loadMovements();
  }

  protected prevPage(): void {
    this.offset.update((o) => Math.max(0, o - this.pageSize));
    void this.loadMovements();
  }

  protected nextPage(): void {
    this.offset.update((o) => o + this.pageSize);
    void this.loadMovements();
  }

  protected formatTimestamp(m: StockMovement): string {
    const val = m.created_at || m.createdAt;
    return val ? new Date(val).toLocaleString() : '-';
  }

  protected getBadgeClass(type: string): string {
    switch (type) {
      case 'RESTOCK':
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case 'ADJUSTMENT':
        return 'bg-blue-50 text-blue-700 ring-blue-600/20';
      case 'RETURN':
        return 'bg-purple-50 text-purple-700 ring-purple-600/20';
      case 'PURCHASE':
        return 'bg-amber-50 text-amber-700 ring-amber-600/20';
      case 'RESERVATION':
        return 'bg-rose-50 text-rose-700 ring-rose-600/20';
      default:
        return 'bg-slate-100 text-slate-700 ring-slate-200';
    }
  }
}
