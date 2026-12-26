import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { CustomersPageComponent } from './customers-page';

describe('CustomersPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CustomersPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads paginated customers and opens detail drawer with Telegram, Cambodia addresses, and order history', async () => {
    const fixture = TestBed.createComponent(CustomersPageComponent);
    fixture.detectChanges();

    const listReq = httpMock.expectOne(
      `${environment.apiUrl}/users/admin/customers/?limit=20&offset=0`,
    );
    listReq.flush({
      count: 1,
      results: [
        {
          id: 101,
          email: 'sophea@example.com',
          username: 'sophea_kh',
          first_name: 'Sophea',
          last_name: 'Chan',
          phone: '+855 12 456 789',
          telegram: '@sophea_kh',
          role: 'customer',
          is_active: true,
          date_joined: '2026-10-12T09:00:00Z',
          addresses: [
            {
              id: 5,
              full_name: 'Sophea Chan',
              phone: '+855 12 456 789',
              city_province: 'Phnom Penh',
              khan_district: 'Chamkarmon',
              sangkat_commune: 'BKK1',
              street_address: 'Street 294, House 18',
              landmark: 'Near Wat Langka',
              is_default: true,
            },
          ],
        },
      ],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Sophea Chan');
    expect(host.textContent).toContain('@sophea_kh');
    expect(host.textContent).toContain('Phnom Penh');

    // Click Inspect to open CustomerDetailDrawerComponent
    const inspectBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('table button')).find(
      (b) => b.textContent?.trim() === 'Inspect',
    );
    expect(inspectBtn).toBeTruthy();
    inspectBtn!.click();
    fixture.detectChanges();

    // Drawer requests customer order history
    const ordersReq = httpMock.expectOne(
      `${environment.apiUrl}/orders/admin/?search=sophea@example.com&limit=25`,
    );
    // Loading skeleton visible before flush
    expect(host.querySelector('app-customer-detail-drawer [aria-busy="true"]')).toBeTruthy();

    ordersReq.flush({
      count: 1,
      results: [
        {
          id: 'ord-9',
          order_number: 'ORD-2026-0901',
          customer_name: 'Sophea Chan',
          customer_email: 'sophea@example.com',
          customer_phone: '+855 12 456 789',
          city_province: 'Phnom Penh',
          total_usd: '128.50',
          total_khr: 526850,
          status: 'DELIVERED',
          payment_status: 'PAID',
          shipping_method_name: 'Phnom Penh Standard',
          items_count: 3,
          created_at: '2026-12-20T12:00:00Z',
        },
      ],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const drawerText = host.querySelector('app-customer-detail-drawer')?.textContent ?? '';
    expect(drawerText).toContain('Street 294, House 18');
    expect(drawerText).toContain('Near Wat Langka');
    expect(drawerText).toContain('ORD-2026-0901');
    expect(drawerText).toContain('$128.50');
  });

  it('shows an error alert with retry when customer order history fails to load', async () => {
    const fixture = TestBed.createComponent(CustomersPageComponent);
    fixture.detectChanges();

    httpMock
      .expectOne(`${environment.apiUrl}/users/admin/customers/?limit=20&offset=0`)
      .flush({
        count: 1,
        results: [
          {
            id: 102,
            email: 'bopha@example.com',
            username: 'bopha',
            first_name: 'Bopha',
            last_name: 'Keo',
            phone: '+855 17 222 333',
            telegram: '',
            role: 'customer',
            is_active: true,
            date_joined: '2026-11-01T09:00:00Z',
            addresses: [],
          },
        ],
      });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const inspectBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('table button')).find(
      (b) => b.textContent?.trim() === 'Inspect',
    );
    inspectBtn!.click();
    fixture.detectChanges();

    const failedOrdersReq = httpMock.expectOne(
      `${environment.apiUrl}/orders/admin/?search=bopha@example.com&limit=25`,
    );
    failedOrdersReq.flush(
      { detail: 'Order service unavailable.' },
      { status: 503, statusText: 'Service Unavailable' },
    );

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const drawer = host.querySelector('app-customer-detail-drawer')!;
    expect(drawer.textContent).toContain('Could not load order history');
    expect(drawer.textContent).toContain('Order service unavailable.');

    // Click Retry
    const retryBtn = Array.from(drawer.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.trim() === 'Retry',
    );
    expect(retryBtn).toBeTruthy();
    retryBtn!.click();

    httpMock
      .expectOne(`${environment.apiUrl}/orders/admin/?search=bopha@example.com&limit=25`)
      .flush({ count: 0, results: [] });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    expect(drawer.textContent).toContain('No orders placed yet');
  });
});
