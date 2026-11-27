import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type * as LeafletTypes from 'leaflet';
import { CourierData } from './courier-telemetry-drawer';

const PHNOM_PENH_HUB: [number, number] = [11.568, 104.918];

@Component({
  selector: 'app-fleet-dispatch-map',
  standalone: true,
  template: `
    <div class="relative w-full h-[calc(100vh-14rem)] min-h-[520px] rounded-2xl overflow-hidden border border-neutral-800 shadow-2xl bg-neutral-950">
      <div #mapContainer class="w-full h-full"></div>

      <div class="absolute top-4 left-4 z-[450] bg-neutral-900/90 backdrop-blur-md p-4 rounded-xl border border-neutral-700 shadow-2xl text-white min-w-52">
        <div class="flex items-center justify-between gap-3 mb-1">
          <span class="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            Dispatch Fleet
          </span>
          <span class="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            LIVE
          </span>
        </div>
        <div class="text-2xl font-bold font-mono tracking-tight">
          {{ couriers().length }}
          <span class="text-xs font-normal text-neutral-400">Couriers Active</span>
        </div>
        <div class="text-xs text-neutral-400 mt-2 flex items-center justify-between border-t border-neutral-800 pt-2">
          <span>Phnom Penh Hub</span>
          <button
            type="button"
            (click)="handleResetView()"
            class="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer underline text-[11px]"
          >
            Reset View
          </button>
        </div>
      </div>
    </div>
  `,
})
export class FleetDispatchMapComponent implements AfterViewInit, OnDestroy {
  readonly couriers = input.required<CourierData[]>();
  readonly selectedCourierId = input<string | null>(null);
  readonly selectCourier = output<string>();

  private readonly mapContainerRef = viewChild<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly mapReady = signal(false);

  private leaflet: typeof LeafletTypes | null = null;
  private map: LeafletTypes.Map | null = null;
  private markers = new Map<string, LeafletTypes.Marker>();
  private routePolyline: LeafletTypes.Polyline | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const ready = this.mapReady();
      const list = this.couriers();
      const selectedId = this.selectedCourierId();
      if (!ready || !this.map || !this.leaflet) return;
      this.syncMarkersAndRoute(list, selectedId);
    });
  }

  async ngAfterViewInit(): Promise<void> {
    if (typeof window === 'undefined') return;
    const container = this.mapContainerRef()?.nativeElement;
    if (!container) return;

    const Lmod = await import('leaflet');
    const L = (Lmod.default ?? Lmod) as typeof LeafletTypes;
    this.leaflet = L;

    const map = L.map(container, {
      center: PHNOM_PENH_HUB,
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
    }).addTo(map);

    const hubIcon = L.divIcon({
      className: 'custom-hub-pin',
      html: `
        <div style="display:flex;align-items:center;gap:6px;background:#111111;color:#fff;padding:4px 10px;border-radius:9999px;border:2px solid #944434;font-family:sans-serif;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.4);">
          <span>🏢 Central Hub</span>
        </div>
      `,
      iconSize: [110, 28],
      iconAnchor: [55, 14],
    });
    L.marker(PHNOM_PENH_HUB, { icon: hubIcon }).addTo(map);

    this.map = map;
    this.mapReady.set(true);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => map.invalidateSize());
      this.resizeObserver.observe(container);
    }
  }

  private syncMarkersAndRoute(
    couriers: CourierData[],
    selectedCourierId: string | null,
  ): void {
    const L = this.leaflet;
    const map = this.map;
    if (!L || !map) return;

    const seen = new Set<string>();

    for (const c of couriers) {
      seen.add(c.courierId);
      const isSelected = c.courierId === selectedCourierId;
      const isBusy = Boolean(c.assignedOrderNumber);
      const bg = isSelected ? '#944434' : isBusy ? '#2563EB' : '#059669';
      const iconEmoji = c.vehicleType === 'SCOOTER' ? '🛵' : '🚐';

      const icon = L.divIcon({
        className: `custom-courier-${c.courierId}`,
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="background:${bg};color:#fff;padding:3px 7px;border-radius:8px;border:2px solid #fff;font-size:11px;font-weight:700;font-family:monospace;box-shadow:0 4px 10px rgba(0,0,0,0.45);display:flex;align-items:center;gap:4px;">
              <span>${iconEmoji}</span>
              <span>${c.courierId}</span>
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #fff;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [72, 42],
        iconAnchor: [36, 40],
      });

      const existing = this.markers.get(c.courierId);
      if (existing) {
        existing.setLatLng([c.latitude, c.longitude]);
        existing.setIcon(icon);
      } else {
        const marker = L.marker([c.latitude, c.longitude], { icon }).addTo(map);
        marker.on('click', () => this.selectCourier.emit(c.courierId));
        this.markers.set(c.courierId, marker);
      }
    }

    for (const [id, marker] of this.markers.entries()) {
      if (!seen.has(id)) {
        marker.remove();
        this.markers.delete(id);
      }
    }

    if (this.routePolyline) {
      this.routePolyline.remove();
      this.routePolyline = null;
    }

    if (selectedCourierId) {
      const active = couriers.find((c) => c.courierId === selectedCourierId);
      if (active) {
        this.routePolyline = L.polyline(
          [PHNOM_PENH_HUB, [active.latitude, active.longitude]],
          { color: '#944434', weight: 3, opacity: 0.8, dashArray: '6, 8' },
        ).addTo(map);
      }
    }
  }

  protected handleResetView(): void {
    this.map?.setView(PHNOM_PENH_HUB, 13, { animate: true });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}
