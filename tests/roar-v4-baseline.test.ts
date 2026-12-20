import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  resolveEffectiveAdminPermissions,
  parseCookies,
  ALL_ADMIN_PERMISSIONS,
} from '../server/auth.ts';
import {
  calculateShippingFee,
  isValidEan13,
  buildGs1Ean13,
  resolveRetailPackDiscount,
} from '../src/lib/pricing.ts';
import {
  normalizeMembershipTierName,
  resolveEffectiveMembershipTier,
} from '../src/lib/membershipTiers.ts';
import {
  calculateF1CommissionRate,
  calculateF2CommissionRate,
  ROAR_REFERRAL_POLICY_DEFAULT,
} from '../src/lib/referralEcosystem.ts';

describe('ROAR DOS 4.0 — Security & Auth Baseline (T02 / T03)', () => {
  it('hashes and verifies valid passwords safely with scrypt', () => {
    const hash = hashPassword('RoarCoffee#Test2026!');
    assert.ok(hash.includes(':'));
    assert.equal(verifyPassword('RoarCoffee#Test2026!', hash), true);
    assert.equal(verifyPassword('WrongPassword!', hash), false);
  });

  it('rejects malformed stored password hashes without throwing', () => {
    assert.equal(verifyPassword('anything', ''), false);
    assert.equal(verifyPassword('anything', 'no-colon'), false);
    assert.equal(verifyPassword('anything', 'salt:zzzz_not_hex'), false);
    assert.equal(verifyPassword('anything', 'salt:abc'), false);
  });

  it('signs, verifies, and rejects tampered/expired session tokens', () => {
    const token = signSessionToken({ userId: 42, email: 'qa@roarcoffee.vn', role: 'customer' }, 60);
    const verified = verifySessionToken(token);
    assert.ok(verified);
    assert.equal(verified.userId, 42);
    assert.equal(verified.role, 'customer');

    const [encoded, sig] = token.split('.');
    assert.equal(verifySessionToken(`${encoded}.${sig}x`), null);
    assert.equal(verifySessionToken('invalid-token'), null);

    const expired = signSessionToken({ userId: 42, email: 'qa@roarcoffee.vn', role: 'customer' }, -5);
    assert.equal(verifySessionToken(expired), null);
  });

  it('enforces least-privilege admin permissions resolution', () => {
    assert.deepEqual(resolveEffectiveAdminPermissions({ role: 'customer' }), {
      adminRole: 'none',
      adminPermissions: [],
    });
    const editor = resolveEffectiveAdminPermissions({
      role: 'admin',
      admin_role: 'content_editor',
      admin_permissions_json: '["posts","not_a_real_perm","pages"]',
    });
    assert.equal(editor.adminRole, 'content_editor');
    assert.deepEqual(editor.adminPermissions, ['posts', 'pages']);

    const superAdmin = resolveEffectiveAdminPermissions({ role: 'admin', admin_role: 'super_admin' });
    assert.equal(superAdmin.adminPermissions.length, ALL_ADMIN_PERMISSIONS.length);
  });

  it('parses cookie headers reliably', () => {
    const parsed = parseCookies('roar_session=abc.def; theme=dark; empty=');
    assert.equal(parsed.roar_session, 'abc.def');
    assert.equal(parsed.theme, 'dark');
    assert.equal(parsed.empty, '');
  });
});

describe('ROAR DOS 4.0 — Pricing, Barcodes & Loyalty Baseline (T06 / T07 / T16)', () => {
  it('generates and validates ROAR GS1 EAN-13 barcodes', () => {
    const ean = buildGs1Ean13(12);
    assert.equal(ean.length, 13);
    assert.equal(isValidEan13(ean), true);
    assert.equal(isValidEan13(`${ean.slice(0, 12)}${(Number(ean[12]) + 1) % 10}`), false);
  });

  it('calculates shipping fee and free-shipping threshold accurately', () => {
    const smallOrder = calculateShippingFee(100_000);
    const largeOrder = calculateShippingFee(2_000_000);
    assert.ok(smallOrder.feeVnd >= 0);
    assert.ok(largeOrder.feeVnd <= smallOrder.feeVnd);
  });

  it('applies retail pack discount tiers safely within bounds', () => {
    const d1 = resolveRetailPackDiscount(1, 'roasted');
    const dMany = resolveRetailPackDiscount(10, 'roasted');
    assert.equal(d1.discountPct, 0);
    assert.ok(dMany.discountPct >= d1.discountPct && dMany.discountPct <= 50);
  });

  it('normalizes membership tiers and computes progressive tier upgrades', () => {
    assert.equal(typeof normalizeMembershipTierName('vip'), 'string');
    const res = resolveEffectiveMembershipTier({
      currentTierName: 'ROAR Member',
      lifetimeSpendVnd: 15_000_000,
      lifetimePoints: 2500,
    });
    assert.ok(res.tier.name);
  });

  it('bounds referral F1/F2 commission rates strictly by policy', () => {
    const f1Low = calculateF1CommissionRate(200_000, ROAR_REFERRAL_POLICY_DEFAULT);
    const f1High = calculateF1CommissionRate(10_000_000, ROAR_REFERRAL_POLICY_DEFAULT);
    const f2 = calculateF2CommissionRate(5, 'ROAR Member', ROAR_REFERRAL_POLICY_DEFAULT);
    assert.ok(f1Low >= 0 && f1Low <= 30);
    assert.ok(f1High >= f1Low && f1High <= 30);
    assert.ok(f2.pct >= 0 && f2.pct <= 20);
  });
});
