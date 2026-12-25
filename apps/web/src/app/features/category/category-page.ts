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
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest } from 'rxjs';
import { Product } from '@ec/types';
import {
  EcAlertComponent,
  EcBreadcrumbItem,
  EcBreadcrumbsComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcEmptyStateComponent,
  EcPaginationComponent,
  EcSelectComponent,
  EcSelectOption,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card';

const SORT_OPTIONS: readonly EcSelectOption[] = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

const PAGE_SIZE = 12;

@Component({
  selector: 'app-category-page',
  standalone: true,
  imports: [
    RouterLink,
    ProductCardComponent,
    EcBreadcrumbsComponent,
    EcSelectComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    EcEmptyStateComponent,
    EcAlertComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12">
      <ec-breadcrumbs [items]="breadcrumbs()" />

      <header
        class="mt-4 flex flex-col justify-between gap-4 border-b border-ec-border pb-6 md:flex-row md:items-end"
      >
        <div class="max-w-2xl">
          <h1
            class="text-ec-ink"
            style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
          >
            {{ categoryTitle() }}
          </h1>
          @if (categoryDescription()) {
            <p class="mt-2 text-sm leading-relaxed text-ec-ink-secondary">
              {{ categoryDescription() }}
            </p>
          }
        </div>

        <div class="flex items-center gap-3">
          <span class="ec-tabular-nums text-xs font-semibold text-ec-ink-secondary">
            {{ totalItems() }} {{ totalItems() === 1 ? 'piece' : 'pieces' }}
          </span>
          <div class="w-48">
            <ec-select
              ariaLabel="Sort category products"
              size="sm"
              [options]="sortOptions"
              (valueChange)="updateSort($event)"
            />
          </div>
        </div>
      </header>

      <section class="mt-8" aria-label="Category products">
        @if (errorMessage()) {
          <ec-alert tone="danger" title="Could not load category">
            {{ errorMessage() }}
            <div ecAlertAction>
              <ec-button variant="outline" size="sm" (pressed)="reload()">Retry</ec-button>
            </div>
          </ec-alert>
        } @else if (loading()) {
          <div class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            @for (idx of [1, 2, 3, 4, 5, 6, 7, 8]; track idx) {
              <ec-skeleton variant="product-card" />
            }
          </div>
        } @else if (products().length === 0) {
          <ec-empty-state
            title="No pieces in this category yet"
            description="Explore the full CLOTHES archive for all available garments and footwear."
          >
            <div ecEmptyAction>
              <a ecButton ecButtonVariant="primary" routerLink="/catalog">Browse Full Catalog</a>
            </div>
          </ec-empty-state>
        } @else {
          <div class="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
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
  `,
})
export class CategoryPageComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly sortOptions = SORT_OPTIONS;

  protected readonly slug = signal<string>('');
  protected readonly categoryName = signal<string>('');
  protected readonly categoryDescription = signal<string>('');
  protected readonly sort = signal<string>('featured');
  protected readonly page = signal<number>(1);
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly totalItems = signal<number>(0);
  protected readonly loading = signal<boolean>(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly categoryTitle = computed(() => {
    if (this.categoryName()) {
      return this.categoryName();
    }
    return this.slug()
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  });

  protected readonly breadcrumbs = computed<readonly EcBreadcrumbItem[]>(() => [
    { label: 'Home', href: '/' },
    { label: 'Catalog', href: '/catalog' },
    { label: this.categoryTitle() || 'Category' },
  ]);

  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([params, query]) => {
        const nextSlug = params.get('slug') ?? '';
        const parsedPage = Number.parseInt(query.get('page') ?? '1', 10);
        this.slug.set(nextSlug);
        this.sort.set(query.get('sort') ?? 'featured');
        this.page.set(Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1);
        void this.loadCategoryAndProducts(nextSlug);
      });
  }

  protected updateSort(value: string): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { sort: value !== 'featured' ? value : null, page: '1' },
      queryParamsHandling: 'merge',
    });
  }

  protected goToPage(nextPage: number): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: String(nextPage) },
      queryParamsHandling: 'merge',
    });
  }

  protected reload(): void {
    void this.loadCategoryAndProducts(this.slug());
  }

  private async loadCategoryAndProducts(slug: string): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const [categories, pageResult] = await Promise.all([
        this.api.fetchCategories(),
        this.api.fetchCatalogPage({
          category: slug,
          sort: this.sort() !== 'featured' ? this.sort() : undefined,
          page: this.page(),
          page_size: PAGE_SIZE,
        }),
      ]);

      const match = categories.find((item) => item['slug'] === slug);
      this.categoryName.set(typeof match?.['name'] === 'string' ? match['name'] : '');
      this.categoryDescription.set(
        typeof match?.['description'] === 'string' ? match['description'] : '',
      );
      this.products.set(pageResult.items);
      this.totalItems.set(pageResult.total);
    } catch {
      this.errorMessage.set('Unable to load this category right now. Please try again.');
      this.products.set([]);
      this.totalItems.set(0);
    } finally {
      this.loading.set(false);
    }
  }
}
