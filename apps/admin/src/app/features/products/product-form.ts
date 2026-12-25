import { ChangeDetectionStrategy, Component, OnInit, effect, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  EcAlertComponent,
  EcButtonComponent,
  EcCardComponent,
  EcFormFieldComponent,
  EcInputComponent,
  ToastService,
} from '@ec/ui';
import { LucideArrowLeft } from '@lucide/angular';
import {
  AdminApiService,
  AdminCategory,
  AdminProduct,
  AdminProductImage,
  AdminProductVariant,
} from '../../core/services/admin-api.service';
import { ProductImageManagerComponent } from './product-image-manager';
import { VariantMatrixEditorComponent } from './variant-matrix-editor';

@Component({
  selector: 'app-product-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    EcAlertComponent,
    EcButtonComponent,
    EcCardComponent,
    EcFormFieldComponent,
    EcInputComponent,
    VariantMatrixEditorComponent,
    ProductImageManagerComponent,
    LucideArrowLeft,
  ],
  template: `
    <form [formGroup]="form" (ngSubmit)="handleSubmit()" novalidate class="max-w-5xl space-y-6 pb-8">
      <div
        class="flex flex-col gap-3 border-b border-[var(--ec-border-subtle)] pb-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <a
            routerLink="/products"
            class="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]"
          >
            <svg lucideArrowLeft class="size-3" aria-hidden="true"></svg>
            <span>Back to products</span>
          </a>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)]">
            {{ isEdit() ? 'Edit Product: ' + (initialData()?.title || '') : 'Create New Product' }}
          </h1>
        </div>

        <div class="flex items-center gap-2">
          <a
            routerLink="/products"
            class="inline-flex h-9 items-center rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3.5 text-xs font-semibold text-[var(--ec-text-primary)] hover:bg-[var(--ec-bg-subtle)]"
          >
            Cancel
          </a>
          <ec-button type="submit" variant="primary" size="sm" [loading]="isSubmitting()">
            {{ isEdit() ? 'Update product' : 'Publish product' }}
          </ec-button>
        </div>
      </div>

      @if (errorMessage(); as err) {
        <ec-alert tone="danger" title="Could not save product">{{ err }}</ec-alert>
      }

      <ec-card padding="lg">
        <h2 class="mb-4 text-sm font-bold text-[var(--ec-text-primary)]">Core Details</h2>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <ec-form-field label="Product title" [required]="true" [error]="titleError()">
              <ec-input
                formControlName="title"
                placeholder="e.g. Heavyweight Organic Cotton Crewneck"
                [invalid]="!!titleError()"
              />
            </ec-form-field>
          </div>

          <ec-form-field label="Custom slug" hint="Auto-generated if left blank">
            <ec-input formControlName="slug" placeholder="heavyweight-cotton-crewneck" />
          </ec-form-field>

          <ec-form-field label="Base price (USD)" [required]="true" [error]="priceError()">
            <ec-input
              formControlName="base_price"
              type="number"
              placeholder="48.00"
              [invalid]="!!priceError()"
            />
          </ec-form-field>

          <div class="sm:col-span-2">
            <label
              for="prod-desc"
              class="mb-1.5 block text-xs font-semibold text-[var(--ec-text-primary)]"
            >
              Description
            </label>
            <textarea
              id="prod-desc"
              formControlName="description"
              rows="3"
              placeholder="Garment construction, fit notes, and care details..."
              class="w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] p-3 text-sm text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)]"
            ></textarea>
          </div>
        </div>
      </ec-card>

      <ec-card padding="lg">
        <h2 class="mb-4 text-sm font-bold text-[var(--ec-text-primary)]">Taxonomy &amp; Material</h2>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label for="prod-cat" class="mb-1.5 block text-xs font-semibold text-[var(--ec-text-primary)]">
              Category
            </label>
            <select
              id="prod-cat"
              formControlName="category_id"
              class="h-10 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-sm text-[var(--ec-text-primary)]"
            >
              <option [ngValue]="null">Uncategorized</option>
              @for (cat of categories(); track cat.id) {
                <option [ngValue]="cat.id">{{ cat.name }}</option>
              }
            </select>
          </div>

          <div>
            <label for="prod-dept" class="mb-1.5 block text-xs font-semibold text-[var(--ec-text-primary)]">
              Department
            </label>
            <select
              id="prod-dept"
              formControlName="department"
              class="h-10 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-sm text-[var(--ec-text-primary)]"
            >
              <option value="clothes">Clothes</option>
              <option value="shoes">Shoes</option>
              <option value="accessories">Accessories</option>
            </select>
          </div>

          <div>
            <label for="prod-aud" class="mb-1.5 block text-xs font-semibold text-[var(--ec-text-primary)]">
              Audience
            </label>
            <select
              id="prod-aud"
              formControlName="audience"
              class="h-10 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-sm text-[var(--ec-text-primary)]"
            >
              <option value="unisex">Unisex</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="kids">Kids</option>
            </select>
          </div>

          <ec-form-field label="Fabric / GSM">
            <ec-input formControlName="fabric" placeholder="320 GSM Organic Cotton" />
          </ec-form-field>
        </div>

        <div class="mt-4 flex flex-wrap gap-6 pt-2 text-xs font-semibold text-[var(--ec-text-primary)]">
          <label class="flex items-center gap-2">
            <input type="checkbox" formControlName="is_active" class="size-4 accent-[var(--ec-accent-primary)]" />
            <span>Published on storefront</span>
          </label>
          <label class="flex items-center gap-2">
            <input type="checkbox" formControlName="is_featured" class="size-4 accent-[var(--ec-accent-primary)]" />
            <span>Featured collection piece</span>
          </label>
        </div>
      </ec-card>

      <ec-card padding="lg">
        <app-variant-matrix-editor
          [variants]="variants()"
          [skuPrefix]="form.controls.slug.value || form.controls.title.value || 'SKU'"
          (variantsChange)="variants.set($event)"
        />
      </ec-card>

      <ec-card padding="lg">
        <app-product-image-manager
          [images]="images()"
          (imagesChange)="images.set($event)"
        />
      </ec-card>
    </form>
  `,
})
export class ProductFormComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly initialData = input<AdminProduct | null>(null);
  readonly isEdit = input(false);
  readonly submitHandler = input<((payload: Record<string, unknown>) => Promise<unknown>) | null>(
    null,
  );

  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly variants = signal<AdminProductVariant[]>([]);
  protected readonly images = signal<AdminProductImage[]>([]);
  protected readonly isSubmitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.group({
    title: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(2)]),
    slug: this.fb.nonNullable.control(''),
    description: this.fb.nonNullable.control(''),
    base_price: this.fb.nonNullable.control<number>(0, [Validators.required, Validators.min(0.01)]),
    category_id: this.fb.control<number | null>(null),
    department: this.fb.nonNullable.control('clothes'),
    audience: this.fb.nonNullable.control('unisex'),
    subcategory: this.fb.nonNullable.control('tshirt'),
    fabric: this.fb.nonNullable.control(''),
    is_active: this.fb.nonNullable.control(true),
    is_featured: this.fb.nonNullable.control(false),
  });

  constructor() {
    effect(() => {
      const data = this.initialData();
      if (!data) return;
      this.form.patchValue({
        title: data.title || '',
        slug: data.slug || '',
        description: data.description || '',
        base_price: Number(data.base_price) || 0,
        category_id: data.category_id ?? data.category?.id ?? null,
        department: data.department || 'clothes',
        audience: data.audience || 'unisex',
        subcategory: data.subcategory || 'tshirt',
        fabric: data.fabric || '',
        is_active: data.is_active !== false,
        is_featured: Boolean(data.is_featured),
      });
      this.variants.set(data.variants ? [...data.variants] : []);
      this.images.set(data.images ? [...data.images] : []);
    });
  }

  ngOnInit(): void {
    void this.loadCategories();
  }

  protected titleError(): string | null {
    const ctrl = this.form.controls.title;
    if (!ctrl.touched && !this.submitted()) return null;
    if (ctrl.hasError('required')) return 'Product title is required.';
    if (ctrl.hasError('minlength')) return 'Enter at least 2 characters.';
    return null;
  }

  protected priceError(): string | null {
    const ctrl = this.form.controls.base_price;
    if (!ctrl.touched && !this.submitted()) return null;
    if (ctrl.hasError('required') || ctrl.hasError('min')) {
      return 'Base price must be greater than $0.00.';
    }
    return null;
  }

  private async loadCategories(): Promise<void> {
    try {
      this.categories.set(await this.api.fetchAdminCategories());
    } catch {
      this.categories.set([]);
    }
  }

  protected async handleSubmit(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const raw = this.form.getRawValue();
    const payload: Record<string, unknown> = {
      title: raw.title.trim(),
      slug: raw.slug.trim() || undefined,
      description: raw.description.trim(),
      base_price: Number(raw.base_price),
      category_id: raw.category_id,
      department: raw.department,
      audience: raw.audience,
      subcategory: raw.subcategory,
      fabric: raw.fabric.trim(),
      is_active: raw.is_active,
      is_featured: raw.is_featured,
      variants: this.variants(),
      images: this.images().filter((img) => img.image_url.trim()),
    };

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      const customHandler = this.submitHandler();
      const existing = this.initialData();
      if (customHandler) {
        await customHandler(payload);
        this.toast.show({
          tone: 'success',
          title: this.isEdit() ? 'Product updated' : 'Product published',
          description: raw.title,
        });
      } else if (this.isEdit() && existing?.id) {
        await this.api.updateAdminProduct(existing.id, payload);
        this.toast.show({ tone: 'success', title: 'Product updated', description: raw.title });
      } else {
        await this.api.createAdminProduct(payload);
        this.toast.show({ tone: 'success', title: 'Product published', description: raw.title });
      }
      await this.router.navigate(['/products']);
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
