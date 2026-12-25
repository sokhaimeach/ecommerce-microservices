import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AdminCommandDialogComponent } from './admin-command-dialog';

describe('AdminCommandDialogComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCommandDialogComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('filters modules and provides direct order/SKU/customer lookups', () => {
    const fixture = TestBed.createComponent(AdminCommandDialogComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector<HTMLInputElement>('#admin-command-input');
    expect(input).toBeTruthy();

    input!.value = 'ORD-2026';
    input!.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const options = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="option"]')).map(
      (btn) => btn.textContent?.trim() ?? '',
    );
    expect(options[0]).toContain('Search orders for "ORD-2026"');
    expect(options.some((text) => text.includes('Search products and SKUs for "ORD-2026"'))).toBe(
      true,
    );
  });

  it('navigates on Enter key and emits closed', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const fixture = TestBed.createComponent(AdminCommandDialogComponent);
    let closed = false;
    fixture.componentInstance.closed.subscribe(() => (closed = true));
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const input = host.querySelector<HTMLInputElement>('#admin-command-input')!;

    input.value = 'payments';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();

    expect(navSpy).toHaveBeenCalledWith(['/payments'], { queryParams: undefined });
    expect(closed).toBe(true);
  });
});
