import { generateSkuMatrixVariants } from './sku-matrix.util';

describe('generateSkuMatrixVariants', () => {
  it('generates deterministic Size x Color SKU combinations', () => {
    const rows = generateSkuMatrixVariants({
      skuPrefix: 'ATEL',
      sizes: ['S', 'M', 'L'],
      colors: [
        { name: 'Sumi Black', hex: '#161615' },
        { name: 'Linen', hex: '#FAF8F5' },
      ],
      defaultStock: 12,
    });

    expect(rows.length).toBe(6);
    expect(rows.map((r) => r.sku)).toEqual([
      'ATEL-SUMI-S',
      'ATEL-SUMI-M',
      'ATEL-SUMI-L',
      'ATEL-LINE-S',
      'ATEL-LINE-M',
      'ATEL-LINE-L',
    ]);
    expect(rows[0].is_default).toBe(true);
    expect(rows[1].is_default).toBe(false);
    expect(rows.every((r) => r.stock === 12)).toBe(true);
  });

  it('deduplicates against existing SKUs while preserving existing rows', () => {
    const rows = generateSkuMatrixVariants({
      skuPrefix: 'ATEL',
      sizes: ['S', 'M'],
      colors: [{ name: 'Sumi Black', hex: '#161615' }],
      defaultStock: 20,
      existing: [
        { sku: 'ATEL-SUMI-S', size: 'S', color: 'Sumi Black', stock: 5, is_default: true },
      ],
    });

    expect(rows.length).toBe(2);
    expect(rows[0].stock).toBe(5);
    expect(rows[1].sku).toBe('ATEL-SUMI-M');
    expect(rows[1].stock).toBe(20);
  });
});
