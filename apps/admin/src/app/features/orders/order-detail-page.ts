import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminOrderDetail } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcCardComponent,
  EcDialogComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  ToastService,
  resolveStatusBadge,
} from '@ec/ui';
import { LucideArrowLeft, LucidePrinter } from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';
import {
  OrderTransitionOption,
  getLegalOrderTransitions,
} from './order-state-machine.util';

@Component({
  selector: 'app-order-detail-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FormsModule,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcCardComponent,
    EcDialogComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    LucideArrowLeft,
    LucidePrinter,
  ],
  template: `
    @if (isLoading()) {
      <div class="space-y-4" aria-busy="true">
        <ec-skeleton variant="text" width="14rem" height="2rem" />
        <ec-skeleton variant="rect" width="100%" height="14rem" />
      </div>
    } @else if (errorMessage() && !order()) {
      <ec-alert tone="danger" title="Unable to load order">
        <p>{{ errorMessage() }}</p>
        <a
          routerLink="/orders"
          class="mt-2 inline-block text-xs font-semibold underline"
        >
          Back to orders queue
        </a>
      </ec-alert>
    } @else if (order(); as ord) {
      <div class="space-y-6 pb-10">
        <!-- Print-Only Branded Packing Slip Header -->
        <div class="hidden print:flex items-center justify-between border-b border-black pb-4">
          <img
            src="/brand/logo-monochrome.svg"
            alt="CLOTHES"
            width="150"
            height="28"
            class="h-7 w-auto"
          />
          <div class="text-right text-xs">
            <p class="font-bold uppercase tracking-wider">Packing Slip &amp; Order Manifest</p>
            <p class="ec-tabular-nums font-mono">{{ ord.orderNumber }}</p>
          </div>
        </div>

        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div>
            <a
              routerLink="/orders"
              class="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--ec-text-secondary)] hover:text-[var(--ec-text-primary)]"
            >
              <svg lucideArrowLeft class="size-3" aria-hidden="true"></svg>
              <span>Back to orders queue</span>
            </a>
            <div class="flex flex-wrap items-center gap-2.5">
              <h1 class="ec-tabular-nums text-xl font-bold text-[var(--ec-text-primary)] sm:text-2xl">
                {{ ord.orderNumber }}
              </h1>
              @let stBadge = statusBadge(ord.status);
              @let payBadge = statusBadge(ord.paymentStatus);
              <ec-badge [tone]="stBadge.tone" size="sm">{{ stBadge.label }}</ec-badge>
              <ec-badge [tone]="payBadge.tone" size="sm">Payment: {{ payBadge.label }}</ec-badge>
            </div>
          </div>

          <ec-button variant="outline" size="sm" (pressed)="printPackingSlip()">
            <svg lucidePrinter class="size-3.5" aria-hidden="true"></svg>
            <span>Print packing slip</span>
          </ec-button>
        </div>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div class="space-y-6 lg:col-span-8">
            <ec-card padding="lg">
              <h2 class="mb-4 text-sm font-bold text-[var(--ec-text-primary)]">
                Items to Pack ({{ ord.items.length }})
              </h2>
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs">
                  <thead
                    class="border-b border-[var(--ec-border-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
                  >
                    <tr>
                      <th scope="col" class="py-2 pr-4">Item</th>
                      <th scope="col" class="px-3 py-2">Variant</th>
                      <th scope="col" class="px-3 py-2 text-right">Qty</th>
                      <th scope="col" class="py-2 pl-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                    @for (item of ord.items; track $index) {
                      <tr>
                        <td class="py-3 pr-4 font-semibold text-[var(--ec-text-primary)]">
                          {{ item.title }}
                        </td>
                        <td class="px-3 py-3 text-[var(--ec-text-secondary)]">
                          {{ item.selectedSize || 'Std' }}
                          @if (item.selectedColor) {
                            <span> · {{ item.selectedColor }}</span>
                          }
                        </td>
                        <td class="ec-tabular-nums px-3 py-3 text-right font-semibold text-[var(--ec-text-primary)]">
                          {{ item.quantity }}
                        </td>
                        <td class="py-3 pl-3 text-right">
                          <ec-money [amountUsd]="item.price * item.quantity" size="sm" />
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div
                class="mt-4 space-y-1.5 border-t border-[var(--ec-border-subtle)] pt-4 text-xs"
              >
                <div class="flex justify-between text-[var(--ec-text-secondary)]">
                  <span>Subtotal</span>
                  <ec-money [amountUsd]="ord.subtotalUsd" size="sm" />
                </div>
                <div class="flex justify-between text-[var(--ec-text-secondary)]">
                  <span>Shipping</span>
                  <ec-money [amountUsd]="ord.shippingFeeUsd" size="sm" />
                </div>
                <div class="flex justify-between border-t border-[var(--ec-border-subtle)] pt-2 text-sm font-bold text-[var(--ec-text-primary)]">
                  <span>Total</span>
                  <ec-money [amountUsd]="ord.totalUsd" [showKhr]="true" size="md" />
                </div>
              </div>
            </ec-card>

            <ec-card padding="lg" class="print:hidden">
              <h2 class="mb-3 text-sm font-bold text-[var(--ec-text-primary)]">
                Status Audit Timeline
              </h2>
              @if (ord.statusHistory.length === 0) {
                <p class="text-xs text-[var(--ec-text-secondary)]">No status transitions logged yet.</p>
              } @else {
                <ol class="space-y-3 text-xs">
                  @for (ev of ord.statusHistory; track ev.id) {
                    <li class="flex items-start justify-between gap-3 border-l-2 border-[var(--ec-border-strong)] pl-3">
                      <div>
                        <p class="font-semibold text-[var(--ec-text-primary)]">
                          {{ ev.fromStatus || 'NEW' }} -> {{ ev.toStatus }}
                        </p>
                        @if (ev.notes) {
                          <p class="mt-0.5 text-[var(--ec-text-secondary)]">{{ ev.notes }}</p>
                        }
                      </div>
                      <span class="ec-tabular-nums shrink-0 text-[11px] text-[var(--ec-text-muted)]">
                        {{ formatDate(ev.createdAt) }}
                      </span>
                    </li>
                  }
                </ol>
              }
            </ec-card>
          </div>

          <div class="space-y-6 lg:col-span-4">
            <ec-card padding="lg" class="print:hidden">
              <h2 class="mb-3 text-sm font-bold text-[var(--ec-text-primary)]">
                Fulfillment State Controls
              </h2>
              <div class="space-y-3 text-xs">
                <div>
                  <label
                    for="order-status-note"
                    class="mb-1 block font-semibold text-[var(--ec-text-secondary)]"
                  >
                    Transition note (optional)
                  </label>
                  <input
                    id="order-status-note"
                    name="statusNote"
                    type="text"
                    [ngModel]="transitionNote()"
                    (ngModelChange)="transitionNote.set($event)"
                    placeholder="e.g. Packed and handed to courier"
                    class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] px-2.5 text-xs text-[var(--ec-text-primary)]"
                  />
                </div>

                @if (legalTransitions().length === 0) {
                  <p class="text-[var(--ec-text-secondary)]">
                    No legal transitions remain from <strong>{{ ord.status }}</strong>.
                  </p>
                } @else {
                  <div class="flex flex-col gap-2">
                    @for (opt of legalTransitions(); track opt.nextStatus) {
                      <ec-button
                        [variant]="opt.variant"
                        size="sm"
                        [fullWidth]="true"
                        [loading]="updating()"
                        (pressed)="onTransitionClick(opt)"
                      >
                        {{ opt.label }}
                      </ec-button>
                    }
                  </div>
                }
              </div>
            </ec-card>

            <ec-card padding="lg">
              <h2 class="mb-3 text-sm font-bold text-[var(--ec-text-primary)]">
                Recipient &amp; Shipping
              </h2>
              <dl class="space-y-2 text-xs">
                <div>
                  <dt class="text-[11px] text-[var(--ec-text-muted)]">Recipient</dt>
                  <dd class="font-semibold text-[var(--ec-text-primary)]">{{ ord.customerName }}</dd>
                </div>
                <div>
                  <dt class="text-[11px] text-[var(--ec-text-muted)]">Contact</dt>
                  <dd class="text-[var(--ec-text-secondary)]">
                    {{ ord.customerPhone }} · {{ ord.customerEmail }}
                  </dd>
                </div>
                <div>
                  <dt class="text-[11px] text-[var(--ec-text-muted)]">Delivery Address</dt>
                  <dd class="text-[var(--ec-text-secondary)]">
                    {{ ord.shippingAddress }}, {{ ord.cityProvince }}
                  </dd>
                </div>
                @if (ord.shipment?.trackingNumber; as trk) {
                  <div>
                    <dt class="text-[11px] text-[var(--ec-text-muted)]">Tracking Number</dt>
                    <dd class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]">
                      {{ trk }}
                    </dd>
                  </div>
                }
              </dl>
            </ec-card>
          </div>
        </div>
      </div>

      <ec-dialog
        [open]="pendingCancel() !== null"
        title="Cancel order and release stock"
        size="sm"
        (closed)="pendingCancel.set(null)"
      >
        <div class="space-y-4 text-sm text-[var(--ec-text-secondary)]">
          <p>
            Confirm cancellation of
            <strong class="text-[var(--ec-text-primary)]">{{ ord.orderNumber }}</strong>. Reserved
            stock will be released automatically via the order outbox.
          </p>
          <div class="flex items-center justify-end gap-2">
            <ec-button variant="outline" size="sm" (pressed)="pendingCancel.set(null)">
              Keep order
            </ec-button>
            <ec-button variant="danger" size="sm" [loading]="updating()" (pressed)="confirmCancel()">
              Cancel &amp; release stock
            </ec-button>
          </div>
        </div>
      </ec-dialog>
    }
  `,
})
export class OrderDetailPageComponent implements OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly titleService = inject(Title);

  protected readonly order = signal<AdminOrderDetail | null>(null);
  protected readonly orderNumber = signal('');
  protected readonly isLoading = signal(true);
  protected readonly updating = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly transitionNote = signal('');
  protected readonly pendingCancel = signal<OrderTransitionOption | null>(null);

  protected readonly legalTransitions = computed(() => {
    const ord = this.order();
    if (!ord) return [];
    return getLegalOrderTransitions(ord.status, ord.allowedNextStatuses);
  });

  private readonly sub: Subscription;

  constructor() {
    this.sub = this.route.paramMap.subscribe((params) => {
      const num = params.get('orderNumber') || '';
      this.orderNumber.set(num);
      if (num) {
        this.titleService.setTitle(`Order ${num} | CLOTHES Operations`);
        void this.loadOrder(num);
      }
    });
  }

  private async loadOrder(num: string): Promise<void> {
    this.isLoading.set(true);
    this.errorMessage.set(null);
    try {
      this.order.set(await this.api.fetchAdminOrderDetail(num));
    } catch (err) {
      this.errorMessage.set(err instanceof Error ? err.message : 'Unable to load order.');
    } finally {
      this.isLoading.set(false);
    }
  }

  protected onTransitionClick(opt: OrderTransitionOption): void {
    if (opt.requiresConfirm) {
      this.pendingCancel.set(opt);
      return;
    }
    void this.applyTransition(opt.nextStatus);
  }

  protected async confirmCancel(): Promise<void> {
    const opt = this.pendingCancel();
    if (!opt) return;
    this.pendingCancel.set(null);
    await this.applyTransition(opt.nextStatus);
  }

  private async applyTransition(nextStatus: string): Promise<void> {
    const num = this.orderNumber();
    if (!num) return;
    this.updating.set(true);
    try {
      const updated = await this.api.updateAdminOrderStatus(num, {
        status: nextStatus,
        notes: this.transitionNote().trim() || `Transitioned to ${nextStatus}`,
      });
      this.order.set(updated);
      this.transitionNote.set('');
      this.toast.show({
        tone: 'success',
        title: 'Status updated',
        description: `${num} transitioned to ${nextStatus}.`,
      });
    } catch (err) {
      this.toast.show({
        tone: 'danger',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Transition was rejected.',
      });
    } finally {
      this.updating.set(false);
    }
  }

  protected printPackingSlip(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }

  protected formatDate(iso: string): string {
    return iso ? new Date(iso).toLocaleString() : '-';
  }

  protected statusBadge(status: string | undefined) {
    return resolveStatusBadge(status || 'PENDING');
  }

  ngOnDestroy(): void {
    this.sub.unsubscribe();
  }
}
