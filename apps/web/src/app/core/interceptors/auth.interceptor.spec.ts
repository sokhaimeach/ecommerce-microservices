import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  decodeJwtPayload,
  isJwtExpired,
  mapAdminDashboardStatsDto,
  mapAdminOrderSummaryDto,
  mapDeliveryTimelineEventDto,
  mapPaymentDto,
} from '@ec/types';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { SessionService } from '../services/session.service';
import { authInterceptor, resetAuthRefreshState } from './auth.interceptor';

function makeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.sig`;
}

describe('JWT utilities, DTO mappers & queued 401 silent refresh interceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let session: SessionService;

  beforeEach(() => {
    localStorage.clear();
    resetAuthRefreshState();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    resetAuthRefreshState();
  });

  it('validates JWT expiry with leeway and rejects malformed tokens', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const validToken = makeJwt({ user_id: 1, exp: nowSec + 300 });
    const expiredToken = makeJwt({ user_id: 1, exp: nowSec - 10 });

    expect(decodeJwtPayload(validToken)?.user_id).toBe(1);
    expect(isJwtExpired(validToken, 30)).toBe(false);
    expect(isJwtExpired(expiredToken, 30)).toBe(true);
    expect(isJwtExpired('not-a-jwt')).toBe(true);
  });

  it('maps snake_case DRF DTOs to strict camelCase @ec/types models', () => {
    const timeline = mapDeliveryTimelineEventDto({
      id: 1,
      status: 'PACKED',
      title: 'Order Packed',
      description: 'Ready for courier',
      location: 'Phnom Penh',
      occurred_at: '2026-12-24T10:00:00Z',
    });
    expect(timeline.occurredAt).toBe('2026-12-24T10:00:00Z');

    const order = mapAdminOrderSummaryDto({
      id: 'ord-1',
      order_number: 'CLO-20261224-001',
      customer_name: 'Sophea Chan',
      customer_email: 'sophea@clothes.ec',
      customer_phone: '012345678',
      city_province: 'Phnom Penh',
      total_usd: '125.50',
      total_khr: 514550,
      status: 'PROCESSING',
      payment_status: 'PAID',
      items_count: 2,
      created_at: '2026-12-24T09:00:00Z',
    });
    expect(order.orderNumber).toBe('CLO-20261224-001');
    expect(order.totalUsd).toBe(125.5);
    expect(order.paymentStatus).toBe('PAID');

    const stats = mapAdminDashboardStatsDto({
      total_revenue: '500.00',
      total_orders: 4,
      pending_fulfillment_count: 1,
      dispatched_count: 2,
      recent_orders: [],
    });
    expect(stats.totalRevenue).toBe(500);
    expect(stats.pendingFulfillmentCount).toBe(1);

    const payment = mapPaymentDto({
      id: 'pay-1',
      order_id: 'ord-1',
      order_number: 'CLO-20261224-001',
      payment_method: 'KHQR',
      amount_usd: '125.50',
      amount_khr: 514550,
      status: 'COMPLETED',
      khqr_md5: 'abc123',
      created_at: '2026-12-24T09:00:00Z',
    });
    expect(payment.amountUsd).toBe(125.5);
    expect(payment.khqrMd5).toBe('abc123');
  });

  it('queues concurrent 401 requests behind a single /auth/refresh/ call and replays both', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const oldAccess = makeJwt({ user_id: 5, exp: futureExp });
    const newAccess = makeJwt({ user_id: 5, exp: futureExp + 1800 });
    const validRefresh = makeJwt({ user_id: 5, token_type: 'refresh', exp: futureExp + 86400 });

    session.setSession(
      { id: '5', name: 'Dara', email: 'dara@clothes.ec' },
      oldAccess,
      validRefresh,
    );

    const results: string[] = [];
    http.get<{ ok: string }>(`${environment.apiUrl}/orders/`).subscribe((r) => results.push(r.ok));
    http.get<{ ok: string }>(`${environment.apiUrl}/users/me/`).subscribe((r) => results.push(r.ok));

    // Both initial calls fail with 401
    const reqOrders = httpMock.expectOne(`${environment.apiUrl}/orders/`);
    const reqProfile = httpMock.expectOne(`${environment.apiUrl}/users/me/`);
    expect(reqOrders.request.headers.get('Authorization')).toBe(`Bearer ${oldAccess}`);
    expect(reqProfile.request.headers.get('Authorization')).toBe(`Bearer ${oldAccess}`);

    reqOrders.flush({ detail: 'Expired' }, { status: 401, statusText: 'Unauthorized' });
    reqProfile.flush({ detail: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    // Exactly ONE refresh request is issued for both queued calls
    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/auth/refresh/`);
    expect(refreshReq.request.body).toEqual({ refresh: validRefresh });
    refreshReq.flush({ tokens: { access: newAccess, refresh: validRefresh } });

    // Both original requests replay with the new access token
    const replayOrders = httpMock.expectOne(`${environment.apiUrl}/orders/`);
    const replayProfile = httpMock.expectOne(`${environment.apiUrl}/users/me/`);
    expect(replayOrders.request.headers.get('Authorization')).toBe(`Bearer ${newAccess}`);
    expect(replayProfile.request.headers.get('Authorization')).toBe(`Bearer ${newAccess}`);

    replayOrders.flush({ ok: 'orders-ok' });
    replayProfile.flush({ ok: 'profile-ok' });

    expect(results).toEqual(['orders-ok', 'profile-ok']);
    expect(session.token()).toBe(newAccess);
  });

  it('clears session when refresh fails on 401', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const oldAccess = makeJwt({ user_id: 5, exp: futureExp });
    const validRefresh = makeJwt({ user_id: 5, token_type: 'refresh', exp: futureExp + 86400 });

    session.setSession({ id: '5', name: 'Dara', email: 'dara@clothes.ec' }, oldAccess, validRefresh);

    let caughtStatus = 0;
    http.get(`${environment.apiUrl}/orders/`).subscribe({
      error: (err: HttpErrorResponse) => {
        caughtStatus = err.status;
      },
    });

    httpMock.expectOne(`${environment.apiUrl}/orders/`).flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(`${environment.apiUrl}/auth/refresh/`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(caughtStatus).toBe(401);
    expect(session.token()).toBeNull();
    expect(session.refreshToken()).toBeNull();
  });
});
