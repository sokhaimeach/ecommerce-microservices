import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Audience, WishlistItem } from '@ec/types';
import {
  EcButtonComponent,
  EcButtonLinkDirective,
  EcDialogComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
} from '@ec/ui';
import { CartService } from '../../core/services/cart.service';
import { WishlistService } from '../../core/services/wishlist.service';

@Component({
  selector: 'app-wishlist-page',
  standalone: true,
  imports: [
    RouterLink,
    EcMoneyComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcEmptyStateComponent,
    EcDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto w-full max-w-[1360px] px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
      <header
        class="flex flex-col justify-between gap-4 border-b border-ec-border pb-6 sm:flex-row sm:items-end"
      >
        <div>
          <h1
            class="text-ec-ink"
            style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
          >
            Saved Wishlist ({{ wishlist.itemCount() }})
          </h1>
          <p class="mt-1 text-sm text-ec-ink-secondary">
            Move pieces directly to your bag with your selected size and SKU preserved.
          </p>
        </div>

        @if (wishlist.items().length > 0) {
          <div class="flex flex-wrap items-center gap-2.5">
            <ec-button variant="primary" size="md" (pressed)="moveAllToBag()">
              Move All to Bag
            </ec-button>
            <ec-button variant="outline" size="md" (pressed)="clearDialogOpen.set(true)">
              Clear All
            </ec-button>
          </div>
        }
      </header>

      @if (wishlist.items().length > 0) {
        <div class="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter wishlist by audience">
          @for (tab of audienceTabs; track tab.key) {
            <button
              type="button"
              class="rounded-[6px] border px-3 py-1.5 text-xs font-semibold transition-colors"
              [class.border-ec-accent]="activeAudience() === tab.key"
              [class.bg-ec-accent]="activeAudience() === tab.key"
              [class.text-ec-accent-ink]="activeAudience() === tab.key"
              [class.border-ec-border]="activeAudience() !== tab.key"
              [class.bg-ec-surface]="activeAudience() !== tab.key"
              [class.text-ec-ink-secondary]="activeAudience() !== tab.key"
              [attr.aria-pressed]="activeAudience() === tab.key"
              (click)="activeAudience.set(tab.key)"
            >
              {{ tab.label }}
            </button>
          }
        </div>
      }

      @if (filteredItems().length === 0) {
        <div class="mt-10">
          <ec-empty-state
            [title]="wishlist.items().length === 0 ? 'No saved pieces yet' : 'No saved pieces in this filter'"
            description="Bookmark garments from the catalog or product page to compare silhouettes and move them to your bag."
          >
            <div ecEmptyAction>
              <a ecButton ecButtonVariant="primary" ecButtonSize="lg" routerLink="/catalog">
                Browse Catalog
              </a>
            </div>
          </ec-empty-state>
        </div>
      } @else {
        <div class="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          @for (item of filteredItems(); track item.productId) {
            <article
              class="flex flex-col justify-between overflow-hidden rounded-[10px] border border-ec-border bg-ec-surface"
            >
              <a
                [routerLink]="['/products', item.productId]"
                class="block aspect-[4/5] w-full overflow-hidden bg-ec-subtle"
              >
                <img
                  [src]="item.thumbnail || '/brand/logo-mark.svg'"
                  [alt]="item.title"
                  width="400"
                  height="500"
                  loading="lazy"
                  class="h-full w-full object-cover"
                />
              </a>

              <div class="flex flex-1 flex-col justify-between gap-3 p-4">
                <div>
                  <a
                    [routerLink]="['/products', item.productId]"
                    class="line-clamp-2 text-sm font-semibold text-ec-ink hover:text-ec-accent"
                  >
                    {{ item.title }}
                  </a>
                  @if (item.sku) {
                    <p class="mt-0.5 ec-tabular-nums text-[11px] text-ec-ink-secondary">
                      SKU: {{ item.sku }}
                    </p>
                  }
                  <div class="mt-2">
                    <ec-money [amountUsd]="item.price" size="sm" />
                  </div>
                </div>

                @if (item.sizes && item.sizes.length > 0) {
                  <div class="flex flex-wrap gap-1.5" aria-label="Select size">
                    @for (sz of item.sizes; track sz) {
                      <button
                        type="button"
                        class="min-w-8 rounded-[4px] border px-2 py-1 text-[11px] font-semibold"
                        [class.border-ec-accent]="getSelectedSize(item) === sz"
                        [class.bg-ec-subtle]="getSelectedSize(item) === sz"
                        [class.border-ec-border]="getSelectedSize(item) !== sz"
                        (click)="setItemSize(item.productId, sz)"
                      >
                        {{ sz }}
                      </button>
                    }
                  </div>
                }

                <div class="flex flex-col gap-2 pt-1">
                  <ec-button
                    variant="primary"
                    size="sm"
                    [fullWidth]="true"
                    (pressed)="moveToBag(item)"
                  >
                    Move to Bag
                  </ec-button>
                  <ec-button
                    variant="ghost"
                    size="sm"
                    [fullWidth]="true"
                    (pressed)="wishlist.removeItem(item.productId)"
                  >
                    Remove
                  </ec-button>
                </div>
              </div>
            </article>
          }
        </div>
      }

      <ec-dialog
        [open]="clearDialogOpen()"
        title="Clear Wishlist?"
        size="sm"
        (closed)="clearDialogOpen.set(false)"
      >
        <p class="text-sm text-ec-ink-secondary">
          Remove all {{ wishlist.itemCount() }} saved pieces from your wishlist?
        </p>
        <div ecDialogFooter>
          <ec-button variant="outline" size="sm" (pressed)="clearDialogOpen.set(false)">
            Cancel
          </ec-button>
          <ec-button variant="danger" size="sm" (pressed)="confirmClearAll()">
            Clear Wishlist
          </ec-button>
        </div>
      </ec-dialog>
    </div>
  `,
})
export class WishlistPageComponent {
  protected readonly wishlist = inject(WishlistService);
  private readonly cart = inject(CartService);

  protected readonly activeAudience = signal<'all' | Audience>('all');
  protected readonly clearDialogOpen = signal<boolean>(false);
  private readonly sizeOverrides = signal<Readonly<Record<number, string>>>({});

  protected readonly audienceTabs: readonly { key: 'all' | Audience; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'men', label: 'Men' },
    { key: 'women', label: 'Women' },
    { key: 'unisex', label: 'Unisex' },
  ];

  protected readonly filteredItems = computed(() => {
    const filter = this.activeAudience();
    if (filter === 'all') {
      return this.wishlist.items();
    }
    return this.wishlist.items().filter((item) => item.audience === filter);
  });

  protected getSelectedSize(item: WishlistItem): string | undefined {
    return this.sizeOverrides()[item.productId] ?? item.selectedSize ?? item.sizes?.[0];
  }

  protected setItemSize(productId: number, size: string): void {
    this.sizeOverrides.update((prev) => ({ ...prev, [productId]: size }));
  }

  protected moveToBag(item: WishlistItem): void {
    this.cart.addItem(
      {
        productId: item.productId,
        variantId: item.variantId,
        sku: item.sku,
        selectedSize: this.getSelectedSize(item),
        selectedColor: item.selectedColor,
        title: item.title,
        price: item.price,
        thumbnail: item.thumbnail,
        maxStock: item.stock,
      },
      1,
      item.stock,
      true,
    );
    this.wishlist.removeItem(item.productId);
  }

  protected moveAllToBag(): void {
    for (const item of [...this.filteredItems()]) {
      this.moveToBag(item);
    }
  }

  protected confirmClearAll(): void {
    this.wishlist.clearWishlist();
    this.clearDialogOpen.set(false);
  }
}
