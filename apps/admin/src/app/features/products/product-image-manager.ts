import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EcButtonComponent } from '@ec/ui';
import { LucidePlus, LucideStar, LucideTrash2 } from '@lucide/angular';
import { AdminProductImage } from '../../core/services/admin-api.service';
import { ProductThumbnailComponent } from '../../shared/components/product-thumbnail/product-thumbnail';

@Component({
  selector: 'app-product-image-manager',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, EcButtonComponent, ProductThumbnailComponent, LucidePlus, LucideStar, LucideTrash2],
  template: `
    <div class="space-y-4">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-sm font-bold text-[var(--ec-text-primary)]">Image Gallery</h2>
          <p class="text-xs text-[var(--ec-text-secondary)]">
            Manage storefront imagery, primary hero selection, and display sort order.
          </p>
        </div>
        <ec-button type="button" variant="outline" size="sm" (pressed)="addImage()">
          <svg lucidePlus class="size-3.5" aria-hidden="true"></svg>
          <span>Add image</span>
        </ec-button>
      </div>

      @if (images().length === 0) {
        <p
          class="rounded-[var(--ec-radius-sm)] border border-dashed border-[var(--ec-border-strong)] p-4 text-center text-xs text-[var(--ec-text-secondary)]"
        >
          No product images added yet. Click "Add image" to attach storefront URLs.
        </p>
      } @else {
        <div class="space-y-2.5">
          @for (img of images(); track $index; let i = $index) {
            <div
              class="flex flex-col gap-3 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3 sm:flex-row sm:items-center"
            >
              <app-product-thumbnail
                [src]="img.image_url"
                [alt]="img.alt_text || 'Product preview'"
                className="h-14 w-12 shrink-0 rounded object-cover border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)]"
              />

              <div class="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-12">
                <div class="sm:col-span-6">
                  <label [for]="'img-url-' + i" class="ec-sr-only">Image URL</label>
                  <input
                    [id]="'img-url-' + i"
                    [name]="'imgUrl' + i"
                    type="text"
                    [ngModel]="img.image_url"
                    (ngModelChange)="updateImage(i, { image_url: $event })"
                    placeholder="/images/products/..."
                    class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
                  />
                </div>
                <div class="sm:col-span-4">
                  <label [for]="'img-alt-' + i" class="ec-sr-only">Alt text</label>
                  <input
                    [id]="'img-alt-' + i"
                    [name]="'imgAlt' + i"
                    type="text"
                    [ngModel]="img.alt_text || ''"
                    (ngModelChange)="updateImage(i, { alt_text: $event })"
                    placeholder="Alt text description"
                    class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label [for]="'img-sort-' + i" class="ec-sr-only">Sort order</label>
                  <input
                    [id]="'img-sort-' + i"
                    [name]="'imgSort' + i"
                    type="number"
                    min="0"
                    [ngModel]="img.sort_order"
                    (ngModelChange)="updateImage(i, { sort_order: +$event || 0 })"
                    class="ec-tabular-nums h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
                  />
                </div>
              </div>

              <div class="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  (click)="setPrimary(i)"
                  [attr.aria-pressed]="img.is_primary"
                  [class]="
                    'inline-flex h-8 items-center gap-1 rounded px-2.5 text-[11px] font-semibold border transition ' +
                    (img.is_primary
                      ? 'border-[var(--ec-accent-primary)] bg-[var(--ec-accent-soft)] text-[var(--ec-accent-primary)]'
                      : 'border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]')
                  "
                >
                  <svg lucideStar class="size-3" aria-hidden="true"></svg>
                  <span>{{ img.is_primary ? 'Primary' : 'Set primary' }}</span>
                </button>
                <button
                  type="button"
                  (click)="removeImage(i)"
                  aria-label="Remove image"
                  class="inline-flex size-8 items-center justify-center rounded border border-[var(--ec-status-danger-border)] text-[var(--ec-status-danger-text)] hover:bg-[var(--ec-status-danger-bg)]"
                >
                  <svg lucideTrash2 class="size-3.5" aria-hidden="true"></svg>
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class ProductImageManagerComponent {
  readonly images = input<AdminProductImage[]>([]);
  readonly imagesChange = output<AdminProductImage[]>();

  protected addImage(): void {
    const next = [...this.images()];
    next.push({
      image_url: '',
      alt_text: '',
      is_primary: next.length === 0,
      sort_order: next.length,
    });
    this.imagesChange.emit(next);
  }

  protected updateImage(index: number, patch: Partial<AdminProductImage>): void {
    const next = this.images().map((img, i) => (i === index ? { ...img, ...patch } : img));
    this.imagesChange.emit(next);
  }

  protected setPrimary(index: number): void {
    const next = this.images().map((img, i) => ({ ...img, is_primary: i === index }));
    this.imagesChange.emit(next);
  }

  protected removeImage(index: number): void {
    const next = this.images().filter((_, i) => i !== index);
    if (next.length > 0 && !next.some((img) => img.is_primary)) {
      next[0] = { ...next[0], is_primary: true };
    }
    this.imagesChange.emit(next);
  }
}
