import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { DashboardPageComponent } from './dashboard-page';

describe('DashboardPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('recovers cleanly from an orders stats error when Retry is clicked and renders zero fake deltas', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    fixture.detectChanges();

    // Flush initial 4 parallel requests: fail orders/admin/stats/, succeed others
    const statsReq = httpMock.expectOne(`${environment.apiUrl}/orders/admin/stats/`);
    statsReq.flush({ detail: 'Order service unavailable' }, { status: 503, statusText: 'Service Unavailable' });

    const payReq = httpMock.expectOne(`${environment.apiUrl}/payments/admin/stats/`);
    payReq.flush({
      total_payments: 5,
      total_revenue_usd: '450.00',
      total_revenue_khr: 1845000,
      settled_count: 4,
      total_settled_khqr_usd: '320.00',
      total_settled_khqr_khr: 1312000,
      settled_khqr_count: 3,
      pending_cod_usd: '130.00',
      pending_cod_khr: 533000,
      pending_cod_count: 1,
    });

    const trajReq = httpMock.expectOne(
      `${environment.apiUrl}/orders/admin/analytics/trajectory/?range=30d`,
    );
    trajReq.flush({
      range: '30d',
      start_date: '2026-11-26',
      end_date: '2026-12-25',
      total_revenue_usd: '450.00',
      total_orders: 5,
      paid_orders: 4,
      series: [
        { date: '2026-12-24', revenue_usd: '200.00', orders_count: 2, paid_orders_count: 2 },
        { date: '2026-12-25', revenue_usd: '250.00', orders_count: 3, paid_orders_count: 2 },
      ],
    });

    const invReq = httpMock.expectOne(
      `${environment.apiUrl}/inventory/admin/?status=low&low_stock=true&limit=20`,
    );
    invReq.flush({ count: 0, results: [] });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Order telemetry unavailable');
    expect(host.textContent).not.toContain('92.4%');
    expect(host.textContent).not.toContain('5.8%');

    // Click Retry button inside the order telemetry error alert
    const retryBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Retry',
    );
    expect(retryBtn).toBeTruthy();
    retryBtn!.click();

    const retryReq = httpMock.expectOne(`${environment.apiUrl}/orders/admin/stats/`);
    retryReq.flush({
      total_revenue: 450,
      total_orders: 5,
      pending_fulfillment_count: 2,
      dispatched_count: 1,
      recent_orders: [
        {
          id: 'ord-1',
          order_number: 'ORD-2026-0001',
          customer_name: 'Sophea Chan',
          total_usd: 120,
          status: 'PROCESSING',
          payment_status: 'PAID',
          created_at: '2026-12-25T10:00:00Z',
        },
      ],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    expect(host.textContent).not.toContain('Order telemetry unavailable');
    expect(host.textContent).toContain('ORD-2026-0001');
    expect(host.textContent).toContain('Sophea Chan');
  });
});
