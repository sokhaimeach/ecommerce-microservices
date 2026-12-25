import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { routes } from '../app.routes';
import { StorefrontShellComponent } from './components/storefront-shell/storefront-shell';

describe('Storefront Shell, Mega-Menu, Predictive Search Drawer & Footer (TASK-026)', () => {
  beforeEach(async () => {
    localStorage.removeItem('ec-recent-searches');
    await TestBed.configureTestingModule({
      imports: [StorefrontShellComponent],
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it('toggles desktop mega-menu disclosure and closes on Escape', async () => {
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    fixture.detectChanges();

    const catReq = httpMock.expectOne((req) => req.url.endsWith('/catalog/categories/'));
    catReq.flush([{ name: 'Linen Shirts', slug: 'linen-shirts' }]);
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    const menButton = Array.from(
      fixture.nativeElement.querySelectorAll('nav[aria-label="Primary Navigation"] button') as NodeListOf<HTMLButtonElement>,
    ).find((btn) => btn.textContent?.includes('Men'));
    expect(menButton).toBeTruthy();
    expect(menButton?.getAttribute('aria-expanded')).toBe('false');

    menButton?.click();
    fixture.detectChanges();
    expect(menButton?.getAttribute('aria-expanded')).toBe('true');

    const megaPanel = fixture.nativeElement.querySelector('#storefront-mega-menu') as HTMLElement;
    expect(megaPanel).toBeTruthy();
    expect(megaPanel.textContent).toContain("Men's Wardrobe");
    expect(megaPanel.textContent).toContain('Linen Shirts');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#storefront-mega-menu')).toBeNull();
  });

  it('toggles mobile navigation drawer open and closed', async () => {
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    fixture.detectChanges();

    httpMock.expectOne((req) => req.url.endsWith('/catalog/categories/')).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const menuBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Open navigation menu"]',
    ) as HTMLButtonElement;
    expect(menuBtn.getAttribute('aria-expanded')).toBe('false');

    menuBtn.click();
    fixture.detectChanges();
    expect(menuBtn.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('nav[aria-label="Mobile Navigation"]')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('nav[aria-label="Mobile Navigation"]')).toBeNull();
  });

  it('debounces predictive search, renders results and empty state, and supports keyboard navigation', async () => {
    vi.useFakeTimers();
    try {
      const httpMock = TestBed.inject(HttpTestingController);
      const router = TestBed.inject(Router);
      const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

      const fixture = TestBed.createComponent(StorefrontShellComponent);
      fixture.detectChanges();

      httpMock.expectOne((req) => req.url.endsWith('/catalog/categories/')).flush([
        { name: 'Linen Shirts', slug: 'linen-shirts' },
      ]);
      await Promise.resolve();
      fixture.detectChanges();

      // Open search drawer via trigger button
      const searchTrigger = fixture.nativeElement.querySelector(
        'button[aria-label="Open catalog search"]',
      ) as HTMLButtonElement;
      searchTrigger.click();
      fixture.detectChanges();

      const searchInput = fixture.nativeElement.querySelector(
        'input[aria-label="Search garments, fabrics, or categories"]',
      ) as HTMLInputElement;
      expect(searchInput).toBeTruthy();

      searchInput.value = 'linen';
      searchInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      // Debounce timer has not fired yet
      httpMock.expectNone((req) => req.url.includes('/catalog/products/'));

      vi.advanceTimersByTime(260);

      const searchReq = httpMock.expectOne(
        (req) => req.url.includes('/catalog/products/') && req.params.get('search') === 'linen',
      );
      searchReq.flush({
        results: [
          {
            id: 42,
            slug: 'relaxed-linen-shirt',
            title: 'Relaxed Linen Shirt',
            price: '58.00',
            thumbnail: '/brand/logo-mark.svg',
            fabric: 'European Flax Linen',
          },
        ],
      });

      await Promise.resolve();
      await Promise.resolve();
      fixture.detectChanges();

      const listbox = fixture.nativeElement.querySelector('[role="listbox"]') as HTMLElement;
      expect(listbox).toBeTruthy();
      expect(listbox.textContent).toContain('Relaxed Linen Shirt');

      // Keyboard ArrowDown + Enter navigates to selected product
      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      fixture.detectChanges();
      listbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      fixture.detectChanges();

      expect(navSpy).toHaveBeenCalledWith(['/products', 'relaxed-linen-shirt']);

      // Re-open search and test empty state
      searchTrigger.click();
      fixture.detectChanges();
      const input2 = fixture.nativeElement.querySelector(
        'input[aria-label="Search garments, fabrics, or categories"]',
      ) as HTMLInputElement;
      input2.value = 'nonexistent-xyz';
      input2.dispatchEvent(new Event('input'));
      vi.advanceTimersByTime(260);

      const emptyReq = httpMock.expectOne(
        (req) =>
          req.url.includes('/catalog/products/') && req.params.get('search') === 'nonexistent-xyz',
      );
      emptyReq.flush({ results: [] });

      await Promise.resolve();
      await Promise.resolve();
      fixture.detectChanges();

      expect(fixture.nativeElement.textContent).toContain('No matching pieces');
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders top utility bar and redesigned footer without fake coupon codes', async () => {
    const httpMock = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(StorefrontShellComponent);
    fixture.detectChanges();

    httpMock.expectOne((req) => req.url.endsWith('/catalog/categories/')).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Complimentary Phnom Penh Standard delivery on orders over');
    expect(text).toContain('Bakong KHQR');
    expect(text).toContain('Cash on Delivery (USD / KHR)');
    expect(text).not.toContain('WELCOME10');
  });
});
