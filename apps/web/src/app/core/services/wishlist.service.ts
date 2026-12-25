import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Product, ProductVariant, WishlistItem } from '@ec/types';
import { getStorageItem, setStorageItem } from '../utils/storage';
import { ToastService } from './toast.service';

const WISHLIST_STORAGE_KEY = 'clothes_wishlist_items';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly toast = inject(ToastService);

  readonly items = signal<WishlistItem[]>(
    getStorageItem<WishlistItem[]>(WISHLIST_STORAGE_KEY, []),
  );
  readonly isLoaded = signal(true);
  readonly isDrawerOpen = signal(false);
  readonly itemCount = computed(() => this.items().length);

  constructor() {
    effect(() => {
      setStorageItem(WISHLIST_STORAGE_KEY, this.items());
    });
  }

  openDrawer(): void {
    this.isDrawerOpen.set(true);
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
  }

  isFavorite(productId: number, variantId?: number | null): boolean {
    if (variantId !== undefined && variantId !== null) {
      return this.items().some(
        (i) => i.productId === productId && (i.variantId === variantId || i.variantId === undefined),
      );
    }
    return this.items().some((i) => i.productId === productId);
  }

  addItem(product: Product, variant?: ProductVariant | null): void {
    const resolvedVariant =
      variant ?? product.variants?.find((v) => v.isDefault) ?? product.variants?.[0] ?? null;
    const existsIndex = this.items().findIndex((i) => i.productId === product.id);

    const nextItem: WishlistItem = {
      productId: product.id,
      variantId: resolvedVariant?.id,
      sku: resolvedVariant?.sku,
      selectedSize: resolvedVariant?.size ?? product.sizes?.[0],
      selectedColor: resolvedVariant?.color,
      title: product.title,
      price: resolvedVariant?.price ?? product.price,
      thumbnail: resolvedVariant?.thumbnail || product.thumbnail,
      category: product.category,
      audience: product.audience,
      department: product.department,
      subcategory: product.subcategory,
      fabric: product.fabric,
      sizes: product.sizes,
      stock: resolvedVariant?.stock ?? product.stock,
      addedAt: new Date().toISOString(),
    };

    if (existsIndex > -1) {
      this.items.update((prev) => {
        const updated = [...prev];
        updated[existsIndex] = nextItem;
        return updated;
      });
      this.toast.show(`Updated "${product.title}" in your Wishlist.`);
      return;
    }

    this.items.update((prev) => [nextItem, ...prev]);
    this.toast.show(`Added "${product.title}" to your Wishlist.`);
  }

  removeItem(productId: number): void {
    const target = this.items().find((i) => i.productId === productId);
    if (target) {
      this.toast.show(`Removed "${target.title}" from Wishlist.`);
    }
    this.items.update((prev) => prev.filter((i) => i.productId !== productId));
  }

  toggleItem(product: Product, variant?: ProductVariant | null): void {
    const existing = this.items().find((i) => i.productId === product.id);
    if (existing && (!variant || existing.variantId === variant.id)) {
      this.removeItem(product.id);
    } else {
      this.addItem(product, variant);
    }
  }

  clearWishlist(): void {
    this.items.set([]);
    this.toast.show('Wishlist cleared.');
  }
}
