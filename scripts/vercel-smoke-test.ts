/**
 * ROAR Coffee — Vercel First Smoke Test
 *
 * Verifies Vercel deployment compatibility without requiring any paid external
 * services or live production credentials:
 * 1. vercel.json structure, framework, outputDirectory, security headers & rewrites
 * 2. Production build artifacts in dist/ (index.html, snapshots, assets)
 * 3. Every api/**\/*.ts serverless function exports a default handler and never
 *    imports better-sqlite3 or writes to data/roar_coffee.db
 * 4. Direct invocation of api/health.ts and api/system/operating-mode.ts
 *    confirming preview posture, commercialTransactionsAllowed: false, and zero secrets
 * 5. Ephemeral api/gift/digital-cards/issue.ts explicitly declares previewMode/non-persistent
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';

function listTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...listTsFiles(full));
    else if (entry.isFile() && entry.name.endsWith('.ts')) results.push(full);
  }
  return results.sort();
}

function makeMockReq(method: string, url: string, body?: unknown): IncomingMessage {
  const req = {
    method,
    url,
    headers: { host: 'roarcoffee.vn' },
    body,
    on() {
      return req;
    },
  } as unknown as IncomingMessage;
  return req;
}

function makeMockRes() {
  const headers = new Map<string, string>();
  let body = '';
  const res = {
    statusCode: 200,
    setHeader(k: string, v: string) {
      headers.set(k.toLowerCase(), String(v));
    },
    getHeader(k: string) {
      return headers.get(k.toLowerCase());
    },
    end(chunk?: string | Buffer) {
      if (chunk) body += chunk.toString();
    },
  } as unknown as ServerResponse;
  return {
    res,
    headers,
    getBody: () => body,
    getJson: () => JSON.parse(body) as Record<string, unknown>,
  };
}

async function main() {
  // 1. Validate vercel.json
  const vercelPath = path.resolve('vercel.json');
  assert.ok(fs.existsSync(vercelPath), 'vercel.json must exist');
  const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8')) as {
    framework?: string;
    outputDirectory?: string;
    buildCommand?: string;
    rewrites?: Array<{ source?: string; destination?: string }>;
    headers?: Array<{ source?: string; headers?: Array<{ key: string; value: string }> }>;
  };
  assert.equal(vercel.framework, 'vite');
  assert.equal(vercel.outputDirectory, 'dist');
  assert.ok(vercel.buildCommand?.includes('build'), 'vercel.json buildCommand must build');
  assert.ok(
    vercel.rewrites?.some((r) => r.destination === '/index.html' && r.source?.includes('api/')),
    'SPA rewrite must exclude /api/ so serverless functions are not overridden'
  );
  assert.ok(
    vercel.headers?.some((h) => h.headers?.some((x) => x.key.toLowerCase() === 'x-content-type-options')),
    'Security header X-Content-Type-Options must be present'
  );

  // 2. Validate dist/ build output
  const distDir = path.resolve('dist');
  assert.ok(fs.existsSync(path.join(distDir, 'index.html')), 'dist/index.html missing — run build first');
  assert.ok(fs.existsSync(path.join(distDir, 'roar-snapshot.json')), 'dist/roar-snapshot.json missing');
  assert.ok(fs.existsSync(path.join(distDir, 'roar-market-snapshot.json')), 'dist/roar-market-snapshot.json missing');
  assert.ok(fs.existsSync(path.join(distDir, 'assets')), 'dist/assets missing');

  // 3. Static scan all Vercel serverless files in api/
  const apiFiles = listTsFiles(path.resolve('api'));
  assert.ok(
    apiFiles.length >= 10 && apiFiles.length <= 12,
    `Expected 10–12 Vercel API files (Hobby cap = 12), found ${apiFiles.length}`
  );
  for (const file of apiFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(process.cwd(), file);
    assert.ok(/export\s+default\s+(async\s+)?function\s+handler/.test(content), `${rel} must export default handler`);
    assert.ok(!content.includes('better-sqlite3'), `${rel} must NOT import native better-sqlite3 on Vercel`);
    assert.ok(!content.includes('roar_coffee.db'), `${rel} must NOT reference local SQLite DB on Vercel`);
  }

  // 4. Invoke consolidated api/health.ts for both health and operating-mode
  const healthMod = await import(pathToFileURL(path.resolve('api/health.ts')).href);
  const hMock = makeMockRes();
  healthMod.default(makeMockReq('GET', '/api/health'), hMock.res);
  assert.equal(hMock.res.statusCode, 200);
  const hJson = hMock.getJson();
  assert.equal(hJson.ok, true);
  assert.equal(hJson.deploymentPlatform, 'vercel');
  assert.equal(hJson.commercialTransactionsAllowed, false);
  assert.equal(hJson.productionActivationLocked, true);

  const mMock = makeMockRes();
  healthMod.default(makeMockReq('GET', '/api/health?view=operating-mode'), mMock.res);
  assert.equal(mMock.res.statusCode, 200);
  const mJson = mMock.getJson();
  assert.equal(mJson.mode, 'preview');
  assert.equal(mJson.deploymentPlatform, 'vercel');
  assert.equal(mJson.serverlessEphemeralWarning, true);
  assert.equal(mJson.commercialTransactionsAllowed, false);
  assert.equal(mJson.productionActivationLocked, true);
  assert.equal(mJson.AUTH_SECRET, undefined);
  assert.equal(mJson.GEMINI_API_KEY, undefined);
  assert.equal(mJson.RESEND_API_KEY, undefined);

  // 5. Invoke consolidated hardened gift card API and confirm honest preview disclosure + 128-bit token
  const giftMod = await import(pathToFileURL(path.resolve('api/gift/digital-cards.ts')).href);
  const gMock = makeMockRes();
  await giftMod.default(
    makeMockReq('POST', '/api/gift/digital-cards?action=issue', {
      recipientName: 'Smoke Test',
      senderName: 'ROAR QA',
      amountVnd: 200000,
    }),
    gMock.res
  );
  assert.equal(gMock.res.statusCode, 201);
  const gJson = gMock.getJson();
  assert.equal(gJson.ok, true);
  assert.equal(gJson.previewMode, true);
  assert.equal(gJson.persistent, false);
  assert.equal(gJson.hasPaymentValue, false);
  assert.equal(gJson.commercialTransaction, false);
  assert.equal(gJson.tokenEntropyBits, 128);
  assert.ok(typeof gJson.accessToken === 'string' && gJson.accessToken.length === 32);

  console.log(
    JSON.stringify(
      {
        ok: true,
        vercelApiFiles: apiFiles.length,
        withinHobbyCap12: apiFiles.length <= 12,
        distVerified: true,
        healthStatus: hMock.res.statusCode,
        operatingMode: mJson.mode,
        commercialTransactionsAllowed: mJson.commercialTransactionsAllowed,
        giftCardPreviewHonesty: true,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[vercel-smoke-test] FAILED:', err);
  process.exit(1);
});
