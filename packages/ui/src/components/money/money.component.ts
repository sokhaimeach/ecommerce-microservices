import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export const DEFAULT_KHR_EXCHANGE_RATE = 4100;

export function formatUsd(amount: number | string | null | undefined): string {
  const numeric = typeof amount === 'string' ? Number.parseFloat(amount) : Number(amount ?? 0);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatKhr(
  amountUsd: number | string | null | undefined,
  exchangeRate: number = DEFAULT_KHR_EXCHANGE_RATE,
  explicitKhr?: number | string | null,
): string {
  let khrValue: number;
  if (explicitKhr !== undefined && explicitKhr !== null && explicitKhr !== '') {
    khrValue = typeof explicitKhr === 'string' ? Number.parseFloat(explicitKhr) : explicitKhr;
  } else {
    const usd = typeof amountUsd === 'string' ? Number.parseFloat(amountUsd) : Number(amountUsd ?? 0);
    const safeUsd = Number.isFinite(usd) ? usd : 0;
    const rate = Number.isFinite(exchangeRate) && exchangeRate > 0 ? exchangeRate : DEFAULT_KHR_EXCHANGE_RATE;
    khrValue = Math.round(safeUsd * rate);
  }
  const safeKhr = Number.isFinite(khrValue) ? Math.round(khrValue) : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(safeKhr);
  return `${formatted} \u17DB`;
}

@Component({
  selector: 'ec-money',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="ec-money ec-tabular-nums"
      [class.ec-money--stacked]="layout() === 'stacked'"
      [class.ec-money--sm]="size() === 'sm'"
      [class.ec-money--lg]="size() === 'lg'"
    >
      <span class="ec-money-usd">{{ formattedUsd() }}</span>
      @if (showKhr()) {
        <span class="ec-money-khr">{{ formattedKhr() }}</span>
      }
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .ec-money {
        display: inline-flex;
        align-items: baseline;
        gap: 0.5rem;
        color: var(--ec-text-primary, #161615);
      }

      .ec-money--stacked {
        flex-direction: column;
        align-items: flex-start;
        gap: 0.125rem;
      }

      .ec-money-usd {
        font-size: var(--ec-text-body, 0.875rem);
        font-weight: 600;
        line-height: 1.3;
      }

      .ec-money--sm .ec-money-usd {
        font-size: var(--ec-text-caption, 0.75rem);
      }

      .ec-money--lg .ec-money-usd {
        font-size: var(--ec-text-h2, 1.125rem);
        font-weight: 700;
      }

      .ec-money-khr {
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 500;
        color: var(--ec-text-secondary, #575551);
        line-height: 1.3;
      }
    `,
  ],
})
export class EcMoneyComponent {
  readonly amountUsd = input.required<number | string>();
  readonly amountKhr = input<number | string | null>(null);
  readonly exchangeRate = input<number>(DEFAULT_KHR_EXCHANGE_RATE);
  readonly showKhr = input<boolean>(true);
  readonly layout = input<'inline' | 'stacked'>('inline');
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  protected readonly formattedUsd = computed(() => formatUsd(this.amountUsd()));
  protected readonly formattedKhr = computed(() =>
    formatKhr(this.amountUsd(), this.exchangeRate(), this.amountKhr()),
  );
}
