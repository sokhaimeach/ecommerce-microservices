import { describe, expect, it } from 'vitest';
import {
  adjustFixtureStock,
  fixtureInventory,
  fixtureOrderDetail,
  fixtureOrders,
  fixtureProducts,
  patchFixtureProduct,
} from './admin-fixtures';

describe('admin development fixtures', () => {
  it('filters and paginates the fulfillment queue', () => {
    const paid = fixtureOrders({ payment_status: 'PAID', limit: 2 });
    expect(paid.count).toBeGreaterThan(2);
    expect(paid.results).toHaveLength(2);
    expect(paid.results.every((order) => order.payment_status === 'PAID')).toBe(true);
  });

  it('provides a complete order detail suitable for the management UI', () => {
    const order = fixtureOrderDetail('CEC-10482');
    expect(order.customer_name).toBe('Sophea Chan');
    expect(order.items).toHaveLength(1);
    expect(order.total_usd).toBeGreaterThan(0);
  });

  it('supports local product and inventory interactions', () => {
    const original = fixtureProducts({ search: 'Studio Relaxed Blazer' }).results[0];
    const toggled = patchFixtureProduct(original.id, { is_active: !original.is_active });
    expect(toggled.is_active).toBe(!original.is_active);

    const item = fixtureInventory({ limit: 1 }).results[0];
    adjustFixtureStock({ variant_id: item.id, quantity_change: 2, movement_type: 'RESTOCK' });
    const updated = fixtureInventory({ search: item.sku }).results[0];
    expect(updated.stock).toBe(item.stock + 2);
  });
});
