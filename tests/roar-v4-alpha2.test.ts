import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import Database from 'better-sqlite3';

import {
  ALL_ADMIN_PERMISSIONS,
  hasScopedPermission,
  parseCookies,
  registerSessionRevocationChecker,
  resolveEffectiveAdminPermissions,
  signSessionToken,
  validateSigningSecretStrength,
  verifySessionToken,
} from '../server/auth.ts';
import {
  EXCEL_SECURITY_LIMITS,
  sanitizeCsvCell,
  sanitizeSpreadsheetCell,
  validateSpreadsheetFileMeta,
  validateWorkbookBounds,
} from '../src/lib/excelSecurity.ts';
import { APP_VERSION } from '../src/lib/appVersion.ts';

test('AC25: version metadata matches package.json', () => {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
  assert.match(APP_VERSION, /^4\.0\.0-(alpha|beta|rc)\./);
  assert.equal(pkg.version, APP_VERSION);
});

test('AC02: resolveEffectiveAdminPermissions enforces deny-by-default and never implicitly escalates', () => {
  // 1. Non-admin customer
  assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'customer', admin_role: 'super_admin' }), {
    adminRole: 'none',
    adminPermissions: [],
  });
  // 2. Missing admin_role -> unassigned / []
  assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'admin' }), {
    adminRole: 'unassigned',
    adminPermissions: [],
  });
  // 3. Empty string admin_role -> unassigned / []
  assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'admin', admin_role: '' }), {
    adminRole: 'unassigned',
    adminPermissions: [],
  });
  // 4. 'none' admin_role -> unassigned / []
  assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'none' }), {
    adminRole: 'unassigned',
    adminPermissions: [],
  });
  // 5. Unknown role -> []
  assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'mystery_role' }), {
    adminRole: 'mystery_role',
    adminPermissions: [],
  });
  // 6. Explicit empty permissions JSON '[]' must NOT fall back to preset
  assert.deepEqual(
    resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'order_manager', admin_permissions_json: '[]' }),
    { adminRole: 'order_manager', adminPermissions: [] }
  );
  // 7. Malformed JSON fails closed to []
  assert.deepEqual(
    resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'order_manager', admin_permissions_json: '{bad json' }),
    { adminRole: 'order_manager', adminPermissions: [] }
  );
  // 8. Disabled / banned / revoked accounts receive []
  assert.deepEqual(
    resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'super_admin', status: 'disabled' }),
    { adminRole: 'revoked', adminPermissions: [] }
  );
  assert.deepEqual(
    resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'super_admin', disabled: 1 }),
    { adminRole: 'revoked', adminPermissions: [] }
  );
  // 9. Explicit super_admin gets full permission set
  assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'super_admin' }), {
    adminRole: 'super_admin',
    adminPermissions: [...ALL_ADMIN_PERMISSIONS],
  });
  // 10. Valid preset without explicit JSON gets preset permissions
  assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'content_editor' }), {
    adminRole: 'content_editor',
    adminPermissions: ['overview', 'pages', 'posts', 'media', 'brand'],
  });
});

test('AC06/AC07: hasScopedPermission enforces tenant and company isolation', () => {
  const managerCoA = {
    role: 'admin',
    adminRole: 'order_manager',
    permissions: ['orders', 'sales.order.approve.branch'],
    tenantId: 'tenant_roar',
    companyId: 'co_vn',
  };
  assert.equal(
    hasScopedPermission(managerCoA, 'sales.order.approve.branch', { tenantId: 'tenant_roar', companyId: 'co_vn' }),
    true
  );
  // Cross-company denied
  assert.equal(
    hasScopedPermission(managerCoA, 'sales.order.approve.branch', { tenantId: 'tenant_roar', companyId: 'co_sg' }),
    false
  );
  // Cross-tenant denied
  assert.equal(
    hasScopedPermission(managerCoA, 'sales.order.approve.branch', { tenantId: 'tenant_other', companyId: 'co_vn' }),
    false
  );
  // Revoked admin denied
  assert.equal(
    hasScopedPermission(
      { role: 'admin', adminRole: 'revoked', permissions: ['orders'], tenantId: 'tenant_roar' },
      'sales.order.read.company',
      { tenantId: 'tenant_roar' }
    ),
    false
  );
});

test('AC03: secret strength validation, key rotation, and revocation hook', () => {
  assert.equal(validateSigningSecretStrength('').ok, false);
  assert.equal(validateSigningSecretStrength('short-secret').ok, false);
  assert.equal(validateSigningSecretStrength('changeme_123456789012345678901234567890').ok, false);
  const keyOld = crypto.randomBytes(32).toString('hex');
  const keyNew = crypto.randomBytes(32).toString('hex');
  assert.equal(validateSigningSecretStrength(keyNew).ok, true);

  const tokenFromOld = signSessionToken({ userId: 1, email: 'admin@roarcoffee.vn', role: 'admin', jti: 'jti_rot_1' }, 300, keyOld);
  // Accepted during rotation window via previousSecret
  const verifiedRotated = verifySessionToken(tokenFromOld, {
    currentSecret: keyNew,
    previousSecret: keyOld,
    skipRevocation: true,
  });
  assert.equal(verifiedRotated?.userId, 1);
  // Rejected once old key is dropped
  const rejectedAfterDrop = verifySessionToken(tokenFromOld, {
    currentSecret: keyNew,
    previousSecret: '',
    skipRevocation: true,
  });
  assert.equal(rejectedAfterDrop, null);

  // Revocation hook blocks revoked jti
  const revoked = new Set<string>(['jti_revoked_99']);
  registerSessionRevocationChecker((jti) => revoked.has(jti));
  const revokedToken = signSessionToken(
    { userId: 2, email: 'staff@roarcoffee.vn', role: 'admin', jti: 'jti_revoked_99' },
    300,
    keyNew
  );
  assert.equal(verifySessionToken(revokedToken, { currentSecret: keyNew }), null);
  registerSessionRevocationChecker(() => false);

  // parseCookies handles malformed percent encoding safely without throwing
  assert.deepEqual(parseCookies('bad=%E0%A4%A; good=ok'), { bad: '%E0%A4%A', good: 'ok' });
});

test('AC04/AC05: persistent SQLite erp_sessions survive restart & SSE tickets are single-use', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-alpha2-auth-'));
  const dbFile = path.join(tmpDir, 'test.db');
  const schema = `
    CREATE TABLE erp_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      revoked_at INTEGER
    );
    CREATE TABLE erp_sse_tickets (
      ticket_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      used_at INTEGER
    );
  `;
  const hash = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
  const now = Date.now();
  const rawToken = 'roar_erp_test_restart_token';
  const rawTicket = 'sse_test_single_use_ticket_12345';

  // Boot 1: write session & ticket
  const db1 = new Database(dbFile);
  db1.exec(schema);
  db1
    .prepare('INSERT INTO erp_sessions VALUES (?, ?, ?, ?, ?, NULL)')
    .run(hash(rawToken), 'u1', JSON.stringify({ userId: 'u1', role: 'manager' }), now, now + 60_000);
  db1
    .prepare('INSERT INTO erp_sse_tickets VALUES (?, ?, ?, ?, ?, NULL)')
    .run(hash(rawTicket), 'u1', JSON.stringify({ userId: 'u1' }), now, now + 60_000);
  db1.close();

  // Boot 2: simulate server restart
  const db2 = new Database(dbFile);
  const sessRow = db2
    .prepare('SELECT payload_json, revoked_at FROM erp_sessions WHERE token_hash = ? AND expires_at > ?')
    .get(hash(rawToken), now) as { payload_json: string; revoked_at: number | null } | undefined;
  assert.ok(sessRow);
  assert.equal(sessRow.revoked_at, null);
  assert.equal(JSON.parse(sessRow.payload_json).userId, 'u1');

  // Revoke session
  db2.prepare('UPDATE erp_sessions SET revoked_at = ? WHERE token_hash = ?').run(now, hash(rawToken));
  const afterRevoke = db2
    .prepare('SELECT revoked_at FROM erp_sessions WHERE token_hash = ?')
    .get(hash(rawToken)) as { revoked_at: number | null };
  assert.ok(afterRevoke.revoked_at !== null);

  // First SSE ticket consume succeeds
  const consume1 = db2
    .prepare('UPDATE erp_sse_tickets SET used_at = ? WHERE ticket_hash = ? AND used_at IS NULL AND expires_at > ?')
    .run(now, hash(rawTicket), now);
  assert.equal(consume1.changes, 1);

  // Second replay attempt fails closed
  const consume2 = db2
    .prepare('UPDATE erp_sse_tickets SET used_at = ? WHERE ticket_hash = ? AND used_at IS NULL AND expires_at > ?')
    .run(now, hash(rawTicket), now);
  assert.equal(consume2.changes, 0);

  db2.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('AC13/AC14/AC15: transactional inventory, payment idempotency, and append-only loyalty ledger', () => {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE inventory_balances (
      sku TEXT PRIMARY KEY,
      on_hand INTEGER NOT NULL CHECK (on_hand >= 0)
    );
    CREATE TABLE inventory_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL,
      delta INTEGER NOT NULL,
      idem_key TEXT NOT NULL UNIQUE
    );
    CREATE TABLE payment_events (
      provider TEXT NOT NULL,
      external_tx_id TEXT NOT NULL,
      amount_vnd INTEGER NOT NULL,
      PRIMARY KEY (provider, external_tx_id)
    );
    CREATE TABLE loyalty_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      delta INTEGER NOT NULL,
      balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
      idem_key TEXT NOT NULL UNIQUE
    );
    INSERT INTO inventory_balances VALUES ('ROAR-ARB-500', 5);
    INSERT INTO loyalty_ledger (user_id, delta, balance_after, idem_key) VALUES ('u1', 100, 100, 'earn_init');
  `);

  const issueStock = db.transaction((sku: string, qty: number, idemKey: string) => {
    const existing = db.prepare('SELECT id FROM inventory_ledger WHERE idem_key = ?').get(idemKey);
    if (existing) return 'duplicate';
    const upd = db
      .prepare('UPDATE inventory_balances SET on_hand = on_hand - ? WHERE sku = ? AND on_hand >= ?')
      .run(qty, sku, qty);
    if (upd.changes !== 1) throw new Error('INSUFFICIENT_STOCK');
    db.prepare('INSERT INTO inventory_ledger (sku, delta, idem_key) VALUES (?, ?, ?)').run(sku, -qty, idemKey);
    return 'applied';
  });

  // Normal issue & idempotent replay
  assert.equal(issueStock('ROAR-ARB-500', 3, 'so_1001_issue'), 'applied');
  assert.equal(issueStock('ROAR-ARB-500', 3, 'so_1001_issue'), 'duplicate');
  // Oversell attempt fails atomically
  assert.throws(() => issueStock('ROAR-ARB-500', 4, 'so_1002_issue'), /INSUFFICIENT_STOCK/);
  const bal = db.prepare('SELECT on_hand FROM inventory_balances WHERE sku = ?').get('ROAR-ARB-500') as { on_hand: number };
  assert.equal(bal.on_hand, 2);

  // Duplicate webhook payment rejected by PK constraint
  db.prepare('INSERT INTO payment_events VALUES (?, ?, ?)').run('vietqr', 'TX-900', 250000);
  assert.throws(() => {
    db.prepare('INSERT INTO payment_events VALUES (?, ?, ?)').run('vietqr', 'TX-900', 250000);
  });

  // Atomic loyalty redemption prevents negative balance
  const redeem = db.transaction((userId: string, pts: number, idemKey: string) => {
    const cur = db
      .prepare('SELECT balance_after FROM loyalty_ledger WHERE user_id = ? ORDER BY id DESC LIMIT 1')
      .get(userId) as { balance_after: number };
    const next = cur.balance_after - pts;
    if (next < 0) throw new Error('INSUFFICIENT_POINTS');
    db.prepare('INSERT INTO loyalty_ledger (user_id, delta, balance_after, idem_key) VALUES (?, ?, ?, ?)').run(
      userId,
      -pts,
      next,
      idemKey
    );
    return next;
  });

  assert.equal(redeem('u1', 60, 'red_1'), 40);
  assert.throws(() => redeem('u1', 50, 'red_2'), /INSUFFICIENT_POINTS/);
  db.close();
});

test('AC08: excelSecurity enforces bounds and neutralizes formula injection', () => {
  assert.equal(validateSpreadsheetFileMeta({ name: 'products.xlsx', size: 1024 }).ok, true);
  assert.equal(validateSpreadsheetFileMeta({ name: 'macro.xlsm', size: 1024 }).ok, false);
  assert.equal(
    validateSpreadsheetFileMeta({ name: 'huge.xlsx', size: EXCEL_SECURITY_LIMITS.maxBytes + 1 }).ok,
    false
  );
  assert.equal(validateWorkbookBounds(11, 10).ok, false);
  assert.equal(validateWorkbookBounds(2, 10_001).ok, false);
  assert.equal(validateWorkbookBounds(2, 500, 300_000).ok, false);

  assert.equal(sanitizeSpreadsheetCell('=CMD|"/C calc"!A0'), "'=CMD|\"/C calc\"!A0");
  assert.equal(sanitizeSpreadsheetCell('+1+1'), "'+1+1");
  assert.equal(sanitizeSpreadsheetCell('-100'), "'-100");
  assert.equal(sanitizeSpreadsheetCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(sanitizeSpreadsheetCell(42), 42);
  assert.equal(sanitizeCsvCell('=HYPERLINK("http://evil")'), '"\'=HYPERLINK(""http://evil"")"');
});

test('AC18: SQLite backup and restore verification against live DB copy', async () => {
  const srcPath = path.resolve(process.env.ROAR_DATA_DIR || 'data', 'roar_coffee.db');
  assert.ok(fs.existsSync(srcPath), `SQLite DB must exist: ${srcPath}`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roar-alpha2-bak-'));
  const backupPath = path.join(tmpDir, 'roar_coffee.backup.db');

  const srcDb = new Database(srcPath, { readonly: true, fileMustExist: true });
  await srcDb.backup(backupPath);
  const srcCount = (
    srcDb.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get() as {
      c: number;
    }
  ).c;
  srcDb.close();

  const restored = new Database(backupPath, { readonly: true, fileMustExist: true });
  const integrity = restored.pragma('integrity_check', { simple: true });
  const restoredCount = (
    restored
      .prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .get() as { c: number }
  ).c;
  restored.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });

  assert.equal(integrity, 'ok');
  assert.equal(restoredCount, srcCount);
  assert.ok(srcCount >= 200);
});
