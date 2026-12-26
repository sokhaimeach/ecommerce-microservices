import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { SettingsPageComponent } from './settings-page';

describe('SettingsPageComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SettingsPageComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads shipping tiers and persists rate updates via PATCH /orders/admin/shipping-methods/:id/', async () => {
    const fixture = TestBed.createComponent(SettingsPageComponent);
    fixture.detectChanges();

    httpMock.expectOne(`${environment.apiUrl}/orders/admin/shipping-methods/`).flush([
      {
        id: 1,
        code: 'phnom_penh_express',
        name: 'Phnom Penh Same-Day Express',
        rate_usd: '3.50',
        estimated_delivery_days: 'Same day (2-4h)',
        is_active: true,
        updated_at: '2026-12-25T09:00:00Z',
      },
    ]);

    // Profile load + 5 readiness probes (users/me is requested twice: profile + user probe)
    const userMeReqs = httpMock.match(`${environment.apiUrl}/users/me/`);
    for (const req of userMeReqs) {
      req.flush({
        id: 1,
        email: 'admin@clothes.ec',
        username: 'admin',
        first_name: 'Admin',
        last_name: 'User',
        phone: '+855 12 000 000',
        telegram: '',
        role: 'staff',
        is_staff: true,
        is_superuser: true,
        is_active: true,
      });
    }
    httpMock.expectOne(`${environment.apiUrl}/catalog/categories/`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/orders/admin/stats/`).flush({});
    httpMock.expectOne(`${environment.apiUrl}/payments/admin/stats/`).flush({});
    httpMock.expectOne(`${environment.apiUrl}/notifications/`).flush([]);

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Phnom Penh Same-Day Express');
    expect(host.textContent).toContain('$3.50');

    // Open Edit shipping tier dialog
    const editBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('table button')).find((b) =>
      b.textContent?.includes('Edit'),
    );
    expect(editBtn).toBeTruthy();
    editBtn!.click();
    fixture.detectChanges();

    // Update rate to 4.00 and submit
    const dialogInputs = host.querySelectorAll<HTMLInputElement>(
      'app-shipping-method-dialog input',
    );
    dialogInputs[1].value = '4.00';
    dialogInputs[1].dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = host.querySelector<HTMLFormElement>('#shipping-method-form')!;
    form.dispatchEvent(new Event('submit'));

    const patchReq = httpMock.expectOne(`${environment.apiUrl}/orders/admin/shipping-methods/1/`);
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.body).toEqual({
      name: 'Phnom Penh Same-Day Express',
      rate_usd: '4.00',
      estimated_delivery_days: 'Same day (2-4h)',
      is_active: true,
    });
    patchReq.flush({
      id: 1,
      code: 'phnom_penh_express',
      name: 'Phnom Penh Same-Day Express',
      rate_usd: '4.00',
      estimated_delivery_days: 'Same day (2-4h)',
      is_active: true,
      updated_at: '2026-12-26T09:00:00Z',
    });

    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    expect(host.textContent).toContain('$4.00');
  });
});
