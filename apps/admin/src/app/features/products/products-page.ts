import { CurrencyPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  LucideCircleCheck,
  LucideCircleX,
  LucideEdit,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideShirt,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService, AdminProduct } from '../../core/services/admin-api.service';
import { ProductThumbnailComponent } from '../../shared/components/product-thumbnail/product-thumbnail';

@Component({
  selector: 'app-products-page',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    CurrencyPipe,
    ProductThumbnailComponent,
    LucideShirt,
    LucideSearch,
    LucidePlus,
    LucideRefreshCw,
    LucideEdit,
    LucideCircleCheck,
    LucideCircleX,
  ],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="products-table-heading" class="text-2xl font-bold tracking-tight text-neutral-900">
            Product Catalog
          </h1>
          <p class="mt-1 text-xs text-neutral-500">
            Publish products, manage sizing variants, configure pricing and control visibility.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="loadProducts()"
            class="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 transition cursor-pointer"
          >
            <svg
              lucideRefreshCw
              [class]="'h-3.5 w-3.5 ' + (isLoading() ? 'animate-spin' : '')"
              aria-hidden="true"
            ></svg>
            <span>Sync</span>
          </button>
          <a
            routerLink="/products/new"
            class="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 hover:bg-[#944434] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors"
          >
            <svg lucidePlus class="h-3.5 w-3.5" aria-hidden="true"></svg>
            <span>Add New Product</span>
          </a>
        </div>
      </div>

      <div class="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative flex-1 min-w-0 max-w-md">
            <label for="products-search-input" class="visually-hidden">Search products</label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-neutral-400"
              aria-hidden="true"
            ></svg>
            <input
              id="products-search-input"
              name="productsSearch"
              type="search"
              spellcheck="false"
              placeholder="Search by title, category, or slug..."
              [ngModel]="search()"
              (ngModelChange)="onSearchChange($event)"
              class="w-full rounded-lg border border-neutral-200 bg-neutral-50/50 pl-9 pr-4 py-2 text-xs text-neutral-800 placeholder-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-hidden"
            />
          </div>

          <div class="text-xs text-neutral-500 font-medium">
            Catalog Items: <strong class="text-neutral-900 font-mono">{{ totalCount() }}</strong>
          </div>
        </div>

        <div class="border-b border-neutral-200 -mb-1 pt-1">
          <nav class="flex space-x-2 overflow-x-auto pb-px" aria-label="Department Tabs">
            @for (tab of departmentTabs; track tab.id) {
              <button
                type="button"
                (click)="onDeptTab(tab.id)"
                [class]="
                  'whitespace-nowrap px-4 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ' +
                  (deptFilter() === tab.id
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

      <div class="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xs">
        <div
          tabindex="0"
          role="region"
          aria-labelledby="products-table-heading"
          class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
        >
          <table class="w-full text-left text-xs min-w-[760px]">
            <caption class="visually-hidden">Published catalog products</caption>
            <thead class="border-b border-neutral-200 bg-neutral-50/80 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <tr>
                <th scope="col" class="px-6 py-3.5">Product</th>
                <th scope="col" class="px-4 py-3.5">Category</th>
                <th scope="col" class="px-4 py-3.5">Department</th>
                <th scope="col" class="px-4 py-3.5">Base Price</th>
                <th scope="col" class="px-4 py-3.5">Variants / Total Units</th>
                <th scope="col" class="px-4 py-3.5 text-center">Status</th>
                <th scope="col" class="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-100">
              @if (isLoading()) {
                <tr>
                  <td colspan="7" class="px-6 py-12 text-center text-neutral-400">
                    <div class="flex items-center justify-center gap-2">
                      <div class="h-4 w-4 animate-spin rounded-full border-2 border-neutral-300 border-t-neutral-800"></div>
                      <span>Loading products...</span>
                    </div>
                  </td>
                </tr>
              } @else if (products().length === 0) {
                <tr>
                  <td colspan="7" class="px-6 py-12 text-center text-neutral-400">
                    <svg lucideShirt class="mx-auto h-8 w-8 text-neutral-300 mb-2" aria-hidden="true"></svg>
                    <p class="font-semibold text-neutral-700">No products found</p>
                    <p class="text-[11px] mt-0.5 text-neutral-400">
                      Try searching a different keyword or create one.
                    </p>
                  </td>
                </tr>
              } @else {
                @for (p of products(); track p.id) {
                  <tr class="hover:bg-neutral-50/80 transition-colors">
                    <td class="px-6 py-3.5">
                      <div class="flex items-center gap-3">
                        <app-product-thumbnail
                          [src]="p.thumbnail"
                          [alt]="p.title"
                          className="h-10 w-10 rounded-lg object-cover bg-neutral-100 border border-neutral-200 shrink-0"
                          fallbackClassName="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400 border border-neutral-200 shrink-0"
                        />
                        <div class="min-w-0 max-w-xs">
                          <a
                            [routerLink]="['/products', p.id, 'edit']"
                            class="font-bold text-neutral-900 hover:text-[#944434] transition-colors block truncate"
                          >
                            {{ p.title }}
                          </a>
                          <span class="font-mono text-[11px] text-neutral-400 block truncate">
                            /{{ p.slug }}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td class="px-4 py-3.5 text-neutral-700 font-medium">
                      {{ p.category?.name || 'General' }}
                    </td>
                    <td class="px-4 py-3.5">
                      <span class="inline-block rounded-md bg-neutral-100 px-2 py-0.5 font-semibold text-[11px] capitalize text-neutral-700 border border-neutral-200">
                        {{ p.department }}
                      </span>
                    </td>
                    <td class="px-4 py-3.5 font-bold font-mono text-neutral-900 tabular-nums">
                      {{ Number(p.base_price) | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </td>
                    <td class="px-4 py-3.5">
                      <div class="flex items-center gap-1.5 text-neutral-700">
                        <span class="font-semibold">{{ p.variants?.length || 0 }} variants</span>
                        <span class="text-neutral-300">•</span>
                        <span class="font-mono text-neutral-600">
                          {{ p.total_stock ?? 0 }} in stock
                        </span>
                      </div>
                    </td>
                    <td class="px-4 py-3.5 text-center">
                      <button
                        type="button"
                        (click)="handleToggleActive(p.id, p.is_active)"
                        [class]="
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold transition cursor-pointer ' +
                          (p.is_active
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20'
                            : 'bg-neutral-100 text-neutral-500')
                        "
                      >
                        @if (p.is_active) {
                          <svg lucideCircleCheck class="h-3 w-3" aria-hidden="true"></svg>
                          <span>Active</span>
                        } @else {
                          <svg lucideCircleX class="h-3 w-3" aria-hidden="true"></svg>
                          <span>Inactive</span>
                        }
                      </button>
                    </td>
                    <td class="px-6 py-3.5 text-right">
                      <a
                        [routerLink]="['/products', p.id, 'edit']"
                        class="inline-flex items-center gap-1 font-semibold text-neutral-900 hover:text-[#944434] underline text-xs transition-colors"
                      >
                        <svg lucideEdit class="h-3.5 w-3.5" aria-hidden="true"></svg>
                        <span>Edit</span>
                      </a>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <div class="flex items-center justify-between border-t border-neutral-200 bg-neutral-50/50 px-6 py-3.5 text-xs text-neutral-500">
          <div>
            Showing <strong class="text-neutral-800">{{ products().length }}</strong> of
            <strong class="text-neutral-800">{{ totalCount() }}</strong> products
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              (click)="prevPage()"
              [disabled]="offset() === 0 || isLoading()"
              class="rounded-lg border border-neutral-200 bg-white px-3 py-1 font-semibold text-neutral-700 disabled:opacity-40 hover:bg-neutral-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              (click)="nextPage()"
              [disabled]="offset() + pageSize >= totalCount() || isLoading()"
              class="rounded-lg border border-neutral-200 bg-white px-3 py-1 font-semibold text-neutral-700 disabled:opacity-40 hover:bg-neutral-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ProductsPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly Number = Number;
  protected readonly products = signal<AdminProduct[]>([]);
  protected readonly totalCount = signal(0);
  protected readonly isLoading = signal(true);
  protected readonly search = signal('');
  protected readonly deptFilter = signal('ALL');
  protected readonly offset = signal(0);
  protected readonly pageSize = 25;

  protected readonly departmentTabs = [
    { id: 'ALL', label: 'All Departments' },
    { id: 'men', label: 'Men' },
    { id: 'women', label: 'Women' },
    { id: 'kids', label: 'Kids' },
    { id: 'unisex', label: 'Unisex' },
  ];

  private querySub?: Subscription;

  ngOnInit(): void {
    this.querySub = this.route.queryParamMap.subscribe((qp) => {
      const qSearch = qp.get('search');
      if (qSearch !== null && qSearch !== this.search()) {
        this.search.set(qSearch);
        this.offset.set(0);
      }
      void this.loadProducts();
    });
  }

  protected async loadProducts(): Promise<void> {
    this.isLoading.set(true);
    try {
      const res = await this.api.fetchAdminProducts({
        search: this.search().trim() || undefined,
        department: this.deptFilter(),
        limit: this.pageSize,
        offset: this.offset(),
      });
      this.products.set(res.results || []);
      this.totalCount.set(res.count || 0);
    } catch (err) {
      console.error('Failed to load products:', err);
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onSearchChange(val: string): void {
    this.search.set(val);
    this.offset.set(0);
    void this.loadProducts();
  }

  protected onDeptTab(tabId: string): void {
    this.deptFilter.set(tabId);
    this.offset.set(0);
    void this.loadProducts();
  }

  protected prevPage(): void {
    this.offset.update((o) => Math.max(0, o - this.pageSize));
    void this.loadProducts();
  }

  protected nextPage(): void {
    this.offset.update((o) => o + this.pageSize);
    void this.loadProducts();
  }

  protected async handleToggleActive(id: number, currentActive: boolean): Promise<void> {
    try {
      await this.api.patchAdminProduct(id, { is_active: !currentActive });
      this.products.update((prev) =>
        prev.map((p) => (p.id === id ? { ...p, is_active: !currentActive } : p)),
      );
    } catch (err) {
      console.error('Failed to toggle product status:', err);
    }
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }
}
