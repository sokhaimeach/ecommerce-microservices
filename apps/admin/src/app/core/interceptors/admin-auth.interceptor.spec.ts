import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { AdminSessionService } from '../services/admin-session.service';
import { adminAuthInterceptor, resetAdminRefreshState } from './admin-auth.interceptor';

function makeJwt(payload: Record<string, unknown>): string {
  return `${btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${btoa(JSON.stringify(payload))}.sig`;
}

describe('adminAuthInterceptor silent 401 refresh', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let session: AdminSessionService;

  beforeEach(() => {
    localStorage.clear();
    resetAdminRefreshState();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([adminAuthInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    session = TestBed.inject(AdminSessionService);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    resetAdminRefreshState();
  });

  it('refreshes expired staff access token once and replays queued admin requests', () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const oldAccess = makeJwt({ user_id: 1, is_staff: true, exp: futureExp });
    const newAccess = makeJwt({ user_id: 1, is_staff: true, exp: futureExp + 1800 });
    const refresh = makeJwt({ user_id: 1, token_type: 'refresh', exp: futureExp + 86400 });

    session.setSession(
      { id: 1, email: 'admin@clothes.ec', username: 'admin', is_staff: true },
      oldAccess,
      refresh,
    );

    const results: string[] = [];
    http.get<{ ok: string }>(`${environment.apiUrl}/orders/admin/stats/`).subscribe((r) => results.push(r.ok));
    http.get<{ ok: string }>(`${environment.apiUrl}/payments/admin/stats/`).subscribe((r) => results.push(r.ok));

    httpMock.expectOne(`${environment.apiUrl}/orders/admin/stats/`).flush({}, { status: 401, statusText: 'Unauthorized' });
    httpMock.expectOne(`${environment.apiUrl}/payments/admin/stats/`).flush({}, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/auth/refresh/`);
    refreshReq.flush({ tokens: { access: newAccess, refresh } });

    const r1 = httpMock.expectOne(`${environment.apiUrl}/orders/admin/stats/`);
    const r2 = httpMock.expectOne(`${environment.apiUrl}/payments/admin/stats/`);
    expect(r1.request.headers.get('Authorization')).toBe(`Bearer ${newAccess}`);
    expect(r2.request.headers.get('Authorization')).toBe(`Bearer ${newAccess}`);

    r1.flush({ ok: 'orders-stats' });
    r2.flush({ ok: 'payments-stats' });

    expect(results).toEqual(['orders-stats', 'payments-stats']);
    expect(session.token()).toBe(newAccess);
  });
});
