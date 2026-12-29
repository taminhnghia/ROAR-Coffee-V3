import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import Database from 'better-sqlite3';
import {
  buildCanonicalEditorialSlug,
  isMarketNewsArticle,
  isPublishedArticleRecord,
  isSafeHttpReferenceUrl,
  parsePastedMarkdownOrWordText,
  resolveArticleStream,
} from '../shared/editorialStreams.ts';
import { ADMIN_ROLE_PRESETS, ALL_ADMIN_PERMISSIONS, hashPassword, signSessionToken } from '../server/auth.ts';
import { createPgRepositories } from '../server/repositories/pgRepositories.ts';
import productionHandler from '../api/production.ts';
import type { IncomingMessage, ServerResponse } from 'node:http';

const ROOT = process.cwd();

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      if (!addr || typeof addr === 'string') {
        srv.close();
        reject(new Error('Could not acquire free port'));
        return;
      }
      const port = addr.port;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForHealth(baseUrl: string, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastErr = '';
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return;
      lastErr = `HTTP ${res.status}`;
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/api/health: ${lastErr}`);
}

function startExpressServer(opts: { port: number; dataDir: string; authSecret: string }): ChildProcess {
  const tsxBin = path.join(ROOT, 'node_modules', '.bin', 'tsx');
  return spawn(tsxBin, ['server.ts'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(opts.port),
      NODE_ENV: 'production',
      ROAR_DATA_DIR: opts.dataDir,
      AUTH_SECRET: opts.authSecret,
      ROAR_CI_SYNTHETIC_FIXTURE: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

async function stopProcess(proc: ChildProcess | null): Promise<void> {
  if (!proc || proc.exitCode !== null) return;
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve();
    }, 3000);
    proc.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    try {
      proc.kill('SIGTERM');
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

function callVercelHandler(opts: {
  method: string;
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
}): Promise<{ statusCode: number; headers: Record<string, string>; body: string }> {
  return new Promise((resolve, reject) => {
    const reqEmitter = new EventEmitter();
    const req = Object.assign(reqEmitter, {
      method: opts.method,
      url: opts.url,
      headers: Object.fromEntries(
        Object.entries(opts.headers || {}).map(([k, v]) => [k.toLowerCase(), v])
      ),
      socket: { remoteAddress: '127.0.0.1' },
    }) as unknown as IncomingMessage;

    const chunks: Buffer[] = [];
    const headers: Record<string, string> = {};
    let statusCode = 200;

    const res = {
      get statusCode() {
        return statusCode;
      },
      set statusCode(code: number) {
        statusCode = code;
      },
      setHeader(name: string, val: string | number | readonly string[]) {
        headers[name.toLowerCase()] = Array.isArray(val) ? val.join(', ') : String(val);
      },
      getHeader(name: string) {
        return headers[name.toLowerCase()];
      },
      end(chunk?: string | Buffer) {
        if (chunk !== undefined) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        resolve({
          statusCode,
          headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      },
    } as unknown as ServerResponse;

    productionHandler(req, res).catch(reject);

    process.nextTick(() => {
      if (opts.body !== undefined) {
        const raw = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
        reqEmitter.emit('data', Buffer.from(raw, 'utf8'));
      }
      reqEmitter.emit('end');
    });
  });
}

test('MB05 shared editorial stream isolation, RBAC preset, slug stability & safe paste parser', () => {
  // Legacy Journal articles NEVER leak into market_news even with market-looking titles
  assert.equal(resolveArticleStream({ series: '' }), 'journal');
  assert.equal(isMarketNewsArticle({ series: '' }), false);
  assert.equal(isMarketNewsArticle({ series: 'roar-journey' }), false);
  assert.equal(resolveArticleStream({ series: 'roar-journey' }), 'roar_journey');
  assert.equal(isMarketNewsArticle({ stream: 'market_news', series: '' }), true);
  assert.equal(isMarketNewsArticle({ series: 'market-news' }), true);

  // Published eligibility requires BOTH published=1/true AND workflow_status='published'
  assert.equal(isPublishedArticleRecord({ published: 1, workflow_status: 'draft' }), false);
  assert.equal(isPublishedArticleRecord({ published: 1, workflow_status: 'qc_pending' }), false);
  assert.equal(isPublishedArticleRecord({ published: 0, workflow_status: 'published' }), false);
  assert.equal(isPublishedArticleRecord({ published: 1, workflow_status: 'published' }), true);

  // RBAC: publish_posts exists, super_admin has it, content_editor does NOT automatically get it
  assert.equal((ALL_ADMIN_PERMISSIONS as readonly string[]).includes('publish_posts'), true);
  assert.equal(ADMIN_ROLE_PRESETS.super_admin.includes('publish_posts'), true);
  assert.equal(ADMIN_ROLE_PRESETS.content_editor.includes('publish_posts'), false);

  // Canonical slug stability
  assert.equal(
    buildCanonicalEditorialSlug({
      stream: 'market_news',
      bulletinDate: '2026-12-28',
      ordinal: 1,
      title: 'Bản tin giá Robusta London sáng nay',
    }),
    'ban-tin-ca-phe-2026-12-28-01'
  );

  // Safe URL validation blocks javascript: / data:
  assert.equal(isSafeHttpReferenceUrl('javascript:alert(1)'), '');
  assert.equal(isSafeHttpReferenceUrl('data:text/html,<script>x</script>'), '');
  assert.equal(isSafeHttpReferenceUrl('https://www.ice.com/products'), 'https://www.ice.com/products');

  // Paste parser normalizes Word bullets & extracts metadata safely as plain text
  const parsed = parsePastedMarkdownOrWordText(
    '# Giá Robusta London Tăng Nhẹ\nNguồn: ICE Europe https://www.ice.com/report\nNgày: 28/12/2026\n• Hợp đồng kỳ hạn tháng 3/2027 tăng 1.2%\n• Nguồn cung Tây Nguyên ổn định'
  );
  assert.equal(parsed.titleVi, 'Giá Robusta London Tăng Nhẹ');
  assert.equal(parsed.bulletinDate, '2026-12-28');
  assert.equal(parsed.sourceUrl, 'https://www.ice.com/report');
  assert.match(parsed.contentVi, /^- Hợp đồng kỳ hạn/m);
});

test('MB06 PostgreSQL editorial migration 004, Vercel API 503 fail-closed & transactional idempotency', async () => {
  const mig004 = fs.readFileSync(
    path.join(ROOT, 'supabase/migrations/004_roar_market_bulletin.sql'),
    'utf8'
  );
  assert.match(mig004, /CREATE TABLE IF NOT EXISTS public\.roar_editorial_articles/);
  assert.match(mig004, /uq_roar_editorial_stream_date_ordinal/);
  assert.match(mig004, /CHECK \(stream IN \('journal', 'roar_journey', 'market_news'\)\)/);
  assert.match(mig004, /ENABLE ROW LEVEL SECURITY/);
  assert.match(mig004, /004_roar_market_bulletin/);

  const ogSrc = fs.readFileSync(path.join(ROOT, 'api/og.ts'), 'utf8');
  assert.match(ogSrc, /getPgExecutor/);
  assert.match(ogSrc, /noindex, nofollow/);
  assert.match(ogSrc, /article:published_time/);
  assert.match(ogSrc, /article:modified_time/);
  assert.match(ogSrc, /rawClean\.startsWith\('\/en\/'\)/);

  // Without DATABASE_URL, Vercel /api/production?domain=journal MUST fail closed with 503 (never SQLite/tmp)
  const prevDbUrl = process.env.DATABASE_URL;
  const prevPgUrl = process.env.SUPABASE_DB_URL;
  const prevPgDirect = process.env.POSTGRES_URL;
  delete process.env.DATABASE_URL;
  delete process.env.SUPABASE_DB_URL;
  delete process.env.POSTGRES_URL;
  try {
    const res503 = await callVercelHandler({
      method: 'GET',
      url: '/api/production?domain=journal&action=list&stream=market_news',
    });
    assert.equal(res503.statusCode, 503);
    assert.match(res503.body, /PostgreSQL/i);
  } finally {
    if (prevDbUrl !== undefined) process.env.DATABASE_URL = prevDbUrl;
    if (prevPgUrl !== undefined) process.env.SUPABASE_DB_URL = prevPgUrl;
    if (prevPgDirect !== undefined) process.env.POSTGRES_URL = prevPgDirect;
  }

  // Test pgRepositories.editorial idempotent upsert lifecycle with in-memory transactional mock
  interface MockRow {
    id: number;
    tenant_id: string;
    company_id: string;
    slug: string;
    stream: string;
    bulletin_date: string | null;
    ordinal: number;
    import_hash: string;
    cms_edited: boolean;
    workflow_status: string;
    published: boolean;
    revision_version: number;
    qc_note: string;
    qc_checked_by: string;
  }
  const rows: MockRow[] = [];
  let nextId = 1;
  const mockExecutor = {
    async query<T = any>(sql: string, params: unknown[] = []): Promise<{ rows: T[]; rowCount: number }> {
      if (sql.includes('WHERE tenant_id = $1 AND company_id = $2') && sql.includes('AND stream = $3 AND bulletin_date = $4::date AND ordinal = $5')) {
        const hit = rows.find(
          (r) =>
            r.tenant_id === params[0] &&
            r.company_id === params[1] &&
            r.stream === params[2] &&
            r.bulletin_date === params[3] &&
            r.ordinal === Number(params[4])
        );
        return { rows: (hit ? [hit] : []) as T[], rowCount: hit ? 1 : 0 };
      }
      if (sql.includes('WHERE slug = $1 AND tenant_id = $2 AND company_id = $3')) {
        const hit = rows.find((r) => r.slug === params[0] && r.tenant_id === params[1] && r.company_id === params[2]);
        return { rows: (hit ? [hit] : []) as T[], rowCount: hit ? 1 : 0 };
      }
      if (sql.includes('WHERE id = $1 AND tenant_id = $2 AND company_id = $3')) {
        const hit = rows.find((r) => r.id === Number(params[0]) && r.tenant_id === params[1] && r.company_id === params[2]);
        return { rows: (hit ? [hit] : []) as T[], rowCount: hit ? 1 : 0 };
      }
      if (sql.trimStart().startsWith('INSERT INTO public.roar_editorial_articles')) {
        const dupKey = rows.some(
          (r) =>
            r.tenant_id === params[0] &&
            r.company_id === params[1] &&
            r.stream === params[3] &&
            r.bulletin_date === params[20] &&
            r.ordinal === Number(params[21]) &&
            Number(params[21]) > 0
        );
        const dupSlug = rows.some((r) => r.slug === params[2]);
        if (dupKey || dupSlug) return { rows: [], rowCount: 0 };
        const rec: MockRow = {
          id: nextId++,
          tenant_id: String(params[0]),
          company_id: String(params[1]),
          slug: String(params[2]),
          stream: String(params[3]),
          bulletin_date: params[20] ? String(params[20]) : null,
          ordinal: Number(params[21]),
          import_hash: String(params[27]),
          cms_edited: false,
          workflow_status: 'draft',
          published: false,
          revision_version: 1,
          qc_note: '',
          qc_checked_by: '',
        };
        rows.push(rec);
        return { rows: [{ id: rec.id, slug: rec.slug }] as T[], rowCount: 1 };
      }
      if (sql.includes('SET\n              workflow_status = $1')) {
        const hit = rows.find((r) => r.id === Number(params[4]));
        if (hit) {
          hit.workflow_status = String(params[0]);
          hit.published = Boolean(params[1]);
          hit.qc_note = String(params[2]);
          hit.qc_checked_by = String(params[3]);
          hit.cms_edited = true;
        }
        return { rows: [], rowCount: hit ? 1 : 0 };
      }
      if (sql.includes('import_hash = $22, revision_version = $23')) {
        const hit = rows.find((r) => r.id === Number(params[23]));
        if (hit) {
          hit.import_hash = String(params[21]);
          hit.revision_version = Number(params[22]);
        }
        return { rows: [], rowCount: hit ? 1 : 0 };
      }
      return { rows: [], rowCount: 0 };
    },
    async withTransaction<T>(fn: (tx: any) => Promise<T>): Promise<T> {
      return fn(mockExecutor);
    },
  };
  const repos = createPgRepositories(mockExecutor as any);
  const baseItem = {
    slug: 'ban-tin-ca-phe-2026-12-28-01',
    stream: 'market_news' as const,
    series: 'market-news',
    category: 'market-news',
    tags: ['Robusta'],
    title_vi: 'Bản tin 28/12 #1',
    title_en: 'Bulletin 28/12 #1',
    excerpt_vi: 'Tóm tắt',
    excerpt_en: 'Summary',
    content_vi: 'Nội dung gốc',
    content_en: 'Original content',
    author: 'ROAR',
    read_minutes: 3,
    image_key: 'hero_roar_coffee',
    gallery: [],
    chart_type: '',
    source_url: 'https://www.ice.com',
    source_label: 'ICE Europe',
    bulletin_date: '2026-12-28',
    ordinal: 1,
    contract_month: 3,
    contract_year: 2027,
    price_value: 4520,
    price_currency: 'USD',
    price_unit: 'USD/MT',
    import_hash: 'hash-v1',
  };

  const first = await repos.editorial.upsertImportedItem(baseItem);
  assert.equal(first.action, 'inserted_draft');
  assert.equal(first.workflow_status, 'draft');
  const dup = await repos.editorial.upsertImportedItem(baseItem);
  assert.equal(dup.action, 'unchanged');
  await repos.editorial.transitionWorkflow(first.id!, 'published', 'pub@roarcoffee.vn', 'OK');
  const blocked = await repos.editorial.upsertImportedItem({ ...baseItem, import_hash: 'hash-v2' });
  assert.equal(blocked.action, 'requires_revision_confirmation');
  const updated = await repos.editorial.upsertImportedItem({
    ...baseItem,
    import_hash: 'hash-v2',
    confirmRevision: true,
    overwriteCmsEdited: true,
  });
  assert.equal(updated.action, 'updated');
  assert.equal(updated.revision_version, 2);
});

test('MB07 real Express HTTP E2E: RBAC, isolation, idempotent/concurrent import, restart persistence, unpublish & sitemap', async () => {
  const tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-mb-e2e-'));
  const authSecret = 'roar-mb-e2e-test-secret-key-at-least-32-chars!!';
  let proc: ChildProcess | null = null;
  let editorToken = '';
  let publisherToken = '';
  let port = await getFreePort();
  let baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Seed isolated synthetic SQLite DB using the existing CI fixture generator
    const tsxBin = path.join(ROOT, 'node_modules', '.bin', 'tsx');
    execFileSync(tsxBin, ['scripts/roar-ci-sqlite-fixture.ts'], {
      cwd: ROOT,
      env: { ...process.env, ROAR_DATA_DIR: tmpDataDir },
      stdio: 'ignore',
    });

    // Insert content_editor (posts only, NO publish_posts) and super_admin publisher
    const dbPath = path.join(tmpDataDir, 'roar_coffee.db');
    const seedDb = new Database(dbPath);
    const pwHash = hashPassword('StrongTestPass!2026');
    const editorRes = seedDb
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, member_code, role, admin_role, admin_permissions_json)
         VALUES (?, ?, ?, ?, 'admin', 'content_editor', ?)`
      )
      .run(
        'editor-mb@roarcoffee.vn',
        pwHash,
        'MB Editor',
        'MB-TEST-EDITOR-01',
        JSON.stringify(['overview', 'posts', 'media'])
      );
    const pubRes = seedDb
      .prepare(
        `INSERT INTO users (email, password_hash, full_name, member_code, role, admin_role, admin_permissions_json)
         VALUES (?, ?, ?, ?, 'admin', 'super_admin', ?)`
      )
      .run(
        'publisher-mb@roarcoffee.vn',
        pwHash,
        'MB Publisher',
        'MB-TEST-PUB-01',
        JSON.stringify([...ALL_ADMIN_PERMISSIONS])
      );
    const journalCountBefore = Number(
      (seedDb.prepare('SELECT COUNT(*) AS c FROM journal_articles').get() as { c: number }).c
    );
    seedDb.close();

    editorToken = signSessionToken(
      { userId: Number(editorRes.lastInsertRowid), email: 'editor-mb@roarcoffee.vn', role: 'admin' },
      3600,
      authSecret
    );
    publisherToken = signSessionToken(
      { userId: Number(pubRes.lastInsertRowid), email: 'publisher-mb@roarcoffee.vn', role: 'admin' },
      3600,
      authSecret
    );

    proc = startExpressServer({ port, dataDir: tmpDataDir, authSecret });
    await waitForHealth(baseUrl);

    const authEditor = { Authorization: `Bearer ${editorToken}`, 'Content-Type': 'application/json' };
    const authPub = { Authorization: `Bearer ${publisherToken}`, 'Content-Type': 'application/json' };

    // 1. Unauthenticated access -> 401
    const unauthImport = await fetch(`${baseUrl}/api/admin/journal/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articles: [] }),
    });
    assert.equal(unauthImport.status, 401);

    // 2. Market Bulletin is strictly isolated (0 legacy Journal articles leak)
    const emptyMbRes = await fetch(`${baseUrl}/api/journal?stream=market_news`);
    assert.equal(emptyMbRes.status, 200);
    const emptyMbJson = (await emptyMbRes.json()) as { articles: unknown[] };
    assert.equal(emptyMbJson.articles.length, 0, 'Market Bulletin must contain ZERO legacy Journal fallback');

    // 3. Concurrent imports create EXACTLY 1 draft record
    const bulletinPayload = {
      articles: [
        {
          stream: 'market_news',
          series: 'market-news',
          category: 'market-news',
          bulletin_date: '2026-12-28',
          ordinal: 1,
          contract_month: 3,
          contract_year: 2027,
          price_value: 4680,
          price_currency: 'USD',
          price_unit: 'USD/MT',
          source_url: 'https://www.ice.com/products/37089079/Robusta-Coffee-Futures',
          source_label: 'ICE Europe',
          title_vi: 'Bản tin Robusta London sáng 28/12',
          title_en: 'Robusta London Morning Bulletin 28/12',
          excerpt_vi: 'Giá kỳ hạn tháng 3/2027 duy trì mức 4.680 USD/tấn.',
          content_vi: '## Tổng quan thị trường\nGiá Robusta London giao dịch ổn định.\n- Kỳ hạn T3/2027: 4.680 USD/MT',
          image_key: 'hero_roar_coffee',
        },
      ],
    };
    const concurrentResponses = await Promise.all(
      Array.from({ length: 4 }, () =>
        fetch(`${baseUrl}/api/admin/journal/import`, {
          method: 'POST',
          headers: authEditor,
          body: JSON.stringify(bulletinPayload),
        }).then((r) => r.json())
      )
    );
    const totalInserted = concurrentResponses.reduce((acc, r: any) => acc + Number(r.inserted || 0), 0);
    assert.equal(totalInserted, 1, 'Concurrent identical imports must insert exactly 1 record');

    const adminListAfterImport = (await (
      await fetch(`${baseUrl}/api/admin/journal?stream=market_news`, { headers: authEditor })
    ).json()) as { articles: Array<any> };
    assert.equal(adminListAfterImport.articles.length, 1);
    const created = adminListAfterImport.articles[0];
    assert.equal(created.workflow_status, 'draft');
    assert.equal(created.published, 0);
    assert.equal(created.slug, 'ban-tin-ca-phe-2026-12-28-01');

    // 4. Draft is invisible publicly (list, detail 404, sitemap-market.xml)
    assert.equal((await fetch(`${baseUrl}/api/journal/${created.slug}?stream=market_news`)).status, 404);
    const draftSitemap = await (await fetch(`${baseUrl}/sitemap-market.xml`)).text();
    assert.equal(draftSitemap.includes(created.slug), false);

    // 5. Repeat identical import returns skipped_unchanged
    const repeatRes = (await (
      await fetch(`${baseUrl}/api/admin/journal/import`, {
        method: 'POST',
        headers: authEditor,
        body: JSON.stringify(bulletinPayload),
      })
    ).json()) as any;
    assert.equal(repeatRes.inserted, 0);
    assert.equal(repeatRes.items[0].action, 'skipped_unchanged');

    // 6. Editor can update cover image and submit draft -> qc_pending
    const patchCover = await fetch(`${baseUrl}/api/admin/journal/${created.id}`, {
      method: 'PATCH',
      headers: authEditor,
      body: JSON.stringify({ image_key: 'roar_product_signature' }),
    });
    assert.equal(patchCover.status, 200);

    // Direct draft -> published rejected (409) for publisher
    const skipQc = await fetch(`${baseUrl}/api/admin/journal/${created.id}/workflow`, {
      method: 'POST',
      headers: authPub,
      body: JSON.stringify({ targetStatus: 'published' }),
    });
    assert.equal(skipQc.status, 409);

    // Editor sends draft -> qc_pending (200)
    const toQc = await fetch(`${baseUrl}/api/admin/journal/${created.id}/workflow`, {
      method: 'POST',
      headers: authEditor,
      body: JSON.stringify({ targetStatus: 'qc_pending', qc_note: 'Đã đối chiếu giá ICE' }),
    });
    assert.equal(toQc.status, 200);

    // 7. Editor WITHOUT publish_posts is DENIED (403) publishing via /workflow, PATCH, and POST
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/journal/${created.id}/workflow`, {
          method: 'POST',
          headers: authEditor,
          body: JSON.stringify({ targetStatus: 'published' }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/journal/${created.id}`, {
          method: 'PATCH',
          headers: authEditor,
          body: JSON.stringify({ published: true }),
        })
      ).status,
      403
    );
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/journal`, {
          method: 'POST',
          headers: authEditor,
          body: JSON.stringify({
            title_vi: 'Unauthorized direct publish',
            category: 'market-news',
            stream: 'market_news',
            published: true,
          }),
        })
      ).status,
      403
    );

    // 8. Authorized publisher publishes qc_pending -> published (200)
    const publishRes = await fetch(`${baseUrl}/api/admin/journal/${created.id}/workflow`, {
      method: 'POST',
      headers: authPub,
      body: JSON.stringify({ targetStatus: 'published', qc_note: 'Duyệt đăng' }),
    });
    assert.equal(publishRes.status, 200);

    // 9. Revised import on published article requires confirmRevision: true
    const revisedPayload = {
      articles: [{ ...bulletinPayload.articles[0], price_value: 4710, image_key: 'roar_product_signature' }],
    };
    const reviseBlocked = await fetch(`${baseUrl}/api/admin/journal/import`, {
      method: 'POST',
      headers: authPub,
      body: JSON.stringify(revisedPayload),
    });
    assert.equal(reviseBlocked.status, 409);

    const reviseOk = await fetch(`${baseUrl}/api/admin/journal/import`, {
      method: 'POST',
      headers: authPub,
      body: JSON.stringify({ ...revisedPayload, confirmRevision: true, overwriteCmsEdited: true }),
    });
    assert.equal(reviseOk.status, 200);
    const reviseJson = (await reviseOk.json()) as any;
    assert.equal(reviseJson.items[0].action, 'updated');
    assert.equal(reviseJson.items[0].revision_version, 2);

    // 10. Restart persistence check: stop server, start fresh server on new port with same ROAR_DATA_DIR
    await stopProcess(proc);
    proc = null;
    port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;
    proc = startExpressServer({ port, dataDir: tmpDataDir, authSecret });
    await waitForHealth(baseUrl);

    const pubDetailRes = await fetch(`${baseUrl}/api/journal/${created.slug}?stream=market_news`);
    assert.equal(pubDetailRes.status, 200);
    const pubDetail = (await pubDetailRes.json()) as { article: any };
    assert.equal(pubDetail.article.image_key, 'roar_product_signature');
    assert.equal(pubDetail.article.price_value, 4710);
    assert.equal(pubDetail.article.revision_version, 2);

    const liveSitemap = await (await fetch(`${baseUrl}/sitemap-market.xml`)).text();
    assert.equal(liveSitemap.includes(created.slug), true);
    assert.match(liveSitemap, /hreflang="vi"/);
    assert.match(liveSitemap, /hreflang="en"/);

    // 11. Editor DENIED (403) unpublishing or deleting a published article
    assert.equal(
      (
        await fetch(`${baseUrl}/api/admin/journal/${created.id}/workflow`, {
          method: 'POST',
          headers: authEditor,
          body: JSON.stringify({ targetStatus: 'draft' }),
        })
      ).status,
      403
    );
    assert.equal(
      (await fetch(`${baseUrl}/api/admin/journal/${created.id}`, { method: 'DELETE', headers: authEditor })).status,
      403
    );

    // 12. Authorized publisher unpublishes -> immediately disappears from list, detail (404), sitemap
    const unpubRes = await fetch(`${baseUrl}/api/admin/journal/${created.id}/workflow`, {
      method: 'POST',
      headers: authPub,
      body: JSON.stringify({ targetStatus: 'draft' }),
    });
    assert.equal(unpubRes.status, 200);
    assert.equal((await fetch(`${baseUrl}/api/journal/${created.slug}?stream=market_news`)).status, 404);
    const afterUnpubList = (await (await fetch(`${baseUrl}/api/journal?stream=market_news`)).json()) as {
      articles: unknown[];
    };
    assert.equal(afterUnpubList.articles.length, 0);
    assert.equal((await (await fetch(`${baseUrl}/sitemap-market.xml`)).text()).includes(created.slug), false);

    // 13. Original Journal B001-B080 count preserved
    const afterDb = new Database(dbPath, { readonly: true });
    const journalCountAfter = Number(
      (afterDb.prepare('SELECT COUNT(*) AS c FROM journal_articles').get() as { c: number }).c
    );
    afterDb.close();
    assert.equal(journalCountAfter, journalCountBefore + 1);
  } finally {
    await stopProcess(proc);
    fs.rmSync(tmpDataDir, { recursive: true, force: true });
  }
});
