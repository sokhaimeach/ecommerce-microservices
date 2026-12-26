import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ThemeService } from '@ec/ui';
import type * as LeafletTypes from 'leaflet';
import { AdminCourierRecord } from '../../core/services/admin-api.service';

const PHNOM_PENH_HUB: [number, number] = [11.5761, 104.8988];

const LIGHT_TILE_URL = 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
const DARK_TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Component({
  selector: 'app-fleet-dispatch-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative h-[420px] w-full overflow-hidden rounded-[var(--ec-radius-md)] border border-[var(--ec-border-subtle)] bg-[var(--ec-bg-subtle)] sm:h-[460px]"
    >
      <div #mapContainer class="h-full w-full" aria-label="Phnom Penh courier dispatch map"></div>

      <div
        class="absolute left-3 top-3 z-[450] min-w-52 rounded-[var(--ec-radius-md)] border border-[var(--ec-border-strong)] bg-[var(--ec-bg-surface)]/95 p-3.5 text-[var(--ec-text-primary)] shadow-md backdrop-blur-sm"
      >
        <div class="mb-1 flex items-center justify-between gap-3">
          <span
            class="text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ec-text-muted)]"
          >
            Phnom Penh Hub
          </span>
          <span
            class="ec-tabular-nums rounded-[var(--ec-radius-sm)] bg-[var(--ec-bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ec-text-secondary)]"
          >
            {{ gpsCouriersCount() }} GPS live
          </span>
        </div>

        <div class="ec-tabular-nums text-xl font-bold tracking-tight">
          {{ activeCouriersCount() }}
          <span class="text-xs font-normal text-[var(--ec-text-secondary)]">active couriers</span>
        </div>

        <div
          class="mt-2 flex items-center justify-between border-t border-[var(--ec-border-subtle)] pt-2 text-[11px] text-[var(--ec-text-secondary)]"
        >
          <span>Toul Kork Dispatch</span>
          <button
            type="button"
            (click)="handleResetView()"
            class="cursor-pointer font-semibold text-[var(--ec-accent-primary)] hover:underline"
          >
            Reset view
          </button>
        </div>
      </div>
    </div>
  `,
})
export class FleetDispatchMapComponent implements AfterViewInit, OnDestroy {
  private readonly theme = inject(ThemeService);

  readonly couriers = input.required<AdminCourierRecord[]>();
  readonly selectedCourierId = input<number | null>(null);
  readonly selectCourier = output<number>();

  private readonly mapContainerRef = viewChild<ElementRef<HTMLDivElement>>('mapContainer');
  private readonly mapReady = signal(false);

  protected readonly activeCouriersCount = computed(
    () => this.couriers().filter((c) => c.isActive).length,
  );
  protected readonly gpsCouriersCount = computed(
    () => this.couriers().filter((c) => c.currentLat !== null && c.currentLng !== null).length,
  );

  private leaflet: typeof LeafletTypes | null = null;
  private map: LeafletTypes.Map | null = null;
  private tileLayer: LeafletTypes.TileLayer | null = null;
  private markers = new Map<number, LeafletTypes.Marker>();
  private routePolyline: LeafletTypes.Polyline | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const ready = this.mapReady();
      const resolvedTheme = this.theme.resolvedTheme();
      if (!ready || !this.map || !this.leaflet) return;
      this.syncTileLayer(resolvedTheme);
    });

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

    try {
      const Lmod = await import('leaflet');
      const L = (Lmod.default ?? Lmod) as typeof LeafletTypes;
      this.leaflet = L;

      const map = L.map(container, {
        center: PHNOM_PENH_HUB,
        zoom: 13,
        zoomControl: true,
        attributionControl: false,
      });

      const hubIcon = L.divIcon({
        className: 'ec-hub-pin',
        html: `
          <div style="display:inline-flex;align-items:center;gap:6px;background:#1C1917;color:#FAFAF9;padding:4px 10px;border-radius:9999px;border:2px solid #944434;font-family:sans-serif;font-size:11px;font-weight:700;white-space:nowrap;box-shadow:0 4px 10px rgba(0,0,0,0.3);">
            <span>Toul Kork Hub</span>
          </div>
        `,
        iconSize: [112, 28],
        iconAnchor: [56, 14],
      });
      L.marker(PHNOM_PENH_HUB, { icon: hubIcon }).addTo(map);

      this.map = map;
      this.mapReady.set(true);

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => map.invalidateSize());
        this.resizeObserver.observe(container);
      }
    } catch {
      // Headless/jsdom test environments without full canvas/layout support
    }
  }

  private syncTileLayer(resolvedTheme: 'light' | 'dark'): void {
    const L = this.leaflet;
    const map = this.map;
    if (!L || !map) return;

    const url = resolvedTheme === 'dark' ? DARK_TILE_URL : LIGHT_TILE_URL;
    if (this.tileLayer) {
      this.tileLayer.remove();
    }
    this.tileLayer = L.tileLayer(url, { maxZoom: 19 }).addTo(map);
  }

  private syncMarkersAndRoute(
    couriers: AdminCourierRecord[],
    selectedCourierId: number | null,
  ): void {
    const L = this.leaflet;
    const map = this.map;
    if (!L || !map) return;

    const seen = new Set<number>();

    for (const c of couriers) {
      if (c.currentLat === null || c.currentLng === null) continue;
      seen.add(c.id);

      const isSelected = c.id === selectedCourierId;
      const bg = isSelected
        ? '#944434'
        : c.status === 'ON_DELIVERY'
          ? '#2563EB'
          : c.status === 'AVAILABLE'
            ? '#15803D'
            : '#57534E';

      const safeLabel = escapeHtml(c.name.split(/\s+/)[0] || `#${c.id}`);
      const icon = L.divIcon({
        className: `ec-courier-pin-${c.id}`,
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="background:${bg};color:#FFFFFF;padding:3px 8px;border-radius:6px;border:2px solid #FFFFFF;font-size:11px;font-weight:700;font-family:sans-serif;box-shadow:0 3px 8px rgba(0,0,0,0.35);white-space:nowrap;">
              ${safeLabel}
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #FFFFFF;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [84, 34],
        iconAnchor: [42, 34],
      });

      const existing = this.markers.get(c.id);
      if (existing) {
        existing.setLatLng([c.currentLat, c.currentLng]);
        existing.setIcon(icon);
      } else {
        const marker = L.marker([c.currentLat, c.currentLng], { icon }).addTo(map);
        marker.on('click', () => this.selectCourier.emit(c.id));
        this.markers.set(c.id, marker);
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

    if (selectedCourierId !== null) {
      const active = couriers.find((c) => c.id === selectedCourierId);
      if (active && active.currentLat !== null && active.currentLng !== null) {
        this.routePolyline = L.polyline(
          [PHNOM_PENH_HUB, [active.currentLat, active.currentLng]],
          { color: '#944434', weight: 3, opacity: 0.85, dashArray: '6, 8' },
        ).addTo(map);
        map.panTo([active.currentLat, active.currentLng], { animate: true });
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
