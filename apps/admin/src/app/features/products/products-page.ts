import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcPaginationComponent,
  EcSkeletonComponent,
  ToastService,
} from '@ec/ui';
import { LucideEdit, LucidePlus, LucideRefreshCw, LucideSearch } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService, AdminProduct } from '../../core/services/admin-api.service';
import { ProductThumbnailComponent } from '../../shared/components/product-thumbnail/product-thumbnail';

@Component({
  selector: 'app-products-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FormsModule,
    ProductThumbnailComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    LucideSearch,
    LucidePlus,
    LucideRefreshCw,
    LucideEdit,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="products-table-heading" class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Product Catalog
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Publish garments, manage variant matrices, configure pricing, and control visibility.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <ec-button variant="outline" size="sm" [loading]="isLoading()" (pressed)="loadProducts()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Sync</span>
          </ec-button>
          <a
            routerLink="/products/new"
            class="inline-flex h-8 items-center gap-1.5 rounded-[var(--ec-radius-sm)] bg-[var(--ec-accent-primary)] px-3 text-xs font-semibold text-[var(--ec-accent-ink)] transition hover:bg-[var(--ec-accent-hover)]"
          >
            <svg lucidePlus class="size-3.5" aria-hidden="true"></svg>
            <span>New product</span>
          </a>
        </div>
      </div>

      <div
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative min-w-0 max-w-md flex-1">
            <label for="products-search-input" class="ec-sr-only">Search products</label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="products-search-input"
              name="productsSearch"
              type="search"
              spellcheck="false"
              placeholder="Search by title, SKU, category, or slug..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-4 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)] focus:border-[var(--ec-accent-primary)] focus:outline-none"
            />
          </div>

          <span class="ec-tabular-nums text-xs text-[var(--ec-text-secondary)]">
            Catalog items: <strong class="text-[var(--ec-text-primary)]">{{ totalCount() }}</strong>
          </span>
        </div>

        <nav
          class="flex gap-1 overflow-x-auto border-t border-[var(--ec-border-subtle)] pt-3"
          aria-label="Department filters"
        >
          @for (tab of departmentTabs; track tab.id) {
            <button
              type="button"
              (click)="onDeptTab(tab.id)"
              [attr.aria-pressed]="deptFilter() === tab.id"
              [class]="
                'whitespace-nowrap rounded-[var(--ec-radius-sm)] px-3 py-1.5 text-xs font-semibold transition ' +
                (deptFilter() === tab.id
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
            <ec-alert tone="danger" title="Could not load catalog">
              <p>{{ err }}</p>
              <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadProducts()">
                Retry
              </ec-button>
            </ec-alert>
          </div>
        } @else if (isLoading()) {
          <div class="space-y-3 p-5" aria-busy="true">
            <ec-skeleton variant="text" width="100%" height="2.5rem" />
            <ec-skeleton variant="text" width="100%" height="2.5rem" />
            <ec-skeleton variant="text" width="100%" height="2.5rem" />
          </div>
        } @else if (products().length === 0) {
          <div class="p-8">
            <ec-empty-state
              title="No products found"
              description="Try a different search filter or publish a new product."
            />
          </div>
        } @else {
          <div
            tabindex="0"
            role="region"
            aria-labelledby="products-table-heading"
            class="overflow-x-auto"
          >
            <table class="min-w-[780px] w-full text-left text-xs">
              <caption class="ec-sr-only">Published catalog products</caption>
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-5 py-3">Product</th>
                  <th scope="col" class="px-4 py-3">Category</th>
                  <th scope="col" class="px-4 py-3">Department</th>
                  <th scope="col" class="px-4 py-3">Base Price</th>
                  <th scope="col" class="px-4 py-3">Variants / Stock</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (p of products(); track p.id) {
                  <tr class="transition-colors hover:bg-[var(--ec-bg-subtle)]">
                    <td class="px-5 py-3">
                      <div class="flex items-center gap-3">
                        <app-product-thumbnail
                          [src]="p.thumbnail || p.images?.[0]?.image_url || ''"
                          [alt]="p.title"
                          className="h-11 w-9 shrink-0 rounded border border-[var(--ec-border-subtle)] object-cover bg-[var(--ec-bg-subtle)]"
                        />
                        <div class="min-w-0">
                          <a
                            [routerLink]="['/products', p.id, 'edit']"
                            class="block truncate font-semibold text-[var(--ec-text-primary)] hover:underline"
                          >
                            {{ p.title }}
                          </a>
                          <span class="ec-tabular-nums text-[11px] text-[var(--ec-text-muted)]">
                            /{{ p.slug }}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">
                      {{ p.category?.name || 'Uncategorized' }}
                    </td>
                    <td class="px-4 py-3 capitalize text-[var(--ec-text-secondary)]">
                      {{ p.department }}
                    </td>
                    <td class="px-4 py-3">
                      <ec-money [amountUsd]="toNumber(p.base_price)" size="sm" />
                    </td>
                    <td class="ec-tabular-nums px-4 py-3 text-[var(--ec-text-primary)]">
                      {{ p.variants?.length ?? 0 }} SKUs · {{ p.total_stock ?? 0 }} units
                    </td>
                    <td class="px-4 py-3">
                      <button
                        type="button"
                        (click)="toggleActive(p)"
                        [disabled]="togglingId() === p.id"
                        [attr.aria-label]="(p.is_active ? 'Hide ' : 'Publish ') + p.title"
                      >
                        <ec-badge [tone]="p.is_active ? 'success' : 'neutral'" size="sm">
                          {{ p.is_active ? 'Active' : 'Draft' }}
                        </ec-badge>
                      </button>
                    </td>
                    <td class="px-5 py-3 text-right">
                      <a
                        [routerLink]="['/products', p.id, 'edit']"
                        class="inline-flex items-center gap-1 rounded border border-[var(--ec-border-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ec-text-primary)] transition hover:bg-[var(--ec-bg-subtle)]"
                      >
                        <svg lucideEdit class="size-3.5" aria-hidden="true"></svg>
                        <span>Edit</span>
                      </a>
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
export class ProductsPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  protected readonly products = signal<AdminProduct[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly isLoading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly search = signal('');
  protected readonly deptFilter = signal('ALL');
  protected readonly currentPage = signal(1);
  protected readonly togglingId = signal<number | null>(null);
  protected readonly pageSize = 20;

  protected readonly departmentTabs = [
    { id: 'ALL', label: 'All Departments' },
    { id: 'clothes', label: 'Clothes' },
    { id: 'shoes', label: 'Shoes' },
    { id: 'accessories', label: 'Accessories' },
  ];

  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private querySub: Subscription | null = null;

  ngOnInit(): void {
    this.querySub = this.route.queryParamMap.subscribe((params) => {
      const q = params.get('search') || params.get('category') || '';
      if (q) this.search.set(q);
      void this.loadProducts();
    });
  }

  protected toNumber(val: number | string): number {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }

  protected async loadProducts(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const res = await this.api.fetchAdminProducts({
        search: this.search().trim() || undefined,
        department: this.deptFilter(),
        limit: this.pageSize,
        offset: (this.currentPage() - 1) * this.pageSize,
      });
      this.products.set(res.results);
      this.totalCount.set(res.count);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSearchChange(val: string): void {
    this.search.set(val);
    this.currentPage.set(1);
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => void this.loadProducts(), 250);
  }

  protected onDeptTab(id: string): void {
    this.deptFilter.set(id);
    this.currentPage.set(1);
    void this.loadProducts();
  }

  protected onPageChange(page: number): void {
    this.currentPage.set(page);
    void this.loadProducts();
  }

  protected async toggleActive(product: AdminProduct): Promise<void> {
    this.togglingId.set(product.id);
    try {
      const updated = await this.api.patchAdminProduct(product.id, {
        is_active: !product.is_active,
      });
      this.products.update((list) => list.map((item) => (item.id === product.id ? updated : item)));
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Status update failed',
        description: err instanceof Error ? err.message : 'Unable to update product visibility.',
      });
    } finally {
      this.togglingId.set(null);
    }
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    if (this.searchTimer) clearTimeout(this.searchTimer);
  }
}
