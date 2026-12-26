import {
  AdminInventoryValuationResponse,
  AdminSalesBreakdownResponse,
} from '../../core/services/admin-api.service';

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function row(cells: Array<string | number | null | undefined>): string {
  return cells.map(escapeCsvCell).join(',');
}

export function buildAnalyticsCsv(
  breakdown: AdminSalesBreakdownResponse,
  valuation: AdminInventoryValuationResponse | null,
): string {
  const lines: string[] = [];

  lines.push(row(['Section', 'Key', 'Metric 1', 'Metric 2', 'Revenue / Value (USD)']));
  lines.push(
    row([
      'Summary',
      `Range ${breakdown.range}`,
      `Total Orders: ${breakdown.summary.totalOrders}`,
      `Paid Orders: ${breakdown.summary.paidOrders}`,
      breakdown.summary.totalRevenueUsd.toFixed(2),
    ]),
  );
  lines.push(
    row([
      'Summary',
      'Average Order Value',
      `Cancelled: ${breakdown.summary.cancelledOrders}`,
      '',
      breakdown.summary.averageOrderValueUsd.toFixed(2),
    ]),
  );

  lines.push('');
  lines.push(row(['Payment Method', 'Orders', 'Paid Orders', 'Revenue (USD)']));
  for (const pm of breakdown.byPaymentMethod) {
    lines.push(
      row([pm.paymentMethod, pm.ordersCount, pm.paidOrdersCount, pm.revenueUsd.toFixed(2)]),
    );
  }

  lines.push('');
  lines.push(row(['Cambodia City/Province', 'Orders', 'Revenue (USD)']));
  for (const prov of breakdown.byProvince) {
    lines.push(row([prov.cityProvince, prov.ordersCount, prov.revenueUsd.toFixed(2)]));
  }

  lines.push('');
  lines.push(row(['Top SKU', 'Product Title', 'Units Sold', 'Revenue (USD)']));
  for (const sku of breakdown.topSkus) {
    lines.push(row([sku.sku, sku.productTitle, sku.unitsSold, sku.revenueUsd.toFixed(2)]));
  }

  if (valuation) {
    lines.push('');
    lines.push(row(['Inventory Valuation', 'Department', 'SKUs', 'Units', 'Retail Value (USD)']));
    lines.push(
      row([
        'Total',
        'All Active Departments',
        valuation.totalSkus,
        valuation.totalUnits,
        valuation.totalRetailValueUsd.toFixed(2),
      ]),
    );
    for (const dept of valuation.byDepartment) {
      lines.push(
        row([
          'Department',
          dept.department,
          dept.skuCount,
          dept.totalUnits,
          dept.retailValueUsd.toFixed(2),
        ]),
      );
    }
  }

  return lines.join('\r\n');
}

export function downloadUtf8Csv(filename: string, csvContent: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
