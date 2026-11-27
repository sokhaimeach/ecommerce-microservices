import { Component, OnInit, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  LucideAlertCircle,
  LucideArrowLeft,
  LucidePlus,
  LucideStar,
  LucideTrash2,
} from '@lucide/angular';
import {
  AdminApiService,
  AdminCategory,
  AdminProduct,
  AdminProductImage,
  AdminProductVariant,
} from '../../core/services/admin-api.service';
import { ProductThumbnailComponent } from '../../shared/components/product-thumbnail/product-thumbnail';
import { VariantMatrixEditorComponent } from './variant-matrix-editor';

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [
    RouterLink,
    FormsModule,
    ProductThumbnailComponent,
    VariantMatrixEditorComponent,
    LucideArrowLeft,
    LucidePlus,
    LucideTrash2,
    LucideAlertCircle,
    LucideStar,
  ],
  template: `
    <form (ngSubmit)="handleSubmit()" novalidate class="space-y-8 max-w-5xl">
      <div class="flex items-center justify-between border-b border-neutral-200 pb-4">
        <div>
          <a
            routerLink="/products"
            class="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 hover:text-neutral-800 mb-1"
          >
            <svg lucideArrowLeft class="h-3 w-3" aria-hidden="true"></svg>
            <span>Back to Products</span>
          </a>
          <h1 class="text-xl font-bold tracking-tight text-neutral-900">
            {{ isEdit() ? 'Edit Product: ' + (initialData()?.title || '') : 'Create New Apparel Product' }}
          </h1>
        </div>

        <div class="flex items-center gap-3">
          <a
            routerLink="/products"
            class="rounded-lg border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition"
          >
            Cancel
          </a>
          <button
            type="submit"
            [disabled]="isSubmitting()"
            class="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 hover:bg-[#944434] px-5 py-2 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            @if (isSubmitting()) {
              <div class="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              <span>Saving Product...</span>
            } @else {
              <span>{{ isEdit() ? 'Update Product' : 'Publish Product' }}</span>
            }
          </button>
        </div>
      </div>

      @if (errorMessage(); as err) {
        <div
          role="alert"
          class="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800"
        >
          <svg lucideAlertCircle class="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true"></svg>
          <span>{{ err }}</span>
        </div>
      }

      <div class="rounded-xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
        <h2 class="text-sm font-bold text-neutral-900 border-b border-neutral-100 pb-2">
          General Information
        </h2>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <label for="prod-title" class="block text-xs font-semibold text-neutral-700 mb-1">
              Product Title *
            </label>
            <input
              id="prod-title"
              name="title"
              type="text"
              required
              placeholder="e.g. Classic Organic Cotton Crewneck T-Shirt"
              [(ngModel)]="title"
              class="w-full rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-hidden"
            />
          </div>

          <div>
            <label for="prod-slug" class="block text-xs font-semibold text-neutral-700 mb-1">
              Custom Slug (Optional)
            </label>
            <p id="hint-prod-slug" class="text-[11px] text-neutral-400 mb-1">
              Auto-generated from title if blank.
            </p>
            <input
              id="prod-slug"
              name="slug"
              type="text"
              spellcheck="false"
              aria-describedby="hint-prod-slug"
              placeholder="e.g. classic-organic-cotton-crewneck"
              [(ngModel)]="slug"
              class="w-full rounded-lg border border-neutral-200 px-3 py-2 font-mono text-xs text-neutral-800 focus:border-neutral-900 focus:outline-hidden"
            />
          </div>

          <div>
            <label for="prod-category" class="block text-xs font-semibold text-neutral-700 mb-1">
              Category *
            </label>
            <select
              id="prod-category"
              name="categoryId"
              [(ngModel)]="categoryId"
              class="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-hidden cursor-pointer"
            >
              @if (categories().length === 0) {
                <option [value]="1">Apparel Essentials</option>
              }
              @for (cat of categories(); track cat.id) {
                <option [value]="cat.id">
                  {{ cat.name }} ({{ cat.department || 'General' }})
                </option>
              }
            </select>
          </div>

          <div>
            <label for="prod-department" class="block text-xs font-semibold text-neutral-700 mb-1">
              Department *
            </label>
            <select
              id="prod-department"
              name="department"
              [(ngModel)]="department"
              class="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-hidden cursor-pointer"
            >
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="kids">Kids</option>
              <option value="unisex">Unisex</option>
            </select>
          </div>

          <div>
            <label for="prod-audience" class="block text-xs font-semibold text-neutral-700 mb-1">
              Audience
            </label>
            <select
              id="prod-audience"
              name="audience"
              [(ngModel)]="audience"
              class="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-hidden cursor-pointer"
            >
              <option value="adult">Adult</option>
              <option value="youth">Youth</option>
              <option value="toddler">Toddler</option>
              <option value="all">All</option>
            </select>
          </div>

          <div>
            <label for="prod-subcategory" class="block text-xs font-semibold text-neutral-700 mb-1">
              Subcategory
            </label>
            <input
              id="prod-subcategory"
              name="subcategory"
              type="text"
              placeholder="e.g. tops, bottoms, outerwear"
              [(ngModel)]="subcategory"
              class="w-full rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-800 focus:border-neutral-900 focus:outline-hidden"
            />
          </div>

          <div>
            <label for="prod-fabric" class="block text-xs font-semibold text-neutral-700 mb-1">
              Fabric Composition
            </label>
            <input
              id="prod-fabric"
              name="fabric"
              type="text"
              placeholder="e.g. 100% Combed Cotton, French Terry"
              [(ngModel)]="fabric"
              class="w-full rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-800 focus:border-neutral-900 focus:outline-hidden"
            />
          </div>

          <div class="sm:col-span-2">
            <label for="prod-description" class="block text-xs font-semibold text-neutral-700 mb-1">
              Product Description
            </label>
            <textarea
              id="prod-description"
              name="description"
              rows="3"
              placeholder="Detailed marketing description, fit profile, and care instructions..."
              [(ngModel)]="description"
              class="w-full rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-hidden"
            ></textarea>
          </div>
        </div>
      </div>

      <div class="rounded-xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
        <h2 class="text-sm font-bold text-neutral-900 border-b border-neutral-100 pb-2">
          Base Pricing &amp; Storefront Visibility
        </h2>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label for="prod-price" class="block text-xs font-semibold text-neutral-700 mb-1">
              Base Price ($USD) *
            </label>
            <input
              id="prod-price"
              name="basePrice"
              type="number"
              step="0.01"
              min="0"
              required
              [(ngModel)]="basePrice"
              class="w-full rounded-lg border border-neutral-200 px-3 py-2 font-mono text-sm font-semibold text-neutral-900 focus:border-neutral-900 focus:outline-hidden"
            />
          </div>

          <div class="flex items-center gap-3 pt-6">
            <input
              id="prod-isActive"
              name="isActive"
              type="checkbox"
              [(ngModel)]="isActive"
              class="h-4 w-4 cursor-pointer rounded text-neutral-900 accent-[#944434]"
            />
            <label for="prod-isActive" class="cursor-pointer text-xs font-semibold text-neutral-800">
              Active (Visible in Storefront)
            </label>
          </div>

          <div class="flex items-center gap-3 pt-6">
            <input
              id="prod-isFeatured"
              name="isFeatured"
              type="checkbox"
              [(ngModel)]="isFeatured"
              class="h-4 w-4 cursor-pointer rounded text-neutral-900 accent-[#944434]"
            />
            <label for="prod-isFeatured" class="cursor-pointer text-xs font-semibold text-neutral-800">
              Featured on Homepage
            </label>
          </div>
        </div>
      </div>

      <div class="rounded-xl border border-neutral-200 bg-white p-6 shadow-xs space-y-4">
        <div class="border-b border-neutral-100 pb-2">
          <h2 class="text-sm font-bold text-neutral-900">Product Images</h2>
          <p class="text-xs text-neutral-500">
            Supply high-resolution media URLs. Click star to select thumbnail.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <label for="prod-new-img" class="visually-hidden">New image URL</label>
          <input
            id="prod-new-img"
            name="newImageUrl"
            type="url"
            spellcheck="false"
            placeholder="Paste image URL (https://...)"
            [(ngModel)]="newImageUrl"
            class="flex-1 rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-800 focus:border-neutral-900 focus:outline-hidden"
          />
          <button
            type="button"
            (click)="handleAddImage()"
            class="inline-flex items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 transition cursor-pointer"
          >
            <svg lucidePlus class="h-3.5 w-3.5" aria-hidden="true"></svg>
            <span>Add Image</span>
          </button>
        </div>

        <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
          @for (img of images(); track $index; let idx = $index) {
            <div
              [class]="
                'relative group rounded-xl border overflow-hidden ' +
                (img.is_primary
                  ? 'border-[#944434] ring-2 ring-[#944434]/20'
                  : 'border-neutral-200')
              "
            >
              <app-product-thumbnail
                [src]="img.image_url"
                [alt]="img.alt_text || 'Product thumbnail'"
                className="h-36 w-full object-cover bg-neutral-100"
                fallbackClassName="flex h-36 w-full items-center justify-center bg-neutral-100 text-neutral-400"
              />
              <div class="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  type="button"
                  (click)="handleSetPrimaryImage(idx)"
                  [class]="
                    'rounded-lg p-1.5 transition cursor-pointer ' +
                    (img.is_primary
                      ? 'bg-[#944434] text-white'
                      : 'bg-white text-neutral-700 hover:bg-neutral-100')
                  "
                  aria-label="Make primary thumbnail"
                  title="Make Primary Thumbnail"
                >
                  <svg lucideStar class="h-4 w-4 fill-current" aria-hidden="true"></svg>
                </button>
                <button
                  type="button"
                  (click)="handleRemoveImage(idx)"
                  class="rounded-lg bg-white p-1.5 text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  aria-label="Remove image"
                  title="Remove Image"
                >
                  <svg lucideTrash2 class="h-4 w-4" aria-hidden="true"></svg>
                </button>
              </div>
              @if (img.is_primary) {
                <div class="absolute top-2 left-2 rounded bg-[#944434] px-1.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                  Primary
                </div>
              }
            </div>
          }
        </div>
      </div>

      <div class="rounded-xl border border-neutral-200 bg-white p-6 shadow-xs">
        <app-variant-matrix-editor
          [variants]="variants()"
          [basePrice]="basePrice"
          (variantsChange)="variants.set($event)"
        />
      </div>
    </form>
  `,
})
export class ProductFormComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);

  readonly initialData = input<AdminProduct | undefined>(undefined);
  readonly isEdit = input(false);
  readonly submitHandler = input.required<(payload: Record<string, unknown>) => Promise<void>>();

  protected title = '';
  protected slug = '';
  protected description = '';
  protected basePrice: number | string = '25.00';
  protected categoryId: number | string = 1;
  protected department = 'men';
  protected audience = 'adult';
  protected subcategory = 'tops';
  protected fabric = '100% Cotton';
  protected isActive = true;
  protected isFeatured = false;
  protected newImageUrl = '';

  protected readonly images = signal<AdminProductImage[]>([
    {
      image_url:
        'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
      alt_text: 'Product Primary',
      is_primary: true,
      sort_order: 0,
    },
  ]);

  protected readonly variants = signal<AdminProductVariant[]>([
    {
      sku: 'PROD-BLK-S',
      size: 'S',
      color: 'Black',
      color_hex: '#000000',
      stock: 30,
      price_override: null,
      is_default: true,
      is_active: true,
    },
    {
      sku: 'PROD-BLK-M',
      size: 'M',
      color: 'Black',
      color_hex: '#000000',
      stock: 50,
      price_override: null,
      is_default: false,
      is_active: true,
    },
    {
      sku: 'PROD-BLK-L',
      size: 'L',
      color: 'Black',
      color_hex: '#000000',
      stock: 40,
      price_override: null,
      is_default: false,
      is_active: true,
    },
  ]);

  protected readonly categories = signal<AdminCategory[]>([]);
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  constructor() {
    effect(() => {
      const data = this.initialData();
      if (!data) return;
      this.title = data.title || '';
      this.slug = data.slug || '';
      this.description = data.description || '';
      this.basePrice = data.base_price ?? '25.00';
      this.categoryId = data.category_id || data.category?.id || 1;
      this.department = data.department || 'men';
      this.audience = data.audience || 'adult';
      this.subcategory = data.subcategory || 'tops';
      this.fabric = data.fabric || '100% Cotton';
      this.isActive = data.is_active ?? true;
      this.isFeatured = data.is_featured ?? false;
      if (data.images && data.images.length > 0) {
        this.images.set(data.images);
      }
      if (data.variants && data.variants.length > 0) {
        this.variants.set(data.variants);
      }
    });
  }

  async ngOnInit(): Promise<void> {
    const cats = await this.api.fetchCategories();
    this.categories.set(cats);
    if (!this.categoryId && cats.length > 0) {
      this.categoryId = cats[0].id;
    }
  }

  protected handleAddImage(): void {
    const url = this.newImageUrl.trim();
    if (!url) return;
    this.images.update((curr) => [
      ...curr,
      {
        image_url: url,
        alt_text: this.title || 'Product Image',
        is_primary: curr.length === 0,
        sort_order: curr.length,
      },
    ]);
    this.newImageUrl = '';
  }

  protected handleRemoveImage(index: number): void {
    this.images.update((curr) => {
      const updated = curr.filter((_, i) => i !== index).map((img) => ({ ...img }));
      if (updated.length > 0 && !updated.some((i) => i.is_primary)) {
        updated[0].is_primary = true;
      }
      return updated;
    });
  }

  protected handleSetPrimaryImage(index: number): void {
    this.images.update((curr) =>
      curr.map((img, i) => ({ ...img, is_primary: i === index })),
    );
  }

  protected async handleSubmit(): Promise<void> {
    if (!this.title.trim()) {
      this.errorMessage.set('Product title is required.');
      document.getElementById('prod-title')?.focus();
      return;
    }
    if (this.variants().length === 0) {
      this.errorMessage.set('At least one product variant is required.');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);

    const payload: Record<string, unknown> = {
      title: this.title.trim(),
      slug: this.slug.trim() || undefined,
      description: this.description.trim(),
      base_price: parseFloat(String(this.basePrice)),
      category_id: parseInt(String(this.categoryId), 10) || 1,
      department: this.department,
      audience: this.audience,
      subcategory: this.subcategory,
      fabric: this.fabric,
      is_active: this.isActive,
      is_featured: this.isFeatured,
      variants: this.variants(),
      images: this.images(),
    };

    try {
      await this.submitHandler()(payload);
      await this.router.navigate(['/products']);
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
