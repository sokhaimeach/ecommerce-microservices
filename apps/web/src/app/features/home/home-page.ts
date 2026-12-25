import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '@ec/types';
import {
  EcAlertComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcEmptyStateComponent,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card';
import { ClothingRackComponent } from './clothing-rack';

interface FabricStory {
  readonly name: string;
  readonly weight: string;
  readonly summary: string;
  readonly query: string;
}

const FABRIC_STORIES: readonly FabricStory[] = [
  {
    name: 'European Flax Linen',
    weight: '185 GSM',
    summary: 'Open-weave breathable linen tailored for Phnom Penh humidity and natural drape.',
    query: 'linen',
  },
  {
    name: 'Heavyweight Organic Cotton',
    weight: '280 GSM',
    summary: 'Long-staple combed loopback and jersey built to hold architectural structure.',
    query: 'cotton',
  },
  {
    name: 'Wrinkle-Resistant Travel Twill',
    weight: '240 GSM',
    summary: 'Crisp matte twill engineered for weekday commutes and effortless recovery.',
    query: 'twill',
  },
];

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    ClothingRackComponent,
    ProductCardComponent,
    EcSkeletonComponent,
    EcAlertComponent,
    EcEmptyStateComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col bg-ec-canvas text-ec-ink">
      <!-- 1. Editorial Hero & Tactile Garment Rack -->
      <section class="border-b border-ec-border bg-ec-canvas">
        <div
          class="mx-auto flex max-w-[1360px] flex-col gap-4 px-4 pt-8 pb-4 sm:px-8 lg:flex-row lg:items-end lg:justify-between lg:px-12 lg:pt-10"
        >
          <div class="max-w-2xl">
            <h1
              class="text-ec-ink"
              style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-xl); line-height: 1.08; letter-spacing: -0.02em;"
            >
              Architectural Essentials for Tropical Living.
            </h1>
            <p class="mt-3 text-sm leading-relaxed text-ec-ink-secondary sm:text-base">
              Breathable European flax linen, heavyweight organic cotton, and structured everyday
              footwear crafted in Phnom Penh.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <a ecButton ecButtonVariant="primary" ecButtonSize="lg" routerLink="/catalog">
              Shop the Capsule
            </a>
            <a ecButton ecButtonVariant="outline" ecButtonSize="lg" routerLink="/tracking">
              Track Order
            </a>
          </div>
        </div>

        <app-clothing-rack [products]="pieces()" />
      </section>

      <!-- 2. Asymmetric Department Showcase (100% Live Product Counts) -->
      <section class="mx-auto w-full max-w-[1360px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
        <div class="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2
              class="text-ec-ink"
              style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.14;"
            >
              Shop by Department
            </h2>
            <p class="mt-1 text-sm text-ec-ink-secondary">
              Live inventory counts synchronized with our Toul Kork studio catalog.
            </p>
          </div>
          <a
            routerLink="/catalog"
            class="text-sm font-semibold text-ec-accent hover:underline"
          >
            View full archive
          </a>
        </div>

        <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <!-- Primary Tall Editorial Department Frame -->
          <a
            routerLink="/catalog"
            [queryParams]="{ dept: 'clothes' }"
            class="group relative flex min-h-72 flex-col justify-between overflow-hidden rounded-[10px] border border-ec-border bg-ec-surface p-6 transition-colors hover:border-ec-accent lg:col-span-7 lg:min-h-96"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                Core Wardrobe
              </span>
              @if (!loading()) {
                <span
                  class="ec-tabular-nums rounded-[6px] border border-ec-border bg-ec-subtle px-2.5 py-1 text-xs font-semibold text-ec-ink"
                >
                  {{ clothingCount() }} pieces
                </span>
              }
            </div>

            <div class="mt-12 max-w-md">
              <h3
                class="text-ec-ink transition-colors group-hover:text-ec-accent"
                style="font-family: var(--ec-font-display); font-size: 2rem; line-height: 1.12;"
              >
                Tailored Apparel
              </h3>
              <p class="mt-2 text-sm text-ec-ink-secondary">
                Linen shirting, heavyweight tees, relaxed trousers, and lightweight layering.
              </p>
            </div>
          </a>

          <!-- Secondary Stacked Department Frames -->
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <a
              routerLink="/catalog"
              [queryParams]="{ dept: 'shoes' }"
              class="group flex flex-col justify-between rounded-[10px] border border-ec-border bg-ec-subtle p-6 transition-colors hover:border-ec-accent"
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                  Footwear
                </span>
                @if (!loading()) {
                  <span
                    class="ec-tabular-nums rounded-[6px] border border-ec-border bg-ec-surface px-2.5 py-1 text-xs font-semibold text-ec-ink"
                  >
                    {{ footwearCount() }} pieces
                  </span>
                }
              </div>
              <div class="mt-8">
                <h3 class="text-lg font-semibold text-ec-ink group-hover:text-ec-accent">
                  Everyday Footwear
                </h3>
                <p class="mt-1 text-xs text-ec-ink-secondary">
                  Minimalist leather sneakers, loafers, and warm-weather sandals.
                </p>
              </div>
            </a>

            <a
              routerLink="/catalog"
              [queryParams]="{ dept: 'accessories' }"
              class="group flex flex-col justify-between rounded-[10px] border border-ec-border bg-ec-surface p-6 transition-colors hover:border-ec-accent"
            >
              <div class="flex items-center justify-between">
                <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                  Daily Goods
                </span>
                @if (!loading()) {
                  <span
                    class="ec-tabular-nums rounded-[6px] border border-ec-border bg-ec-subtle px-2.5 py-1 text-xs font-semibold text-ec-ink"
                  >
                    {{ accessoriesCount() }} pieces
                  </span>
                }
              </div>
              <div class="mt-8">
                <h3 class="text-lg font-semibold text-ec-ink group-hover:text-ec-accent">
                  Structured Accessories
                </h3>
                <p class="mt-1 text-xs text-ec-ink-secondary">
                  Canvas carryalls, woven belts, and everyday travel companions.
                </p>
              </div>
            </a>
          </div>
        </div>
      </section>

      <!-- 3. Curated New Arrivals Rail (4-State UI) -->
      <section class="border-y border-ec-border bg-ec-surface py-12 lg:py-16">
        <div class="mx-auto max-w-[1360px] px-4 sm:px-8 lg:px-12">
          <div class="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2
                class="text-ec-ink"
                style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.14;"
              >
                New Arrivals
              </h2>
              <p class="mt-1 text-sm text-ec-ink-secondary">
                Recently released silhouettes with dual USD and KHR pricing.
              </p>
            </div>
            <a
              routerLink="/catalog"
              [queryParams]="{ sort: 'newest' }"
              class="text-sm font-semibold text-ec-accent hover:underline"
            >
              See all arrivals
            </a>
          </div>

          @if (errorMessage()) {
            <ec-alert tone="danger" title="Catalog temporarily unavailable">
              {{ errorMessage() }}
              <div ecAlertAction>
                <ec-button variant="outline" size="sm" (pressed)="loadCatalog()">Retry</ec-button>
              </div>
            </ec-alert>
          } @else if (loading()) {
            <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
              @for (idx of [1, 2, 3, 4]; track idx) {
                <ec-skeleton variant="product-card" />
              }
            </div>
          } @else if (featuredPieces().length === 0) {
            <ec-empty-state
              title="No arrivals published yet"
              description="Our catalog is being updated. Check back shortly or browse the full archive."
            >
              <div ecEmptyAction>
                <a ecButton ecButtonVariant="primary" routerLink="/catalog">Browse Catalog</a>
              </div>
            </ec-empty-state>
          } @else {
            <div class="grid grid-cols-2 gap-4 lg:grid-cols-4">
              @for (product of featuredPieces(); track product.id) {
                <app-product-card [product]="product" />
              }
            </div>
          }
        </div>
      </section>

      <!-- 4. Material Craft & Provenance Strip (Non-Card Editorial Split) -->
      <section class="mx-auto w-full max-w-[1360px] px-4 py-12 sm:px-8 lg:px-12 lg:py-16">
        <div class="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div class="lg:col-span-4">
            <h2
              class="text-ec-ink"
              style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.14;"
            >
              Material Provenance
            </h2>
            <p class="mt-2 text-sm leading-relaxed text-ec-ink-secondary">
              Every textile is selected by weave density and breathability for year-round wear in
              Cambodia.
            </p>
          </div>

          <div class="divide-y divide-ec-border border-y border-ec-border lg:col-span-8">
            @for (fabric of fabricStories; track fabric.name) {
              <div
                class="flex flex-col justify-between gap-3 py-5 sm:flex-row sm:items-center"
              >
                <div class="max-w-lg">
                  <div class="flex items-center gap-2.5">
                    <h3 class="text-base font-semibold text-ec-ink">{{ fabric.name }}</h3>
                    <span
                      class="ec-tabular-nums rounded-[4px] bg-ec-subtle px-2 py-0.5 text-[11px] font-semibold text-ec-ink-secondary"
                    >
                      {{ fabric.weight }}
                    </span>
                  </div>
                  <p class="mt-1 text-sm text-ec-ink-secondary">{{ fabric.summary }}</p>
                </div>

                <a
                  routerLink="/search"
                  [queryParams]="{ q: fabric.query }"
                  class="shrink-0 text-sm font-semibold text-ec-accent hover:underline"
                >
                  Filter {{ fabric.query }}
                </a>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- 5. Phnom Penh Fulfillment & Bakong Trust Band -->
      <section class="border-t border-ec-border bg-ec-subtle py-10">
        <div
          class="mx-auto grid max-w-[1360px] grid-cols-1 gap-6 px-4 sm:grid-cols-3 sm:px-8 lg:px-12"
        >
          <div class="flex flex-col gap-1">
            <p class="text-sm font-semibold text-ec-ink">1–3 Hour Phnom Penh Express</p>
            <p class="text-xs leading-relaxed text-ec-ink-secondary">
              Direct moto-courier dispatch from our Toul Kork studio with live route tracking.
            </p>
          </div>
          <div class="flex flex-col gap-1">
            <p class="text-sm font-semibold text-ec-ink">25-Province Nationwide Delivery</p>
            <p class="text-xs leading-relaxed text-ec-ink-secondary">
              24–48 hour provincial handoff. Complimentary Phnom Penh Standard shipping over $100.
            </p>
          </div>
          <div class="flex flex-col gap-1">
            <p class="text-sm font-semibold text-ec-ink">Instant Bakong KHQR &amp; Doorstep COD</p>
            <p class="text-xs leading-relaxed text-ec-ink-secondary">
              Pay instantly via ABA, ACLEDA, Wing, or Bakong KHQR, or settle in USD/KHR on delivery.
            </p>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class HomePageComponent implements OnInit {
  private readonly api = inject(ApiService);

  protected readonly pieces = signal<Product[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly fabricStories = FABRIC_STORIES;

  protected readonly featuredPieces = computed(() => this.pieces().slice(0, 8));
  protected readonly clothingCount = computed(
    () =>
      this.pieces().filter(
        (p) => !p.department || p.department === 'clothes',
      ).length,
  );
  protected readonly footwearCount = computed(
    () => this.pieces().filter((p) => p.department === 'shoes').length,
  );
  protected readonly accessoriesCount = computed(
    () => this.pieces().filter((p) => p.department === 'accessories').length,
  );

  ngOnInit(): void {
    void this.loadCatalog();
  }

  protected async loadCatalog(): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    try {
      const page = await this.api.fetchCatalogPage({ page: 1, page_size: 24 });
      this.pieces.set([...page.items]);
    } catch {
      this.errorMessage.set('Unable to load the catalog right now. Please try again.');
      this.pieces.set([]);
    } finally {
      this.loading.set(false);
    }
  }
}
