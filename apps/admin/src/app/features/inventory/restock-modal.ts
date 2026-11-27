import { Component, ElementRef, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminInventoryItem } from '@ec/types';
import { LucideAlertCircle, LucideArrowRight, LucideBoxes, LucideX } from '@lucide/angular';
import { AdminApiService, StockAdjustmentPayload } from '../../core/services/admin-api.service';

@Component({
  selector: 'app-restock-modal',
  standalone: true,
  imports: [FormsModule, LucideX, LucideBoxes, LucideAlertCircle, LucideArrowRight],
  template: `
    <dialog
      #dialogEl
      aria-labelledby="restock-modal-title"
      closedby="any"
      (close)="onNativeClose()"
      (pointerdown)="onPointerDown($event)"
      (pointerup)="onPointerUp($event)"
      class="m-auto w-full max-w-[calc(100vw-2rem)] sm:max-w-lg rounded-2xl bg-white p-5 sm:p-6 shadow-xl ring-1 ring-neutral-900/10"
    >
      @if (item(); as currentItem) {
        <div class="flex items-start justify-between border-b border-slate-100 pb-4">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
              <svg lucideBoxes class="h-5 w-5" aria-hidden="true"></svg>
            </div>
            <div>
              <h2 id="restock-modal-title" class="text-base font-bold text-slate-900">
                Adjust Inventory Stock
              </h2>
              <p class="text-xs text-slate-500">
                SKU: <span class="font-mono font-semibold text-slate-700">{{ currentItem.sku }}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            autofocus
            (click)="close()"
            aria-label="Close modal"
            class="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <svg lucideX class="h-5 w-5" aria-hidden="true"></svg>
          </button>
        </div>

        <form (ngSubmit)="handleSubmit(currentItem)" novalidate class="mt-5 space-y-4 text-xs">
          <div class="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div class="font-bold text-slate-800 text-sm">
              {{ currentItem.product_title || currentItem.productTitle }}
            </div>
            <div class="mt-1 flex flex-wrap items-center gap-2 text-slate-500">
              @if (currentItem.size) {
                <span>Size: <strong>{{ currentItem.size }}</strong></span>
              }
              @if (currentItem.color) {
                <span class="flex items-center gap-1">
                  Color: <strong>{{ currentItem.color }}</strong>
                  @if (currentItem.color_hex || currentItem.colorHex) {
                    <span
                      class="inline-block h-2.5 w-2.5 rounded-full border border-slate-300"
                      [style.backgroundColor]="currentItem.color_hex || currentItem.colorHex"
                    ></span>
                  }
                </span>
              }
              <span>• Current Units: <strong class="text-slate-900">{{ currentItem.stock }}</strong></span>
            </div>
          </div>

          @if (errorMessage(); as err) {
            <div
              role="alert"
              class="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-rose-700 border border-rose-200"
            >
              <svg lucideAlertCircle class="h-4 w-4 shrink-0" aria-hidden="true"></svg>
              <span>{{ err }}</span>
            </div>
          }

          <div>
            <span class="block font-semibold text-slate-700 mb-1.5">Movement Type</span>
            <div class="grid grid-cols-3 gap-2">
              @for (opt of movementOptions; track opt.type) {
                <button
                  type="button"
                  (click)="movementType.set(opt.type)"
                  [attr.aria-pressed]="movementType() === opt.type"
                  [class]="
                    'rounded-lg border p-2 text-left transition cursor-pointer ' +
                    (movementType() === opt.type
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')
                  "
                >
                  <div class="font-bold text-xs">{{ opt.label }}</div>
                  <div
                    [class]="
                      'text-[10px] ' +
                      (movementType() === opt.type ? 'text-slate-300' : 'text-slate-400')
                    "
                  >
                    {{ opt.desc }}
                  </div>
                </button>
              }
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1.5">
              <label for="restock-qty-input" class="font-semibold text-slate-700">
                Quantity Delta
              </label>
              <div class="flex items-center gap-1 text-[11px]">
                <span class="text-slate-400">Quick:</span>
                @for (amt of quickAmounts; track amt) {
                  <button
                    type="button"
                    (click)="quantity.set(amt)"
                    class="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600 hover:bg-slate-200 cursor-pointer"
                  >
                    +{{ amt }}
                  </button>
                }
              </div>
            </div>

            <input
              id="restock-qty-input"
              name="quantity"
              type="number"
              step="1"
              [ngModel]="quantity()"
              (ngModelChange)="quantity.set(Number($event) || 0)"
              class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-slate-800 focus:outline-hidden"
              required
            />
          </div>

          <div>
            <label for="restock-notes-input" class="block font-semibold text-slate-700 mb-1.5">
              Audit Note / Reference (Optional)
            </label>
            <input
              id="restock-notes-input"
              name="notes"
              type="text"
              placeholder="e.g. Supplier invoice PO-9284 / physical recount"
              [ngModel]="notes()"
              (ngModelChange)="notes.set($event)"
              class="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-slate-800 focus:outline-hidden"
            />
          </div>

          @let delta = deltaAmount();
          @let projected = currentItem.stock + delta;
          <div class="flex items-center justify-between rounded-xl bg-slate-100/80 px-4 py-3">
            <div class="flex items-center gap-2">
              <span class="text-slate-500 font-medium">Current: {{ currentItem.stock }}</span>
              <svg lucideArrowRight class="h-3.5 w-3.5 text-slate-400" aria-hidden="true"></svg>
              <span class="font-bold text-slate-900">
                Projected Balance: {{ projected }} units
              </span>
            </div>
            <span
              [class]="
                'rounded px-2 py-0.5 font-bold text-[11px] ' +
                (delta >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')
              "
            >
              {{ delta >= 0 ? '+' + delta : delta }}
            </span>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              (click)="close()"
              [disabled]="isSubmitting()"
              class="rounded-lg border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              [disabled]="isSubmitting()"
              class="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2 font-semibold text-white hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
            >
              @if (isSubmitting()) {
                <div class="h-3 w-3 animate-spin rounded-full border border-white border-t-transparent"></div>
                <span>Committing...</span>
              } @else {
                <span>Save Stock Movement</span>
              }
            </button>
          </div>
        </form>
      }
    </dialog>
  `,
})
export class RestockModalComponent {
  private readonly api = inject(AdminApiService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');

  readonly item = input<AdminInventoryItem | null>(null);
  readonly isOpen = input.required<boolean>();
  readonly closed = output<void>();
  readonly succeeded = output<void>();

  protected readonly Number = Number;
  protected readonly movementOptions: ReadonlyArray<{
    type: StockAdjustmentPayload['movement_type'];
    label: string;
    desc: string;
  }> = [
    { type: 'RESTOCK', label: 'Restock (+)', desc: 'Warehouse Delivery' },
    { type: 'ADJUSTMENT', label: 'Adjustment (±)', desc: 'Audit Recount' },
    { type: 'RETURN', label: 'Return (+)', desc: 'Customer Return' },
  ];
  protected readonly quickAmounts = [10, 25, 50, 100];

  protected readonly movementType = signal<StockAdjustmentPayload['movement_type']>('RESTOCK');
  protected readonly quantity = signal(10);
  protected readonly notes = signal('');
  protected readonly isSubmitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  private pressedOutside = false;

  constructor() {
    effect(() => {
      if (this.item()) {
        this.movementType.set('RESTOCK');
        this.quantity.set(10);
        this.notes.set('');
        this.errorMessage.set(null);
      }
    });

    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const shouldOpen = this.isOpen() && Boolean(this.item());
      if (!dialog) return;

      if (shouldOpen && !dialog.open) {
        dialog.showModal();
      } else if (!shouldOpen && dialog.open) {
        dialog.close();
      }
    });
  }

  protected deltaAmount(): number {
    const q = this.quantity();
    return this.movementType() === 'RESERVATION' ? -Math.abs(q) : q;
  }

  protected async handleSubmit(currentItem: AdminInventoryItem): Promise<void> {
    const qty = this.quantity();
    const delta = this.deltaAmount();
    const projected = currentItem.stock + delta;

    if (qty === 0) {
      this.errorMessage.set('Quantity change cannot be zero.');
      document.getElementById('restock-qty-input')?.focus();
      return;
    }
    if (projected < 0) {
      this.errorMessage.set('Adjusted balance cannot be negative.');
      document.getElementById('restock-qty-input')?.focus();
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.api.adjustStock({
        variant_id: currentItem.id,
        quantity_change: delta,
        movement_type: this.movementType(),
        notes: this.notes().trim() || undefined,
      });
      this.succeeded.emit();
      this.close();
    } catch (err) {
      this.errorMessage.set(
        err instanceof Error ? err.message : 'Failed to record stock movement.',
      );
    } finally {
      this.isSubmitting.set(false);
    }
  }

  protected close(): void {
    this.dialogRef()?.nativeElement.close();
  }

  protected onNativeClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    this.closed.emit();
  }

  protected onPointerDown(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    this.pressedOutside = Boolean(dialog && event.target === dialog);
  }

  protected onPointerUp(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (this.pressedOutside && dialog && event.target === dialog) {
      this.pressedOutside = false;
      this.close();
      return;
    }
    this.pressedOutside = false;
  }
}
