import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { Product } from '@ec/types';
import {
  EcAlertComponent,
  EcBreadcrumbItem,
  EcBreadcrumbsComponent,
  EcButtonComponent,
  EcCheckboxComponent,
  EcDrawerComponent,
  EcEmptyStateComponent,
  EcPaginationComponent,
  EcSelectComponent,
  EcSelectOption,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card';

interface ActiveFilterChip {
  readonly key: string;
  readonly label: string;
}

const AUDIENCE_OPTIONS: readonly EcSelectOption[] = [
  { value: '', label: 'All Audiences' },
  { value: 'men', label: 'Men' },
  { value: 'women', label: 'Women' },
  { value: 'unisex', label: 'Unisex' },
  { value: 'kids', label: 'Kids' },
];

const DEPARTMENT_OPTIONS: readonly EcSelectOption[] = [
  { value: '', label: 'All Departments' },
  { value: 'clothes', label: 'Apparel' },
  { value: 'shoes', label: 'Footwear' },
  { value: 'accessories', label: 'Accessories' },
];

const SIZE_OPTIONS: readonly string[] = ['XS', 'S', 'M', 'L', 'XL'];

const SORT_OPTIONS: readonly EcSelectOption[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

const PAGE_SIZE = 12;

@Component({
  selector: 'app-catalog-page',
  standalone: true,
  imports: [
    ProductCardComponent,
    EcBreadcrumbsComponent,
    EcSelectComponent,
    EcCheckboxComponent,
    EcButtonComponent,
    EcDrawerComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    EcEmptyStateComponent,
    EcAlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12">
      <ec-breadcrumbs [items]="breadcrumbs" />

      <!-- Header -->
      <div
        class="mt-4 flex flex-col justify-between gap-4 border-b border-ec-border pb-6 md:flex-row md:items-end"
      >
        <div>
          <h1
            class="text-ec-ink"
            style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
          >
            Complete Collection
          </h1>
          <p class="mt-1 text-sm text-ec-ink-secondary">
            Filter by audience, department, size, and availability.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <span class="ec-tabular-nums text-xs font-semibold text-ec-ink-secondary">
            {{ totalItems() }} {{ totalItems() === 1 ? 'piece' : 'pieces' }}
          </span>

          <div class="w-48">
            <ec-select
              ariaLabel="Sort products"
              size="sm"
              [options]="sortOptions"
              (valueChange)="updateFilter('sort', $event)"
            />
          </div>

          <div class="lg:hidden">
            <ec-button variant="outline" size="sm" (pressed)="mobileFiltersOpen.set(true)">
              Filters
              @if (activeChips().length > 0) {
                ({{ activeChips().length }})
              }
            </ec-button>
          </div>
        </div>
      </div>

      <!-- Active Filter Chips -->
      @if (activeChips().length > 0) {
        <div class="mt-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
          @for (chip of activeChips(); track chip.key) {
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-[6px] border border-ec-border bg-ec-subtle px-2.5 py-1 text-xs font-medium text-ec-ink hover:border-ec-accent"
              (click)="removeFilter(chip.key)"
            >
              <span>{{ chip.label }}</span>
              <span aria-hidden="true">×</span>
            </button>
          }
          <button
            type="button"
            class="text-xs font-semibold text-ec-accent hover:underline"
            (click)="clearAllFilters()"
          >
            Clear all filters
          </button>
        </div>
      }

      <!-- Main Grid: Desktop Sidebar + Product Grid -->
      <div class="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <!-- Desktop Filter Sidebar -->
        <aside class="hidden lg:col-span-3 lg:block" aria-label="Catalog filters">
          <div class="sticky top-24 flex flex-col gap-6 rounded-[10px] border border-ec-border bg-ec-surface p-5">
            <div class="flex flex-col gap-2">
              <label class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Audience
              </label>
              <ec-select
                ariaLabel="Filter by audience"
                size="sm"
                [options]="audienceOptions"
                (valueChange)="updateFilter('audience', $event)"
              />
            </div>

            <div class="flex flex-col gap-2">
              <label class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Department
              </label>
              <ec-select
                ariaLabel="Filter by department"
                size="sm"
                [options]="departmentOptions"
                (valueChange)="updateFilter('dept', $event)"
              />
            </div>

            <div class="flex flex-col gap-2">
              <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Size
              </span>
              <div class="flex flex-wrap gap-1.5">
                @for (sz of sizeOptions; track sz) {
                  <button
                    type="button"
                    class="min-w-10 rounded-[6px] border px-2.5 py-1.5 text-xs font-semibold transition-colors"
                    [class.border-ec-accent]="selectedSize() === sz"
                    [class.bg-ec-accent]="selectedSize() === sz"
                    [class.text-ec-accent-ink]="selectedSize() === sz"
                    [class.border-ec-border]="selectedSize() !== sz"
                    [class.bg-ec-surface]="selectedSize() !== sz"
                    [class.text-ec-ink]="selectedSize() !== sz"
                    [attr.aria-pressed]="selectedSize() === sz"
                    (click)="toggleSize(sz)"
                  >
                    {{ sz }}
                  </button>
                }
              </div>
            </div>

            <div class="border-t border-ec-border pt-4">
              <ec-checkbox
                label="In stock only"
                (checkedChange)="updateFilter('in_stock', $event ? 'true' : null)"
              />
            </div>

            @if (activeChips().length > 0) {
              <ec-button variant="outline" size="sm" [fullWidth]="true" (pressed)="clearAllFilters()">
                Clear all filters
              </ec-button>
            }
          </div>
        </aside>

        <!-- Results Area -->
        <section class="lg:col-span-9" aria-label="Product results">
          @if (errorMessage()) {
            <ec-alert tone="danger" title="Could not load catalog">
              {{ errorMessage() }}
              <div ecAlertAction>
                <ec-button variant="outline" size="sm" (pressed)="reload()">Retry</ec-button>
              </div>
            </ec-alert>
          } @else if (loading()) {
            <div class="grid grid-cols-2 gap-4 md:grid-cols-3">
              @for (idx of [1, 2, 3, 4, 5, 6]; track idx) {
                <ec-skeleton variant="product-card" />
              }
            </div>
          } @else if (products().length === 0) {
            <ec-empty-state
              title="No pieces match your filters"
              description="Try clearing one or more active filters to explore the full archive."
            >
              <div ecEmptyAction>
                <ec-button variant="primary" size="md" (pressed)="clearAllFilters()">
                  Clear all filters
                </ec-button>
              </div>
            </ec-empty-state>
          } @else {
            <div class="grid grid-cols-2 gap-4 md:grid-cols-3">
              @for (product of products(); track product.id) {
                <app-product-card [product]="product" />
              }
            </div>

            <div class="mt-8 border-t border-ec-border pt-4">
              <ec-pagination
                [page]="page()"
                [pageSize]="pageSize"
                [totalItems]="totalItems()"
                (pageChange)="goToPage($event)"
              />
            </div>
          }
        </section>
      </div>
    </div>

    <!-- Mobile Filter Bottom Sheet -->
    <ec-drawer
      [open]="mobileFiltersOpen()"
      side="bottom"
      title="Filter Catalog"
      (closed)="mobileFiltersOpen.set(false)"
    >
      <div class="flex flex-col gap-5">
        <div class="flex flex-col gap-2">
          <label class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
            Audience
          </label>
          <ec-select
            ariaLabel="Filter by audience (mobile)"
            [options]="audienceOptions"
            (valueChange)="updateFilter('audience', $event)"
          />
        </div>

        <div class="flex flex-col gap-2">
          <label class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
            Department
          </label>
          <ec-select
            ariaLabel="Filter by department (mobile)"
            [options]="departmentOptions"
            (valueChange)="updateFilter('dept', $event)"
          />
        </div>

        <div class="flex flex-col gap-2">
          <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
            Size
          </span>
          <div class="flex flex-wrap gap-2">
            @for (sz of sizeOptions; track sz) {
              <button
                type="button"
                class="min-w-11 rounded-[6px] border px-3 py-2 text-xs font-semibold"
                [class.border-ec-accent]="selectedSize() === sz"
                [class.bg-ec-accent]="selectedSize() === sz"
                [class.text-ec-accent-ink]="selectedSize() === sz"
                [class.border-ec-border]="selectedSize() !== sz"
                [attr.aria-pressed]="selectedSize() === sz"
                (click)="toggleSize(sz)"
              >
                {{ sz }}
              </button>
            }
          </div>
        </div>
      </div>

      <div ecDrawerFooter class="flex w-full items-center justify-between gap-3">
        <ec-button variant="outline" size="md" (pressed)="clearAllFilters()">Clear all</ec-button>
        <ec-button variant="primary" size="md" (pressed)="mobileFiltersOpen.set(false)">
          Apply Filters
        </ec-button>
      </div>
    </ec-drawer>
  `,
})
export class CatalogPageComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly audienceOptions = AUDIENCE_OPTIONS;
  protected readonly departmentOptions = DEPARTMENT_OPTIONS;
  protected readonly sizeOptions = SIZE_OPTIONS;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly breadcrumbs: readonly EcBreadcrumbItem[] = [
    { label: 'Home', href: '/' },
    { label: 'Catalog' },
  ];

  protected readonly products = signal<readonly Product[]>([]);
  protected readonly totalItems = signal<number>(0);
  protected readonly loading = signal<boolean>(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly mobileFiltersOpen = signal<boolean>(false);

  protected readonly audience = signal<string>('');
  protected readonly dept = signal<string>('');
  protected readonly category = signal<string>('');
  protected readonly subcategory = signal<string>('');
  protected readonly selectedSize = signal<string>('');
  protected readonly inStockOnly = signal<boolean>(false);
  protected readonly sort = signal<string>('featured');
  protected readonly search = signal<string>('');
  protected readonly page = signal<number>(1);

  protected readonly activeChips = computed<readonly ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];
    if (this.audience()) chips.push({ key: 'audience', label: `Audience: ${this.audience()}` });
    if (this.dept()) chips.push({ key: 'dept', label: `Department: ${this.dept()}` });
    if (this.category()) chips.push({ key: 'category', label: `Category: ${this.category()}` });
    if (this.subcategory()) chips.push({ key: 'subcategory', label: `Style: ${this.subcategory()}` });
    if (this.selectedSize()) chips.push({ key: 'size', label: `Size: ${this.selectedSize()}` });
    if (this.inStockOnly()) chips.push({ key: 'in_stock', label: 'In Stock Only' });
    if (this.search()) chips.push({ key: 'search', label: `Query: "${this.search()}"` });
    return chips;
  });

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.syncStateFromParams(params);
        void this.loadProducts();
      });
  }

  protected updateFilter(key: string, value: string | null): void {
    const queryParams: Record<string, string | null> = {
      [key]: value && value.trim().length > 0 ? value.trim() : null,
      page: '1',
    };
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
    });
  }

  protected toggleSize(size: string): void {
    const next = this.selectedSize() === size ? null : size;
    this.updateFilter('size', next);
  }

  protected removeFilter(key: string): void {
    this.updateFilter(key, null);
  }

  protected clearAllFilters(): void {
    this.mobileFiltersOpen.set(false);
    void this.router.navigate(['/catalog']);
  }

  protected goToPage(nextPage: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: String(nextPage) },
      queryParamsHandling: 'merge',
    });
  }

  protected reload(): void {
    void this.loadProducts();
  }

  private syncStateFromParams(params: ParamMap): void {
    this.audience.set(params.get('audience') ?? '');
    this.dept.set(params.get('dept') ?? '');
    this.category.set(params.get('category') ?? '');
    this.subcategory.set(params.get('subcategory') ?? '');
    this.selectedSize.set(params.get('size') ?? '');
    this.inStockOnly.set(params.get('in_stock') === 'true');
    this.sort.set(params.get('sort') ?? 'featured');
    this.search.set(params.get('search') ?? '');
    const parsedPage = Number.parseInt(params.get('page') ?? '1', 10);
    this.page.set(Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1);
  }

  private async loadProducts(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const res = await this.api.fetchCatalogPage({
        audience: this.audience() || undefined,
        department: this.dept() || undefined,
        category: this.category() || undefined,
        subcategory: this.subcategory() || undefined,
        size: this.selectedSize() || undefined,
        in_stock: this.inStockOnly() ? 'true' : undefined,
        sort: this.sort() !== 'featured' ? this.sort() : undefined,
        search: this.search() || undefined,
        page: this.page(),
        page_size: PAGE_SIZE,
      });
      this.products.set(res.items);
      this.totalItems.set(res.total);
    } catch {
      this.errorMessage.set('Unable to load products right now. Please try again.');
      this.products.set([]);
      this.totalItems.set(0);
    } finally {
      this.loading.set(false);
    }
  }
}
