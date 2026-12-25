import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminInventoryItem } from '@ec/types';
import { EcAlertComponent, EcButtonComponent, EcDialogComponent } from '@ec/ui';
import { AdminApiService, StockAdjustmentPayload } from '../../core/services/admin-api.service';

@Component({
  selector: 'app-restock-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, EcAlertComponent, EcButtonComponent, EcDialogComponent],
  template: `
    <ec-dialog
      [open]="isOpen()"
      title="Adjust inventory stock"
      size="md"
      (closed)="closed.emit()"
    >
      @if (item(); as currentItem) {
        <form (ngSubmit)="handleSubmit(currentItem)" novalidate class="space-y-4 text-xs">
          <div
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3.5"
          >
            <p class="text-sm font-bold text-[var(--ec-text-primary)]">
              {{ currentItem.productTitle }}
            </p>
            <div class="mt-1 flex flex-wrap items-center gap-2 text-[var(--ec-text-secondary)]">
              <span class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]">
                {{ currentItem.sku }}
              </span>
              @if (currentItem.size) {
                <span>Size: {{ currentItem.size }}</span>
              }
              @if (currentItem.color) {
                <span>Color: {{ currentItem.color }}</span>
              }
              <span>
                Current stock:
                <strong class="ec-tabular-nums text-[var(--ec-text-primary)]">
                  {{ currentItem.stock }}
                </strong>
              </span>
            </div>
          </div>

          @if (errorMessage(); as err) {
            <ec-alert tone="danger">{{ err }}</ec-alert>
          }

          <div>
            <span class="mb-1.5 block font-semibold text-[var(--ec-text-primary)]">
              Movement type
            </span>
            <div class="grid grid-cols-3 gap-2">
              @for (opt of movementOptions; track opt.type) {
                <button
                  type="button"
                  (click)="movementType.set(opt.type)"
                  [attr.aria-pressed]="movementType() === opt.type"
                  [class]="
                    'rounded-[var(--ec-radius-sm)] border p-2.5 text-left transition ' +
                    (movementType() === opt.type
                      ? 'border-[var(--ec-accent-primary)] bg-[var(--ec-accent-soft)] text-[var(--ec-text-primary)]'
                      : 'border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] text-[var(--ec-text-secondary)] hover:bg-[var(--ec-bg-subtle)]')
                  "
                >
                  <div class="text-xs font-bold">{{ opt.label }}</div>
                  <div class="text-[10px] text-[var(--ec-text-muted)]">{{ opt.desc }}</div>
                </button>
              }
            </div>
          </div>

          <div>
            <div class="mb-1.5 flex items-center justify-between">
              <label for="restock-qty-input" class="font-semibold text-[var(--ec-text-primary)]">
                Quantity delta
              </label>
              <div class="flex items-center gap-1">
                @for (amt of quickAmounts; track amt) {
                  <button
                    type="button"
                    (click)="quantityChange.set(amt)"
                    class="ec-tabular-nums rounded border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ec-text-primary)] hover:border-[var(--ec-accent-primary)]"
                  >
                    +{{ amt }}
                  </button>
                }
              </div>
            </div>
            <input
              id="restock-qty-input"
              name="quantityChange"
              type="number"
              [value]="quantityChange()"
              (input)="quantityChange.set(toNumber($any($event.target).value))"
              class="ec-tabular-nums h-10 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-sm text-[var(--ec-text-primary)]"
            />
          </div>

          <div
            class="flex items-center justify-between rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-canvas)] px-3.5 py-2.5"
          >
            <span class="font-semibold text-[var(--ec-text-secondary)]">Resulting balance</span>
            <span
              class="ec-tabular-nums text-sm font-bold"
              [class.text-[var(--ec-status-danger-text)]]="resultingBalance() < 0"
              [class.text-[var(--ec-text-primary)]]="resultingBalance() >= 0"
            >
              {{ currentItem.stock }} {{ quantityChange() >= 0 ? '+' : '' }}{{ quantityChange() }} =
              {{ resultingBalance() }} units
            </span>
          </div>

          <div>
            <label for="restock-notes-input" class="mb-1.5 block font-semibold text-[var(--ec-text-primary)]">
              Audit note <span class="text-[var(--ec-status-danger-text)]">*</span>
            </label>
            <textarea
              id="restock-notes-input"
              name="notes"
              rows="2"
              required
              [value]="notes()"
              (input)="notes.set($any($event.target).value)"
              placeholder="e.g. Phnom Penh warehouse replenishment batch #14"
              class="w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] p-2.5 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)]"
            ></textarea>
          </div>

          <div class="flex items-center justify-end gap-2 pt-2">
            <ec-button type="button" variant="outline" size="sm" (pressed)="closed.emit()">
              Cancel
            </ec-button>
            <ec-button type="submit" variant="primary" size="sm" [loading]="submitting()">
              Confirm stock adjustment
            </ec-button>
          </div>
        </form>
      }
    </ec-dialog>
  `,
})
export class RestockModalComponent {
  private readonly api = inject(AdminApiService);

  readonly isOpen = input.required<boolean>();
  readonly item = input<AdminInventoryItem | null>(null);

  readonly closed = output<void>();
  readonly succeeded = output<void>();
  readonly adjusted = output<void>();

  protected readonly movementType = signal<'RESTOCK' | 'ADJUSTMENT' | 'RETURN'>('RESTOCK');
  protected readonly quantityChange = signal<number>(10);
  protected readonly notes = signal<string>('');
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly quickAmounts = [5, 10, 25, 50];
  protected readonly movementOptions: ReadonlyArray<{
    type: 'RESTOCK' | 'ADJUSTMENT' | 'RETURN';
    label: string;
    desc: string;
  }> = [
    { type: 'RESTOCK', label: 'Restock', desc: 'Inbound units' },
    { type: 'ADJUSTMENT', label: 'Adjustment', desc: 'Audit correction' },
    { type: 'RETURN', label: 'Return', desc: 'Customer return' },
  ];

  protected readonly resultingBalance = computed(() => {
    const current = this.item()?.stock ?? 0;
    return current + (Number(this.quantityChange()) || 0);
  });

  constructor() {
    effect(() => {
      if (this.isOpen() && this.item()) {
        this.movementType.set('RESTOCK');
        this.quantityChange.set(10);
        this.notes.set('');
        this.errorMessage.set(null);
      }
    });
  }

  protected toNumber(val: unknown): number {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }

  protected async handleSubmit(currentItem: AdminInventoryItem): Promise<void> {
    const delta = Number(this.quantityChange());
    if (!Number.isFinite(delta) || delta === 0) {
      this.errorMessage.set('Quantity delta must be a non-zero integer.');
      return;
    }
    if (currentItem.stock + delta < 0) {
      this.errorMessage.set('Resulting stock balance cannot be negative.');
      return;
    }
    if (!this.notes().trim()) {
      this.errorMessage.set('An audit note is required for every stock adjustment.');
      return;
    }

    const payload: StockAdjustmentPayload = {
      variant_id: currentItem.id,
      quantity_change: delta,
      movement_type: this.movementType(),
      notes: this.notes().trim(),
    };

    this.submitting.set(true);
    this.errorMessage.set(null);
    try {
      await this.api.adjustStock(payload);
      this.succeeded.emit();
      this.adjusted.emit();
      this.closed.emit();
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Stock adjustment failed.');
    } finally {
      this.submitting.set(false);
    }
  }
}
