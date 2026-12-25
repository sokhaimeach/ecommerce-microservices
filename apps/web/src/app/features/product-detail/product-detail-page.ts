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
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Product, ProductVariant } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcBreadcrumbItem,
  EcBreadcrumbsComponent,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcDialogComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
} from '@ec/ui';
import { ApiService } from '../../core/services/api.service';
import { CartService } from '../../core/services/cart.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card';

interface ColorOption {
  readonly name: string;
  readonly hex: string;
}

@Component({
  selector: 'app-product-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    ProductCardComponent,
    EcBreadcrumbsComponent,
    EcMoneyComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcDialogComponent,
    EcSkeletonComponent,
    EcEmptyStateComponent,
    EcAlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-8 lg:px-12 lg:py-10">
      @if (errorMessage()) {
        <ec-alert tone="danger" title="Could not load product">
          {{ errorMessage() }}
          <div ecAlertAction>
            <ec-button variant="outline" size="sm" (pressed)="reload()">Retry</ec-button>
          </div>
        </ec-alert>
      } @else if (loading()) {
        <div class="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div class="lg:col-span-7">
            <ec-skeleton variant="product-card" />
          </div>
          <div class="flex flex-col gap-4 lg:col-span-5">
            <ec-skeleton variant="text" width="35%" />
            <ec-skeleton variant="rect" height="2.25rem" width="80%" />
            <ec-skeleton variant="text" width="45%" />
            <ec-skeleton variant="rect" height="6rem" />
            <ec-skeleton variant="rect" height="2.875rem" />
          </div>
        </div>
      } @else if (!product()) {
        <ec-empty-state
          title="Piece not found"
          description="This item may have been archived or moved. Explore the full catalog to find similar pieces."
        >
          <div ecEmptyAction>
            <a ecButton ecButtonVariant="primary" routerLink="/catalog">Browse Catalog</a>
          </div>
        </ec-empty-state>
      } @else if (product(); as prod) {
        <ec-breadcrumbs [items]="breadcrumbs()" />

        <!-- Desktop 12-Column Split (7 Gallery / 5 Sticky Buy Box) -->
        <div class="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <!-- Gallery -->
          <div class="flex flex-col gap-4 lg:col-span-7 lg:flex-row">
            @if (galleryImages().length > 1) {
              <!-- Desktop Vertical Thumbnail Rail -->
              <div
                class="hidden flex-col gap-2.5 lg:flex lg:w-20 lg:shrink-0"
                aria-label="Product gallery thumbnails"
              >
                @for (img of galleryImages(); track img; let idx = $index) {
                  <button
                    type="button"
                    class="overflow-hidden rounded-[6px] border bg-ec-subtle transition-colors"
                    [class.border-ec-accent]="activeImageIndex() === idx"
                    [class.border-ec-border]="activeImageIndex() !== idx"
                    [attr.aria-label]="'View image ' + (idx + 1)"
                    [attr.aria-current]="activeImageIndex() === idx ? 'true' : null"
                    (click)="activeImageIndex.set(idx)"
                  >
                    <img
                      [src]="img"
                      [alt]="prod.title + ' view ' + (idx + 1)"
                      width="80"
                      height="100"
                      class="aspect-[4/5] w-full object-cover"
                    />
                  </button>
                }
              </div>
            }

            <!-- Primary 4:5 Hero Stage -->
            <div class="relative flex-1">
              <div class="relative overflow-hidden rounded-[10px] border border-ec-border bg-ec-subtle">
                <button
                  type="button"
                  class="block w-full text-left"
                  aria-label="Open full-size image lightbox"
                  (click)="lightboxOpen.set(true)"
                >
                  <img
                    [src]="activeImage()"
                    [alt]="prod.title"
                    width="800"
                    height="1000"
                    fetchpriority="high"
                    class="aspect-[4/5] w-full object-cover"
                  />
                </button>

                @if (galleryImages().length > 1) {
                  <span
                    class="ec-tabular-nums pointer-events-none absolute right-3 bottom-3 rounded-[6px] border border-ec-border bg-ec-surface/90 px-2.5 py-1 text-xs font-semibold text-ec-ink lg:hidden"
                  >
                    {{ activeImageIndex() + 1 }} / {{ galleryImages().length }}
                  </span>
                }
              </div>

              <!-- Mobile Scroll-Snap Thumbnail Strip -->
              @if (galleryImages().length > 1) {
                <div class="mt-3 flex snap-x gap-2 overflow-x-auto pb-1 lg:hidden">
                  @for (img of galleryImages(); track img; let idx = $index) {
                    <button
                      type="button"
                      class="w-16 shrink-0 snap-start overflow-hidden rounded-[6px] border bg-ec-subtle"
                      [class.border-ec-accent]="activeImageIndex() === idx"
                      [class.border-ec-border]="activeImageIndex() !== idx"
                      [attr.aria-label]="'Select image ' + (idx + 1)"
                      (click)="activeImageIndex.set(idx)"
                    >
                      <img
                        [src]="img"
                        [alt]="prod.title + ' thumbnail ' + (idx + 1)"
                        width="64"
                        height="80"
                        class="aspect-[4/5] w-full object-cover"
                      />
                    </button>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Sticky Buy Box -->
          <div class="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-span-5">
            <div class="flex flex-col gap-2">
              <div class="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                <span>{{ prod.category }}</span>
                @if (prod.fabric) {
                  <span aria-hidden="true">·</span>
                  <span>{{ prod.fabric }}</span>
                }
              </div>

              <h1
                class="text-ec-ink"
                style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
              >
                {{ prod.title }}
              </h1>

              <div class="mt-1 flex flex-wrap items-center justify-between gap-3">
                <ec-money [amountUsd]="activePrice()" layout="inline" size="lg" />
                <ec-badge [status]="stockBadgeStatus()" [dot]="true" />
              </div>

              <div class="flex flex-wrap items-center gap-3 text-xs text-ec-ink-secondary">
                @if (activeSku()) {
                  <span class="ec-tabular-nums">SKU: {{ activeSku() }}</span>
                }
                @if (stockCaption()) {
                  <span>{{ stockCaption() }}</span>
                }
              </div>
            </div>

            @if (prod.description) {
              <p class="text-sm leading-relaxed text-ec-ink-secondary">
                {{ prod.description }}
              </p>
            }

            <!-- Color Swatch Switcher -->
            @if (availableColors().length > 0) {
              <div class="flex flex-col gap-2">
                <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                  Color: <strong class="text-ec-ink">{{ selectedColor() }}</strong>
                </span>
                <div class="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Select color">
                  @for (color of availableColors(); track color.name) {
                    <button
                      type="button"
                      role="radio"
                      class="inline-flex items-center gap-2 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition-colors"
                      [class.border-ec-accent]="selectedColor() === color.name"
                      [class.bg-ec-subtle]="selectedColor() === color.name"
                      [class.border-ec-border]="selectedColor() !== color.name"
                      [attr.aria-checked]="selectedColor() === color.name"
                      (click)="selectColor(color.name)"
                    >
                      <span
                        class="h-3.5 w-3.5 rounded-[4px] border border-ec-border-strong"
                        [style.backgroundColor]="color.hex"
                        aria-hidden="true"
                      ></span>
                      <span>{{ color.name }}</span>
                    </button>
                  }
                </div>
              </div>
            }

            <!-- Accessible Size Availability Matrix -->
            @if (availableSizes().length > 0) {
              <div class="flex flex-col gap-2">
                <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                  Size: <strong class="text-ec-ink">{{ selectedSize() }}</strong>
                </span>
                <div class="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Select size">
                  @for (sz of availableSizes(); track sz.size) {
                    <button
                      type="button"
                      role="radio"
                      class="min-h-11 rounded-[6px] border text-xs font-semibold transition-colors"
                      [class.border-ec-accent]="selectedSize() === sz.size && sz.inStock"
                      [class.bg-ec-accent]="selectedSize() === sz.size && sz.inStock"
                      [class.text-ec-accent-ink]="selectedSize() === sz.size && sz.inStock"
                      [class.border-ec-border]="selectedSize() !== sz.size || !sz.inStock"
                      [class.bg-ec-surface]="selectedSize() !== sz.size && sz.inStock"
                      [class.text-ec-ink]="selectedSize() !== sz.size && sz.inStock"
                      [class.line-through]="!sz.inStock"
                      [class.opacity-45]="!sz.inStock"
                      [disabled]="!sz.inStock"
                      [attr.aria-disabled]="!sz.inStock ? 'true' : null"
                      [attr.aria-checked]="selectedSize() === sz.size"
                      (click)="selectSize(sz.size)"
                    >
                      {{ sz.size }}
                    </button>
                  }
                </div>
              </div>
            }

            <!-- Quantity Stepper & Conversion CTAs -->
            <div class="flex flex-col gap-3">
              <div class="flex items-center justify-between gap-4">
                <span class="text-xs font-semibold uppercase tracking-wider text-ec-ink-secondary">
                  Quantity
                </span>
                <div
                  class="inline-flex items-center rounded-[6px] border border-ec-border bg-ec-surface"
                  role="group"
                  aria-label="Quantity selector"
                >
                  <button
                    type="button"
                    class="h-10 w-10 text-base font-semibold text-ec-ink transition-colors hover:bg-ec-subtle disabled:opacity-40"
                    aria-label="Decrease quantity"
                    [disabled]="quantity() <= 1 || activeStock() <= 0"
                    (click)="decrementQty()"
                  >
                    −
                  </button>
                  <span
                    class="ec-tabular-nums min-w-10 text-center text-sm font-semibold text-ec-ink"
                    aria-live="polite"
                  >
                    {{ quantity() }}
                  </span>
                  <button
                    type="button"
                    class="h-10 w-10 text-base font-semibold text-ec-ink transition-colors hover:bg-ec-subtle disabled:opacity-40"
                    aria-label="Increase quantity"
                    [disabled]="quantity() >= activeStock() || activeStock() <= 0"
                    (click)="incrementQty()"
                  >
                    +
                  </button>
                </div>
              </div>

              <ec-button
                variant="primary"
                size="lg"
                [fullWidth]="true"
                [disabled]="activeStock() <= 0"
                (pressed)="addToBag()"
              >
                {{ activeStock() > 0 ? 'Add to Bag' : 'Out of Stock' }}
              </ec-button>

              <ec-button
                variant="outline"
                size="lg"
                [fullWidth]="true"
                (pressed)="toggleWishlist()"
              >
                {{ isSavedInWishlist() ? 'Saved in Wishlist' : 'Save to Wishlist' }}
              </ec-button>
            </div>

            <!-- Structured Disclosures -->
            <div class="divide-y divide-ec-border border-y border-ec-border text-sm">
              <details class="py-3.5" open>
                <summary class="font-semibold text-ec-ink">Fabric &amp; Care</summary>
                <p class="mt-2 text-xs leading-relaxed text-ec-ink-secondary">
                  {{ prod.fabric || 'Breathable natural fibers selected for tropical wear.' }}
                  Machine wash cold on gentle cycle, reshape while damp, and line dry in shade.
                </p>
              </details>
              <details class="py-3.5">
                <summary class="font-semibold text-ec-ink">Size &amp; Fit Guide</summary>
                <p class="mt-2 text-xs leading-relaxed text-ec-ink-secondary">
                  Relaxed architectural cut designed for airflow. Take your usual size for a clean
                  tailored drape, or size up for an oversized silhouette.
                </p>
              </details>
              <details class="py-3.5">
                <summary class="font-semibold text-ec-ink">Cambodia Delivery Rates</summary>
                <ul class="mt-2 flex flex-col gap-1 text-xs text-ec-ink-secondary">
                  <li>Phnom Penh Express (1–3 hrs): $2.50</li>
                  <li>Phnom Penh Standard (Same / Next day): $1.50 (Free on orders $100+)</li>
                  <li>25 Provinces Nationwide (24–48 hrs): $3.50</li>
                </ul>
              </details>
            </div>
          </div>
        </div>

        <!-- Related Pieces Rail -->
        @if (relatedProducts().length > 0) {
          <section class="mt-16 border-t border-ec-border pt-10" aria-label="Related pieces">
            <h2
              class="text-ec-ink"
              style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.14;"
            >
              Related Pieces
            </h2>
            <div class="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              @for (item of relatedProducts(); track item.id) {
                <app-product-card [product]="item" />
              }
            </div>
          </section>
        }

        <!-- Native Dialog Zoom Lightbox -->
        <ec-dialog
          [open]="lightboxOpen()"
          [title]="prod.title"
          size="lg"
          (closed)="lightboxOpen.set(false)"
        >
          <div class="flex items-center justify-center bg-ec-subtle p-2">
            <img
              [src]="activeImage()"
              [alt]="prod.title + ' enlarged view'"
              width="900"
              height="1125"
              class="max-h-[75dvh] w-auto rounded-[6px] object-contain"
            />
          </div>
        </ec-dialog>
      }
    </div>
  `,
})
export class ProductDetailPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly titleService = inject(Title);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly product = signal<Product | null>(null);
  protected readonly relatedProducts = signal<readonly Product[]>([]);
  protected readonly loading = signal<boolean>(true);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly selectedColor = signal<string>('');
  protected readonly selectedSize = signal<string>('');
  protected readonly quantity = signal<number>(1);
  protected readonly activeImageIndex = signal<number>(0);
  protected readonly lightboxOpen = signal<boolean>(false);

  private currentSlugOrId = '';

  protected readonly breadcrumbs = computed<readonly EcBreadcrumbItem[]>(() => {
    const prod = this.product();
    return [
      { label: 'Home', href: '/' },
      { label: 'Catalog', href: '/catalog' },
      { label: prod?.title || 'Product' },
    ];
  });

  protected readonly availableColors = computed<readonly ColorOption[]>(() => {
    const prod = this.product();
    const map = new Map<string, string>();
    for (const v of prod?.variants ?? []) {
      if (v.color && !map.has(v.color)) {
        map.set(v.color, v.colorHex || '#161615');
      }
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  });

  protected readonly availableSizes = computed<readonly { size: string; inStock: boolean }[]>(() => {
    const prod = this.product();
    if (!prod) return [];

    const variants = prod.variants ?? [];
    if (variants.length === 0) {
      return (prod.sizes ?? []).map((size) => ({ size, inStock: prod.stock > 0 }));
    }

    const color = this.selectedColor();
    const scoped = color ? variants.filter((v) => v.color === color) : variants;
    const sizeStock = new Map<string, number>();
    for (const v of scoped) {
      if (v.size) {
        sizeStock.set(v.size, (sizeStock.get(v.size) ?? 0) + v.stock);
      }
    }
    return Array.from(sizeStock.entries()).map(([size, stock]) => ({
      size,
      inStock: stock > 0,
    }));
  });

  protected readonly activeVariant = computed<ProductVariant | null>(() => {
    const prod = this.product();
    const variants = prod?.variants ?? [];
    if (variants.length === 0) return null;

    const color = this.selectedColor();
    const size = this.selectedSize();
    return (
      variants.find(
        (v) => (!color || v.color === color) && (!size || v.size === size),
      ) ??
      variants.find((v) => !color || v.color === color) ??
      variants[0]
    );
  });

  protected readonly activePrice = computed<number>(
    () => this.activeVariant()?.price ?? this.product()?.price ?? 0,
  );

  protected readonly activeStock = computed<number>(
    () => this.activeVariant()?.stock ?? this.product()?.stock ?? 0,
  );

  protected readonly activeSku = computed<string>(() => this.activeVariant()?.sku ?? '');

  protected readonly stockBadgeStatus = computed<string>(() => {
    const stock = this.activeStock();
    if (stock <= 0) return 'OUT_OF_STOCK';
    if (stock <= 5) return 'LOW_STOCK';
    return 'IN_STOCK';
  });

  protected readonly stockCaption = computed<string>(() => {
    const stock = this.activeStock();
    const size = this.selectedSize();
    if (stock <= 0) return 'Currently sold out';
    if (stock <= 5) return size ? `Only ${stock} left in ${size}` : `Only ${stock} left`;
    return `${stock} available`;
  });

  protected readonly galleryImages = computed<readonly string[]>(() => {
    const prod = this.product();
    if (!prod) return [];
    const urls: string[] = [];
    const activeThumb = this.activeVariant()?.thumbnail;
    if (activeThumb) urls.push(activeThumb);
    if (prod.thumbnail && !urls.includes(prod.thumbnail)) urls.push(prod.thumbnail);
    for (const v of prod.variants ?? []) {
      if (v.thumbnail && !urls.includes(v.thumbnail)) {
        urls.push(v.thumbnail);
      }
    }
    return urls.length > 0 ? urls : ['/brand/logo-mark.svg'];
  });

  protected readonly activeImage = computed<string>(
    () => this.galleryImages()[this.activeImageIndex()] ?? this.galleryImages()[0] ?? '/brand/logo-mark.svg',
  );

  protected readonly isSavedInWishlist = computed<boolean>(() => {
    const prod = this.product();
    if (!prod) return false;
    return this.wishlist.isFavorite(prod.id, this.activeVariant()?.id);
  });

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const idOrSlug = params.get('id') ?? '';
        this.currentSlugOrId = idOrSlug;
        void this.loadProduct(idOrSlug);
      });
  }

  protected reload(): void {
    if (this.currentSlugOrId) {
      void this.loadProduct(this.currentSlugOrId);
    }
  }

  protected selectColor(color: string): void {
    this.selectedColor.set(color);
    this.activeImageIndex.set(0);
    const sizes = this.availableSizes();
    const currentStillValid = sizes.some(
      (s) => s.size === this.selectedSize() && s.inStock,
    );
    if (!currentStillValid) {
      const firstInStock = sizes.find((s) => s.inStock) ?? sizes[0];
      if (firstInStock) {
        this.selectedSize.set(firstInStock.size);
      }
    }
    this.clampQuantity();
  }

  protected selectSize(size: string): void {
    this.selectedSize.set(size);
    this.clampQuantity();
  }

  protected decrementQty(): void {
    this.quantity.update((q) => Math.max(1, q - 1));
  }

  protected incrementQty(): void {
    const max = Math.max(1, this.activeStock());
    this.quantity.update((q) => Math.min(max, q + 1));
  }

  protected addToBag(): void {
    const prod = this.product();
    if (!prod || this.activeStock() <= 0) {
      return;
    }
    const variant = this.activeVariant();
    this.cart.addItem(
      {
        productId: prod.id,
        variantId: variant?.id,
        sku: variant?.sku,
        selectedSize: this.selectedSize() || variant?.size,
        selectedColor: this.selectedColor() || variant?.color,
        title: prod.title,
        price: this.activePrice(),
        thumbnail: this.activeImage(),
        maxStock: this.activeStock(),
      },
      this.quantity(),
      this.activeStock(),
      true,
    );
  }

  protected toggleWishlist(): void {
    const prod = this.product();
    if (!prod) {
      return;
    }
    this.wishlist.toggleItem(prod, this.activeVariant());
  }

  private clampQuantity(): void {
    const stock = this.activeStock();
    if (stock <= 0) {
      this.quantity.set(1);
    } else if (this.quantity() > stock) {
      this.quantity.set(stock);
    }
  }

  private async loadProduct(slugOrId: string): Promise<void> {
    this.loading.set(true);
    this.errorMessage.set(null);
    this.activeImageIndex.set(0);
    this.quantity.set(1);

    try {
      const detail = await this.api.fetchProductDetail(slugOrId);
      this.product.set(detail);
      if (detail) {
        this.titleService.setTitle(`${detail.title} | CLOTHES`);
        this.initializeVariantSelection(detail);
        void this.loadRelated(detail);
      } else {
        this.relatedProducts.set([]);
      }
    } catch {
      this.errorMessage.set('Unable to load product details right now. Please try again.');
      this.product.set(null);
    } finally {
      this.loading.set(false);
    }
  }

  private initializeVariantSelection(prod: Product): void {
    const variants = prod.variants ?? [];
    const defaultVariant =
      variants.find((v) => v.isDefault && v.stock > 0) ??
      variants.find((v) => v.stock > 0) ??
      variants[0];

    this.selectedColor.set(defaultVariant?.color ?? '');
    this.selectedSize.set(defaultVariant?.size ?? prod.sizes?.[0] ?? '');
    this.clampQuantity();
  }

  private async loadRelated(prod: Product): Promise<void> {
    try {
      const res = await this.api.fetchCatalogPage({
        department: prod.department,
        page: 1,
        page_size: 5,
      });
      this.relatedProducts.set(res.items.filter((item) => item.id !== prod.id).slice(0, 4));
    } catch {
      this.relatedProducts.set([]);
    }
  }
}
