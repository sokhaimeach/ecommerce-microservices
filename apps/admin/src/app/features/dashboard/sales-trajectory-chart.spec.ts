import { TestBed } from '@angular/core/testing';
import { SalesTrajectoryPoint } from '@ec/types';
import {
  SalesTrajectoryChartComponent,
  computePeriodDeltaPercent,
  formatDeltaLabel,
} from './sales-trajectory-chart';

describe('SalesTrajectoryChartComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SalesTrajectoryChartComponent],
    }).compileComponents();
  });

  it('computes period-over-period delta honestly and formats zero baseline as --', () => {
    const zeroPrior: SalesTrajectoryPoint[] = [
      { date: '2026-12-20', revenueUsd: 0, ordersCount: 0, paidOrdersCount: 0 },
      { date: '2026-12-21', revenueUsd: 120, ordersCount: 2, paidOrdersCount: 2 },
    ];
    expect(computePeriodDeltaPercent(zeroPrior, 'revenue')).toBeNull();
    expect(formatDeltaLabel(null)).toBe('--');

    const growing: SalesTrajectoryPoint[] = [
      { date: '2026-12-20', revenueUsd: 100, ordersCount: 2, paidOrdersCount: 2 },
      { date: '2026-12-21', revenueUsd: 100, ordersCount: 2, paidOrdersCount: 2 },
      { date: '2026-12-22', revenueUsd: 150, ordersCount: 3, paidOrdersCount: 3 },
      { date: '2026-12-23', revenueUsd: 150, ordersCount: 3, paidOrdersCount: 3 },
    ];
    expect(computePeriodDeltaPercent(growing, 'revenue')).toBe(50);
    expect(formatDeltaLabel(50)).toBe('+50.0%');
    expect(formatDeltaLabel(-25)).toBe('-25.0%');
  });

  it('renders honest zero-state chart when database has no activity', () => {
    const fixture = TestBed.createComponent(SalesTrajectoryChartComponent);
    fixture.componentRef.setInput('series', [
      { date: '2026-12-24', revenueUsd: 0, ordersCount: 0, paidOrdersCount: 0 },
      { date: '2026-12-25', revenueUsd: 0, ordersCount: 0, paidOrdersCount: 0 },
    ]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('No recorded activity');
    expect(host.textContent).toContain('Period delta: --');
    expect(host.textContent).not.toContain('+14.2%');
  });

  it('binds real time-series points, switches range, and emits retry on error', () => {
    const fixture = TestBed.createComponent(SalesTrajectoryChartComponent);
    let selectedRange: string | null = null;
    let retried = false;
    fixture.componentInstance.rangeChange.subscribe((r) => (selectedRange = r));
    fixture.componentInstance.retry.subscribe(() => (retried = true));

    fixture.componentRef.setInput('series', [
      { date: '2026-12-24', revenueUsd: 200, ordersCount: 4, paidOrdersCount: 4 },
      { date: '2026-12-25', revenueUsd: 300, ordersCount: 6, paidOrdersCount: 6 },
    ]);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('circle[role="button"]').length).toBe(2);
    expect(host.textContent).toContain('Period delta: +50.0%');

    const btn7d = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === '7D',
    );
    btn7d?.click();
    expect(selectedRange).toBe('7d');

    fixture.componentRef.setInput('error', 'Analytics endpoint returned 503');
    fixture.detectChanges();
    expect(host.textContent).toContain('Unable to load sales trajectory');

    const retryBtn = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Retry',
    );
    retryBtn?.click();
    expect(retried).toBe(true);
  });
});
