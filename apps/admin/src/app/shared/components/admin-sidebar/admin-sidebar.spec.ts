import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdminSidebarComponent } from './admin-sidebar';

describe('AdminSidebarComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSidebarComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders all 12 admin module destinations across 4 operational groups', () => {
    const fixture = TestBed.createComponent(AdminSidebarComponent);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const links = Array.from(
      host.querySelectorAll<HTMLAnchorElement>('aside nav a'),
    ).map((link) => link.textContent?.trim());

    expect(links).toEqual([
      'Dashboard',
      'Reports & Analytics',
      'Orders',
      'Payments',
      'Courier Dispatch',
      'Products',
      'Categories',
      'Inventory',
      'Stock Movements',
      'Customers',
      'Users & Roles',
      'Settings',
    ]);
  });

  it('renders the live pending order queue badge on Orders when count > 0', () => {
    const fixture = TestBed.createComponent(AdminSidebarComponent);
    fixture.componentRef.setInput('pendingOrderCount', 7);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const badge = host.querySelector('[aria-label="7 orders awaiting fulfillment"]');
    expect(badge?.textContent?.trim()).toBe('7');
  });

  it('emits the desktop collapse action', () => {
    const fixture = TestBed.createComponent(AdminSidebarComponent);
    let emitted = false;
    fixture.componentInstance.collapseToggle.subscribe(() => (emitted = true));
    fixture.detectChanges();

    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label="Collapse sidebar"]',
    );
    button?.click();

    expect(emitted).toBe(true);
  });

  it('renders mobile navigation drawer and closes on Escape', () => {
    const fixture = TestBed.createComponent(AdminSidebarComponent);
    let closed = false;
    fixture.componentInstance.closeMobile.subscribe(() => (closed = true));
    fixture.componentRef.setInput('mobileOpen', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('nav[aria-label="Mobile admin navigation"]')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(true);
  });
});
