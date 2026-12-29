import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import Database from 'better-sqlite3';
import { sanitizeSnapshotForPublic } from '../server/snapshot';

const ROOT = process.cwd();

function listApiTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listApiTsFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.ts')) out.push(full);
  }
  return out.sort();
}

test('MB01 journal_articles additive columns exist in isolated SQLite database', () => {
  const dbPath = path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db');
  assert.equal(fs.existsSync(dbPath), true, `Expected SQLite DB at ${dbPath}`);
  const db = new Database(dbPath, { readonly: true });
  try {
    const cols = new Set(
      (db.prepare('PRAGMA table_info(journal_articles)').all() as Array<{ name: string }>).map(
        (c) => c.name
      )
    );
    for (const required of [
      'series',
      'workflow_status',
      'source_url',
      'source_label',
      'import_hash',
      'qc_note',
      'qc_checked_by',
      'updated_at',
    ]) {
      assert.equal(cols.has(required), true, `Missing journal_articles column: ${required}`);
    }
  } finally {
    db.close();
  }
});

test('MB02 public snapshot sanitizes journal drafts and internal editorial QC fields', () => {
  const sanitized = sanitizeSnapshotForPublic({
    version: 1,
    exportedAt: '2026-12-28T00:00:00.000Z',
    tables: {
      journal_articles: [
        {
          id: 1,
          slug: 'published-market-dispatch',
          title_vi: 'Bản tin xuất bản',
          title_en: 'Published Dispatch',
          category: 'Market',
          series: 'market-news',
          workflow_status: 'published',
          published: 1,
          source_url: 'https://example.com/report',
          source_label: 'ICE Report',
          import_hash: 'sha256-internal',
          qc_note: 'Internal editor note',
          qc_checked_by: 'editor@roarcoffee.vn',
          cms_edited: 1,
          updated_at: '2026-12-28T00:00:00.000Z',
        },
        {
          id: 2,
          slug: 'draft-secret-dispatch',
          title_vi: 'Bản nháp nội bộ',
          title_en: 'Internal Draft',
          category: 'Market',
          series: 'market-news',
          workflow_status: 'draft',
          published: 0,
          qc_note: 'Must never leak',
        },
      ],
    },
  } as any);

  const articles = (sanitized.tables as any).journal_articles as Array<Record<string, unknown>>;
  assert.equal(articles.length, 1, 'Draft articles must be excluded from public snapshot');
  const pub = articles[0];
  assert.equal(pub.slug, 'published-market-dispatch');
  assert.equal(pub.series, 'market-news');
  assert.equal(pub.source_url, 'https://example.com/report');
  assert.equal(pub.source_label, 'ICE Report');
  assert.equal(pub.updated_at, '2026-12-28T00:00:00.000Z');
  for (const internalField of ['qc_note', 'qc_checked_by', 'import_hash', 'cms_edited', 'workflow_status']) {
    assert.equal(internalField in pub, false, `Internal field leaked in public snapshot: ${internalField}`);
  }
});

test('MB03 server implements idempotent draft import and guarded draft->qc_pending->published workflow', () => {
  const src = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
  assert.match(src, /app\.post\('\/api\/admin\/journal\/import',\s*requirePermission\('posts'\)/);
  assert.match(src, /skipped_unchanged/);
  assert.match(src, /skipped_cms_edited/);
  assert.match(src, /'draft'[\s\S]{0,160}workflow_status|workflow_status[\s\S]{0,160}'draft'/);
  assert.match(src, /app\.post\('\/api\/admin\/journal\/:id\/workflow',\s*requirePermission\('posts'\)/);
  assert.match(src, /draft:\s*new Set\(\['qc_pending',\s*'archived'\]\)/);
  assert.match(src, /qc_pending:\s*new Set\(\['draft',\s*'published',\s*'archived'\]\)/);
  assert.match(src, /status\(409\)/);
});

test('MB04 routes, OG metadata, safe rendering, and 12/12 Vercel function budget remain intact', () => {
  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.match(appSrc, /path="ban-tin-thi-truong"/);
  assert.match(appSrc, /path="ban-tin-thi-truong\/:slug"/);

  const pageSrc = fs.readFileSync(path.join(ROOT, 'src/pages/MarketBulletinPage.tsx'), 'utf8');
  assert.equal(pageSrc.includes('dangerouslySetInnerHTML'), false, 'MarketBulletinPage must not use raw HTML injection');
  assert.match(pageSrc, /NewsArticle/);
  assert.match(pageSrc, /CollectionPage/);
  assert.match(pageSrc, /ROAR Journey/);

  const vercelJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const rewrites: Array<{ source: string; destination: string }> = vercelJson.rewrites || [];
  assert.equal(
    rewrites.some(
      (r) =>
        r.source.includes('ban-tin-thi-truong') &&
        r.destination.startsWith('/api/og?path=/ban-tin-thi-truong')
    ),
    true,
    'vercel.json must rewrite /ban-tin-thi-truong/:slug crawlers to /api/og'
  );

  const ogSrc = fs.readFileSync(path.join(ROOT, 'api/og.ts'), 'utf8');
  assert.match(ogSrc, /ban-tin-thi-truong/);
  assert.match(ogSrc, /NewsArticle/);

  const apiFiles = listApiTsFiles(path.join(ROOT, 'api'));
  assert.equal(apiFiles.length, 12, `Expected 12/12 api/*.ts functions, found ${apiFiles.length}`);
});
