import { Component, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LucideLayers, LucidePlus, LucideTrash2, LucideWand2 } from '@lucide/angular';
import { AdminProductVariant } from '../../core/services/admin-api.service';

@Component({
  selector: 'app-variant-matrix-editor',
  standalone: true,
  imports: [FormsModule, LucidePlus, LucideTrash2, LucideWand2, LucideLayers],
  template: `
    <div class="space-y-4">
      <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 id="variant-matrix-heading" class="text-sm font-bold text-neutral-900">
            Variant Matrix
          </h3>
          <p class="text-xs text-neutral-500">
            Define SKU, sizing, color variants, stock allocations, and price overrides.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="showGenerator.set(!showGenerator())"
            class="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-2xs hover:bg-neutral-50 transition cursor-pointer"
          >
            <svg lucideWand2 class="h-3.5 w-3.5 text-indigo-500" aria-hidden="true"></svg>
            <span>Generate Sizes</span>
          </button>
          <button
            type="button"
            (click)="handleAddRow()"
            class="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 hover:bg-[#944434] px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer"
          >
            <svg lucidePlus class="h-3.5 w-3.5" aria-hidden="true"></svg>
            <span>Add Variant</span>
          </button>
        </div>
      </div>

      @if (showGenerator()) {
        <div class="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 text-xs space-y-3">
          <div class="font-bold text-indigo-950 flex items-center gap-1.5">
            <svg lucideWand2 class="h-4 w-4 text-indigo-600" aria-hidden="true"></svg>
            <span>Batch Variant Generator</span>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label for="gen-color" class="block font-semibold text-slate-700 mb-1">
                Color Name
              </label>
              <input
                id="gen-color"
                name="genColor"
                type="text"
                [(ngModel)]="genColor"
                class="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              />
            </div>

            <div>
              <label for="gen-color-hex" class="block font-semibold text-slate-700 mb-1">
                Color Hex
              </label>
              <div class="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Pick batch color"
                  [(ngModel)]="genColorHex"
                  name="genColorHexPicker"
                  class="h-8 w-10 cursor-pointer rounded border border-slate-300"
                />
                <input
                  id="gen-color-hex"
                  name="genColorHex"
                  type="text"
                  spellcheck="false"
                  [(ngModel)]="genColorHex"
                  class="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs uppercase text-slate-800"
                />
              </div>
            </div>

            <div>
              <label for="gen-prefix" class="block font-semibold text-slate-700 mb-1">
                SKU Prefix
              </label>
              <input
                id="gen-prefix"
                name="genPrefix"
                type="text"
                spellcheck="false"
                [(ngModel)]="genPrefix"
                class="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800"
              />
            </div>

            <div>
              <label for="gen-stock" class="block font-semibold text-slate-700 mb-1">
                Units per Size
              </label>
              <input
                id="gen-stock"
                name="genStock"
                type="number"
                min="0"
                [(ngModel)]="genStock"
                class="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
              />
            </div>
          </div>

          <div>
            <span class="block font-semibold text-slate-700 mb-1">Included Sizes</span>
            <div class="flex flex-wrap gap-2">
              @for (sz of commonSizes; track sz) {
                @let checked = genSizes().includes(sz);
                <button
                  type="button"
                  (click)="toggleGenSize(sz)"
                  [attr.aria-pressed]="checked"
                  [class]="
                    'rounded-md px-2.5 py-1 text-xs font-bold transition cursor-pointer ' +
                    (checked
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-slate-700 border border-slate-200')
                  "
                >
                  {{ sz }}
                </button>
              }
            </div>
          </div>

          <div class="flex justify-end gap-2 pt-2 border-t border-indigo-100">
            <button
              type="button"
              (click)="showGenerator.set(false)"
              class="rounded-md border border-slate-200 bg-white px-3 py-1 font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Dismiss
            </button>
            <button
              type="button"
              (click)="handleRunGenerator()"
              [disabled]="genSizes().length === 0"
              class="rounded-md bg-indigo-600 px-4 py-1 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              Generate {{ genSizes().length }} Rows
            </button>
          </div>
        </div>
      }

      <div
        tabindex="0"
        role="region"
        aria-labelledby="variant-matrix-heading"
        class="overflow-x-auto rounded-xl border border-neutral-200 bg-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
      >
        <table class="w-full text-left text-xs min-w-[700px]">
          <caption class="visually-hidden">Product SKU and variant allocations</caption>
          <thead class="border-b border-neutral-200 bg-neutral-50/80 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            <tr>
              <th scope="col" class="px-4 py-3">SKU</th>
              <th scope="col" class="px-3 py-3">Size</th>
              <th scope="col" class="px-3 py-3">Color</th>
              <th scope="col" class="px-3 py-3">Hex</th>
              <th scope="col" class="px-3 py-3">Stock Units</th>
              <th scope="col" class="px-3 py-3">Price Override</th>
              <th scope="col" class="px-3 py-3 text-center">Default</th>
              <th scope="col" class="px-3 py-3 text-center">Active</th>
              <th scope="col" class="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-100">
            @if (variants().length === 0) {
              <tr>
                <td colspan="9" class="px-4 py-8 text-center text-neutral-400">
                  <svg lucideLayers class="mx-auto h-6 w-6 text-neutral-300 mb-1" aria-hidden="true"></svg>
                  <span>No variants defined. Click "Add Variant" or "Generate Sizes".</span>
                </td>
              </tr>
            } @else {
              @for (v of variants(); track $index; let idx = $index) {
                <tr class="hover:bg-neutral-50/50">
                  <td class="px-4 py-2">
                    <input
                      type="text"
                      spellcheck="false"
                      aria-label="Variant SKU"
                      [ngModel]="v.sku"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="handleUpdateRow(idx, 'sku', $event)"
                      class="w-32 rounded border border-slate-200 px-2 py-1 font-mono text-xs font-semibold text-slate-900 focus:border-slate-800 focus:outline-hidden"
                      required
                    />
                  </td>
                  <td class="px-3 py-2">
                    <select
                      aria-label="Variant Size"
                      [ngModel]="v.size || ''"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="handleUpdateRow(idx, 'size', $event)"
                      class="rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
                    >
                      <option value="">-</option>
                      @for (s of commonSizes; track s) {
                        <option [value]="s">{{ s }}</option>
                      }
                    </select>
                  </td>
                  <td class="px-3 py-2">
                    <input
                      type="text"
                      aria-label="Variant Color"
                      [ngModel]="v.color || ''"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="handleUpdateRow(idx, 'color', $event)"
                      placeholder="e.g. Black"
                      class="w-24 rounded border border-slate-200 px-2 py-1 text-xs text-slate-800"
                    />
                  </td>
                  <td class="px-3 py-2">
                    <input
                      type="color"
                      aria-label="Variant Color Hex"
                      [ngModel]="v.color_hex || '#000000'"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="handleUpdateRow(idx, 'color_hex', $event)"
                      class="h-6 w-7 cursor-pointer rounded border border-slate-200"
                    />
                  </td>
                  <td class="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      aria-label="Variant Stock"
                      [ngModel]="v.stock"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="handleUpdateRow(idx, 'stock', Number($event) || 0)"
                      class="w-20 rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-900"
                      required
                    />
                  </td>
                  <td class="px-3 py-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      aria-label="Variant Price Override"
                      [placeholder]="basePrice() ? String(basePrice()) : 'Base'"
                      [ngModel]="v.price_override ?? ''"
                      [ngModelOptions]="{ standalone: true }"
                      (ngModelChange)="
                        handleUpdateRow(idx, 'price_override', $event !== '' && $event !== null ? Number($event) : null)
                      "
                      class="w-24 rounded border border-slate-200 px-2 py-1 text-xs text-slate-800 placeholder-slate-400"
                    />
                  </td>
                  <td class="px-3 py-2 text-center">
                    <input
                      type="radio"
                      name="default_variant"
                      aria-label="Default variant"
                      [checked]="!!v.is_default"
                      (change)="handleUpdateRow(idx, 'is_default', true)"
                      class="h-4 w-4 cursor-pointer text-slate-900"
                    />
                  </td>
                  <td class="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      aria-label="Active variant"
                      [checked]="v.is_active !== false"
                      (change)="handleUpdateRow(idx, 'is_active', $any($event.target).checked)"
                      class="h-4 w-4 cursor-pointer rounded text-slate-900"
                    />
                  </td>
                  <td class="px-4 py-2 text-right">
                    <button
                      type="button"
                      (click)="handleRemoveRow(idx)"
                      class="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                      aria-label="Remove variant row"
                      title="Remove row"
                    >
                      <svg lucideTrash2 class="h-4 w-4" aria-hidden="true"></svg>
                    </button>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class VariantMatrixEditorComponent {
  readonly variants = input.required<AdminProductVariant[]>();
  readonly basePrice = input<number | string | undefined>(undefined);
  readonly variantsChange = output<AdminProductVariant[]>();

  protected readonly Number = Number;
  protected readonly String = String;
  protected readonly commonSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];

  protected readonly showGenerator = signal(false);
  protected genColor = 'Black';
  protected genColorHex = '#000000';
  protected readonly genSizes = signal<string[]>(['S', 'M', 'L', 'XL']);
  protected genStock = 25;
  protected genPrefix = 'SKU';

  protected toggleGenSize(sz: string): void {
    this.genSizes.update((list) =>
      list.includes(sz) ? list.filter((s) => s !== sz) : [...list, sz],
    );
  }

  protected handleAddRow(): void {
    const curr = this.variants();
    const nextIdx = curr.length + 1;
    const added: AdminProductVariant = {
      sku: `PROD-VAR-${nextIdx}`,
      size: 'M',
      color: 'Black',
      color_hex: '#000000',
      stock: 20,
      price_override: null,
      is_default: curr.length === 0,
      is_active: true,
    };
    this.variantsChange.emit([...curr, added]);
  }

  protected handleRemoveRow(index: number): void {
    const updated = this.variants()
      .filter((_, i) => i !== index)
      .map((v) => ({ ...v }));
    if (updated.length > 0 && !updated.some((v) => v.is_default)) {
      updated[0].is_default = true;
    }
    this.variantsChange.emit(updated);
  }

  protected handleUpdateRow<K extends keyof AdminProductVariant>(
    index: number,
    field: K,
    value: AdminProductVariant[K],
  ): void {
    const updated = this.variants().map((v, i) => {
      if (i === index) {
        return { ...v, [field]: value };
      }
      if (field === 'is_default' && value === true) {
        return { ...v, is_default: false };
      }
      return v;
    });
    this.variantsChange.emit(updated);
  }

  protected handleRunGenerator(): void {
    const generated: AdminProductVariant[] = this.genSizes().map((size) => ({
      sku: `${this.genPrefix.toUpperCase()}-${this.genColor.toUpperCase().slice(0, 3)}-${size}`,
      size,
      color: this.genColor,
      color_hex: this.genColorHex,
      stock: this.genStock,
      price_override: null,
      is_default: false,
      is_active: true,
    }));

    const combined = [...this.variants(), ...generated].map((v) => ({ ...v }));
    if (combined.length > 0 && !combined.some((v) => v.is_default)) {
      combined[0].is_default = true;
    }
    this.variantsChange.emit(combined);
    this.showGenerator.set(false);
  }
}
