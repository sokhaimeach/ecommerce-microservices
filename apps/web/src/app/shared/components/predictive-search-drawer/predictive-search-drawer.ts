import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Product } from '@ec/types';
import {
  EcAlertComponent,
  EcButtonComponent,
  EcDrawerComponent,
  EcEmptyStateComponent,
  EcInputComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../../core/services/api.service';

const RECENT_SEARCHES_KEY = 'ec-recent-searches';
const MAX_RECENT_SEARCHES = 5;
const DEBOUNCE_MS = 250;

export interface SearchCategoryShortcut {
  readonly name: string;
  readonly slug: string;
}

@Component({
  selector: 'app-predictive-search-drawer',
  standalone: true,
  imports: [
    EcDrawerComponent,
    EcInputComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    EcEmptyStateComponent,
    EcAlertComponent,
    EcButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ec-drawer
      [open]="open()"
      side="right"
      title="Search Catalog"
      (closed)="closeDrawer()"
    >
      <div class="flex flex-col gap-5" (keydown)="handleKeydown($event)">
        <form (submit)="submitSearch($event)" class="flex items-center gap-2">
          <div class="flex-1">
            <ec-input
              type="search"
              ariaLabel="Search garments, fabrics, or categories"
              placeholder="Search linen shirt, cotton tee, trousers..."
              [clearable]="true"
              (valueChange)="onQueryChange($event)"
            />
          </div>
          <ec-button type="submit" variant="primary" size="md">Search</ec-button>
        </form>

        @if (query().trim().length === 0) {
          @if (recentSearches().length > 0) {
            <section aria-label="Recent searches" class="flex flex-col gap-2.5">
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                  Recent Searches
                </h3>
                <button
                  type="button"
                  class="text-xs font-medium text-ec-ink-secondary hover:text-ec-ink"
                  (click)="clearRecentSearches()"
                >
                  Clear all
                </button>
              </div>
              <div class="flex flex-wrap gap-2">
                @for (term of recentSearches(); track term) {
                  <button
                    type="button"
                    class="rounded-[6px] border border-ec-border bg-ec-subtle px-2.5 py-1 text-xs font-medium text-ec-ink transition-colors hover:border-ec-border-strong"
                    (click)="applyQuickQuery(term)"
                  >
                    {{ term }}
                  </button>
                }
              </div>
            </section>
          }

          @if (categories().length > 0) {
            <section aria-label="Browse categories" class="flex flex-col gap-2.5">
              <h3 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Departments
              </h3>
              <div class="grid grid-cols-2 gap-2">
                @for (cat of categories().slice(0, 6); track cat.slug) {
                  <button
                    type="button"
                    class="flex items-center justify-between rounded-[6px] border border-ec-border bg-ec-surface px-3 py-2 text-left text-xs font-medium text-ec-ink transition-colors hover:bg-ec-subtle"
                    (click)="navigateToCategory(cat.slug)"
                  >
                    <span class="truncate">{{ cat.name }}</span>
                  </button>
                }
              </div>
            </section>
          }
        } @else {
          @if (errorMessage()) {
            <ec-alert tone="danger" title="Search unavailable">
              {{ errorMessage() }}
            </ec-alert>
          } @else if (loading()) {
            <div class="flex flex-col gap-3" aria-label="Loading search results">
              @for (idx of [1, 2, 3]; track idx) {
                <div class="flex items-center gap-3 rounded-[6px] border border-ec-border p-2.5">
                  <ec-skeleton variant="rect" width="48px" height="60px" />
                  <div class="flex flex-1 flex-col gap-2">
                    <ec-skeleton variant="text" width="75%" />
                    <ec-skeleton variant="text" width="40%" />
                  </div>
                </div>
              }
            </div>
          } @else {
            @if (matchingCategories().length > 0) {
              <section aria-label="Matching categories" class="flex flex-col gap-2">
                <h3 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                  Categories
                </h3>
                <div class="flex flex-wrap gap-2">
                  @for (cat of matchingCategories(); track cat.slug) {
                    <button
                      type="button"
                      class="rounded-[6px] border border-ec-border bg-ec-subtle px-2.5 py-1 text-xs font-medium text-ec-ink hover:border-ec-accent"
                      (click)="navigateToCategory(cat.slug)"
                    >
                      {{ cat.name }}
                    </button>
                  }
                </div>
              </section>
            }

            @if (results().length === 0) {
              <ec-empty-state
                title="No matching pieces"
                [description]="emptyDescription()"
                [compact]="true"
              >
                <div ecEmptyAction>
                  <ec-button variant="outline" size="sm" (pressed)="navigateToFullCatalog()">
                    Browse Full Catalog
                  </ec-button>
                </div>
              </ec-empty-state>
            } @else {
              <section aria-label="Matching products" class="flex flex-col gap-2">
                <div class="flex items-center justify-between">
                  <h3 class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                    Pieces ({{ totalMatched() }})
                  </h3>
                  <button
                    type="button"
                    class="text-xs font-semibold text-ec-accent hover:underline"
                    (click)="navigateToQueryResults()"
                  >
                    View all results
                  </button>
                </div>

                <ul class="flex flex-col gap-2" role="listbox" aria-label="Search suggestions">
                  @for (product of results(); track product.id; let idx = $index) {
                    <li role="option" [attr.aria-selected]="activeIndex() === idx">
                      <button
                        type="button"
                        class="flex w-full items-center gap-3 rounded-[6px] border p-2 text-left transition-colors"
                        [class.border-ec-accent]="activeIndex() === idx"
                        [class.bg-ec-subtle]="activeIndex() === idx"
                        [class.border-ec-border]="activeIndex() !== idx"
                        [class.bg-ec-surface]="activeIndex() !== idx"
                        (click)="navigateToProduct(product)"
                        (mouseenter)="activeIndex.set(idx)"
                      >
                        <img
                          [src]="product.thumbnail || '/brand/logo-mark.svg'"
                          [alt]="product.title"
                          width="48"
                          height="60"
                          class="h-15 w-12 shrink-0 rounded-[4px] bg-ec-subtle object-cover"
                        />
                        <div class="min-w-0 flex-1">
                          <p class="truncate text-sm font-semibold text-ec-ink">
                            {{ product.title }}
                          </p>
                          <p class="truncate text-xs text-ec-ink-secondary">
                            {{ product.fabric || product.category }}
                          </p>
                          <ec-money [amountUsd]="product.price" size="sm" />
                        </div>
                      </button>
                    </li>
                  }
                </ul>
              </section>
            }
          }
        }
      </div>
    </ec-drawer>
  `,
})
export class PredictiveSearchDrawerComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input<boolean>(false);
  readonly categories = input<readonly SearchCategoryShortcut[]>([]);
  readonly closed = output<void>();

  protected readonly query = signal<string>('');
  protected readonly loading = signal<boolean>(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly results = signal<readonly Product[]>([]);
  protected readonly totalMatched = signal<number>(0);
  protected readonly activeIndex = signal<number>(-1);
  protected readonly recentSearches = signal<readonly string[]>(this.loadRecentSearches());

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private requestSeq = 0;

  protected readonly matchingCategories = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return [];
    }
    return this.categories()
      .filter((cat) => cat.name.toLowerCase().includes(q) || cat.slug.toLowerCase().includes(q))
      .slice(0, 4);
  });

  protected readonly emptyDescription = computed(
    () => `No garments matched "${this.query().trim()}". Try another fabric or category.`,
  );

  constructor() {
    effect(() => {
      if (!this.open()) {
        this.activeIndex.set(-1);
      }
    });

    this.destroyRef.onDestroy(() => {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }
    });
  }

  protected onQueryChange(next: string): void {
    this.query.set(next);
    this.activeIndex.set(-1);
    this.errorMessage.set(null);

    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    const trimmed = next.trim();
    if (!trimmed) {
      this.results.set([]);
      this.totalMatched.set(0);
      this.loading.set(false);
      return;
    }

    this.loading.set(true);
    this.debounceTimer = setTimeout(() => {
      void this.executeSearch(trimmed);
    }, DEBOUNCE_MS);
  }

  protected applyQuickQuery(term: string): void {
    this.query.set(term);
    void this.executeSearch(term);
  }

  protected submitSearch(event: Event): void {
    event.preventDefault();
    const trimmed = this.query().trim();
    if (!trimmed) {
      return;
    }
    this.saveRecentSearch(trimmed);
    this.navigateToQueryResults();
  }

  protected handleKeydown(event: KeyboardEvent): void {
    const list = this.results();
    if (list.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeIndex.update((idx) => (idx + 1) % list.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((idx) => (idx <= 0 ? list.length - 1 : idx - 1));
    } else if (event.key === 'Enter' && this.activeIndex() >= 0) {
      event.preventDefault();
      const selected = list[this.activeIndex()];
      if (selected) {
        this.navigateToProduct(selected);
      }
    }
  }

  protected navigateToProduct(product: Product): void {
    const trimmed = this.query().trim();
    if (trimmed) {
      this.saveRecentSearch(trimmed);
    }
    this.closeDrawer();
    void this.router.navigate(['/products', product.slug || product.id]);
  }

  protected navigateToCategory(slug: string): void {
    this.closeDrawer();
    void this.router.navigate(['/catalog'], { queryParams: { category: slug } });
  }

  protected navigateToQueryResults(): void {
    const trimmed = this.query().trim();
    if (!trimmed) {
      return;
    }
    this.saveRecentSearch(trimmed);
    this.closeDrawer();
    void this.router.navigate(['/catalog'], { queryParams: { search: trimmed } });
  }

  protected navigateToFullCatalog(): void {
    this.closeDrawer();
    void this.router.navigate(['/catalog']);
  }

  protected clearRecentSearches(): void {
    this.recentSearches.set([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore storage errors in private browsing.
    }
  }

  protected closeDrawer(): void {
    this.closed.emit();
  }

  private async executeSearch(term: string): Promise<void> {
    this.requestSeq += 1;
    const seq = this.requestSeq;
    this.loading.set(true);
    this.errorMessage.set(null);

    try {
      const products = await this.api.fetchCatalogProducts({ search: term });
      if (seq !== this.requestSeq) {
        return;
      }
      this.totalMatched.set(products.length);
      this.results.set(products.slice(0, 5));
    } catch {
      if (seq !== this.requestSeq) {
        return;
      }
      this.errorMessage.set('Could not load search suggestions. Please try again.');
      this.results.set([]);
      this.totalMatched.set(0);
    } finally {
      if (seq === this.requestSeq) {
        this.loading.set(false);
      }
    }
  }

  private loadRecentSearches(): string[] {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_RECENT_SEARCHES)
        : [];
    } catch {
      return [];
    }
  }

  private saveRecentSearch(term: string): void {
    const next = [term, ...this.recentSearches().filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(
      0,
      MAX_RECENT_SEARCHES,
    );
    this.recentSearches.set(next);
    try {
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors.
    }
  }
}
