import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { buildAnalyticsCsv, escapeCsvCell } from './reports-csv.util';
import { ReportsPageComponent } from './reports-page';

describe('Reports CSV builder & ReportsPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReportsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('builds valid RFC 4180 UTF-8 CSV and guards formula-injection cells', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('Phnom Penh, "BKK1"')).toBe('"Phnom Penh, ""BKK1"""');

    const csv = buildAnalyticsCsv(
      {
        range: '30d',
        startDate: '2026-11-27',
        endDate: '2026-12-26',
        summary: {
          totalOrders: 12,
          paidOrders: 10,
          cancelledOrders: 1,
          totalRevenueUsd: 950.5,
          averageOrderValueUsd: 95.05,
        },
        byPaymentMethod: [
          { paymentMethod: 'KHQR', ordersCount: 8, paidOrdersCount: 8, revenueUsd: 780.5 },
          { paymentMethod: 'COD', ordersCount: 3, paidOrdersCount: 2, revenueUsd: 170 },
        ],
        byProvince: [{ cityProvince: 'Phnom Penh', ordersCount: 9, revenueUsd: 820.5 }],
        topSkus: [
          {
            sku: 'CL-LINEN-M',
            productTitle: 'Atelier Linen Shirt',
            unitsSold: 14,
            revenueUsd: 630,
          },
        ],
      },
      {
        totalSkus: 24,
        inStockSkus: 20,
        lowStockSkus: 3,
        outOfStockSkus: 1,
        totalUnits: 180,
        totalRetailValueUsd: 9420,
        totalRetailValueKhr: 38622000,
        lowStockThreshold: 5,
        byDepartment: [
          { department: 'clothes', skuCount: 24, totalUnits: 180, retailValueUsd: 9420 },
        ],
      },
    );

    expect(csv).toContain('KHQR,8,8,780.50');
    expect(csv).toContain('Phnom Penh,9,820.50');
    expect(csv).toContain('CL-LINEN-M,Atelier Linen Shirt,14,630.00');
    expect(csv).toContain('Department,clothes,24,180,9420.00');
  });

  it('loads breakdown and inventory valuation and re-queries when range switches to 7D', async () => {
    const fixture = TestBed.createComponent(ReportsPageComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(`${environment.apiUrl}/orders/admin/analytics/breakdown/?range=30d`)
      .flush({
        range: '30d',
        start_date: '2026-11-27',
        end_date: '2026-12-26',
        summary: {
          total_orders: 5,
          paid_orders: 4,
          cancelled_orders: 0,
          total_revenue_usd: '400.00',
          average_order_value_usd: '100.00',
        },
        by_payment_method: [
          { payment_method: 'KHQR', orders_count: 4, paid_orders_count: 4, revenue_usd: '400.00' },
        ],
        by_province: [{ city_province: 'Siem Reap', orders_count: 4, revenue_usd: '400.00' }],
        top_skus: [
          { sku: 'CL-TEE-01', product_title: 'Heavyweight Tee', units_sold: 8, revenue_usd: '400.00' },
        ],
      });

    httpMock.expectOne(`${environment.apiUrl}/inventory/admin/valuation/`).flush({
      total_skus: 10,
      in_stock_skus: 9,
      low_stock_skus: 1,
      out_of_stock_skus: 0,
      total_units: 95,
      total_retail_value_usd: '4250.00',
      total_retail_value_khr: 17425000,
      low_stock_threshold: 5,
      by_department: [{ department: 'clothes', sku_count: 10, total_units: 95, retail_value_usd: '4250.00' }],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Siem Reap');
    expect(host.textContent).toContain('Heavyweight Tee');
    expect(host.textContent).toContain('$4,250.00');

    // Switch range to 7D
    const btn7d = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="group"] button')).find(
      (b) => b.textContent?.trim() === '7D',
    );
    expect(btn7d).toBeTruthy();
    btn7d!.click();

    httpMock
      .expectOne(`${environment.apiUrl}/orders/admin/analytics/breakdown/?range=7d`)
      .flush({
        range: '7d',
        start_date: '2026-12-20',
        end_date: '2026-12-26',
        summary: {
          total_orders: 1,
          paid_orders: 1,
          cancelled_orders: 0,
          total_revenue_usd: '120.00',
          average_order_value_usd: '120.00',
        },
        by_payment_method: [],
        by_province: [],
        top_skus: [],
      });
    httpMock.expectOne(`${environment.apiUrl}/inventory/admin/valuation/`).flush({
      total_skus: 10,
      in_stock_skus: 9,
      low_stock_skus: 1,
      out_of_stock_skus: 0,
      total_units: 95,
      total_retail_value_usd: '4250.00',
      total_retail_value_khr: 17425000,
      low_stock_threshold: 5,
      by_department: [],
    });
  });
});
