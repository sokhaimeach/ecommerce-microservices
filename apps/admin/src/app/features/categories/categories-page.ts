import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LucideFolderTree, LucideRefreshCw, LucideSearch, LucideShirt } from '@lucide/angular';
import { AdminApiService, AdminCategory, AdminProduct } from '../../core/services/admin-api.service';

interface CategoryRow extends AdminCategory {
  products: number;
  activeProducts: number;
  stock: number;
}

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideFolderTree, LucideRefreshCw, LucideSearch, LucideShirt],
  template: `
    <div class="space-y-6 pb-10">
      <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div class="mb-2 inline-flex items-center gap-2 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-800 ring-1 ring-amber-700/15">
            Catalog taxonomy
          </div>
          <h1 class="text-2xl font-bold tracking-tight text-neutral-900">Category Management</h1>
          <p class="mt-1 max-w-2xl text-xs leading-5 text-neutral-500">
            Review category coverage, active assortment, and available stock across the storefront.
          </p>
        </div>
        <div class="flex gap-2">
          <button type="button" (click)="load()" [disabled]="loading()" class="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 shadow-xs hover:bg-neutral-50 disabled:opacity-50">
            <svg lucideRefreshCw [class]="'size-3.5 ' + (loading() ? 'animate-spin' : '')"></svg>Refresh
          </button>
          <a routerLink="/products/new" class="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-800">
            <svg lucideShirt class="size-3.5"></svg>Add product
          </a>
        </div>
      </header>

      <section class="grid gap-4 sm:grid-cols-3" aria-label="Category summary">
        @for (metric of metrics(); track metric.label) {
          <article class="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs">
            <p class="text-[10px] font-bold uppercase tracking-[0.15em] text-neutral-400">{{ metric.label }}</p>
            <p class="mt-2 text-2xl font-black tracking-tight text-neutral-900">{{ metric.value }}</p>
            <p class="mt-1 text-[11px] text-neutral-500">{{ metric.help }}</p>
          </article>
        }
      </section>

      <section class="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-xs">
        <div class="flex flex-col gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="relative w-full sm:max-w-sm">
            <label for="category-search" class="visually-hidden">Search categories</label>
            <svg lucideSearch class="pointer-events-none absolute left-3 top-2.5 size-4 text-neutral-400"></svg>
            <input id="category-search" type="search" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Search category or department" class="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-3 text-xs outline-hidden focus:border-neutral-900" />
          </div>
          <p class="text-[11px] text-neutral-500"><span class="font-bold text-neutral-700">Read-only overview.</span> Category writes require a catalog API.</p>
        </div>

        @if (error()) {
          <div role="alert" class="m-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">{{ error() }}</div>
        } @else if (loading()) {
          <div class="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">@for (item of [1,2,3,4,5,6]; track item) { <div class="h-32 animate-pulse rounded-xl bg-neutral-100"></div> }</div>
        } @else if (filteredRows().length === 0) {
          <div class="p-12 text-center"><svg lucideFolderTree class="mx-auto size-9 text-neutral-300"></svg><p class="mt-3 text-sm font-bold text-neutral-800">No categories found</p><p class="mt-1 text-xs text-neutral-500">Adjust the search or refresh catalog data.</p></div>
        } @else {
          <div class="grid gap-px bg-neutral-200 sm:grid-cols-2 xl:grid-cols-3">
            @for (category of filteredRows(); track category.id) {
              <article class="bg-white p-5 transition hover:bg-neutral-50/70">
                <div class="flex items-start justify-between gap-3">
                  <span class="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><svg lucideFolderTree class="size-5"></svg></span>
                  <span class="rounded-full bg-neutral-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-neutral-600">{{ category.department || 'General' }}</span>
                </div>
                <h2 class="mt-4 text-sm font-bold text-neutral-900">{{ category.name }}</h2>
                <p class="mt-0.5 font-mono text-[10px] text-neutral-400">/{{ category.slug }}</p>
                <dl class="mt-4 grid grid-cols-3 gap-2 border-t border-neutral-100 pt-4 text-center">
                  <div><dt class="text-[9px] uppercase tracking-wide text-neutral-400">Products</dt><dd class="mt-1 text-sm font-bold text-neutral-800">{{ category.products }}</dd></div>
                  <div><dt class="text-[9px] uppercase tracking-wide text-neutral-400">Active</dt><dd class="mt-1 text-sm font-bold text-emerald-700">{{ category.activeProducts }}</dd></div>
                  <div><dt class="text-[9px] uppercase tracking-wide text-neutral-400">Stock</dt><dd class="mt-1 text-sm font-bold text-neutral-800">{{ category.stock }}</dd></div>
                </dl>
                <a routerLink="/products" [queryParams]="{ category: category.slug }" class="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-[#944434] hover:underline">View products <span aria-hidden="true">→</span></a>
              </article>
            }
          </div>
        }
      </section>
    </div>
  `,
})
export class CategoriesPageComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly query = signal('');
  private readonly rows = signal<CategoryRow[]>([]);
  protected readonly filteredRows = computed(() => {
    const query = this.query().trim().toLowerCase();
    return this.rows().filter((row) => !query || [row.name, row.slug, row.department].some((value) => value?.toLowerCase().includes(query)));
  });
  protected readonly metrics = computed(() => [
    { label: 'Categories', value: this.rows().length, help: 'Storefront taxonomy groups' },
    { label: 'Active products', value: this.rows().reduce((sum, row) => sum + row.activeProducts, 0), help: 'Visible products across categories' },
    { label: 'Available units', value: this.rows().reduce((sum, row) => sum + row.stock, 0), help: 'Variant stock represented in catalog' },
  ]);

  ngOnInit(): void { void this.load(); }

  protected async load(): Promise<void> {
    this.loading.set(true); this.error.set(null);
    try {
      const [categories, response] = await Promise.all([this.api.fetchCategories(), this.api.fetchAdminProducts({ limit: 250 })]);
      this.rows.set(categories.map((category) => this.toRow(category, response.results)));
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Unable to load category coverage.');
    } finally { this.loading.set(false); }
  }

  private toRow(category: AdminCategory, products: AdminProduct[]): CategoryRow {
    const matching = products.filter((product) => product.category_id === category.id || product.category?.id === category.id);
    return { ...category, products: matching.length, activeProducts: matching.filter((product) => product.is_active).length, stock: matching.reduce((sum, product) => sum + Number(product.total_stock || 0), 0) };
  }
}
