import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import {
  EcBadgeComponent,
  EcBadgeTone,
  EcButtonComponent,
  EcDrawerComponent,
  EcMoneyComponent,
} from '@ec/ui';
import { LucideMapPin, LucidePencil, LucidePhone, LucideTruck } from '@lucide/angular';
import {
  AdminCourierRecord,
  AdminCourierStatus,
  AssignShipmentStage,
} from '../../core/services/admin-api.service';

@Component({
  selector: 'app-courier-telemetry-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    EcBadgeComponent,
    EcButtonComponent,
    EcDrawerComponent,
    EcMoneyComponent,
    LucideMapPin,
    LucidePencil,
    LucidePhone,
    LucideTruck,
  ],
  template: `
    <ec-drawer
      [open]="courier() !== null"
      side="right"
      [title]="courier()?.name || 'Courier details'"
      (closed)="closed.emit()"
    >
      @if (courier(); as c) {
        <div class="space-y-5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <ec-badge [tone]="statusTone(c.status)" size="sm">
                {{ formatStatus(c.status) }}
              </ec-badge>
              @if (!c.isActive) {
                <ec-badge tone="danger" size="sm">Inactive</ec-badge>
              }
              <ec-badge tone="neutral" size="sm">{{ c.vehicleType }}</ec-badge>
            </div>

            <ec-button variant="outline" size="sm" (pressed)="editRequested.emit(c)">
              <svg lucidePencil class="size-3.5" aria-hidden="true"></svg>
              <span>Edit</span>
            </ec-button>
          </div>

          <section
            class="space-y-2.5 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-4"
          >
            <p
              class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]"
            >
              Courier Profile
            </p>
            <div class="flex items-center gap-2 text-[var(--ec-text-primary)]">
              <svg lucidePhone class="size-3.5 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
              <span class="ec-tabular-nums font-medium">{{ c.phone }}</span>
            </div>
            <div class="flex items-center gap-2 text-[var(--ec-text-secondary)]">
              <svg lucideTruck class="size-3.5 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
              <span>
                {{ c.vehicleType }}
                @if (c.plateNumber) {
                  · <span class="ec-tabular-nums font-semibold text-[var(--ec-text-primary)]">{{ c.plateNumber }}</span>
                }
              </span>
            </div>
            <div class="flex items-center gap-2 text-[var(--ec-text-secondary)]">
              <svg lucideMapPin class="size-3.5 text-[var(--ec-text-muted)]" aria-hidden="true"></svg>
              <span>Zone: <strong class="text-[var(--ec-text-primary)]">{{ c.zone }}</strong></span>
            </div>
            <div class="flex items-center justify-between border-t border-[var(--ec-border-subtle)] pt-2 text-[11px] text-[var(--ec-text-secondary)]">
              <span>Active shipments</span>
              <span class="ec-tabular-nums font-bold text-[var(--ec-text-primary)]">
                {{ c.activeShipmentsCount }}
              </span>
            </div>
            @if (c.userId !== null) {
              <div class="flex items-center justify-between text-[11px] text-[var(--ec-text-secondary)]">
                <span>Linked rider account</span>
                <span class="ec-tabular-nums font-mono font-semibold text-[var(--ec-text-primary)]">
                  User #{{ c.userId }}
                </span>
              </div>
            }
          </section>

          <section
            class="space-y-2 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
          >
            <p
              class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]"
            >
              Latest GPS Telemetry
            </p>
            @if (c.currentLat !== null && c.currentLng !== null) {
              <p class="ec-tabular-nums font-mono text-xs text-[var(--ec-text-primary)]">
                {{ c.currentLat.toFixed(5) }}, {{ c.currentLng.toFixed(5) }}
              </p>
              <p class="text-[11px] text-[var(--ec-text-secondary)]">
                Live coordinates reported from the authenticated rider tracker.
              </p>
            } @else {
              <p class="text-xs text-[var(--ec-text-secondary)]">
                No GPS ping recorded yet for this courier.
              </p>
            }
          </section>

          <section class="space-y-2">
            <p
              class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]"
            >
              Availability Status
            </p>
            <div class="flex flex-wrap gap-2">
              @for (st of quickStatuses; track st.value) {
                <ec-button
                  [variant]="c.status === st.value ? 'primary' : 'outline'"
                  size="sm"
                  [disabled]="busy() || c.status === st.value"
                  (pressed)="statusChanged.emit({ courierId: c.id, status: st.value })"
                >
                  {{ st.label }}
                </ec-button>
              }
            </div>
          </section>

          <section class="space-y-3 border-t border-[var(--ec-border-subtle)] pt-4">
            <div class="flex items-center justify-between gap-2">
              <p
                class="text-[11px] font-bold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                Assign Ready Order
              </p>
              <label for="drawer-shipment-stage" class="ec-sr-only">Shipment stage</label>
              <select
                id="drawer-shipment-stage"
                [ngModel]="selectedStage()"
                (ngModelChange)="selectedStage.set($event)"
                class="h-8 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2 text-[11px] text-[var(--ec-text-primary)]"
              >
                <option value="PACKED">Packed</option>
                <option value="PICKED_UP">Picked up</option>
                <option value="OUT_FOR_DELIVERY">Out for delivery</option>
              </select>
            </div>

            @if (!c.isActive) {
              <p class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3 text-[11px] text-[var(--ec-text-secondary)]">
                Activate this courier in Edit to assign shipments.
              </p>
            } @else if (pendingOrders().length === 0) {
              <p class="rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3 text-[11px] text-[var(--ec-text-secondary)]">
                No processing orders awaiting courier assignment.
              </p>
            } @else {
              <div class="max-h-64 space-y-2 overflow-y-auto pr-1">
                @for (order of pendingOrders(); track order.orderNumber || order.id) {
                  @let orderNum = order.orderNumber || order.id;
                  <div
                    class="flex items-center justify-between gap-3 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3"
                  >
                    <div class="min-w-0">
                      <a
                        [routerLink]="['/orders', orderNum]"
                        (click)="closed.emit()"
                        class="ec-tabular-nums font-semibold text-[var(--ec-accent-primary)] hover:underline"
                      >
                        {{ orderNum }}
                      </a>
                      <p class="truncate text-[11px] text-[var(--ec-text-secondary)]">
                        {{ order.customerName }} · {{ order.cityProvince }}
                      </p>
                      <ec-money [amountUsd]="order.totalUsd" [showKhr]="false" size="sm" />
                    </div>

                    <ec-button
                      variant="primary"
                      size="sm"
                      [disabled]="busy()"
                      (pressed)="
                        assignOrder.emit({
                          courierId: c.id,
                          orderNumber: orderNum,
                          stage: selectedStage(),
                        })
                      "
                    >
                      Assign
                    </ec-button>
                  </div>
                }
              </div>
            }
          </section>
        </div>
      }
    </ec-drawer>
  `,
})
export class CourierTelemetryDrawerComponent {
  readonly courier = input<AdminCourierRecord | null>(null);
  readonly pendingOrders = input<AdminOrderSummary[]>([]);
  readonly busy = input<boolean>(false);

  readonly closed = output<void>();
  readonly editRequested = output<AdminCourierRecord>();
  readonly statusChanged = output<{ courierId: number; status: AdminCourierStatus }>();
  readonly assignOrder = output<{
    courierId: number;
    orderNumber: string;
    stage: AssignShipmentStage;
  }>();

  protected readonly selectedStage = signal<AssignShipmentStage>('OUT_FOR_DELIVERY');

  protected readonly quickStatuses: ReadonlyArray<{
    value: AdminCourierStatus;
    label: string;
  }> = [
    { value: 'AVAILABLE', label: 'Available' },
    { value: 'ON_DELIVERY', label: 'On Delivery' },
    { value: 'OFF_DUTY', label: 'Off Duty' },
  ];

  protected statusTone(status: string): EcBadgeTone {
    switch (status.toUpperCase()) {
      case 'AVAILABLE':
        return 'success';
      case 'ON_DELIVERY':
        return 'info';
      default:
        return 'neutral';
    }
  }

  protected formatStatus(status: string): string {
    return status.replace(/_/g, ' ');
  }
}
