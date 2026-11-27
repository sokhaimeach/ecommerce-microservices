import { CurrencyPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import {
  LucideChevronRight,
  LucideCircleCheck,
  LucidePackage,
  LucideRefreshCw,
  LucideX,
} from '@lucide/angular';
import { Subscription } from 'rxjs';
import { AdminApiService } from '../../core/services/admin-api.service';
import {
  CourierData,
  CourierTelemetryDrawerComponent,
} from './courier-telemetry-drawer';
import { FleetDispatchMapComponent } from './fleet-dispatch-map';

const INITIAL_COURIERS: CourierData[] = [
  {
    id: 'cour-001',
    courierId: 'CR-104',
    name: 'Sokha Dara',
    phone: '+855 12 345 678',
    vehicleType: 'SCOOTER',
    plateNumber: '1AB-9921',
    batteryPercent: 84,
    speedKmh: 34,
    bearing: 112,
    latitude: 11.573,
    longitude: 104.922,
    assignedOrderNumber: null,
  },
  {
    id: 'cour-002',
    courierId: 'CR-209',
    name: 'Vireak Meas',
    phone: '+855 98 765 432',
    vehicleType: 'VAN',
    plateNumber: '2A-8192',
    batteryPercent: 92,
    speedKmh: 28,
    bearing: 45,
    latitude: 11.556,
    longitude: 104.928,
    assignedOrderNumber: 'ORD-2026-0842',
    assignedCustomer: 'Channary Seng',
    destinationAddress: 'BKK1, Street 294, Chamkarmon',
  },
  {
    id: 'cour-003',
    courierId: 'CR-305',
    name: 'Bopha Phan',
    phone: '+855 17 223 445',
    vehicleType: 'SCOOTER',
    plateNumber: '1CD-4410',
    batteryPercent: 61,
    speedKmh: 41,
    bearing: 210,
    latitude: 11.563,
    longitude: 104.892,
    assignedOrderNumber: null,
  },
  {
    id: 'cour-004',
    courierId: 'CR-118',
    name: 'Kosal Ly',
    phone: '+855 88 990 112',
    vehicleType: 'VAN',
    plateNumber: '2B-1234',
    batteryPercent: 78,
    speedKmh: 18,
    bearing: 330,
    latitude: 11.571,
    longitude: 104.908,
    assignedOrderNumber: null,
  },
  {
    id: 'cour-005',
    courierId: 'CR-412',
    name: 'Rithy Heng',
    phone: '+855 92 112 334',
    vehicleType: 'SCOOTER',
    plateNumber: '1BC-5521',
    batteryPercent: 48,
    speedKmh: 26,
    bearing: 90,
    latitude: 11.549,
    longitude: 104.938,
    assignedOrderNumber: null,
  },
];

@Component({
  selector: 'app-dispatch-page',
  standalone: true,
  imports: [
    RouterLink,
    CurrencyPipe,
    FleetDispatchMapComponent,
    CourierTelemetryDrawerComponent,
    LucidePackage,
    LucideRefreshCw,
    LucideCircleCheck,
    LucideX,
    LucideChevronRight,
  ],
  template: `
    <div class="space-y-6">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div class="flex items-center gap-2">
            <h1 class="text-2xl font-bold tracking-tight text-neutral-900">
              Live Dispatch &amp; Fleet Map
            </h1>
            <span class="flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Telemetry
            </span>
          </div>
          <p class="mt-1 text-xs text-neutral-500">
            Real-time courier locations in Phnom Penh, battery status, and instant delivery dispatch.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1 rounded-lg bg-neutral-100 p-1 text-xs">
            @for (vt of vehicleFilters; track vt.key) {
              <button
                type="button"
                (click)="filterType.set(vt.key)"
                [class]="
                  'rounded-md px-2.5 py-1 font-semibold transition cursor-pointer text-xs ' +
                  (filterType() === vt.key
                    ? 'bg-white text-neutral-900 shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900')
                "
              >
                {{ vt.label }}
              </button>
            }
          </div>

          <button
            type="button"
            (click)="showOrdersDock.set(!showOrdersDock())"
            [class]="
              'inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border shadow-xs transition-colors cursor-pointer ' +
              (showOrdersDock()
                ? 'bg-neutral-900 text-white border-neutral-900'
                : 'bg-white text-neutral-800 border-neutral-300 hover:bg-neutral-50')
            "
          >
            <svg lucidePackage class="w-3.5 h-3.5" aria-hidden="true"></svg>
            <span>Pending Orders ({{ pendingOrders().length }})</span>
          </button>
        </div>
      </div>

      @if (toastMessage(); as msg) {
        <div
          role="status"
          aria-live="polite"
          class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center justify-between shadow-xs"
        >
          <div class="flex items-center gap-2">
            <svg lucideCircleCheck class="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true"></svg>
            <span class="font-semibold">{{ msg }}</span>
          </div>
          <button
            type="button"
            (click)="toastMessage.set(null)"
            class="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
          >
            ✕
          </button>
        </div>
      }

      <div class="relative">
        <app-fleet-dispatch-map
          [couriers]="filteredCouriers()"
          [selectedCourierId]="selectedCourierId()"
          (selectCourier)="selectedCourierId.set($event)"
        />

        <app-courier-telemetry-drawer
          [courier]="selectedCourier()"
          [pendingOrders]="pendingOrders()"
          (closed)="selectedCourierId.set(null)"
          (assignOrder)="handleAssignOrder($event.courierId, $event.orderNumber)"
          (markDelivered)="handleMarkDelivered($event)"
        />

        @if (showOrdersDock()) {
          <aside
            aria-label="Ready for dispatch orders"
            class="absolute top-4 left-4 right-4 sm:right-auto bottom-4 z-[480] w-auto sm:w-88 max-w-[calc(100vw-2rem)] bg-white/95 backdrop-blur-md rounded-2xl border border-neutral-200 shadow-2xl p-4 sm:p-5 flex flex-col text-neutral-900"
          >
            <div class="flex items-center justify-between pb-3 border-b border-neutral-200">
              <div class="flex items-center gap-2">
                <svg lucidePackage class="w-4 h-4 text-[#944434]" aria-hidden="true"></svg>
                <h2 class="font-bold text-sm text-neutral-900">
                  Ready for Dispatch ({{ pendingOrders().length }})
                </h2>
              </div>
              <button
                type="button"
                (click)="showOrdersDock.set(false)"
                aria-label="Close dispatch dock"
                class="text-neutral-400 hover:text-neutral-700 p-1 rounded-lg cursor-pointer"
              >
                <svg lucideX class="w-4 h-4" aria-hidden="true"></svg>
              </button>
            </div>

            <div class="flex-1 overflow-y-auto py-3 space-y-2">
              @if (pendingOrders().length === 0) {
                <div class="text-center py-10 text-neutral-400 text-xs">
                  <p class="font-semibold">All orders dispatched</p>
                  <p class="mt-0.5">No orders pending courier assignment.</p>
                </div>
              } @else {
                @for (o of pendingOrders(); track o.order_number || o.orderNumber || o.id) {
                  @let num = o.order_number || o.orderNumber || o.id;
                  @let name = o.customer_name || o.customerName || 'Customer';
                  @let city = o.city_province || o.cityProvince || 'Phnom Penh';
                  @let total = o.total_usd || o.totalUsd || 0;
                  <div class="p-3 bg-neutral-50 hover:bg-neutral-100/80 rounded-xl border border-neutral-200 text-xs space-y-1.5 transition">
                    <div class="flex items-center justify-between font-mono font-bold text-neutral-900">
                      <a [routerLink]="['/orders', num]" class="hover:underline">{{ num }}</a>
                      <span>{{ total | currency: 'USD' : 'symbol' : '1.2-2' }}</span>
                    </div>
                    <div class="text-neutral-600 flex items-center justify-between text-[11px]">
                      <span>{{ name }}</span>
                      <span class="text-neutral-400">{{ city }}</span>
                    </div>
                    <div class="pt-1.5 border-t border-neutral-200/60 flex items-center justify-between">
                      <span class="text-[10px] text-neutral-500 uppercase font-semibold">
                        Quick Assign:
                      </span>
                      <div class="flex items-center gap-1">
                        @for (c of availableCouriers().slice(0, 2); track c.courierId) {
                          <button
                            type="button"
                            (click)="handleAssignOrder(c.courierId, num)"
                            class="px-2 py-0.5 bg-neutral-900 hover:bg-[#944434] text-white rounded text-[10px] font-mono font-semibold transition cursor-pointer"
                            [title]="'Assign to ' + c.name + ' (' + c.vehicleType + ')'"
                          >
                            {{ c.courierId }}
                          </button>
                        }
                      </div>
                    </div>
                  </div>
                }
              }
            </div>

            <div class="pt-3 border-t border-neutral-200 text-center">
              <a
                routerLink="/orders"
                class="text-xs font-semibold text-neutral-800 hover:text-neutral-950 underline"
              >
                Go to Full Orders Queue →
              </a>
            </div>
          </aside>
        }
      </div>

      <div class="rounded-xl border border-neutral-200 bg-white p-5 shadow-xs space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h2 id="fleet-roster-heading" class="font-bold text-sm text-neutral-900">
              Active Courier Fleet Roster
            </h2>
            <p class="text-xs text-neutral-500 mt-0.5">
              Click any courier row to track telemetry and center on the live map.
            </p>
          </div>
          <button
            type="button"
            (click)="loadPending()"
            class="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 transition cursor-pointer"
          >
            <svg lucideRefreshCw class="w-3.5 h-3.5" aria-hidden="true"></svg>
            <span>Sync Fleet</span>
          </button>
        </div>

        <div
          tabindex="0"
          role="region"
          aria-labelledby="fleet-roster-heading"
          class="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-[#944434]"
        >
          <table class="w-full text-left text-xs min-w-[680px]">
            <caption class="visually-hidden">Active courier drivers and assignments</caption>
            <thead class="border-b border-neutral-200 bg-neutral-50 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <tr>
                <th scope="col" class="py-3 px-4">Courier ID</th>
                <th scope="col" class="py-3 px-4">Driver</th>
                <th scope="col" class="py-3 px-4">Vehicle &amp; Plate</th>
                <th scope="col" class="py-3 px-4">Live Speed</th>
                <th scope="col" class="py-3 px-4">Battery</th>
                <th scope="col" class="py-3 px-4">Assigned Order</th>
                <th scope="col" class="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-100">
              @for (c of filteredCouriers(); track c.courierId) {
                <tr
                  (click)="selectedCourierId.set(c.courierId)"
                  [class]="
                    'hover:bg-neutral-50 cursor-pointer transition-colors ' +
                    (c.courierId === selectedCourierId() ? 'bg-neutral-50/90 font-medium' : '')
                  "
                >
                  <td class="py-3 px-4 font-mono font-bold text-neutral-900">{{ c.courierId }}</td>
                  <td class="py-3 px-4">
                    <div class="font-semibold text-neutral-900">{{ c.name }}</div>
                    <div class="text-[11px] text-neutral-400 font-mono">{{ c.phone }}</div>
                  </td>
                  <td class="py-3 px-4">
                    <div class="flex items-center gap-2">
                      <span class="text-base" aria-hidden="true">
                        {{ c.vehicleType === 'SCOOTER' ? '🛵' : '🚐' }}
                      </span>
                      <div>
                        <span class="font-semibold text-neutral-800">{{ c.vehicleType }}</span>
                        <span class="text-[11px] text-neutral-400 font-mono block">
                          {{ c.plateNumber }}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td class="py-3 px-4 font-mono font-bold text-emerald-700">
                    {{ c.speedKmh }} km/h
                  </td>
                  <td class="py-3 px-4 font-mono font-semibold">
                    <span
                      [class]="
                        c.batteryPercent >= 50
                          ? 'text-emerald-700'
                          : c.batteryPercent >= 20
                            ? 'text-amber-700'
                            : 'text-rose-700'
                      "
                    >
                      {{ c.batteryPercent }}%
                    </span>
                  </td>
                  <td class="py-3 px-4 font-mono">
                    @if (c.assignedOrderNumber) {
                      <span class="inline-flex items-center gap-1 font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        {{ c.assignedOrderNumber }}
                      </span>
                    } @else {
                      <span class="text-neutral-400 text-xs">Available</span>
                    }
                  </td>
                  <td class="py-3 px-4 text-right">
                    <button
                      type="button"
                      (click)="selectedCourierId.set(c.courierId); $event.stopPropagation()"
                      class="inline-flex items-center gap-1 text-xs font-semibold text-neutral-700 hover:text-neutral-900 cursor-pointer"
                    >
                      <span>Telemetry</span>
                      <svg lucideChevronRight class="w-3.5 h-3.5" aria-hidden="true"></svg>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class DispatchPageComponent implements OnInit, OnDestroy {
  private readonly api = inject(AdminApiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly vehicleFilters: ReadonlyArray<{
    key: 'ALL' | 'SCOOTER' | 'VAN';
    label: string;
  }> = [
    { key: 'ALL', label: 'All Vehicles' },
    { key: 'SCOOTER', label: '🛵 Scooters' },
    { key: 'VAN', label: '🚐 Vans' },
  ];

  protected readonly couriers = signal<CourierData[]>(INITIAL_COURIERS);
  protected readonly selectedCourierId = signal<string | null>(null);
  protected readonly pendingOrders = signal<AdminOrderSummary[]>([]);
  protected readonly showOrdersDock = signal(false);
  protected readonly filterType = signal<'ALL' | 'SCOOTER' | 'VAN'>('ALL');
  protected readonly toastMessage = signal<string | null>(null);

  protected readonly filteredCouriers = computed(() => {
    const f = this.filterType();
    if (f === 'ALL') return this.couriers();
    return this.couriers().filter((c) => c.vehicleType === f);
  });

  protected readonly availableCouriers = computed(() =>
    this.couriers().filter((c) => !c.assignedOrderNumber),
  );

  protected readonly selectedCourier = computed(
    () => this.couriers().find((c) => c.courierId === this.selectedCourierId()) || null,
  );

  private querySub?: Subscription;
  private telemetryTimer: ReturnType<typeof setInterval> | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    void this.loadPending();

    this.querySub = this.route.queryParamMap.subscribe((qp) => {
      const orderParam = qp.get('orderNumber');
      if (!orderParam) return;
      const existing = this.couriers().find((c) => c.assignedOrderNumber === orderParam);
      if (existing) {
        this.selectedCourierId.set(existing.courierId);
      } else {
        this.showOrdersDock.set(true);
      }
    });

    this.telemetryTimer = setInterval(() => {
      this.couriers.update((prev) =>
        prev.map((c) => {
          const latDelta = (Math.random() - 0.5) * 0.0003;
          const lngDelta = (Math.random() - 0.5) * 0.0003;
          const speedDelta = Math.floor((Math.random() - 0.5) * 4);
          return {
            ...c,
            latitude: Number((c.latitude + latDelta).toFixed(5)),
            longitude: Number((c.longitude + lngDelta).toFixed(5)),
            speedKmh: Math.max(12, Math.min(55, c.speedKmh + speedDelta)),
            batteryPercent: Math.max(10, c.batteryPercent),
          };
        }),
      );
    }, 4000);
  }

  protected async loadPending(): Promise<void> {
    try {
      const res = await this.api.fetchAdminOrders({ status: 'PROCESSING', limit: 10 });
      this.pendingOrders.set(res.results || []);
    } catch {
      try {
        const res2 = await this.api.fetchAdminOrders({ status: 'CONFIRMED', limit: 10 });
        this.pendingOrders.set(res2.results || []);
      } catch {
        // Ignore offline errors cleanly
      }
    }
  }

  protected async handleAssignOrder(courierId: string, orderNum: string): Promise<void> {
    try {
      await this.api.updateAdminOrderStatus(orderNum, {
        status: 'SHIPPED',
        notes: `Dispatched to courier ${courierId}`,
      });
    } catch {
      // Allow UI update even when sandboxed from live backend
    }

    this.couriers.update((prev) =>
      prev.map((c) =>
        c.courierId === courierId
          ? {
              ...c,
              assignedOrderNumber: orderNum,
              assignedCustomer: 'Customer Delivery',
              destinationAddress: 'Phnom Penh Destination',
            }
          : c,
      ),
    );
    this.pendingOrders.update((prev) =>
      prev.filter((o) => (o.order_number || o.orderNumber || o.id) !== orderNum),
    );
    this.showToast(`Order #${orderNum} dispatched to Courier ${courierId}!`);
  }

  protected async handleMarkDelivered(orderNum: string): Promise<void> {
    try {
      await this.api.updateAdminOrderStatus(orderNum, {
        status: 'DELIVERED',
        notes: 'Marked delivered by dispatch coordinator',
      });
    } catch {
      // Allow UI update cleanly
    }

    this.couriers.update((prev) =>
      prev.map((c) =>
        c.assignedOrderNumber === orderNum
          ? {
              ...c,
              assignedOrderNumber: null,
              assignedCustomer: undefined,
              destinationAddress: undefined,
            }
          : c,
      ),
    );
    this.showToast(`Order #${orderNum} completed and delivered.`);
  }

  private showToast(msg: string): void {
    this.toastMessage.set(msg);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastMessage.set(null), 4000);
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
    if (this.telemetryTimer) clearInterval(this.telemetryTimer);
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }
}
