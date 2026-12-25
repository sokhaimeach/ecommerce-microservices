import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EcButtonComponent } from '@ec/ui';
import { LucidePlus, LucideTrash2, LucideWand2 } from '@lucide/angular';
import { AdminProductVariant } from '../../core/services/admin-api.service';
import { generateSkuMatrixVariants } from './sku-matrix.util';

@Component({
  selector: 'app-variant-matrix-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, EcButtonComponent, LucidePlus, LucideTrash2, LucideWand2],
  template: `
    <div class="space-y-4">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="variant-matrix-heading" class="text-sm font-bold text-[var(--ec-text-primary)]">
            Variant Matrix
          </h2>
          <p class="text-xs text-[var(--ec-text-secondary)]">
            Generate Size x Color SKU combinations or edit individual stock and price overrides.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <ec-button
            type="button"
            variant="outline"
            size="sm"
            (pressed)="showGenerator.set(!showGenerator())"
          >
            <svg lucideWand2 class="size-3.5" aria-hidden="true"></svg>
            <span>Matrix generator</span>
          </ec-button>
          <ec-button type="button" variant="primary" size="sm" (pressed)="addEmptyRow()">
            <svg lucidePlus class="size-3.5" aria-hidden="true"></svg>
            <span>Add row</span>
          </ec-button>
        </div>
      </div>

      @if (showGenerator()) {
        <div
          class="space-y-3 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-subtle)] p-4 text-xs"
        >
          <p class="font-bold text-[var(--ec-text-primary)]">Size x Color SKU Generator</p>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label for="gen-prefix" class="mb-1 block font-semibold text-[var(--ec-text-secondary)]">
                SKU prefix
              </label>
              <input
                id="gen-prefix"
                name="genPrefix"
                type="text"
                [(ngModel)]="genPrefix"
                placeholder="TEE"
                class="ec-tabular-nums h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
              />
            </div>

            <div>
              <label for="gen-color" class="mb-1 block font-semibold text-[var(--ec-text-secondary)]">
                Color name
              </label>
              <input
                id="gen-color"
                name="genColor"
                type="text"
                [(ngModel)]="genColor"
                placeholder="Charcoal"
                class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
              />
            </div>

            <div>
              <label for="gen-hex" class="mb-1 block font-semibold text-[var(--ec-text-secondary)]">
                Color hex
              </label>
              <div class="flex items-center gap-1.5">
                <input
                  type="color"
                  aria-label="Color swatch picker"
                  [(ngModel)]="genColorHex"
                  name="genColorHexPicker"
                  class="h-9 w-9 shrink-0 rounded border border-[var(--ec-border-strong)]"
                />
                <input
                  id="gen-hex"
                  name="genColorHex"
                  type="text"
                  [(ngModel)]="genColorHex"
                  class="ec-tabular-nums h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2 text-xs text-[var(--ec-text-primary)]"
                />
              </div>
            </div>

            <div>
              <label for="gen-stock" class="mb-1 block font-semibold text-[var(--ec-text-secondary)]">
                Initial stock
              </label>
              <input
                id="gen-stock"
                name="genStock"
                type="number"
                min="0"
                [(ngModel)]="genStock"
                class="ec-tabular-nums h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2.5 text-xs text-[var(--ec-text-primary)]"
              />
            </div>
          </div>

          <div>
            <span class="mb-1.5 block font-semibold text-[var(--ec-text-secondary)]">
              Select sizes
            </span>
            <div class="flex flex-wrap gap-1.5">
              @for (sz of availableSizes; track sz) {
                <button
                  type="button"
                  (click)="toggleSize(sz)"
                  [attr.aria-pressed]="selectedSizes().includes(sz)"
                  [class]="
                    'rounded border px-2.5 py-1 font-mono text-xs font-semibold transition ' +
                    (selectedSizes().includes(sz)
                      ? 'border-[var(--ec-accent-primary)] bg-[var(--ec-accent-primary)] text-[var(--ec-accent-ink)]'
                      : 'border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] text-[var(--ec-text-primary)]')
                  "
                >
                  {{ sz }}
                </button>
              }
            </div>
          </div>

          <div class="flex justify-end">
            <ec-button type="button" variant="primary" size="sm" (pressed)="runGenerator()">
              Generate selected SKUs
            </ec-button>
          </div>
        </div>
      }

      @if (variants().length === 0) {
        <p
          class="rounded-[var(--ec-radius-sm)] border border-dashed border-[var(--ec-border-strong)] p-5 text-center text-xs text-[var(--ec-text-secondary)]"
        >
          No variants configured. Use the matrix generator or click "Add row".
        </p>
      } @else {
        <div class="overflow-x-auto rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)]">
          <table class="min-w-[680px] w-full text-left text-xs">
            <caption class="ec-sr-only">Product SKU variants</caption>
            <thead
              class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
            >
              <tr>
                <th scope="col" class="px-3 py-2.5">SKU</th>
                <th scope="col" class="px-3 py-2.5">Size</th>
                <th scope="col" class="px-3 py-2.5">Color</th>
                <th scope="col" class="px-3 py-2.5">Stock</th>
                <th scope="col" class="px-3 py-2.5">Price Override (USD)</th>
                <th scope="col" class="px-3 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)]">
              @for (v of variants(); track $index; let i = $index) {
                <tr>
                  <td class="px-3 py-2">
                    <input
                      [name]="'sku-' + i"
                      type="text"
                      [ngModel]="v.sku"
                      (ngModelChange)="updateRow(i, { sku: $event })"
                      aria-label="Variant SKU"
                      class="ec-tabular-nums h-8 w-full rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] px-2 text-xs text-[var(--ec-text-primary)]"
                    />
                  </td>
                  <td class="px-3 py-2">
                    <input
                      [name]="'size-' + i"
                      type="text"
                      [ngModel]="v.size || ''"
                      (ngModelChange)="updateRow(i, { size: $event })"
                      aria-label="Variant size"
                      class="h-8 w-20 rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] px-2 text-xs text-[var(--ec-text-primary)]"
                    />
                  </td>
                  <td class="px-3 py-2">
                    <input
                      [name]="'color-' + i"
                      type="text"
                      [ngModel]="v.color || ''"
                      (ngModelChange)="updateRow(i, { color: $event })"
                      aria-label="Variant color"
                      class="h-8 w-28 rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] px-2 text-xs text-[var(--ec-text-primary)]"
                    />
                  </td>
                  <td class="px-3 py-2">
                    <input
                      [name]="'stock-' + i"
                      type="number"
                      min="0"
                      [ngModel]="v.stock"
                      (ngModelChange)="updateRow(i, { stock: +$event || 0 })"
                      aria-label="Variant stock"
                      class="ec-tabular-nums h-8 w-20 rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] px-2 text-xs text-[var(--ec-text-primary)]"
                    />
                  </td>
                  <td class="px-3 py-2">
                    <input
                      [name]="'price-' + i"
                      type="number"
                      min="0"
                      step="0.01"
                      [ngModel]="v.price_override ?? ''"
                      (ngModelChange)="
                        updateRow(i, { price_override: $event === '' ? null : +$event })
                      "
                      placeholder="Base"
                      aria-label="Variant price override"
                      class="ec-tabular-nums h-8 w-24 rounded border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] px-2 text-xs text-[var(--ec-text-primary)]"
                    />
                  </td>
                  <td class="px-3 py-2 text-right">
                    <button
                      type="button"
                      (click)="removeRow(i)"
                      aria-label="Remove variant row"
                      class="inline-flex size-8 items-center justify-center rounded border border-[var(--ec-status-danger-border)] text-[var(--ec-status-danger-text)] hover:bg-[var(--ec-status-danger-bg)]"
                    >
                      <svg lucideTrash2 class="size-3.5" aria-hidden="true"></svg>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class VariantMatrixEditorComponent {
  readonly variants = input<AdminProductVariant[]>([]);
  readonly skuPrefix = input<string>('SKU');
  readonly variantsChange = output<AdminProductVariant[]>();

  protected readonly showGenerator = signal(false);
  protected readonly availableSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  protected readonly selectedSizes = signal<string[]>(['S', 'M', 'L']);

  protected genPrefix = 'ATEL';
  protected genColor = 'Sumi Black';
  protected genColorHex = '#161615';
  protected genStock = 15;

  protected toggleSize(size: string): void {
    this.selectedSizes.update((list) =>
      list.includes(size) ? list.filter((s) => s !== size) : [...list, size],
    );
  }

  protected runGenerator(): void {
    const next = generateSkuMatrixVariants({
      skuPrefix: this.genPrefix || this.skuPrefix(),
      sizes: this.selectedSizes(),
      colors: [{ name: this.genColor, hex: this.genColorHex }],
      defaultStock: this.genStock,
      existing: this.variants(),
    });
    this.variantsChange.emit(next);
    this.showGenerator.set(false);
  }

  protected addEmptyRow(): void {
    const idx = this.variants().length + 1;
    const prefix = (this.skuPrefix() || 'SKU').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    this.variantsChange.emit([
      ...this.variants(),
      {
        sku: `${prefix || 'SKU'}-${String(idx).padStart(2, '0')}`,
        size: 'M',
        color: 'Natural',
        color_hex: '#D6D0C4',
        stock: 10,
        price_override: null,
        is_default: this.variants().length === 0,
        is_active: true,
      },
    ]);
  }

  protected updateRow(index: number, patch: Partial<AdminProductVariant>): void {
    this.variantsChange.emit(
      this.variants().map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  protected removeRow(index: number): void {
    this.variantsChange.emit(this.variants().filter((_, i) => i !== index));
  }
}
