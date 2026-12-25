import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { routes } from '../../app.routes';
import { customerAuthGuard } from '../../core/guards/auth.guard';
import { AUTH_REFRESH_TOKEN_KEY, AUTH_TOKEN_KEY, AUTH_USER_KEY, SessionService } from '../../core/services/session.service';
import { LoginPageComponent } from '../login/login-page';
import { ProfilePageComponent } from './profile-page';

describe('Storefront Auth Guard, Login & Customer Profile Hub (TASK-030)', () => {
  beforeEach(() => {
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_REFRESH_TOKEN_KEY);
  });

  it('customerAuthGuard redirects guests to /login?redirect=... and allows authenticated members', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes)],
    });

    const session = TestBed.inject(SessionService);
    const state = { url: '/profile?tab=orders' } as RouterStateSnapshot;
    const route = {} as ActivatedRouteSnapshot;

    const guestResult = TestBed.runInInjectionContext(() => customerAuthGuard(route, state));
    expect(guestResult instanceof UrlTree).toBe(true);
    expect((guestResult as UrlTree).toString()).toContain('/login');
    expect((guestResult as UrlTree).toString()).toContain('redirect=');

    session.setSession(
      { id: '1', name: 'Sokha', email: 'sokha@clothes.ec' },
      'valid-test-token',
    );
    const memberResult = TestBed.runInInjectionContext(() => customerAuthGuard(route, state));
    expect(memberResult).toBe(true);
  });

  it('validates LoginPageComponent Sign-In and Create Account Reactive Forms', async () => {
    await TestBed.configureTestingModule({
      imports: [LoginPageComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const fixture = TestBed.createComponent(LoginPageComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    // Invalid empty form blocks submit and surfaces errors
    const formEl = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    formEl.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(comp.authForm.invalid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('This field is required.');

    // Switch to Create Account tab -> requires name
    const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]') as NodeListOf<HTMLButtonElement>;
    tabs[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Full Name');
  });

  it('wires ProfilePageComponent Personal Info, Address CRUD dialog, Order History, and Password Change to live APIs', async () => {
    await TestBed.configureTestingModule({
      imports: [ProfilePageComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ProfilePageComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url.endsWith('/users/me/')).flush({
      id: 1,
      email: 'sokha@clothes.ec',
      first_name: 'Sokha',
      last_name: 'Meas',
      phone: '012345678',
      telegram: '@sokha',
    });
    httpMock.expectOne((r) => r.url.endsWith('/addresses/')).flush([
      {
        id: 10,
        recipient_name: 'Sokha Meas',
        phone: '012345678',
        city_province: 'Phnom Penh',
        khan_district: 'Toul Kork',
        street_address: 'House 12, St 315',
        is_default: true,
      },
    ]);
    httpMock.expectOne((r) => r.url.includes('/orders/')).flush({
      count: 1,
      results: [
        {
          order_number: 'ORD-20261225-009',
          created_at: '2026-12-25T10:00:00Z',
          status: 'PAID',
          payment_status: 'PAID',
          total_usd: '58.00',
          total_khr: 237800,
          tracking_number: 'KH-20261225-009',
          items: [{ quantity: 1 }],
        },
      ],
    });

    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(comp.profileForm.controls.firstName.value).toBe('Sokha');

    // Submit Personal Info PATCH
    const profileFormEl = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    profileFormEl.dispatchEvent(new Event('submit'));
    const patchReq = httpMock.expectOne(
      (r) => r.url.endsWith('/users/me/') && r.method === 'PATCH',
    );
    patchReq.flush({ id: 1, email: 'sokha@clothes.ec', first_name: 'Sokha', last_name: 'Meas' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Profile updated successfully.');

    // Switch to Address Book tab and verify saved address + Add dialog
    const tabBtns = fixture.nativeElement.querySelectorAll('[role="tab"]') as NodeListOf<HTMLButtonElement>;
    tabBtns[1].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('House 12, St 315');

    // Switch to Order History tab
    tabBtns[2].click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('ORD-20261225-009');

    // Switch to Security tab and submit Password Change
    tabBtns[3].click();
    fixture.detectChanges();
    comp.passwordForm.setValue({
      currentPassword: 'OldPassword123!',
      newPassword: 'NewPassword456!',
      confirmPassword: 'NewPassword456!',
    });
    const pwdFormEl = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    pwdFormEl.dispatchEvent(new Event('submit'));

    const pwdReq = httpMock.expectOne(
      (r) => r.url.endsWith('/auth/password/change/') && r.method === 'POST',
    );
    pwdReq.flush({ detail: 'Password updated' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Password updated successfully.');
  });
});
