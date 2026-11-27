import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { Product, WishlistItem } from '@ec/types';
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

  isFavorite(productId: number): boolean {
    return this.items().some((i) => i.productId === productId);
  }

  addItem(product: Product): void {
    const exists = this.items().some((i) => i.productId === product.id);
    if (exists) return;

    const newItem: WishlistItem = {
      productId: product.id,
      title: product.title,
      price: product.price,
      thumbnail: product.thumbnail,
      category: product.category,
      audience: product.audience,
      department: product.department,
      subcategory: product.subcategory,
      fabric: product.fabric,
      sizes: product.sizes,
      stock: product.stock,
      addedAt: new Date().toISOString(),
    };
    this.items.update((prev) => [newItem, ...prev]);
    this.toast.show(`Added "${product.title}" to your Wishlist.`);
  }

  removeItem(productId: number): void {
    const target = this.items().find((i) => i.productId === productId);
    if (target) {
      this.toast.show(`Removed "${target.title}" from Wishlist.`);
    }
    this.items.update((prev) => prev.filter((i) => i.productId !== productId));
  }

  toggleItem(product: Product): void {
    if (this.isFavorite(product.id)) {
      this.removeItem(product.id);
    } else {
      this.addItem(product);
    }
  }

  clearWishlist(): void {
    this.items.set([]);
    this.toast.show('Wishlist cleared.');
  }
}
