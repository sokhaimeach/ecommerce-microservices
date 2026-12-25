import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { PaymentsPageComponent } from './payments-page';

describe('PaymentsPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentsPageComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('filters payment ledger and executes COD cash-collection reconciliation', async () => {
    const fixture = TestBed.createComponent(PaymentsPageComponent);
    fixture.detectChanges();

    const statsReq = httpMock.expectOne(`${environment.apiUrl}/payments/admin/stats/`);
    statsReq.flush({
      total_settled_khqr_usd: '320.00',
      total_settled_khqr_khr: 1312000,
      settled_khqr_count: 4,
      pending_cod_usd: '75.00',
      pending_cod_count: 1,
      pending_khqr_count: 0,
      expired_khqr_count: 0,
      refunded_usd: '0.00',
      refunded_count: 0,
    });

    const listReq = httpMock.expectOne(`${environment.apiUrl}/payments/admin/?limit=25&offset=0`);
    listReq.flush({
      count: 1,
      results: [
        {
          id: 'pay-cod-1',
          order_id: 'ord-1',
          order_number: 'ORD-2026-0101',
          payment_method: 'COD',
          status: 'PENDING',
          amount_usd: '75.00',
          amount_khr: 307500,
          transaction_reference: '',
          khqr_md5: '',
          transaction_count: 1,
          paid_at: null,
          created_at: '2026-12-25T10:00:00Z',
        },
      ],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('ORD-2026-0101');

    // Filter by Pending status tab
    const pendingTab = Array.from(host.querySelectorAll<HTMLButtonElement>('nav button')).find(
      (b) => b.textContent?.trim() === 'Pending',
    );
    pendingTab?.click();

    const filteredReq = httpMock.expectOne(
      `${environment.apiUrl}/payments/admin/?status=PENDING&limit=25&offset=0`,
    );
    filteredReq.flush({
      count: 1,
      results: [
        {
          id: 'pay-cod-1',
          order_id: 'ord-1',
          order_number: 'ORD-2026-0101',
          payment_method: 'COD',
          status: 'PENDING',
          amount_usd: '75.00',
          amount_khr: 307500,
          transaction_reference: '',
          khqr_md5: '',
          transaction_count: 1,
          paid_at: null,
          created_at: '2026-12-25T10:00:00Z',
        },
      ],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    // Click Inspect -> opens PaymentAuditDrawerComponent
    const inspectBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('table button')).find(
      (b) => b.textContent?.trim() === 'Inspect',
    );
    expect(inspectBtn).toBeTruthy();
    inspectBtn!.click();
    fixture.detectChanges();

    const detailReq = httpMock.expectOne(`${environment.apiUrl}/payments/admin/pay-cod-1/`);
    detailReq.flush({
      id: 'pay-cod-1',
      order_id: 'ord-1',
      order_number: 'ORD-2026-0101',
      payment_method: 'COD',
      status: 'PENDING',
      amount_usd: '75.00',
      amount_khr: 307500,
      transaction_reference: '',
      khqr_md5: '',
      transaction_count: 1,
      paid_at: null,
      created_at: '2026-12-25T10:00:00Z',
      transactions: [{ id: 1, action: 'CREATED', raw_data: {}, created_at: '2026-12-25T10:00:00Z' }],
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    // Open COD collection dialog and confirm
    const codBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find((b) =>
      b.textContent?.includes('Record COD cash collected'),
    );
    expect(codBtn).toBeTruthy();
    codBtn!.click();
    fixture.detectChanges();

    const refInput = host.querySelector<HTMLInputElement>('#cod-ref-input')!;
    refInput.value = 'COD-RCP-99';
    refInput.dispatchEvent(new Event('input'));

    const form = host.querySelector('ec-dialog form')!;
    form.dispatchEvent(new Event('submit'));

    const reconcileReq = httpMock.expectOne(
      `${environment.apiUrl}/payments/admin/pay-cod-1/reconcile/`,
    );
    expect(reconcileReq.request.method).toBe('POST');
    expect(reconcileReq.request.body).toEqual({
      action: 'MARK_COD_COLLECTED',
      reference: 'COD-RCP-99',
    });
    reconcileReq.flush({
      status: 'SUCCESS',
      reconciled: true,
      message: 'COD cash collection recorded and Order Service notified.',
      payment: {
        id: 'pay-cod-1',
        order_id: 'ord-1',
        order_number: 'ORD-2026-0101',
        payment_method: 'COD',
        status: 'COMPLETED',
        amount_usd: '75.00',
        amount_khr: 307500,
        transaction_reference: 'COD-RCP-99',
        khqr_md5: '',
        transaction_count: 2,
        paid_at: '2026-12-25T11:00:00Z',
        created_at: '2026-12-25T10:00:00Z',
        transactions: [
          { id: 1, action: 'CREATED', raw_data: {}, created_at: '2026-12-25T10:00:00Z' },
          { id: 2, action: 'COD_COLLECTED', raw_data: {}, created_at: '2026-12-25T11:00:00Z' },
        ],
      },
    });

    await new Promise((r) => setTimeout(r, 0));
    // Reconciled triggers refreshAll()
    httpMock.expectOne(`${environment.apiUrl}/payments/admin/stats/`).flush({});
    httpMock
      .expectOne(`${environment.apiUrl}/payments/admin/?status=PENDING&limit=25&offset=0`)
      .flush({ count: 0, results: [] });
  });
});
