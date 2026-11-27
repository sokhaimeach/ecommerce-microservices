import { CurrencyPipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminInventoryItem } from '@ec/types';
import {
  LucideAlertCircle,
  LucideCircleCheck,
  LucideLoader2,
  LucideSlidersHorizontal,
} from '@lucide/angular';
import { AdminApiService } from '../../core/services/admin-api.service';

@Component({
  selector: 'app-variant-stock-matrix',
  standalone: true,
  imports: [
    FormsModule,
    CurrencyPipe,
    LucideAlertCircle,
    LucideCircleCheck,
    LucideLoader2,
    LucideSlidersHorizontal,
  ],
  template: `
    <div class="border border-neutral-200 rounded-xl overflow-hidden bg-white shadow-xs">
      <div class="px-5 py-3.5 bg-neutral-50/80 border-b border-neutral-200 flex items-center justify-between">
        <div>
          <h2 id="variant-stock-matrix-heading" class="text-xs font-bold text-neutral-800 uppercase tracking-wider">
            Variant Inventory Matrix
          </h2>
          <p class="text-xs text-neutral-500 mt-0.5">
            Edit stock levels inline. Changes commit automatically on Enter or blur.
          </p>
        </div>
        <div class="text-xs text-neutral-600 font-mono font-medium bg-neutral-100 px-2.5 py-1 rounded-md border border-neutral-200">
          {{ items().length }} Variant{{ items().length === 1 ? '' : 's' }}
        </div>
      </div>

      @if (successNote(); as msg) {
        <div class="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <svg lucideCircleCheck class="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true"></svg>
            <span>{{ msg }}</span>
          </div>
          <button
            type="button"
            (click)="successNote.set(null)"
            class="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
          >
            ✕
          </button>
        </div>
      }

      @if (errorMessage(); as err) {
        <div
          role="alert"
          class="px-5 py-2.5 bg-rose-50 border-b border-rose-200 text-xs text-rose-700 flex items-center justify-between"
        >
          <div class="flex items-center gap-2">
            <svg lucideAlertCircle class="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true"></svg>
            <span>{{ err }}</span>
          </div>
          <button
            type="button"
            (click)="errorMessage.set(null)"
            class="text-rose-500 hover:text-rose-800 font-semibold cursor-pointer"
          >
            ✕
          </button>
        </div>
      }

      <div
        tabindex="0"
        role="region"
        aria-labelledby="variant-stock-matrix-heading"
        class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
      >
        <table class="w-full text-left text-xs min-w-[820px]">
          <caption class="visually-hidden">Warehouse stock per SKU variant</caption>
          <thead class="bg-neutral-50 border-b border-neutral-200 text-neutral-600 font-semibold uppercase tracking-wider text-[11px]">
            <tr>
              <th scope="col" class="py-3 px-5">Color &amp; Spec</th>
              <th scope="col" class="py-3 px-4">Size</th>
              <th scope="col" class="py-3 px-4">SKU</th>
              <th scope="col" class="py-3 px-4">Product Title</th>
              <th scope="col" class="py-3 px-4">Price</th>
              <th scope="col" class="py-3 px-4 w-40">Stock Available</th>
              <th scope="col" class="py-3 px-4">Inventory Status</th>
              <th scope="col" class="py-3 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-neutral-100">
            @if (isLoading()) {
              <tr>
                <td colspan="8" class="py-12 text-center text-neutral-400">
                  <div class="flex items-center justify-center gap-2">
                    <svg lucideLoader2 class="w-4 h-4 animate-spin text-neutral-800" aria-hidden="true"></svg>
                    <span>Loading variant stock matrix...</span>
                  </div>
                </td>
              </tr>
            } @else if (items().length === 0) {
              <tr>
                <td colspan="8" class="py-12 text-center text-neutral-400">
                  <p class="font-semibold text-neutral-700">No variants match criteria</p>
                  <p class="text-[11px] mt-0.5">Try adjusting filters or search query.</p>
                </td>
              </tr>
            } @else {
              @for (item of items(); track item.id) {
                @let currentVal = getVariantStockValue(item);
                @let colorHex = item.color_hex || item.colorHex;
                <tr class="hover:bg-neutral-50/70 transition-colors">
                  <td class="py-3.5 px-5">
                    <div class="flex items-center gap-2.5">
                      @if (colorHex) {
                        <span
                          class="w-4 h-4 rounded-full border border-neutral-300 shadow-2xs shrink-0"
                          [style.backgroundColor]="colorHex"
                          [title]="(item.color || 'Color') + ' (' + colorHex + ')'"
                        ></span>
                      } @else {
                        <span class="w-4 h-4 rounded-full border border-neutral-300 bg-neutral-200 shrink-0"></span>
                      }
                      <span class="font-semibold text-neutral-900 text-xs">
                        {{ item.color || 'Standard' }}
                      </span>
                    </div>
                  </td>

                  <td class="py-3.5 px-4 font-mono font-bold text-xs text-neutral-800">
                    <span class="bg-neutral-100 px-2 py-0.5 rounded-md border border-neutral-200">
                      {{ item.size || 'Free' }}
                    </span>
                  </td>

                  <td class="py-3.5 px-4 text-neutral-600 font-mono text-xs">{{ item.sku }}</td>

                  <td class="py-3.5 px-4 max-w-xs truncate">
                    <div class="font-semibold text-neutral-900 truncate">
                      {{ item.product_title || item.productTitle || 'Product' }}
                    </div>
                    <div class="text-[11px] text-neutral-400 capitalize">
                      {{ item.department || 'General' }} •
                      {{ item.category_name || item.categoryName || 'Apparel' }}
                    </div>
                  </td>

                  <td class="py-3.5 px-4 font-mono font-semibold text-neutral-900 tabular-nums">
                    {{ (item.effective_price ?? item.effectivePrice ?? 0) | currency: 'USD' : 'symbol' : '1.2-2' }}
                  </td>

                  <td class="py-3.5 px-4">
                    <div class="relative flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        [value]="currentVal"
                        [disabled]="savingVariantId() === item.id"
                        (input)="handleStockInputChange(item.id, $any($event.target).value)"
                        (blur)="commitStockChange(item)"
                        (keydown.enter)="$any($event.target).blur()"
                        [attr.aria-label]="'Stock for ' + item.sku"
                        [class]="
                          'h-8 w-24 rounded-lg border px-2.5 font-mono text-xs text-neutral-900 bg-white focus:outline-hidden focus:ring-2 focus:ring-neutral-900 focus:border-neutral-900 transition-colors disabled:opacity-50 ' +
                          (currentVal <= 0
                            ? 'border-rose-300 bg-rose-50/30'
                            : currentVal <= 10
                              ? 'border-amber-300 bg-amber-50/30'
                              : 'border-neutral-300')
                        "
                      />
                      @if (savingVariantId() === item.id) {
                        <svg lucideLoader2 class="w-3.5 h-3.5 animate-spin text-neutral-600 shrink-0" aria-hidden="true"></svg>
                      }
                    </div>
                  </td>

                  <td class="py-3.5 px-4">
                    @if (item.stock <= 0) {
                      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        <span class="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"></span>
                        Out of Stock
                      </span>
                    } @else if (item.stock <= 10) {
                      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        <span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
                        Low Stock ({{ item.stock }})
                      </span>
                    } @else {
                      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                        Healthy ({{ item.stock }})
                      </span>
                    }
                  </td>

                  <td class="py-3.5 px-5 text-right">
                    <button
                      type="button"
                      (click)="openAdvancedAdjust.emit(item)"
                      class="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 hover:border-neutral-300 shadow-2xs transition cursor-pointer"
                      title="Advanced adjustment with movement log"
                    >
                      <svg lucideSlidersHorizontal class="h-3 w-3 text-neutral-500" aria-hidden="true"></svg>
                      <span>Adjust</span>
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
export class VariantStockMatrixComponent {
  private readonly api = inject(AdminApiService);

  readonly items = input.required<AdminInventoryItem[]>();
  readonly isLoading = input.required<boolean>();
  readonly stockSaved = output<void>();
  readonly openAdvancedAdjust = output<AdminInventoryItem>();

  protected readonly savingVariantId = signal<number | null>(null);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly successNote = signal<string | null>(null);
  private readonly localStock = signal<Record<number, number>>({});

  protected getVariantStockValue(item: AdminInventoryItem): number {
    const edited = this.localStock()[item.id];
    return edited !== undefined ? edited : item.stock;
  }

  protected handleStockInputChange(variantId: number, valStr: string): void {
    const val = parseInt(valStr, 10);
    this.localStock.update((prev) => ({
      ...prev,
      [variantId]: Number.isNaN(val) ? 0 : Math.max(0, val),
    }));
  }

  protected async commitStockChange(item: AdminInventoryItem): Promise<void> {
    const desired = this.getVariantStockValue(item);
    const current = item.stock;
    const diff = desired - current;
    if (diff === 0) return;

    this.savingVariantId.set(item.id);
    this.errorMessage.set(null);
    this.successNote.set(null);

    try {
      await this.api.adjustStock({
        variant_id: item.id,
        quantity_change: diff,
        movement_type: diff > 0 ? 'RESTOCK' : 'ADJUSTMENT',
        notes: `Inline matrix stock update (${current} -> ${desired})`,
      });
      this.successNote.set(`Updated stock for ${item.sku} to ${desired}`);
      this.stockSaved.emit();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update stock.';
      this.errorMessage.set(`${item.sku}: ${msg}`);
      this.localStock.update((prev) => ({ ...prev, [item.id]: current }));
    } finally {
      this.savingVariantId.set(null);
    }
  }
}
