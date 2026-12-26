import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToastService } from '@ec/ui';
import { environment } from '../../../environments/environment';
import { DispatchPageComponent } from './dispatch-page';

describe('DispatchPageComponent', () => {
  let httpMock: HttpTestingController;
  let toast: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DispatchPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    toast = TestBed.inject(ToastService);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads empty courier roster from API without hardcoded couriers and creates a new courier', async () => {
    const fixture = TestBed.createComponent(DispatchPageComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/orders/admin/couriers/`).flush([]);
    httpMock
      .expectOne(`${environment.apiUrl}/orders/admin/?status=PROCESSING&limit=25`)
      .flush({ count: 0, results: [] });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('No couriers found');
    expect(host.textContent).not.toContain('CR-104');

    // Open Add courier dialog
    const addBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Add courier'),
    );
    expect(addBtn).toBeTruthy();
    addBtn!.click();
    fixture.detectChanges();

    // Fill name and phone and submit form
    const inputs = host.querySelectorAll<HTMLInputElement>('app-courier-form-dialog input');
    inputs[0].value = 'Dara Sok';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '+855 12 888 999';
    inputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector<HTMLFormElement>('#courier-form')!;
    form.dispatchEvent(new Event('submit'));

    const createReq = httpMock.expectOne(`${environment.apiUrl}/orders/admin/couriers/`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toMatchObject({
      name: 'Dara Sok',
      phone: '+855 12 888 999',
      vehicle_type: 'Motorbike',
      zone: 'Phnom Penh',
      status: 'AVAILABLE',
      is_active: true,
    });

    createReq.flush({
      id: 7,
      user_id: null,
      name: 'Dara Sok',
      phone: '+855 12 888 999',
      vehicle_type: 'Motorbike',
      plate_number: '',
      zone: 'Phnom Penh',
      status: 'AVAILABLE',
      is_active: true,
      current_lat: null,
      current_lng: null,
      active_shipments_count: 0,
      created_at: '2026-12-26T08:00:00Z',
      updated_at: '2026-12-26T08:00:00Z',
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    expect(host.textContent).toContain('Dara Sok');
    expect(toast.toasts().some((m) => m.tone === 'success')).toBe(true);
  });

  it('surfaces an explicit error toast without falsely mutating UI when shipment assignment fails', async () => {
    const fixture = TestBed.createComponent(DispatchPageComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/orders/admin/couriers/`).flush([
      {
        id: 12,
        user_id: 4,
        name: 'Vireak Meas',
        phone: '+855 98 765 432',
        vehicle_type: 'Motorbike',
        plate_number: '1AB-9921',
        zone: 'Phnom Penh',
        status: 'AVAILABLE',
        is_active: true,
        current_lat: '11.568000',
        current_lng: '104.918000',
        active_shipments_count: 0,
        created_at: '2026-12-26T08:00:00Z',
        updated_at: '2026-12-26T08:00:00Z',
      },
    ]);

    httpMock
      .expectOne(`${environment.apiUrl}/orders/admin/?status=PROCESSING&limit=25`)
      .flush({
        count: 1,
        results: [
          {
            id: 'ord-55',
            order_number: 'ORD-2026-0555',
            customer_name: 'Channary Seng',
            customer_email: 'channary@example.com',
            customer_phone: '+855 12 333 444',
            city_province: 'Phnom Penh',
            total_usd: '64.00',
            total_khr: 262400,
            status: 'PROCESSING',
            payment_status: 'PAID',
            shipping_method_name: 'Phnom Penh Express',
            items_count: 2,
            created_at: '2026-12-26T07:30:00Z',
          },
        ],
      });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    // Click Dispatch button on Vireak Meas row to open drawer
    const dispatchBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('table button')).find(
      (b) => b.textContent?.trim() === 'Dispatch',
    );
    expect(dispatchBtn).toBeTruthy();
    dispatchBtn!.click();
    fixture.detectChanges();

    // Click Assign on ORD-2026-0555 inside courier drawer
    const assignBtn = Array.from(
      host.querySelectorAll<HTMLButtonElement>('app-courier-telemetry-drawer button'),
    ).find((b) => b.textContent?.trim() === 'Assign');
    expect(assignBtn).toBeTruthy();
    assignBtn!.click();

    const detailReq = httpMock.expectOne(`${environment.apiUrl}/orders/admin/ORD-2026-0555/`);
    detailReq.flush({
      id: 'ord-55',
      order_number: 'ORD-2026-0555',
      tracking_number: 'TRK-KH-0555',
      customer_name: 'Channary Seng',
      customer_email: 'channary@example.com',
      customer_phone: '+855 12 333 444',
      city_province: 'Phnom Penh',
      street_address: 'St 294',
      subtotal: '64.00',
      shipping_cost: '0.00',
      tax: '0.00',
      total_usd: '64.00',
      total_khr: 262400,
      status: 'PROCESSING',
      payment_status: 'PAID',
      items: [],
      status_history: [],
      shipment: {
        id: 'ship-1',
        order_number: 'ORD-2026-0555',
        tracking_number: 'TRK-KH-0555',
        courier_name: 'Clothes Express',
        courier_phone: '+855 12 889 900',
        status: 'PENDING_DISPATCH',
        shipping_method_code: 'phnom_penh_express',
        destination_city: 'Phnom Penh',
        destination_address: 'St 294',
        recipient_name: 'Channary Seng',
        recipient_phone: '+855 12 333 444',
        origin_lat: '11.5761',
        origin_lng: '104.8988',
        dest_lat: '11.556',
        dest_lng: '104.928',
        timeline: [],
        created_at: '2026-12-26T07:30:00Z',
        updated_at: '2026-12-26T07:30:00Z',
      },
      created_at: '2026-12-26T07:30:00Z',
      updated_at: '2026-12-26T07:30:00Z',
    });

    await new Promise((r) => setTimeout(r, 0));

    const assignReq = httpMock.expectOne(
      `${environment.apiUrl}/orders/admin/shipments/TRK-KH-0555/assign/`,
    );
    expect(assignReq.request.method).toBe('POST');
    expect(assignReq.request.body).toEqual({
      courier_id: 12,
      status: 'OUT_FOR_DELIVERY',
    });
    assignReq.flush(
      { error: { code: 'COURIER_BUSY', message: 'Courier is unavailable for assignment.' } },
      { status: 400, statusText: 'Bad Request' },
    );

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    // Error toast surfaced and pending order remains intact (no false mutation)
    expect(
      toast
        .toasts()
        .some(
          (m) =>
            m.tone === 'danger' &&
            (m.title.includes('Courier is unavailable for assignment.') ||
              (m.description ?? '').includes('Courier is unavailable for assignment.')),
        ),
    ).toBe(true);
    expect(host.textContent).toContain('ORD-2026-0555');
    expect(host.textContent).toContain('AVAILABLE');
  });
});
