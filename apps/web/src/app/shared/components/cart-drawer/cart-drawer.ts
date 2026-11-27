import { CurrencyPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService, getCartItemKey } from '../../../core/services/cart.service';
import { toKhr } from '../../../core/utils/cambodia-locations';

@Component({
  selector: 'app-cart-drawer',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <dialog
      #dialogEl
      aria-labelledby="cart-drawer-title"
      closedby="any"
      (close)="onNativeClose()"
      (pointerdown)="onPointerDown($event)"
      (pointerup)="onPointerUp($event)"
      class="inset-0 m-0 ml-auto h-[100dvh] max-h-none w-full max-w-md border-0 border-l border-border bg-paper p-0 shadow-2xl open:flex flex-col"
    >
      <div #panelEl class="flex h-full w-full flex-col bg-paper">
        <div class="flex items-center justify-between border-b border-border px-6 py-4">
          <div class="flex items-center gap-2">
            <h1
              id="cart-drawer-title"
              class="type-label text-xs uppercase tracking-widest text-ink font-semibold"
            >
              Shopping Bag
            </h1>
            <span class="text-xs text-ink-soft tabular-nums">
              ({{ cart.selectedItemCount() }}/{{ cart.itemCount() }} selected)
            </span>
          </div>
          <button
            type="button"
            autofocus
            (click)="close()"
            class="min-h-[44px] min-w-[44px] flex items-center justify-center p-2 text-ink-soft hover:text-ink transition-colors cursor-pointer"
            aria-label="Close bag"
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
          @if (cart.items().length === 0) {
            <div class="flex h-full flex-col items-center justify-center text-center py-12">
              <span class="type-label text-xs uppercase tracking-widest text-ink-soft">
                Bag Empty
              </span>
              <p class="mt-2 text-xs text-ink-soft">
                No items have been added to your shopping bag.
              </p>
              <a
                routerLink="/catalog"
                (click)="close()"
                class="type-label mt-6 inline-flex items-center gap-2 border border-ink px-6 py-2.5 text-xs text-ink uppercase tracking-wider hover:bg-canvas transition-colors"
              >
                Explore The Catalog →
              </a>
            </div>
          } @else {
            @for (item of cart.items(); track itemKey(item)) {
              <div
                [class]="
                  'flex items-start gap-3 py-4 transition-opacity ' +
                  (item.selected !== false ? 'opacity-100' : 'opacity-60')
                "
              >
                <label
                  class="cursor-pointer pt-1"
                  [title]="item.selected !== false ? 'Unselect for checkout' : 'Select for checkout'"
                >
                  <input
                    type="checkbox"
                    [checked]="item.selected !== false"
                    (change)="cart.toggleSelectItem(itemKey(item))"
                    class="h-4 w-4 rounded-none accent-ink cursor-pointer"
                    [attr.aria-label]="'Select ' + item.title"
                  />
                </label>

                <div class="relative h-20 w-20 shrink-0 border border-border bg-backdrop p-2 flex items-center justify-center">
                  <img
                    [src]="item.thumbnail"
                    [alt]="item.title"
                    class="h-full w-full object-contain p-1"
                  />
                </div>

                <div class="flex flex-1 flex-col justify-between min-w-0">
                  <div>
                    <div class="flex justify-between items-start gap-2">
                      <h2 class="text-xs font-medium text-ink line-clamp-1">{{ item.title }}</h2>
                      <button
                        type="button"
                        (click)="cart.removeItem(itemKey(item))"
                        class="text-ink-soft hover:text-ctrl-red transition-colors cursor-pointer p-0.5"
                        title="Remove piece"
                        [attr.aria-label]="'Remove ' + item.title"
                      >
                        <svg
                          class="h-4 w-4"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          stroke-width="1.5"
                          aria-hidden="true"
                        >
                          <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5 mt-1">
                      @if (item.selectedSize) {
                        <span class="text-[10px] font-medium px-1.5 py-0.5 bg-backdrop text-ink border border-border">
                          Size: {{ item.selectedSize }}
                        </span>
                      }
                      @if (item.selectedColor) {
                        <span class="text-[10px] font-medium px-1.5 py-0.5 bg-backdrop text-ink-soft border border-border">
                          Color: {{ item.selectedColor }}
                        </span>
                      }
                    </div>

                    <div class="flex items-center gap-2 mt-1">
                      <span class="text-xs text-ink-soft tabular-nums">
                        {{ item.price | currency: 'USD' : 'symbol' : '1.2-2' }}
                      </span>
                      @if (item.selected === false) {
                        <span class="text-[9px] font-medium uppercase bg-backdrop px-1 text-ink-soft border border-border">
                          Unselected
                        </span>
                      }
                    </div>
                  </div>

                  <div class="flex items-center justify-between mt-3">
                    <div class="flex items-center border border-border bg-paper">
                      <button
                        type="button"
                        (click)="cart.updateQty(itemKey(item), item.quantity - 1, item.maxStock ?? 99)"
                        [disabled]="item.quantity <= 1"
                        class="h-7 w-7 flex items-center justify-center text-xs text-ink hover:bg-canvas disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        -
                      </button>
                      <span class="h-7 w-8 flex items-center justify-center text-xs font-semibold tabular-nums text-ink border-x border-border">
                        {{ item.quantity }}
                      </span>
                      <button
                        type="button"
                        (click)="cart.updateQty(itemKey(item), item.quantity + 1, item.maxStock ?? 99)"
                        [disabled]="item.quantity >= (item.maxStock ?? 99)"
                        class="h-7 w-7 flex items-center justify-center text-xs text-ink hover:bg-canvas disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <span class="text-xs font-semibold tabular-nums text-ink">
                      {{ item.price * item.quantity | currency: 'USD' : 'symbol' : '1.2-2' }}
                    </span>
                  </div>
                </div>
              </div>
            }
          }
        </div>

        @if (cart.items().length > 0) {
          <div class="border-t border-border bg-paper p-6 space-y-4">
            <div class="space-y-1.5 text-xs">
              <div class="flex justify-between text-ink-soft">
                <span>Selected Subtotal</span>
                <div class="text-right">
                  <span class="text-ink font-semibold tabular-nums">
                    {{ cart.selectedSubtotal() | currency: 'USD' : 'symbol' : '1.2-2' }} USD
                  </span>
                  <span class="text-[10px] text-ink-soft tabular-nums block">
                    ≈ {{ formatKhr(cart.selectedSubtotal()) }}
                  </span>
                </div>
              </div>
              <div class="flex justify-between text-ink-soft text-[11px]">
                <span>Cambodia Delivery</span>
                <span>Calculated at checkout</span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3 pt-2">
              <a
                routerLink="/cart"
                (click)="close()"
                class="type-label flex items-center justify-center border border-ink py-3 text-xs uppercase tracking-widest text-ink hover:bg-canvas transition-colors text-center"
              >
                Review Bag
              </a>
              @if (cart.selectedItemCount() > 0) {
                <a
                  routerLink="/checkout"
                  (click)="close()"
                  class="type-label flex items-center justify-center bg-ink py-3 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft transition-colors text-center font-semibold"
                >
                  Checkout ({{ cart.selectedItemCount() }})
                </a>
              } @else {
                <a
                  routerLink="/cart"
                  (click)="close()"
                  class="type-label flex items-center justify-center bg-border py-3 text-xs uppercase tracking-widest text-ink-soft hover:bg-border-strong transition-colors text-center font-semibold"
                >
                  Select Items
                </a>
              }
            </div>
          </div>
        }
      </div>
    </dialog>
  `,
})
export class CartDrawerComponent {
  protected readonly cart = inject(CartService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private pressedOutside = false;

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const open = this.cart.isDrawerOpen();
      if (!dialog) return;
      if (open && !dialog.open) {
        dialog.showModal();
      } else if (!open && dialog.open) {
        dialog.close();
      }
    });
  }

  protected itemKey(item: Parameters<typeof getCartItemKey>[0]): string {
    return item.id || getCartItemKey(item);
  }

  protected formatKhr(usd: number): string {
    return toKhr(usd);
  }

  protected close(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    } else {
      this.cart.closeDrawer();
    }
  }

  protected onNativeClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    if (this.cart.isDrawerOpen()) {
      this.cart.closeDrawer();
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
