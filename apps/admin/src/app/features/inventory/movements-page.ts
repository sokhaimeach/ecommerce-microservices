import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { StockMovement } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcBadgeTone,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
} from '@ec/ui';
import { LucideArrowLeft, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { AdminApiService } from '../../core/services/admin-api.service';

@Component({
  selector: 'app-movements-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FormsModule,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    LucideArrowLeft,
    LucideSearch,
    LucideRefreshCw,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <a
            routerLink="/inventory"
            class="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]"
          >
            <svg lucideArrowLeft class="size-3" aria-hidden="true"></svg>
            <span>Back to inventory matrix</span>
          </a>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Stock Movements Ledger
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Immutable audit trail of restocks, manual adjustments, returns, and order allocations.
          </p>
        </div>

        <ec-button variant="outline" size="sm" [loading]="isLoading()" (pressed)="loadMovements()">
          <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
          <span>Refresh ledger</span>
        </ec-button>
      </div>

      <div
        class="flex flex-col gap-3 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="relative max-w-sm flex-1">
          <label for="movements-sku-search" class="ec-sr-only">Filter by SKU</label>
          <svg
            lucideSearch
            class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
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
            class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-4 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)]"
          />
        </div>

        <div class="flex items-center gap-1 overflow-x-auto rounded-[var(--ec-radius-sm)] bg-[var(--ec-bg-subtle)] p-1 text-xs">
          @for (tab of tabs; track tab.id) {
            <button
              type="button"
              (click)="onTypeChange(tab.id)"
              [attr.aria-pressed]="movementType() === tab.id"
              [class]="
                'whitespace-nowrap rounded px-3 py-1 font-semibold transition ' +
                (movementType() === tab.id
                  ? 'bg-[var(--ec-bg-surface)] text-[var(--ec-text-primary)]'
                  : 'text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]')
              "
            >
              {{ tab.label }}
            </button>
          }
        </div>
      </div>

      <section
        class="overflow-hidden rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)]"
      >
        @if (error(); as err) {
          <div class="p-4">
            <ec-alert tone="danger" title="Unable to load movements">
              <p>{{ err }}</p>
              <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadMovements()">
                Retry
              </ec-button>
            </ec-alert>
          </div>
        } @else if (isLoading()) {
          <div class="space-y-3 p-5" aria-busy="true">
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
            <ec-skeleton variant="text" width="100%" height="2.25rem" />
          </div>
        } @else if (movements().length === 0) {
          <div class="p-8">
            <ec-empty-state
              title="No stock movements recorded"
              description="Inbound restocks, adjustments, and order reservations will appear in this ledger."
            />
          </div>
        } @else {
          <div class="overflow-x-auto">
            <table class="min-w-[780px] w-full text-left text-xs">
              <caption class="ec-sr-only">Immutable stock movement ledger</caption>
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-5 py-3">Timestamp</th>
                  <th scope="col" class="px-4 py-3">SKU</th>
                  <th scope="col" class="px-4 py-3">Product</th>
                  <th scope="col" class="px-4 py-3">Type</th>
                  <th scope="col" class="px-4 py-3">Delta</th>
                  <th scope="col" class="px-4 py-3">Balance After</th>
                  <th scope="col" class="px-5 py-3">Reference &amp; Notes</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (m of movements(); track m.id) {
                  <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]">
                    <td class="ec-tabular-nums whitespace-nowrap px-5 py-3 text-[var(--ec-text-secondary)]">
                      {{ formatDate(m.createdAt) }}
                    </td>
                    <td class="ec-tabular-nums px-4 py-3 font-semibold text-[var(--ec-text-primary)]">
                      {{ m.sku }}
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-primary)]">
                      {{ m.productTitle }}
                    </td>
                    <td class="px-4 py-3">
                      <ec-badge [tone]="movementTone(m.movementType)" size="sm">
                        {{ m.movementType }}
                      </ec-badge>
                    </td>
                    <td
                      class="ec-tabular-nums px-4 py-3 font-bold"
                      [class.text-[var(--ec-status-success-text)]]="m.quantityChange > 0"
                      [class.text-[var(--ec-status-danger-text)]]="m.quantityChange < 0"
                    >
                      {{ m.quantityChange > 0 ? '+' : '' }}{{ m.quantityChange }}
                    </td>
                    <td class="ec-tabular-nums px-4 py-3 font-semibold text-[var(--ec-text-primary)]">
                      {{ m.balanceAfter }}
                    </td>
                    <td class="px-5 py-3 text-[var(--ec-text-secondary)]">
                      @if (orderReference(m.referenceId); as ordRef) {
                        <a
                          [routerLink]="['/orders', ordRef]"
                          class="ec-tabular-nums mr-2 font-semibold text-[var(--ec-accent-primary)] hover:underline"
                        >
                          {{ ordRef }}
                        </a>
                      } @else if (m.referenceId) {
                        <span class="ec-tabular-nums mr-2 font-medium text-[var(--ec-text-primary)]">
                          {{ m.referenceId }}
                        </span>
                      }
                      <span>{{ m.notes || '' }}</span>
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
    </div>
  `,
})
export class MovementsPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);

  protected readonly movements = signal<StockMovement[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly isLoading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly skuSearch = signal('');
  protected readonly movementType = signal('all');
  protected readonly currentPage = signal(1);
  protected readonly pageSize = 30;

  protected readonly tabs = [
    { id: 'all', label: 'All' },
    { id: 'RESTOCK', label: 'Restock' },
    { id: 'PURCHASE', label: 'Purchase' },
    { id: 'ADJUSTMENT', label: 'Adjustment' },
    { id: 'RETURN', label: 'Return' },
  ];

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    void this.loadMovements();
  }

  protected async loadMovements(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const res = await this.api.fetchStockMovements({
        movement_type: this.movementType(),
        sku: this.skuSearch().trim() || undefined,
        limit: this.pageSize,
        offset: (this.currentPage() - 1) * this.pageSize,
      });
      this.movements.set(res.results);
      this.totalCount.set(res.count);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Unable to load movements.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSkuChange(val: string): void {
    this.skuSearch.set(val);
    this.currentPage.set(1);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadMovements(), 250);
  }

  protected onTypeChange(typeId: string): void {
    this.movementType.set(typeId);
    this.currentPage.set(1);
    void this.loadMovements();
  }

  protected onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.loadMovements();
  }

  protected formatDate(iso: string): string {
    return iso ? new Date(iso).toLocaleString() : '-';
  }

  protected orderReference(ref?: string | null): string | null {
    if (!ref) return null;
    return /^(?:ORD-|CEC-)/i.test(ref.trim()) ? ref.trim() : null;
  }

  protected movementTone(type: string): EcBadgeTone {
    switch (type.toUpperCase()) {
      case 'RESTOCK':
      case 'RETURN':
        return 'success';
      case 'PURCHASE':
        return 'info';
      case 'ADJUSTMENT':
        return 'warning';
      default:
        return 'neutral';
    }
  }
}
