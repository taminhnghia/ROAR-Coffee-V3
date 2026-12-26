import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import { evaluateProductionStatus } from '../src/lib/productionGates.ts';
import {
  canAccessDepartment,
  isResourceOwner,
  resolveAllowedDepartments,
  type ServerCallerIdentity,
} from '../server/firebaseAuthVerifier.ts';
import { PayOsAdapter, signPayOsPayload } from '../server/payment/paymentAdapter.ts';
import { createPgRepositories } from '../server/repositories/pgRepositories.ts';
import type { SqlExecutor, SqlQueryResult } from '../server/supabasePostgres.ts';

test('Prompt 13 Migration 002: exists with durable intents, unique active payOS index, leases & rollback', () => {
  const mig002 = fs.readFileSync('supabase/migrations/002_roar_prompt13_hardening.sql', 'utf8');
  const rb002 = fs.readFileSync('supabase/migrations/002_roar_prompt13_rollback.sql', 'utf8');
  assert.match(mig002, /uq_roar_payments_one_active_payos/);
  assert.match(mig002, /provider_unknown/);
  assert.match(mig002, /overpaid/);
  assert.match(mig002, /lease_expires_at/);
  assert.match(mig002, /roar_rate_limits/);
  assert.match(mig002, /ENABLE ROW LEVEL SECURITY/);
  assert.match(rb002, /DROP INDEX IF EXISTS public\.uq_roar_payments_one_active_payos/);
});

test('Prompt 13 Gates: pricing, refund, and auth verification are NEVER hardcoded true', () => {
  const r = evaluateProductionStatus({
    env: {
      AUTH_SECRET: 'long_random_secret_value_for_testing_only_123456',
      VITE_FIREBASE_PROJECT_ID: 'gen-lang-client-test',
    },
  });
  for (const id of ['gate_03_firebase_auth', 'gate_06_server_pricing', 'gate_07_refund_controls', 'gate_11_security_audit']) {
    const gate = r.gates.find((g) => g.id === id);
    assert.equal(gate?.passed, false, `${id} must NOT default to passed/verified`);
  }
  assert.equal(r.realPaymentAllowed, false);
  assert.equal(r.productionReady, false);
});

test('Prompt 13 Tenant & UID Security: UID-first binding and strict tenant boundary even for admins', () => {
  const customerA: ServerCallerIdentity = {
    source: 'firebase_id_token',
    firebaseUid: 'uid-alice',
    email: 'shared@example.com',
    role: 'customer',
    tenantId: 'roar-vn',
    companyId: 'roar-hq',
    emailVerified: true,
  };
  const adminOtherTenant: ServerCallerIdentity = {
    source: 'firebase_id_token',
    firebaseUid: 'uid-other-admin',
    email: 'admin@other-tenant.example',
    role: 'admin',
    tenantId: 'other-tenant',
    companyId: 'other-co',
    emailVerified: true,
  };

  // Same email MUST NOT grant access when bound Firebase UID differs
  assert.equal(
    isResourceOwner(customerA, {
      firebase_uid: 'uid-bob',
      customer_email: 'shared@example.com',
      tenant_id: 'roar-vn',
      company_id: 'roar-hq',
    }),
    false
  );

  // Matching UID succeeds
  assert.equal(
    isResourceOwner(customerA, {
      firebase_uid: 'uid-alice',
      customer_email: 'shared@example.com',
      tenant_id: 'roar-vn',
      company_id: 'roar-hq',
    }),
    true
  );

  // Admin MUST NOT bypass tenant/company boundaries
  assert.equal(
    isResourceOwner(adminOtherTenant, {
      firebase_uid: 'uid-alice',
      customer_email: 'shared@example.com',
      tenant_id: 'roar-vn',
      company_id: 'roar-hq',
    }),
    false
  );
});

test('Prompt 13 Department RBAC: restricts staff mailboxes cleanly while keeping owner unrestricted', () => {
  const env = { ROAR_ADMIN_DEPARTMENTS_JSON: JSON.stringify({ 'sales@roarcoffee.vn': ['sales', 'b2b', 'orders'] }) };
  const salesStaff: ServerCallerIdentity = {
    source: 'roar_session',
    email: 'sales@roarcoffee.vn',
    role: 'admin',
    tenantId: 'roar-vn',
    companyId: 'roar-hq',
    emailVerified: true,
  };
  const owner: ServerCallerIdentity = {
    source: 'roar_session',
    email: 'roarcoffee.vn@gmail.com',
    role: 'admin',
    tenantId: 'roar-vn',
    companyId: 'roar-hq',
    emailVerified: true,
  };

  assert.deepEqual(resolveAllowedDepartments(salesStaff, env), ['sales', 'b2b', 'orders']);
  assert.equal(canAccessDepartment(salesStaff, 'sales', env), true);
  assert.equal(canAccessDepartment(salesStaff, 'accounting', env), false);
  assert.equal(canAccessDepartment(owner, 'accounting', env), true);
});

test('Prompt 13 payOS Verification Probe: recognized cleanly without mutating customer ledgers', () => {
  const key = 'test_checksum_prompt13';
  const adapter = new PayOsAdapter({ clientId: 'c1', apiKey: 'a1', checksumKey: key });
  const sampleData = {
    orderCode: 123,
    amount: 3000,
    description: 'VQRIO123',
    reference: 'TF230204212323',
    currency: 'VND',
  };
  const v = adapter.verifyWebhook({
    code: '00',
    desc: 'success',
    data: sampleData,
    signature: signPayOsPayload(sampleData, key),
  });
  assert.equal(v.valid, true);
  assert.equal(v.isVerificationEvent, true);
});

test('Prompt 13 Durable Payment Intents, Early Webhook Guard, Overpay, Leases & Distributed Rate Limit', async () => {
  const recordedSql: Array<{ sql: string; params?: readonly unknown[] }> = [];
  let activeExists = false;

  const mockExec: SqlExecutor = {
    async query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<SqlQueryResult<T>> {
      recordedSql.push({ sql, params });
      if (sql.includes('INSERT INTO public.roar_rate_limits')) {
        return { rows: [{ hit_count: 1, expires_at: new Date(Date.now() + 60_000).toISOString() } as T], rowCount: 1 };
      }
      if (sql.includes('UPDATE public.roar_payments') && sql.includes("CASE WHEN status = 'creating' THEN 'pending'")) {
        return { rows: [{ id: 'PAY-1', status: 'paid' } as T], rowCount: 1 };
      }
      return { rows: [], rowCount: 1 };
    },
    async withTransaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      const tx: SqlExecutor = {
        async query<R = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<SqlQueryResult<R>> {
          recordedSql.push({ sql, params });
          if (sql.includes("provider = 'payos'") && sql.includes("status IN ('creating', 'provider_unknown', 'processing')")) {
            return activeExists
              ? { rows: [{ id: 'PAY-EXISTING', status: 'creating', checkout_url: '' } as R], rowCount: 1 }
              : { rows: [], rowCount: 0 };
          }
          if (sql.includes('INSERT INTO public.roar_payments')) {
            return { rows: [{ id: 'PAY-1', status: 'creating', order_code: 999111 } as R], rowCount: 1 };
          }
          if (sql.includes('FROM public.roar_payments WHERE order_code')) {
            return {
              rows: [
                {
                  id: 'PAY-1',
                  order_number: 'RC-OVER-1',
                  order_code: 999111,
                  tenant_id: 'roar-vn',
                  company_id: 'roar-hq',
                  customer_id: 1,
                  customer_email: 'buyer@roarcoffee.vn',
                  provider: 'payos',
                  payment_link_id: null,
                  idempotency_key: 'k1',
                  currency: 'VND',
                  order_value_vnd: 100000,
                  requested_amount_vnd: 150000,
                  paid_amount_vnd: 0,
                  refunded_amount_vnd: 0,
                  is_partial: false,
                  status: 'creating',
                  checkout_url: '',
                  qr_code: '',
                  bank_reference: '',
                  expires_at: null,
                  paid_at: null,
                } as R,
              ],
              rowCount: 1,
            };
          }
          if (sql.includes('FROM public.roar_email_outbox') && sql.includes('FOR UPDATE SKIP LOCKED')) {
            return {
              rows: [{ id: 'OUT-STALE-1', message_id: 'MSG-1', tenant_id: 'roar-vn', company_id: 'roar-hq', attempt_count: 1, max_attempts: 5, dedupe_key: null } as R],
              rowCount: 1,
            };
          }
          return { rows: [], rowCount: 0 };
        },
      };
      return fn(tx);
    },
  };

  const repos = createPgRepositories(mockExec);

  // Distributed PG rate limiter
  const rl = await repos.rateLimit.check('pay-create:roar-vn:1.2.3.4', 20, 60);
  assert.equal(rl.allowed, true);
  assert.equal(rl.distributed, true);

  // Reserve durable intent BEFORE payOS call
  const r1 = await repos.payments.reservePaymentIntentAtomic({
    id: 'PAY-1',
    orderNumber: 'RC-OVER-1',
    orderCode: 999111,
    scope: { tenantId: 'roar-vn', companyId: 'roar-hq' },
    customerId: 1,
    firebaseUid: 'uid-alice',
    customerEmail: 'buyer@roarcoffee.vn',
    provider: 'payos',
    idempotencyKey: 'k1',
    currency: 'VND',
    orderValueVnd: 100000,
    requestedAmountVnd: 150000,
    isPartial: false,
    actorEmail: 'buyer@roarcoffee.vn',
  });
  assert.equal(r1.status, 'reserved');

  // Concurrent second request sees active intent and blocks duplicate link creation
  activeExists = true;
  const r2 = await repos.payments.reservePaymentIntentAtomic({
    id: 'PAY-2',
    orderNumber: 'RC-OVER-1',
    orderCode: 999112,
    scope: { tenantId: 'roar-vn', companyId: 'roar-hq' },
    customerId: 1,
    firebaseUid: 'uid-alice',
    customerEmail: 'buyer@roarcoffee.vn',
    provider: 'payos',
    idempotencyKey: 'k2',
    currency: 'VND',
    orderValueVnd: 100000,
    requestedAmountVnd: 100000,
    isPartial: false,
    actorEmail: 'buyer@roarcoffee.vn',
  });
  assert.equal(r2.status, 'active_exists');

  // Webhook arriving while row is still 'creating' captures overpayment cleanly
  const wh = await repos.payments.commitPayOsWebhookAtomic({
    provider: 'payos',
    eventId: 'evt_over_1',
    orderCode: 999111,
    paymentLinkId: 'pl_late',
    amountVnd: 150000,
    currency: 'VND',
    reference: 'FT-OVER',
    isSuccess: true,
    failureDesc: '',
    rawPayload: {},
  });
  assert.equal(wh.httpStatus, 200);
  const updatePay = recordedSql.find((q) => q.sql.includes('UPDATE public.roar_payments') && q.sql.includes('paid_amount_vnd = $1'));
  assert.equal(updatePay?.params?.[1], 'overpaid');

  // Stale outbox job claim includes lease_expires_at recovery
  const claimed = await repos.email.claimDueOutbox(10, 'worker-test', 5);
  assert.equal(claimed.length, 1);
  assert.ok(recordedSql.some((q) => q.sql.includes('lease_expires_at <= NOW()')));
});
