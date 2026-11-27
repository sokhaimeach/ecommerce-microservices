import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminOrderSummary } from '@ec/types';
import {
  LucideBattery,
  LucideCircleCheck,
  LucideCompass,
  LucideNavigation,
  LucidePhone,
  LucideX,
  LucideZap,
} from '@lucide/angular';

export interface CourierData {
  id: string;
  courierId: string;
  name: string;
  phone: string;
  vehicleType: 'SCOOTER' | 'VAN';
  plateNumber: string;
  batteryPercent: number;
  speedKmh: number;
  bearing: number;
  latitude: number;
  longitude: number;
  assignedOrderNumber?: string | null;
  assignedCustomer?: string;
  destinationAddress?: string;
}

@Component({
  selector: 'app-courier-telemetry-drawer',
  standalone: true,
  imports: [
    RouterLink,
    LucideX,
    LucideCompass,
    LucideBattery,
    LucideZap,
    LucidePhone,
    LucideNavigation,
    LucideCircleCheck,
  ],
  template: `
    @if (courier(); as c) {
      @let isAssigned = !!c.assignedOrderNumber;
      <aside
        aria-label="Courier telemetry drawer"
        class="absolute bottom-4 left-4 right-4 sm:bottom-auto sm:top-4 sm:left-auto sm:right-4 z-[500] w-auto sm:w-84 max-w-[calc(100vw-2rem)] bg-neutral-900/95 backdrop-blur-md rounded-2xl border border-neutral-700 shadow-2xl p-4 sm:p-5 text-white max-h-[85vh] overflow-y-auto"
      >
        <div class="flex items-center justify-between pb-3.5 border-b border-neutral-800">
          <div class="flex items-center gap-3">
            <span class="text-2xl leading-none" aria-hidden="true">
              {{ c.vehicleType === 'SCOOTER' ? '🛵' : '🚐' }}
            </span>
            <div>
              <div class="flex items-center gap-2">
                <h2 class="font-bold text-sm text-white font-mono">{{ c.courierId }}</h2>
                <span class="text-[10px] bg-neutral-800 text-neutral-300 px-1.5 py-0.5 rounded font-mono">
                  {{ c.plateNumber }}
                </span>
              </div>
              <p class="text-xs text-neutral-400 mt-0.5">{{ c.name }}</p>
            </div>
          </div>

          <button
            type="button"
            (click)="closed.emit()"
            class="text-neutral-400 hover:text-white p-1.5 rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
            aria-label="Close telemetry drawer"
          >
            <svg lucideX class="w-5 h-5" aria-hidden="true"></svg>
          </button>
        </div>

        <div class="grid grid-cols-2 gap-3 py-4 text-xs">
          <div class="bg-neutral-800/60 p-3 rounded-xl border border-neutral-700/60">
            <div class="flex items-center justify-between text-neutral-400 mb-1">
              <span class="text-[10px] uppercase font-semibold">Live Speed</span>
              <svg lucideNavigation class="w-3 h-3 text-neutral-400" aria-hidden="true"></svg>
            </div>
            <div class="flex items-baseline gap-1">
              <span class="text-xl font-bold font-mono text-emerald-400">{{ c.speedKmh }}</span>
              <span class="text-[10px] text-neutral-400 font-mono">km/h</span>
            </div>
          </div>

          <div class="bg-neutral-800/60 p-3 rounded-xl border border-neutral-700/60">
            <div class="flex items-center justify-between text-neutral-400 mb-1">
              <span class="text-[10px] uppercase font-semibold">Battery</span>
              <svg lucideBattery class="w-3.5 h-3.5 text-neutral-400" aria-hidden="true"></svg>
            </div>
            <div class="flex items-baseline gap-1">
              <span
                [class]="
                  'text-xl font-bold font-mono ' +
                  (c.batteryPercent >= 50
                    ? 'text-emerald-400'
                    : c.batteryPercent >= 20
                      ? 'text-amber-400'
                      : 'text-rose-400')
                "
              >
                {{ c.batteryPercent }}%
              </span>
            </div>
          </div>

          <div class="col-span-2 bg-neutral-800/60 p-3 rounded-xl border border-neutral-700/60 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <svg lucideCompass class="w-4 h-4 text-neutral-400" aria-hidden="true"></svg>
              <div>
                <span class="text-[10px] uppercase text-neutral-400 block font-semibold">
                  Compass Heading
                </span>
                <span class="font-mono text-xs text-neutral-200">{{ c.bearing }}° Vector</span>
              </div>
            </div>
            <div
              class="w-7 h-7 rounded-full bg-neutral-700 flex items-center justify-center text-xs font-bold text-white transition-transform"
              [style.transform]="'rotate(' + c.bearing + 'deg)'"
              aria-hidden="true"
            >
              ↑
            </div>
          </div>

          <div class="col-span-2 bg-neutral-800/60 p-3 rounded-xl border border-neutral-700/60 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <svg lucidePhone class="w-3.5 h-3.5 text-neutral-400" aria-hidden="true"></svg>
              <span class="font-mono text-xs text-neutral-300">{{ c.phone }}</span>
            </div>
            <span class="text-[10px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800/40">
              Shift Active
            </span>
          </div>
        </div>

        @if (isAssigned) {
          <div class="p-3.5 bg-blue-950/60 border border-blue-800/60 rounded-xl text-xs space-y-2">
            <div class="flex items-center justify-between text-blue-300 font-semibold">
              <div class="flex items-center gap-1.5">
                <svg lucideZap class="w-3.5 h-3.5 text-blue-400" aria-hidden="true"></svg>
                <span>Assigned Delivery</span>
              </div>
              <span class="font-mono">{{ c.assignedOrderNumber }}</span>
            </div>

            @if (c.assignedCustomer) {
              <p class="text-[11px] text-neutral-300">
                Recipient: <strong class="text-white">{{ c.assignedCustomer }}</strong>
              </p>
            }

            @if (c.destinationAddress) {
              <p class="text-[11px] text-neutral-400 truncate">To: {{ c.destinationAddress }}</p>
            }

            <div class="pt-2 border-t border-blue-900/60 flex items-center justify-between">
              <a
                [routerLink]="['/orders', c.assignedOrderNumber]"
                class="text-blue-400 hover:text-blue-300 text-[11px] font-semibold underline"
              >
                View Order Details →
              </a>

              <button
                type="button"
                (click)="markDelivered.emit(c.assignedOrderNumber!)"
                class="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[11px] font-semibold transition cursor-pointer"
              >
                <svg lucideCircleCheck class="w-3 h-3" aria-hidden="true"></svg>
                <span>Mark Delivered</span>
              </button>
            </div>
          </div>
        } @else {
          <div class="space-y-3">
            <div class="p-3 bg-neutral-800/40 border border-neutral-700/40 rounded-xl text-xs text-neutral-400 text-center">
              Currently available for new dispatch
            </div>

            @if (pendingOrders().length > 0) {
              <div class="space-y-1.5">
                <span class="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block">
                  Assign Pending Order
                </span>
                <div class="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                  @for (po of pendingOrders().slice(0, 5); track po.order_number || po.orderNumber || po.id) {
                    @let num = po.order_number || po.orderNumber || po.id;
                    @let cust = po.customer_name || po.customerName || 'Customer';
                    <div class="p-2 bg-neutral-800/80 hover:bg-neutral-800 border border-neutral-700/60 rounded-lg flex items-center justify-between text-xs transition">
                      <div>
                        <div class="font-mono font-semibold text-white">{{ num }}</div>
                        <div class="text-[10px] text-neutral-400">{{ cust }}</div>
                      </div>
                      <button
                        type="button"
                        (click)="assignOrder.emit({ courierId: c.courierId, orderNumber: num })"
                        class="px-2 py-1 bg-[#944434] hover:bg-[#7E3729] text-white rounded text-[10px] font-semibold transition cursor-pointer"
                      >
                        Dispatch
                      </button>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        }

        <div class="mt-4 pt-3 border-t border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
          <span class="flex items-center gap-1.5">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            Telemetric Feed Online
          </span>
          <button
            type="button"
            (click)="closed.emit()"
            class="text-neutral-400 hover:text-white font-medium cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      </aside>
    }
  `,
})
export class CourierTelemetryDrawerComponent {
  readonly courier = input<CourierData | null>(null);
  readonly pendingOrders = input<AdminOrderSummary[]>([]);

  readonly closed = output<void>();
  readonly assignOrder = output<{ courierId: string; orderNumber: string }>();
  readonly markDelivered = output<string>();
}
