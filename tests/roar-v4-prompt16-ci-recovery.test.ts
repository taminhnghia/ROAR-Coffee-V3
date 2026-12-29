import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import Database from 'better-sqlite3';
import { APP_VERSION } from '../src/lib/appVersion.ts';
import { checkProhibitedArtifactPath, runSensitiveDataScan } from '../scripts/roar-secret-scan.ts';

const ROOT = process.cwd();

test('Prompt 16 Release Sync: version is 4.0.0-rc.8-production-verified-candidate and commercial activation stays locked', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    version: string;
    scripts?: Record<string, string>;
  };
  const status = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/roar-v4-status.json'), 'utf8')) as {
    version: string;
    productionReady: boolean;
    commercialActivationLocked: boolean;
    database: { livePostgresExecuted: boolean };
  };
  assert.equal(pkg.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(APP_VERSION, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(status.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(status.productionReady, false);
  assert.equal(status.commercialActivationLocked, true);
  assert.equal(status.database.livePostgresExecuted, false);
  assert.equal(pkg.scripts?.['db:ci-fixture'], 'tsx scripts/roar-ci-sqlite-fixture.ts');
});

test('Prompt 16 Payment Reconciliation: unrecognized payOS status preserves provider_unknown and returns 409', () => {
  const src = fs.readFileSync(path.join(ROOT, 'api/production.ts'), 'utf8');
  assert.ok(
    src.includes("errorCode: 'provider_status_unrecognized'"),
    'Reconciliation must return explicit provider_status_unrecognized error code'
  );
  assert.ok(
    src.includes("action: 'payment_reconcile_unrecognized_status'"),
    'Unrecognized provider status must write an audit event'
  );
  assert.ok(
    src.includes('return sendJson(res, 409,'),
    'Unrecognized provider status must return HTTP 409 to keep intent locked'
  );
  assert.ok(
    !src.includes("remote === 'PENDING' || remote === 'PROCESSING' ? 'pending' : 'failed'"),
    'Reconciliation must NOT fall through unrecognized statuses to failed'
  );
});

test('Prompt 16 PG Integration Script: matches production SQL schema, migration ledger, RLS probe, and target guard', () => {
  const script = fs.readFileSync(path.join(ROOT, 'scripts/roar-pg-integration-check.ts'), 'utf8');
  // roar_rate_limits NOT NULL window_start supplied without weakening schema
  assert.ok(script.includes('window_start'), 'roar_rate_limits rollback probe must supply window_start');
  // roar_orders BIGINT id and required NOT NULL columns
  assert.ok(script.includes('customer_phone'), 'roar_orders fixture must supply customer_phone');
  assert.ok(script.includes('shipping_address'), 'roar_orders fixture must supply shipping_address');
  assert.ok(script.includes('subtotal'), 'roar_orders fixture must supply subtotal');
  assert.ok(!script.includes("'__PG_CI_OID__'"), 'roar_orders.id must be BIGINT, not string sentinel');
  // Migration ledger validates both id and numeric version
  assert.ok(script.includes('SELECT id, version::text AS version FROM public.roar_schema_migrations'));
  for (const expected of [
    '001_roar_production_schema',
    '202612240001',
    '002_roar_prompt13_hardening',
    '202612250002',
    '003_roar_prompt14_remediation',
    '202612260003',
  ]) {
    assert.ok(script.includes(expected), `PG integration script missing expected migration marker: ${expected}`);
  }
  // Safety guard, rollback wrapper, and restricted-role RLS probe
  assert.ok(script.includes('isSafeTestTarget'));
  assert.ok(script.includes('runInRollbackTx'));
  assert.ok(script.includes('roar_ci_rls_probe'));
});

test('Prompt 16 CI Workflow: creates isolated temp ROAR_DATA_DIR and runs mandatory DB checks without continue-on-error', () => {
  const wf = fs.readFileSync(path.join(ROOT, '.github/workflows/roar-dos-ci.yml'), 'utf8');
  assert.ok(wf.includes('db:ci-fixture'));
  assert.ok(wf.includes('db:validate'));
  assert.ok(wf.includes('db:reconcile'));
  assert.ok(wf.includes('pg:validate'));
  assert.ok(wf.includes('pg:migrate'));
  assert.ok(wf.includes('ROAR_DATA_DIR'));
  const fixtureStepIdx = wf.indexOf('db:ci-fixture');
  const secScanStepIdx = wf.indexOf('security:scan');
  const pgJobIdx = wf.indexOf('postgres-integration:');
  assert.ok(fixtureStepIdx > 0 && secScanStepIdx > fixtureStepIdx);
  assert.ok(pgJobIdx > 0);
  const dbStepSection = wf.slice(Math.max(0, fixtureStepIdx - 300), secScanStepIdx);
  const pgJobSection = wf.slice(pgJobIdx);
  assert.ok(!dbStepSection.includes('continue-on-error: true'), 'Mandatory SQLite/PG validation step must not suppress failures');
  assert.ok(!pgJobSection.includes('continue-on-error: true'), 'Mandatory PostgreSQL 16 integration job must not suppress failures');
});

test('Prompt 16 Secret Scanner: blocks prohibited operational DB/export/key/env files anywhere in repo', () => {
  for (const bad of [
    'data/roar_coffee.db',
    'data/roar-cms-snapshot.json',
    'data/erp/orders.csv',
    'backups/prod.dump',
    'nested/leak.sqlite',
    'keys/private.pem',
    '.env',
    '.env.production',
    'public/snapshot.bak',
  ]) {
    assert.ok(checkProhibitedArtifactPath(bad), `Scanner must reject prohibited path: ${bad}`);
  }
  assert.equal(checkProhibitedArtifactPath('.env.example'), null);
  assert.equal(checkProhibitedArtifactPath('public/roar-snapshot.json'), null);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-scan-neg-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'nested'), { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'nested', 'leak.db'), 'sqlite-placeholder');
    const res = runSensitiveDataScan(tmpDir);
    assert.equal(res.ok, false);
    assert.ok(res.findings.some((f) => f.file === 'nested/leak.db' && f.rule === 'private_export_or_key_artifact'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Prompt 16 Synthetic SQLite Fixture: builds cleanly in temp dir, passes validate/reconcile, preserves public snapshot, and catches corruption', () => {
  const pubSnapPath = path.join(ROOT, 'public/roar-snapshot.json');
  const beforeHash = fs.existsSync(pubSnapPath)
    ? crypto.createHash('sha256').update(fs.readFileSync(pubSnapPath)).digest('hex')
    : '';

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-ci-fixture-test-'));
  const env = { ...process.env, ROAR_DATA_DIR: tmpDir, ROAR_CI_SYNTHETIC_FIXTURE: 'true' };
  const tsxBin = path.join(ROOT, 'node_modules', '.bin', 'tsx');

  try {
    // 1. Positive fixture build + validate + reconcile (idempotent double run)
    execFileSync(tsxBin, ['scripts/roar-ci-sqlite-fixture.ts'], { cwd: ROOT, env, stdio: 'pipe' });
    execFileSync(tsxBin, ['scripts/roar-ci-sqlite-fixture.ts'], { cwd: ROOT, env, stdio: 'pipe' });
    const valOut = JSON.parse(
      execFileSync(tsxBin, ['scripts/roar-db-cli.ts', 'validate'], { cwd: ROOT, env, encoding: 'utf8' })
    ) as { ok: boolean };
    const recOut = JSON.parse(
      execFileSync(tsxBin, ['scripts/roar-db-cli.ts', 'reconcile'], { cwd: ROOT, env, encoding: 'utf8' })
    ) as { ok: boolean };
    assert.equal(valOut.ok, true);
    assert.equal(recOut.ok, true);

    // Confirm public snapshot untouched
    const afterHash = fs.existsSync(pubSnapPath)
      ? crypto.createHash('sha256').update(fs.readFileSync(pubSnapPath)).digest('hex')
      : '';
    assert.equal(afterHash, beforeHash, 'Synthetic CI fixture must never modify public/roar-snapshot.json');

    // 2. Negative check: negative stock must fail reconcile non-zero
    const dbPath = path.join(tmpDir, 'roar_coffee.db');
    const db = new Database(dbPath);
    try {
      db.prepare("UPDATE products SET inventory = -5 WHERE sku = 'CI-SYNTH-SKU-001'").run();
    } finally {
      db.close();
    }
    assert.throws(() => {
      execFileSync(tsxBin, ['scripts/roar-db-cli.ts', 'reconcile'], { cwd: ROOT, env, stdio: 'pipe' });
    });

    // 3. Negative check: orphan order item must fail reconcile non-zero (even after fixing stock)
    const db2 = new Database(dbPath);
    try {
      db2.pragma('foreign_keys = OFF');
      db2.prepare("UPDATE products SET inventory = 50 WHERE sku = 'CI-SYNTH-SKU-001'").run();
      db2
        .prepare(
          `INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
           VALUES (999999, 1, 'ORPHAN-SKU', 'Orphan', 'Orphan', '250g', 1, 1000, 1000)`
        )
        .run();
    } finally {
      db2.close();
    }
    assert.throws(() => {
      execFileSync(tsxBin, ['scripts/roar-db-cli.ts', 'reconcile'], { cwd: ROOT, env, stdio: 'pipe' });
    });
    assert.throws(() => {
      execFileSync(tsxBin, ['scripts/roar-db-cli.ts', 'validate'], { cwd: ROOT, env, stdio: 'pipe' });
    });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
