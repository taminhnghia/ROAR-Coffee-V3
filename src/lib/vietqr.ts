export const ROAR_OFFICIAL_SOCIALS = {
  domain: 'https://roarcoffee.vn',
  facebookUrl: 'https://www.facebook.com/RoArCoffee.vn',
  youtubeUrl: 'https://www.youtube.com/@RoArCoffeeShorts',
  zaloPhone: '0904313192',
  zaloDisplay: '0904 313 192',
  zaloUrl: 'https://zalo.me/0904313192',
  hotlineDisplay: '0904 313 192',
  hotlineTel: 'tel:0904313192',
  email: 'hello@roarcoffee.vn',
  b2bEmail: 'b2b@roarcoffee.vn',
} as const;

export interface RoarBankConfig {
  bankCode: string;
  bankNameVi: string;
  bankNameEn: string;
  accountNumber: string;
  accountNumberFormatted: string;
  accountName: string;
}

export function getRoarBankConfig(settings?: Record<string, string>): RoarBankConfig {
  const bankCode = String(settings?.bank_code || settings?.vietqr_bank_code || 'VCB').trim().toUpperCase() || 'VCB';
  const rawAcc = String(settings?.bank_account_no || settings?.vietqr_account_no || '102866889999').replace(/\s+/g, '');
  const accountNumber = rawAcc || '102866889999';
  const accountNumberFormatted = accountNumber.replace(/(\d{4})(?=\d)/g, '$1 ');
  const accountName = String(settings?.bank_account_name || settings?.vietqr_account_name || 'ROAR COFFEE VIETNAM').trim().toUpperCase();
  const bankNameVi = String(settings?.bank_name_vi || settings?.bank_name || (bankCode === 'VCB' ? 'Vietcombank (NH Ngoại Thương Việt Nam)' : bankCode)).trim();
  const bankNameEn = String(settings?.bank_name_en || settings?.bank_name || (bankCode === 'VCB' ? 'Vietcombank · VietQR NAPAS 24/7' : bankCode)).trim();

  return {
    bankCode,
    bankNameVi,
    bankNameEn,
    accountNumber,
    accountNumberFormatted,
    accountName,
  };
}

export function buildDynamicVietQrUrl(params: {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  addInfo: string;
  template?: 'compact2' | 'compact' | 'qr_only';
}): string {
  const bank = encodeURIComponent(params.bankCode.trim().toUpperCase());
  const acc = encodeURIComponent(params.accountNumber.replace(/\s+/g, ''));
  const template = params.template || 'compact2';
  const amount = Math.max(0, Math.round(Number(params.amountVnd || 0)));
  const info = encodeURIComponent(params.addInfo.trim().slice(0, 50));
  const accName = encodeURIComponent(params.accountName.trim().slice(0, 60));
  return `https://img.vietqr.io/image/${bank}-${acc}-${template}.png?amount=${amount}&addInfo=${info}&accountName=${accName}`;
}

export function getOfficialZaloUrl(settings?: Record<string, string>): string {
  const digits = String(settings?.zalo_phone || settings?.hotline || ROAR_OFFICIAL_SOCIALS.zaloPhone).replace(/\D/g, '') || ROAR_OFFICIAL_SOCIALS.zaloPhone;
  const custom = String(settings?.zalo_url || '').trim();
  if (custom.startsWith('https://zalo.me/')) return custom;
  return `https://zalo.me/${digits}`;
}

export function fireAdminNotify(payload: {
  eventType: 'order' | 'wallet_topup' | 'wallet_withdraw' | 'inquiry' | 'payment_confirmed';
  reference: string;
  title: string;
  customerName: string;
  contact: string;
  amountVnd?: number;
  summary?: string;
}): void {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return;
  void fetch('/api/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {});
}
