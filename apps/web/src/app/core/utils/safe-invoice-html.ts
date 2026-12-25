import { Order } from '@ec/types';
import { formatKhr, formatUsd } from '@ec/ui';

export function escapeHtml(raw: string | number | null | undefined): string {
  const text = raw === null || raw === undefined ? '' : String(raw);
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildSafeInvoiceHtml(order: Order): string {
  const rows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e0d8;">
          <strong>${escapeHtml(item.title)}</strong>
          <div style="font-size:12px;color:#575551;">
            ${escapeHtml(item.sku || '')}
            ${item.selectedSize ? ' · Size ' + escapeHtml(item.selectedSize) : ''}
            ${item.selectedColor ? ' · ' + escapeHtml(item.selectedColor) : ''}
          </div>
        </td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e0d8;text-align:center;">${escapeHtml(item.quantity)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e0d8;text-align:right;">${escapeHtml(formatUsd(item.price))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e5e0d8;text-align:right;">${escapeHtml(formatUsd(item.price * item.quantity))}</td>
      </tr>`,
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Tax Invoice ${escapeHtml(order.id)} - CLOTHES Apparel Co.</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;color:#161615;max-width:760px;margin:32px auto;padding:24px;border:1px solid #e5e0d8;">
  <header style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #161615;padding-bottom:16px;">
    <div>
      <h1 style="margin:0;font-size:22px;letter-spacing:0.12em;">CLOTHES</h1>
      <p style="margin:4px 0 0;font-size:12px;color:#575551;">Refined Atelier · Toul Kork, Phnom Penh, Cambodia</p>
    </div>
    <div style="text-align:right;font-size:12px;">
      <strong>TAX INVOICE</strong><br />
      Order: ${escapeHtml(order.id)}<br />
      Date: ${escapeHtml(order.createdAt)}
    </div>
  </header>
  <section style="margin:20px 0;font-size:13px;">
    <strong>Bill &amp; Ship To:</strong><br />
    ${escapeHtml(order.customer.name)}<br />
    ${escapeHtml(order.customer.phone)} · ${escapeHtml(order.customer.email)}<br />
    ${escapeHtml(order.customer.address)}
  </section>
  <table style="width:100%;border-collapse:collapse;font-size:13px;">
    <thead>
      <tr style="background:#f2efe9;text-align:left;">
        <th style="padding:8px;">Item</th>
        <th style="padding:8px;text-align:center;">Qty</th>
        <th style="padding:8px;text-align:right;">Unit</th>
        <th style="padding:8px;text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
  <section style="margin-top:20px;text-align:right;font-size:14px;">
    <div>Subtotal: ${escapeHtml(formatUsd(order.subtotal))}</div>
    <div>Shipping: ${escapeHtml(formatUsd(order.shippingCost ?? 0))}</div>
    <div style="margin-top:8px;font-size:18px;font-weight:700;">
      Total: ${escapeHtml(formatUsd(order.total))} (${escapeHtml(formatKhr(order.total, 4100, order.totalKhr))})
    </div>
  </section>
</body>
</html>`;
}
