import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../src/lib/appVersion.ts';
import {
  resolvePrimaryWriteSource,
  verifyPostgresReadiness,
  type SqlExecutor,
  type SqlQueryResult,
} from '../server/supabasePostgres.ts';

const ROOT = process.cwd();

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listTsFiles(full));
    else if (ent.name.endsWith('.ts')) out.push(full);
  }
  return out.sort();
}

test('Prompt 17 RC8 Release Gate: version synced and all 4 commercial flags remain locked false', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string };
  const status = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/roar-v4-status.json'), 'utf8')) as {
    version: string;
    productionReady: boolean;
    commercialActivationLocked: boolean;
    featureFlags: Record<string, boolean>;
    database: { livePostgresExecuted: boolean };
  };
  assert.equal(pkg.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(APP_VERSION, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(status.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(status.productionReady, false);
  assert.equal(status.commercialActivationLocked, true);
  assert.equal(status.database.livePostgresExecuted, false);
  for (const flag of [
    'COMMERCIAL_TRANSACTIONS_ENABLED',
    'PAYMENT_ENABLED',
    'EMAIL_ENABLED',
    'EMAIL_INBOUND_ENABLED',
  ]) {
    assert.equal(status.featureFlags[flag], false, `Flag ${flag} must remain false in RC8`);
  }
});

test('Prompt 17 RC8 Database Integrity: verifyPostgresReadiness requires full 001->002->003 migration chain & blocks silent SQLite fallback on Vercel', async () => {
  assert.equal(resolvePrimaryWriteSource({ VERCEL: '1' }), 'unconfigured_production');
  assert.equal(resolvePrimaryWriteSource({ NODE_ENV: 'production' }), 'unconfigured_production');
  assert.equal(
    resolvePrimaryWriteSource({ VERCEL: '1', ROAR_PRIMARY_DB: 'sqlite_dev_only' }),
    'unconfigured_production'
  );

  const partialExecutor: SqlExecutor = {
    async query<T = Record<string, unknown>>(sql: string): Promise<SqlQueryResult<T>> {
      if (sql.includes('current_database')) {
        return { rows: [{ db: 'postgres', usr: 'roar_app', ver: 'PostgreSQL 16.4' } as T], rowCount: 1 };
      }
      if (sql.includes('roar_schema_migrations')) {
        return { rows: [{ id: '001_roar_production_schema' } as T], rowCount: 1 };
      }
      if (sql.includes('SELECT id FROM _roar_tx_probe')) {
        return { rows: [{ id: 1 } as T], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    async withTransaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      return fn(this);
    },
  };
  const partialRes = await verifyPostgresReadiness(
    { SUPABASE_DB_URL: 'postgres://user:pass@localhost:5432/roar' },
    partialExecutor
  );
  assert.equal(partialRes.pgConnected, true);
  assert.equal(partialRes.schemaMigrated, false, 'Only 001 applied must NOT pass schemaMigrated');
  assert.ok(partialRes.error?.includes('002_roar_prompt13_hardening'));
  assert.ok(partialRes.error?.includes('003_roar_prompt14_remediation'));
});

test('Prompt 17 RC8 Vercel Budget & Write-Path Isolation: exactly 12 api/*.ts functions, zero SQLite/fs writes, notification-only VietQR alert', () => {
  const apiFiles = listTsFiles(path.join(ROOT, 'api'));
  assert.equal(apiFiles.length, 12, `Expected 12 Vercel api functions, found ${apiFiles.length}`);
  for (const file of apiFiles) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    assert.equal(
      /better-sqlite3|server\/db|fs\.writeFile|roar_coffee\.db/.test(src),
      false,
      `${rel} must not use SQLite or local filesystem writes`
    );
  }
  const vietqr = fs.readFileSync(path.join(ROOT, 'api/webhooks/vietqr.ts'), 'utf8');
  assert.ok(vietqr.includes("mode: 'notification_only_no_ledger_mutation'"));
  assert.ok(vietqr.includes('isTooLarge ? 413 : 400'));

  const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  assert.ok(vercelJson.rewrites.some((r) => r.destination.includes('/api/production?domain=payment')));
  assert.ok(vercelJson.rewrites.some((r) => r.destination === '/index.html'));
  assert.ok(
    vercelJson.headers.some(
      (h) => h.source === '/index.html' && h.headers.some((x) => x.key === 'Cache-Control' && x.value.includes('no-store'))
    )
  );
  assert.ok(
    vercelJson.headers.some(
      (h) => h.source === '/sw.js' && h.headers.some((x) => x.key === 'Cache-Control' && x.value.includes('no-store'))
    )
  );
});

test('Prompt 17 RC8 Email OS, Templates, Mailboxes & Setup Wizard Gate Enforcement', () => {
  const emailSvc = fs.readFileSync(path.join(ROOT, 'server/email/emailService.ts'), 'utf8');
  assert.ok(
    emailSvc.includes("support@inbox.roarcoffee.vn"),
    'Default replyTo must use inbox.roarcoffee.vn subdomain to preserve root domain MX'
  );
  assert.equal(
    emailSvc.includes("'support@roarcoffee.vn'"),
    false,
    'Default replyTo must not fall back to root domain roarcoffee.vn'
  );

  const templatesSrc = fs.readFileSync(path.join(ROOT, 'src/lib/emailTemplates.ts'), 'utf8');
  const codes = new Set([...templatesSrc.matchAll(/code:\s*'(EM\d{3})'/g)].map((m) => m[1]));
  assert.equal(codes.size, 20, 'Must contain all 20 email templates EM001-EM020');

  const mailPanel = fs.readFileSync(path.join(ROOT, 'src/nexo-erp/components/erp/ErpMailCenterPanel.tsx'), 'utf8');
  const deptMatches = [...mailPanel.matchAll(/\{\s*key:\s*'([^']+)',\s*label:/g)].map((m) => m[1]).filter((k) => k !== 'all');
  assert.equal(deptMatches.length, 11, 'Must configure all 11 department mailboxes');

  const wizard = fs.readFileSync(path.join(ROOT, 'src/nexo-erp/components/erp/ErpProductionConfigCenterPanel.tsx'), 'utf8');
  assert.ok(wizard.includes('!report.productionActivationLocked'), 'Step 12 must remain unverified while activation is locked');
  assert.ok(wizard.includes('ROAR_RC8_SECURITY_REPORT.md'));
  assert.ok(wizard.includes('ROAR_RC8_ACCEPTANCE_REPORT.md'));
});
