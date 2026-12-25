import { OrderStatus } from '@ec/types';

export interface OrderTransitionOption {
  readonly nextStatus: OrderStatus;
  readonly label: string;
  readonly variant: 'primary' | 'secondary' | 'danger';
  readonly requiresConfirm: boolean;
}

const TRANSITION_GRAPH: Record<string, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'PROCESSING', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const TRANSITION_META: Record<
  string,
  { label: string; variant: 'primary' | 'secondary' | 'danger'; requiresConfirm: boolean }
> = {
  CONFIRMED: { label: 'Confirm order', variant: 'primary', requiresConfirm: false },
  PROCESSING: { label: 'Start packing', variant: 'primary', requiresConfirm: false },
  SHIPPED: { label: 'Mark shipped', variant: 'primary', requiresConfirm: false },
  DELIVERED: { label: 'Mark delivered', variant: 'primary', requiresConfirm: false },
  CANCELLED: {
    label: 'Cancel & release stock',
    variant: 'danger',
    requiresConfirm: true,
  },
};

/**
 * Returns only the legal next status transitions allowed by order-service.
 * Prefers backend-provided allowedNextStatuses when available.
 */
export function getLegalOrderTransitions(
  currentStatus: string | undefined | null,
  allowedFromApi?: readonly string[] | null,
): readonly OrderTransitionOption[] {
  const normalized = (currentStatus || 'PENDING').trim().toUpperCase();
  const candidates =
    allowedFromApi && allowedFromApi.length > 0
      ? allowedFromApi.map((s) => s.trim().toUpperCase())
      : TRANSITION_GRAPH[normalized] ?? [];

  return candidates
    .filter((next) => next !== normalized && Boolean(TRANSITION_META[next]))
    .map((next) => ({
      nextStatus: next as OrderStatus,
      ...TRANSITION_META[next],
    }));
}
