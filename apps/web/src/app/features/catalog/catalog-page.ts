import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Product } from '@ec/types';
import { ApiService } from '../../core/services/api.service';
import { CatalogViewComponent } from './catalog-view';

@Component({
  selector: 'app-catalog-page',
  standalone: true,
  imports: [RouterLink, CatalogViewComponent],
  template: `
    <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" class="mb-6 flex items-center gap-2 text-xs text-ink-soft">
        <a
          routerLink="/"
          class="hover:text-ink transition-colors underline underline-offset-4 decoration-ctrl-red"
        >
          Home
        </a>
        <span aria-hidden="true">/</span>
        <span class="uppercase text-ink font-semibold">Store Catalog</span>
      </nav>

      <div class="mb-8 border-b-2 border-ink pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span class="type-label text-xs uppercase tracking-widest text-ink-soft block">
            All Products
          </span>
          <h1 class="type-display text-3xl text-ink sm:text-4xl font-semibold mt-1">
            Complete Collection
          </h1>
        </div>
        <div class="text-xs text-ink-soft tabular-nums">
          Showing <span class="font-semibold text-ink">{{ allProducts().length }}</span> items
        </div>
      </div>

      @if (isLoading()) {
        <div class="flex min-h-[40vh] items-center justify-center">
          <div class="h-6 w-6 animate-spin rounded-full border-2 border-ink border-t-transparent"></div>
        </div>
      } @else {
        <app-catalog-view [initialProducts]="allProducts()" />
      }
    </div>
  `,
})
export class CatalogPageComponent implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly allProducts = signal<Product[]>([]);
  protected readonly isLoading = signal(true);

  async ngOnInit(): Promise<void> {
    try {
      const products = await this.api.fetchCatalogProducts();
      this.allProducts.set(products);
    } finally {
      this.isLoading.set(false);
    }
  }
}
