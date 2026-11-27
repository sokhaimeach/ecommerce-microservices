import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { DeliveryShipment } from '@ec/types';
import type * as LeafletTypes from 'leaflet';
import { ApiService } from '../../../core/services/api.service';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Component({
  selector: 'app-delivery-map-view',
  standalone: true,
  template: `
    <div
      [class]="
        'relative overflow-hidden rounded-md border border-border bg-canvas ' + extraClass()
      "
    >
      <div #mapContainer [style.height]="height()" style="width: 100%"></div>

      <div class="absolute top-3 left-3 right-3 z-[1000] flex flex-wrap items-center justify-between gap-2 rounded border border-border/80 bg-paper/95 px-3.5 py-2 text-xs shadow-md backdrop-blur-sm">
        <div class="flex items-center gap-2">
          <span class="flex h-2 w-2 rounded-full bg-sky-500 animate-ping" aria-hidden="true"></span>
          <span class="font-semibold text-ink">
            {{
              shipment().status === 'OUT_FOR_DELIVERY'
                ? 'Rider En Route'
                : shipment().status === 'DELIVERED'
                  ? 'Delivered'
                  : 'Packaging & Staging'
            }}
          </span>
          <span class="text-ink-soft" aria-hidden="true">•</span>
          <span class="text-ink-soft truncate max-w-[200px]">
            {{ shipment().destinationCity }}
          </span>
        </div>

        <div class="flex items-center gap-3 tabular-nums font-medium text-ink">
          @if (routeDistanceKm() !== null) {
            <span>
              Distance: <strong>{{ formatKm(routeDistanceKm()!) }}</strong>
            </span>
          }
          @if (estimatedMins() !== null && shipment().status !== 'DELIVERED') {
            <span class="rounded bg-sky-500/10 px-2 py-0.5 text-sky-700 text-[11px] font-semibold">
              ≈ {{ estimatedMins() }} mins away
            </span>
          }
          @if (isRouting()) {
            <span class="text-[10px] text-ink-soft animate-pulse">Calculating roads...</span>
          }
        </div>
      </div>
    </div>
  `,
})
export class DeliveryMapViewComponent implements AfterViewInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly containerRef = viewChild<ElementRef<HTMLDivElement>>('mapContainer');

  readonly shipment = input.required<DeliveryShipment>();
  readonly height = input('380px');
  readonly extraClass = input('');

  protected readonly routeDistanceKm = signal<number | null>(null);
  protected readonly estimatedMins = signal<number | null>(null);
  protected readonly isRouting = signal(false);

  private L: typeof LeafletTypes | null = null;
  private map: LeafletTypes.Map | null = null;
  private riderMarker: LeafletTypes.Marker | null = null;
  private routeLine: LeafletTypes.Polyline | null = null;
  private arrows: LeafletTypes.Marker[] = [];
  private destroyed = false;
  private lastRouteKey = '';

  constructor() {
    effect(() => {
      const s = this.shipment();
      if (!this.map || !this.L) return;

      if (this.riderMarker && s.currentLat && s.currentLng) {
        this.riderMarker.setLatLng([s.currentLat, s.currentLng]);
      }

      const originLat = s.originLat || 11.5761;
      const originLng = s.originLng || 104.8988;
      const destLat = s.destLat || 11.5564;
      const destLng = s.destLng || 104.9282;
      const startLat = s.currentLat || originLat;
      const startLng = s.currentLng || originLng;
      const routeKey = `${startLat},${startLng}->${destLat},${destLng}`;

      if (routeKey !== this.lastRouteKey) {
        this.lastRouteKey = routeKey;
        void this.loadRoute(startLat, startLng, destLat, destLng, originLat, originLng);
      }
    });
  }

  async ngAfterViewInit(): Promise<void> {
    const el = this.containerRef()?.nativeElement;
    if (!el) return;

    const LModule = await import('leaflet');
    const L = (LModule.default ?? LModule) as typeof LeafletTypes;
    if (this.destroyed) return;
    this.L = L;

    const s = this.shipment();
    const originLat = s.originLat || 11.5761;
    const originLng = s.originLng || 104.8988;
    const destLat = s.destLat || 11.5564;
    const destLng = s.destLng || 104.9282;
    const currentLat = s.currentLat || originLat;
    const currentLng = s.currentLng || originLng;

    const map = L.map(el, {
      center: [currentLat, currentLng],
      zoom: 13,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 20,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

    const originHubIcon = L.divIcon({
      className: '',
      html: `<div style="width:26px;height:26px;border-radius:50%;background:#059669;border:3px solid white;box-shadow:0 2px 8px rgba(5,150,105,0.6);display:flex;align-items:center;justify-content:center;color:white;font-size:11px;font-weight:bold;">🏢</div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

    const customerDestIcon = L.divIcon({
      className: '',
      html: `<div style="width:28px;height:38px;position:relative;"><svg width="28" height="38" viewBox="0 0 28 38" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 6px rgba(0,0,0,0.3));"><path d="M14 0C6.268 0 0 6.268 0 14C0 24.5 14 38 14 38C14 38 28 24.5 28 14C28 6.268 21.732 0 14 0Z" fill="#DC2626"/><circle cx="14" cy="14" r="6" fill="white"/><circle cx="14" cy="14" r="3" fill="#DC2626"/></svg></div>`,
      iconSize: [28, 38],
      iconAnchor: [14, 38],
    });

    L.marker([originLat, originLng], { icon: originHubIcon })
      .bindPopup('<b>Clothes Central Hub</b><br>Toul Kork, Phnom Penh')
      .addTo(map);

    L.marker([destLat, destLng], { icon: customerDestIcon })
      .bindPopup(`<b>Delivery Destination</b><br>${s.destinationAddress || s.destinationCity}`)
      .addTo(map);

    const rider = L.marker([currentLat, currentLng], {
      icon: this.makeRiderIcon(L, s.status === 'OUT_FOR_DELIVERY'),
      zIndexOffset: 500,
    })
      .bindPopup(
        `<b>${s.courierName}</b><br>Driver: ${s.driverName || 'Courier Rider'}<br>Vehicle: ${s.vehicleInfo || 'Motorbike'}`,
      )
      .addTo(map);

    this.riderMarker = rider;
    this.map = map;

    this.lastRouteKey = `${currentLat},${currentLng}->${destLat},${destLng}`;
    await this.loadRoute(currentLat, currentLng, destLat, destLng, originLat, originLng);
  }

  private makeRiderIcon(L: typeof LeafletTypes, isOutForDelivery: boolean) {
    const bg = isOutForDelivery ? '#0284c7' : '#0f766e';
    const pinW = 44;
    const pinH = 52;
    const pulse = isOutForDelivery
      ? `<circle cx="${pinW / 2}" cy="${pinW / 2}" r="${pinW / 2 - 2}" fill="none" stroke="${bg}" stroke-width="2" opacity="0.4"><animate attributeName="r" values="${pinW / 4};${pinW / 2 - 1}" dur="1.5s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.8;0" dur="1.5s" repeatCount="indefinite"/></circle>`
      : '';

    return L.divIcon({
      className: '',
      html: `<div style="width:${pinW}px;height:${pinH}px;position:relative;"><svg width="${pinW}" height="${pinH}" viewBox="0 0 ${pinW} ${pinH}" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 8px rgba(0,0,0,0.35));">${pulse}<path d="M${pinW / 2} ${pinH - 2} C${pinW / 2} ${pinH - 2} 2 ${pinW * 0.72} 2 ${pinW / 2} A${pinW / 2 - 2} ${pinW / 2 - 2} 0 1 1 ${pinW - 2} ${pinW / 2} C${pinW - 2} ${pinW * 0.72} ${pinW / 2} ${pinH - 2} ${pinW / 2} ${pinH - 2}Z" fill="${bg}" stroke="white" stroke-width="2"/><circle cx="${pinW / 2 - 6}" cy="${pinW / 2 + 1}" r="3.5" fill="none" stroke="white" stroke-width="1.5"/><circle cx="${pinW / 2 + 6}" cy="${pinW / 2 + 1}" r="3.5" fill="none" stroke="white" stroke-width="1.5"/><path d="M${pinW / 2 - 6} ${pinW / 2 + 1} L${pinW / 2} ${pinW / 2 - 4} L${pinW / 2 + 6} ${pinW / 2 + 1}" fill="none" stroke="white" stroke-width="1.5"/><path d="M${pinW / 2 - 1} ${pinW / 2 - 4} L${pinW / 2 - 4} ${pinW / 2 - 8} L${pinW / 2 + 2} ${pinW / 2 - 8}" fill="none" stroke="white" stroke-width="1.5"/></svg></div>`,
      iconSize: [pinW, pinH],
      iconAnchor: [pinW / 2, pinH - 2],
    });
  }

  private async loadRoute(
    startLat: number,
    startLng: number,
    destLat: number,
    destLng: number,
    originLat: number,
    originLng: number,
  ): Promise<void> {
    const map = this.map;
    const L = this.L;
    if (!map || !L) return;

    this.isRouting.set(true);
    const roadPoints = await this.api.fetchRoadRoute(startLat, startLng, destLat, destLng);
    if (this.destroyed || !this.map) return;
    this.isRouting.set(false);

    if (this.routeLine) {
      map.removeLayer(this.routeLine);
    }
    this.arrows.forEach((a) => map.removeLayer(a));
    this.arrows = [];

    const pointsToRender: [number, number][] = roadPoints.length
      ? roadPoints
      : [
          [startLat, startLng],
          [destLat, destLng],
        ];

    this.routeLine = L.polyline(pointsToRender, {
      color: '#2563EB',
      weight: 5,
      opacity: 0.85,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map);

    const step = Math.max(1, Math.floor(pointsToRender.length / 5));
    for (let i = step; i < pointsToRender.length; i += step) {
      const [lat1, lng1] = pointsToRender[i - 1];
      const [lat2, lng2] = pointsToRender[i];
      const angle = (Math.atan2(lng2 - lng1, lat2 - lat1) * 180) / Math.PI;
      const arrow = L.marker([lat2, lng2], {
        icon: L.divIcon({
          className: '',
          html: `<div style="transform:rotate(${angle}deg);color:#2563EB;font-size:13px;line-height:1;opacity:0.95;text-shadow:0 1px 2px white;">▶</div>`,
          iconSize: [14, 14],
          iconAnchor: [7, 7],
        }),
        interactive: false,
      }).addTo(map);
      this.arrows.push(arrow);
    }

    let totalDist = 0;
    for (let i = 1; i < pointsToRender.length; i++) {
      totalDist += haversineKm(
        pointsToRender[i - 1][0],
        pointsToRender[i - 1][1],
        pointsToRender[i][0],
        pointsToRender[i][1],
      );
    }
    this.routeDistanceKm.set(totalDist);
    this.estimatedMins.set(Math.max(5, Math.round((totalDist / 25) * 60)));

    const bounds = L.latLngBounds(pointsToRender);
    bounds.extend([originLat, originLng]);
    map.fitBounds(bounds, { padding: [40, 40] });
  }

  protected formatKm(km: number): string {
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return `${km.toFixed(1)} km`;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }
}
