/**
 * ROAR DOS 4.0 — Supabase PostgreSQL & Storage Persistence Adapter
 *
 * Design principles:
 * - Server-side ONLY. Never import this module from frontend/browser bundles.
 * - Single primary write source policy: never dual-write SQLite + PostgreSQL silently.
 * - Uses parameterized SQL exclusively through the `SqlExecutor` interface.
 * - Keeps zero mandatory runtime bloat: dynamically loads `pg` only when installed
 *   and configured, and supports Supabase REST/Storage endpoints via native `fetch`.
 */

export interface SqlQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface SqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<SqlQueryResult<T>>;
  close?: () => Promise<void>;
}

export interface SupabasePostgresConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  dbUrl: string;
  storageBucket: string;
}

export function readSupabaseConfig(
  env: Record<string, string | undefined> = process.env
): SupabasePostgresConfig {
  return {
    supabaseUrl: String(env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    serviceRoleKey: String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    dbUrl: String(env.SUPABASE_DB_URL || env.DATABASE_URL || '').trim(),
    storageBucket: String(env.SUPABASE_STORAGE_BUCKET || 'roar-production').trim(),
  };
}

export function isSupabasePostgresConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  const cfg = readSupabaseConfig(env);
  return Boolean(cfg.dbUrl || (cfg.supabaseUrl && cfg.serviceRoleKey));
}

export function resolvePrimaryWriteSource(
  env: Record<string, string | undefined> = process.env
): 'postgresql' | 'sqlite_dev_only' {
  const isProdRuntime = env.NODE_ENV === 'production' || Boolean(env.VERCEL);
  const explicit = String(env.ROAR_PRIMARY_DB || '').trim().toLowerCase();
  if (explicit === 'postgresql' || explicit === 'postgres' || explicit === 'supabase') {
    return 'postgresql';
  }
  if (isProdRuntime && isSupabasePostgresConfigured(env)) {
    return 'postgresql';
  }
  return 'sqlite_dev_only';
}

export async function probeSupabaseConnectivity(
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof fetch = fetch
): Promise<{
  configured: boolean;
  reachable: boolean;
  mode: 'rest' | 'none';
  latencyMs: number;
  error?: string;
}> {
  const cfg = readSupabaseConfig(env);
  if (!cfg.supabaseUrl || !cfg.serviceRoleKey) {
    return {
      configured: Boolean(cfg.dbUrl),
      reachable: false,
      mode: 'none',
      latencyMs: 0,
      error: cfg.dbUrl
        ? 'SUPABASE_DB_URL set without SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY REST probe credentials.'
        : 'Supabase environment variables not configured.',
    };
  }
  const started = Date.now();
  try {
    const res = await fetchFn(`${cfg.supabaseUrl}/rest/v1/`, {
      method: 'GET',
      headers: {
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    return {
      configured: true,
      reachable: res.ok || res.status === 404,
      mode: 'rest',
      latencyMs: Date.now() - started,
      ...(res.ok || res.status === 404 ? {} : { error: `HTTP ${res.status}` }),
    };
  } catch (err: unknown) {
    return {
      configured: true,
      reachable: false,
      mode: 'rest',
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'Connectivity probe failed',
    };
  }
}

/**
 * Uploads a private object (email attachment, invoice PDF, backup manifest) to Supabase Storage.
 * Validates object path segments to prevent path traversal.
 */
export async function uploadToSupabaseStorage(opts: {
  objectPath: string;
  body: Uint8Array | Buffer;
  contentType: string;
  upsert?: boolean;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}): Promise<{ ok: boolean; bucket: string; path: string; error?: string }> {
  const cfg = readSupabaseConfig(opts.env ?? process.env);
  const cleanPath = String(opts.objectPath || '')
    .replace(/^\/+/, '')
    .replace(/\\/g, '/');

  if (!cleanPath || cleanPath.includes('..') || /[\0\r\n]/.test(cleanPath)) {
    return { ok: false, bucket: cfg.storageBucket, path: cleanPath, error: 'Invalid object path' };
  }
  if (!cfg.supabaseUrl || !cfg.serviceRoleKey) {
    return {
      ok: false,
      bucket: cfg.storageBucket,
      path: cleanPath,
      error: 'Supabase Storage not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing).',
    };
  }

  const fetchFn = opts.fetchFn ?? fetch;
  const encodedPath = cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  try {
    const res = await fetchFn(
      `${cfg.supabaseUrl}/storage/v1/object/${encodeURIComponent(cfg.storageBucket)}/${encodedPath}`,
      {
        method: 'POST',
        headers: {
          apikey: cfg.serviceRoleKey,
          Authorization: `Bearer ${cfg.serviceRoleKey}`,
          'Content-Type': opts.contentType || 'application/octet-stream',
          'x-upsert': opts.upsert ? 'true' : 'false',
        },
        body: Buffer.from(opts.body),
      }
    );
    if (!res.ok) {
      const msg = await res.text().catch(() => '');
      return {
        ok: false,
        bucket: cfg.storageBucket,
        path: cleanPath,
        error: msg || `HTTP ${res.status}`,
      };
    }
    return { ok: true, bucket: cfg.storageBucket, path: cleanPath };
  } catch (err: unknown) {
    return {
      ok: false,
      bucket: cfg.storageBucket,
      path: cleanPath,
      error: err instanceof Error ? err.message : 'Storage upload failed',
    };
  }
}

/**
 * Generates parameterized upsert SQL statements for core ROAR entities.
 * Always keeps source IDs intact and never interpolates values directly into SQL.
 */
export function buildParameterizedOrderUpsert(order: {
  id: number;
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  currency: string;
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
}): { sql: string; params: readonly unknown[] } {
  const sql = `
    INSERT INTO public.roar_orders (
      id, order_number, customer_email, customer_name, customer_phone,
      shipping_address, currency, subtotal, discount_amount, shipping_fee,
      total, payment_method, payment_status, order_status, updated_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
    ON CONFLICT (id) DO UPDATE SET
      payment_status = EXCLUDED.payment_status,
      order_status = EXCLUDED.order_status,
      updated_at = NOW()
  `.trim();
  return {
    sql,
    params: [
      order.id,
      order.orderNumber,
      order.customerEmail,
      order.customerName,
      order.customerPhone,
      order.shippingAddress,
      order.currency,
      order.subtotal,
      order.discountAmount,
      order.shippingFee,
      order.total,
      order.paymentMethod,
      order.paymentStatus,
      order.orderStatus,
    ],
  };
}
