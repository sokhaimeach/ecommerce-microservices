import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcDialogComponent,
  EcDrawerComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  ToastService,
  resolveStatusBadge,
} from '@ec/ui';
import {
  AdminApiService,
  AdminPaymentReconcileAction,
  AdminPaymentRecord,
} from '../../core/services/admin-api.service';

function extractPaymentError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      const nested = rec['error'];
      if (nested && typeof nested === 'object') {
        const msg = (nested as Record<string, unknown>)['message'];
        if (typeof msg === 'string' && msg) return msg;
      }
      if (typeof rec['message'] === 'string' && rec['message']) return rec['message'];
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-payment-audit-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcDialogComponent,
    EcDrawerComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
  ],
  template: `
    <ec-drawer
      [open]="paymentId() !== null"
      side="right"
      title="Payment transaction audit"
      (closed)="closed.emit()"
    >
      @if (loading()) {
        <div class="space-y-3" aria-busy="true">
          <ec-skeleton variant="text" width="60%" height="1.5rem" />
          <ec-skeleton variant="rect" width="100%" height="7rem" />
          <ec-skeleton variant="rect" width="100%" height="9rem" />
        </div>
      } @else if (error(); as err) {
        <ec-alert tone="danger" title="Could not load payment">
          <p>{{ err }}</p>
          <ec-button ecAlertAction variant="outline" size="sm" (pressed)="reload()">
            Retry
          </ec-button>
        </ec-alert>
      } @else if (payment(); as pay) {
        <div class="space-y-5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              @let badge = statusBadge(pay.status);
              <ec-badge [tone]="badge.tone" size="sm">{{ badge.label }}</ec-badge>
              <ec-badge tone="neutral" size="sm">{{ pay.paymentMethod }}</ec-badge>
            </div>
            @if (pay.orderNumber) {
              <a
                [routerLink]="['/orders', pay.orderNumber]"
                (click)="closed.emit()"
                class="ec-tabular-nums font-semibold text-[var(--ec-accent-primary)] hover:underline"
              >
                Order {{ pay.orderNumber }}
              </a>
            }
          </div>

          <section
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-4 space-y-2"
          >
            <p class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
              Settlement Amount
            </p>
            <ec-money [amountUsd]="pay.amountUsd" [showKhr]="true" size="lg" />
            @if (pay.khqrMd5) {
              <p class="ec-tabular-nums break-all text-[11px] text-[var(--ec-text-secondary)]">
                KHQR MD5: <strong class="text-[var(--ec-text-primary)]">{{ pay.khqrMd5 }}</strong>
              </p>
            }
            @if (pay.transactionReference) {
              <p class="ec-tabular-nums break-all text-[11px] text-[var(--ec-text-secondary)]">
                Reference:
                <strong class="text-[var(--ec-text-primary)]">{{ pay.transactionReference }}</strong>
              </p>
            }
          </section>

          <section
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4 space-y-2.5"
          >
            <p class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
              Reconciliation Actions
            </p>
            @if (actionError(); as aerr) {
              <ec-alert tone="danger">{{ aerr }}</ec-alert>
            }
            <div class="flex flex-wrap gap-2">
              @if (pay.paymentMethod === 'KHQR' && pay.status === 'PENDING') {
                <ec-button
                  variant="primary"
                  size="sm"
                  [loading]="reconciling()"
                  (pressed)="runBakongReverify()"
                >
                  Re-verify with Bakong
                </ec-button>
              }
              @if (pay.paymentMethod === 'COD' && pay.status === 'PENDING') {
                <ec-button
                  variant="primary"
                  size="sm"
                  [loading]="reconciling()"
                  (pressed)="openReconcileDialog('MARK_COD_COLLECTED')"
                >
                  Record COD cash collected
                </ec-button>
              }
              @if (pay.status === 'COMPLETED') {
                <ec-button
                  variant="danger"
                  size="sm"
                  [loading]="reconciling()"
                  (pressed)="openReconcileDialog('MARK_REFUNDED')"
                >
                  Mark refunded
                </ec-button>
              }
            </div>
          </section>

          <section
            class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
          >
            <h3 class="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]">
              Immutable Transaction Log ({{ pay.transactions?.length ?? 0 }})
            </h3>
            @if (!pay.transactions || pay.transactions.length === 0) {
              <p class="text-[var(--ec-text-secondary)]">No transaction audit events recorded.</p>
            } @else {
              <ol class="space-y-3">
                @for (tx of pay.transactions; track tx.id) {
                  <li class="border-l-2 border-[var(--ec-border-strong)] pl-3">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-semibold text-[var(--ec-text-primary)]">{{ tx.action }}</span>
                      <span class="ec-tabular-nums text-[10px] text-[var(--ec-text-muted)]">
                        {{ formatDate(tx.createdAt) }}
                      </span>
                    </div>
                  </li>
                }
              </ol>
            }
          </section>
        </div>
      }
    </ec-drawer>

    <ec-dialog
      [open]="dialogAction() !== null"
      [title]="
        dialogAction() === 'MARK_COD_COLLECTED'
          ? 'Record COD cash collection'
          : 'Mark payment refunded'
      "
      size="sm"
      (closed)="dialogAction.set(null)"
    >
      <form (submit)="$event.preventDefault(); submitDialogReconcile()" novalidate class="space-y-4 text-xs">
        @if (dialogAction() === 'MARK_COD_COLLECTED') {
          <div>
            <label for="cod-ref-input" class="mb-1 block font-semibold text-[var(--ec-text-primary)]">
              Courier receipt / reference (optional)
            </label>
            <input
              id="cod-ref-input"
              type="text"
              [value]="reconcileReference()"
              (input)="reconcileReference.set($any($event.target).value)"
              placeholder="e.g. COD-PP-2026-019"
              class="ec-tabular-nums h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-3 text-xs text-[var(--ec-text-primary)]"
            />
          </div>
        }

        <div>
          <label for="reconcile-notes-input" class="mb-1 block font-semibold text-[var(--ec-text-primary)]">
            Audit note
          </label>
          <textarea
            id="reconcile-notes-input"
            rows="2"
            [value]="reconcileNotes()"
            (input)="reconcileNotes.set($any($event.target).value)"
            placeholder="Record cash handoff or refund verification note..."
            class="w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] p-2.5 text-xs text-[var(--ec-text-primary)]"
          ></textarea>
        </div>

        <div class="flex items-center justify-end gap-2">
          <ec-button type="button" variant="outline" size="sm" (pressed)="dialogAction.set(null)">
            Cancel
          </ec-button>
          <ec-button
            type="submit"
            [variant]="dialogAction() === 'MARK_REFUNDED' ? 'danger' : 'primary'"
            size="sm"
            [loading]="reconciling()"
          >
            Confirm reconciliation
          </ec-button>
        </div>
      </form>
    </ec-dialog>
  `,
})
export class PaymentAuditDrawerComponent {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);

  readonly paymentId = input<string | null>(null);
  readonly closed = output<void>();
  readonly reconciled = output<void>();

  protected readonly payment = signal<AdminPaymentRecord | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly reconciling = signal(false);
  protected readonly actionError = signal<string | null>(null);

  protected readonly dialogAction = signal<'MARK_COD_COLLECTED' | 'MARK_REFUNDED' | null>(null);
  protected readonly reconcileReference = signal('');
  protected readonly reconcileNotes = signal('');

  constructor() {
    effect(() => {
      const id = this.paymentId();
      if (id) {
        void this.loadPayment(id);
      } else {
        this.payment.set(null);
        this.error.set(null);
        this.actionError.set(null);
      }
    });
  }

  protected reload(): void {
    const id = this.paymentId();
    if (id) void this.loadPayment(id);
  }

  private async loadPayment(id: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    this.actionError.set(null);
    try {
      this.payment.set(await this.api.fetchAdminPaymentDetail(id));
    } catch (err) {
      this.error.set(extractPaymentError(err, 'Unable to load payment details.'));
    } finally {
      this.loading.set(false);
    }
  }

  protected openReconcileDialog(action: 'MARK_COD_COLLECTED' | 'MARK_REFUNDED'): void {
    this.reconcileReference.set('');
    this.reconcileNotes.set('');
    this.actionError.set(null);
    this.dialogAction.set(action);
  }

  protected async runBakongReverify(): Promise<void> {
    await this.executeReconcile('REVERIFY_KHQR', 'Staff triggered Bakong MD5 re-verification');
  }

  protected async submitDialogReconcile(): Promise<void> {
    const action = this.dialogAction();
    if (!action) return;
    this.dialogAction.set(null);
    await this.executeReconcile(action, this.reconcileNotes().trim(), this.reconcileReference().trim());
  }

  private async executeReconcile(
    action: AdminPaymentReconcileAction,
    notes?: string,
    reference?: string,
  ): Promise<void> {
    const id = this.paymentId();
    if (!id) return;
    this.reconciling.set(true);
    this.actionError.set(null);
    try {
      const res = await this.api.reconcileAdminPayment(id, {
        action,
        notes: notes || undefined,
        reference: reference || undefined,
      });
      this.payment.set(res.payment);
      this.toast.show({
        tone: res.reconciled ? 'success' : 'info',
        title: 'Reconciliation processed',
        description: res.message,
      });
      this.reconciled.emit();
    } catch (err) {
      this.actionError.set(extractPaymentError(err, 'Payment reconciliation failed.'));
    } finally {
      this.reconciling.set(false);
    }
  }

  protected formatDate(iso: string): string {
    return iso ? new Date(iso).toLocaleString() : '-';
  }

  protected statusBadge(status: string) {
    return resolveStatusBadge(status);
  }
}
