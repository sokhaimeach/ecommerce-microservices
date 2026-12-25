import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type EcBadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'accent';

const STATUS_MAP: Readonly<Record<string, { tone: EcBadgeTone; label: string }>> = {
  // Order statuses
  PENDING: { tone: 'warning', label: 'Pending' },
  CONFIRMED: { tone: 'info', label: 'Confirmed' },
  PROCESSING: { tone: 'info', label: 'Processing' },
  PACKED: { tone: 'info', label: 'Packed' },
  SHIPPED: { tone: 'info', label: 'Shipped' },
  OUT_FOR_DELIVERY: { tone: 'warning', label: 'Out for Delivery' },
  DELIVERED: { tone: 'success', label: 'Delivered' },
  CANCELLED: { tone: 'danger', label: 'Cancelled' },
  REFUNDED: { tone: 'neutral', label: 'Refunded' },
  // Payment statuses
  UNPAID: { tone: 'warning', label: 'Unpaid' },
  PAID: { tone: 'success', label: 'Paid' },
  COMPLETED: { tone: 'success', label: 'Completed' },
  FAILED: { tone: 'danger', label: 'Failed' },
  EXPIRED: { tone: 'danger', label: 'Expired' },
  // Stock statuses
  IN_STOCK: { tone: 'success', label: 'In Stock' },
  LOW_STOCK: { tone: 'warning', label: 'Low Stock' },
  OUT_OF_STOCK: { tone: 'danger', label: 'Out of Stock' },
  // Health / active statuses
  ACTIVE: { tone: 'success', label: 'Active' },
  INACTIVE: { tone: 'neutral', label: 'Inactive' },
  HEALTHY: { tone: 'success', label: 'Healthy' },
  DEGRADED: { tone: 'warning', label: 'Degraded' },
};

export function resolveStatusBadge(status: string | null | undefined): {
  tone: EcBadgeTone;
  label: string;
} {
  if (!status) {
    return { tone: 'neutral', label: '' };
  }
  const normalized = status.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const match = STATUS_MAP[normalized];
  if (match) {
    return match;
  }
  const readable = status
    .trim()
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
  return { tone: 'neutral', label: readable };
}

@Component({
  selector: 'ec-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="ec-badge" [class]="badgeClasses()">
      @if (dot()) {
        <span class="ec-badge-dot" aria-hidden="true"></span>
      }
      @if (resolvedLabel()) {
        {{ resolvedLabel() }}
      } @else {
        <ng-content />
      }
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
      }

      .ec-badge {
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        padding: 0.1875rem 0.5rem;
        border-radius: var(--ec-radius-sm, 6px);
        border: 1px solid transparent;
        font-family: var(--ec-font-sans);
        font-size: var(--ec-text-caption, 0.75rem);
        font-weight: 600;
        line-height: 1.35;
        white-space: nowrap;
      }

      .ec-badge-dot {
        width: 0.375rem;
        height: 0.375rem;
        border-radius: 50%;
        background-color: currentColor;
        flex-shrink: 0;
      }

      .ec-badge--neutral {
        background-color: var(--ec-bg-subtle, #f2efe9);
        border-color: var(--ec-border-subtle, #e5e0d8);
        color: var(--ec-text-secondary, #575551);
      }

      .ec-badge--success {
        background-color: var(--ec-status-success-bg, #ecf5f0);
        border-color: var(--ec-status-success-border, #b9dec8);
        color: var(--ec-status-success-text, #1f5135);
      }

      .ec-badge--warning {
        background-color: var(--ec-status-warning-bg, #fef9e7);
        border-color: var(--ec-status-warning-border, #f5d98e);
        color: var(--ec-status-warning-text, #854d0e);
      }

      .ec-badge--danger {
        background-color: var(--ec-status-danger-bg, #fdf0f1);
        border-color: var(--ec-status-danger-border, #f2b8bf);
        color: var(--ec-status-danger-text, #9f1d2c);
      }

      .ec-badge--info {
        background-color: var(--ec-status-info-bg, #eff6fc);
        border-color: var(--ec-status-info-border, #b8d4ee);
        color: var(--ec-status-info-text, #1e4e79);
      }

      .ec-badge--accent {
        background-color: var(--ec-accent-soft, #f7ece8);
        border-color: var(--ec-accent-primary, #9e4f3b);
        color: var(--ec-accent-primary, #9e4f3b);
      }
    `,
  ],
})
export class EcBadgeComponent {
  readonly tone = input<EcBadgeTone | null>(null);
  readonly status = input<string | null>(null);
  readonly dot = input<boolean>(false);

  private readonly mappedStatus = computed(() => resolveStatusBadge(this.status()));

  protected readonly resolvedTone = computed<EcBadgeTone>(
    () => this.tone() ?? this.mappedStatus().tone,
  );
  protected readonly resolvedLabel = computed<string>(() =>
    this.status() ? this.mappedStatus().label : '',
  );
  protected readonly badgeClasses = computed(() => `ec-badge--${this.resolvedTone()}`);
}
