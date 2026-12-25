/**
 * ROAR DOS 4.0 — Payment Provider Adapter (payOS REST API v2 + Extensible Interface)
 *
 * Design rules:
 * - Official payOS HMAC-SHA256 signature algorithm (alphabetically sorted key=value pairs).
 * - Constant-time signature verification via `crypto.timingSafeEqual`.
 * - VNPay / MoMo adapters are explicitly declared as unsupported until official
 *   credentials & signed SDK specs are approved (NEVER fake payment success).
 */

import crypto from 'node:crypto';

export type PaymentProviderKey =
  | 'payos'
  | 'cod'
  | 'manual_bank_transfer'
  | 'b2b_credit'
  | 'vnpay'
  | 'momo';

export interface CreatePaymentLinkInput {
  orderCode: number;
  amountVnd: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
  expiredAtUnix?: number;
  buyerName?: string;
  buyerEmail?: string;
  buyerPhone?: string;
  items?: Array<{ name: string; quantity: number; price: number }>;
}

export interface CreatePaymentLinkResult {
  ok: boolean;
  provider: PaymentProviderKey;
  paymentLinkId?: string;
  checkoutUrl?: string;
  qrCode?: string;
  status?: string;
  expiresAtIso?: string;
  errorCode?: string;
  error?: string;
  raw?: unknown;
}

export interface PaymentStatusResult {
  ok: boolean;
  provider: PaymentProviderKey;
  orderCode: number;
  paymentLinkId?: string;
  status?: 'PENDING' | 'PROCESSING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | string;
  amount?: number;
  amountPaid?: number;
  amountRemaining?: number;
  error?: string;
  raw?: unknown;
}

export interface PaymentWebhookVerification {
  valid: boolean;
  orderCode?: number;
  amount?: number;
  currency?: string;
  paymentLinkId?: string;
  reference?: string;
  code?: string;
  desc?: string;
  reason?: string;
  isVerificationEvent?: boolean;
}

export interface PaymentProviderAdapter {
  readonly provider: PaymentProviderKey;
  readonly supportsDynamicQr: boolean;
  readonly supportsAutoRefund: boolean;
  isConfigured(): boolean;
  createPaymentLink(input: CreatePaymentLinkInput): Promise<CreatePaymentLinkResult>;
  getPaymentStatus(orderCode: number): Promise<PaymentStatusResult>;
  cancelPaymentLink(orderCode: number, cancellationReason?: string): Promise<{ ok: boolean; error?: string }>;
  verifyWebhook(payload: Record<string, unknown>): PaymentWebhookVerification;
}

/**
 * Canonical payOS key=value query builder:
 * sorts object keys alphabetically, converts null/undefined to "", arrays sorted deterministically.
 */
export function buildPayOsCanonicalString(data: Record<string, unknown>): string {
  const keys = Object.keys(data).sort();
  return keys
    .map((key) => {
      const val = data[key];
      if (val === null || val === undefined || val === 'undefined' || val === 'null') {
        return `${key}=`;
      }
      if (Array.isArray(val)) {
        const sortedArr = val.map((item) => {
          if (item && typeof item === 'object') {
            const obj = item as Record<string, unknown>;
            const inner: Record<string, unknown> = {};
            for (const k of Object.keys(obj).sort()) {
              inner[k] = obj[k] === null || obj[k] === undefined ? '' : obj[k];
            }
            return inner;
          }
          return item;
        });
        return `${key}=${JSON.stringify(sortedArr)}`;
      }
      return `${key}=${String(val)}`;
    })
    .join('&');
}

export function signPayOsPayload(data: Record<string, unknown>, checksumKey: string): string {
  const canonical = buildPayOsCanonicalString(data);
  return crypto.createHmac('sha256', checksumKey).update(canonical, 'utf8').digest('hex');
}

export function timingSafeHexEquals(aHex: string, bHex: string): boolean {
  const a = Buffer.from(String(aHex || '').trim().toLowerCase(), 'utf8');
  const b = Buffer.from(String(bHex || '').trim().toLowerCase(), 'utf8');
  if (a.length === 0 || a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function buildPayOsCreateSignature(
  input: Pick<CreatePaymentLinkInput, 'amountVnd' | 'cancelUrl' | 'description' | 'orderCode' | 'returnUrl'>,
  checksumKey: string
): string {
  return signPayOsPayload(
    {
      amount: Math.round(input.amountVnd),
      cancelUrl: input.cancelUrl,
      description: input.description,
      orderCode: input.orderCode,
      returnUrl: input.returnUrl,
    },
    checksumKey
  );
}

export interface PayOsAdapterOptions {
  clientId?: string;
  apiKey?: string;
  checksumKey?: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

export class PayOsAdapter implements PaymentProviderAdapter {
  readonly provider = 'payos' as const;
  readonly supportsDynamicQr = true;
  readonly supportsAutoRefund = false; // payOS does not provide auto-refund API; requires manual approval + bank payout

  private readonly clientId: string;
  private readonly apiKey: string;
  private readonly checksumKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(opts: PayOsAdapterOptions = {}) {
    this.clientId = String(opts.clientId ?? process.env.PAYOS_CLIENT_ID ?? '').trim();
    this.apiKey = String(opts.apiKey ?? process.env.PAYOS_API_KEY ?? '').trim();
    this.checksumKey = String(opts.checksumKey ?? process.env.PAYOS_CHECKSUM_KEY ?? '').trim();
    this.baseUrl = String(opts.baseUrl ?? process.env.PAYOS_API_BASE_URL ?? 'https://api-merchant.payos.vn')
      .trim()
      .replace(/\/+$/, '');
    this.fetchFn = opts.fetchFn ?? fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.clientId && this.apiKey && this.checksumKey);
  }

  private headers(): Record<string, string> {
    return {
      'x-client-id': this.clientId,
      'x-api-key': this.apiKey,
      'Content-Type': 'application/json',
    };
  }

  async createPaymentLink(input: CreatePaymentLinkInput): Promise<CreatePaymentLinkResult> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        provider: this.provider,
        errorCode: 'payos_not_configured',
        error: 'PAYOS_CLIENT_ID, PAYOS_API_KEY, and PAYOS_CHECKSUM_KEY are required on the server.',
      };
    }

    const amount = Math.round(input.amountVnd);
    const description = String(input.description || `ROAR ${input.orderCode}`).slice(0, 25);
    const expiredAt =
      input.expiredAtUnix ?? Math.floor(Date.now() / 1000) + 15 * 60; // default 15 minutes

    const signature = buildPayOsCreateSignature(
      {
        amountVnd: amount,
        cancelUrl: input.cancelUrl,
        description,
        orderCode: input.orderCode,
        returnUrl: input.returnUrl,
      },
      this.checksumKey
    );

    const payload = {
      orderCode: input.orderCode,
      amount,
      description,
      returnUrl: input.returnUrl,
      cancelUrl: input.cancelUrl,
      expiredAt,
      ...(input.buyerName ? { buyerName: input.buyerName } : {}),
      ...(input.buyerEmail ? { buyerEmail: input.buyerEmail } : {}),
      ...(input.buyerPhone ? { buyerPhone: input.buyerPhone } : {}),
      ...(input.items && input.items.length > 0 ? { items: input.items } : {}),
      signature,
    };

    try {
      const res = await this.fetchFn(`${this.baseUrl}/v2/payment-requests`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        code?: string;
        desc?: string;
        data?: {
          paymentLinkId?: string;
          checkoutUrl?: string;
          qrCode?: string;
          status?: string;
          expiredAt?: number;
        };
      };
      if (!res.ok || json.code !== '00' || !json.data) {
        return {
          ok: false,
          provider: this.provider,
          errorCode: json.code || `http_${res.status}`,
          error: json.desc || `payOS HTTP ${res.status}`,
          raw: json,
        };
      }
      return {
        ok: true,
        provider: this.provider,
        paymentLinkId: json.data.paymentLinkId,
        checkoutUrl: json.data.checkoutUrl,
        qrCode: json.data.qrCode,
        status: json.data.status || 'PENDING',
        expiresAtIso: new Date((json.data.expiredAt ?? expiredAt) * 1000).toISOString(),
        raw: json,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        provider: this.provider,
        errorCode: 'payos_network_error',
        error: err instanceof Error ? err.message : 'payOS request failed',
      };
    }
  }

  async getPaymentStatus(orderCode: number): Promise<PaymentStatusResult> {
    if (!this.isConfigured()) {
      return { ok: false, provider: this.provider, orderCode, error: 'payOS not configured' };
    }
    try {
      const res = await this.fetchFn(`${this.baseUrl}/v2/payment-requests/${encodeURIComponent(String(orderCode))}`, {
        method: 'GET',
        headers: this.headers(),
        signal: AbortSignal.timeout(10_000),
      });
      const json = (await res.json().catch(() => ({}))) as {
        code?: string;
        desc?: string;
        data?: {
          id?: string;
          status?: string;
          amount?: number;
          amountPaid?: number;
          amountRemaining?: number;
        };
      };
      if (!res.ok || json.code !== '00' || !json.data) {
        return {
          ok: false,
          provider: this.provider,
          orderCode,
          error: json.desc || `payOS HTTP ${res.status}`,
          raw: json,
        };
      }
      return {
        ok: true,
        provider: this.provider,
        orderCode,
        paymentLinkId: json.data.id,
        status: json.data.status,
        amount: json.data.amount,
        amountPaid: json.data.amountPaid,
        amountRemaining: json.data.amountRemaining,
        raw: json,
      };
    } catch (err: unknown) {
      return {
        ok: false,
        provider: this.provider,
        orderCode,
        error: err instanceof Error ? err.message : 'payOS status lookup failed',
      };
    }
  }

  async cancelPaymentLink(orderCode: number, cancellationReason = 'Cancelled by ROAR ERP'): Promise<{ ok: boolean; error?: string }> {
    if (!this.isConfigured()) {
      return { ok: false, error: 'payOS not configured' };
    }
    try {
      const res = await this.fetchFn(
        `${this.baseUrl}/v2/payment-requests/${encodeURIComponent(String(orderCode))}/cancel`,
        {
          method: 'POST',
          headers: this.headers(),
          body: JSON.stringify({ cancellationReason: cancellationReason.slice(0, 100) }),
          signal: AbortSignal.timeout(10_000),
        }
      );
      const json = (await res.json().catch(() => ({}))) as { code?: string; desc?: string };
      if (!res.ok || json.code !== '00') {
        return { ok: false, error: json.desc || `payOS HTTP ${res.status}` };
      }
      return { ok: true };
    } catch (err: unknown) {
      return { ok: false, error: err instanceof Error ? err.message : 'payOS cancel failed' };
    }
  }

  verifyWebhook(payload: Record<string, unknown>): PaymentWebhookVerification {
    if (!this.checksumKey) {
      return { valid: false, reason: 'PAYOS_CHECKSUM_KEY not configured' };
    }
    const providedSig = String(payload.signature || '').trim();
    const data = payload.data;
    if (!providedSig || !data || typeof data !== 'object' || Array.isArray(data)) {
      return { valid: false, reason: 'Missing webhook signature or data object' };
    }
    const dataObj = data as Record<string, unknown>;
    const expectedSig = signPayOsPayload(dataObj, this.checksumKey);
    if (!timingSafeHexEquals(providedSig, expectedSig)) {
      return { valid: false, reason: 'Invalid HMAC-SHA256 webhook signature' };
    }
    const orderCode = Number(dataObj.orderCode);
    const amount = Number(dataObj.amount);
    if (!Number.isFinite(orderCode) || orderCode <= 0 || !Number.isFinite(amount) || amount <= 0) {
      return { valid: false, reason: 'Invalid orderCode or amount in webhook data' };
    }
    const description = String(dataObj.description || '');
    const isVerificationEvent = orderCode === 123 && (description.toUpperCase().includes('VQRIO123') || String(dataObj.reference || '').toUpperCase() === 'TF230204212323');
    return {
      valid: true,
      orderCode: Math.round(orderCode),
      amount: Math.round(amount),
      currency: String(dataObj.currency || 'VND').toUpperCase(),
      paymentLinkId: String(dataObj.paymentLinkId || ''),
      reference: String(dataObj.reference || ''),
      code: String(payload.code ?? dataObj.code ?? ''),
      desc: String(payload.desc ?? dataObj.desc ?? ''),
      isVerificationEvent,
    };
  }
}

export class UnsupportedPaymentAdapter implements PaymentProviderAdapter {
  readonly supportsDynamicQr = false;
  readonly supportsAutoRefund = false;
  constructor(readonly provider: 'vnpay' | 'momo') {}
  isConfigured(): boolean {
    return false;
  }
  async createPaymentLink(): Promise<CreatePaymentLinkResult> {
    return {
      ok: false,
      provider: this.provider,
      errorCode: 'unsupported_provider',
      error: `${this.provider.toUpperCase()} adapter is not enabled. Use payOS, COD, manual bank transfer, or B2B credit.`,
    };
  }
  async getPaymentStatus(orderCode: number): Promise<PaymentStatusResult> {
    return {
      ok: false,
      provider: this.provider,
      orderCode,
      error: `${this.provider.toUpperCase()} is not configured.`,
    };
  }
  async cancelPaymentLink(): Promise<{ ok: boolean; error?: string }> {
    return { ok: false, error: `${this.provider.toUpperCase()} is not configured.` };
  }
  verifyWebhook(): PaymentWebhookVerification {
    return { valid: false, reason: `${this.provider.toUpperCase()} webhook verification not enabled.` };
  }
}

export function resolvePaymentAdapter(
  provider: PaymentProviderKey,
  payosOpts?: PayOsAdapterOptions
): PaymentProviderAdapter | null {
  if (provider === 'payos') return new PayOsAdapter(payosOpts);
  if (provider === 'vnpay' || provider === 'momo') return new UnsupportedPaymentAdapter(provider);
  return null;
}
