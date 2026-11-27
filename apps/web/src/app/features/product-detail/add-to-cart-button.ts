import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Product, ProductVariant } from '@ec/types';
import { CartService } from '../../core/services/cart.service';
import { WishlistService } from '../../core/services/wishlist.service';

@Component({
  selector: 'app-add-to-cart-button',
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <div class="space-y-6">
      @if (variants().length > 0 && hasDistinctColors()) {
        <div class="space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="type-label text-xs uppercase tracking-wider text-ink-soft font-semibold">
              Color: <span class="text-ink">{{ selectedColor() }}</span>
            </span>
          </div>
          <div class="flex flex-wrap gap-2">
            @for (c of colorOptions(); track c.color) {
              <button
                type="button"
                (click)="onSelectColor(c.color)"
                [attr.aria-pressed]="selectedColor() === c.color"
                [class]="
                  'flex items-center gap-2 border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ' +
                  (selectedColor() === c.color
                    ? 'border-ink bg-ink text-paper shadow-xs'
                    : 'border-border bg-paper text-ink hover:border-ink')
                "
              >
                @if (c.hex) {
                  <span
                    class="inline-block h-3 w-3 rounded-full border border-border-strong"
                    [style.backgroundColor]="c.hex"
                    aria-hidden="true"
                  ></span>
                }
                <span>{{ c.color }}</span>
              </button>
            }
          </div>
        </div>
      }

      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="type-label text-xs uppercase tracking-wider text-ink-soft font-semibold">
            Select Size
          </span>
          <span class="text-[11px] font-medium text-ink-soft">Standard Relaxed Fit</span>
        </div>

        <div class="grid grid-cols-5 gap-2">
          @for (s of sizeOptions(); track s) {
            <button
              type="button"
              (click)="onSelectSize(s)"
              [attr.aria-pressed]="selectedSize() === s"
              [disabled]="sizeStock(s) <= 0"
              [class]="
                'h-11 border text-xs font-semibold transition-all ' +
                (sizeStock(s) <= 0
                  ? 'border-border bg-canvas/50 text-ink-soft/40 line-through cursor-not-allowed'
                  : selectedSize() === s
                    ? 'border-ink bg-ink text-paper shadow-xs cursor-pointer'
                    : 'border-border bg-paper text-ink hover:border-ink cursor-pointer')
              "
            >
              {{ s }}
            </button>
          }
        </div>
      </div>

      <div class="flex items-center justify-between border-y border-border py-3 text-xs">
        <span class="text-ink-soft font-medium">
          @if (activeVariant()?.sku) {
            SKU: <span class="font-mono text-ink">{{ activeVariant()!.sku }}</span>
          } @else {
            SKU: <span class="font-mono text-ink">CLO-{{ product().id.toString().padStart(4, '0') }}</span>
          }
        </span>
        @if (availableStock() > 5) {
          <span class="font-semibold text-forest">In Stock ({{ availableStock() }} ready)</span>
        } @else if (availableStock() > 0) {
          <span class="font-semibold text-amber-700">Only {{ availableStock() }} left in stock</span>
        } @else {
          <span class="font-semibold text-ctrl-red">Currently Out of Stock</span>
        }
      </div>

      <div #mainActions class="flex items-center gap-3">
        <div class="flex h-12 items-center border border-border bg-paper">
          <button
            type="button"
            (click)="decrementQty()"
            [disabled]="quantity() <= 1 || availableStock() <= 0"
            class="flex h-full w-11 items-center justify-center text-sm text-ink transition-colors hover:bg-canvas disabled:opacity-40 cursor-pointer"
            aria-label="Decrease quantity"
          >
            −
          </button>
          <span class="w-10 text-center text-xs font-bold tabular-nums text-ink">
            {{ quantity() }}
          </span>
          <button
            type="button"
            (click)="incrementQty()"
            [disabled]="quantity() >= availableStock() || availableStock() <= 0"
            class="flex h-full w-11 items-center justify-center text-sm text-ink transition-colors hover:bg-canvas disabled:opacity-40 cursor-pointer"
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>

        <button
          type="button"
          (click)="handleAddToCart()"
          [disabled]="availableStock() <= 0"
          class="type-label flex-1 h-12 bg-ink px-6 text-xs uppercase tracking-widest text-paper shadow-sm transition-all hover:bg-ink-soft disabled:bg-border disabled:text-ink-soft disabled:cursor-not-allowed cursor-pointer"
        >
          {{ availableStock() <= 0 ? 'Out of Stock' : 'Add to Bag — ' + (activePrice() * quantity() | currency: 'USD' : 'symbol' : '1.2-2') }}
        </button>

        <button
          type="button"
          (click)="wishlist.toggleItem(product())"
          [attr.aria-label]="isFav() ? 'Remove from Wishlist' : 'Save to Wishlist'"
          [attr.aria-pressed]="isFav()"
          [class]="
            'flex h-12 w-12 shrink-0 items-center justify-center border transition-colors cursor-pointer ' +
            (isFav()
              ? 'border-ctrl-red bg-ctrl-red/5 text-ctrl-red'
              : 'border-border bg-paper text-ink-soft hover:border-ink hover:text-ink')
          "
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            [class]="'h-5 w-5 ' + (isFav() ? 'fill-ctrl-red' : 'fill-none stroke-current stroke-1.75')"
            aria-hidden="true"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
            />
          </svg>
        </button>
      </div>
    </div>

    @if (showStickyBar()) {
      <div class="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-paper/95 backdrop-blur-md px-4 py-3 shadow-lg sm:hidden">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="truncate text-xs font-semibold text-ink">{{ product().title }}</p>
            <p class="text-[11px] font-bold text-ink tabular-nums">
              {{ activePrice() | currency: 'USD' : 'symbol' : '1.2-2' }} · Size {{ selectedSize() }}
            </p>
          </div>
          <button
            type="button"
            (click)="handleAddToCart()"
            [disabled]="availableStock() <= 0"
            class="type-label shrink-0 bg-ink px-4 py-2.5 text-[11px] uppercase tracking-wider text-paper cursor-pointer disabled:bg-border"
          >
            {{ availableStock() <= 0 ? 'Sold Out' : 'Add to Bag' }}
          </button>
        </div>
      </div>
    }
  `,
})
export class AddToCartButtonComponent implements OnDestroy {
  private readonly cart = inject(CartService);
  protected readonly wishlist = inject(WishlistService);

  readonly product = input.required<Product>();
  private readonly mainActionsRef = viewChild<ElementRef<HTMLDivElement>>('mainActions');

  protected readonly selectedSize = signal<string>('M');
  protected readonly selectedColor = signal<string>('');
  protected readonly quantity = signal<number>(1);
  protected readonly showStickyBar = signal<boolean>(false);

  private observer: IntersectionObserver | null = null;

  protected readonly variants = computed(() => this.product().variants ?? []);

  protected readonly colorOptions = computed(() => {
    const map = new Map<string, string | undefined>();
    for (const v of this.variants()) {
      const c = v.color?.trim();
      if (c && !map.has(c)) {
        map.set(c, v.colorHex);
      }
    }
    return Array.from(map.entries()).map(([color, hex]) => ({ color, hex }));
  });

  protected readonly hasDistinctColors = computed(() => this.colorOptions().length > 0);

  protected readonly sizeOptions = computed(() => {
    const prod = this.product();
    if (prod.sizes && prod.sizes.length > 0) return prod.sizes;
    const fromVariants = Array.from(
      new Set(this.variants().map((v) => v.size).filter((s): s is string => Boolean(s))),
    );
    return fromVariants.length > 0 ? fromVariants : ['S', 'M', 'L', 'XL'];
  });

  protected readonly activeVariant = computed<ProductVariant | undefined>(() => {
    const vars = this.variants();
    if (vars.length === 0) return undefined;
    const s = this.selectedSize();
    const c = this.selectedColor();
    return (
      vars.find((v) => (!s || v.size === s) && (!c || v.color === c)) ||
      vars.find((v) => v.size === s) ||
      vars[0]
    );
  });

  protected readonly availableStock = computed(
    () => this.activeVariant()?.stock ?? this.product().stock ?? 0,
  );

  protected readonly activePrice = computed(
    () => this.activeVariant()?.price ?? this.product().price,
  );

  protected readonly isFav = computed(() => this.wishlist.isFavorite(this.product().id));

  constructor() {
    effect(() => {
      const prod = this.product();
      const vars = prod.variants ?? [];
      const def = vars.find((v) => v.isDefault) || vars[0];
      const sizes = this.sizeOptions();
      const colors = this.colorOptions();
      this.selectedSize.set(def?.size || sizes[0] || 'M');
      this.selectedColor.set(def?.color || colors[0]?.color || '');
      this.quantity.set(1);
    });

    effect(() => {
      const el = this.mainActionsRef()?.nativeElement;
      if (!el || typeof IntersectionObserver === 'undefined') return;
      this.observer?.disconnect();
      this.observer = new IntersectionObserver(
        ([entry]) => {
          this.showStickyBar.set(!entry.isIntersecting && entry.boundingClientRect.top < 0);
        },
        { threshold: 0 },
      );
      this.observer.observe(el);
    });
  }

  protected sizeStock(size: string): number {
    const vars = this.variants();
    if (vars.length === 0) return this.product().stock;
    const c = this.selectedColor();
    const matching = vars.filter((v) => v.size === size && (!c || v.color === c));
    if (matching.length > 0) {
      return matching.reduce((sum, v) => sum + v.stock, 0);
    }
    const anyForSize = vars.filter((v) => v.size === size);
    return anyForSize.length > 0 ? anyForSize.reduce((sum, v) => sum + v.stock, 0) : this.product().stock;
  }

  protected onSelectColor(color: string): void {
    this.selectedColor.set(color);
    this.quantity.set(1);
  }

  protected onSelectSize(size: string): void {
    this.selectedSize.set(size);
    this.quantity.set(1);
  }

  protected decrementQty(): void {
    this.quantity.update((q) => Math.max(1, q - 1));
  }

  protected incrementQty(): void {
    const max = this.availableStock();
    this.quantity.update((q) => Math.min(max > 0 ? max : 1, q + 1));
  }

  protected handleAddToCart(): void {
    const prod = this.product();
    const variant = this.activeVariant();
    const maxStock = this.availableStock();
    if (maxStock <= 0) return;

    this.cart.addItem(
      {
        productId: prod.id,
        variantId: variant?.id,
        sku: variant?.sku,
        selectedSize: this.selectedSize(),
        selectedColor: this.selectedColor() || variant?.color,
        title: prod.title,
        price: this.activePrice(),
        thumbnail: variant?.thumbnail || prod.thumbnail,
        selected: true,
      },
      this.quantity(),
      maxStock,
      true,
    );
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
