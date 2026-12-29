import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dispatchAdminNotification } from '../notify.ts';

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const alreadyParsed = (req as unknown as { body?: unknown }).body;
  if (alreadyParsed && typeof alreadyParsed === 'object') {
    return alreadyParsed as Record<string, unknown>;
  }
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > 64 * 1024) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function timingSafeSecretEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(expected.trim());
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractIncomingSecret(req: IncomingMessage): string {
  const auth = String(req.headers.authorization || '').trim();
  if (/^(Bearer|Apikey)\s+/i.test(auth)) {
    return auth.replace(/^(Bearer|Apikey)\s+/i, '').trim();
  }
  const direct =
    req.headers['x-webhook-secret'] ||
    req.headers['x-roar-secret'] ||
    req.headers['secure-token'] ||
    '';
  return String(Array.isArray(direct) ? direct[0] : direct).trim();
}

interface NormalizedBankTx {
  reference: string;
  amountVnd: number;
  content: string;
  gateway: string;
  transactionDate: string;
}

function extractTransactions(body: Record<string, unknown>): NormalizedBankTx[] {
  // Support SePay single payload, Casso { data: [...] }, and PayOS { data: { ... } }
  const rawList: Array<Record<string, unknown>> = Array.isArray(body.data)
    ? (body.data as Array<Record<string, unknown>>)
    : body.data && typeof body.data === 'object'
      ? [body.data as Record<string, unknown>]
      : [body];

  return rawList
    .map((tx) => {
      const amount = Math.round(
        Number(tx.transferAmount ?? tx.amount ?? tx.creditAmount ?? tx.transfer_amount ?? 0)
      );
      const content = String(
        tx.content ?? tx.description ?? tx.addInfo ?? tx.transferContent ?? ''
      )
        .trim()
        .slice(0, 400);
      const reference = String(
        tx.referenceCode ?? tx.reference ?? tx.tid ?? tx.id ?? tx.code ?? ''
      )
        .trim()
        .slice(0, 64);
      const gateway = String(tx.gateway ?? tx.bankName ?? tx.bank_brand_name ?? 'VietQR').slice(0, 40);
      const transactionDate = String(tx.transactionDate ?? tx.when ?? new Date().toISOString()).slice(0, 40);
      return {
        reference: reference || `BANK-${Date.now().toString(36).toUpperCase()}`,
        amountVnd: Number.isFinite(amount) ? Math.max(0, amount) : 0,
        content,
        gateway,
        transactionDate,
      };
    })
    .filter((tx) => tx.amountVnd > 0 && tx.content.length > 0);
}

function matchBusinessCode(content: string): { kind: 'order' | 'wallet_topup' | 'unknown'; code: string } {
  const upper = content.toUpperCase();
  const topupMatch = upper.match(/\b(TOPUP[-_A-Z0-9]{4,32})\b/);
  if (topupMatch) return { kind: 'wallet_topup', code: topupMatch[1] };
  const orderMatch = upper.match(/\b(RC[-_]?[A-Z0-9]{4,32})\b/);
  if (orderMatch) return { kind: 'order', code: orderMatch[1] };
  return { kind: 'unknown', code: '' };
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        endpoint: '/api/webhooks/vietqr',
        mode: 'notification_only_no_ledger_mutation',
        configured: Boolean((process.env.ROAR_VIETQR_WEBHOOK_SECRET || '').trim()),
      })
    );
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  const configuredSecret = (process.env.ROAR_VIETQR_WEBHOOK_SECRET || '').trim();
  if (!configuredSecret) {
    res.statusCode = 503;
    res.end(
      JSON.stringify({
        ok: false,
        error: 'ROAR_VIETQR_WEBHOOK_SECRET is not configured in Vercel Environment Variables.',
      })
    );
    return;
  }

  const providedSecret = extractIncomingSecret(req);
  if (!timingSafeSecretEquals(providedSecret, configuredSecret)) {
    res.statusCode = 401;
    res.end(JSON.stringify({ ok: false, error: 'Invalid webhook secret' }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const txs = extractTransactions(body);
    const processed: Array<{ reference: string; kind: string; matchedCode: string; amountVnd: number }> = [];

    for (const tx of txs.slice(0, 10)) {
      const matched = matchBusinessCode(tx.content);
      await dispatchAdminNotification({
        eventType: 'payment_confirmed',
        reference: matched.code || tx.reference,
        title:
          matched.kind === 'wallet_topup'
            ? `[VietQR Webhook Alert — Chưa đối soát sổ cái] Biến động Nạp Ví ${matched.code}`
            : matched.kind === 'order'
              ? `[VietQR Webhook Alert — Chưa đối soát sổ cái] Biến động Đơn ${matched.code}`
              : `[VietQR Webhook Alert] Biến động số dư ${tx.gateway}`,
        customerName: `${tx.gateway} Alert Only (Not Settled)`,
        contact: `Mã GD NH: ${tx.reference} · ${tx.transactionDate}`,
        amountVnd: tx.amountVnd,
        summary: `Cảnh báo tham khảo (không tự đánh dấu đã thanh toán). Nội dung CK: ${tx.content}`,
      });
      processed.push({
        reference: tx.reference,
        kind: matched.kind,
        matchedCode: matched.code,
        amountVnd: tx.amountVnd,
      });
    }

    res.statusCode = 200;
    res.end(
      JSON.stringify({
        ok: true,
        mode: 'notification_only_no_ledger_mutation',
        received: txs.length,
        processed,
      })
    );
  } catch (err) {
    const isTooLarge = err instanceof Error && err.message === 'Payload too large';
    res.statusCode = isTooLarge ? 413 : 400;
    res.end(JSON.stringify({ ok: false, error: isTooLarge ? 'Payload too large' : 'Invalid webhook payload' }));
  }
}
