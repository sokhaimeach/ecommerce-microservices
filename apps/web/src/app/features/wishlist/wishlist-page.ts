import { CurrencyPipe } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Audience, WishlistItem } from '@ec/types';
import { CartService } from '../../core/services/cart.service';
import { WishlistService } from '../../core/services/wishlist.service';

@Component({
  selector: 'app-wishlist-page',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <div class="min-h-screen bg-backdrop py-10 sm:py-14">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <span class="type-label text-[11px] uppercase tracking-widest text-ctrl-red font-semibold">
              Saved Archive
            </span>
            <h1 class="type-display mt-1 text-3xl sm:text-4xl font-bold text-ink">
              Curated Wishlist ({{ wishlist.itemCount() }})
            </h1>
          </div>

          @if (wishlist.items().length > 0) {
            <div class="flex flex-wrap items-center gap-3">
              <button
                type="button"
                (click)="moveAllToBag()"
                class="type-label bg-ink px-5 py-2.5 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft cursor-pointer"
              >
                Move All to Bag
              </button>
              <button
                type="button"
                (click)="isClearModalOpen.set(true)"
                class="type-label border border-border bg-paper px-4 py-2.5 text-xs uppercase tracking-wider text-ink-soft hover:text-ctrl-red hover:border-ctrl-red cursor-pointer"
              >
                Clear All
              </button>
            </div>
          }
        </div>

        @if (wishlist.items().length > 0) {
          <div class="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter wishlist by audience">
            @for (tab of audienceTabs; track tab.key) {
              <button
                type="button"
                (click)="activeAudience.set(tab.key)"
                [attr.aria-pressed]="activeAudience() === tab.key"
                [class]="
                  'px-4 py-2 text-xs font-semibold border transition-colors cursor-pointer ' +
                  (activeAudience() === tab.key
                    ? 'border-ink bg-ink text-paper'
                    : 'border-border bg-paper text-ink-soft hover:text-ink')
                "
              >
                {{ tab.label }}
              </button>
            }
          </div>
        }

        @if (filteredItems().length === 0) {
          <div class="mt-12 border border-border bg-paper p-12 text-center space-y-5 shadow-xs">
            <h2 class="type-display text-2xl font-bold text-ink">
              {{ wishlist.items().length === 0 ? 'No saved pieces yet.' : 'No pieces in this filter.' }}
            </h2>
            <p class="mx-auto max-w-md text-sm text-ink-soft">
              Bookmark your favourite garments from the catalog to build your wardrobe rotation and
              move them directly to your bag when ready.
            </p>
            <div class="pt-2">
              <a
                routerLink="/catalog"
                class="type-label inline-flex items-center justify-center bg-ink px-8 py-3.5 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft"
              >
                Browse Catalog
              </a>
            </div>
          </div>
        } @else {
          <div class="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            @for (item of filteredItems(); track item.productId) {
              <article class="flex flex-col justify-between border border-border bg-paper shadow-xs">
                <div class="relative aspect-[4/5] w-full overflow-hidden border-b border-border bg-canvas">
                  <a [routerLink]="['/products', item.productId]" class="block h-full w-full">
                    <img
                      [src]="item.thumbnail"
                      [alt]="item.title"
                      class="h-full w-full object-cover object-center transition-transform duration-500 hover:scale-105"
                    />
                  </a>
                  <button
                    type="button"
                    (click)="wishlist.removeItem(item.productId)"
                    [attr.aria-label]="'Remove ' + item.title + ' from wishlist'"
                    class="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-paper/95 text-ink-soft hover:text-ctrl-red cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div class="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div>
                    <span class="text-[10px] font-semibold uppercase tracking-widest text-ink-soft">
                      {{ item.category }}
                    </span>
                    <a
                      [routerLink]="['/products', item.productId]"
                      class="mt-1 block text-sm font-semibold text-ink hover:text-ctrl-red line-clamp-2"
                    >
                      {{ item.title }}
                    </a>
                    <p class="mt-1.5 text-sm font-bold text-ink tabular-nums">
                      {{ item.price | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </p>
                  </div>

                  <div class="space-y-2.5">
                    <div>
                      <label
                        [for]="'wl-size-' + item.productId"
                        class="block text-[10px] font-semibold uppercase tracking-wider text-ink-soft mb-1"
                      >
                        Size
                      </label>
                      <select
                        [id]="'wl-size-' + item.productId"
                        [value]="getSelectedSize(item)"
                        (change)="setSelectedSize(item.productId, $any($event.target).value)"
                        class="w-full border border-border bg-paper px-3 py-2 text-xs text-ink"
                      >
                        @for (s of item.sizes || ['S', 'M', 'L', 'XL']; track s) {
                          <option [value]="s">{{ s }}</option>
                        }
                      </select>
                    </div>

                    <button
                      type="button"
                      (click)="moveToBag(item)"
                      class="type-label w-full bg-ink py-2.5 text-xs uppercase tracking-wider text-paper hover:bg-ink-soft cursor-pointer"
                    >
                      Move to Bag
                    </button>
                  </div>
                </div>
              </article>
            }
          </div>
        }
      </div>
    </div>

    <dialog
      #clearDialog
      aria-labelledby="clear-wishlist-title"
      closedby="any"
      (close)="onNativeClose()"
      (pointerdown)="onDialogPointerDown($event)"
      (pointerup)="onDialogPointerUp($event)"
      class="m-auto w-full max-w-sm border border-border bg-paper p-6 shadow-2xl"
    >
      <h2 id="clear-wishlist-title" class="type-display text-lg font-bold text-ink">
        Clear Saved Wishlist?
      </h2>
      <p class="mt-2 text-xs leading-relaxed text-ink-soft">
        This removes all {{ wishlist.itemCount() }} saved pieces from your wishlist archive. This
        action cannot be undone.
      </p>
      <div class="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          autofocus
          (click)="closeClearModal()"
          class="type-label border border-border px-4 py-2 text-xs uppercase tracking-wider text-ink hover:bg-canvas cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          (click)="confirmClearWishlist()"
          class="type-label bg-ctrl-red px-4 py-2 text-xs uppercase tracking-wider text-paper hover:opacity-90 cursor-pointer"
        >
          Clear All
        </button>
      </div>
    </dialog>
  `,
})
export class WishlistPageComponent {
  protected readonly wishlist = inject(WishlistService);
  private readonly cart = inject(CartService);

  private readonly clearDialogRef = viewChild<ElementRef<HTMLDialogElement>>('clearDialog');

  protected readonly activeAudience = signal<'all' | Audience>('all');
  protected readonly isClearModalOpen = signal(false);
  private readonly selectedSizes = signal<Record<number, string>>({});
  private pressedOutside = false;

  protected readonly audienceTabs: ReadonlyArray<{ key: 'all' | Audience; label: string }> = [
    { key: 'all', label: 'All Saved' },
    { key: 'men', label: 'Men' },
    { key: 'women', label: 'Women' },
    { key: 'unisex', label: 'Unisex' },
  ];

  protected readonly filteredItems = computed(() => {
    const filter = this.activeAudience();
    const list = this.wishlist.items();
    if (filter === 'all') return list;
    return list.filter((i) => i.audience === filter);
  });

  constructor() {
    effect(() => {
      const dialog = this.clearDialogRef()?.nativeElement;
      if (!dialog) return;
      if (this.isClearModalOpen() && !dialog.open) {
        dialog.showModal();
      } else if (!this.isClearModalOpen() && dialog.open) {
        dialog.close();
      }
    });
  }

  protected getSelectedSize(item: WishlistItem): string {
    return this.selectedSizes()[item.productId] || item.sizes?.[0] || 'M';
  }

  protected setSelectedSize(productId: number, size: string): void {
    this.selectedSizes.update((prev) => ({ ...prev, [productId]: size }));
  }

  protected moveToBag(item: WishlistItem): void {
    const size = this.getSelectedSize(item);
    this.cart.addItem(
      {
        productId: item.productId,
        selectedSize: size,
        title: item.title,
        price: item.price,
        thumbnail: item.thumbnail,
        selected: true,
      },
      1,
      item.stock,
      true,
    );
    this.wishlist.removeItem(item.productId);
  }

  protected moveAllToBag(): void {
    for (const item of [...this.filteredItems()]) {
      this.cart.addItem(
        {
          productId: item.productId,
          selectedSize: this.getSelectedSize(item),
          title: item.title,
          price: item.price,
          thumbnail: item.thumbnail,
          selected: true,
        },
        1,
        item.stock,
        false,
      );
      this.wishlist.removeItem(item.productId);
    }
    this.cart.openDrawer();
  }

  protected closeClearModal(): void {
    this.clearDialogRef()?.nativeElement.close();
  }

  protected confirmClearWishlist(): void {
    this.wishlist.clearWishlist();
    this.closeClearModal();
  }

  protected onNativeClose(): void {
    const dialog = this.clearDialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    this.isClearModalOpen.set(false);
  }

  protected onDialogPointerDown(event: PointerEvent): void {
    const dialog = this.clearDialogRef()?.nativeElement;
    this.pressedOutside = Boolean(dialog && event.target === dialog);
  }

  protected onDialogPointerUp(event: PointerEvent): void {
    const dialog = this.clearDialogRef()?.nativeElement;
    if (this.pressedOutside && dialog && event.target === dialog) {
      this.pressedOutside = false;
      this.closeClearModal();
      return;
    }
    this.pressedOutside = false;
  }
}
