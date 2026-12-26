import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcBadgeTone,
  EcButtonComponent,
  EcDrawerComponent,
  EcEmptyStateComponent,
  EcMoneyComponent,
  EcSkeletonComponent,
  ToastService,
} from '@ec/ui';
import {
  LucidePackage,
  LucidePencil,
  LucidePlus,
  LucideRefreshCw,
  LucideSearch,
  LucideTruck,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import {
  AdminApiService,
  AdminCourierPayload,
  AdminCourierRecord,
  AdminCourierStatus,
  AssignShipmentStage,
} from '../../core/services/admin-api.service';
import { CourierFormDialogComponent } from './courier-form-dialog';
import { CourierTelemetryDrawerComponent } from './courier-telemetry-drawer';
import { FleetDispatchMapComponent } from './fleet-dispatch-map';

function extractApiError(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object') {
      const rec = body as Record<string, unknown>;
      const nested = rec['error'];
      if (nested && typeof nested === 'object') {
        const msg = (nested as Record<string, unknown>)['message'];
        if (typeof msg === 'string' && msg) return msg;
      }
      if (typeof rec['error'] === 'string' && rec['error']) return rec['error'];
      if (typeof rec['message'] === 'string' && rec['message']) return rec['message'];
      if (typeof rec['detail'] === 'string' && rec['detail']) return rec['detail'];
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

@Component({
  selector: 'app-dispatch-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    RouterLink,
    FleetDispatchMapComponent,
    CourierTelemetryDrawerComponent,
    CourierFormDialogComponent,
    EcAlertComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcDrawerComponent,
    EcEmptyStateComponent,
    EcMoneyComponent,
    EcSkeletonComponent,
    LucidePackage,
    LucidePencil,
    LucidePlus,
    LucideRefreshCw,
    LucideSearch,
    LucideTruck,
  ],
  template: `
    <div class="space-y-6 pb-8">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[var(--ec-text-primary)] sm:text-2xl">
            Courier &amp; Delivery Management
          </h1>
          <p class="mt-1 text-xs text-[var(--ec-text-secondary)]">
            Manage persisted fleet couriers, assign processing shipments, and monitor live GPS
            positions in Cambodia.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <ec-button variant="outline" size="sm" (pressed)="showOrdersDock.set(true)">
            <svg lucidePackage class="size-3.5" aria-hidden="true"></svg>
            <span>Ready to dispatch ({{ pendingOrders().length }})</span>
          </ec-button>

          <ec-button variant="outline" size="sm" [loading]="loading()" (pressed)="refreshAll()">
            <svg lucideRefreshCw class="size-3.5" aria-hidden="true"></svg>
            <span>Sync fleet</span>
          </ec-button>

          <ec-button variant="primary" size="sm" (pressed)="openCreateDialog()">
            <svg lucidePlus class="size-3.5" aria-hidden="true"></svg>
            <span>Add courier</span>
          </ec-button>
        </div>
      </div>

      <section
        aria-label="Fleet summary"
        class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Registered Couriers
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ couriers().length }}
          </p>
          <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            {{ activeCount() }} active in fleet
          </p>
        </article>

        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Available Now
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ availableCount() }}
          </p>
          <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            Ready for next dispatch
          </p>
        </article>

        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            On Delivery
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ onDeliveryCount() }}
          </p>
          <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            {{ activeShipmentsTotal() }} active shipments
          </p>
        </article>

        <article
          class="rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
        >
          <p class="text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]">
            Awaiting Dispatch
          </p>
          <p class="ec-tabular-nums mt-1.5 text-xl font-bold text-[var(--ec-text-primary)]">
            {{ pendingOrders().length }}
          </p>
          <p class="mt-1 text-[11px] text-[var(--ec-text-secondary)]">
            Processing orders in queue
          </p>
        </article>
      </section>

      <app-fleet-dispatch-map
        [couriers]="filteredCouriers()"
        [selectedCourierId]="selectedCourierId()"
        (selectCourier)="selectedCourierId.set($event)"
      />

      <section
        class="space-y-4 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-surface)] p-4"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="fleet-roster-heading" class="text-sm font-bold text-[var(--ec-text-primary)]">
              Courier Fleet Roster
            </h2>
            <p class="mt-0.5 text-xs text-[var(--ec-text-secondary)]">
              Select a courier to view telemetry, change shift status, or assign a shipment.
            </p>
          </div>

          <div class="relative w-full sm:max-w-xs">
            <label for="dispatch-courier-search" class="ec-sr-only">Search couriers</label>
            <svg
              lucideSearch
              class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ec-text-muted)]"
              aria-hidden="true"
            ></svg>
            <input
              id="dispatch-courier-search"
              type="search"
              spellcheck="false"
              placeholder="Search name, phone, plate, zone..."
              [ngModel]="search()"
              (ngModelChange)="search.set($event)"
              class="h-9 w-full rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-canvas)] pl-9 pr-3 text-xs text-[var(--ec-text-primary)] placeholder:text-[var(--ec-text-muted)]"
            />
          </div>
        </div>

        <nav
          class="flex gap-1 overflow-x-auto border-t border-[var(--ec-border-subtle)] pt-3"
          aria-label="Courier status filters"
        >
          @for (tab of statusTabs; track tab.id) {
            <button
              type="button"
              (click)="statusFilter.set(tab.id)"
              [class]="
                'cursor-pointer whitespace-nowrap rounded-[var(--ec-radius-sm)] px-3 py-1.5 text-xs font-semibold transition ' +
                (statusFilter() === tab.id
                  ? 'bg-[var(--ec-secondary-bg)] text-[var(--ec-secondary-ink)]'
                  : 'text-[var(--ec-text-secondary)] hover:bg-[var(--ec-bg-subtle)] hover:text-[var(--ec-text-primary)]')
              "
            >
              {{ tab.label }}
            </button>
          }
        </nav>

        @if (error(); as err) {
          <ec-alert tone="danger" title="Could not load courier roster">
            <p>{{ err }}</p>
            <ec-button ecAlertAction variant="outline" size="sm" (pressed)="refreshAll()">
              Retry
            </ec-button>
          </ec-alert>
        } @else if (loading()) {
          <div class="space-y-2.5" aria-busy="true">
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
            <ec-skeleton variant="rect" width="100%" height="2.75rem" />
          </div>
        } @else if (filteredCouriers().length === 0) {
          <ec-empty-state
            title="No couriers found"
            [description]="
              couriers().length === 0
                ? 'Add your first delivery courier to start assigning shipments.'
                : 'Try adjusting your status filter or search query.'
            "
          >
            <svg ecEmptyIcon lucideTruck class="size-7" aria-hidden="true"></svg>
            <ec-button ecEmptyAction variant="primary" size="sm" (pressed)="openCreateDialog()">
              Add courier
            </ec-button>
          </ec-empty-state>
        } @else {
          <div
            tabindex="0"
            role="region"
            aria-labelledby="fleet-roster-heading"
            class="overflow-x-auto rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ec-border-focus)]"
          >
            <table class="w-full min-w-[760px] text-left text-xs">
              <thead
                class="border-b border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--ec-text-muted)]"
              >
                <tr>
                  <th scope="col" class="px-4 py-3">Courier</th>
                  <th scope="col" class="px-4 py-3">Vehicle &amp; Plate</th>
                  <th scope="col" class="px-4 py-3">Zone</th>
                  <th scope="col" class="px-4 py-3">Status</th>
                  <th scope="col" class="px-4 py-3 text-center">Active Shipments</th>
                  <th scope="col" class="px-4 py-3">GPS</th>
                  <th scope="col" class="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[var(--ec-border-subtle)]">
                @for (c of filteredCouriers(); track c.id) {
                  <tr
                    class="transition-colors hover:bg-[var(--ec-bg-subtle)]/70"
                    [class.bg-[var(--ec-bg-subtle)]]="c.id === selectedCourierId()"
                  >
                    <td class="px-4 py-3">
                      <button
                        type="button"
                        (click)="selectedCourierId.set(c.id)"
                        class="cursor-pointer text-left"
                      >
                        <div class="font-semibold text-[var(--ec-text-primary)] hover:underline">
                          {{ c.name }}
                        </div>
                        <div class="ec-tabular-nums mt-0.5 text-[11px] text-[var(--ec-text-secondary)]">
                          {{ c.phone }}
                        </div>
                      </button>
                    </td>
                    <td class="px-4 py-3">
                      <div class="font-medium text-[var(--ec-text-primary)]">{{ c.vehicleType }}</div>
                      <div class="ec-tabular-nums mt-0.5 text-[11px] text-[var(--ec-text-muted)]">
                        {{ c.plateNumber || 'No plate' }}
                      </div>
                    </td>
                    <td class="px-4 py-3 text-[var(--ec-text-secondary)]">{{ c.zone }}</td>
                    <td class="px-4 py-3">
                      <div class="flex flex-wrap items-center gap-1.5">
                        <ec-badge [tone]="statusTone(c.status)" size="sm">
                          {{ formatStatus(c.status) }}
                        </ec-badge>
                        @if (!c.isActive) {
                          <ec-badge tone="danger" size="sm">Inactive</ec-badge>
                        }
                      </div>
                    </td>
                    <td class="ec-tabular-nums px-4 py-3 text-center font-semibold text-[var(--ec-text-primary)]">
                      {{ c.activeShipmentsCount }}
                    </td>
                    <td class="ec-tabular-nums px-4 py-3 text-[11px] text-[var(--ec-text-secondary)]">
                      @if (c.currentLat !== null && c.currentLng !== null) {
                        {{ c.currentLat.toFixed(4) }}, {{ c.currentLng.toFixed(4) }}
                      } @else {
                        <span class="text-[var(--ec-text-muted)]">No ping</span>
                      }
                    </td>
                    <td class="px-4 py-3 text-right">
                      <div class="inline-flex items-center gap-1.5">
                        <ec-button
                          variant="ghost"
                          size="sm"
                          (pressed)="selectedCourierId.set(c.id)"
                        >
                          Dispatch
                        </ec-button>
                        <ec-button
                          variant="outline"
                          size="sm"
                          [ariaLabel]="'Edit ' + c.name"
                          (pressed)="openEditDialog(c)"
                        >
                          <svg lucidePencil class="size-3.5" aria-hidden="true"></svg>
                        </ec-button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <app-courier-telemetry-drawer
        [courier]="selectedCourier()"
        [pendingOrders]="pendingOrders()"
        [busy]="actionBusy()"
        (closed)="selectedCourierId.set(null)"
        (editRequested)="openEditDialog($event)"
        (statusChanged)="handleCourierStatusChange($event.courierId, $event.status)"
        (assignOrder)="handleAssignOrder($event.courierId, $event.orderNumber, $event.stage)"
      />

      <app-courier-form-dialog
        [open]="formDialogOpen()"
        [courier]="editingCourier()"
        [submitting]="formSubmitting()"
        [submitError]="formError()"
        (closed)="closeFormDialog()"
        (submitted)="handleFormSubmit($event)"
      />

      <ec-drawer
        [open]="showOrdersDock()"
        side="right"
        title="Orders ready for dispatch"
        (closed)="showOrdersDock.set(false)"
      >
        <div class="space-y-4 text-xs">
          @if (ordersError(); as err) {
            <ec-alert tone="danger" title="Could not load pending orders">
              <p>{{ err }}</p>
              <ec-button ecAlertAction variant="outline" size="sm" (pressed)="loadPendingOrders()">
                Retry
              </ec-button>
            </ec-alert>
          } @else if (pendingOrders().length === 0) {
            <ec-empty-state
              title="All processing orders dispatched"
              description="No orders in PROCESSING status are waiting for courier assignment."
            >
              <svg ecEmptyIcon lucidePackage class="size-7" aria-hidden="true"></svg>
            </ec-empty-state>
          } @else {
            @for (order of pendingOrders(); track order.orderNumber || order.id) {
              @let orderNum = order.orderNumber || order.id;
              <div
                class="space-y-2.5 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] p-3.5"
              >
                <div class="flex items-center justify-between gap-2">
                  <a
                    [routerLink]="['/orders', orderNum]"
                    (click)="showOrdersDock.set(false)"
                    class="ec-tabular-nums font-bold text-[var(--ec-accent-primary)] hover:underline"
                  >
                    {{ orderNum }}
                  </a>
                  <ec-money [amountUsd]="order.totalUsd" [showKhr]="false" size="sm" />
                </div>

                <p class="text-[11px] text-[var(--ec-text-secondary)]">
                  {{ order.customerName }} · {{ order.cityProvince }}
                </p>

                @if (assignableCouriers().length > 0) {
                  <div class="flex items-center gap-2 pt-1">
                    <label [for]="'assign-courier-' + orderNum" class="ec-sr-only">
                      Select courier for {{ orderNum }}
                    </label>
                    <select
                      [id]="'assign-courier-' + orderNum"
                      [ngModel]="selectedCourierForOrder()[orderNum] || assignableCouriers()[0].id"
                      (ngModelChange)="setOrderCourierSelection(orderNum, +$event)"
                      class="h-8 min-w-0 flex-1 rounded-[var(--ec-radius-sm)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)] px-2 text-xs text-[var(--ec-text-primary)]"
                    >
                      @for (c of assignableCouriers(); track c.id) {
                        <option [value]="c.id">{{ c.name }} ({{ c.zone }})</option>
                      }
                    </select>
                    <ec-button
                      variant="primary"
                      size="sm"
                      [disabled]="actionBusy()"
                      (pressed)="
                        handleAssignOrder(
                          selectedCourierForOrder()[orderNum] || assignableCouriers()[0].id,
                          orderNum,
                          'OUT_FOR_DELIVERY'
                        )
                      "
                    >
                      Assign
                    </ec-button>
                  </div>
                } @else {
                  <p class="text-[11px] text-[var(--ec-text-muted)]">
                    Add an active courier first to assign this order.
                  </p>
                }
              </div>
            }
          }

          <div class="border-t border-[var(--ec-border-subtle)] pt-3 text-center">
            <a
              routerLink="/orders"
              (click)="showOrdersDock.set(false)"
              class="text-xs font-semibold text-[var(--ec-accent-primary)] hover:underline"
            >
              Open full orders queue
            </a>
          </div>
        </div>
      </ec-drawer>
    </div>
  `,
})
export class DispatchPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);

  protected readonly statusTabs: ReadonlyArray<{ id: string; label: string }> = [
    { id: 'ALL', label: 'All Couriers' },
    { id: 'AVAILABLE', label: 'Available' },
    { id: 'ON_DELIVERY', label: 'On Delivery' },
    { id: 'OFF_DUTY', label: 'Off Duty' },
  ];

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly ordersError = signal<string | null>(null);
  protected readonly couriers = signal<AdminCourierRecord[]>([]);
  protected readonly pendingOrders = signal<AdminOrderSummary[]>([]);
  protected readonly search = signal('');
  protected readonly statusFilter = signal('ALL');
  protected readonly selectedCourierId = signal<number | null>(null);
  protected readonly showOrdersDock = signal(false);
  protected readonly actionBusy = signal(false);

  protected readonly formDialogOpen = signal(false);
  protected readonly editingCourier = signal<AdminCourierRecord | null>(null);
  protected readonly formSubmitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly selectedCourierForOrder = signal<Record<string, number>>({});

  protected readonly filteredCouriers = computed(() => {
    const q = this.search().trim().toLowerCase();
    const st = this.statusFilter();
    return this.couriers().filter((c) => {
      if (st !== 'ALL' && c.status.toUpperCase() !== st) return false;
      if (!q) return true;
      return [c.name, c.phone, c.plateNumber, c.zone, c.vehicleType].some((field) =>
        field.toLowerCase().includes(q),
      );
    });
  });

  protected readonly assignableCouriers = computed(() =>
    this.couriers().filter((c) => c.isActive),
  );

  protected readonly selectedCourier = computed(
    () => this.couriers().find((c) => c.id === this.selectedCourierId()) || null,
  );

  protected readonly activeCount = computed(
    () => this.couriers().filter((c) => c.isActive).length,
  );
  protected readonly availableCount = computed(
    () => this.couriers().filter((c) => c.isActive && c.status === 'AVAILABLE').length,
  );
  protected readonly onDeliveryCount = computed(
    () => this.couriers().filter((c) => c.status === 'ON_DELIVERY').length,
  );
  protected readonly activeShipmentsTotal = computed(() =>
    this.couriers().reduce((sum, c) => sum + c.activeShipmentsCount, 0),
  );

  private querySub?: Subscription;

  ngOnInit(): void {
    void this.refreshAll();
    this.querySub = this.route.queryParamMap.subscribe((qp) => {
      if (qp.get('orderNumber')) {
        this.showOrdersDock.set(true);
      }
    });
  }

  protected async refreshAll(): Promise<void> {
    await Promise.all([this.loadCouriers(), this.loadPendingOrders()]);
  }

  protected async loadCouriers(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const list = await this.api.fetchAdminCouriers();
      this.couriers.set(list);
    } catch (err) {
      const msg = extractApiError(err, 'Unable to load couriers from order-service.');
      this.error.set(msg);
      this.toast.error('Fleet sync failed', msg);
    } finally {
      this.loading.set(false);
    }
  }

  protected async loadPendingOrders(): Promise<void> {
    this.ordersError.set(null);
    try {
      const res = await this.api.fetchAdminOrders({ status: 'PROCESSING', limit: 25 });
      this.pendingOrders.set(res.results || []);
    } catch (err) {
      const msg = extractApiError(err, 'Unable to load processing orders.');
      this.ordersError.set(msg);
    }
  }

  protected openCreateDialog(): void {
    this.editingCourier.set(null);
    this.formError.set(null);
    this.formDialogOpen.set(true);
  }

  protected openEditDialog(courier: AdminCourierRecord): void {
    this.editingCourier.set(courier);
    this.formError.set(null);
    this.formDialogOpen.set(true);
  }

  protected closeFormDialog(): void {
    if (this.formSubmitting()) return;
    this.formDialogOpen.set(false);
    this.editingCourier.set(null);
    this.formError.set(null);
  }

  protected async handleFormSubmit(payload: AdminCourierPayload): Promise<void> {
    this.formSubmitting.set(true);
    this.formError.set(null);
    const target = this.editingCourier();
    try {
      if (target) {
        const updated = await this.api.updateAdminCourier(target.id, payload);
        this.couriers.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
        this.toast.success('Courier saved', `Updated courier ${updated.name}.`);
      } else {
        const created = await this.api.createAdminCourier(payload);
        this.couriers.update((list) => [...list, created].sort((a, b) => a.name.localeCompare(b.name)));
        this.toast.success('Courier created', `Registered courier ${created.name}.`);
      }
      this.formDialogOpen.set(false);
      this.editingCourier.set(null);
    } catch (err) {
      const msg = extractApiError(err, 'Unable to save courier.');
      this.formError.set(msg);
      this.toast.error('Save failed', msg);
    } finally {
      this.formSubmitting.set(false);
    }
  }

  protected async handleCourierStatusChange(
    courierId: number,
    status: AdminCourierStatus,
  ): Promise<void> {
    this.actionBusy.set(true);
    try {
      const updated = await this.api.updateAdminCourier(courierId, { status });
      this.couriers.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
      this.toast.success('Status updated', `${updated.name} marked ${this.formatStatus(status)}.`);
    } catch (err) {
      const msg = extractApiError(err, 'Failed to update courier status.');
      this.toast.error('Update failed', msg);
    } finally {
      this.actionBusy.set(false);
    }
  }

  protected setOrderCourierSelection(orderNumber: string, courierId: number): void {
    this.selectedCourierForOrder.update((map) => ({ ...map, [orderNumber]: courierId }));
  }

  protected async handleAssignOrder(
    courierId: number,
    orderNumber: string,
    stage: AssignShipmentStage,
  ): Promise<void> {
    this.actionBusy.set(true);
    try {
      const detail = await this.api.fetchAdminOrderDetail(orderNumber);
      const trackingNumber = detail.shipment?.trackingNumber || detail.trackingNumber;
      if (!trackingNumber) {
        this.toast.error(
          'Assignment blocked',
          `Order ${orderNumber} does not have a shipment tracking number yet.`,
        );
        return;
      }

      await this.api.assignShipmentCourier(trackingNumber, {
        courier_id: courierId,
        status: stage,
      });

      this.toast.success(
        'Courier assigned',
        `Shipment ${trackingNumber} assigned to courier #${courierId}.`,
      );
      await this.refreshAll();
    } catch (err) {
      const msg = extractApiError(err, `Failed to assign courier to order ${orderNumber}.`);
      this.toast.error('Dispatch failed', msg);
    } finally {
      this.actionBusy.set(false);
    }
  }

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

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }
}
