import { AdminProductVariant } from '../../core/services/admin-api.service';

export interface SkuMatrixColorOption {
  name: string;
  hex: string;
}

export interface SkuMatrixOptions {
  skuPrefix: string;
  sizes: readonly string[];
  colors: readonly SkuMatrixColorOption[];
  defaultStock: number;
  priceOverride?: number | null;
  existing?: readonly AdminProductVariant[];
}

function sanitizeToken(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 8);
}

/**
 * Generates deduplicated Size x Color variant rows while preserving existing SKUs.
 */
export function generateSkuMatrixVariants(options: SkuMatrixOptions): AdminProductVariant[] {
  const prefix = sanitizeToken(options.skuPrefix || 'SKU') || 'SKU';
  const existing = [...(options.existing ?? [])];
  const seenSkus = new Set(existing.map((v) => v.sku.trim().toUpperCase()));
  const stock = Math.max(0, Math.floor(Number(options.defaultStock) || 0));

  const generated: AdminProductVariant[] = [];
  for (const color of options.colors) {
    const colorName = color.name.trim();
    if (!colorName) continue;
    const colorCode = sanitizeToken(colorName).slice(0, 4) || 'CLR';

    for (const rawSize of options.sizes) {
      const size = rawSize.trim().toUpperCase();
      if (!size) continue;
      const sku = `${prefix}-${colorCode}-${sanitizeToken(size)}`;
      if (seenSkus.has(sku)) continue;
      seenSkus.add(sku);

      generated.push({
        sku,
        size,
        color: colorName,
        color_hex: color.hex || '#161615',
        stock,
        price_override:
          options.priceOverride !== undefined && options.priceOverride !== null
            ? options.priceOverride
            : null,
        is_default: existing.length === 0 && generated.length === 0,
        is_active: true,
      });
    }
  }

  return [...existing, ...generated];
}
