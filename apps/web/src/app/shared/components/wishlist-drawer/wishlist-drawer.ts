import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { WishlistItem } from '@ec/types';
import { CartService } from '../../../core/services/cart.service';
import { WishlistService } from '../../../core/services/wishlist.service';

@Component({
  selector: 'app-wishlist-drawer',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <dialog
      #dialogEl
      aria-labelledby="wishlist-drawer-title"
      closedby="any"
      (close)="onNativeClose()"
      (pointerdown)="onPointerDown($event)"
      (pointerup)="onPointerUp($event)"
      class="inset-0 m-0 ml-auto h-[100dvh] max-h-none w-full max-w-md border-0 border-l border-border bg-paper p-0 shadow-2xl open:flex flex-col"
    >
      <div class="flex h-full w-full flex-col bg-paper">
        <div class="flex items-center justify-between border-b border-border px-6 py-4">
          <div class="flex items-center gap-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              class="h-4 w-4 fill-ctrl-red text-ctrl-red"
              aria-hidden="true"
            >
              <path
                d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
              />
            </svg>
            <h1
              id="wishlist-drawer-title"
              class="type-label text-xs uppercase tracking-widest text-ink font-semibold"
            >
              Wishlist / Favorites
            </h1>
            <span class="text-xs text-ink-soft tabular-nums">
              ({{ wishlist.itemCount() }} {{ wishlist.itemCount() === 1 ? 'piece' : 'pieces' }})
            </span>
          </div>

          <button
            type="button"
            autofocus
            (click)="close()"
            class="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 text-ink-soft hover:text-ink transition-colors cursor-pointer"
            aria-label="Close wishlist"
          >
            <svg
              class="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              stroke-width="1.5"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div class="flex-1 overflow-y-auto px-6 divide-y divide-border/60">
          @if (wishlist.items().length === 0) {
            <div class="flex h-full flex-col items-center justify-center text-center py-12">
              <div
                class="h-12 w-12 rounded-full bg-ctrl-red/10 flex items-center justify-center text-ctrl-red mb-3"
                aria-hidden="true"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  class="h-6 w-6 fill-none stroke-current stroke-2"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"
                  />
                </svg>
              </div>
              <span class="type-label text-xs uppercase tracking-widest text-ink font-semibold">
                Wishlist Empty
              </span>
              <p class="mt-2 text-xs text-ink-soft max-w-xs leading-relaxed">
                Save your favorite silhouettes and tailoring pieces to review or purchase later.
              </p>
              <div class="mt-6 flex flex-col gap-2 w-full max-w-xs">
                <a
                  routerLink="/catalog"
                  [queryParams]="{ audience: 'men' }"
                  (click)="close()"
                  class="type-label inline-flex items-center justify-center bg-ink px-6 py-3 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft transition-colors"
                >
                  Explore Men's Collection
                </a>
                <a
                  routerLink="/catalog"
                  (click)="close()"
                  class="type-label inline-flex items-center justify-center border border-border px-6 py-2.5 text-xs uppercase tracking-widest text-ink hover:border-ink transition-colors"
                >
                  Browse Full Catalog
                </a>
              </div>
            </div>
          } @else {
            @for (item of wishlist.items(); track item.productId) {
              <div class="py-4 flex gap-4 items-center">
                <a
                  [routerLink]="['/products', item.productId]"
                  (click)="close()"
                  class="relative h-20 w-20 shrink-0 overflow-hidden border border-border bg-backdrop p-1"
                >
                  <img
                    [src]="item.thumbnail"
                    [alt]="item.title"
                    class="h-full w-full object-contain p-1"
                  />
                </a>

                <div class="flex-1 min-w-0">
                  <div class="flex items-start justify-between gap-2">
                    <a
                      [routerLink]="['/products', item.productId]"
                      (click)="close()"
                      class="text-xs font-semibold text-ink hover:text-ctrl-red transition-colors truncate block"
                    >
                      {{ item.title }}
                    </a>
                    <button
                      type="button"
                      (click)="wishlist.removeItem(item.productId)"
                      [attr.aria-label]="'Remove ' + item.title"
                      class="text-ink-soft hover:text-ctrl-red p-1 cursor-pointer transition-colors"
                    >
                      ✕
                    </button>
                  </div>

                  <div class="flex items-center gap-2 mt-0.5 text-[11px] font-mono text-ink-soft">
                    <span>{{ item.category }}</span>
                    @if (item.audience) {
                      <span>•</span>
                      <span class="uppercase text-ink font-medium">{{ item.audience }}</span>
                    }
                  </div>

                  <div class="mt-2 flex items-center justify-between">
                    <span class="font-mono text-xs font-bold text-ink">
                      {{ item.price | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </span>

                    <button
                      type="button"
                      (click)="handleMoveToCart(item)"
                      class="type-label inline-flex items-center gap-1 bg-ink px-3 py-1.5 text-[10px] uppercase tracking-wider text-paper hover:bg-ink-soft transition-all cursor-pointer shadow-xs active:scale-95"
                    >
                      <span>Move to Bag</span>
                      <span aria-hidden="true">→</span>
                    </button>
                  </div>
                </div>
              </div>
            }
          }
        </div>

        @if (wishlist.items().length > 0) {
          <div class="border-t border-border bg-canvas/30 p-6 space-y-3">
            <a
              routerLink="/wishlist"
              (click)="close()"
              class="type-label flex w-full items-center justify-center gap-2 bg-ink py-3 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft transition-colors shadow-xs"
            >
              <span>View Full Wishlist Page</span>
              <span aria-hidden="true">→</span>
            </a>

            <div class="flex items-center justify-between text-[11px] font-mono text-ink-soft pt-1">
              <span>{{ wishlist.itemCount() }} saved pieces</span>
              <button
                type="button"
                (click)="wishlist.clearWishlist()"
                class="hover:text-ctrl-red transition-colors underline underline-offset-2 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          </div>
        }
      </div>
    </dialog>
  `,
})
export class WishlistDrawerComponent {
  protected readonly wishlist = inject(WishlistService);
  private readonly cart = inject(CartService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private pressedOutside = false;

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const open = this.wishlist.isDrawerOpen();
      if (!dialog) return;
      if (open && !dialog.open) {
        dialog.showModal();
      } else if (!open && dialog.open) {
        dialog.close();
      }
    });
  }

  protected handleMoveToCart(item: WishlistItem): void {
    const defaultSize = item.sizes?.[0] || 'M';
    this.cart.addItem(
      {
        id: `${item.productId}-${defaultSize}`,
        productId: item.productId,
        variantId: undefined,
        sku: `CLO-${item.productId.toString().padStart(4, '0')}`,
        selectedSize: defaultSize,
        title: item.title,
        price: item.price,
        thumbnail: item.thumbnail,
      },
      1,
      item.stock,
      true,
    );
    this.wishlist.removeItem(item.productId);
    this.close();
  }

  protected close(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    } else {
      this.wishlist.closeDrawer();
    }
  }

  protected onNativeClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    if (this.wishlist.isDrawerOpen()) {
      this.wishlist.closeDrawer();
    }
  }

  private isOutside(event: PointerEvent, dialog: HTMLDialogElement): boolean {
    const r = dialog.getBoundingClientRect();
    return (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    );
  }

  protected onPointerDown(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) this.pressedOutside = this.isOutside(event, dialog);
  }

  protected onPointerUp(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog && this.pressedOutside && this.isOutside(event, dialog)) {
      this.close();
    }
    this.pressedOutside = false;
  }
}
