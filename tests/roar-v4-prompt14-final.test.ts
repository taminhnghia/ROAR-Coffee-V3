import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  MIGRATION_CHAIN_FILES,
  ROLLBACK_CHAIN_FILES,
  validateMigrationChainOrdering,
} from '../scripts/roar-pg-migrate.ts';
import { evaluateProductionStatus } from '../src/lib/productionGates.ts';
import { createPgRepositories } from '../server/repositories/pgRepositories.ts';
import type { SqlExecutor, SqlQueryResult } from '../server/supabasePostgres.ts';
import { sanitizeSnapshotForPublic, type RoarCmsSnapshot } from '../server/snapshot.ts';

test('Prompt 14 Migrations: 001 -> 002 -> 003 pass strict column-before-index ordering & include provider_unknown lock', () => {
  const result = validateMigrationChainOrdering(MIGRATION_CHAIN_FILES);
  assert.equal(result.errors.length, 0, `Migration ordering errors: ${result.errors.join('; ')}`);
  for (const chk of result.checks) {
    assert.equal(chk.present, true, `${chk.file} must exist`);
    assert.equal(chk.hasTransactionWrapper, true, `${chk.file} must wrap in BEGIN/COMMIT`);
    assert.equal(chk.recordsMigration, true, `${chk.file} must record in roar_schema_migrations`);
  }
  for (const rb of ROLLBACK_CHAIN_FILES) {
    assert.equal(fs.existsSync(path.resolve(rb)), true, `Rollback ${rb} must exist`);
  }

  const m002 = fs.readFileSync(path.resolve('supabase/migrations/002_roar_prompt13_hardening.sql'), 'utf8');
  const m003 = fs.readFileSync(path.resolve('supabase/migrations/003_roar_prompt14_remediation.sql'), 'utf8');
  assert.ok(m002.indexOf('ADD COLUMN IF NOT EXISTS firebase_uid') < m002.indexOf('idx_roar_payments_firebase_uid'));
  assert.match(m002, /'creating',\s*'provider_unknown',\s*'pending',\s*'processing'/);
  assert.match(m003, /'creating',\s*'provider_unknown',\s*'pending',\s*'processing'/);
  assert.match(m003, /reconciled_at/);
  assert.match(m003, /setval\(pg_get_serial_sequence/);
});

test('Prompt 14 Gates: offline commercial methods (COD/bank/B2B) require full gates, not just env flags', () => {
  const flagsOnly = evaluateProductionStatus({
    env: {
      COMMERCIAL_TRANSACTIONS_ENABLED: 'true',
      PAYMENT_ENABLED: 'true',
      AUTH_SECRET: 'x'.repeat(40),
    },
    pgConnected: true,
    pgSchemaMigrated: true,
    dbTransactionVerified: true,
  });
  assert.equal(flagsOnly.realPaymentAllowed, false);
  assert.equal(flagsOnly.offlineCommercialAllowed, false);
  assert.ok(flagsOnly.offlineBlockingReasons.some((r) => r.includes('gate_06_server_pricing')));
  assert.ok(flagsOnly.offlineBlockingReasons.some((r) => r.includes('gate_14_owner_signoff')));

  const fullOffline = evaluateProductionStatus({
    env: {
      COMMERCIAL_TRANSACTIONS_ENABLED: 'true',
      AUTH_SECRET: 'x'.repeat(40),
      ROAR_BACKUP_RESTORE_VERIFIED: 'true',
      ROAR_AUTH_VERIFIED: 'true',
      ROAR_PRICING_VERIFIED: 'true',
      ROAR_REFUND_CONTROLS_VERIFIED: 'true',
      ROAR_SECURITY_AUDIT_VERIFIED: 'true',
      ROAR_E2E_VERIFIED: 'true',
      ROAR_OWNER_PRODUCTION_APPROVED: 'true',
    },
    pgConnected: true,
    pgSchemaMigrated: true,
    dbTransactionVerified: true,
  });
  assert.equal(fullOffline.offlineCommercialAllowed, true);
  // payOS still locked because PAYMENT_ENABLED=false and PAYOS_* absent
  assert.equal(fullOffline.realPaymentAllowed, false);
});

test('Prompt 14 Payment Recovery: provider_unknown blocks new payOS links and reconcile never overwrites paid', async () => {
  const queries: Array<{ sql: string; params: readonly unknown[] }> = [];
  const fakeExec: SqlExecutor = {
    async query<T>(sql: string, params: readonly unknown[] = []): Promise<SqlQueryResult<T>> {
      queries.push({ sql, params });
      if (sql.includes("status IN ('creating', 'provider_unknown', 'processing')")) {
        return {
          rows: [
            {
              id: 'PAY-UNK-1',
              order_number: 'ROAR-100',
              order_code: 123456,
              tenant_id: 'roar-vn',
              company_id: 'roar-hq',
              customer_id: 1,
              customer_email: 'buyer@roarcoffee.vn',
              provider: 'payos',
              payment_link_id: null,
              idempotency_key: 'prior-key',
              currency: 'VND',
              order_value_vnd: 250000,
              requested_amount_vnd: 250000,
              paid_amount_vnd: 0,
              refunded_amount_vnd: 0,
              is_partial: false,
              status: 'provider_unknown',
              checkout_url: '',
              qr_code: '',
              bank_reference: '',
              expires_at: null,
              paid_at: null,
            } as unknown as T,
          ],
          rowCount: 1,
        };
      }
      if (sql.includes('SET status = CASE')) {
        assert.match(sql, /WHEN status IN \('creating', 'provider_unknown', 'pending', 'processing'\)/);
        return {
          rows: [{ id: 'PAY-UNK-1', status: 'paid' } as unknown as T],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 0 };
    },
    async withTransaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      return fn(this);
    },
  };

  const repos = createPgRepositories(fakeExec);
  const res = await repos.payments.reservePaymentIntentAtomic({
    id: 'PAY-NEW-2',
    orderNumber: 'ROAR-100',
    orderCode: 999999,
    scope: { tenantId: 'roar-vn', companyId: 'roar-hq' },
    customerId: 1,
    customerEmail: 'buyer@roarcoffee.vn',
    provider: 'payos',
    idempotencyKey: 'new-key',
    currency: 'VND',
    orderValueVnd: 250000,
    requestedAmountVnd: 250000,
    isPartial: false,
    actorEmail: 'buyer@roarcoffee.vn',
  });
  assert.equal(res.status, 'active_exists');
  assert.equal(res.payment.status, 'provider_unknown');

  const rec = await repos.payments.reconcileIntentWithProvider({
    paymentId: 'PAY-UNK-1',
    scope: { tenantId: 'roar-vn', companyId: 'roar-hq' },
    resolvedStatus: 'failed',
    reconciledBy: 'admin@roarcoffee.vn',
    note: 'verified status check',
  });
  assert.equal(rec?.status, 'paid');
});

test('Prompt 14 Unified Checkout & Immediate Outbox Claim: atomic commit + rollback on low stock', async () => {
  let rolledBack = false;
  const writtenTables: string[] = [];

  const makeExec = (availableQty: number): SqlExecutor => ({
    async query<T>(sql: string): Promise<SqlQueryResult<T>> {
      const ins = sql.match(/INSERT INTO public\.([a-z_]+)/i);
      if (ins) writtenTables.push(ins[1]);
      if (sql.includes('FROM public.roar_products')) {
        return {
          rows: [{ id: 10, sku: 'RC-ROBUSTA-500', name_vi: 'Robusta', name_en: 'Robusta', price_vnd: 185000, status: 'active' } as unknown as T],
          rowCount: 1,
        };
      }
      if (sql.includes('FROM public.roar_inventory_positions')) {
        return {
          rows: [{ id: 1, physical_qty: availableQty, reserved_qty: 0 } as unknown as T],
          rowCount: 1,
        };
      }
      if (sql.includes('FROM public.roar_email_outbox')) {
        return {
          rows: [
            {
              id: 'OUT-1',
              message_id: 'MSG-1',
              tenant_id: 'roar-vn',
              company_id: 'roar-hq',
              attempt_count: 0,
              max_attempts: 5,
              dedupe_key: 'k1',
            } as unknown as T,
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 1 };
    },
    async withTransaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      try {
        return await fn(this);
      } catch (err) {
        rolledBack = true;
        throw err;
      }
    },
  });

  // Low stock rolls back cleanly
  const lowRepos = createPgRepositories(makeExec(0));
  await assert.rejects(() =>
    lowRepos.checkout.createOrderAtomic({
      idempotencyKey: 'k-low',
      requestHash: 'h',
      orderNumber: 'ROAR-LOW',
      orderCode: 101,
      paymentId: 'PAY-LOW',
      firebaseUid: 'uid-1',
      customerEmail: 'u@example.com',
      customerName: 'User',
      customerPhone: '0900000000',
      shippingAddress: 'HCM',
      currency: 'VND',
      paymentMethod: 'cod',
      items: [{ productId: 10, sku: 'RC-ROBUSTA-500', quantity: 2 }],
    })
  );
  assert.equal(rolledBack, true);

  // Sufficient stock commits all authoritative tables atomically
  writtenTables.length = 0;
  const okRepos = createPgRepositories(makeExec(20));
  const out = await okRepos.checkout.createOrderAtomic({
    idempotencyKey: 'k-ok',
    requestHash: 'h',
    orderNumber: 'ROAR-OK',
    orderCode: 102,
    paymentId: 'PAY-OK',
    firebaseUid: 'uid-1',
    customerEmail: 'u@example.com',
    customerName: 'User',
    customerPhone: '0900000000',
    shippingAddress: 'HCM',
    currency: 'VND',
    paymentMethod: 'cod',
    items: [{ productId: 10, sku: 'RC-ROBUSTA-500', quantity: 2 }],
  });
  assert.equal(out.ok, true);
  assert.equal('totalVnd' in out ? out.totalVnd : 0, 370000);
  for (const tbl of [
    'roar_orders',
    'roar_order_items',
    'roar_inventory_reservations',
    'roar_payments',
    'roar_email_threads',
    'roar_email_messages',
    'roar_email_outbox',
    'roar_audit_logs',
    'roar_order_idempotency',
  ]) {
    assert.ok(writtenTables.includes(tbl), `Expected checkout TX to write ${tbl}`);
  }

  const claimed = await okRepos.email.claimOutboxById('OUT-1', 'checkout-immediate');
  assert.equal(claimed?.id, 'OUT-1');
});

test('Prompt 14 Privacy: public snapshot strips inbox PII, actor emails, internal logs & webhook URLs', () => {
  const sample: RoarCmsSnapshot = {
    version: 1,
    exportedAt: '2026-12-26T00:00:00Z',
    tables: {
      products: [{ id: 1, slug: 'test' }],
      coffee_origins: [],
      personalities: [],
      cms_pages: [],
      journal_articles: [],
      promotions: [],
      membership_tiers: [],
      loyalty_settings: [],
      site_settings: [],
      media_assets: [],
      socialflow_channels: [{ id: 1, name: 'FB', webhook_url: 'https://secret.hook/abc', last_webhook_status: 'ok' }],
      socialflow_inbox: [{ id: 1, sender_email: 'private@customer.com', sender_phone: '0901234567' }],
      socialflow_logs: [{ id: 1, actor_email: 'admin@roarcoffee.vn' }],
      crm_automation_runs: [{ id: 1, actor_email: 'admin@roarcoffee.vn' }],
      inventory_logs: [{ id: 1, actor_email: 'staff@roarcoffee.vn' }],
    },
  };
  const pub = sanitizeSnapshotForPublic(sample);
  const json = JSON.stringify(pub);
  assert.equal(json.includes('webhook_url'), false);
  assert.equal(json.includes('private@customer.com'), false);
  assert.equal(json.includes('actor_email'), false);
  assert.equal('socialflow_inbox' in pub.tables, false);
  assert.equal('inventory_logs' in pub.tables, false);

  const diskRaw = fs.readFileSync(path.resolve('public/roar-snapshot.json'), 'utf8');
  assert.equal(diskRaw.includes('webhook_url'), false, 'public/roar-snapshot.json must not contain webhook_url');
  assert.equal(diskRaw.includes('sender_email'), false, 'public/roar-snapshot.json must not contain sender_email');
  assert.equal(diskRaw.includes('actor_email'), false, 'public/roar-snapshot.json must not contain actor_email');
});
