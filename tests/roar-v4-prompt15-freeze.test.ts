import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APP_VERSION } from '../src/lib/appVersion.ts';
import {
  PUBLIC_SITE_SETTING_KEYS,
  PUBLIC_SNAPSHOT_FIELD_ALLOWLIST,
  sanitizeSnapshotForPublic,
  type RoarCmsSnapshot,
} from '../server/snapshot.ts';
import { runSensitiveDataScan } from '../scripts/roar-secret-scan.ts';

const ROOT = process.cwd();

test('Prompt 15 Freeze: version synchronized at 4.0.0-rc.8-production-verified-candidate across package.json, appVersion, and status JSON', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    version: string;
    overrides?: Record<string, string>;
  };
  const status = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/roar-v4-status.json'), 'utf8')) as {
    version: string;
    productionReady: boolean;
    commercialActivationLocked: boolean;
  };
  assert.equal(pkg.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(APP_VERSION, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(status.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(status.productionReady, false);
  assert.equal(status.commercialActivationLocked, true);
  assert.equal(pkg.overrides?.['cross-spawn'], '7.1.2');
  assert.equal(pkg.overrides?.['websocket-driver'], '0.8.3');
});

test('Prompt 15 Data Protection: explicit public snapshot allowlist strips unknown fields, private tables, and internal settings', () => {
  const dirtySnapshot: RoarCmsSnapshot = {
    version: 1,
    exportedAt: '2026-12-26T00:00:00Z',
    tables: {
      products: [
        {
          id: 1,
          slug: 'roar-dam',
          sku: 'ROAR-DAM',
          name_vi: 'ROAR ĐẬM',
          name_en: 'ROAR BOLD',
          price_vnd: 185000,
          is_demo_data: 1,
          internal_cost_secret: 99999,
        },
      ],
      coffee_origins: [],
      personalities: [],
      cms_pages: [],
      journal_articles: [],
      promotions: [{ id: 1, code: 'ROAR10', used_count: 42, internal_note: 'secret' }],
      membership_tiers: [],
      loyalty_settings: [],
      site_settings: [
        { key: 'brand_name', value: 'ROAR Coffee' },
        { key: 'wallet_approval_mode', value: 'manual' },
        { key: 'custom_internal_api_token', value: 'should_never_leak' },
      ],
      media_assets: [],
      socialflow_channels: [{ id: 1, name: 'FB', webhook_url: 'https://secret.example/hook', last_webhook_status: '200' }],
      socialflow_posts: [
        {
          id: 1,
          title: 'Post',
          created_by: 'admin@roarcoffee.vn',
          safety_notes: 'internal review',
          webhook_delivery_status: 'sent',
        },
      ],
      socialflow_inbox: [{ id: 1, sender_email: 'lead@customer.vn', sender_phone: '0901234567' }],
      inventory_logs: [{ id: 1, actor_email: 'staff@roarcoffee.vn' }],
      crm_automation_runs: [{ id: 1, actor_email: 'staff@roarcoffee.vn' }],
      socialflow_logs: [{ id: 1, actor_email: 'staff@roarcoffee.vn' }],
    },
  };

  const clean = sanitizeSnapshotForPublic(dirtySnapshot);
  assert.equal('internal_cost_secret' in clean.tables.products[0], false);
  assert.equal('is_demo_data' in clean.tables.products[0], false);
  assert.equal('used_count' in clean.tables.promotions[0], false);
  assert.equal('internal_note' in clean.tables.promotions[0], false);
  assert.deepEqual(clean.tables.site_settings, [{ key: 'brand_name', value: 'ROAR Coffee' }]);
  assert.equal(PUBLIC_SITE_SETTING_KEYS.has('wallet_approval_mode'), false);
  assert.equal('webhook_url' in clean.tables.socialflow_channels![0], false);
  assert.equal('created_by' in clean.tables.socialflow_posts![0], false);
  assert.equal('safety_notes' in clean.tables.socialflow_posts![0], false);
  assert.equal('socialflow_inbox' in clean.tables, false);
  assert.equal('inventory_logs' in clean.tables, false);
  assert.equal('crm_automation_runs' in clean.tables, false);
  assert.equal('socialflow_logs' in clean.tables, false);
  assert.ok(PUBLIC_SNAPSHOT_FIELD_ALLOWLIST.products.includes('sku'));
});

test('Prompt 15 Security Scan: repository and live public/roar-snapshot.json pass automated secret & allowlist scan', () => {
  const result = runSensitiveDataScan(ROOT);
  assert.equal(result.ok, true, `Unexpected findings: ${JSON.stringify(result.findings)}`);
  assert.equal(result.findings.length, 0);
  assert.ok(result.scannedFiles > 100);
});

test('Prompt 15 Repo Hygiene & CI: .gitignore blocks operational DBs, CI includes postgres:16 & free cron is safely gated', () => {
  const gitignore = fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8');
  for (const rule of ['data/*.db', 'data/*.sqlite', 'data/roar-cms-snapshot.json', 'data/tts-cache/', 'data/erp/']) {
    assert.ok(gitignore.includes(rule), `.gitignore missing ${rule}`);
  }

  const ci = fs.readFileSync(path.join(ROOT, '.github/workflows/roar-dos-ci.yml'), 'utf8');
  assert.ok(ci.includes('bun run security:scan'));
  assert.ok(ci.includes('postgres:16-alpine'));
  assert.ok(ci.includes('bun run pg:integration'));

  const emailCron = fs.readFileSync(path.join(ROOT, '.github/workflows/roar-email-drain.yml'), 'utf8');
  assert.ok(emailCron.includes("vars.ROAR_EMAIL_CRON_ENABLED == 'true'"));
  assert.ok(emailCron.includes('ROAR_CRON_SECRET'));
});

test('Prompt 15 Vercel Freeze: api/ stays at <= 12 functions and bun.lock is sole lockfile', () => {
  const countTs = (dir: string): number =>
    fs.readdirSync(dir, { withFileTypes: true }).reduce((acc, ent) => {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) return acc + countTs(full);
      return ent.name.endsWith('.ts') ? acc + 1 : acc;
    }, 0);
  assert.ok(countTs(path.join(ROOT, 'api')) <= 12);
  assert.equal(fs.existsSync(path.join(ROOT, 'bun.lock')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'package-lock.json')), false);
});
