/**
 * National Bank of Cambodia (NBC) Bakong KHQR EMVCo Generator.
 */

export function crc16Ccitt(data: string): string {
  let crc = 0xffff;
  const bytes = new TextEncoder().encode(data);
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let j = 0; j < 8; j++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function formatTlv(tag: string, value: string): string {
  const valueBytes = new TextEncoder().encode(value);
  const lenStr = valueBytes.length.toString().padStart(2, '0');
  return `${tag}${lenStr}${value}`;
}

export function getAcquiringBank(accountId: string): string {
  if (accountId.includes('@')) {
    const domain = accountId.split('@')[1].trim().toLowerCase();
    const mapping: Record<string, string> = {
      bkrt: 'Bakong',
      abaa: 'ABA Bank',
      wing: 'Wing Bank',
      aclb: 'ACLEDA Bank',
      cani: 'Canadia Bank',
      stpc: 'Sathapana Bank',
      ftbc: 'FTB Bank',
      vdbc: 'Vattanac Bank',
      ppcb: 'PPCBank',
    };
    return mapping[domain] || 'Bakong';
  }
  return 'Bakong';
}

export interface KhqrOptions {
  accountId: string;
  merchantName?: string;
  merchantCity?: string;
  amount: number;
  currency?: 'USD' | 'KHR';
  billNumber?: string;
  storeLabel?: string;
  phoneNumber?: string;
  acquiringBank?: string;
  expirationDays?: number;
}

export function buildBakongKhqr(options: KhqrOptions): { qr: string; md5?: string } {
  const {
    accountId,
    merchantName = 'DevClothes',
    merchantCity = 'Phnom Penh',
    amount,
    currency = 'USD',
    billNumber = '',
    storeLabel = 'DevClothes',
    phoneNumber = '',
    acquiringBank = '',
    expirationDays = 1,
  } = options;

  let payload = formatTlv('00', '01');
  payload += formatTlv('01', '12');

  const cleanAccountId = accountId.trim();
  const subTag00 = formatTlv('00', cleanAccountId);
  const bank = (acquiringBank || getAcquiringBank(cleanAccountId)).trim();
  const subTag02 = formatTlv('02', bank);
  payload += formatTlv('29', subTag00 + subTag02);

  payload += formatTlv('52', '5999');
  const currencyCode = currency.toUpperCase() === 'USD' ? '840' : '116';
  payload += formatTlv('53', currencyCode);

  let amountStr = amount.toFixed(2).replace(/\.?0+$/, '');
  if (!amountStr || amountStr === '0') amountStr = '1';
  payload += formatTlv('54', amountStr);

  payload += formatTlv('58', 'KH');
  payload += formatTlv('59', merchantName.slice(0, 25));
  payload += formatTlv('60', merchantCity.slice(0, 15));

  let addData = '';
  if (storeLabel) {
    addData += formatTlv('03', storeLabel.slice(0, 25));
  }
  if (billNumber) {
    addData += formatTlv('01', billNumber.slice(0, 25));
  }
  if (phoneNumber) {
    addData += formatTlv('02', phoneNumber.slice(0, 25));
  }
  if (addData) {
    payload += formatTlv('62', addData);
  }

  const nowMs = Date.now();
  const expMs = nowMs + expirationDays * 86400 * 1000;
  const tag99Sub00 = formatTlv('00', String(nowMs));
  const tag99Sub01 = formatTlv('01', String(expMs));
  payload += formatTlv('99', tag99Sub00 + tag99Sub01);

  const preCrc = payload + '6304';
  const checksum = crc16Ccitt(preCrc);

  return { qr: preCrc + checksum };
}
