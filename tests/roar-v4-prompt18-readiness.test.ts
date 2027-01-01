/**
 * ROAR DOS 4.0 RC8 — Prompt 18: Final Production Setup Preparation Tests
 *
 * Covers:
 * 1. Migration 004 SQL & non-destructive rollback invariants (column privacy, RLS, media table, observation array check).
 * 2. Core (001->002->003) vs Editorial (001->002->003->004) readiness separation in verifyPostgresReadiness().
 * 3. Editorial readiness matrix in evaluateProductionStatus() (states, zero secrets, commercial flags remain false).
 * 4. Multi-instrument normalizeMarketObservations() (Arabica, Robusta, Vietnam domestic, Culi; no fabricated values).
 * 5. Private editorial media delivery/upload invariants in api/production.ts, vercel.json rewrites & 12/12 cap.
 * 6. Migration chain ordering validation (001 -> 002 -> 003 -> 004) via validateMigrationChainOrdering().
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { verifyPostgresReadiness, type SqlExecutor } from '../server/supabasePostgres';
import { evaluateProductionStatus, DEFAULT_PRODUCTION_FEATURE_FLAGS } from '../src/lib/productionGates';
import { normalizeMarketObservations } from '../shared/editorialStreams';
import { MIGRATION_CHAIN_FILES, validateMigrationChainOrdering } from '../scripts/roar-pg-migrate';
import { expectPermissionDeniedInSavepoint } from '../scripts/roar-pg-integration-check';

const ROOT = path.resolve(process.cwd());

function readFile(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('Prompt 18: migration 004 & rollback enforce RLS, column privacy, public view, and media table', () => {
  const migSql = readFile('supabase/migrations/004_roar_market_bulletin.sql');
  const rollbackSql = readFile('supabase/migrations/004_roar_market_bulletin_rollback.sql');

  // Additive market observations array + CHECK constraint
  assert.match(migSql, /market_observations_json\s+JSONB\s+NOT\s+NULL\s+DEFAULT\s+'\[\]'::jsonb/i);
  assert.match(migSql, /jsonb_typeof\(market_observations_json\)\s*=\s*'array'/i);

  // Private media metadata table
  assert.match(migSql, /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.roar_editorial_media/i);
  assert.match(migSql, /5242880/); // 5 MB cap

  // RLS enabled on both base tables
  assert.match(migSql, /ALTER\s+TABLE\s+public\.roar_editorial_articles\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
  assert.match(migSql, /ALTER\s+TABLE\s+public\.roar_editorial_media\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);

  // Direct base table access revoked from PUBLIC, anon, authenticated
  assert.match(migSql, /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.roar_editorial_articles\s+FROM\s+PUBLIC/i);
  assert.match(migSql, /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.roar_editorial_media\s+FROM\s+PUBLIC/i);
  assert.match(migSql, /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.roar_editorial_articles\s+FROM\s+anon/i);
  assert.match(migSql, /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.roar_editorial_articles\s+FROM\s+authenticated/i);

  // Security-barrier public view strictly excludes internal columns
  const viewMatch = migSql.match(
    /CREATE\s+(?:OR\s+REPLACE\s+)?VIEW\s+public\.roar_editorial_articles_public[\s\S]*?AS\s+SELECT([\s\S]*?)FROM\s+public\.roar_editorial_articles/i
  );
  assert.ok(viewMatch, 'Expected public.roar_editorial_articles_public view definition');
  const projectedCols = viewMatch[1].toLowerCase();
  for (const forbidden of [
    'qc_note',
    'qc_checked_by',
    'import_hash',
    'cms_edited',
    'tenant_id',
    'company_id',
    'created_at',
  ]) {
    assert.ok(
      !new RegExp(`\\b${forbidden}\\b`).test(projectedCols),
      `Forbidden internal column "${forbidden}" leaked in public view`
    );
  }
  assert.match(migSql, /security_barrier\s*=\s*true/i);
  assert.match(migSql, /WHERE\s+published\s*=\s*TRUE\s+AND\s+workflow_status\s*=\s*'published'/i);
  assert.match(migSql, /'004_roar_market_bulletin'/);

  // Non-destructive rollback drops view/policy & revokes without active DROP TABLE
  assert.match(rollbackSql, /DROP\s+VIEW\s+IF\s+EXISTS\s+public\.roar_editorial_articles_public/i);
  assert.match(rollbackSql, /REVOKE\s+ALL\s+ON\s+TABLE\s+public\.roar_editorial_articles/i);
  const uncommentedRollback = rollbackSql.replace(/--.*$/gm, '');
  assert.ok(
    !/DROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?public\.roar_editorial_articles/i.test(uncommentedRollback),
    'Rollback must remain non-destructive by default'
  );
});

test('Prompt 18: verifyPostgresReadiness separates core 001-003 from editorial 004 and checks column privacy', async () => {
  const makeExecutor = (
    migs: string[],
    opts: { tbl?: boolean; view?: boolean; media?: boolean; baseRls?: boolean; mediaRls?: boolean; anonSelect?: boolean } = {}
  ): SqlExecutor => ({
    async query<T>(sql: string) {
      if (/current_database\(\)/i.test(sql)) {
        return { rows: [{ db: 'roar_test', usr: 'postgres', ver: 'PostgreSQL 16.4' }] as T[], rowCount: 1 };
      }
      if (/FROM\s+public\.roar_schema_migrations/i.test(sql)) {
        return { rows: migs.map((id) => ({ id })) as T[], rowCount: migs.length };
      }
      if (/roar_editorial_articles_public/i.test(sql)) {
        return {
          rows: [
            {
              tbl_ok: opts.tbl ?? true,
              view_ok: opts.view ?? true,
              media_ok: opts.media ?? true,
              base_rls: opts.baseRls ?? true,
              media_rls: opts.mediaRls ?? true,
              anon_can_select_base: opts.anonSelect ?? false,
            },
          ] as T[],
          rowCount: 1,
        };
      }
      return { rows: [] as T[], rowCount: 0 };
    },
  });

  // Case A: Core 001-003 applied, editorial 004 NOT applied yet
  const coreOnly = await verifyPostgresReadiness(
    { SUPABASE_DB_URL: 'postgres://localhost/roar_test' },
    makeExecutor([
      '001_roar_production_schema',
      '002_roar_prompt13_hardening',
      '003_roar_prompt14_remediation',
    ])
  );
  assert.equal(coreOnly.schemaMigrated, true);
  assert.equal(coreOnly.editorialSchemaMigrated, false);
  assert.deepEqual(coreOnly.missingEditorialMigrations, ['004_roar_market_bulletin']);
  assert.equal(coreOnly.editorialColumnPrivacyVerified, false);

  // Case B: 001-004 applied, but anon still has SELECT on base table -> privacy NOT verified
  const leakyBase = await verifyPostgresReadiness(
    { SUPABASE_DB_URL: 'postgres://localhost/roar_test' },
    makeExecutor(
      [
        '001_roar_production_schema',
        '002_roar_prompt13_hardening',
        '003_roar_prompt14_remediation',
        '004_roar_market_bulletin',
      ],
      { anonSelect: true }
    )
  );
  assert.equal(leakyBase.schemaMigrated, true);
  assert.equal(leakyBase.editorialSchemaMigrated, true);
  assert.equal(leakyBase.editorialColumnPrivacyVerified, false);

  // Case C: 001-004 applied, RLS enabled, public view ready, anon cannot SELECT base -> verified
  const locked = await verifyPostgresReadiness(
    { SUPABASE_DB_URL: 'postgres://localhost/roar_test' },
    makeExecutor(
      [
        '001_roar_production_schema',
        '002_roar_prompt13_hardening',
        '003_roar_prompt14_remediation',
        '004_roar_market_bulletin',
      ],
      { tbl: true, view: true, media: true, baseRls: true, mediaRls: true, anonSelect: false }
    )
  );
  assert.equal(locked.editorialSchemaMigrated, true);
  assert.equal(locked.editorialTableReady, true);
  assert.equal(locked.editorialPublicViewReady, true);
  assert.equal(locked.editorialMediaTableReady, true);
  assert.equal(locked.editorialColumnPrivacyVerified, true);
});

test('Prompt 18: evaluateProductionStatus exposes editorialReadiness without secrets or unlocking commerce', () => {
  const secretSentinel = 'super_secret_pg_password_987654321';
  const env = {
    SUPABASE_DB_URL: `postgres://user:${secretSentinel}@db.example.com:5432/postgres`,
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'srv_role_secret_value_abc123',
    SUPABASE_STORAGE_BUCKET: 'roar-production',
    ROAR_EDITORIAL_EDITORS: 'tim@roarcoffee.vn',
  };

  // Core migrated, 004 missing -> migrations_001_004 is BLOCKED
  const blockedReport = evaluateProductionStatus({
    env,
    pgConnected: true,
    pgSchemaMigrated: true,
    dbTransactionVerified: true,
    editorialSchemaMigrated: false,
  });

  assert.equal(blockedReport.productionReady, false);
  assert.equal(blockedReport.productionActivationLocked, true);
  assert.deepEqual(blockedReport.featureFlags, DEFAULT_PRODUCTION_FEATURE_FLAGS);

  const allowedStates = new Set(['CONFIGURED', 'NOT CONFIGURED', 'VERIFIED', 'NOT VERIFIED', 'BLOCKED']);
  assert.ok(blockedReport.editorialReadiness && blockedReport.editorialReadiness.length === 10);
  for (const row of blockedReport.editorialReadiness) {
    assert.ok(allowedStates.has(row.state), `Unexpected state: ${row.state}`);
  }
  const migRow = blockedReport.editorialReadiness.find((e) => e.key === 'migrations_001_004');
  assert.equal(migRow?.state, 'BLOCKED');

  // Verify zero secret leaks in serialized report
  const serialized = JSON.stringify(blockedReport);
  assert.ok(!serialized.includes(secretSentinel), 'DB password leaked into status report');
  assert.ok(!serialized.includes('srv_role_secret_value_abc123'), 'Service role key leaked into status report');
});

test('Prompt 18: normalizeMarketObservations handles all 4 coffee instruments independently without fabricating values', () => {
  const normalized = normalizeMarketObservations([
    {
      instrument_type: 'arabica_futures',
      label: 'ICE Arabica (KC)',
      contract_month: 3,
      contract_year: 2027,
      observation_date: '2026-12-28',
      session_status: 'close',
      currency: 'usd',
      unit: 'cents/lb',
      price_value: '295.40',
      price_change: -3.25,
      price_change_pct: -1.09,
      source_label: 'ICE',
      source_url: 'https://www.ice.com/products/15',
      data_cutoff_at: '2026-12-28T20:00:00Z',
    },
    {
      instrument_type: 'robusta_futures',
      label: 'ICE Robusta (RC)',
      contract_month: 5,
      contract_year: 2027,
      observation_date: '2026-12-28',
      currency: 'USD',
      unit: 'USD/t',
      price_value: 4680,
      source_url: 'javascript:alert(1)', // rejected
    },
    {
      instrument_type: 'vietnam_domestic',
      label: 'Tây Nguyên nhân xô',
      observation_date: '2026-12-29',
      currency: 'vnd',
      unit: 'VND/kg',
      price_min: 121000,
      price_max: 119000, // intentionally reversed to verify swap guard
    },
    {
      instrument_type: 'culi',
      label: 'Culi Robusta',
      observation_date: '2026-12-29',
      currency: 'VND',
      unit: 'VND/kg',
      // price_value intentionally omitted -> must stay null (never fabricated)
    },
    {
      instrument_type: 'other',
      label: '',
      // blank placeholder row -> must be dropped
    },
  ]);

  assert.equal(normalized.length, 4);
  assert.equal(normalized[0].instrument_type, 'arabica_futures');
  assert.equal(normalized[0].currency, 'USD');
  assert.equal(normalized[0].price_value, 295.4);
  assert.equal(normalized[0].price_change, -3.25);

  assert.equal(normalized[1].instrument_type, 'robusta_futures');
  assert.equal(normalized[1].source_url, ''); // unsafe javascript: URL stripped

  assert.equal(normalized[2].instrument_type, 'vietnam_domestic');
  assert.equal(normalized[2].price_min, 119000); // swap guard
  assert.equal(normalized[2].price_max, 121000);
  assert.equal(normalized[2].price_value, null);

  assert.equal(normalized[3].instrument_type, 'culi');
  assert.equal(normalized[3].price_value, null); // never fabricated
  assert.equal(normalized[3].contract_month, null);
});

test('Prompt 18: private editorial media routes, Vercel rewrites, 12/12 budget & migration chain ordering', () => {
  const apiProd = readFile('api/production.ts');
  const vercelJson = JSON.parse(readFile('vercel.json')) as {
    rewrites?: Array<{ source: string; destination: string }>;
  };

  assert.match(apiProd, /ALLOWED_EDITORIAL_IMAGE_MIMES/);
  assert.match(apiProd, /5\s*\*\s*1024\s*\*\s*1024|5242880/);
  assert.match(apiProd, /public,\s*max-age=300,\s*must-revalidate/);
  assert.match(apiProd, /X-Content-Type-Options/);
  assert.match(apiProd, /no-store/);
  assert.match(apiProd, /editorial\//);
  assert.match(apiProd, /deleteFromSupabaseStorage/);

  const rewrites = vercelJson.rewrites || [];
  assert.ok(rewrites.some((r) => r.source === '/api/journal/media/:key' && r.destination.includes('/api/production')));
  assert.ok(rewrites.some((r) => r.source === '/api/admin/journal/media' && r.destination.includes('/api/production')));

  // Count serverless functions recursively under api/
  const tsFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith('.ts')) tsFiles.push(full);
    }
  };
  walk(path.join(ROOT, 'api'));
  assert.equal(tsFiles.length, 12, `Expected exactly 12 Vercel api/**/*.ts files, got ${tsFiles.length}`);

  // Migration chain ordering validation (001 -> 002 -> 003 -> 004)
  assert.ok(MIGRATION_CHAIN_FILES.some((f) => f.endsWith('004_roar_market_bulletin.sql')));
  const validation = validateMigrationChainOrdering([...MIGRATION_CHAIN_FILES]);
  assert.equal(validation.errors.length, 0, `Migration chain ordering errors: ${validation.errors.join('; ')}`);
  assert.ok(validation.checks.every((c) => c.present && c.hasTransactionWrapper && c.recordsMigration));

  // Verify Prompt 18 docs exist
  assert.ok(fs.existsSync(path.join(ROOT, 'ROAR_DAILY_EDITORIAL_OPERATIONS.md')));
  const dailyDoc = readFile('ROAR_DAILY_EDITORIAL_OPERATIONS.md');
  assert.match(dailyDoc, /facebook\.com\/RoArCoffee\.vn/i);
  assert.match(dailyDoc, /\/ban-tin-thi-truong/);
  assert.match(dailyDoc, /\/journal/);
});

test('Prompt 19: PG integration savepoint helper isolates 42501 denials, prevents 25P02, and rethrows unexpected errors', async () => {
  // Simulate PostgreSQL transaction abort state machine: any error puts TX into aborted state
  // and subsequent non-rollback commands fail with SQLSTATE 25P02 until ROLLBACK TO SAVEPOINT.
  const makePgStateClient = (mode: 'deny_42501' | 'allow_base' | 'unexpected_42p01') => {
    let aborted = false;
    const savepoints: Array<{ name: string; abortedAtEntry: boolean }> = [];
    const log: string[] = [];
    return {
      log,
      get aborted() {
        return aborted;
      },
      async query(sql: string) {
        const trimmed = sql.trim();
        log.push(trimmed);
        const spStart = trimmed.match(/^SAVEPOINT\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i);
        if (spStart) {
          savepoints.push({ name: spStart[1], abortedAtEntry: aborted });
          return { rows: [], rowCount: 0 };
        }
        const spRollback = trimmed.match(/^ROLLBACK\s+TO\s+SAVEPOINT\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i);
        if (spRollback) {
          const idx = savepoints.findIndex((s) => s.name === spRollback[1]);
          assert.ok(idx >= 0, `Unknown savepoint ${spRollback[1]}`);
          aborted = savepoints[idx].abortedAtEntry;
          savepoints.length = idx + 1;
          return { rows: [], rowCount: 0 };
        }
        const spRelease = trimmed.match(/^RELEASE\s+SAVEPOINT\s+([a-zA-Z_][a-zA-Z0-9_]*)$/i);
        if (spRelease) {
          const idx = savepoints.findIndex((s) => s.name === spRelease[1]);
          assert.ok(idx >= 0, `Unknown savepoint ${spRelease[1]}`);
          savepoints.length = idx;
          return { rows: [], rowCount: 0 };
        }
        if (aborted) {
          const err = new Error('current transaction is aborted, commands ignored until end of transaction block') as Error & { code: string };
          err.code = '25P02';
          throw err;
        }
        if (trimmed.includes('roar_editorial_articles_public')) {
          return { rows: [{ slug: 'pub-only', obs_len: 1 }], rowCount: 1 };
        }
        if (mode === 'allow_base') {
          return { rows: [{ qc_note: 'leaked' }], rowCount: 1 };
        }
        aborted = true;
        const err = new Error(mode === 'deny_42501' ? 'permission denied' : 'relation does not exist') as Error & { code: string };
        err.code = mode === 'deny_42501' ? '42501' : '42P01';
        throw err;
      },
    };
  };

  // 1. Both denied with 42501 -> transaction stays healthy so public view SELECT succeeds without 25P02
  const healthyClient = makePgStateClient('deny_42501');
  const articlesDenied = await expectPermissionDeniedInSavepoint(
    healthyClient as any,
    'roar_sp_deny_articles',
    'SELECT qc_note FROM public.roar_editorial_articles LIMIT 1'
  );
  const mediaDenied = await expectPermissionDeniedInSavepoint(
    healthyClient as any,
    'roar_sp_deny_media',
    'SELECT storage_path FROM public.roar_editorial_media LIMIT 1'
  );
  assert.equal(articlesDenied, true);
  assert.equal(mediaDenied, true);
  assert.equal(healthyClient.aborted, false);
  const pubRes = await healthyClient.query('SELECT slug, obs_len FROM public.roar_editorial_articles_public');
  assert.equal(pubRes.rows.length, 1);

  // 2. Unexpectedly permitted query -> returns false and releases savepoint cleanly
  const openClient = makePgStateClient('allow_base');
  assert.equal(
    await expectPermissionDeniedInSavepoint(
      openClient as any,
      'roar_sp_deny_articles',
      'SELECT qc_note FROM public.roar_editorial_articles LIMIT 1'
    ),
    false
  );
  assert.equal(openClient.aborted, false);

  // 3. Unexpected SQLSTATE (42P01) -> rolls back savepoint AND rethrows error
  const brokenClient = makePgStateClient('unexpected_42p01');
  await assert.rejects(
    () =>
      expectPermissionDeniedInSavepoint(
        brokenClient as any,
        'roar_sp_deny_articles',
        'SELECT qc_note FROM public.roar_editorial_articles LIMIT 1'
      ),
    (err: unknown) => (err as { code?: string })?.code === '42P01'
  );
  assert.equal(brokenClient.aborted, false);

  // 4. Static script assertions for both savepoints
  const pgCheckSrc = readFile('scripts/roar-pg-integration-check.ts');
  assert.match(pgCheckSrc, /roar_sp_deny_articles/);
  assert.match(pgCheckSrc, /roar_sp_deny_media/);
  assert.match(pgCheckSrc, /ROLLBACK TO SAVEPOINT/);
  assert.match(pgCheckSrc, /RELEASE SAVEPOINT/);
  assert.match(pgCheckSrc, /=== '42501'/);
  assert.match(pgCheckSrc, /public\.roar_editorial_articles_public/);
});
