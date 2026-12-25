import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideEcTheme } from '@ec/ui';
import { AdminLoginPageComponent } from './admin-login-page';

describe('AdminLoginPageComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminLoginPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideEcTheme({ defaultPreference: 'light' }),
      ],
    }).compileComponents();
  });

  it('starts with empty email and password fields (zero hardcoded credentials)', () => {
    const fixture = TestBed.createComponent(AdminLoginPageComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('input'));
    expect(inputs.length).toBe(2);
    expect(inputs[0].value).toBe('');
    expect(inputs[1].value).toBe('');
    expect(host.textContent).not.toContain('AdminPassword123');
    expect(host.textContent).not.toContain('admin@clothes.ec');
  });

  it('shows validation errors on empty form submission and toggles password visibility', () => {
    const fixture = TestBed.createComponent(AdminLoginPageComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const form = host.querySelector('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(host.textContent).toContain('Staff email is required.');
    expect(host.textContent).toContain('Password is required.');

    const toggleBtn = host.querySelector<HTMLButtonElement>('button[aria-label="Show password"]')!;
    toggleBtn.click();
    fixture.detectChanges();

    expect(host.querySelector('button[aria-label="Hide password"]')).toBeTruthy();
  });
});
