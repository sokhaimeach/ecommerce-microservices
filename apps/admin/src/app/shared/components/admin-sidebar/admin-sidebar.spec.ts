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

  it('renders the existing admin destinations', () => {
    const fixture = TestBed.createComponent(AdminSidebarComponent);
    fixture.detectChanges();

    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('nav a'),
    ).map((link) => link.textContent?.replace('↕', '').trim());

    expect(links).toEqual([
      'Dashboard',
      'Orders',
      'Dispatch',
      'Customers',
      'Products',
      'Inventory',
      'Categories',
      'Stock movements',
    ]);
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
});
