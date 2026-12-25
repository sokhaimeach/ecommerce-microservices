import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRoute,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  convertToParamMap,
  provideRouter,
} from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { routes } from '../../app.routes';
import { riderAuthGuard } from '../../core/guards/auth.guard';
import {
  AUTH_REFRESH_TOKEN_KEY,
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  SessionService,
} from '../../core/services/session.service';
import { buildSafeInvoiceHtml } from '../../core/utils/safe-invoice-html';
import { mapTrackingStageIndex } from '../tracking/tracking-detail-page';
import { InvoicePageComponent } from './invoice-page';

function makeTestJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...payload }));
  return `${header}.${body}.signature`;
}

describe('Storefront Tax Invoice, Order Tracking & Rider Guard (TASK-031)', () => {
  beforeEach(() => {
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
  });

  it('renders clean 404/unauthorized empty state on invalid invoice without falling back to lastOrder', async () => {
    const paramMap$ = new BehaviorSubject(convertToParamMap({ orderId: 'INVALID-999' }));

    await TestBed.configureTestingModule({
      imports: [InvoicePageComponent],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: paramMap$.asObservable(),
            snapshot: { queryParamMap: convertToParamMap({}) },
          },
        },
      ],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(InvoicePageComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne((r) => r.url.endsWith('/orders/INVALID-999/'));
    req.flush({ detail: 'Not found' }, { status: 404, statusText: 'Not Found' });

    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Invoice not found or access denied');
  });

  it('escapes HTML/XSS payloads in standalone downloaded invoice HTML', () => {
    const html = buildSafeInvoiceHtml({
      id: 'ORD-XSS-1',
      createdAt: '2026-12-25',
      customer: {
        name: '<script>alert(1)</script>',
        email: 'test@clothes.ec',
        phone: '012345678',
        address: '<b>Phnom Penh</b>',
        cityProvince: 'Phnom Penh',
        streetAddress: 'St 315',
      },
      items: [
        {
          productId: 1,
          title: 'Linen <img src=x onerror=alert(1)>',
          price: 58,
          thumbnail: '',
          quantity: 1,
        },
      ],
      subtotal: 58,
      shippingCost: 2.5,
      tax: 0,
      total: 60.5,
      status: 'confirmed',
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<img src=x');
  });

  it('maps tracking statuses to the 5-stage fulfillment stepper accurately', () => {
    expect(mapTrackingStageIndex('CONFIRMED')).toBe(0);
    expect(mapTrackingStageIndex('PACKED')).toBe(1);
    expect(mapTrackingStageIndex('PICKED_UP')).toBe(2);
    expect(mapTrackingStageIndex('OUT_FOR_DELIVERY')).toBe(3);
    expect(mapTrackingStageIndex('DELIVERED')).toBe(4);
  });

  it('riderAuthGuard rejects guests and regular customers and allows rider/staff JWTs', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes)],
    });

    const session = TestBed.inject(SessionService);
    const route = {} as ActivatedRouteSnapshot;
    const state = { url: '/rider/KH-20261225-001' } as RouterStateSnapshot;

    // Guest rejected
    const guestRes = TestBed.runInInjectionContext(() => riderAuthGuard(route, state));
    expect(guestRes instanceof UrlTree).toBe(true);

    // Regular customer rejected
    session.setSession(
      { id: '2', name: 'Customer', email: 'cust@clothes.ec' },
      makeTestJwt({ role: 'customer', is_staff: false }),
    );
    const customerRes = TestBed.runInInjectionContext(() => riderAuthGuard(route, state));
    expect(customerRes instanceof UrlTree).toBe(true);

    // Courier allowed
    session.setSession(
      { id: '3', name: 'Rider', email: 'rider@clothes.ec' },
      makeTestJwt({ role: 'rider', is_staff: false }),
    );
    const riderRes = TestBed.runInInjectionContext(() => riderAuthGuard(route, state));
    expect(riderRes).toBe(true);
  });
});
