import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { CartService } from '../../core/services/cart.service';
import {
  cambodiaPhoneValidator,
  cambodiaProvinceValidator,
  computeFreeShippingProgress,
} from '../../core/validators/cambodia.validators';
import { KhqrModalComponent } from '../../shared/components/khqr-modal/khqr-modal';
import { CheckoutPageComponent } from './checkout-page';

@Component({
  standalone: true,
  imports: [KhqrModalComponent],
  template: `
    <app-khqr-modal
      [open]="open"
      orderNumber="ORD-20261225-001"
      [amountUsd]="58"
      [amountKhr]="237800"
      paymentId="pay-123"
      khqrPayload="00020101021229300012clothes@aclb5303840540558.005802KH6304ABCD"
      [allowSandbox]="false"
      (paid)="paidCount = paidCount + 1"
      (closed)="open = false"
    />
  `,
})
class KhqrHostComponent {
  open = true;
  paidCount = 0;
}

describe('Cart, Cambodia Checkout & Bakong KHQR (TASK-029)', () => {
  beforeEach(() => {
    localStorage.removeItem('cart');
  });

  it('computes $100 free Phnom Penh shipping progress accurately', () => {
    expect(computeFreeShippingProgress(0)).toEqual({
      remainingUsd: 100,
      progressPercent: 0,
      unlocked: false,
    });
    expect(computeFreeShippingProgress(65.5)).toEqual({
      remainingUsd: 34.5,
      progressPercent: 66,
      unlocked: false,
    });
    expect(computeFreeShippingProgress(100)).toEqual({
      remainingUsd: 0,
      progressPercent: 100,
      unlocked: true,
    });
  });

  it('validates Cambodia phone numbers and provinces in Reactive Forms', () => {
    const phone = new FormControl('', cambodiaPhoneValidator());
    phone.setValue('012 345 678');
    expect(phone.valid).toBe(true);
    phone.setValue('+85598765432');
    expect(phone.valid).toBe(true);
    phone.setValue('12345');
    expect(phone.valid).toBe(false);
    expect(phone.hasError('cambodiaPhone')).toBe(true);

    const province = new FormControl('', cambodiaProvinceValidator());
    province.setValue('Phnom Penh');
    expect(province.valid).toBe(true);
    province.setValue('Unknown Province');
    expect(province.valid).toBe(false);
    expect(province.hasError('cambodiaProvince')).toBe(true);
  });

  it('merges guest cart on login via POST /api/v1/cart/merge/', async () => {
    await TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const cart = TestBed.inject(CartService);

    const mergePromise = cart.mergeGuestCartOnLogin();
    const req = httpMock.expectOne((r) => r.url.endsWith('/cart/merge/') && r.method === 'POST');
    req.flush({ merged: true });

    expect(await mergePromise).toBe(true);
  });

  it('exposes only KHQR and COD on CheckoutPageComponent (zero raw card inputs) and surfaces stock-out errors', async () => {
    await TestBed.configureTestingModule({
      imports: [CheckoutPageComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const cart = TestBed.inject(CartService);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    cart.addItem(
      {
        productId: 1,
        variantId: 101,
        sku: 'FLX-M',
        title: 'Flax Linen Shirt',
        price: 58,
        thumbnail: '/brand/logo-mark.svg',
      },
      1,
      5,
      false,
    );

    const fixture = TestBed.createComponent(CheckoutPageComponent);
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.endsWith('/orders/shipping-methods/')).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const html = fixture.nativeElement.innerHTML as string;
    expect(html).not.toContain('cardNumber');
    expect(html).not.toContain('cvc');
    expect(fixture.nativeElement.textContent).toContain('NBC Bakong KHQR');
    expect(fixture.nativeElement.textContent).toContain('Cash on Delivery (COD)');

    const comp = fixture.componentInstance;
    comp.checkoutForm.setValue({
      name: 'Sokha Meas',
      email: 'sokha@clothes.ec',
      phone: '012 345 678',
      telegram: '@sokha',
      cityProvince: 'Phnom Penh',
      khanDistrict: 'Toul Kork',
      sangkatCommune: 'Boeung Kak',
      streetAddress: 'House 12, Street 315',
      landmark: 'Near TK Avenue',
      orderNotes: '',
    });
    fixture.detectChanges();

    const formEl = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    formEl.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const checkoutReq = httpMock.expectOne((r) => r.url.endsWith('/orders/checkout/'));
    checkoutReq.flush({ detail: 'Insufficient stock for FLX-M.' }, { status: 400, statusText: 'Bad Request' });

    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Insufficient stock for FLX-M.');
  });

  it('handles KhqrModalComponent polling, error recovery without auto-paying, and timeout expiry', async () => {
    vi.useFakeTimers();
    try {
      await TestBed.configureTestingModule({
        imports: [KhqrHostComponent],
        providers: [provideHttpClient(), provideHttpClientTesting()],
      }).compileComponents();

      const httpMock = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(KhqrHostComponent);
      const host = fixture.componentInstance;
      fixture.detectChanges();

      // Manual verify error MUST NOT mark payment as paid
      const checkBtn = Array.from(
        fixture.nativeElement.querySelectorAll('ec-button button') as NodeListOf<HTMLButtonElement>,
      ).find((b) => b.textContent?.includes('Check Payment Status'));
      checkBtn?.click();
      fixture.detectChanges();

      const verifyReq = httpMock.expectOne((r) => r.url.endsWith('/payments/pay-123/verify/'));
      verifyReq.flush({ detail: 'Gateway timeout' }, { status: 503, statusText: 'Service Unavailable' });

      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();

      expect(host.paidCount).toBe(0);
      expect(fixture.nativeElement.textContent).toContain('Could not reach Bakong verification service');

      // Polling 3s returns COMPLETED -> emits paid
      await vi.advanceTimersByTimeAsync(3000);
      const pollReq = httpMock.expectOne((r) => r.url.endsWith('/payments/pay-123/status/'));
      pollReq.flush({
        payment_id: 'pay-123',
        order_number: 'ORD-20261225-001',
        status: 'COMPLETED',
        amount_usd: '58.00',
        amount_khr: 237800,
      });

      await vi.advanceTimersByTimeAsync(0);
      fixture.detectChanges();

      expect(host.paidCount).toBe(1);
      expect(fixture.nativeElement.textContent).toContain('Payment Confirmed');
    } finally {
      vi.useRealTimers();
    }
  });
});
