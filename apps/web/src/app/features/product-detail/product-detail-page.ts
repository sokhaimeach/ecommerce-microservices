import { CurrencyPipe } from '@angular/common';
import { Component, OnDestroy, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Product } from '@ec/types';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { ProductCardComponent } from '../../shared/components/product-card/product-card';
import { AddToCartButtonComponent } from './add-to-cart-button';

@Component({
  selector: 'app-product-detail-page',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, AddToCartButtonComponent, ProductCardComponent],
  template: `
    @if (isLoading()) {
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-12 animate-pulse">
          <div class="lg:col-span-7 aspect-[4/5] bg-canvas border border-border"></div>
          <div class="lg:col-span-5 space-y-6 py-4">
            <div class="h-4 w-32 bg-canvas"></div>
            <div class="h-10 w-3/4 bg-canvas"></div>
            <div class="h-6 w-24 bg-canvas"></div>
            <div class="h-24 w-full bg-canvas"></div>
            <div class="h-12 w-full bg-canvas"></div>
          </div>
        </div>
      </div>
    } @else if (product(); as prod) {
      <div class="bg-paper min-h-screen border-b border-border pb-20 sm:pb-16">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-4">
          <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs text-ink-soft">
            <a routerLink="/" class="hover:text-ink transition-colors">Home</a>
            <span aria-hidden="true">/</span>
            <a routerLink="/catalog" class="hover:text-ink transition-colors">Catalog</a>
            @if (prod.department) {
              <span aria-hidden="true">/</span>
              <a
                routerLink="/catalog"
                [queryParams]="{ dept: prod.department }"
                class="capitalize hover:text-ink transition-colors"
              >
                {{ prod.department }}
              </a>
            }
            <span aria-hidden="true">/</span>
            <span class="text-ink font-medium truncate">{{ prod.title }}</span>
          </nav>
        </div>

        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 pb-16">
          <div class="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-14 items-start">
            <div class="lg:col-span-7 border border-border bg-canvas relative aspect-[4/5] overflow-hidden">
              <img
                [src]="prod.thumbnail"
                [alt]="prod.title"
                class="h-full w-full object-cover object-center"
              />
              @if (prod.department) {
                <span class="absolute top-4 left-4 bg-paper/90 backdrop-blur-sm border border-border px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-ink">
                  {{ prod.department }}
                </span>
              }
            </div>

            <div class="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
              <div>
                <div class="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-widest text-ink-soft">
                  <span>{{ prod.category }}</span>
                  @if (prod.audience) {
                    <span>{{ prod.audience }} Collection</span>
                  }
                </div>
                <h1 class="type-display mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-ink">
                  {{ prod.title }}
                </h1>
                <p class="mt-3 text-xl font-bold text-ink tabular-nums">
                  {{ prod.price | currency: 'USD' : 'symbol' : '1.2-2' }}
                </p>
              </div>

              @if (prod.description) {
                <p class="text-sm leading-relaxed text-ink-soft">
                  {{ prod.description }}
                </p>
              }

              <app-add-to-cart-button [product]="prod" />

              <div class="border-t border-border pt-6 space-y-3 text-xs text-ink-soft">
                @if (prod.fabric) {
                  <div class="flex justify-between">
                    <span class="font-semibold text-ink">Fabric Composition</span>
                    <span>{{ prod.fabric }}</span>
                  </div>
                }
                <div class="flex justify-between">
                  <span class="font-semibold text-ink">Delivery Coverage</span>
                  <span>Same-day Phnom Penh · 25 Provinces</span>
                </div>
                <div class="flex justify-between">
                  <span class="font-semibold text-ink">Payment Methods</span>
                  <span>Bakong KHQR · Cash on Delivery</span>
                </div>
              </div>
            </div>
          </div>

          @if (relatedProducts().length > 0) {
            <section class="mt-20 border-t border-border pt-12" aria-labelledby="related-heading">
              <div class="flex items-end justify-between mb-6">
                <div>
                  <span class="type-label text-[10px] uppercase tracking-widest text-ctrl-red font-semibold">
                    Continue Exploring
                  </span>
                  <h2 id="related-heading" class="type-display text-2xl font-bold text-ink mt-1">
                    Curated Pairings
                  </h2>
                </div>
                <a
                  routerLink="/catalog"
                  class="type-label text-xs text-ink underline underline-offset-4 hover:text-ctrl-red"
                >
                  View All Pieces →
                </a>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-border">
                @for (item of relatedProducts(); track item.id) {
                  <app-product-card [product]="item" />
                }
              </div>
            </section>
          }
        </div>
      </div>
    } @else {
      <div class="mx-auto max-w-2xl px-4 py-24 text-center space-y-5">
        <span class="type-label text-xs uppercase tracking-widest text-ctrl-red">Piece Not Found</span>
        <h1 class="type-display text-3xl font-bold text-ink">We could not locate that garment.</h1>
        <p class="text-sm text-ink-soft">
          It may have been archived or sold out from our current seasonal collection.
        </p>
        <div class="pt-4">
          <a
            routerLink="/catalog"
            class="type-label inline-flex items-center justify-center bg-ink px-8 py-3.5 text-xs uppercase tracking-widest text-paper hover:bg-ink-soft"
          >
            Explore Catalog
          </a>
        </div>
      </div>
    }
  `,
})
export class ProductDetailPageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly titleService = inject(Title);

  protected readonly isLoading = signal(true);
  protected readonly product = signal<Product | null>(null);
  protected readonly relatedProducts = signal<Product[]>([]);

  private routeSub: Subscription;

  constructor() {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id');
      if (id) {
        void this.loadProduct(id);
      } else {
        this.product.set(null);
        this.isLoading.set(false);
      }
    });
  }

  private async loadProduct(idOrSlug: string): Promise<void> {
    this.isLoading.set(true);
    try {
      const detail = await this.api.fetchProductDetail(idOrSlug);
      this.product.set(detail);

      if (detail) {
        this.titleService.setTitle(`${detail.title} | Clothes™`);
        const all = await this.api.fetchCatalogProducts({
          department: detail.department,
        });
        this.relatedProducts.set(all.filter((p) => p.id !== detail.id).slice(0, 4));
      } else {
        this.titleService.setTitle('Piece Not Found | Clothes™');
        this.relatedProducts.set([]);
      }
    } finally {
      this.isLoading.set(false);
    }
  }

  ngOnDestroy(): void {
    this.routeSub.unsubscribe();
  }
}
