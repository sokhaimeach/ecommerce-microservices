import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import {
  DEFAULT_THEME_STORAGE_KEY,
  EcButtonComponent,
  EcButtonLinkDirective,
  EcCheckboxComponent,
  EcFormFieldComponent,
  EcInputComponent,
  EcSelectComponent,
  EcSelectOption,
  EcSwitchComponent,
  EcTextareaComponent,
  EcThemeToggleComponent,
  provideEcTheme,
  ThemeService,
} from '@ec/ui';

@Component({
  standalone: true,
  imports: [
    ReactiveFormsModule,
    EcThemeToggleComponent,
    EcButtonComponent,
    EcButtonLinkDirective,
    EcFormFieldComponent,
    EcInputComponent,
    EcTextareaComponent,
    EcSelectComponent,
    EcCheckboxComponent,
    EcSwitchComponent,
  ],
  template: `
    <ec-theme-toggle [mode]="toggleMode" />

    <form [formGroup]="form" (ngSubmit)="submitted = true">
      <ec-form-field
        label="Email address"
        hint="We send receipts here."
        [error]="emailError"
        [required]="true"
      >
        <ec-input formControlName="email" type="email" placeholder="you@example.com" />
      </ec-form-field>

      <ec-form-field label="Password">
        <ec-input formControlName="password" type="password" />
      </ec-form-field>

      <ec-form-field label="Catalog search">
        <ec-input formControlName="query" type="search" />
      </ec-form-field>

      <ec-form-field label="Delivery note">
        <ec-textarea formControlName="note" [maxlength]="120" />
      </ec-form-field>

      <ec-form-field label="Province">
        <ec-select
          formControlName="province"
          placeholder="Select province"
          [options]="provinces"
        />
      </ec-form-field>

      <ec-checkbox formControlName="agree" label="Accept delivery terms" />
      <ec-switch formControlName="smsAlerts" label="SMS updates" />

      <ec-button
        type="submit"
        variant="primary"
        [loading]="isLoading"
        [disabled]="isDisabled"
        (pressed)="clicks = clicks + 1"
      >
        Place Order
      </ec-button>

      <a ecButton ecButtonVariant="outline" href="/catalog">Browse Catalog</a>
    </form>
  `,
})
class TestUiHostComponent {
  toggleMode: 'segmented' | 'icon' = 'segmented';
  emailError: string | null = null;
  isLoading = false;
  isDisabled = false;
  submitted = false;
  clicks = 0;

  readonly provinces: readonly EcSelectOption[] = [
    { value: 'phnom-penh', label: 'Phnom Penh' },
    { value: 'siem-reap', label: 'Siem Reap' },
  ];

  readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('secret123', { nonNullable: true }),
    query: new FormControl('linen', { nonNullable: true }),
    note: new FormControl('Leave at reception', { nonNullable: true }),
    province: new FormControl('phnom-penh', { nonNullable: true }),
    agree: new FormControl(false, { nonNullable: true }),
    smsAlerts: new FormControl(true, { nonNullable: true }),
  });
}

describe('@ec/ui Foundation (ThemeService, Button & Form Primitives)', () => {
  beforeEach(() => {
    localStorage.removeItem(DEFAULT_THEME_STORAGE_KEY);
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
  });

  it('switches Light, Dark, and System themes and updates document attributes', async () => {
    let mediaListeners: Array<(e: MediaQueryListEvent) => void> = [];
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: (_type: string, cb: (e: MediaQueryListEvent) => void) => {
          mediaListeners.push(cb);
        },
        removeEventListener: (_type: string, cb: (e: MediaQueryListEvent) => void) => {
          mediaListeners = mediaListeners.filter((item) => item !== cb);
        },
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => true,
      }),
    });

    try {
      await TestBed.configureTestingModule({
        providers: [provideEcTheme({ defaultPreference: 'light' })],
      }).compileComponents();

      const themeService = TestBed.inject(ThemeService);
      expect(themeService.preference()).toBe('light');
      expect(themeService.resolvedTheme()).toBe('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');

      themeService.setPreference('dark');
      expect(themeService.isDark()).toBe(true);
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(localStorage.getItem(DEFAULT_THEME_STORAGE_KEY)).toBe('dark');

      themeService.setPreference('system');
      expect(themeService.resolvedTheme()).toBe('dark');

      mediaListeners.forEach((cb) => cb({ matches: false } as MediaQueryListEvent));
      expect(themeService.resolvedTheme()).toBe('light');
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');

      themeService.toggle();
      expect(themeService.resolvedTheme()).toBe('dark');
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('renders accessible <ec-theme-toggle> segmented radios and icon button', async () => {
    await TestBed.configureTestingModule({
      imports: [TestUiHostComponent],
      providers: [provideEcTheme({ defaultPreference: 'light' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(TestUiHostComponent);
    fixture.detectChanges();

    const radios = fixture.nativeElement.querySelectorAll('[role="radio"]') as NodeListOf<HTMLButtonElement>;
    expect(radios.length).toBe(3);
    expect(radios[0].getAttribute('aria-checked')).toBe('true');

    radios[1].click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(radios[1].getAttribute('aria-checked')).toBe('true');

    fixture.componentInstance.toggleMode = 'icon';
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    const iconBtn = fixture.nativeElement.querySelector('.ec-theme-icon-btn') as HTMLButtonElement;
    expect(iconBtn).toBeTruthy();
    expect(iconBtn.getAttribute('aria-label')).toBe('Switch to light mode');
    iconBtn.click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('wires <ec-form-field> label[for], aria-describedby, role="alert", and Reactive Forms CVA', async () => {
    await TestBed.configureTestingModule({
      imports: [TestUiHostComponent],
      providers: [provideEcTheme({ defaultPreference: 'light' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(TestUiHostComponent);
    const host = fixture.componentInstance;
    host.emailError = 'Enter a valid email address.';
    fixture.detectChanges();

    const label = fixture.nativeElement.querySelector('label.ec-field-label') as HTMLLabelElement;
    const emailInput = fixture.nativeElement.querySelector('input[type="email"]') as HTMLInputElement;
    const errorEl = fixture.nativeElement.querySelector('p[role="alert"]') as HTMLParagraphElement;
    const hintEl = fixture.nativeElement.querySelector('p.ec-field-hint') as HTMLParagraphElement;

    expect(label.getAttribute('for')).toBe(emailInput.id);
    expect(emailInput.getAttribute('aria-invalid')).toBe('true');
    expect(emailInput.getAttribute('aria-describedby')).toContain(errorEl.id);
    expect(emailInput.getAttribute('aria-describedby')).toContain(hintEl.id);

    emailInput.value = 'sokha@clothes.ec';
    emailInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.form.controls.email.value).toBe('sokha@clothes.ec');

    // Password toggle
    const passwordInput = fixture.nativeElement.querySelector('input[type="password"]') as HTMLInputElement;
    const toggleBtn = fixture.nativeElement.querySelector('button[aria-label="Show password"]') as HTMLButtonElement;
    expect(passwordInput.value).toBe('secret123');
    toggleBtn.click();
    fixture.detectChanges();
    expect(passwordInput.type).toBe('text');
    expect(toggleBtn.getAttribute('aria-label')).toBe('Hide password');

    // Search clear button
    const clearBtn = fixture.nativeElement.querySelector('button[aria-label="Clear input"]') as HTMLButtonElement;
    expect(clearBtn).toBeTruthy();
    clearBtn.click();
    fixture.detectChanges();
    expect(host.form.controls.query.value).toBe('');

    // Textarea + counter
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = 'Call on arrival';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.form.controls.note.value).toBe('Call on arrival');
    expect(fixture.nativeElement.querySelector('.ec-textarea-count')?.textContent?.trim()).toBe('15 / 120');

    // Select
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    select.value = 'siem-reap';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.form.controls.province.value).toBe('siem-reap');

    // Checkbox
    const checkbox = fixture.nativeElement.querySelector('input[type="checkbox"]') as HTMLInputElement;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.form.controls.agree.value).toBe(true);

    // Switch
    const switchBtn = fixture.nativeElement.querySelector('button[role="switch"]') as HTMLButtonElement;
    expect(switchBtn.getAttribute('aria-checked')).toBe('true');
    switchBtn.click();
    fixture.detectChanges();
    expect(host.form.controls.smsAlerts.value).toBe(false);
    expect(switchBtn.getAttribute('aria-checked')).toBe('false');
  });

  it('locks <ec-button> with aria-busy when loading and prevents clicks when disabled', async () => {
    await TestBed.configureTestingModule({
      imports: [TestUiHostComponent],
      providers: [provideEcTheme({ defaultPreference: 'light' })],
    }).compileComponents();

    const fixture = TestBed.createComponent(TestUiHostComponent);
    const host = fixture.componentInstance;
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('ec-button button') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(host.clicks).toBe(1);

    host.isLoading = true;
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(fixture.nativeElement.querySelector('.ec-btn-spinner')).toBeTruthy();

    button.click();
    expect(host.clicks).toBe(1);

    const link = fixture.nativeElement.querySelector('a[ecButton]') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/catalog');
    expect(link.getAttribute('data-ec-button-variant')).toBe('outline');
  });
});
