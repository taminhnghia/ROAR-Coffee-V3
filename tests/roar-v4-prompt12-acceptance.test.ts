import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import {
  evaluateProductionStatus,
} from '../src/lib/productionGates.ts';
import {
  resolveDepartmentFromRecipient,
  ROAR_MAIL_DEPARTMENTS,
  validateSafeRedirectUrl,
  verifyFirebaseIdToken,
} from '../server/firebaseAuthVerifier.ts';
import { verifySvixWebhookSignature } from '../server/email/emailService.ts';
import { createPgRepositories } from '../server/repositories/pgRepositories.ts';
import {
  assertNoEphemeralSqliteInProduction,
  probeSupabaseConnectivity,
  resolvePrimaryWriteSource,
  type SqlExecutor,
  type SqlQueryResult,
  verifyPostgresReadiness,
} from '../server/supabasePostgres.ts';

function base64urlJson(obj: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
}

function signTestRs256Jwt(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
  kid = 'test-kid-1'
): string {
  const header = base64urlJson({ alg: 'RS256', typ: 'JWT', kid });
  const body = base64urlJson(payload);
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${header}.${body}`, 'utf8'), privateKey).toString('base64url');
  return `${header}.${body}.${sig}`;
}

test('Prompt 12 Auth: Firebase RS256 ID token verification rejects invalid aud, iss, expiry, and tampering', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwks = new Map<string, crypto.KeyObject>([['test-kid-1', publicKey]]);
  const nowSec = 1_750_000_000;
  const projectId = 'gen-lang-client-test';

  const validToken = signTestRs256Jwt(
    {
      iss: `https://securetoken.google.com/${projectId}`,
      aud: projectId,
      sub: 'uid_roar_buyer_1',
      email: 'buyer@roarcoffee.vn',
      email_verified: true,
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    privateKey
  );

  const ok = await verifyFirebaseIdToken(validToken, { expectedProjectId: projectId, jwksOverride: jwks, nowSec });
  assert.ok(ok);
  assert.equal(ok.uid, 'uid_roar_buyer_1');
  assert.equal(ok.email, 'buyer@roarcoffee.vn');
  assert.equal(ok.emailVerified, true);

  // Wrong audience
  const wrongAud = signTestRs256Jwt(
    { iss: `https://securetoken.google.com/${projectId}`, aud: 'other-project', sub: 'u1', iat: nowSec - 10, exp: nowSec + 300 },
    privateKey
  );
  assert.equal(await verifyFirebaseIdToken(wrongAud, { expectedProjectId: projectId, jwksOverride: jwks, nowSec }), null);

  // Wrong issuer
  const wrongIss = signTestRs256Jwt(
    { iss: 'https://evil.example/project', aud: projectId, sub: 'u1', iat: nowSec - 10, exp: nowSec + 300 },
    privateKey
  );
  assert.equal(await verifyFirebaseIdToken(wrongIss, { expectedProjectId: projectId, jwksOverride: jwks, nowSec }), null);

  // Expired
  const expired = signTestRs256Jwt(
    { iss: `https://securetoken.google.com/${projectId}`, aud: projectId, sub: 'u1', iat: nowSec - 600, exp: nowSec - 1 },
    privateKey
  );
  assert.equal(await verifyFirebaseIdToken(expired, { expectedProjectId: projectId, jwksOverride: jwks, nowSec }), null);

  // Tampered payload
  const parts = validToken.split('.');
  const tampered = `${parts[0]}.${base64urlJson({
    iss: `https://securetoken.google.com/${projectId}`,
    aud: projectId,
    sub: 'uid_attacker',
    email: 'admin@roarcoffee.vn',
    email_verified: true,
    iat: nowSec - 60,
    exp: nowSec + 3600,
  })}.${parts[2]}`;
  assert.equal(await verifyFirebaseIdToken(tampered, { expectedProjectId: projectId, jwksOverride: jwks, nowSec }), null);
});

test('Prompt 12 Webhook Raw-Body: Svix signature fails if JSON whitespace is altered', () => {
  const secret = `whsec_${Buffer.from('roar_p12_svix_test_secret_32byte').toString('base64')}`;
  const rawExact = '{  "type" : "email.received", "data": {"email_id":"em_1"} }';
  const reserialized = JSON.stringify(JSON.parse(rawExact));
  const tsSec = 1_750_000_000;
  const id = 'msg_raw_test_1';

  const keyBytes = Buffer.from(secret.slice(6), 'base64');
  const sig = crypto.createHmac('sha256', keyBytes).update(`${id}.${tsSec}.${rawExact}`, 'utf8').digest('base64');

  const validRaw = verifySvixWebhookSignature({
    rawBody: rawExact,
    svixId: id,
    svixTimestamp: String(tsSec),
    svixSignature: `v1,${sig}`,
    webhookSecret: secret,
    nowUnixSec: tsSec,
  });
  assert.equal(validRaw.valid, true);

  const alteredFail = verifySvixWebhookSignature({
    rawBody: reserialized,
    svixId: id,
    svixTimestamp: String(tsSec),
    svixSignature: `v1,${sig}`,
    webhookSecret: secret,
    nowUnixSec: tsSec,
  });
  assert.equal(alteredFail.valid, false);
});

test('Prompt 12 Redirect Allowlist & 11 Department Mailbox Routing', () => {
  const fallback = 'https://roarcoffee.vn/order-lookup';
  assert.equal(validateSafeRedirectUrl('https://roarcoffee.vn/checkout?done=1', fallback), 'https://roarcoffee.vn/checkout?done=1');
  assert.equal(validateSafeRedirectUrl('https://www.roarcoffee.vn/order-lookup', fallback), 'https://www.roarcoffee.vn/order-lookup');
  assert.equal(validateSafeRedirectUrl('https://evil.example/phish', fallback), fallback);
  assert.equal(validateSafeRedirectUrl('javascript:alert(1)', fallback), fallback);
  assert.equal(validateSafeRedirectUrl('http://roarcoffee.vn/order-lookup', fallback), fallback);

  assert.equal(ROAR_MAIL_DEPARTMENTS.length, 11);
  const expected = ['hello', 'sales', 'b2b', 'support', 'orders', 'payment', 'accounting', 'purchasing', 'marketing', 'hr', 'admin'];
  for (const dept of expected) {
    assert.equal(resolveDepartmentFromRecipient([`${dept}@inbox.roarcoffee.vn`]), dept);
  }
  assert.equal(resolveDepartmentFromRecipient(['random@inbox.roarcoffee.vn']), 'support');
});

test('Prompt 12 PostgreSQL Runtime: no ephemeral SQLite in production & REST 404 never proves readiness', async () => {
  assert.equal(resolvePrimaryWriteSource({ NODE_ENV: 'production' }), 'unconfigured_production');
  assert.throws(() => assertNoEphemeralSqliteInProduction({ NODE_ENV: 'production' }), /SUPABASE_DB_URL/);

  const rest404Probe = await probeSupabaseConnectivity(
    { SUPABASE_URL: 'https://proj.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'srv_key' },
    async () => new Response('Not Found', { status: 404 })
  );
  assert.equal(rest404Probe.reachable, false);
  assert.equal(rest404Probe.mode, 'rest');

  // Authentic readiness requires SQL meta + migration table + TX probe
  const fakePoolExecutor: SqlExecutor = {
    async query<T = Record<string, unknown>>(sql: string): Promise<SqlQueryResult<T>> {
      if (sql.includes('current_database')) {
        return { rows: [{ db: 'postgres', usr: 'roar_app', ver: 'PostgreSQL 16.4' } as T], rowCount: 1 };
      }
      if (sql.includes('roar_schema_migrations')) {
        return {
          rows: [
            { id: '001_roar_production_schema' } as T,
            { id: '002_roar_prompt13_hardening' } as T,
            { id: '003_roar_prompt14_remediation' } as T,
          ],
          rowCount: 3,
        };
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
  const ready = await verifyPostgresReadiness({ SUPABASE_DB_URL: 'postgres://user:pass@localhost:5432/roar' }, fakePoolExecutor);
  assert.equal(ready.pgConnected, true);
  assert.equal(ready.schemaMigrated, true);
  assert.equal(ready.transactionVerified, true);
});

test('Prompt 12 Atomic payOS Webhook Repository: commits ledger + order + EM006 outbox, rolls back on DB failure', async () => {
  const executedSql: string[] = [];
  let rolledBack = false;
  let committed = false;

  const makeMockExecutor = (failOutbox: boolean): SqlExecutor => ({
    async query<T = Record<string, unknown>>(sql: string): Promise<SqlQueryResult<T>> {
      executedSql.push(sql.trim().split(/\s+/).slice(0, 4).join(' '));
      return { rows: [], rowCount: 0 };
    },
    async withTransaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      executedSql.length = 0;
      rolledBack = false;
      committed = false;
      const tx: SqlExecutor = {
        async query<R = Record<string, unknown>>(sql: string): Promise<SqlQueryResult<R>> {
          executedSql.push(sql);
          if (sql.includes('FROM public.roar_payment_webhook_events')) {
            return { rows: [], rowCount: 0 };
          }
          if (sql.includes('FROM public.roar_payments WHERE order_code')) {
            return {
              rows: [
                {
                  id: 'PAY-P12-1',
                  order_number: 'RC-P12-001',
                  order_code: 1750000123,
                  tenant_id: 'roar-vn',
                  company_id: 'roar-hq',
                  customer_id: 1,
                  customer_email: 'buyer@roarcoffee.vn',
                  provider: 'payos',
                  payment_link_id: 'pl_p12_1',
                  idempotency_key: 'idemp-1',
                  currency: 'VND',
                  order_value_vnd: 500000,
                  requested_amount_vnd: 500000,
                  paid_amount_vnd: 0,
                  refunded_amount_vnd: 0,
                  is_partial: false,
                  status: 'pending',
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
          if (failOutbox && sql.includes('INSERT INTO public.roar_email_outbox')) {
            throw new Error('simulated_pg_outbox_write_failure');
          }
          return { rows: [], rowCount: 1 };
        },
      };
      try {
        const res = await fn(tx);
        committed = true;
        return res;
      } catch (err) {
        rolledBack = true;
        throw err;
      }
    },
  });

  // Success path commits event, ledger, payment, order, EM006 outbox, and audit log atomically
  const reposOk = createPgRepositories(makeMockExecutor(false));
  const okRes = await reposOk.payments.commitPayOsWebhookAtomic({
    provider: 'payos',
    eventId: 'evt_p12_ok',
    orderCode: 1750000123,
    paymentLinkId: 'pl_p12_1',
    amountVnd: 500000,
    currency: 'VND',
    reference: 'FT123456',
    isSuccess: true,
    failureDesc: '',
    rawPayload: { code: '00' },
  });
  assert.equal(okRes.httpStatus, 200);
  assert.equal(okRes.status, 'accepted');
  assert.equal(committed, true);
  assert.equal(rolledBack, false);
  assert.ok(executedSql.some((s) => s.includes('INSERT INTO public.roar_payment_ledger')));
  assert.ok(executedSql.some((s) => s.includes('UPDATE public.roar_orders')));
  assert.ok(executedSql.some((s) => s.includes('INSERT INTO public.roar_email_outbox')));

  // Failure path rolls back cleanly and throws so webhook returns retryable HTTP 503
  const reposFail = createPgRepositories(makeMockExecutor(true));
  await assert.rejects(
    () =>
      reposFail.payments.commitPayOsWebhookAtomic({
        provider: 'payos',
        eventId: 'evt_p12_fail',
        orderCode: 1750000123,
        paymentLinkId: 'pl_p12_1',
        amountVnd: 500000,
        currency: 'VND',
        reference: 'FT999',
        isSuccess: true,
        failureDesc: '',
        rawPayload: { code: '00' },
      }),
    /simulated_pg_outbox_write_failure/
  );
  assert.equal(rolledBack, true);
  assert.equal(committed, false);
});

test('Prompt 12 Honest 15 Verification States: Configured != Verified & Security never hardcoded true', () => {
  const report = evaluateProductionStatus({
    env: {
      AUTH_SECRET: 'a_very_long_random_test_secret_at_least_32_chars',
      SUPABASE_DB_URL: 'postgres://user:pass@db.supabase.co:5432/postgres',
      PAYOS_CLIENT_ID: 'client_123456',
      PAYOS_API_KEY: 'api_1234567890',
      PAYOS_CHECKSUM_KEY: 'checksum_1234567890',
      RESEND_API_KEY: 're_1234567890',
      EMAIL_FROM: 'orders@mail.roarcoffee.vn',
    },
  });

  assert.equal(report.verificationChecks.length, 15);
  const pgConn = report.verificationChecks.find((c) => c.key === 'pg_connected');
  assert.equal(pgConn?.configured, true);
  assert.equal(pgConn?.verified, false);

  const sec = report.verificationChecks.find((c) => c.key === 'security_verified');
  assert.equal(sec?.configured, true);
  assert.equal(sec?.verified, false);

  const payConn = report.verificationChecks.find((c) => c.key === 'payment_connected');
  assert.equal(payConn?.configured, true);
  assert.equal(payConn?.verified, false);

  assert.equal(report.productionReady, false);
  assert.equal(report.productionActivationLocked, true);
});
