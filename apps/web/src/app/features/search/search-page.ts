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
import { Product } from '@ec/types';
import {
  EcAlertComponent,
  EcBreadcrumbItem,
  EcBreadcrumbsComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcEmptyStateComponent,
  EcInputComponent,
  EcPaginationComponent,
  EcSelectComponent,
  EcSelectOption,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card';

const SORT_OPTIONS: readonly EcSelectOption[] = [
  { value: 'featured', label: 'Relevance' },
  { value: 'newest', label: 'Newest Arrivals' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

const PAGE_SIZE = 12;

@Component({
  selector: 'app-search-page',
  standalone: true,
  imports: [
    RouterLink,
    ProductCardComponent,
    EcBreadcrumbsComponent,
    EcInputComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcSelectComponent,
    EcPaginationComponent,
    EcSkeletonComponent,
    EcEmptyStateComponent,
    EcAlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12">
      <ec-breadcrumbs [items]="breadcrumbs" />

      <header class="mt-4 flex flex-col gap-5 border-b border-ec-border pb-6">
        <div class="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1
              class="text-ec-ink"
              style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
            >
              @if (query()) {
                Results for "{{ query() }}"
              } @else {
                Search Archive
              }
            </h1>
            <p class="mt-1 ec-tabular-nums text-xs font-semibold text-ec-ink-secondary">
              {{ totalItems() }} {{ totalItems() === 1 ? 'piece' : 'pieces' }} found
            </p>
          </div>

          <div class="w-48">
            <ec-select
              ariaLabel="Sort search results"
              size="sm"
              [options]="sortOptions"
              (valueChange)="updateSort($event)"
            />
          </div>
        </div>

        <form (submit)="onSubmit($event)" class="flex max-w-xl items-center gap-2">
          <div class="flex-1">
            <ec-input
              type="search"
              ariaLabel="Search catalog"
              placeholder="Search linen, cotton, trousers, sneakers..."
              [clearable]="true"
              (valueChange)="draftQuery.set($event)"
            />
          </div>
          <ec-button type="submit" variant="primary" size="md">Search</ec-button>
        </form>
      </header>

      <section class="mt-8" aria-label="Search results">
        @if (errorMessage()) {
          <ec-alert tone="danger" title="Search unavailable">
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
            title="No matching pieces"
            [description]="emptyDescription()"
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
export class SearchPageComponent implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly pageSize = PAGE_SIZE;
  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly breadcrumbs: readonly EcBreadcrumbItem[] = [
    { label: 'Home', href: '/' },
    { label: 'Search' },
  ];

  protected readonly query = signal<string>('');
  protected readonly draftQuery = signal<string>('');
  protected readonly sort = signal<string>('featured');
  protected readonly page = signal<number>(1);
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly totalItems = signal<number>(0);
  protected readonly loading = signal<boolean>(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly emptyDescription = computed(() =>
    this.query()
      ? `No garments matched "${this.query()}". Try searching by fabric or department.`
      : 'Enter a keyword above or explore the complete collection.',
  );

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const q = (params.get('q') ?? '').trim();
        const parsedPage = Number.parseInt(params.get('page') ?? '1', 10);
        this.query.set(q);
        this.draftQuery.set(q);
        this.sort.set(params.get('sort') ?? 'featured');
        this.page.set(Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1);
        void this.loadResults();
      });
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    const next = this.draftQuery().trim();
    void this.router.navigate(['/search'], {
      queryParams: { q: next || null, page: '1' },
      queryParamsHandling: 'merge',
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
    void this.loadResults();
  }

  private async loadResults(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const res = await this.api.fetchCatalogPage({
        search: this.query() || undefined,
        sort: this.sort() !== 'featured' ? this.sort() : undefined,
        page: this.page(),
        page_size: PAGE_SIZE,
      });
      this.products.set(res.items);
      this.totalItems.set(res.total);
    } catch {
      this.errorMessage.set('Unable to complete search right now. Please try again.');
      this.products.set([]);
      this.totalItems.set(0);
    } finally {
      this.loading.set(false);
    }
  }
}
