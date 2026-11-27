import { Component, inject } from '@angular/core';
import { AdminApiService } from '../../core/services/admin-api.service';
import { ProductFormComponent } from './product-form';

@Component({
  selector: 'app-product-new-page',
  standalone: true,
  imports: [ProductFormComponent],
  template: `
    <div class="space-y-6">
      <app-product-form [isEdit]="false" [submitHandler]="handleCreate" />
    </div>
  `,
})
export class ProductNewPageComponent {
  private readonly api = inject(AdminApiService);

  protected readonly handleCreate = async (payload: Record<string, unknown>): Promise<void> => {
    await this.api.createAdminProduct(payload);
  };
}
