import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ROAR_FACEBOOK_PAGE_URL,
  ROAR_PUBLIC_ORIGIN,
  buildEditorialSharePacket,
} from '../shared/editorialStreams.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

test('Prompt 20: security upgrades, overrides, and sole bun.lock preserved', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
    version: string;
    dependencies: Record<string, string>;
    overrides?: Record<string, string>;
  };

  assert.equal(pkg.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(pkg.dependencies.firebase, '^13.5.1');
  assert.equal(pkg.dependencies.ws, '^8.23.4');
  assert.equal(pkg.overrides?.['ws'], '8.23.4');
  assert.equal(pkg.overrides?.['unzipper'], '0.12.5');
  assert.equal(pkg.overrides?.['@isaacs/nonrecursive-glob-match'], '1.1.15');
  assert.equal(pkg.overrides?.['cross-spawn'], '7.1.2');
  assert.equal(pkg.overrides?.['websocket-driver'], '0.8.3');

  assert.equal(fs.existsSync(path.join(ROOT, 'bun.lock')), true);
  assert.equal(fs.existsSync(path.join(ROOT, 'package-lock.json')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'yarn.lock')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'pnpm-lock.yaml')), false);
});

test('Prompt 20: buildEditorialSharePacket enforces publish gate, canonical URLs, and verified observations only', () => {
  const draftPacket = buildEditorialSharePacket({
    stream: 'market_news',
    slug: 'ban-tin-2027-01-01',
    titleVi: 'Bản tin thị trường cà phê 01/01/2027',
    titleEn: 'Coffee Market Bulletin 2027-01-01',
    excerptVi: 'Cập nhật Arabica và Robusta đầu ngày.',
    excerptEn: 'Morning Arabica and Robusta update.',
    bulletinDate: '2027-01-01',
    published: false,
    workflowStatus: 'qc_pending',
    sourceUrl: 'javascript:alert(1)',
    sourceLabel: 'Bad Source',
    marketObservations: [
      { instrument_type: 'arabica_futures', label: 'ICE Arabica', price_value: 245.5, unit: 'cents/lb', currency: 'USD', observation_date: '2027-01-01' },
      { instrument_type: 'culi', label: 'Culi', price_value: null, unit: 'VND/kg', currency: 'VND', observation_date: '2027-01-01' },
    ],
  });

  assert.equal(draftPacket.readyToShare, false);
  assert.equal(draftPacket.canonicalUrl, `${ROAR_PUBLIC_ORIGIN}/ban-tin-thi-truong/ban-tin-2027-01-01`);
  assert.equal(draftPacket.facebookPageUrl, ROAR_FACEBOOK_PAGE_URL);
  assert.equal(draftPacket.captionVi.includes('245.5'), true);
  assert.equal(draftPacket.captionVi.includes('Culi'), false, 'Null observations must never be fabricated into captions');
  assert.equal(draftPacket.captionVi.includes('javascript:'), false, 'Unsafe source URLs must be stripped');

  const liveJournalPacket = buildEditorialSharePacket({
    stream: 'journal',
    slug: 'rang-xay-robusta-honey',
    titleVi: 'Rang xay Robusta Honey',
    titleEn: 'Roasting Robusta Honey',
    excerptVi: 'Ghi chú rang thử nghiệm mẻ nhỏ.',
    excerptEn: 'Small-batch roast notes.',
    published: true,
    workflowStatus: 'published',
    sourceUrl: 'https://roarcoffee.vn/journal',
    sourceLabel: 'ROAR Journal',
  });

  assert.equal(liveJournalPacket.readyToShare, true);
  assert.equal(liveJournalPacket.canonicalUrl, `${ROAR_PUBLIC_ORIGIN}/journal/rang-xay-robusta-honey`);
  assert.equal(liveJournalPacket.captionEn.includes('Roasting Robusta Honey'), true);
  assert.equal(liveJournalPacket.captionVi.includes('https://roarcoffee.vn/journal'), true);
});

test('Prompt 20: .env.example protects root MX, defines editorial RBAC placeholders, and keeps commercial flags false', () => {
  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  assert.match(envExample, /EMAIL_REPLY_TO="?support@inbox\.roarcoffee\.vn"?/);
  assert.match(envExample, /^ROAR_EDITORIAL_EDITORS=""$/m);
  assert.match(envExample, /^ROAR_EDITORIAL_PUBLISHERS=""$/m);
  assert.match(envExample, /^COMMERCIAL_TRANSACTIONS_ENABLED="false"$/m);
  assert.match(envExample, /^PAYMENT_ENABLED="false"$/m);
  assert.match(envExample, /^EMAIL_ENABLED="false"$/m);
  assert.match(envExample, /^EMAIL_INBOUND_ENABLED="false"$/m);
  assert.doesNotMatch(envExample, /PAYOS_API_KEY="[^"]+"/);
  assert.doesNotMatch(envExample, /RESEND_API_KEY="[^"]+"/);
  assert.doesNotMatch(envExample, /SUPABASE_SERVICE_ROLE_KEY="[^"]+"/);
});

test('Prompt 20: status JSON and blocker register stay synced at RC8 with 0 critical/0 high and locked flags', () => {
  const status = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/roar-v4-status.json'), 'utf8')) as {
    version: string;
    productionReady: boolean;
    commercialActivationLocked: boolean;
    vercelFunctionsCount: number;
    featureFlags: Record<string, boolean>;
    database: { migrations: string[] };
    dependencyAudit: { critical: number; high: number; total: number; moderate: number; low: number };
    tests: { total: number; passed: number; failed: number };
  };
  const blockers = JSON.parse(fs.readFileSync(path.join(ROOT, 'ROAR_PRODUCTION_BLOCKERS.json'), 'utf8')) as {
    version: string;
    productionReady: boolean;
    commercialActivationLocked: boolean;
    summary: { criticalAdvisories: number; highAdvisories: number; residualAdvisories: number };
  };

  assert.equal(status.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(blockers.version, '4.0.0-rc.8-production-verified-candidate');
  assert.equal(status.productionReady, false);
  assert.equal(blockers.productionReady, false);
  assert.equal(status.commercialActivationLocked, true);
  assert.equal(blockers.commercialActivationLocked, true);
  assert.equal(status.vercelFunctionsCount, 12);
  for (const val of Object.values(status.featureFlags)) {
    assert.equal(val, false);
  }
  assert.ok(status.database.migrations.some((m) => m.includes('004_roar_market_bulletin.sql')));
  assert.equal(status.dependencyAudit.critical, 0);
  assert.equal(status.dependencyAudit.high, 0);
  assert.equal(blockers.summary.criticalAdvisories, 0);
  assert.equal(blockers.summary.highAdvisories, 0);
  assert.equal(status.dependencyAudit.total, 6);
  assert.equal(blockers.summary.residualAdvisories, 6);
  assert.equal(status.tests.failed, 0);
});

test('Prompt 20: public snapshot PIM catalog integrity preserved without corruption', () => {
  const snap = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/roar-snapshot.json'), 'utf8')) as {
    tables: {
      products: Array<Record<string, unknown>>;
      journal_articles: Array<Record<string, unknown>>;
      cms_pages: Array<Record<string, unknown>>;
      combos?: Array<Record<string, unknown>>;
    };
  };

  const products = snap.tables.products;
  assert.equal(products.length, 96);
  const skus = new Set<string>();
  for (const p of products) {
    const sku = String(p.sku ?? '').trim();
    assert.ok(sku.length > 0, 'Product SKU must be non-empty');
    assert.equal(skus.has(sku), false, `Duplicate SKU detected: ${sku}`);
    skus.add(sku);
    assert.ok(String(p.slug ?? '').trim().length > 0);
    assert.ok(String(p.name_vi ?? '').trim().length > 0);
    assert.ok(String(p.name_en ?? '').trim().length > 0);
    assert.ok(String(p.image_key ?? '').trim().length > 0);
    assert.ok(Number(p.price_vnd ?? 0) >= 0);
    assert.ok(Number(p.inventory ?? 0) >= 0);
    if (p.category !== 'green_bean') {
      assert.ok(Number(p.price_vnd ?? 0) > 0, `Non-green-bean SKU ${sku} must have positive price`);
    }
    if (p.variants_json) {
      assert.doesNotThrow(() => JSON.parse(String(p.variants_json)));
    }
  }
  assert.equal(snap.tables.journal_articles.length, 80);
  assert.equal(snap.tables.cms_pages.length, 12);
});
