import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { OrderDrawerComponent } from './order-drawer';
import { getLegalOrderTransitions } from './order-state-machine.util';

describe('Order State Machine & OrderDrawerComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderDrawerComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('returns strictly legal next transitions and zero transitions for terminal states', () => {
    expect(getLegalOrderTransitions('PROCESSING').map((o) => o.nextStatus)).toEqual([
      'SHIPPED',
      'CANCELLED',
    ]);
    expect(getLegalOrderTransitions('SHIPPED').map((o) => o.nextStatus)).toEqual(['DELIVERED']);
    expect(getLegalOrderTransitions('DELIVERED')).toEqual([]);
    expect(getLegalOrderTransitions('CANCELLED')).toEqual([]);
  });

  it('renders only legal state-transition buttons in OrderDrawerComponent', async () => {
    const fixture = TestBed.createComponent(OrderDrawerComponent);
    fixture.componentRef.setInput('orderNumber', 'ORD-2026-0099');
    fixture.detectChanges();

    const req = httpMock.expectOne(`${environment.apiUrl}/orders/admin/ORD-2026-0099/`);
    req.flush({
      id: 'ord-99',
      order_number: 'ORD-2026-0099',
      status: 'PROCESSING',
      payment_status: 'PAID',
      customer_name: 'Dara Sok',
      customer_email: 'dara@example.com',
      customer_phone: '012345678',
      shipping_address: 'Street 240',
      city_province: 'Phnom Penh',
      subtotal_usd: 80,
      shipping_fee_usd: 2.5,
      total_usd: 82.5,
      allowed_next_statuses: ['SHIPPED', 'CANCELLED'],
      items: [],
      status_history: [],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Mark shipped');
    expect(host.textContent).toContain('Cancel & release stock');
    expect(host.textContent).not.toContain('Mark delivered');
    expect(host.textContent).not.toContain('Confirm order');
  });
});
