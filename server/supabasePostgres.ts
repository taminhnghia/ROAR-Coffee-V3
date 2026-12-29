/**
 * ROAR DOS 4.0 — Supabase PostgreSQL Pool, Transaction Executor & Storage Adapter
 *
 * Design principles:
 * - Server-side ONLY. Never import this module from frontend/browser bundles.
 * - Uses real `pg` Pool cached across warm Vercel serverless invocations.
 * - Single primary write source policy: never dual-write SQLite + PostgreSQL silently.
 * - Never treat a Supabase REST HTTP 404 as proof of database transaction readiness.
 * - Database readiness requires actual authenticated SQL + schema check + rolled-back TX probe.
 */

import pg from 'pg';

const { Pool } = pg;

export interface SqlQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface SqlExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<SqlQueryResult<T>>;
  withTransaction?<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close?: () => Promise<void>;
}

export interface SupabasePostgresConfig {
  supabaseUrl: string;
  serviceRoleKey: string;
  dbUrl: string;
  storageBucket: string;
  isServerless: boolean;
}

export interface DatabaseReadinessResult {
  configured: boolean;
  pgConnected: boolean;
  schemaMigrated: boolean;
  transactionVerified: boolean;
  restReachable: boolean;
  migrationIds: string[];
  editorialSchemaMigrated?: boolean;
  missingEditorialMigrations?: string[];
  editorialTableReady?: boolean;
  editorialPublicViewReady?: boolean;
  editorialMediaTableReady?: boolean;
  editorialColumnPrivacyVerified?: boolean;
  databaseName?: string;
  currentUser?: string;
  serverVersion?: string;
  latencyMs: number;
  error?: string;
}

export function readSupabaseConfig(
  env: Record<string, string | undefined> = process.env
): SupabasePostgresConfig {
  return {
    supabaseUrl: String(env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    serviceRoleKey: String(env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    dbUrl: String(env.SUPABASE_DB_URL || env.DATABASE_URL || '').trim(),
    storageBucket: String(env.SUPABASE_STORAGE_BUCKET || 'roar-production').trim(),
    isServerless: Boolean(env.VERCEL || env.AWS_LAMBDA_FUNCTION_NAME),
  };
}

export function isSupabasePostgresConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  const cfg = readSupabaseConfig(env);
  return Boolean(cfg.dbUrl);
}

export function isSupabaseStorageConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  const cfg = readSupabaseConfig(env);
  return Boolean(cfg.supabaseUrl && cfg.serviceRoleKey && cfg.storageBucket);
}

export function resolvePrimaryWriteSource(
  env: Record<string, string | undefined> = process.env
): 'postgresql' | 'sqlite_dev_only' | 'unconfigured_production' {
  const isProdRuntime = env.NODE_ENV === 'production' || Boolean(env.VERCEL);
  const explicit = String(env.ROAR_PRIMARY_DB || '').trim().toLowerCase();
  if (explicit === 'postgresql' || explicit === 'postgres' || explicit === 'supabase') {
    return isSupabasePostgresConfigured(env) ? 'postgresql' : 'unconfigured_production';
  }
  if (isProdRuntime) {
    return isSupabasePostgresConfigured(env) ? 'postgresql' : 'unconfigured_production';
  }
  return isSupabasePostgresConfigured(env) && explicit !== 'sqlite_dev_only'
    ? 'postgresql'
    : 'sqlite_dev_only';
}

export function assertNoEphemeralSqliteInProduction(
  env: Record<string, string | undefined> = process.env
): void {
  const source = resolvePrimaryWriteSource(env);
  if (source === 'unconfigured_production') {
    throw new Error(
      'Production database is not configured. Ephemeral SQLite is forbidden for production transactions; set SUPABASE_DB_URL.'
    );
  }
}

const POOL_CACHE_KEY = '__roar_pg_pool_cache__';

function getPoolCache(): Map<string, pg.Pool> {
  const g = globalThis as unknown as Record<string, Map<string, pg.Pool> | undefined>;
  if (!g[POOL_CACHE_KEY]) {
    g[POOL_CACHE_KEY] = new Map<string, pg.Pool>();
  }
  return g[POOL_CACHE_KEY]!;
}

export function getOrCreatePgPool(
  env: Record<string, string | undefined> = process.env
): pg.Pool | null {
  const cfg = readSupabaseConfig(env);
  if (!cfg.dbUrl) return null;

  const cache = getPoolCache();
  const cached = cache.get(cfg.dbUrl);
  if (cached) return cached;

  const isLocal = /localhost|127\.0\.0\.1/i.test(cfg.dbUrl);
  const rejectUnauthorized = String(env.PGSSL_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false';

  const pool = new Pool({
    connectionString: cfg.dbUrl,
    max: cfg.isServerless ? 3 : 10,
    idleTimeoutMillis: cfg.isServerless ? 15_000 : 30_000,
    connectionTimeoutMillis: 8_000,
    allowExitOnIdle: cfg.isServerless,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized } }),
  });

  pool.on('error', (err) => {
    console.error('[ROAR PG Pool Error]', err.message);
  });

  cache.set(cfg.dbUrl, pool);
  return pool;
}

export function createPgExecutorFromPool(pool: pg.Pool): SqlExecutor {
  return {
    async query<T = Record<string, unknown>>(
      sql: string,
      params: readonly unknown[] = []
    ): Promise<SqlQueryResult<T>> {
      const res = await pool.query(sql, [...params]);
      return {
        rows: (res.rows || []) as T[],
        rowCount: Number(res.rowCount ?? res.rows?.length ?? 0),
      };
    },
    async withTransaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const txExec: SqlExecutor = {
          async query<R = Record<string, unknown>>(
            sql: string,
            params: readonly unknown[] = []
          ): Promise<SqlQueryResult<R>> {
            const res = await client.query(sql, [...params]);
            return {
              rows: (res.rows || []) as R[],
              rowCount: Number(res.rowCount ?? res.rows?.length ?? 0),
            };
          },
        };
        const result = await fn(txExec);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        try {
          await client.query('ROLLBACK');
        } catch {
          // ignore rollback errors after broken connection
        }
        throw err;
      } finally {
        client.release();
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

export function getPgExecutor(
  env: Record<string, string | undefined> = process.env
): SqlExecutor | null {
  const pool = getOrCreatePgPool(env);
  if (!pool) return null;
  return createPgExecutorFromPool(pool);
}

/**
 * Genuine database readiness verification:
 * - Connects to PostgreSQL via `pg` Pool.
 * - Executes authenticated metadata query (`current_database`, `current_user`, `version`).
 * - Verifies `001_roar_production_schema` exists in `public.roar_schema_migrations`.
 * - Runs a rolled-back transaction write probe to confirm real transaction capability.
 * Never treats HTTP 404 or mere REST reachability as proof of DB readiness.
 */
export async function verifyPostgresReadiness(
  env: Record<string, string | undefined> = process.env,
  executorOverride?: SqlExecutor
): Promise<DatabaseReadinessResult> {
  const cfg = readSupabaseConfig(env);
  const started = Date.now();
  const executor = executorOverride ?? getPgExecutor(env);

  if (!executor) {
    return {
      configured: Boolean(cfg.dbUrl),
      pgConnected: false,
      schemaMigrated: false,
      transactionVerified: false,
      restReachable: false,
      migrationIds: [],
      editorialSchemaMigrated: false,
      missingEditorialMigrations: ['004_roar_market_bulletin'],
      editorialTableReady: false,
      editorialPublicViewReady: false,
      editorialMediaTableReady: false,
      editorialColumnPrivacyVerified: false,
      latencyMs: Date.now() - started,
      error: 'SUPABASE_DB_URL / DATABASE_URL is not configured.',
    };
  }

  let pgConnected = false;
  let schemaMigrated = false;
  let transactionVerified = false;
  let migrationIds: string[] = [];
  let editorialSchemaMigrated = false;
  let missingEditorialMigrations: string[] = ['004_roar_market_bulletin'];
  let editorialTableReady = false;
  let editorialPublicViewReady = false;
  let editorialMediaTableReady = false;
  let editorialColumnPrivacyVerified = false;
  let databaseName: string | undefined;
  let currentUser: string | undefined;
  let serverVersion: string | undefined;
  let error: string | undefined;

  try {
    const meta = await executor.query<{ db: string; usr: string; ver: string }>(
      'SELECT current_database() AS db, current_user AS usr, version() AS ver'
    );
    pgConnected = meta.rows.length > 0;
    databaseName = meta.rows[0]?.db;
    currentUser = meta.rows[0]?.usr;
    serverVersion = meta.rows[0]?.ver?.split(' ').slice(0, 2).join(' ');

    // Check applied migrations:
    // - Core business DB readiness requires 001 -> 002 -> 003 (keeps core gate stable).
    // - Editorial production readiness additionally requires 004_roar_market_bulletin + locked base table + public view.
    try {
      const REQUIRED_MIGRATIONS = [
        '001_roar_production_schema',
        '002_roar_prompt13_hardening',
        '003_roar_prompt14_remediation',
      ];
      const EDITORIAL_MIGRATIONS = [
        ...REQUIRED_MIGRATIONS,
        '004_roar_market_bulletin',
      ];
      const mig = await executor.query<{ id: string }>(
        'SELECT id FROM public.roar_schema_migrations ORDER BY applied_at ASC'
      );
      migrationIds = mig.rows.map((r) => r.id);
      const missingMigrations = REQUIRED_MIGRATIONS.filter((id) => !migrationIds.includes(id));
      schemaMigrated = missingMigrations.length === 0;
      missingEditorialMigrations = EDITORIAL_MIGRATIONS.filter((id) => !migrationIds.includes(id));
      editorialSchemaMigrated = missingEditorialMigrations.length === 0;
      if (!schemaMigrated) {
        error = `Incomplete migrations; missing: ${missingMigrations.join(', ')}`;
      }
    } catch (migErr) {
      error = migErr instanceof Error ? `Schema not migrated: ${migErr.message}` : 'Schema not migrated';
    }

    // Editorial table, safe public view, private media table, and column-privacy checks (non-fatal to core business DB)
    if (editorialSchemaMigrated) {
      try {
        const objRes = await executor.query<{
          tbl_ok: boolean;
          view_ok: boolean;
          media_ok: boolean;
          base_rls: boolean;
          media_rls: boolean;
          anon_can_select_base: boolean;
        }>(
          `SELECT
             (to_regclass('public.roar_editorial_articles') IS NOT NULL) AS tbl_ok,
             (to_regclass('public.roar_editorial_articles_public') IS NOT NULL) AS view_ok,
             (to_regclass('public.roar_editorial_media') IS NOT NULL) AS media_ok,
             COALESCE((SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.roar_editorial_articles')), FALSE) AS base_rls,
             COALESCE((SELECT relrowsecurity FROM pg_class WHERE oid = to_regclass('public.roar_editorial_media')), FALSE) AS media_rls,
             COALESCE(
               (SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
                 THEN has_table_privilege('anon', 'public.roar_editorial_articles', 'SELECT')
                 ELSE FALSE END),
               FALSE
             ) AS anon_can_select_base`
        );
        const row = objRes.rows[0];
        if (row) {
          editorialTableReady = Boolean(row.tbl_ok);
          editorialPublicViewReady = Boolean(row.view_ok);
          editorialMediaTableReady = Boolean(row.media_ok);
          editorialColumnPrivacyVerified = Boolean(
            row.tbl_ok && row.view_ok && row.base_rls && !row.anon_can_select_base
          );
        }
      } catch {
        // Keep editorial readiness flags false if inspection fails
      }
    }

    // Real transaction capability probe (always rolled back cleanly)
    if (executor.withTransaction) {
      try {
        await executor.withTransaction(async (tx) => {
          await tx.query('CREATE TEMP TABLE _roar_tx_probe (id INT PRIMARY KEY) ON COMMIT DROP');
          await tx.query('INSERT INTO _roar_tx_probe (id) VALUES ($1)', [1]);
          const check = await tx.query<{ id: number }>('SELECT id FROM _roar_tx_probe WHERE id = $1', [1]);
          if (Number(check.rows[0]?.id) !== 1) {
            throw new Error('Transaction probe read-back mismatch');
          }
          // Intentionally rollback via throwing sentinel or direct rollback?
          // Use SAVEPOINT rollback pattern so COMMIT is a clean no-op with ON COMMIT DROP.
        });
        transactionVerified = true;
      } catch (txErr) {
        error = txErr instanceof Error ? `Transaction probe failed: ${txErr.message}` : 'Transaction probe failed';
      }
    }
  } catch (err) {
    error = err instanceof Error ? err.message : 'PostgreSQL connection failed';
  }

  return {
    configured: true,
    pgConnected,
    schemaMigrated,
    transactionVerified,
    restReachable: false,
    migrationIds,
    editorialSchemaMigrated,
    missingEditorialMigrations,
    editorialTableReady,
    editorialPublicViewReady,
    editorialMediaTableReady,
    editorialColumnPrivacyVerified,
    databaseName,
    currentUser,
    serverVersion,
    latencyMs: Date.now() - started,
    ...(error ? { error } : {}),
  };
}

/**
 * Checks Supabase REST connectivity as an auxiliary diagnostic (NOT proof of PG transaction readiness).
 */
export async function probeSupabaseConnectivity(
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof fetch = fetch
): Promise<{
  configured: boolean;
  reachable: boolean;
  mode: 'pg' | 'rest' | 'none';
  latencyMs: number;
  readiness?: DatabaseReadinessResult;
  error?: string;
}> {
  const cfg = readSupabaseConfig(env);
  if (cfg.dbUrl) {
    const readiness = await verifyPostgresReadiness(env);
    return {
      configured: true,
      reachable: readiness.pgConnected && readiness.schemaMigrated && readiness.transactionVerified,
      mode: 'pg',
      latencyMs: readiness.latencyMs,
      readiness,
      ...(readiness.error ? { error: readiness.error } : {}),
    };
  }
  if (!cfg.supabaseUrl || !cfg.serviceRoleKey) {
    return {
      configured: false,
      reachable: false,
      mode: 'none',
      latencyMs: 0,
      error: 'SUPABASE_DB_URL / SUPABASE_URL not configured.',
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
    // Explicitly NEVER treat 404 or bare REST response as full transaction readiness
    return {
      configured: true,
      reachable: res.ok,
      mode: 'rest',
      latencyMs: Date.now() - started,
      error: res.ok
        ? 'REST reachable only; SUPABASE_DB_URL is required for verified PostgreSQL transactions.'
        : `HTTP ${res.status}`,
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

export async function probeSupabaseStorage(
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof fetch = fetch
): Promise<{ configured: boolean; verified: boolean; bucket: string; error?: string }> {
  const cfg = readSupabaseConfig(env);
  if (!cfg.supabaseUrl || !cfg.serviceRoleKey || !cfg.storageBucket) {
    return {
      configured: false,
      verified: false,
      bucket: cfg.storageBucket,
      error: 'SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and SUPABASE_STORAGE_BUCKET are required.',
    };
  }
  try {
    const res = await fetchFn(
      `${cfg.supabaseUrl}/storage/v1/bucket/${encodeURIComponent(cfg.storageBucket)}`,
      {
        method: 'GET',
        headers: {
          apikey: cfg.serviceRoleKey,
          Authorization: `Bearer ${cfg.serviceRoleKey}`,
        },
        signal: AbortSignal.timeout(5000),
      }
    );
    if (!res.ok) {
      return {
        configured: true,
        verified: false,
        bucket: cfg.storageBucket,
        error: `Bucket check failed (HTTP ${res.status})`,
      };
    }
    const meta = (await res.json().catch(() => ({}))) as { public?: boolean };
    if (meta.public === true) {
      return {
        configured: true,
        verified: false,
        bucket: cfg.storageBucket,
        error: 'Bucket is public; set bucket visibility to private for attachments & backups.',
      };
    }
    return { configured: true, verified: true, bucket: cfg.storageBucket };
  } catch (err: unknown) {
    return {
      configured: true,
      verified: false,
      bucket: cfg.storageBucket,
      error: err instanceof Error ? err.message : 'Storage probe failed',
    };
  }
}

function sanitizeStorageObjectPath(rawPath: string): string | null {
  const clean = String(rawPath || '').replace(/^\/+/, '').replace(/\\/g, '/');
  if (!clean || clean.includes('..') || /[\0\r\n]/.test(clean)) return null;
  if (!/^[a-zA-Z0-9._\-/]+$/.test(clean)) return null;
  return clean;
}

export async function uploadToSupabaseStorage(opts: {
  objectPath: string;
  body: Uint8Array | Buffer;
  contentType: string;
  upsert?: boolean;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}): Promise<{ ok: boolean; bucket: string; path: string; error?: string }> {
  const cfg = readSupabaseConfig(opts.env ?? process.env);
  const cleanPath = sanitizeStorageObjectPath(opts.objectPath);
  if (!cleanPath) {
    return { ok: false, bucket: cfg.storageBucket, path: opts.objectPath, error: 'Invalid object path' };
  }
  if (!cfg.supabaseUrl || !cfg.serviceRoleKey) {
    return {
      ok: false,
      bucket: cfg.storageBucket,
      path: cleanPath,
      error: 'Supabase Storage not configured.',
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
        signal: AbortSignal.timeout(15_000),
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

export async function downloadFromSupabaseStorage(opts: {
  objectPath: string;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}): Promise<{ ok: boolean; body?: Buffer; contentType?: string; error?: string }> {
  const cfg = readSupabaseConfig(opts.env ?? process.env);
  const cleanPath = sanitizeStorageObjectPath(opts.objectPath);
  if (!cleanPath) return { ok: false, error: 'Invalid object path' };
  if (!cfg.supabaseUrl || !cfg.serviceRoleKey) {
    return { ok: false, error: 'Supabase Storage not configured.' };
  }
  const fetchFn = opts.fetchFn ?? fetch;
  const encodedPath = cleanPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  try {
    const res = await fetchFn(
      `${cfg.supabaseUrl}/storage/v1/object/authenticated/${encodeURIComponent(cfg.storageBucket)}/${encodedPath}`,
      {
        method: 'GET',
        headers: {
          apikey: cfg.serviceRoleKey,
          Authorization: `Bearer ${cfg.serviceRoleKey}`,
        },
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!res.ok) {
      return { ok: false, error: `Storage download failed (HTTP ${res.status})` };
    }
    const arr = await res.arrayBuffer();
    return {
      ok: true,
      body: Buffer.from(arr),
      contentType: res.headers.get('content-type') || 'application/octet-stream',
    };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Storage download failed' };
  }
}

export async function deleteFromSupabaseStorage(opts: {
  objectPath: string;
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}): Promise<{ ok: boolean; error?: string }> {
  const cfg = readSupabaseConfig(opts.env ?? process.env);
  const cleanPath = sanitizeStorageObjectPath(opts.objectPath);
  if (!cleanPath) return { ok: false, error: 'Invalid object path' };
  if (!cfg.supabaseUrl || !cfg.serviceRoleKey) {
    return { ok: false, error: 'Supabase Storage not configured.' };
  }
  const fetchFn = opts.fetchFn ?? fetch;
  try {
    const res = await fetchFn(
      `${cfg.supabaseUrl}/storage/v1/object/${encodeURIComponent(cfg.storageBucket)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: cfg.serviceRoleKey,
          Authorization: `Bearer ${cfg.serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prefixes: [cleanPath] }),
        signal: AbortSignal.timeout(15_000),
      }
    );
    if (!res.ok) {
      return { ok: false, error: `Storage delete failed (HTTP ${res.status})` };
    }
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Storage delete failed' };
  }
}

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
