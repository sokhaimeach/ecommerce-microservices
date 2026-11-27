import { Component, OnDestroy, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LucideAlertCircle, LucideArrowLeft } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService, AdminProduct } from '../../core/services/admin-api.service';
import { ProductFormComponent } from './product-form';

@Component({
  selector: 'app-product-edit-page',
  standalone: true,
  imports: [RouterLink, ProductFormComponent, LucideAlertCircle, LucideArrowLeft],
  template: `
    @if (isLoading()) {
      <div class="flex min-h-[50vh] items-center justify-center">
        <div class="flex flex-col items-center gap-2 text-xs text-slate-500">
          <div class="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800"></div>
          <span>Retrieving product #{{ productId() }}...</span>
        </div>
      </div>
    } @else if (errorMessage() || !product()) {
      <div role="alert" class="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-800">
        <svg lucideAlertCircle class="mx-auto h-8 w-8 text-rose-600 mb-2" aria-hidden="true"></svg>
        <h1 class="font-bold text-sm">Product not found</h1>
        <p class="mt-1">{{ errorMessage() || 'Unable to find product record.' }}</p>
        <a
          routerLink="/products"
          class="mt-4 inline-flex items-center gap-1 font-semibold text-slate-900 underline"
        >
          <svg lucideArrowLeft class="h-3 w-3" aria-hidden="true"></svg>
          <span>Back to Products Catalog</span>
        </a>
      </div>
    } @else if (product(); as prod) {
      <div class="space-y-6">
        <app-product-form
          [initialData]="prod"
          [isEdit]="true"
          [submitHandler]="handleUpdate"
        />
      </div>
    }
  `,
})
export class ProductEditPageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AdminApiService);

  protected readonly productId = signal('');
  protected readonly product = signal<AdminProduct | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly errorMessage = signal<string | null>(null);

  private routeSub: Subscription;

  constructor() {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const id = params.get('id') || '';
      this.productId.set(id);
      if (id) {
        void this.loadProduct(id);
      } else {
        this.isLoading.set(false);
      }
    });
  }

  private async loadProduct(id: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      const data = await this.api.fetchAdminProductDetail(id);
      this.product.set(data);
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Failed to load product.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected readonly handleUpdate = async (payload: Record<string, unknown>): Promise<void> => {
    await this.api.updateAdminProduct(this.productId(), payload);
  };

  ngOnDestroy(): void {
    this.routeSub.unsubscribe();
  }
}
