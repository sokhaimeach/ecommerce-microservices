import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CartItem } from '@ec/types';
import { getStorageItem, setStorageItem } from '../utils/storage';
import { computeFreeShippingProgress } from '../validators/cambodia.validators';
import { ApiService } from './api.service';
import { ToastService } from './toast.service';

const CART_STORAGE_KEY = 'cart';

export function getCartItemKey(item: {
  productId: number;
  variantId?: number;
  selectedSize?: string;
  selectedColor?: string;
  id?: string;
}): string {
  if (item.id) return item.id;
  const parts = [
    item.productId,
    item.variantId ?? '',
    item.selectedSize ?? '',
    item.selectedColor ?? '',
  ];
  return parts.filter(Boolean).join('-');
}

function matchesItem(item: CartItem, idOrProductId: string | number): boolean {
  if (item.id && item.id === String(idOrProductId)) return true;
  if (getCartItemKey(item) === String(idOrProductId)) return true;
  if (typeof idOrProductId === 'number' && item.productId === idOrProductId) return true;
  return false;
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly toast = inject(ToastService);
  private readonly api = inject(ApiService);

  private readonly initialItems = getStorageItem<CartItem[]>(CART_STORAGE_KEY, []).map((item) => ({
    ...item,
    id: item.id || getCartItemKey(item),
    selected: item.selected ?? true,
  }));

  readonly items = signal<CartItem[]>(this.initialItems);
  readonly isLoaded = signal(true);
  readonly isDrawerOpen = signal(false);

  readonly itemCount = computed(() =>
    this.items().reduce((sum, item) => sum + item.quantity, 0),
  );
  readonly subtotal = computed(() =>
    Number(
      this.items()
        .reduce((sum, item) => sum + item.price * item.quantity, 0)
        .toFixed(2),
    ),
  );
  readonly tax = computed(() => 0);
  readonly total = computed(() => this.subtotal());

  readonly selectedItems = computed(() =>
    this.items().filter((item) => item.selected !== false),
  );
  readonly selectedItemCount = computed(() =>
    this.selectedItems().reduce((sum, item) => sum + item.quantity, 0),
  );
  readonly selectedSubtotal = computed(() =>
    Number(
      this.selectedItems()
        .reduce((sum, item) => sum + item.price * item.quantity, 0)
        .toFixed(2),
    ),
  );
  readonly selectedTax = computed(() => 0);
  readonly selectedTotal = computed(() => this.selectedSubtotal());
  readonly freeShippingProgress = computed(() =>
    computeFreeShippingProgress(this.selectedSubtotal()),
  );
  readonly isAllSelected = computed(
    () => this.items().length > 0 && this.items().every((item) => item.selected !== false),
  );
  readonly hasSelectedItems = computed(() => this.selectedItems().length > 0);

  constructor() {
    effect(() => {
      setStorageItem(CART_STORAGE_KEY, this.items());
    });
  }

  openDrawer(): void {
    this.isDrawerOpen.set(true);
  }

  async mergeGuestCartOnLogin(): Promise<boolean> {
    const merged = await this.api.mergeServerCart();
    return merged !== null;
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
  }

  addItem(
    item: Omit<CartItem, 'quantity'>,
    quantity = 1,
    maxStock?: number,
    showDrawer = true,
  ): void {
    const itemKey = getCartItemKey(item);
    this.items.update((current) => {
      const existingIndex = current.findIndex(
        (i) => i.id === itemKey || getCartItemKey(i) === itemKey,
      );

      if (existingIndex > -1) {
        const existing = current[existingIndex];
        let newQty = existing.quantity + quantity;
        const effectiveMax = maxStock ?? existing.maxStock;
        if (effectiveMax !== undefined && newQty > effectiveMax) {
          newQty = effectiveMax;
        }
        const next = [...current];
        next[existingIndex] = {
          ...existing,
          quantity: newQty,
          maxStock: effectiveMax,
          selected: true,
        };
        return next;
      }

      let initialQty = quantity;
      if (maxStock !== undefined && initialQty > maxStock) {
        initialQty = maxStock;
      }

      const newItem: CartItem = {
        id: itemKey,
        productId: item.productId,
        variantId: item.variantId,
        sku: item.sku,
        selectedSize: item.selectedSize,
        selectedColor: item.selectedColor,
        title: item.title,
        price: item.price,
        thumbnail: item.thumbnail,
        quantity: initialQty,
        maxStock,
        selected: true,
      };
      return [...current, newItem];
    });

    const variantSuffix = item.selectedSize ? ` (${item.selectedSize})` : '';
    this.toast.show(`Added "${item.title}${variantSuffix}" to your bag.`);
    if (showDrawer) {
      this.isDrawerOpen.set(true);
    }
  }

  removeItem(idOrProductId: string | number): void {
    this.items.update((current) => current.filter((i) => !matchesItem(i, idOrProductId)));
  }

  updateQty(idOrProductId: string | number, quantity: number, maxStock?: number): void {
    if (quantity <= 0) {
      this.removeItem(idOrProductId);
      return;
    }

    this.items.update((current) =>
      current.map((item) => {
        if (!matchesItem(item, idOrProductId)) return item;
        const effectiveMax = maxStock ?? item.maxStock;
        let validQty = quantity;
        if (effectiveMax !== undefined && validQty > effectiveMax) {
          validQty = effectiveMax;
        }
        return { ...item, quantity: validQty };
      }),
    );
  }

  clearCart(): void {
    this.items.set([]);
  }

  toggleSelectItem(idOrProductId: string | number): void {
    this.items.update((current) =>
      current.map((item) =>
        matchesItem(item, idOrProductId)
          ? { ...item, selected: item.selected === false }
          : item,
      ),
    );
  }

  setItemSelected(idOrProductId: string | number, selected: boolean): void {
    this.items.update((current) =>
      current.map((item) =>
        matchesItem(item, idOrProductId) ? { ...item, selected } : item,
      ),
    );
  }

  toggleSelectAll(selected?: boolean): void {
    this.items.update((current) => {
      const areAllSelected =
        current.length > 0 && current.every((i) => i.selected !== false);
      const targetState = selected !== undefined ? selected : !areAllSelected;
      return current.map((item) => ({ ...item, selected: targetState }));
    });
  }

  removeSelectedItems(): void {
    this.items.update((current) => current.filter((item) => item.selected === false));
  }
}
