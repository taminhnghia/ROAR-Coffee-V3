/**
 * ROAR DOS 4.0 — Real PostgreSQL Migration, RLS & Payment Lock Integration Check
 *
 * Usage:
 *   TEST_PG_URL=postgres://postgres:<PASSWORD>@127.0.0.1:5432/roar_test npm run pg:integration
 *
 * Safety invariants:
 * - Refuses to run against production/cloud hosts unless ROAR_ALLOW_ISOLATED_STAGING_PG_TEST=true.
 * - Never weakens schema NOT NULL constraints.
 * - Always rolls back failed transactions before releasing clients.
 * - Cleans up every synthetic fixture row safely using unique run-scoped IDs.
 * - When TEST_PG_URL is unset, exits 0 with an explicit honest report (livePostgresExecuted: false).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool, type PoolClient } from 'pg';

const MIGRATION_FILES = [
  'supabase/migrations/001_roar_production_schema.sql',
  'supabase/migrations/002_roar_prompt13_hardening.sql',
  'supabase/migrations/003_roar_prompt14_remediation.sql',
  'supabase/migrations/004_roar_market_bulletin.sql',
];
const ROLLBACK_003 = 'supabase/migrations/003_roar_prompt14_rollback.sql';
const ROLLBACK_004 = 'supabase/migrations/004_roar_market_bulletin_rollback.sql';

const EXPECTED_MIGRATIONS: ReadonlyArray<{ id: string; version: string }> = [
  { id: '001_roar_production_schema', version: '202612240001' },
  { id: '002_roar_prompt13_hardening', version: '202612250002' },
  { id: '003_roar_prompt14_remediation', version: '202612260003' },
  { id: '004_roar_market_bulletin', version: '202612280004' },
];

const EXPECTED_RLS_TABLES = [
  'roar_customers',
  'roar_orders',
  'roar_payments',
  'roar_payment_ledger',
  'roar_email_outbox',
  'roar_rate_limits',
  'roar_editorial_articles',
  'roar_editorial_media',
] as const;

const SERIAL_TABLES = [
  'roar_price_list_items',
  'roar_inventory_positions',
  'roar_inventory_reservations',
  'roar_inventory_adjustments',
  'roar_order_items',
  'roar_order_events',
  'roar_payment_ledger',
  'roar_payment_webhook_events',
  'roar_points_ledger',
  'roar_email_events',
  'roar_audit_logs',
  'roar_editorial_articles',
  'roar_editorial_media',
] as const;

function isSafeTestTarget(connStr: string): { safe: boolean; reason?: string } {
  let host = '';
  try {
    host = new URL(connStr).hostname.toLowerCase();
  } catch {
    return { safe: false, reason: 'Invalid TEST_PG_URL format.' };
  }
  const isLoopback = host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === 'postgres';
  if (isLoopback) return { safe: true };

  const looksManagedProd =
    host.includes('roarcoffee.vn') ||
    host.includes('supabase.co') ||
    host.includes('supabase.com') ||
    host.includes('neon.tech') ||
    host.includes('railway.app') ||
    host.includes('render.com') ||
    host.includes('rds.amazonaws.com');
  if (looksManagedProd && process.env.ROAR_ALLOW_ISOLATED_STAGING_PG_TEST !== 'true') {
    return {
      safe: false,
      reason: `Refusing to execute integration test against non-local database host "${host}". Use a disposable CI postgres:16 container or set ROAR_ALLOW_ISOLATED_STAGING_PG_TEST=true ONLY for an isolated staging database.`,
    };
  }
  return { safe: true };
}

async function runInRollbackTx(pool: Pool, fn: (client: PoolClient) => Promise<void>): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await fn(client);
  } finally {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore if connection already terminated
    }
    client.release();
  }
}

export async function expectPermissionDeniedInSavepoint(
  client: Pick<PoolClient, 'query'>,
  savepointName: string,
  sql: string
): Promise<boolean> {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(savepointName)) {
    throw new Error(`Invalid savepoint name: ${savepointName}`);
  }
  await client.query(`SAVEPOINT ${savepointName}`);
  try {
    await client.query(sql);
    await client.query(`RELEASE SAVEPOINT ${savepointName}`);
    return false;
  } catch (err) {
    await client.query(`ROLLBACK TO SAVEPOINT ${savepointName}`);
    await client.query(`RELEASE SAVEPOINT ${savepointName}`);
    if ((err as { code?: string })?.code === '42501') {
      return true;
    }
    throw err;
  }
}

async function main(): Promise<void> {
  const connStr = String(process.env.TEST_PG_URL || '').trim();
  if (!connStr) {
    console.log(
      JSON.stringify(
        {
          ok: true,
          skipped: true,
          livePostgresExecuted: false,
          reason: 'TEST_PG_URL is not configured. Run this in CI (postgres:16-alpine service) or against an isolated test DB.',
        },
        null,
        2
      )
    );
    return;
  }

  const safety = isSafeTestTarget(connStr);
  if (!safety.safe) {
    console.error(`[pg:integration] BLOCKED: ${safety.reason}`);
    process.exit(1);
  }

  const parsedHost = new URL(connStr).hostname.toLowerCase();
  const isLocal =
    parsedHost === '127.0.0.1' ||
    parsedHost === 'localhost' ||
    parsedHost === '::1' ||
    parsedHost === 'postgres';

  const pool = new Pool({
    connectionString: connStr,
    ssl: isLocal ? false : { rejectUnauthorized: true },
    max: 4,
  });

  const runSuffix = crypto.randomInt(100_000, 999_999);
  const runId = `pgci_${Date.now()}_${runSuffix}`;
  const testOrderId = 900_000_000_000 + runSuffix;
  const testCustomerId = 800_000_000_000 + runSuffix;
  const testOrderNumber = `PG-CI-${runId}`;
  const testOrderCodeA = 910_000_000 + runSuffix;
  const testOrderCodeB = 920_000_000 + runSuffix;
  const testRateKey = `__pg_ci_rollback_${runId}__`;

  const checks: Array<{ name: string; passed: boolean; detail?: string }> = [];
  const root = process.cwd();

  try {
    // 1. Clean migration chain: 001 -> 002 -> 003 -> 004
    // Also verify existing 001-003 rows survive upgrading into 004.
    for (const rel of MIGRATION_FILES.slice(0, 3)) {
      const sql = fs.readFileSync(path.join(root, rel), 'utf8');
      await pool.query(sql);
      checks.push({ name: `apply:${path.basename(rel)}`, passed: true });
    }
    const coreBefore004 = await pool.query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM public.roar_schema_migrations`
    );
    const sql004 = fs.readFileSync(path.join(root, MIGRATION_FILES[3]), 'utf8');
    await pool.query(sql004);
    checks.push({ name: `apply:${path.basename(MIGRATION_FILES[3])}`, passed: true });

    // 2. Repeated idempotent execution of 003 and 004
    const sql003 = fs.readFileSync(path.join(root, MIGRATION_FILES[2]), 'utf8');
    await pool.query(sql003);
    await pool.query(sql004);
    checks.push({ name: 'repeat_idempotent:003_and_004', passed: true });

    // 3. Migration ledger check: validate BOTH id (TEXT) and version (BIGINT) for 001..004
    const migRows = await pool.query<{ id: string; version: string }>(
      `SELECT id, version::text AS version FROM public.roar_schema_migrations ORDER BY version ASC`
    );
    const missingMigs = EXPECTED_MIGRATIONS.filter(
      (exp) => !migRows.rows.some((r) => r.id === exp.id && r.version === exp.version)
    );
    checks.push({
      name: 'migration_ledger_all_four_verified',
      passed: missingMigs.length === 0 && migRows.rows.length >= (coreBefore004.rows[0]?.c ?? 0) + 1,
      detail: `found=${migRows.rows.map((r) => `${r.id}:${r.version}`).join(',')}${missingMigs.length ? ` missing=${missingMigs.map((m) => m.id).join(',')}` : ''}`,
    });

    // 4. RLS enabled metadata check: require ALL 6 expected core tables to exist AND have rowsecurity = true
    const rlsRes = await pool.query<{ tablename: string; rowsecurity: boolean }>(
      `SELECT tablename, rowsecurity FROM pg_tables
       WHERE schemaname = 'public'
         AND tablename = ANY($1::text[])
       ORDER BY tablename ASC`,
      [EXPECTED_RLS_TABLES]
    );
    const presentNames = new Set(rlsRes.rows.map((r) => r.tablename));
    const missingTables = EXPECTED_RLS_TABLES.filter((t) => !presentNames.has(t));
    const disabledTables = rlsRes.rows.filter((r) => r.rowsecurity !== true).map((r) => r.tablename);
    checks.push({
      name: 'rls_enabled_all_core_tables',
      passed: missingTables.length === 0 && disabledTables.length === 0,
      detail: `checked=${rlsRes.rows.length}/${EXPECTED_RLS_TABLES.length} missing=${missingTables.join(',') || 'none'} disabled=${disabledTables.join(',') || 'none'}`,
    });

    // 5. Transaction rollback atomicity (supplies required window_start NOT NULL column!)
    await runInRollbackTx(pool, async (client) => {
      await client.query(
        `INSERT INTO public.roar_rate_limits (bucket_key, window_start, hit_count, expires_at)
         VALUES ($1, NOW(), 1, NOW() + INTERVAL '1 minute')`,
        [testRateKey]
      );
      const visibleInTx = await client.query<{ c: number }>(
        `SELECT COUNT(*)::int AS c FROM public.roar_rate_limits WHERE bucket_key = $1`,
        [testRateKey]
      );
      if (visibleInTx.rows[0]?.c !== 1) {
        throw new Error('Expected inserted rate limit probe row to be visible inside open transaction.');
      }
      // runInRollbackTx always rolls back in finally before releasing client
    });
    const afterRollback = await pool.query<{ c: number }>(
      `SELECT COUNT(*)::int AS c FROM public.roar_rate_limits WHERE bucket_key = $1`,
      [testRateKey]
    );
    checks.push({
      name: 'transaction_rollback_atomic',
      passed: afterRollback.rows[0]?.c === 0,
      detail: `remaining_after_rollback=${afterRollback.rows[0]?.c ?? -1}`,
    });

    // 6. Active-payment uniqueness guard blocks duplicate payOS intent during provider_unknown
    //    AND satisfies ALL NOT NULL schema columns with correct BIGINT / TEXT types.
    let duplicateBlocked = false;
    try {
      await pool.query(
        `INSERT INTO public.roar_customers (id, firebase_uid, tenant_id, company_id, email, full_name, member_code)
         VALUES ($1, $2, 'roar-vn', 'roar-hq', $3, 'CI Synthetic Customer', $4)`,
        [testCustomerId, `uid_${runId}`, `${runId}@example.invalid`, `CI-${runSuffix}`]
      );
      await pool.query(
        `INSERT INTO public.roar_orders (
          id, order_number, tenant_id, company_id, customer_id, firebase_uid,
          customer_name, customer_email, customer_phone, shipping_address,
          subtotal, total, payment_method, payment_status, order_status
        ) VALUES ($1,$2,'roar-vn','roar-hq',$3,$4,'CI Test',$5,'0900000000','123 CI Test St',100000,100000,'payos','awaiting_payment','Pending')`,
        [testOrderId, testOrderNumber, testCustomerId, `uid_${runId}`, `${runId}@example.invalid`]
      );
      await pool.query(
        `INSERT INTO public.roar_payments (
          id, order_number, order_code, tenant_id, company_id, customer_id, firebase_uid, customer_email,
          provider, idempotency_key, order_value_vnd, requested_amount_vnd, status
        ) VALUES ($1,$2,$3,'roar-vn','roar-hq',$4,$5,$6,'payos',$7,100000,100000,'provider_unknown')`,
        [`PAY_CI_A_${runId}`, testOrderNumber, testOrderCodeA, testCustomerId, `uid_${runId}`, `${runId}@example.invalid`, `k1_${runId}`]
      );
      try {
        await pool.query(
          `INSERT INTO public.roar_payments (
            id, order_number, order_code, tenant_id, company_id, customer_id, firebase_uid, customer_email,
            provider, idempotency_key, order_value_vnd, requested_amount_vnd, status
          ) VALUES ($1,$2,$3,'roar-vn','roar-hq',$4,$5,$6,'payos',$7,100000,100000,'creating')`,
          [`PAY_CI_B_${runId}`, testOrderNumber, testOrderCodeB, testCustomerId, `uid_${runId}`, `${runId}@example.invalid`, `k2_${runId}`]
        );
      } catch (err) {
        duplicateBlocked = (err as { code?: string }).code === '23505';
      }
      checks.push({
        name: 'provider_unknown_blocks_duplicate_payos_intent',
        passed: duplicateBlocked,
      });

      // 7. Real default-deny RLS enforcement check using a restricted non-superuser role inside rolled-back TX
      const rlsRole = 'roar_ci_rls_probe';
      let rlsVisibleCount = -1;
      await runInRollbackTx(pool, async (client) => {
        await client.query(`
          DO $$
          BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'roar_ci_rls_probe') THEN
              CREATE ROLE roar_ci_rls_probe NOLOGIN NOBYPASSRLS;
            END IF;
          END $$;
        `);
        await client.query(`GRANT USAGE ON SCHEMA public TO ${rlsRole}`);
        await client.query(`GRANT SELECT ON public.roar_orders, public.roar_payments TO ${rlsRole}`);
        await client.query(`SET LOCAL ROLE ${rlsRole}`);
        const res = await client.query<{ c: number }>(
          `SELECT COUNT(*)::int AS c FROM public.roar_orders WHERE order_number = $1`,
          [testOrderNumber]
        );
        rlsVisibleCount = res.rows[0]?.c ?? -1;
        await client.query('RESET ROLE');
      });
      checks.push({
        name: 'rls_default_deny_restricted_role',
        passed: rlsVisibleCount === 0,
        detail: `restricted_role_visible_orders=${rlsVisibleCount}`,
      });
    } finally {
      // Safe deterministic cleanup of only this run's synthetic rows
      await pool.query(`DELETE FROM public.roar_payments WHERE order_number = $1`, [testOrderNumber]);
      await pool.query(`DELETE FROM public.roar_orders WHERE order_number = $1`, [testOrderNumber]);
      await pool.query(`DELETE FROM public.roar_customers WHERE id = $1`, [testCustomerId]);
    }

    // 8. Verify BIGSERIAL sequences exist on all 11 serial tables
    const missingSeqs: string[] = [];
    for (const tbl of SERIAL_TABLES) {
      const seqRes = await pool.query<{ seq: string | null }>(
        `SELECT pg_get_serial_sequence($1, 'id') AS seq`,
        [`public.${tbl}`]
      );
      if (!seqRes.rows[0]?.seq) missingSeqs.push(tbl);
    }
    checks.push({
      name: 'serial_sequences_present',
      passed: missingSeqs.length === 0,
      detail: `checked=${SERIAL_TABLES.length} missing=${missingSeqs.join(',') || 'none'}`,
    });

    // 9. Rollback 003 safely and re-apply 003 (idempotent remediation verification)
    const rollbackSql = fs.readFileSync(path.join(root, ROLLBACK_003), 'utf8');
    await pool.query(rollbackSql);
    await pool.query(sql003);
    checks.push({ name: 'rollback_and_reapply:003', passed: true });

    // 10. Editorial 004: column-privacy allowlist on public view, published-only isolation,
    //     base-table privilege revocation, multi-observation JSONB roundtrip, and (stream, date, ordinal) uniqueness.
    const pubSlug = `pgci-pub-${runId}`;
    const draftSlug = `pgci-draft-${runId}`;
    const obsPayload = JSON.stringify([
      {
        instrument_type: 'robusta_futures',
        label: 'London Robusta Test',
        contract_month: 3,
        contract_year: 2027,
        observation_date: '2026-12-28',
        session_status: 'closed',
        currency: 'USD',
        unit: 'MT',
        price_value: 4500,
        price_min: null,
        price_max: null,
        price_change: 15,
        price_change_pct: 0.33,
        source_label: 'Synthetic CI',
        source_url: 'https://example.invalid/source',
        data_cutoff_at: '2026-12-28T17:00:00Z',
      },
    ]);
    try {
      await pool.query(
        `INSERT INTO public.roar_editorial_articles (
           slug, stream, category, title_vi, title_en, bulletin_date, ordinal,
           market_observations_json, qc_note, qc_checked_by, import_hash,
           workflow_status, published, published_at
         ) VALUES
           ($1, 'market_news', 'market-news', 'CI Published', 'CI Published EN', '2026-12-28', 901, $3::jsonb, 'INTERNAL_SECRET_QC', 'internal@roar', 'hash_pub', 'published', TRUE, NOW()),
           ($2, 'market_news', 'market-news', 'CI Draft', 'CI Draft EN', '2026-12-28', 902, '[]'::jsonb, 'INTERNAL_DRAFT_QC', 'draft@roar', 'hash_draft', 'draft', FALSE, NULL)`,
        [pubSlug, draftSlug, obsPayload]
      );

      // Verify (stream, bulletin_date, ordinal) uniqueness blocks duplicate ordinal
      let dupOrdinalBlocked = false;
      try {
        await pool.query(
          `INSERT INTO public.roar_editorial_articles (slug, stream, category, title_vi, title_en, bulletin_date, ordinal)
           VALUES ($1, 'market_news', 'market-news', 'Dup', 'Dup EN', '2026-12-28', 901)`,
          [`pgci-dup-${runId}`]
        );
      } catch (err) {
        dupOrdinalBlocked = (err as { code?: string }).code === '23505';
      }
      checks.push({ name: 'editorial_unique_stream_date_ordinal', passed: dupOrdinalBlocked });

      // Verify non-array market_observations_json is rejected by CHECK constraint
      let badObsBlocked = false;
      try {
        await pool.query(
          `INSERT INTO public.roar_editorial_articles (slug, stream, category, title_vi, title_en, market_observations_json)
           VALUES ($1, 'market_news', 'market-news', 'Bad Obs', 'Bad Obs EN', '{"not":"array"}'::jsonb)`,
          [`pgci-badobs-${runId}`]
        );
      } catch (err) {
        badObsBlocked = (err as { code?: string }).code === '23514';
      }
      checks.push({ name: 'editorial_observations_must_be_array', passed: badObsBlocked });

      // Verify public view columns NEVER contain private/internal columns
      const viewCols = await pool.query<{ column_name: string }>(
        `SELECT column_name FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'roar_editorial_articles_public'`
      );
      const colNames = new Set(viewCols.rows.map((r) => r.column_name));
      const forbiddenCols = ['qc_note', 'qc_checked_by', 'import_hash', 'cms_edited', 'tenant_id', 'company_id', 'created_at'];
      const leakedCols = forbiddenCols.filter((c) => colNames.has(c));
      checks.push({
        name: 'editorial_public_view_excludes_private_columns',
        passed: leakedCols.length === 0 && colNames.has('market_observations_json'),
        detail: `leaked=${leakedCols.join(',') || 'none'} colCount=${colNames.size}`,
      });

      // Verify restricted anon-equivalent role CANNOT select base table or media table directly,
      // and sees ONLY published rows through public.roar_editorial_articles_public
      await runInRollbackTx(pool, async (client) => {
        await client.query(`
          DO $$
          BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'roar_ci_anon_probe') THEN
              CREATE ROLE roar_ci_anon_probe NOLOGIN NOBYPASSRLS;
            END IF;
          END $$;
        `);
        await client.query(`GRANT USAGE ON SCHEMA public TO roar_ci_anon_probe`);
        await client.query(`GRANT SELECT ON public.roar_editorial_articles_public TO roar_ci_anon_probe`);
        await client.query(`SET LOCAL ROLE roar_ci_anon_probe`);

        // Isolate each expected 42501 denial in its own SAVEPOINT so a denied statement
        // never poisons the transaction with SQLSTATE 25P02 for subsequent assertions.
        const baseTableDenied = await expectPermissionDeniedInSavepoint(
          client,
          'roar_sp_deny_articles',
          `SELECT qc_note FROM public.roar_editorial_articles LIMIT 1`
        );
        const mediaTableDenied = await expectPermissionDeniedInSavepoint(
          client,
          'roar_sp_deny_media',
          `SELECT storage_path FROM public.roar_editorial_media LIMIT 1`
        );
        const pubViewRows = await client.query<{ slug: string; obs_len: number }>(
          `SELECT slug, jsonb_array_length(market_observations_json) AS obs_len
           FROM public.roar_editorial_articles_public
           WHERE slug = ANY($1::text[])`,
          [[pubSlug, draftSlug]]
        );
        await client.query('RESET ROLE');
        checks.push({
          name: 'editorial_base_tables_denied_to_anon',
          passed: baseTableDenied && mediaTableDenied,
          detail: `articlesDenied=${baseTableDenied} mediaDenied=${mediaTableDenied}`,
        });
        checks.push({
          name: 'editorial_public_view_published_only',
          passed:
            pubViewRows.rows.length === 1 &&
            pubViewRows.rows[0]?.slug === pubSlug &&
            pubViewRows.rows[0]?.obs_len === 1,
          detail: `visibleSlugs=${pubViewRows.rows.map((r) => r.slug).join(',')}`,
        });
      });

      // Verify non-destructive rollback 004 drops public view without deleting rows, then re-apply 004
      const rollback004Sql = fs.readFileSync(path.join(root, ROLLBACK_004), 'utf8');
      await pool.query(rollback004Sql);
      const keptRows = await pool.query<{ c: number }>(
        `SELECT COUNT(*)::int AS c FROM public.roar_editorial_articles WHERE slug = ANY($1::text[])`,
        [[pubSlug, draftSlug]]
      );
      await pool.query(sql004);
      checks.push({
        name: 'rollback_and_reapply:004_preserves_rows',
        passed: keptRows.rows[0]?.c === 2,
        detail: `preservedRows=${keptRows.rows[0]?.c ?? 0}`,
      });
    } finally {
      await pool.query(
        `DELETE FROM public.roar_editorial_articles WHERE slug = ANY($1::text[])`,
        [[pubSlug, draftSlug, `pgci-dup-${runId}`, `pgci-badobs-${runId}`]]
      );
    }

    const failed = checks.filter((c) => !c.passed);
    console.log(
      JSON.stringify(
        {
          ok: failed.length === 0,
          skipped: false,
          livePostgresExecuted: true,
          runId,
          checks,
          generatedAt: new Date().toISOString(),
        },
        null,
        2
      )
    );
    process.exit(failed.length === 0 ? 0 : 1);
  } finally {
    await pool.end();
  }
}

const isDirectExecution =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  main().catch((err) => {
    console.error('PG integration check failed:', err);
    process.exit(1);
  });
}
