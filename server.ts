import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import {
  ADMIN_ROLE_PRESETS,
  ALL_ADMIN_PERMISSIONS,
  attachAuth,
  type AuthedRequest,
  hashPassword,
  IS_AUTH_SECRET_CONFIGURED,
  requireAdmin,
  requireAuth,
  resolveEffectiveAdminPermissions,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from './server/auth.ts';
import { ACTIVE_DATA_DIR, db, initDatabase, IS_EXTERNAL_DATA_DIR, logAudit } from './server/db.ts';
import {
  buildCanonicalEditorialSlug,
  isSafeHttpReferenceUrl,
  normalizeBulletinDate,
  normalizeContractMonth,
  normalizeContractYear,
  normalizeEditorialStream,
  normalizeOrdinal,
  normalizeMarketObservations,
  normalizePriceValue,
  resolveArticleStream,
} from './shared/editorialStreams.ts';
import { NUTS_SNACKS_PRIORITY_ORDER } from './server/nutsSnacksSeed.ts';
import { standardizeCoffeeProductName } from './src/lib/coffeeProductNaming.ts';
import {
  buildCatalogAiStudioJsonObject,
  buildCatalogCsvString,
  buildCatalogExportDataset,
} from './src/lib/catalogSkuBarcode.ts';
import { parseRawCategories, resolveProductCategories } from './src/lib/productCategories.ts';
import { sanitizePackaging3DConfigForDb } from './src/lib/packaging3dConfig.ts';
import { registerMarketPricesRoutes } from './server/marketPrices.ts';
import { registerVisitAnalyticsRoutes } from './server/analyticsVisits.ts';
import { registerBaristaLensRoutes } from './server/baristaLensRoutes.ts';
import { registerRecoveryEngineRoutes } from './server/recoveryEngineRoutes.ts';
import { registerAlpha3StableRoutes } from './server/services/registerAlpha3StableRoutes.ts';
import { registerProductionOpsRoutes } from './server/productionOpsRoutes.ts';
import { registerOrderInCanonicalLifecycle } from './server/services/roarDomainServices.ts';
import { registerLogisticsZnsRoutes, type LogisticsZnsController } from './server/logisticsZnsRoutes.ts';
import { registerMultiBranchRoutes } from './server/multiBranchRoutes.ts';
import { registerRoarCafeChainRoutes } from './server/roarCafeChainRoutes.ts';
import { registerGrowthExpansionRoutes } from './server/growthExpansionRoutes.ts';
import { registerEcosystemExpansionRoutes } from './server/ecosystemExpansionRoutes.ts';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  injectServerRouteSeo,
  isPrivateNoIndexPath,
  resolvePublicBaseUrl,
} from './server/seoEngine.ts';
import { buildMerchantFeedCsv, buildMerchantFeedXml } from './server/merchantFeed.ts';
import {
  getDailyShareBonusCount,
  recordWeeklyTournamentScore,
  registerViralEngagementRoutes,
} from './serverViralEngagementRoutes.ts';
import {
  creditAffiliateOrderCommission,
  registerAffiliateRoutes,
} from './serverAffiliateRoutes.ts';
import { registerRoarEnterpriseRoutes } from './src/server/roarEnterpriseRoutes.ts';
import { registerRoarProSuiteRoutes } from './src/server/roarProSuiteRoutes.ts';
import { registerRoarSpecialtySuiteRoutes } from './src/server/roarSpecialtySuiteRoutes.ts';
import { dispatchOperationalAlert, registerOpsPosRoutes } from './serverOpsPosRoutes.ts';
import { registerCommunityRoutes } from './serverCommunityRoutes.ts';
import { registerEcosystemNewRoutes } from './serverEcosystemNewRoutes.ts';
import { registerCommunityCommerceRoutes } from './src/server/communityCommerceRoutes.ts';
import { registerEngagementRoutes } from './serverEngagementRoutes.ts';
import { registerRoarGiftRoutes } from './src/server/roarGiftRoutes.ts';
import { registerSocialFlowRoutes } from './src/server/socialflowRoutes.ts';
import { attachRealtimeWebSocketServer, registerRealtimeSagaRoutes } from './server/realtimeSaga.ts';
import {
  getErpBusinessSnapshotForAi,
  registerRoarErpSuite,
  syncWebsiteLeadToErpRealtime,
  syncWebsiteOrderToErpRealtime,
} from './server/nexo-erp/registerRoarErpSuite.ts';
import {
  buildComprehensiveSiteContext,
  buildOmniscientFallbackReply,
} from './server/roarSiteKnowledge.ts';
import { hashBackupCode, verifyTotpCode } from './server/totp.ts';
import {
  initOtpTable,
  isValidEmailAddress,
  issueOtpChallenge,
  normalizeOtpEmail,
  verifyAndConsumeOtpChallenge,
  type OtpPurpose,
} from './src/server/otpService.ts';
import { dispatchB2BInquiryEmail, dispatchGiftVoucherCodesEmail, dispatchOrderConfirmationEmail } from './server/mailer.ts';
import { dispatchAdminNotification } from './api/notify.ts';
import { buildLiveShippingTracking } from './src/lib/shippingTracking.ts';
import {
  buildCmsSnapshot,
  exportCmsSnapshotToDisk,
  restoreFromSnapshot,
  scheduleSnapshotSync,
} from './server/snapshot.ts';
import {
  exportProductionVault,
  getProductionVaultSummary,
  mergeProductionVault,
} from './server/productionVault.ts';
import {
  convertVndToUsdByRate,
  getVietcombankUsdRate,
  type VcbRateMode,
} from './server/vietcombank.ts';
import {
  analyzeBaristaBrewPhoto,
  chatWithRoarBarista,
  GeminiTranslationError,
  resolveTtsLanguage,
  STUDIO_TTS_VOICES,
  type StudioTtsVoiceId,
  synthesizeArticleSpeech,
  translateProductViToEn,
} from './server/gemini.ts';
import {
  applyRetailPackDiscount,
  calculateShippingFee,
  generateEan13Barcode,
  normalizeVolumeTiers,
  resolveVolumeTier,
} from './src/lib/pricing.ts';
import {
  getTierIndexByName,
  normalizeMembershipTierName,
  resolveEffectiveMembershipTier,
} from './src/lib/membershipTiers.ts';
import {
  ROAR_REFERRAL_POLICY_DEFAULT,
  calculateF1CommissionRate,
  calculateF2CommissionRate,
  calculateMembershipCashbackRate,
  type PointsLedgerSource,
  type RoarReferralPolicyConfig,
} from './src/lib/referralEcosystem.ts';
import {
  DEFAULT_CHECKIN_SCHEDULE,
  DEFAULT_GAME_CONFIGS,
  DEFAULT_GAME_REWARDS,
  GAME_CATEGORY_MAP,
  type CheckinScheduleDay,
  type GameKey,
} from './src/lib/gamesCatalog.ts';
import {
  ARENA_BACKDROPS,
  CHARACTER_UPGRADES,
  computeXpForNextLevel,
  CUBE_SKINS,
  CUBE_STREAK_REWARDS,
  getActiveSpecialEvent,
  TOOL_SHOP_ITEMS,
  type ArenaBackdropId,
  type CharacterUpgradeId,
  type CubeAwayProfile,
  type CubeSkinId,
} from './src/lib/cubeAwayData.ts';

initDatabase();
initOtpTable(db);
let logisticsZnsCtrl: LogisticsZnsController | null = null;

const app = express();
const IS_PROD = process.env.NODE_ENV === 'production';
const portArgIdx = process.argv.indexOf('--port');
const cliPort = portArgIdx >= 0 ? Number(process.argv[portArgIdx + 1]) : NaN;
const envPort = Number(process.env.PORT);
const PORT =
  Number.isFinite(cliPort) && cliPort > 0
    ? cliPort
    : envPort === 8080
      ? 3000
      : envPort || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'public/uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
const EXPORTS_DIR = path.resolve(process.cwd(), 'public/exports');
fs.mkdirSync(EXPORTS_DIR, { recursive: true });

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      const url = req.url || '';
      if (url.includes('/webhook')) {
        (req as unknown as { rawBody?: string }).rawBody = buf.toString('utf8');
      }
    },
  })
);
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', etag: true }));
app.use('/exports', express.static(EXPORTS_DIR, { maxAge: '1d', etag: true }));
app.use(attachAuth);

function isHttpsRequest(req: express.Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.includes('https')) return true;
  return Boolean(req.secure || IS_PROD);
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  const https = isHttpsRequest(req);
  const cookieOpts: express.CookieOptions & { partitioned?: boolean } = {
    httpOnly: true,
    sameSite: https ? 'none' : 'lax',
    secure: https,
    maxAge: 1000 * 60 * 60 * 24 * 7,
    path: '/',
    ...(https ? { partitioned: true } : {}),
  };
  res.cookie(SESSION_COOKIE_NAME, token, cookieOpts);
}

function getPointsSummary(userId: number) {
  const rows = db
    .prepare('SELECT entry_type, points, expires_at FROM points_ledger WHERE user_id = ?')
    .all(userId) as Array<{ entry_type: string; points: number; expires_at: string | null }>;

  let available = 0;
  let pending = 0;
  let redeemed = 0;
  let expired = 0;
  let expiringSoon = 0;
  const thirtyDaysOut = Date.now() + 30 * 24 * 60 * 60 * 1000;

  for (const r of rows) {
    if (r.entry_type === 'earn_available' || r.entry_type === 'admin_adjustment' || r.entry_type === 'earn') {
      available += r.points;
      if (r.expires_at && new Date(r.expires_at).getTime() <= thirtyDaysOut && r.points > 0) {
        expiringSoon += r.points;
      }
    } else if (r.entry_type === 'earn_pending') {
      pending += r.points;
    } else if (r.entry_type === 'redeem') {
      redeemed += Math.abs(r.points);
      available -= Math.abs(r.points);
    } else if (r.entry_type === 'reverse') {
      available -= Math.abs(r.points);
    } else if (r.entry_type === 'expire') {
      expired += Math.abs(r.points);
      available -= Math.abs(r.points);
    }
  }

  return {
    available: Math.max(0, available),
    pending: Math.max(0, pending),
    redeemed,
    expired,
    expiringSoon: Math.min(Math.max(0, available), expiringSoon),
  };
}

function getReferralPolicyFromDb(): RoarReferralPolicyConfig {
  try {
    const row = db
      .prepare("SELECT value FROM site_settings WHERE key = 'referral_policy_json'")
      .get() as { value?: string } | undefined;
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      return {
        ...ROAR_REFERRAL_POLICY_DEFAULT,
        ...parsed,
        f1Brackets: {
          ...ROAR_REFERRAL_POLICY_DEFAULT.f1Brackets,
          ...(parsed?.f1Brackets || {}),
        },
        f2Brackets: {
          ...ROAR_REFERRAL_POLICY_DEFAULT.f2Brackets,
          ...(parsed?.f2Brackets || {}),
        },
        membershipCashback: Array.isArray(parsed?.membershipCashback) && parsed.membershipCashback.length > 0
          ? parsed.membershipCashback
          : ROAR_REFERRAL_POLICY_DEFAULT.membershipCashback,
      };
    }
  } catch {
    // fallback to default policy
  }
  return ROAR_REFERRAL_POLICY_DEFAULT;
}

function saveReferralPolicyToDb(patch: Partial<RoarReferralPolicyConfig>): RoarReferralPolicyConfig {
  const current = getReferralPolicyFromDb();
  const clamp = (n: any, min: number, max: number, fallback: number) => {
    const v = Number(n);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
  };
  const next: RoarReferralPolicyConfig = {
    ...current,
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    vndPerPoint: Math.round(clamp(patch.vndPerPoint, 10, 10000, current.vndPerPoint)),
    maxPromoCapPct: clamp(patch.maxPromoCapPct, 0, 50, current.maxPromoCapPct),
    maxPointRedeemOrderPct: clamp(patch.maxPointRedeemOrderPct, 5, 100, current.maxPointRedeemOrderPct),
    pointExpiryDays: Math.round(clamp(patch.pointExpiryDays, 7, 730, current.pointExpiryDays)),
    noCashoutEnforced: patch.noCashoutEnforced !== undefined ? Boolean(patch.noCashoutEnforced) : current.noCashoutEnforced,
    antiFraudEnabled: patch.antiFraudEnabled !== undefined ? Boolean(patch.antiFraudEnabled) : current.antiFraudEnabled,
    signupBonusReferrerPts: Math.round(clamp(patch.signupBonusReferrerPts, 0, 5000, current.signupBonusReferrerPts)),
    signupBonusRefereePts: Math.round(clamp(patch.signupBonusRefereePts, 0, 5000, current.signupBonusRefereePts)),
    f1Brackets: {
      under500kPct: clamp(patch.f1Brackets?.under500kPct, 0, 30, current.f1Brackets.under500kPct),
      from500kTo2mPct: clamp(patch.f1Brackets?.from500kTo2mPct, 0, 30, current.f1Brackets.from500kTo2mPct),
      from2mTo5mPct: clamp(patch.f1Brackets?.from2mTo5mPct, 0, 30, current.f1Brackets.from2mTo5mPct),
      over5mPct: clamp(patch.f1Brackets?.over5mPct, 0, 30, current.f1Brackets.over5mPct),
    },
    f2Brackets: {
      basicPct: clamp(patch.f2Brackets?.basicPct, 0, 20, current.f2Brackets.basicPct),
      activePct: clamp(patch.f2Brackets?.activePct, 0, 20, current.f2Brackets.activePct),
      leaderPct: clamp(patch.f2Brackets?.leaderPct, 0, 20, current.f2Brackets.leaderPct),
      activeMinF1: Math.round(clamp(patch.f2Brackets?.activeMinF1, 1, 100, current.f2Brackets.activeMinF1)),
      leaderMinF1: Math.round(clamp(patch.f2Brackets?.leaderMinF1, 1, 200, current.f2Brackets.leaderMinF1)),
    },
    membershipCashback:
      Array.isArray(patch.membershipCashback) && patch.membershipCashback.length > 0
        ? patch.membershipCashback
        : current.membershipCashback,
  };
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('referral_policy_json', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(JSON.stringify(next));
  return next;
}

interface ReferrerLookupRow {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  member_code: string;
  referral_code: string;
  referred_by_user_id: number | null;
  tier: string;
}

function findReferrerByCode(rawCode: string): ReferrerLookupRow | undefined {
  const clean = String(rawCode || '').trim().toUpperCase();
  if (!clean || clean.length < 4) return undefined;
  const row = db
    .prepare(`
      SELECT id, full_name, email, phone, member_code, referral_code, referred_by_user_id, tier
      FROM users
      WHERE UPPER(TRIM(COALESCE(referral_code, ''))) = ?
         OR UPPER(TRIM(COALESCE(member_code, ''))) = ?
      LIMIT 1
    `)
    .get(clean, clean) as ReferrerLookupRow | undefined;
  if (!row) return undefined;
  if (!row.referral_code) {
    const generated = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(generated, row.id);
    row.referral_code = generated;
  }
  return row;
}

function inferPointsLedgerSource(row: { source?: string; entry_type?: string; description_vi?: string; description_en?: string }): PointsLedgerSource {
  const explicit = String(row.source || '').trim();
  if (explicit) return explicit as PointsLedgerSource;
  const desc = `${row.description_vi || ''} ${row.description_en || ''}`.toLowerCase();
  if (desc.includes('hoa hồng f2') || desc.includes('f2 ')) return 'referral_f2';
  if (desc.includes('hoa hồng f1') || desc.includes('f1 ')) return 'referral_f1';
  if (desc.includes('giới thiệu') || desc.includes('mời bạn') || desc.includes('referral') || desc.includes('mã mời')) return 'referral_signup';
  if (desc.includes('điểm danh') || desc.includes('check-in')) return 'daily_checkin';
  if (desc.includes('nạp ví') || desc.includes('top-up') || desc.includes('topup')) return 'wallet_topup';
  if (desc.includes('game') || desc.includes('mini-game') || desc.includes('cube') || desc.includes('vòng quay')) {
    return row.entry_type === 'redeem' ? 'game_spend' : 'game_reward';
  }
  if (desc.includes('chào mừng') || desc.includes('welcome')) return 'welcome_bonus';
  if (row.entry_type === 'admin_adjustment' || desc.includes('admin')) return 'admin_adjust';
  if (row.entry_type === 'redeem') return 'redeem_order';
  return 'order_cashback';
}

function linkNewUserReferral(opts: {
  referrer: ReferrerLookupRow;
  refereeUserId: number;
  refereeEmail: string;
  refereeName: string;
  refereePhone?: string;
  sourceNoteVi?: string;
  sourceNoteEn?: string;
}): { referrerBonusPts: number; refereeBonusPts: number } {
  const policy = getReferralPolicyFromDb();
  const referrerBonusPts = Math.max(0, Math.round(Number(policy.signupBonusReferrerPts ?? 50)));
  const refereeBonusPts = Math.max(0, Math.round(Number(policy.signupBonusRefereePts ?? 50)));
  const parentF2Id =
    opts.referrer.referred_by_user_id && opts.referrer.referred_by_user_id !== opts.refereeUserId
      ? opts.referrer.referred_by_user_id
      : null;

  db.prepare('UPDATE users SET referred_by_user_id = ? WHERE id = ? AND referred_by_user_id IS NULL').run(
    opts.referrer.id,
    opts.refereeUserId
  );

  db.prepare(`
    INSERT INTO referrals (
      referrer_user_id, referee_user_id, referee_email, referral_code, parent_f2_user_id,
      status, referrer_reward_vnd, referee_discount_vnd, orders_count, total_spend_vnd,
      f1_commission_points, f2_commission_points
    )
    VALUES (?, ?, ?, ?, ?, 'registered', 50000, 50000, 0, 0, ?, 0)
  `).run(
    opts.referrer.id,
    opts.refereeUserId,
    opts.refereeEmail,
    opts.referrer.referral_code || opts.referrer.member_code,
    parentF2Id,
    referrerBonusPts
  );

  const expDays = Math.max(30, Math.round(Number(policy.pointExpiryDays || 90)));

  if (refereeBonusPts > 0) {
    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
      VALUES (?, NULL, 'earn_available', ?, 'referral_signup', ?, ?, datetime('now', ?))
    `).run(
      opts.refereeUserId,
      refereeBonusPts,
      opts.sourceNoteVi || `Thưởng lời mời từ ${opts.referrer.full_name} (${opts.referrer.referral_code})`,
      opts.sourceNoteEn || `Friend referral bonus from ${opts.referrer.full_name} (${opts.referrer.referral_code})`,
      `+${expDays} days`
    );
  }

  if (referrerBonusPts > 0) {
    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
      VALUES (?, NULL, 'earn_available', ?, 'referral_signup', ?, ?, datetime('now', ?))
    `).run(
      opts.referrer.id,
      referrerBonusPts,
      `Thưởng +${referrerBonusPts} điểm mời bạn mới ${opts.refereeName} tham gia ROAR CLUB`,
      `+${referrerBonusPts} bonus points for inviting ${opts.refereeName} to ROAR CLUB`,
      `+${expDays} days`
    );
  }

  createUserNotification(opts.referrer.id, {
    titleVi: `Bạn bè ${opts.refereeName} vừa gia nhập qua mã mời của bạn (+${referrerBonusPts} điểm)!`,
    titleEn: `Your friend ${opts.refereeName} joined ROAR CLUB (+${referrerBonusPts} pts)!`,
    messageVi: `Bạn vừa được cộng +${referrerBonusPts} điểm ROAR ngay lập tức. Khi ${opts.refereeName} đặt đơn hàng, bạn nhận thêm +50.000₫ Ví ROAR đơn đầu tiên & 5%–12% điểm hoa hồng F1 trọn đời!`,
    messageEn: `You earned +${referrerBonusPts} ROAR points instantly. When ${opts.refereeName} orders, you also earn +50,000 VND first-order Wallet bonus & 5%–12% recurring F1 points commission!`,
    category: 'loyalty',
    linkUrl: '/account?tab=dashboard',
  });

  syncUserTierInDb(opts.referrer.id);
  syncUserTierInDb(opts.refereeUserId);
  return { referrerBonusPts, refereeBonusPts };
}

function settleReferralOrderRewards(params: {
  orderId: number;
  orderNumber: string;
  buyerUserId: number | null;
  buyerEmail: string;
  buyerName: string;
  eligibleVnd: number;
}) {
  const policy = getReferralPolicyFromDb();
  if (!policy.enabled) return;
  const cleanEmail = String(params.buyerEmail || '').trim().toLowerCase();
  const eligible = Math.max(0, Math.round(Number(params.eligibleVnd || 0)));
  if (eligible <= 0) return;

  const refRow = db
    .prepare(`
      SELECT r.*, u.full_name AS referrer_name, u.tier AS referrer_tier, u.referred_by_user_id AS referrer_parent_id
      FROM referrals r
      JOIN users u ON u.id = r.referrer_user_id
      WHERE r.status != 'flagged'
        AND ((? IS NOT NULL AND r.referee_user_id = ?) OR LOWER(TRIM(r.referee_email)) = ?)
      ORDER BY r.id ASC
      LIMIT 1
    `)
    .get(params.buyerUserId, params.buyerUserId, cleanEmail) as any;

  if (!refRow) return;
  if (params.buyerUserId && Number(refRow.referrer_user_id) === Number(params.buyerUserId)) return;

  const expDays = Math.max(30, Math.round(Number(policy.pointExpiryDays || 90)));
  const vndPerPoint = Math.max(1, Number(policy.vndPerPoint || 100));

  db.transaction(() => {
    // 1. First-order one-time 50,000 VND wallet bonus for F1 referrer
    if (refRow.status === 'registered') {
      const rewardVnd = Math.max(0, Number(refRow.referrer_reward_vnd ?? 50000));
      const updFirst = db
        .prepare(
          "UPDATE referrals SET status = 'rewarded', order_id = ?, first_order_at = COALESCE(first_order_at, datetime('now')), rewarded_at = datetime('now') WHERE id = ? AND status = 'registered'"
        )
        .run(params.orderId, refRow.id);
      if (updFirst.changes === 1 && rewardVnd > 0) {
        db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(
          rewardVnd,
          refRow.referrer_user_id
        );
        db.prepare(`
          INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
          VALUES (?, 'topup', ?, 0, 0, 0, ?, ?)
        `).run(
          refRow.referrer_user_id,
          rewardVnd,
          `Thưởng giới thiệu bạn bè đặt đơn đầu tiên (${params.orderNumber})`,
          `REF-${params.orderNumber}`
        );
        createUserNotification(refRow.referrer_user_id, {
          titleVi: `Cộng +${rewardVnd.toLocaleString('vi-VN')}₫ vào Ví ROAR từ đơn đầu tiên của F1!`,
          titleEn: `+${rewardVnd.toLocaleString('en-US')} VND credited to ROAR Wallet from F1 first order!`,
          messageVi: `Bạn bè ${params.buyerName} vừa đặt đơn đầu tiên ${params.orderNumber}. Hệ thống đã cộng tự động +${rewardVnd.toLocaleString('vi-VN')}₫ vào Ví ROAR của bạn!`,
          messageEn: `Your invited friend ${params.buyerName} placed first order ${params.orderNumber}. +${rewardVnd.toLocaleString('en-US')} VND has been added to your ROAR Wallet!`,
          category: 'loyalty',
          linkUrl: '/account?tab=wallet',
        });
      }
    }

    // 2. Recurring F1 Direct Commission Points (5%–12%, idempotent per order_id)
    const f1Pct = calculateF1CommissionRate(eligible, policy);
    const f1Pts = Math.floor(((eligible * f1Pct) / 100) / vndPerPoint);
    const insF1 = db
      .prepare(`
        INSERT OR IGNORE INTO referral_order_commissions (order_id, referrer_user_id, tier_level, points_awarded, rate_pct, order_amount_vnd)
        VALUES (?, ?, 'f1', ?, ?, ?)
      `)
      .run(params.orderId, refRow.referrer_user_id, f1Pts, f1Pct, eligible);

    if (insF1.changes === 1) {
      db.prepare(`
        UPDATE referrals
        SET orders_count = COALESCE(orders_count, 0) + 1,
            total_spend_vnd = COALESCE(total_spend_vnd, 0) + ?,
            f1_commission_points = COALESCE(f1_commission_points, 0) + ?,
            first_order_at = COALESCE(first_order_at, datetime('now'))
        WHERE id = ?
      `).run(eligible, f1Pts, refRow.id);

      if (f1Pts > 0) {
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
          VALUES (?, ?, 'earn_available', ?, 'referral_f1', ?, ?, datetime('now', ?))
        `).run(
          refRow.referrer_user_id,
          params.orderId,
          f1Pts,
          `Hoa hồng F1 (${f1Pct}%) từ đơn ${params.orderNumber} của ${params.buyerName}`,
          `F1 direct commission (${f1Pct}%) from ${params.buyerName}'s order ${params.orderNumber}`,
          `+${expDays} days`
        );
        createUserNotification(refRow.referrer_user_id, {
          titleVi: `Nhận +${f1Pts.toLocaleString('vi-VN')} điểm Hoa hồng F1 (${f1Pct}%)!`,
          titleEn: `Earned +${f1Pts.toLocaleString('en-US')} F1 Commission Points (${f1Pct}%)!`,
          messageVi: `Thành viên F1 ${params.buyerName} vừa đặt đơn ${params.orderNumber} (${eligible.toLocaleString('vi-VN')}₫). Điểm thưởng đã cộng ngay vào tài khoản của bạn.`,
          messageEn: `Your F1 friend ${params.buyerName} placed order ${params.orderNumber}. +${f1Pts} points credited to your balance.`,
          category: 'loyalty',
          linkUrl: '/account?tab=rewards',
        });
      }
      syncUserTierInDb(refRow.referrer_user_id);
    }

    // 3. Recurring F2 Indirect Commission Points (2%–5%, idempotent per order_id)
    const parentF2Id = Number(refRow.parent_f2_user_id || refRow.referrer_parent_id || 0);
    if (
      parentF2Id > 0 &&
      parentF2Id !== Number(refRow.referrer_user_id) &&
      parentF2Id !== Number(params.buyerUserId || 0)
    ) {
      const f2User = db.prepare('SELECT id, tier FROM users WHERE id = ?').get(parentF2Id) as
        | { id: number; tier: string }
        | undefined;
      if (f2User) {
        const activeF1Count = (
          db
            .prepare("SELECT COUNT(*) as c FROM referrals WHERE referrer_user_id = ? AND status IN ('active', 'rewarded')")
            .get(parentF2Id) as { c: number }
        ).c;
        const f2Info = calculateF2CommissionRate(activeF1Count, f2User.tier, policy);
        const f2Pts = Math.floor(((eligible * f2Info.pct) / 100) / vndPerPoint);
        const insF2 = db
          .prepare(`
            INSERT OR IGNORE INTO referral_order_commissions (order_id, referrer_user_id, tier_level, points_awarded, rate_pct, order_amount_vnd)
            VALUES (?, ?, 'f2', ?, ?, ?)
          `)
          .run(params.orderId, parentF2Id, f2Pts, f2Info.pct, eligible);

        if (insF2.changes === 1 && f2Pts > 0) {
          db.prepare(
            'UPDATE referrals SET parent_f2_user_id = COALESCE(parent_f2_user_id, ?), f2_commission_points = COALESCE(f2_commission_points, 0) + ? WHERE id = ?'
          ).run(parentF2Id, f2Pts, refRow.id);
          db.prepare(`
            INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
            VALUES (?, ?, 'earn_available', ?, 'referral_f2', ?, ?, datetime('now', ?))
          `).run(
            parentF2Id,
            params.orderId,
            f2Pts,
            `Hoa hồng F2 (${f2Info.pct}% · ${f2Info.levelVi}) từ đơn ${params.orderNumber} qua nhánh ${refRow.referrer_name}`,
            `F2 indirect commission (${f2Info.pct}% · ${f2Info.levelEn}) from order ${params.orderNumber} via ${refRow.referrer_name}`,
            `+${expDays} days`
          );
          createUserNotification(parentF2Id, {
            titleVi: `Nhận +${f2Pts.toLocaleString('vi-VN')} điểm Hoa hồng F2 (${f2Info.pct}%)!`,
            titleEn: `Earned +${f2Pts.toLocaleString('en-US')} F2 Commission Points (${f2Info.pct}%)!`,
            messageVi: `Nhánh F2 qua ${refRow.referrer_name} vừa phát sinh đơn ${params.orderNumber}. Hệ thống đã cộng +${f2Pts} điểm vào tài khoản của bạn.`,
            messageEn: `Your F2 network via ${refRow.referrer_name} placed order ${params.orderNumber}. +${f2Pts} points credited.`,
            category: 'loyalty',
            linkUrl: '/account?tab=rewards',
          });
          syncUserTierInDb(parentF2Id);
        }
      }
    }
  })();
}

function syncUserTierInDb(userId: number): string {
  const row = db
    .prepare('SELECT id, email, phone, tier FROM users WHERE id = ?')
    .get(userId) as { id: number; email: string; phone: string; tier: string } | undefined;
  if (!row) return 'ROAR Member';
  const pts = getPointsSummary(userId);
  const stats = db
    .prepare(
      "SELECT COALESCE(SUM(total), 0) as spent FROM orders WHERE (user_id = ? OR LOWER(TRIM(customer_email)) = LOWER(TRIM(?))) AND order_status != 'Cancelled'"
    )
    .get(userId, row.email || '') as { spent: number };
  const prevIdx = getTierIndexByName(row.tier);
  const effective = resolveEffectiveMembershipTier({
    currentTierName: row.tier,
    lifetimeSpendVnd: Number(stats?.spent || 0),
    lifetimePoints: pts.available + pts.redeemed,
  }).tier.name;
  const nextIdx = getTierIndexByName(effective);
  if (effective !== row.tier) {
    db.prepare('UPDATE users SET tier = ? WHERE id = ?').run(effective, userId);
    if (nextIdx > prevIdx) {
      const titleVi = `Chúc mừng thăng hạng thành viên: ${effective}!`;
      const alreadySent = db
        .prepare('SELECT id FROM user_notifications WHERE user_id = ? AND title_vi = ? LIMIT 1')
        .get(userId, titleVi);
      if (!alreadySent) {
        createUserNotification(userId, {
          titleVi,
          titleEn: `Tier Upgraded to ${effective}!`,
          messageVi: `Tài khoản của bạn vừa đạt hạng ${effective} với tỷ lệ tích điểm và đặc quyền ưu đãi cao hơn.`,
          messageEn: `Your account has been upgraded to ${effective} with boosted point rewards and member perks.`,
          category: 'loyalty',
          linkUrl: '/account?tab=rewards',
        });
      }
    }
  }
  return effective;
}

function createUserNotification(
  userId: number | null | undefined,
  opts: {
    titleVi: string;
    titleEn: string;
    messageVi: string;
    messageEn: string;
    category: 'order' | 'promo' | 'loyalty' | 'system' | 'event';
    linkUrl?: string;
  }
): void {
  if (!userId) return;
  const recentDup = db
    .prepare(`
      SELECT id FROM user_notifications
      WHERE user_id = ? AND title_vi = ? AND message_vi = ?
        AND created_at >= datetime('now', '-60 seconds')
      LIMIT 1
    `)
    .get(userId, opts.titleVi, opts.messageVi);
  if (recentDup) return;
  db.prepare(`
    INSERT INTO user_notifications (user_id, title_vi, title_en, message_vi, message_en, category, link_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    opts.titleVi,
    opts.titleEn,
    opts.messageVi,
    opts.messageEn,
    opts.category,
    opts.linkUrl || '/account'
  );
}

function requirePermission(...allowedPerms: string[]) {
  return (req: AuthedRequest, res: express.Response, next: express.NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Administrator authentication required' });
      return;
    }
    const dbUser = db
      .prepare('SELECT id, email, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
      .get(req.authUser.userId) as any;
    if (!dbUser || dbUser.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator role required' });
      return;
    }
    const { adminRole, adminPermissions } = resolveEffectiveAdminPermissions(dbUser);
    if (adminRole === 'super_admin') {
      next();
      return;
    }
    const permitted = allowedPerms.some((p) => adminPermissions.includes(p));
    if (!permitted) {
      res.status(403).json({
        error: `Tài khoản quản trị chưa được cấp quyền cho phân hệ (${allowedPerms.join(' / ')}).`,
      });
      return;
    }
    next();
  };
}

function userHasPublishPermission(userId: number): boolean {
  const dbUser = db
    .prepare('SELECT id, email, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
    .get(userId) as any;
  if (!dbUser || dbUser.role !== 'admin') return false;
  const { adminRole, adminPermissions } = resolveEffectiveAdminPermissions(dbUser);
  if (adminRole === 'super_admin') return true;
  return adminPermissions.includes('publish_posts');
}

// ---------- SECURITY HEADERS, FAST PUBLIC MICRO-CACHE, GZIP COMPRESSION & RATE LIMITING ----------
const PUBLIC_CACHEABLE_API_PREFIXES = [
  '/api/site-bootstrap',
  '/api/products',
  '/api/promotions',
  '/api/combos',
  '/api/journal',
  '/api/brewing-handbook',
  '/api/pages/',
];
const publicApiResponseCache = new Map<
  string,
  { expiresAt: number; payload: Buffer; gzipPayload: Buffer | null; contentType: string }
>();
const PUBLIC_API_CACHE_TTL_MS = 20_000;
const PUBLIC_API_CACHE_MAX_ENTRIES = 120;

function isPublicCacheableApiGet(req: express.Request): boolean {
  if (req.method !== 'GET') return false;
  return PUBLIC_CACHEABLE_API_PREFIXES.some(
    (prefix) => req.path === prefix || req.path.startsWith(`${prefix}/`) || (prefix.endsWith('/') && req.path.startsWith(prefix))
  );
}

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');

  // Instantly invalidate public catalog/content micro-cache whenever any API mutation occurs
  if (req.path.startsWith('/api/') && req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    publicApiResponseCache.clear();
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const acceptsGzip = acceptEncoding.includes('gzip');
  const cacheableGet = isPublicCacheableApiGet(req);
  const cacheKey = cacheableGet ? req.originalUrl : '';

  if (cacheableGet) {
    const hit = publicApiResponseCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) {
      res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=120');
      res.setHeader('Content-Type', hit.contentType);
      if (acceptsGzip && hit.gzipPayload) {
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(hit.gzipPayload.length));
        res.end(hit.gzipPayload);
        return;
      }
      res.setHeader('Content-Length', String(hit.payload.length));
      res.end(hit.payload);
      return;
    }
    if (hit) publicApiResponseCache.delete(cacheKey);
  }

  // Zero-dependency fast Gzip compression (level 4) + micro-cache population for public read-only JSON
  if (
    cacheableGet ||
    (acceptsGzip && (req.path.startsWith('/api/') || req.path.endsWith('.xml') || req.path.endsWith('.csv') || req.path.endsWith('.txt')))
  ) {
    const origSend = res.send.bind(res);
    res.send = ((body?: any) => {
      try {
        if (res.headersSent || res.getHeader('Content-Encoding')) {
          return origSend(body);
        }
        const buf =
          Buffer.isBuffer(body)
            ? body
            : typeof body === 'string'
              ? Buffer.from(body, 'utf8')
              : body != null && typeof body === 'object'
                ? Buffer.from(JSON.stringify(body), 'utf8')
                : null;
        if (buf) {
          const isJsonObj = typeof body === 'object' && !Buffer.isBuffer(body);
          if (isJsonObj && !res.getHeader('Content-Type')) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
          }
          const shouldGzip = buf.length >= 2048;
          const gz = shouldGzip ? zlib.gzipSync(buf, { level: 4 }) : null;

          if (cacheableGet && res.statusCode === 200 && buf.length <= 512 * 1024) {
            res.setHeader('Cache-Control', 'public, max-age=20, stale-while-revalidate=120');
            if (publicApiResponseCache.size >= PUBLIC_API_CACHE_MAX_ENTRIES) {
              const firstKey = publicApiResponseCache.keys().next().value;
              if (firstKey) publicApiResponseCache.delete(firstKey);
            }
            publicApiResponseCache.set(cacheKey, {
              expiresAt: Date.now() + PUBLIC_API_CACHE_TTL_MS,
              payload: buf,
              gzipPayload: gz,
              contentType: String(res.getHeader('Content-Type') || 'application/json; charset=utf-8'),
            });
          }

          if (acceptsGzip && gz) {
            res.setHeader('Content-Encoding', 'gzip');
            res.setHeader('Vary', 'Accept-Encoding');
            res.setHeader('Content-Length', String(gz.length));
            return origSend(gz);
          }
        }
      } catch {
        // fallback to uncompressed response
      }
      return origSend(body);
    }) as typeof res.send;
  }
  next();
});

const rateLimitStore = new Map<string, number[]>();
function createSlidingRateLimiter(bucket: string, maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const ip =
      String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown')
        .split(',')[0]
        .trim()
        .slice(0, 64);
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const prev = (rateLimitStore.get(key) || []).filter((ts) => ts > cutoff);
    if (prev.length >= maxRequests) {
      const retrySec = Math.max(5, Math.ceil((prev[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({
        error: `Quá nhiều yêu cầu trong thời gian ngắn. Vui lòng thử lại sau ${retrySec} giây.`,
      });
      return;
    }
    prev.push(now);
    rateLimitStore.set(key, prev);
    if (rateLimitStore.size > 4000) {
      for (const [k, list] of rateLimitStore.entries()) {
        if (!list.length || list[list.length - 1] < cutoff) rateLimitStore.delete(k);
      }
    }
    next();
  };
}

const authRateLimit = createSlidingRateLimiter('auth', 30, 10 * 60 * 1000);
const otpRateLimit = createSlidingRateLimiter('otp', 15, 10 * 60 * 1000);
const aiRateLimit = createSlidingRateLimiter('ai', 35, 10 * 60 * 1000);
app.use('/api/auth/login', authRateLimit);
app.use('/api/auth/register', authRateLimit);
app.use('/api/auth/forgot-password', authRateLimit);
app.use('/api/auth/reset-password', authRateLimit);
app.use('/api/auth/otp', otpRateLimit);
app.use('/api/ai/chat', aiRateLimit);
app.use('/api/barista-vision', aiRateLimit);
app.use('/api/tts', aiRateLimit);

// ---------- SEO ROUTES ----------
app.use('/api', (_req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
});

app.get('/google6f90501de00f7a70.html', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('text/html; charset=utf-8').send('google-site-verification: google6f90501de00f7a70.html');
});

app.get('/robots.txt', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('text/plain; charset=utf-8').send(buildRobotsTxt(baseUrl));
});

app.get('/llms.txt', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('text/plain; charset=utf-8').send(buildLlmsTxt(db, baseUrl));
});

app.get('/sitemap.xml', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const { xml } = buildSitemapXml(db, baseUrl);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.type('application/xml; charset=utf-8').send(xml);
});

app.get('/merchant-feed.xml', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const { xml } = buildMerchantFeedXml(db, baseUrl);
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.type('application/xml; charset=utf-8').send(xml);
});

app.get('/merchant-feed.csv', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const { csv } = buildMerchantFeedCsv(db, baseUrl);
  res.setHeader('Cache-Control', 'public, max-age=1800');
  res.setHeader('Content-Disposition', 'inline; filename="roar-coffee-merchant-feed.csv"');
  res.type('text/csv; charset=utf-8').send(csv);
});

app.get('/api/seo/status', (req, res) => {
  const baseUrl = resolvePublicBaseUrl(req);
  const { stats } = buildSitemapXml(db, baseUrl);
  const feedSummary = buildMerchantFeedXml(db, baseUrl);
  let dbGscCode = '';
  try {
    const row = db
      .prepare("SELECT value FROM site_settings WHERE key = 'google_site_verification' LIMIT 1")
      .get() as { value?: string } | undefined;
    dbGscCode = String(row?.value || '').trim();
  } catch {
    // ignore
  }
  res.json({
    ok: true,
    baseUrl,
    sitemapUrl: `${baseUrl}/sitemap.xml`,
    robotsUrl: `${baseUrl}/robots.txt`,
    llmsUrl: `${baseUrl}/llms.txt`,
    merchantFeedXmlUrl: `${baseUrl}/merchant-feed.xml`,
    merchantFeedCsvUrl: `${baseUrl}/merchant-feed.csv`,
    googleHtmlVerificationUrl: `${baseUrl}/google6f90501de00f7a70.html`,
    merchantFeedCount: feedSummary.count,
    googleSearchConsoleConfigured: true,
    googleMetaVerificationConfigured: Boolean(
      String(process.env.GOOGLE_SITE_VERIFICATION || '').trim() || dbGscCode
    ),
    ...stats,
  });
});

// Ensure users table has birthday column for Automatic Birthday Wax-Seal Gifting
try {
  db.exec("ALTER TABLE users ADD COLUMN birthday TEXT DEFAULT ''");
} catch {
  // Column already exists
}

// ---------- AUTH & IN-APP OTP ROUTES ----------
app.post('/api/auth/otp/request', (req: AuthedRequest, res) => {
  const rawPurpose = String(req.body?.purpose || '').trim() as OtpPurpose;
  const validPurposes: OtpPurpose[] = ['register', 'forgot_password', 'change_password'];
  if (!validPurposes.includes(rawPurpose)) {
    res.status(400).json({ error: 'Mục đích xác minh OTP không hợp lệ.' });
    return;
  }

  const clientIp = String(req.ip || req.headers['x-forwarded-for'] || '').split(',')[0].trim();

  if (rawPurpose === 'change_password') {
    if (!req.authUser) {
      res.status(401).json({ error: 'Vui lòng đăng nhập trước khi yêu cầu mã OTP đổi mật khẩu.' });
      return;
    }
    const userRow = db
      .prepare('SELECT id, email, phone, password_hash FROM users WHERE id = ?')
      .get(req.authUser.userId) as { id: number; email: string; phone?: string; password_hash: string } | undefined;
    if (!userRow) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }
    const currentPassword = req.body?.currentPassword;
    if (currentPassword !== undefined && !verifyPassword(String(currentPassword), userRow.password_hash)) {
      res.status(401).json({ error: 'Mật khẩu hiện tại không chính xác.' });
      return;
    }

    const issued = issueOtpChallenge(db, {
      purpose: 'change_password',
      email: userRow.email,
      phone: userRow.phone || '',
      userId: userRow.id,
      ipAddress: clientIp,
    });
    if (!issued.ok) {
      res.status(issued.status).json({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds });
      return;
    }
    createUserNotification(userRow.id, {
      titleVi: 'Yêu cầu mã OTP đổi mật khẩu',
      titleEn: 'Password Change OTP Requested',
      messageVi: 'Hệ thống vừa phát hành mã OTP 6 số trên ứng dụng (hiệu lực 5 phút) để xác minh đổi mật khẩu tài khoản ROAR của bạn.',
      messageEn: 'A 6-digit in-app OTP (valid for 5 minutes) was issued to verify your ROAR account password change.',
      category: 'system',
      linkUrl: '/account?tab=settings',
    });
    res.json({
      ok: true,
      challengeId: issued.challengeId,
      expiresInSeconds: issued.expiresInSeconds,
      resendCooldownSeconds: issued.resendCooldownSeconds,
      maskedTarget: issued.maskedTarget,
      inAppOtp: {
        code: issued.code,
        channel: 'ROAR App Security Inbox',
        expiresAt: issued.expiresAt,
      },
    });
    return;
  }

  const normalizedEmail = normalizeOtpEmail(req.body?.email || '');
  if (!isValidEmailAddress(normalizedEmail)) {
    res.status(400).json({ error: 'Vui lòng nhập địa chỉ email hợp lệ.' });
    return;
  }

  if (rawPurpose === 'register') {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'Email này đã được đăng ký tài khoản ROAR COFFEE®.' });
      return;
    }
    const issued = issueOtpChallenge(db, {
      purpose: 'register',
      email: normalizedEmail,
      phone: String(req.body?.phone || '').trim(),
      userId: null,
      ipAddress: clientIp,
    });
    if (!issued.ok) {
      res.status(issued.status).json({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds });
      return;
    }
    res.json({
      ok: true,
      challengeId: issued.challengeId,
      expiresInSeconds: issued.expiresInSeconds,
      resendCooldownSeconds: issued.resendCooldownSeconds,
      maskedTarget: issued.maskedTarget,
      inAppOtp: {
        code: issued.code,
        channel: 'ROAR App Security Inbox',
        expiresAt: issued.expiresAt,
      },
    });
    return;
  }

  // forgot_password
  const targetUser = db
    .prepare('SELECT id, email, phone FROM users WHERE email = ?')
    .get(normalizedEmail) as { id: number; email: string; phone?: string } | undefined;
  if (!targetUser) {
    res.status(404).json({ error: 'Email này chưa được đăng ký tài khoản ROAR COFFEE®.' });
    return;
  }
  const issued = issueOtpChallenge(db, {
    purpose: 'forgot_password',
    email: targetUser.email,
    phone: targetUser.phone || '',
    userId: targetUser.id,
    ipAddress: clientIp,
  });
  if (!issued.ok) {
    res.status(issued.status).json({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds });
    return;
  }
  res.json({
    ok: true,
    challengeId: issued.challengeId,
    expiresInSeconds: issued.expiresInSeconds,
    resendCooldownSeconds: issued.resendCooldownSeconds,
    maskedTarget: issued.maskedTarget,
    inAppOtp: {
      code: issued.code,
      channel: 'ROAR App Security Inbox',
      expiresAt: issued.expiresAt,
    },
  });
});

app.post('/api/auth/otp/verify', (req: AuthedRequest, res) => {
  const { challengeId, code, purpose, email } = req.body || {};
  const rawPurpose = String(purpose || '').trim() as OtpPurpose;
  if (!['register', 'forgot_password', 'change_password'].includes(rawPurpose)) {
    res.status(400).json({ error: 'Mục đích xác minh OTP không hợp lệ.' });
    return;
  }
  if (rawPurpose === 'change_password' && !req.authUser) {
    res.status(401).json({ error: 'Vui lòng đăng nhập lại.' });
    return;
  }
  const check = verifyAndConsumeOtpChallenge(db, {
    challengeId: String(challengeId || ''),
    code: String(code || ''),
    purpose: rawPurpose,
    expectedEmail: rawPurpose === 'change_password' ? req.authUser?.email : email ? String(email) : undefined,
    expectedUserId: rawPurpose === 'change_password' ? req.authUser?.userId : undefined,
    consume: false,
  });
  if (!check.ok) {
    res.status(check.status).json({ error: check.error, attemptsRemaining: check.attemptsRemaining });
    return;
  }
  res.json({ ok: true, verified: true, challengeId: check.challengeId });
});

app.post('/api/auth/register', (req, res) => {
  const { email, password, fullName, phone, roleIntent, companyName, referralCode, otpChallengeId, otpCode } = req.body || {};
  if (!email || !password || !fullName) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.' });
    return;
  }
  if (typeof password !== 'string' || password.length < 8) {
    res.status(400).json({ error: 'Mật khẩu phải có tối thiểu 8 ký tự.' });
    return;
  }
  const normalizedEmail = normalizeOtpEmail(email);
  if (!isValidEmailAddress(normalizedEmail)) {
    res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    return;
  }
  const normalizedPhone = String(phone || '').trim().replace(/\s+/g, '');
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ error: 'Email này đã được đăng ký tài khoản.' });
    return;
  }

  // Strictly enforce In-App OTP verification before creating member account
  const otpCheck = verifyAndConsumeOtpChallenge(db, {
    challengeId: String(otpChallengeId || ''),
    code: String(otpCode || ''),
    purpose: 'register',
    expectedEmail: normalizedEmail,
    consume: true,
  });
  if (!otpCheck.ok) {
    res.status(otpCheck.status).json({
      error: otpCheck.error,
      requiresOtp: true,
      attemptsRemaining: otpCheck.attemptsRemaining,
    });
    return;
  }

  const role = roleIntent === 'b2b_partner' ? 'b2b_partner' : 'customer';
  const memberCode = `RC-${role === 'b2b_partner' ? 'B2B' : 'MEM'}-${Math.floor(100000 + Math.random() * 900000)}`;
  const ownRefCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  const cleanRefInput = String(referralCode || '').trim().toUpperCase();
  const rawReferrer = cleanRefInput ? findReferrerByCode(cleanRefInput) : undefined;
  const isSelfReferral =
    rawReferrer &&
    (String(rawReferrer.email || '').trim().toLowerCase() === normalizedEmail ||
      (normalizedPhone.length >= 8 &&
        String(rawReferrer.phone || '').trim().replace(/\s+/g, '') === normalizedPhone));
  const referrerRow = rawReferrer && !isSelfReferral ? rawReferrer : undefined;

  const cleanName = String(fullName).trim();
  const { userId, totalStartPts } = db.transaction(() => {
    const result = db
      .prepare(`
        INSERT INTO users (email, password_hash, full_name, phone, role, member_code, tier, email_verified, verification_token, company_name, referral_code, referred_by_user_id)
        VALUES (?, ?, ?, ?, ?, ?, 'ROAR Member', 1, NULL, ?, ?, ?)
      `)
      .run(
        normalizedEmail,
        hashPassword(password),
        cleanName,
        String(phone || '').trim(),
        role,
        memberCode,
        String(companyName || '').trim(),
        ownRefCode,
        referrerRow ? referrerRow.id : null
      );

    const newUserId = Number(result.lastInsertRowid);
    const baseWelcomePts = 50;
    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
      VALUES (?, NULL, 'earn_available', ?, 'welcome_bonus', ?, ?)
    `).run(
      newUserId,
      baseWelcomePts,
      'Quà chào mừng thành viên mới đăng ký ROAR COFFEE®',
      'Welcome bonus points on ROAR COFFEE® member registration'
    );

    let extraRefPts = 0;
    if (referrerRow) {
      const refResult = linkNewUserReferral({
        referrer: referrerRow,
        refereeUserId: newUserId,
        refereeEmail: normalizedEmail,
        refereeName: cleanName,
        refereePhone: normalizedPhone,
      });
      extraRefPts = refResult.refereeBonusPts;
    }

    const totalPts = baseWelcomePts + extraRefPts;
    createUserNotification(newUserId, {
      titleVi: `Chào mừng ${cleanName} gia nhập ROAR CLUB!`,
      titleEn: `Welcome ${cleanName} to ROAR CLUB!`,
      messageVi: referrerRow
        ? `Bạn nhận ${totalPts} điểm thưởng (50 chào mừng + ${extraRefPts} thưởng lời mời) & mã ROARREF50K giảm ngay 50.000₫ đơn đầu tiên từ ${referrerRow.full_name}!`
        : `Tài khoản thành viên ${memberCode} đã được ghi nhận vào hệ thống kèm ${totalPts} điểm thưởng chào mừng.`,
      messageEn: referrerRow
        ? `You received ${totalPts} points (50 welcome + ${extraRefPts} referral bonus) & voucher ROARREF50K (50,000 VND OFF first order) invited by ${referrerRow.full_name}!`
        : `Your member account (${memberCode}) is registered with ${totalPts} welcome reward points.`,
      category: 'loyalty',
      linkUrl: referrerRow ? '/shop' : '/account?tab=rewards',
    });

    return { userId: newUserId, totalStartPts: totalPts };
  })();

  scheduleSnapshotSync(db);
  const token = signSessionToken({ userId, email: normalizedEmail, role });
  setSessionCookie(req, res, token);

  res.status(201).json({
    token,
    user: {
      id: userId,
      email: normalizedEmail,
      fullName: cleanName,
      phone: String(phone || '').trim(),
      role,
      memberCode,
      referralCode: ownRefCode,
      tier: 'ROAR Member',
      emailVerified: true,
      points: { available: totalStartPts, pending: 0, redeemed: 0, expired: 0, expiringSoon: 0 },
      walletBalanceVnd: 0,
    },
  });
});

const CLOUD_ADMIN_EMAILS = new Set(['roarcoffee.vn@gmail.com', 'taminhnghia.com@gmail.com']);

async function verifyFirebaseAdminIdToken(idToken: string): Promise<{ email: string; uid: string } | null> {
  if (!idToken || idToken.length < 40) return null;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    const apiKey = String(cfg?.apiKey || '').trim();
    if (!apiKey) return null;
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }> };
    const fbUser = data?.users?.[0];
    const verifiedEmail = String(fbUser?.email || '').trim().toLowerCase();
    if (!fbUser?.emailVerified || !CLOUD_ADMIN_EMAILS.has(verifiedEmail)) return null;
    return { email: verifiedEmail, uid: String(fbUser.localId || '') };
  } catch {
    return null;
  }
}

app.post('/api/auth/login', async (req, res) => {
  const { email, password, googleVerified, firebaseIdToken } = req.body || {};
  const normalizedEmail = String(email || '').trim().toLowerCase();

  let user: any = null;
  if (googleVerified && firebaseIdToken) {
    const verified = await verifyFirebaseAdminIdToken(String(firebaseIdToken));
    if (!verified || (normalizedEmail && verified.email !== normalizedEmail)) {
      res.status(401).json({ error: 'Xác thực Google Cloud Admin không hợp lệ hoặc chưa được cấp quyền.' });
      return;
    }
    user = db.prepare('SELECT * FROM users WHERE LOWER(TRIM(email)) = ?').get(verified.email) as any;
    if (!user) {
      res.status(401).json({ error: 'Tài khoản quản trị chưa tồn tại trên hệ thống.' });
      return;
    }
  } else {
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as any;
    if (user && user.role === 'admin' && !String(user.password_hash || '').includes(':')) {
      res.status(401).json({
        code: 'PASSWORD_NOT_SET',
        error:
          'Tài khoản Quản trị viên này chưa được đặt mật khẩu trên hệ thống hiện tại. Vui lòng đăng nhập bằng Google Admin hoặc nhờ Super Admin đặt mật khẩu tại mục Phân quyền Thành viên.',
      });
      return;
    }
    if (!user || !verifyPassword(String(password), user.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
  }

  if (user.totp_enabled) {
    const totpCode = String(req.body?.totpCode || '').trim();
    const backupCode = String(req.body?.backupCode || '').trim();
    if (!totpCode && !backupCode) {
      res.json({ requires2FA: true, email: user.email });
      return;
    }
    let passed2fa = false;
    if (totpCode && verifyTotpCode(String(user.totp_secret || ''), totpCode)) {
      passed2fa = true;
    } else if (backupCode) {
      const targetHash = hashBackupCode(backupCode);
      let hashes: string[] = [];
      try {
        hashes = JSON.parse(user.totp_backup_codes_json || '[]');
      } catch {
        hashes = [];
      }
      const matchIdx = Array.isArray(hashes) ? hashes.indexOf(targetHash) : -1;
      if (matchIdx >= 0) {
        passed2fa = true;
        const nextHashes = hashes.filter((_h, idx) => idx !== matchIdx);
        db.prepare('UPDATE users SET totp_backup_codes_json = ? WHERE id = ?').run(JSON.stringify(nextHashes), user.id);
      }
    }
    if (!passed2fa) {
      res.status(401).json({ error: 'Mã xác thực 2FA hoặc mã dự phòng không hợp lệ.' });
      return;
    }
  }

  const syncedTier = syncUserTierInDb(user.id);
  const token = signSessionToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(req, res, token);
  const rbac = resolveEffectiveAdminPermissions(user);

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone,
      role: user.role,
      adminRole: rbac.adminRole,
      adminPermissions: rbac.adminPermissions,
      memberCode: user.member_code,
      referralCode: user.referral_code || '',
      tier: syncedTier,
      emailVerified: Boolean(user.email_verified),
      totpEnabled: Boolean(user.totp_enabled),
      companyName: user.company_name,
      b2bVerified: Boolean(user.b2b_verified),
      avatarUrl: user.avatar_url || '',
      bio: user.bio || '',
      city: user.city || '',
      birthday: user.birthday || '',
    },
  });
});

app.post('/api/auth/social', (req, res) => {
  const { provider, email, fullName, referralCode } = req.body || {};
  const cleanProvider = String(provider || 'google').toLowerCase();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim() || (normalizedEmail ? normalizedEmail.split('@')[0] : 'ROAR Member');

  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    res.status(400).json({ error: 'Vui lòng cung cấp email tài khoản hợp lệ.' });
    return;
  }

  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as any;
  if (!user) {
    const memberCode = `RC-MEM-${Math.floor(100000 + Math.random() * 900000)}`;
    const ownRefCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const randomPass = crypto.randomBytes(16).toString('hex');
    const cleanRefInput = String(referralCode || '').trim().toUpperCase();
    const rawReferrer = cleanRefInput ? findReferrerByCode(cleanRefInput) : undefined;
    const referrerRow =
      rawReferrer && String(rawReferrer.email || '').trim().toLowerCase() !== normalizedEmail
        ? rawReferrer
        : undefined;

    const newId = db.transaction(() => {
      const result = db
        .prepare(`
          INSERT INTO users (email, password_hash, full_name, phone, role, member_code, tier, email_verified, referral_code, referred_by_user_id)
          VALUES (?, ?, ?, '', 'customer', ?, 'ROAR Member', 1, ?, ?)
        `)
        .run(
          normalizedEmail,
          hashPassword(randomPass),
          cleanName,
          memberCode,
          ownRefCode,
          referrerRow ? referrerRow.id : null
        );
      const insertedId = Number(result.lastInsertRowid);
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
        VALUES (?, NULL, 'earn_available', 50, 'welcome_bonus', ?, ?)
      `).run(
        insertedId,
        `Quà chào mừng đăng ký qua ${cleanProvider.toUpperCase()}`,
        `Welcome bonus via ${cleanProvider.toUpperCase()} sign-in`
      );
      let extraRefPts = 0;
      if (referrerRow) {
        const refRes = linkNewUserReferral({
          referrer: referrerRow,
          refereeUserId: insertedId,
          refereeEmail: normalizedEmail,
          refereeName: cleanName,
        });
        extraRefPts = refRes.refereeBonusPts;
      }
      createUserNotification(insertedId, {
        titleVi: `Chào mừng ${cleanName} gia nhập ROAR COFFEE®`,
        titleEn: `Welcome ${cleanName} to ROAR COFFEE®`,
        messageVi: referrerRow
          ? `Tài khoản liên kết ${cleanProvider.toUpperCase()} đã được kích hoạt kèm ${50 + extraRefPts} điểm thưởng (gồm +${extraRefPts} điểm mời từ ${referrerRow.full_name}) & mã ROARREF50K (-50.000₫).`
          : `Tài khoản liên kết ${cleanProvider.toUpperCase()} đã được kích hoạt kèm 50 điểm thưởng chào mừng.`,
        messageEn: referrerRow
          ? `Your ${cleanProvider.toUpperCase()} account is active with ${50 + extraRefPts} points (incl. +${extraRefPts} referral bonus from ${referrerRow.full_name}) & voucher ROARREF50K.`
          : `Your ${cleanProvider.toUpperCase()} account is active with 50 welcome reward points.`,
        category: 'loyalty',
        linkUrl: '/account?tab=rewards',
      });
      return insertedId;
    })();
    scheduleSnapshotSync(db);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(newId) as any;
  } else if (!user.referral_code) {
    const ownRefCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(ownRefCode, user.id);
    user.referral_code = ownRefCode;
  }

  const syncedTier = syncUserTierInDb(user.id);
  const token = signSessionToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(req, res, token);
  const rbac = resolveEffectiveAdminPermissions(user);

  res.json({
    ok: true,
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone,
      role: user.role,
      adminRole: rbac.adminRole,
      adminPermissions: rbac.adminPermissions,
      memberCode: user.member_code,
      referralCode: user.referral_code || '',
      tier: syncedTier,
      emailVerified: Boolean(user.email_verified),
      companyName: user.company_name,
      b2bVerified: Boolean(user.b2b_verified),
      avatarUrl: user.avatar_url || '',
      bio: user.bio || '',
      city: user.city || '',
      birthday: user.birthday || '',
      points: getPointsSummary(user.id),
      walletBalanceVnd: Number(user.wallet_balance_vnd || 0),
    },
  });
});

// Sliding-window rate limit for Studio Neural TTS endpoint (60 chunk syntheses / minute / IP)
const ttsRateWindowMs = 60_000;
const ttsRateMaxPerWindow = 60;
const ttsRateBuckets = new Map<string, number[]>();

app.post('/api/barista-vision', async (req, res) => {
  const imageBase64Raw = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
  const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'image/jpeg';
  const focusMode = (['espresso_puck', 'crema_cup', 'v60_phin_bed', 'grind_beans'].includes(req.body?.focusMode)
    ? req.body.focusMode
    : 'espresso_puck') as 'espresso_puck' | 'crema_cup' | 'v60_phin_bed' | 'grind_beans';
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.slice(0, 300) : '';
  const lang = req.body?.lang === 'en' ? 'en' : 'vi';

  const cleanBase64 = imageBase64Raw.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
  if (!cleanBase64 || cleanBase64.length < 120) {
    res.status(400).json({ error: 'Vui lòng tải lên hoặc chụp ảnh pha chế rõ nét.', code: 'INVALID_IMAGE' });
    return;
  }
  if (cleanBase64.length > 4_500_000) {
    res.status(413).json({ error: 'Ảnh quá lớn, vui lòng chọn ảnh dưới 3MB.', code: 'IMAGE_TOO_LARGE' });
    return;
  }

  try {
    const diagnosis = await analyzeBaristaBrewPhoto({
      imageBase64: cleanBase64,
      mimeType,
      focusMode,
      notes,
      lang,
    });
    res.json({ ok: true, diagnosis });
  } catch (err: any) {
    const status = err instanceof GeminiTranslationError ? err.status : 500;
    const message =
      err instanceof GeminiTranslationError
        ? err.message
        : 'Không thể phân tích hình ảnh lúc này, vui lòng thử lại sau vài giây.';
    res.status(status).json({ error: message, code: err?.code || 'VISION_FAILED' });
  }
});

app.post('/api/tts', async (req, res) => {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
    .split(',')[0]
    .trim();
  const now = Date.now();
  const recent = (ttsRateBuckets.get(ip) || []).filter((ts) => now - ts < ttsRateWindowMs);
  if (recent.length >= ttsRateMaxPerWindow) {
    res.status(429).json({
      error: 'Bạn đang gửi yêu cầu đọc audio quá nhanh, vui lòng thử lại sau vài giây.',
      code: 'RATE_LIMITED',
    });
    return;
  }
  recent.push(now);
  ttsRateBuckets.set(ip, recent);
  if (ttsRateBuckets.size > 500) {
    for (const [k, v] of ttsRateBuckets.entries()) {
      if (v.length === 0 || now - v[v.length - 1] > ttsRateWindowMs) {
        ttsRateBuckets.delete(k);
      }
    }
  }

  const rawText = typeof req.body?.text === 'string' ? req.body.text : '';
  // Strip control characters and enforce strict max length per chunk
  const cleanText = rawText.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleanText || cleanText.length < 2) {
    res.status(400).json({ error: 'Nội dung cần đọc không hợp lệ.', code: 'INVALID_TEXT' });
    return;
  }
  if (cleanText.length > 1800) {
    res.status(400).json({ error: 'Đoạn văn bản vượt quá độ dài cho phép (tối đa 1800 ký tự).', code: 'TEXT_TOO_LONG' });
    return;
  }

  const requestedLang =
    req.body?.lang === 'en' ? 'en' : req.body?.lang === 'vi' ? 'vi' : 'auto';
  const forceLang = Boolean(req.body?.forceLang);
  const resolvedLang = resolveTtsLanguage(cleanText, requestedLang, forceLang);
  const rawVoiceId = String(req.body?.voiceId || req.body?.voice || 'kore_north');
  const voiceId: StudioTtsVoiceId = Object.prototype.hasOwnProperty.call(STUDIO_TTS_VOICES, rawVoiceId)
    ? (rawVoiceId as StudioTtsVoiceId)
    : 'kore_north';

  const cacheKey = crypto
    .createHash('sha256')
    .update(`v2|${resolvedLang}|${voiceId}|${cleanText}`)
    .digest('hex');

  try {
    const { audioBuffer, contentType, provider, cacheHit } = await synthesizeArticleSpeech({
      text: cleanText,
      voiceId,
      lang: resolvedLang,
      cacheKey,
    });
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', String(audioBuffer.length));
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.setHeader('X-TTS-Cache', cacheHit ? 'HIT' : 'MISS');
    res.setHeader('X-TTS-Provider', provider);
    res.setHeader('X-TTS-Detected-Lang', resolvedLang);
    res.setHeader('Access-Control-Expose-Headers', 'X-TTS-Provider, X-TTS-Detected-Lang, X-TTS-Cache');
    res.status(200).send(audioBuffer);
  } catch (err: any) {
    const status = err instanceof GeminiTranslationError ? err.status : 502;
    const code = err instanceof GeminiTranslationError ? err.code : 'TTS_ERROR';
    if (status === 429 || status === 503) {
      res.setHeader('Retry-After', '3');
    }
    res.status(status).json({
      error: err?.message || 'Không thể khởi tạo giọng đọc studio lúc này.',
      code,
    });
  }
});

app.post('/api/ai/chat', async (req: AuthedRequest, res) => {
  const { message, history = [], lang = 'vi', currentPath = '/' } = req.body || {};
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  const normalizedLang: 'vi' | 'en' = lang === 'en' ? 'en' : 'vi';
  const cleanPath = String(currentPath || '/');
  const erpSnapshot = getErpBusinessSnapshotForAi();
  const siteCtx = buildComprehensiveSiteContext(db, cleanMsg, cleanPath, erpSnapshot);

  // Build concise personalized context: active viewed product + logged-in member's tier & recent orders
  const personalBlocks: string[] = [];
  const productSlugMatch = /\/product\/([^/?#]+)/i.exec(cleanPath);
  if (productSlugMatch?.[1]) {
    const activeSlug = decodeURIComponent(productSlugMatch[1]).trim();
    const activeProd = siteCtx.allProducts.find((p) => p.slug === activeSlug);
    if (activeProd) {
      let tierSummary = `${Number(activeProd.price_vnd || 0).toLocaleString('vi-VN')}₫`;
      try {
        const tiers = JSON.parse(activeProd.pricing_tiers_json || '[]');
        if (Array.isArray(tiers) && tiers.length > 0) {
          tierSummary = tiers.map((t: any) => `${t.labelVi}=${Number(t.priceVnd).toLocaleString('vi-VN')}₫/kg`).join(', ');
        }
      } catch {
        // ignore
      }
      personalBlocks.push(
        `=== ACTIVE PRODUCT USER IS CURRENTLY VIEWING ===\n` +
          `Name: ${activeProd.name_vi} (${activeProd.name_en}) | slug="${activeProd.slug}" | SKU: ${activeProd.sku} | Price: ${tierSummary} | Stock: ${activeProd.inventory} | Notes: ${activeProd.tasting_notes_vi || activeProd.roast_profile_vi || activeProd.subtitle_vi || ''}`
      );
    }
  }

  if (req.authUser?.userId) {
    try {
      const u = db
        .prepare('SELECT full_name, member_code, tier, wallet_balance_vnd FROM users WHERE id = ?')
        .get(req.authUser.userId) as
        | { full_name?: string; member_code?: string; tier?: string; wallet_balance_vnd?: number }
        | undefined;
      if (u) {
        const recentOrders = db
          .prepare(
            `SELECT order_number, order_status, payment_status, total, created_at
             FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 2`
          )
          .all(req.authUser.userId) as Array<{
          order_number: string;
          order_status: string;
          payment_status: string;
          total: number;
          created_at: string;
        }>;
        const orderLines = recentOrders.length
          ? recentOrders
              .map(
                (o) =>
                  `${o.order_number} (${o.order_status}/${o.payment_status}, ${Number(o.total || 0).toLocaleString('vi-VN')}₫, ngày ${String(o.created_at || '').slice(0, 10)})`
              )
              .join('; ')
          : 'Chưa có đơn hàng trước đó';
        personalBlocks.push(
          `=== LOGGED-IN MEMBER PROFILE ===\n` +
            `Name: ${u.full_name || 'Thành viên ROAR'} | Member Code: ${u.member_code || '-'} | Tier: ${u.tier || 'Bronze'} | Recent orders: ${orderLines}`
        );
      }
    } catch {
      // ignore non-critical profile lookup error
    }
  }

  const enrichedContext =
    personalBlocks.length > 0 ? `${personalBlocks.join('\n\n')}\n\n${siteCtx.contextText}` : siteCtx.contextText;

  const hydrateProductCard = (p: any) => ({
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    sub_category: p.sub_category || '',
    category: p.category,
    name_vi: p.name_vi,
    name_en: p.name_en,
    price_vnd: p.price_vnd,
    price_usd: p.price_usd,
    image_key: p.image_key,
    tasting_notes_vi: p.tasting_notes_vi || '',
    tasting_notes_en: p.tasting_notes_en || '',
    pricing_tiers: JSON.parse(p.pricing_tiers_json || '[]'),
    variants: JSON.parse(p.variants_json || '[]'),
    to: `/product/${p.slug}`,
  });

  try {
    const aiResult = await chatWithRoarBarista({
      message: cleanMsg,
      history: Array.isArray(history) ? history : [],
      lang: normalizedLang,
      catalogSummary: enrichedContext,
      currentPath: cleanPath,
    });

    const recommendedProducts = aiResult.recommendedSlugs
      .map((slug) => siteCtx.allProducts.find((p) => p.slug === slug))
      .filter(Boolean)
      .slice(0, 4)
      .map(hydrateProductCard);

    res.json({
      ok: true,
      reply: aiResult.reply,
      recommendedProducts,
      quickLinks: aiResult.quickLinks,
      followUpPrompts: aiResult.followUpPrompts || [],
    });
  } catch (err: any) {
    console.error('[ROAR AI Chat Error]', err?.status || '', err?.message || err);
    const isEn = normalizedLang === 'en';
    res.status(503).json({
      ok: false,
      reply: isEn
        ? 'Sorry, ROAR AI is briefly overloaded right now. Please try sending your message again in a few seconds, or chat with our Live Support team!'
        : 'Xin lỗi bạn, ROAR AI đang tạm quá tải trong giây lát. Bạn vui lòng bấm gửi lại sau vài giây hoặc chuyển sang tab Chat CSKH Trực Tiếp nhé!',
      recommendedProducts: [],
      quickLinks: [{ label: isEn ? 'Browse Shop' : 'Xem sản phẩm', to: '/shop' }],
      followUpPrompts: [],
    });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const https = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    path: '/',
    sameSite: https ? 'none' : 'lax',
    secure: https,
  });
  res.json({ ok: true });
});

app.post('/api/auth/verify-email', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE users SET email_verified = 1, verification_token = NULL WHERE id = ?').run(req.authUser!.userId);
  res.json({ ok: true, emailVerified: true });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body || {};
  const normalizedEmail = normalizeOtpEmail(email || '');
  if (!isValidEmailAddress(normalizedEmail)) {
    res.status(400).json({ error: 'Vui lòng nhập địa chỉ email hợp lệ.' });
    return;
  }
  const user = db.prepare('SELECT id, email, phone FROM users WHERE email = ?').get(normalizedEmail) as
    | { id: number; email: string; phone?: string }
    | undefined;
  if (!user) {
    res.status(404).json({ error: 'Email này chưa được đăng ký tài khoản ROAR COFFEE®.' });
    return;
  }
  const clientIp = String(req.ip || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  const issued = issueOtpChallenge(db, {
    purpose: 'forgot_password',
    email: user.email,
    phone: user.phone || '',
    userId: user.id,
    ipAddress: clientIp,
  });
  if (!issued.ok) {
    res.status(issued.status).json({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds });
    return;
  }
  res.json({
    ok: true,
    challengeId: issued.challengeId,
    expiresInSeconds: issued.expiresInSeconds,
    resendCooldownSeconds: issued.resendCooldownSeconds,
    maskedTarget: issued.maskedTarget,
    inAppOtp: {
      code: issued.code,
      channel: 'ROAR App Security Inbox',
      expiresAt: issued.expiresAt,
    },
    message: 'Mã OTP khôi phục mật khẩu 6 chữ số đã được phát hành trên ứng dụng ROAR.',
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { email, token, otpChallengeId, otpCode, newPassword } = req.body || {};
  const normalizedEmail = normalizeOtpEmail(email || '');
  if (!isValidEmailAddress(normalizedEmail) || !newPassword || String(newPassword).length < 8) {
    res.status(400).json({ error: 'Vui lòng nhập email hợp lệ, mã OTP 6 số và mật khẩu mới tối thiểu 8 ký tự.' });
    return;
  }
  const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(normalizedEmail) as
    | { id: number; email: string }
    | undefined;
  if (!user) {
    res.status(400).json({ error: 'Mã OTP không hợp lệ hoặc đã hết hạn.' });
    return;
  }

  const otpCheck = verifyAndConsumeOtpChallenge(db, {
    challengeId: String(otpChallengeId || ''),
    code: String(otpCode || token || ''),
    purpose: 'forgot_password',
    expectedEmail: normalizedEmail,
    expectedUserId: user.id,
    consume: true,
  });
  if (!otpCheck.ok) {
    res.status(otpCheck.status).json({ error: otpCheck.error, attemptsRemaining: otpCheck.attemptsRemaining });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?').run(
    hashPassword(String(newPassword)),
    user.id
  );
  createUserNotification(user.id, {
    titleVi: 'Đặt lại mật khẩu thành công qua OTP',
    titleEn: 'Password Reset Verified via OTP',
    messageVi: 'Mật khẩu tài khoản ROAR COFFEE® của bạn vừa được đặt lại sau khi xác minh OTP 6 chữ số.',
    messageEn: 'Your ROAR COFFEE® account password was successfully reset using a 6-digit OTP.',
    category: 'system',
    linkUrl: '/account?tab=settings',
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req: AuthedRequest, res) => {
  if (!req.authUser) {
    res.json({ user: null });
    return;
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser.userId) as any;
  if (!user) {
    res.json({ user: null });
    return;
  }
  if (!user.referral_code) {
    const newRef = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(newRef, user.id);
    user.referral_code = newRef;
  }
  const syncedTier = syncUserTierInDb(user.id);
  const points = getPointsSummary(user.id);
  const unreadNotifications = (
    db.prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ? AND is_read = 0').get(user.id) as { c: number }
  ).c;
  const rbac = resolveEffectiveAdminPermissions(user);
  res.json({
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone,
      role: user.role,
      adminRole: rbac.adminRole,
      adminPermissions: rbac.adminPermissions,
      memberCode: user.member_code,
      referralCode: user.referral_code || '',
      tier: syncedTier,
      emailVerified: Boolean(user.email_verified),
      totpEnabled: Boolean(user.totp_enabled),
      addresses: JSON.parse(user.addresses_json || '[]'),
      notificationPrefs: JSON.parse(user.notification_prefs_json || '{}'),
      privacyPrefs: JSON.parse(user.privacy_prefs_json || '{}'),
      deletionRequested: Boolean(user.deletion_requested),
      companyName: user.company_name,
      b2bVerified: Boolean(user.b2b_verified),
      avatarUrl: user.avatar_url || '',
      bio: user.bio || '',
      city: user.city || '',
      birthday: user.birthday || '',
      points,
      walletBalanceVnd: Number(user.wallet_balance_vnd || 0),
      unreadNotifications,
    },
  });
});

const WALLET_TOPUP_PACKAGES = [
  { amountVnd: 100000, bonusPct: 10, labelVi: 'Gói Khởi Động · Tặng +10%', labelEn: 'Starter Pack · +10% Bonus' },
  { amountVnd: 500000, bonusPct: 15, labelVi: 'Gói Thành Viên · Tặng +15%', labelEn: 'Member Pack · +15% Bonus' },
  { amountVnd: 1000000, bonusPct: 20, labelVi: 'Gói Vàng (Gold) · Tặng +20%', labelEn: 'Gold Pack · +20% Bonus' },
  { amountVnd: 2000000, bonusPct: 30, labelVi: 'Gói Reserve VIP · Tặng +30%', labelEn: 'Reserve VIP · +30% Bonus' },
];

function resolveWalletBonusPct(amountVnd: number): number {
  if (amountVnd >= 2000000) return 30;
  if (amountVnd >= 1000000) return 20;
  if (amountVnd >= 500000) return 15;
  return 10;
}

app.get('/api/wallet', requireAuth, (req: AuthedRequest, res) => {
  const user = db.prepare('SELECT id, full_name, member_code, tier, wallet_balance_vnd FROM users WHERE id = ?').get(req.authUser!.userId) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const syncedTier = syncUserTierInDb(user.id);
  const points = getPointsSummary(user.id);
  const transactions = db
    .prepare('SELECT * FROM wallet_transactions WHERE user_id = ? ORDER BY id DESC LIMIT 40')
    .all(user.id);
  const topupRequests = db
    .prepare('SELECT * FROM wallet_topup_requests WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(user.id);
  const withdrawRequests = db
    .prepare('SELECT * FROM wallet_withdraw_requests WHERE user_id = ? ORDER BY id DESC LIMIT 20')
    .all(user.id);
  res.json({
    walletBalanceVnd: Number(user.wallet_balance_vnd || 0),
    points,
    tier: syncedTier,
    memberCode: user.member_code,
    approvalMode: getWalletApprovalMode(),
    packages: WALLET_TOPUP_PACKAGES.map((p) => {
      const bonusVnd = Math.round((p.amountVnd * p.bonusPct) / 100);
      return {
        ...p,
        bonusVnd,
        totalCreditVnd: p.amountVnd + bonusVnd,
        bonusPoints: Math.floor((p.amountVnd + bonusVnd) / 10000),
      };
    }),
    transactions,
    topupRequests,
    withdrawRequests,
  });
});

function getWalletApprovalMode(): 'manual' | 'auto' {
  const row = db.prepare(`SELECT value FROM site_settings WHERE key = 'wallet_approval_mode'`).get() as any;
  return row?.value === 'auto' ? 'auto' : 'manual';
}

app.post('/api/wallet/topup', requireAuth, (req: AuthedRequest, res) => {
  const amountVnd = Math.floor(Number(req.body?.amountVnd || 0));
  if (!Number.isFinite(amountVnd) || amountVnd < 50000) {
    res.status(400).json({ error: 'Số tiền nạp tối thiểu là 50.000₫' });
    return;
  }
  if (amountVnd > 500_000_000) {
    res.status(400).json({ error: 'Số tiền nạp mỗi lần tối đa 500.000.000₫. Vui lòng liên hệ B2B để nạp hạn mức lớn hơn.' });
    return;
  }
  const bonusPct = resolveWalletBonusPct(amountVnd);
  const bonusVnd = Math.round((amountVnd * bonusPct) / 100);
  const totalCreditVnd = amountVnd + bonusVnd;
  const pointsDelta = Math.floor(totalCreditVnd / 10000);
  const refCode = String(req.body?.referenceCode || `TOPUP-${Date.now().toString(36).toUpperCase()}`)
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 64) || `TOPUP-${Date.now().toString(36).toUpperCase()}`;
  const approvalMode = getWalletApprovalMode();

  if (approvalMode === 'manual') {
    const ins = db
      .prepare(`
        INSERT INTO wallet_topup_requests (user_id, amount_vnd, bonus_pct, bonus_vnd, total_credit_vnd, points_delta, reference_code, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
      `)
      .run(req.authUser!.userId, amountVnd, bonusPct, bonusVnd, totalCreditVnd, pointsDelta, refCode);

    // Notify member that top-up request is pending company bank verification
    createUserNotification(req.authUser!.userId, {
      category: 'loyalty',
      titleVi: `Đã tiếp nhận yêu cầu nạp Ví ROAR (${refCode})`,
      titleEn: `ROAR Wallet top-up request received (${refCode})`,
      messageVi: `Yêu cầu nạp ${amountVnd.toLocaleString('vi-VN')}₫ (+${bonusPct}% thưởng = ${totalCreditVnd.toLocaleString('vi-VN')}₫) đang chờ kế toán ROAR xác nhận chuyển khoản.`,
      messageEn: `Your ${amountVnd.toLocaleString('en-US')} VND top-up request (+${bonusPct}% bonus) is pending bank transfer verification.`,
      linkUrl: '/account?tab=wallet',
    });

    void dispatchOperationalAlert(db, {
      eventType: 'wallet_topup',
      title: `Yêu cầu Nạp Ví ROAR mới (${refCode})`,
      message: `${req.authUser!.email} yêu cầu nạp ${amountVnd.toLocaleString('vi-VN')}₫ (tổng cộng ${totalCreditVnd.toLocaleString('vi-VN')}₫ sau thưởng +${bonusPct}%).`,
      meta: { referenceCode: refCode, amountVnd, totalCreditVnd },
    });

    const currentUserRow = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(req.authUser!.userId) as any;
    scheduleSnapshotSync(db);
    res.json({
      ok: true,
      status: 'pending',
      approvalMode: 'manual',
      requestId: Number(ins.lastInsertRowid),
      referenceCode: refCode,
      amountVnd,
      bonusPct,
      bonusVnd,
      totalCreditVnd,
      pointsDelta,
      walletBalanceVnd: Number(currentUserRow?.wallet_balance_vnd || 0),
    });
    return;
  }

  // Auto approval mode (transactional)
  db.transaction(() => {
    db.prepare(`
      INSERT INTO wallet_topup_requests (user_id, amount_vnd, bonus_pct, bonus_vnd, total_credit_vnd, points_delta, reference_code, status, reviewed_at, admin_note)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', datetime('now'), 'Tự động duyệt')
    `).run(req.authUser!.userId, amountVnd, bonusPct, bonusVnd, totalCreditVnd, pointsDelta, refCode);

    db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(
      totalCreditVnd,
      req.authUser!.userId
    );

    db.prepare(`
      INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
      VALUES (?, 'topup', ?, ?, ?, ?, ?, ?)
    `).run(
      req.authUser!.userId,
      amountVnd,
      bonusVnd,
      bonusPct,
      pointsDelta,
      `Nạp ví ${amountVnd.toLocaleString('vi-VN')}₫ + Thưởng ${bonusPct}% (${bonusVnd.toLocaleString('vi-VN')}₫)`,
      refCode
    );

    if (pointsDelta > 0) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
        VALUES (?, NULL, 'earn_available', ?, 'wallet_topup', ?, ?, datetime('now', '+365 days'))
      `).run(
        req.authUser!.userId,
        pointsDelta,
        `Tích điểm thưởng khi nạp Ví ROAR (${refCode})`,
        `Reward points earned from ROAR Wallet top-up (${refCode})`
      );
    }

    createUserNotification(req.authUser!.userId, {
      category: 'loyalty',
      titleVi: `Nạp Ví ROAR thành công +${totalCreditVnd.toLocaleString('vi-VN')}₫`,
      titleEn: `ROAR Wallet top-up approved +${totalCreditVnd.toLocaleString('en-US')} VND`,
      messageVi: `Tài khoản công ty đã ghi nhận khoản nạp ${amountVnd.toLocaleString('vi-VN')}₫ (+${bonusPct}% thưởng) và cộng +${pointsDelta} điểm thưởng.`,
      messageEn: `Your top-up of ${amountVnd.toLocaleString('en-US')} VND (+${bonusPct}% bonus) has been credited with +${pointsDelta} pts.`,
      linkUrl: '/account?tab=wallet',
    });
  })();

  syncUserTierInDb(req.authUser!.userId);
  scheduleSnapshotSync(db);
  const updatedUser = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(req.authUser!.userId) as any;
  res.json({
    ok: true,
    status: 'approved',
    approvalMode: 'auto',
    referenceCode: refCode,
    amountVnd,
    bonusPct,
    bonusVnd,
    totalCreditVnd,
    pointsDelta,
    walletBalanceVnd: Number(updatedUser?.wallet_balance_vnd || 0),
  });
});

app.post('/api/wallet/withdraw', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const amountVnd = Math.floor(Number(req.body?.amountVnd || 0));
  const bankName = String(req.body?.bankName || '').trim().slice(0, 80);
  const bankAccountNumber = String(req.body?.bankAccountNumber || '').trim().replace(/\s+/g, '').slice(0, 40);
  const bankAccountName = String(req.body?.bankAccountName || '').trim().toUpperCase().slice(0, 100);
  const note = String(req.body?.note || '').trim().slice(0, 200);

  if (!Number.isFinite(amountVnd) || amountVnd < 100000) {
    res.status(400).json({ error: 'Số tiền rút tối thiểu là 100.000₫.' });
    return;
  }
  if (amountVnd > 200_000_000) {
    res.status(400).json({ error: 'Hạn mức rút mỗi lần tối đa 200.000.000₫.' });
    return;
  }
  if (!bankName || bankAccountNumber.length < 6 || !bankAccountName) {
    res.status(400).json({ error: 'Vui lòng điền đầy đủ Ngân hàng, Số tài khoản và Tên chủ tài khoản.' });
    return;
  }

  const refCode = `WDR-${Date.now().toString(36).toUpperCase()}`;

  try {
    const out = db.transaction(() => {
      const deduct = db
        .prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd - ? WHERE id = ? AND wallet_balance_vnd >= ?')
        .run(amountVnd, userId, amountVnd);
      if (deduct.changes !== 1) {
        throw Object.assign(new Error('Số dư Ví ROAR không đủ để thực hiện yêu cầu rút tiền này.'), { status: 400 });
      }

      const insReq = db
        .prepare(`
          INSERT INTO wallet_withdraw_requests (
            user_id, amount_vnd, bank_name, bank_account_number, bank_account_name, note, reference_code, status
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        `)
        .run(userId, amountVnd, bankName, bankAccountNumber, bankAccountName, note, refCode);

      db.prepare(`
        INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
        VALUES (?, 'spend', ?, 0, 0, 0, ?, ?)
      `).run(
        userId,
        amountVnd,
        `Yêu cầu rút Ví về ${bankName} (${bankAccountNumber} · ${bankAccountName})`,
        refCode
      );

      createUserNotification(userId, {
        category: 'loyalty',
        titleVi: `Đã gửi yêu cầu rút ${amountVnd.toLocaleString('vi-VN')}₫ (${refCode})`,
        titleEn: `Withdrawal request submitted for ${amountVnd.toLocaleString('en-US')} VND (${refCode})`,
        messageVi: `Số tiền ${amountVnd.toLocaleString('vi-VN')}₫ đã được tạm giữ từ Ví ROAR để kế toán chuyển khoản về ${bankName} - ${bankAccountNumber}. Nếu từ chối, tiền sẽ hoàn lại Ví ngay lập tức.`,
        messageEn: `${amountVnd.toLocaleString('en-US')} VND is held for payout to ${bankName} - ${bankAccountNumber}.`,
        linkUrl: '/account?tab=wallet',
      });

      const updatedUser = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(userId) as any;
      return {
        requestId: Number(insReq.lastInsertRowid),
        walletBalanceVnd: Number(updatedUser?.wallet_balance_vnd || 0),
      };
    })();

    void dispatchOperationalAlert(db, {
      eventType: 'wallet_withdraw',
      title: `Yêu cầu Rút Ví ROAR mới (${refCode})`,
      message: `${req.authUser!.email} yêu cầu rút ${amountVnd.toLocaleString('vi-VN')}₫ về ${bankName} (${bankAccountNumber} · ${bankAccountName}).`,
      meta: { referenceCode: refCode, amountVnd, bankName, bankAccountNumber },
    });

    scheduleSnapshotSync(db);
    res.json({
      ok: true,
      status: 'pending',
      requestId: out.requestId,
      referenceCode: refCode,
      amountVnd,
      walletBalanceVnd: out.walletBalanceVnd,
    });
  } catch (err: any) {
    res.status(err?.status || 400).json({ error: err?.message || 'Không thể gửi yêu cầu rút tiền lúc này.' });
  }
});

app.post('/api/wallet/convert-points', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const requestedRaw = req.body?.points;
  const refCode = `PTS2WAL-${Date.now().toString(36).toUpperCase()}`;

  try {
    const result = db.transaction(() => {
      const ptsSummary = getPointsSummary(userId);
      const availablePts = Math.max(0, Math.floor(Number(ptsSummary.available || 0)));
      const hasExplicitRequest = requestedRaw !== undefined && requestedRaw !== null && requestedRaw !== '';
      const requestedPts = hasExplicitRequest ? Math.floor(Number(requestedRaw)) : availablePts;
      if (hasExplicitRequest && (!Number.isFinite(requestedPts) || requestedPts < 10)) {
        throw Object.assign(new Error('Cần tối thiểu 10 Điểm ROAR (1.000₫) để quy đổi vào Ví ROAR.'), { status: 400 });
      }
      if (hasExplicitRequest && requestedPts > availablePts) {
        throw Object.assign(
          new Error(`Số Điểm ROAR khả dụng không đủ (hiện có ${availablePts.toLocaleString('vi-VN')} điểm).`),
          { status: 400 }
        );
      }
      const pointsToConvert = hasExplicitRequest ? requestedPts : availablePts;

      if (pointsToConvert < 10) {
        throw Object.assign(new Error('Cần tối thiểu 10 Điểm ROAR (1.000₫) để quy đổi vào Ví ROAR.'), { status: 400 });
      }

      const creditVnd = pointsToConvert * 100;
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
        VALUES (?, NULL, 'redeem', ?, ?, ?)
      `).run(
        userId,
        -pointsToConvert,
        `Quy đổi ${pointsToConvert.toLocaleString('vi-VN')} Điểm ROAR vào Ví ROAR (+${creditVnd.toLocaleString('vi-VN')}₫)`,
        `Converted ${pointsToConvert.toLocaleString('en-US')} ROAR Points into ROAR Wallet (+${creditVnd.toLocaleString('en-US')} VND)`
      );

      db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(creditVnd, userId);

      db.prepare(`
        INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
        VALUES (?, 'topup', ?, 0, 0, ?, ?, ?)
      `).run(
        userId,
        creditVnd,
        -pointsToConvert,
        `Quy đổi ${pointsToConvert.toLocaleString('vi-VN')} Điểm ROAR → +${creditVnd.toLocaleString('vi-VN')}₫ vào Ví ROAR thống nhất`,
        refCode
      );

      createUserNotification(userId, {
        category: 'loyalty',
        titleVi: `Quy đổi Điểm → Ví ROAR thành công (+${creditVnd.toLocaleString('vi-VN')}₫)`,
        titleEn: `ROAR Points Converted to Wallet (+${creditVnd.toLocaleString('en-US')} VND)`,
        messageVi: `Đã hợp nhất ${pointsToConvert.toLocaleString('vi-VN')} điểm vào số dư Ví ROAR để thanh toán đơn hàng.`,
        messageEn: `Merged ${pointsToConvert.toLocaleString('en-US')} points into your unified ROAR Wallet balance.`,
        linkUrl: '/account?tab=wallet',
      });

      const updatedUser = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(userId) as any;
      const nextPoints = getPointsSummary(userId);
      return {
        pointsToConvert,
        creditVnd,
        walletBalanceVnd: Number(updatedUser?.wallet_balance_vnd || 0),
        remainingPoints: Number(nextPoints.available || 0),
      };
    })();

    scheduleSnapshotSync(db);
    res.json({
      ok: true,
      convertedPoints: result.pointsToConvert,
      pointsConverted: result.pointsToConvert,
      creditedVnd: result.creditVnd,
      walletBalanceVnd: result.walletBalanceVnd,
      remainingPoints: result.remainingPoints,
      referenceCode: refCode,
    });
  } catch (err: any) {
    res.status(err?.status || 400).json({ error: err?.message || 'Không thể quy đổi điểm lúc này.' });
  }
});

app.get('/api/admin/wallet/requests', requirePermission('customers', 'promotions', 'orders'), (_req, res) => {
  const requests = db
    .prepare(`
      SELECT r.*, u.full_name, u.email, u.member_code
      FROM wallet_topup_requests r
      LEFT JOIN users u ON u.id = r.user_id
      ORDER BY CASE WHEN r.status = 'pending' THEN 0 ELSE 1 END, r.id DESC
      LIMIT 100
    `)
    .all();
  res.json({
    approvalMode: getWalletApprovalMode(),
    requests,
  });
});

app.patch('/api/admin/wallet/approval-mode', requirePermission('customers', 'promotions', 'orders'), (req: AuthedRequest, res) => {
  const mode = req.body?.mode === 'auto' ? 'auto' : 'manual';
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('wallet_approval_mode', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(mode);
  res.json({ ok: true, approvalMode: mode });
});

app.post('/api/admin/wallet/requests/:id/approve', requirePermission('customers', 'promotions', 'orders'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM wallet_topup_requests WHERE id = ?').get(id) as any;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy yêu cầu nạp tiền.' });
    return;
  }
  if (row.status !== 'pending') {
    res.status(400).json({ error: 'Yêu cầu này đã được xử lý trước đó.' });
    return;
  }
  const adminNote = String(req.body?.adminNote || 'Công ty đã xác nhận nhận tiền chuyển khoản').trim();

  db.transaction(() => {
    const updatedReq = db.prepare(
      `UPDATE wallet_topup_requests SET status = 'approved', admin_note = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ? AND status = 'pending'`
    ).run(adminNote, req.authUser!.userId, id);
    if (updatedReq.changes === 0) return;

    db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(
      Number(row.total_credit_vnd),
      row.user_id
    );

    db.prepare(`
      INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
      VALUES (?, 'topup', ?, ?, ?, ?, ?, ?)
    `).run(
      row.user_id,
      row.amount_vnd,
      row.bonus_vnd,
      row.bonus_pct,
      row.points_delta,
      `Duyệt nạp ví ${Number(row.amount_vnd).toLocaleString('vi-VN')}₫ + Thưởng ${row.bonus_pct}% (${adminNote})`,
      row.reference_code
    );

    if (Number(row.points_delta) > 0) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
        VALUES (?, NULL, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
      `).run(
        row.user_id,
        row.points_delta,
        `Tích điểm thưởng khi duyệt nạp Ví ROAR (${row.reference_code})`,
        `Reward points earned from approved ROAR Wallet top-up (${row.reference_code})`
      );
    }

    createUserNotification(row.user_id, {
      category: 'loyalty',
      titleVi: `Công ty đã nhận tiền! Nạp Ví ROAR thành công +${Number(row.total_credit_vnd).toLocaleString('vi-VN')}₫`,
      titleEn: `Bank transfer confirmed! +${Number(row.total_credit_vnd).toLocaleString('en-US')} VND credited`,
      messageVi: `ROAR COFFEE đã xác nhận nhận chuyển khoản ${Number(row.amount_vnd).toLocaleString('vi-VN')}₫ (Mã ${row.reference_code}). Ví ROAR đã được cộng ${Number(row.total_credit_vnd).toLocaleString('vi-VN')}₫ (+${row.bonus_pct}% thưởng) và +${row.points_delta} điểm.`,
      messageEn: `ROAR COFFEE confirmed your bank transfer (${row.reference_code}). Credited ${Number(row.total_credit_vnd).toLocaleString('en-US')} VND and +${row.points_delta} pts.`,
      linkUrl: '/account?tab=wallet',
    });

    logAudit(req.authUser!.userId, req.authUser!.email, 'APPROVE_WALLET_TOPUP', 'wallet_topup_requests', id, {
      userId: row.user_id,
      amountVnd: row.amount_vnd,
      totalCreditVnd: row.total_credit_vnd,
      referenceCode: row.reference_code,
    });
  })();

  const syncedTier = syncUserTierInDb(row.user_id);
  scheduleSnapshotSync(db);
  const memberRow = db.prepare('SELECT member_code, wallet_balance_vnd FROM users WHERE id = ?').get(row.user_id) as any;
  const pts = getPointsSummary(row.user_id);
  res.json({
    ok: true,
    referenceCode: row.reference_code,
    memberCode: memberRow?.member_code || '',
    walletBalanceVnd: Number(memberRow?.wallet_balance_vnd || 0),
    points: pts.available,
    tier: syncedTier,
  });
});

app.post('/api/admin/wallet/requests/:id/reject', requirePermission('customers', 'promotions', 'orders'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM wallet_topup_requests WHERE id = ?').get(id) as any;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy yêu cầu nạp tiền.' });
    return;
  }
  if (row.status !== 'pending') {
    res.status(400).json({ error: 'Yêu cầu này đã được xử lý trước đó.' });
    return;
  }
  const adminNote = String(req.body?.adminNote || 'Chưa nhận được chuyển khoản hợp lệ').trim();

  db.transaction(() => {
    db.prepare(
      `UPDATE wallet_topup_requests SET status = 'rejected', admin_note = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ? AND status = 'pending'`
    ).run(adminNote, req.authUser!.userId, id);

    createUserNotification(row.user_id, {
      category: 'loyalty',
      titleVi: `Yêu cầu nạp Ví ROAR chưa được duyệt (${row.reference_code})`,
      titleEn: `ROAR Wallet top-up request declined (${row.reference_code})`,
      messageVi: `Yêu cầu nạp ${Number(row.amount_vnd).toLocaleString('vi-VN')}₫ chưa được duyệt. Lý do: ${adminNote}. Vui lòng liên hệ Hotline/Zalo ROAR để được hỗ trợ.`,
      messageEn: `Your top-up request (${row.reference_code}) was declined. Reason: ${adminNote}.`,
      linkUrl: '/account?tab=wallet',
    });

    logAudit(req.authUser!.userId, req.authUser!.email, 'REJECT_WALLET_TOPUP', 'wallet_topup_requests', id, {
      userId: row.user_id,
      referenceCode: row.reference_code,
      adminNote,
    });
  })();

  scheduleSnapshotSync(db);
  const memberRow = db.prepare('SELECT member_code, wallet_balance_vnd, tier FROM users WHERE id = ?').get(row.user_id) as any;
  res.json({
    ok: true,
    referenceCode: row.reference_code,
    memberCode: memberRow?.member_code || '',
    walletBalanceVnd: Number(memberRow?.wallet_balance_vnd || 0),
    tier: memberRow?.tier || 'ROAR Member',
  });
});

app.get('/api/admin/wallet/withdrawals', requirePermission('customers', 'promotions', 'orders'), (_req, res) => {
  const withdrawals = db
    .prepare(`
      SELECT w.*, u.full_name, u.email, u.member_code
      FROM wallet_withdraw_requests w
      LEFT JOIN users u ON u.id = w.user_id
      ORDER BY CASE WHEN w.status = 'pending' THEN 0 ELSE 1 END, w.id DESC
      LIMIT 100
    `)
    .all();
  res.json({ withdrawals });
});

app.post('/api/admin/wallet/withdrawals/:id/approve', requirePermission('customers', 'promotions', 'orders'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM wallet_withdraw_requests WHERE id = ?').get(id) as any;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy yêu cầu rút tiền.' });
    return;
  }
  if (row.status !== 'pending') {
    res.status(400).json({ error: 'Yêu cầu rút tiền này đã được xử lý trước đó.' });
    return;
  }
  const adminNote = String(req.body?.adminNote || 'Kế toán ROAR đã chuyển khoản hoàn tất').trim();

  db.transaction(() => {
    const upd = db
      .prepare(
        `UPDATE wallet_withdraw_requests SET status = 'approved', admin_note = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ? AND status = 'pending'`
      )
      .run(adminNote, req.authUser!.userId, id);
    if (upd.changes !== 1) return;

    createUserNotification(row.user_id, {
      category: 'loyalty',
      titleVi: `Rút tiền Ví ROAR thành công (${row.reference_code})`,
      titleEn: `ROAR Wallet Withdrawal Completed (${row.reference_code})`,
      messageVi: `ROAR COFFEE đã chuyển ${Number(row.amount_vnd).toLocaleString('vi-VN')}₫ về ${row.bank_name} (${row.bank_account_number} · ${row.bank_account_name}).`,
      messageEn: `ROAR COFFEE transferred ${Number(row.amount_vnd).toLocaleString('en-US')} VND to ${row.bank_name} (${row.bank_account_number}).`,
      linkUrl: '/account?tab=wallet',
    });

    logAudit(req.authUser!.userId, req.authUser!.email, 'APPROVE_WALLET_WITHDRAW', 'wallet_withdraw_requests', id, {
      userId: row.user_id,
      amountVnd: row.amount_vnd,
      referenceCode: row.reference_code,
    });
  })();

  scheduleSnapshotSync(db);
  const memberRow = db.prepare('SELECT member_code, wallet_balance_vnd, tier FROM users WHERE id = ?').get(row.user_id) as any;
  const pts = getPointsSummary(row.user_id);
  res.json({
    ok: true,
    referenceCode: row.reference_code,
    memberCode: memberRow?.member_code || '',
    walletBalanceVnd: Number(memberRow?.wallet_balance_vnd || 0),
    points: pts.available,
    tier: memberRow?.tier || 'ROAR Member',
  });
});

app.post('/api/admin/wallet/withdrawals/:id/reject', requirePermission('customers', 'promotions', 'orders'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM wallet_withdraw_requests WHERE id = ?').get(id) as any;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy yêu cầu rút tiền.' });
    return;
  }
  if (row.status !== 'pending') {
    res.status(400).json({ error: 'Yêu cầu rút tiền này đã được xử lý trước đó.' });
    return;
  }
  const adminNote = String(req.body?.adminNote || 'Thông tin tài khoản ngân hàng chưa hợp lệ — đã hoàn lại Ví ROAR').trim();

  db.transaction(() => {
    const upd = db
      .prepare(
        `UPDATE wallet_withdraw_requests SET status = 'rejected', admin_note = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ? AND status = 'pending'`
      )
      .run(adminNote, req.authUser!.userId, id);
    if (upd.changes !== 1) return;

    db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(
      Number(row.amount_vnd),
      row.user_id
    );
    db.prepare(`
      INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
      VALUES (?, 'refund', ?, 0, 0, 0, ?, ?)
    `).run(
      row.user_id,
      Number(row.amount_vnd),
      `Hoàn tiền vào Ví do từ chối yêu cầu rút (${row.reference_code}): ${adminNote}`,
      `REFUND-${row.reference_code}`
    );

    createUserNotification(row.user_id, {
      category: 'loyalty',
      titleVi: `Yêu cầu rút tiền bị từ chối — Đã hoàn +${Number(row.amount_vnd).toLocaleString('vi-VN')}₫ vào Ví`,
      titleEn: `Withdrawal Declined — Refunded +${Number(row.amount_vnd).toLocaleString('en-US')} VND`,
      messageVi: `Yêu cầu rút ${row.reference_code} không được duyệt (${adminNote}). Toàn bộ ${Number(row.amount_vnd).toLocaleString('vi-VN')}₫ đã được hoàn lại số dư Ví ROAR.`,
      messageEn: `Withdrawal ${row.reference_code} was declined (${adminNote}). Full balance has been refunded to your ROAR Wallet.`,
      linkUrl: '/account?tab=wallet',
    });

    logAudit(req.authUser!.userId, req.authUser!.email, 'REJECT_WALLET_WITHDRAW', 'wallet_withdraw_requests', id, {
      userId: row.user_id,
      amountVnd: row.amount_vnd,
      referenceCode: row.reference_code,
      adminNote,
    });
  })();

  scheduleSnapshotSync(db);
  const memberRow = db.prepare('SELECT member_code, wallet_balance_vnd, tier FROM users WHERE id = ?').get(row.user_id) as any;
  const pts = getPointsSummary(row.user_id);
  res.json({
    ok: true,
    referenceCode: row.reference_code,
    memberCode: memberRow?.member_code || '',
    walletBalanceVnd: Number(memberRow?.wallet_balance_vnd || 0),
    points: pts.available,
    tier: memberRow?.tier || 'ROAR Member',
  });
});

function getCheckinRewardSchedule(): CheckinScheduleDay[] {
  try {
    const row = db.prepare("SELECT value FROM site_settings WHERE key = 'checkin_schedule_json'").get() as
      | { value: string }
      | undefined;
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      if (Array.isArray(parsed) && parsed.length === 7) {
        return parsed.map((d: any, idx: number) => ({
          day: Number(d.day || idx + 1),
          points: Math.max(0, Math.round(Number(d.points ?? DEFAULT_CHECKIN_SCHEDULE[idx].points))),
          bonusVi: String(d.bonusVi ?? ''),
          bonusEn: String(d.bonusEn ?? ''),
        }));
      }
    }
  } catch {
    // ignore malformed json
  }
  return DEFAULT_CHECKIN_SCHEDULE;
}

function getVietnamDateStr(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
}

app.get('/api/checkin/status', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const today = getVietnamDateStr(0);
  const yesterday = getVietnamDateStr(-1);
  const schedule = getCheckinRewardSchedule();
  const rows = db
    .prepare('SELECT checkin_date, streak_day, points_awarded, bonus_reward FROM daily_checkins WHERE user_id = ? ORDER BY checkin_date DESC LIMIT 14')
    .all(userId) as any[];

  const latest = rows[0];
  const checkedInToday = latest?.checkin_date === today;
  let currentStreak = 0;
  if (latest?.checkin_date === today || latest?.checkin_date === yesterday) {
    currentStreak = Number(latest.streak_day || 0);
  }
  const totalCheckins = (db.prepare('SELECT COUNT(*) as c FROM daily_checkins WHERE user_id = ?').get(userId) as { c: number }).c;
  const nextCycleDay = (currentStreak % 7) + 1;

  res.json({
    today,
    checkedInToday,
    currentStreak,
    nextCycleDay,
    totalCheckins,
    schedule,
    history: rows,
  });
});

app.post('/api/checkin', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const today = getVietnamDateStr(0);
  const yesterday = getVietnamDateStr(-1);
  const schedule = getCheckinRewardSchedule();

  try {
    const out = db.transaction(() => {
      const existing = db.prepare('SELECT id FROM daily_checkins WHERE user_id = ? AND checkin_date = ?').get(userId, today);
      if (existing) {
        throw Object.assign(new Error('Bạn đã điểm danh hôm nay rồi! Hẹn gặp bạn vào ngày mai nhé.'), { status: 400 });
      }

      const prev = db.prepare('SELECT streak_day FROM daily_checkins WHERE user_id = ? AND checkin_date = ?').get(userId, yesterday) as any;
      const newStreak = prev ? Number(prev.streak_day || 0) + 1 : 1;
      const cycleDay = ((newStreak - 1) % 7) + 1;
      const rule = schedule[cycleDay - 1] || schedule[0];

      db.prepare(`
        INSERT INTO daily_checkins (user_id, checkin_date, streak_day, points_awarded, bonus_reward)
        VALUES (?, ?, ?, ?, ?)
      `).run(userId, today, newStreak, rule.points, rule.bonusVi);

      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
        VALUES (?, NULL, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
      `).run(
        userId,
        rule.points,
        `Điểm danh ngày ${newStreak}${rule.bonusVi ? ` · ${rule.bonusVi}` : ''}`,
        `Daily Check-in Day ${newStreak}${rule.bonusEn ? ` · ${rule.bonusEn}` : ''}`
      );

      createUserNotification(userId, {
        titleVi: `Điểm danh ngày ${newStreak} thành công (+${rule.points} điểm ROAR)!`,
        titleEn: `Day ${newStreak} Check-in Complete (+${rule.points} ROAR pts)!`,
        messageVi: `Bạn vừa nhận +${rule.points} điểm ROAR cho chuỗi điểm danh ngày ${newStreak}${rule.bonusVi ? ` · Quà mốc: ${rule.bonusVi}` : ''}. Tiếp tục duy trì chuỗi để nhận thưởng lớn ngày 7!`,
        messageEn: `You earned +${rule.points} ROAR points for Day ${newStreak} check-in${rule.bonusEn ? ` · Milestone: ${rule.bonusEn}` : ''}. Keep your streak going for the Day 7 bonus!`,
        category: 'loyalty',
        linkUrl: '/account?tab=rewards',
      });

      syncUserTierInDb(userId);
      return { newStreak, cycleDay, rule };
    })();

    res.json({
      ok: true,
      checkinDate: today,
      streakDay: out.newStreak,
      cycleDay: out.cycleDay,
      pointsAwarded: out.rule.points,
      bonusVi: out.rule.bonusVi,
      bonusEn: out.rule.bonusEn,
      points: getPointsSummary(userId),
    });
  } catch (err: any) {
    const isDup = String(err?.message || '').toLowerCase().includes('unique');
    res.status(err?.status || 400).json({
      error: isDup ? 'Bạn đã điểm danh hôm nay rồi! Hẹn gặp bạn vào ngày mai nhé.' : err?.message || 'Không thể điểm danh lúc này.',
    });
  }
});

app.get('/api/admin/wallets', requirePermission('customers', 'promotions', 'orders'), (_req, res) => {
  const members = db
    .prepare(
      `SELECT id, full_name, email, phone, member_code, tier, role, wallet_balance_vnd, created_at
       FROM users ORDER BY wallet_balance_vnd DESC, id DESC LIMIT 100`
    )
    .all() as any[];

  const enriched = members.map((m) => ({
    ...m,
    tier: syncUserTierInDb(m.id),
    points: getPointsSummary(m.id),
  }));

  const transactions = db
    .prepare(
      `SELECT wt.*, u.full_name, u.email, u.member_code
       FROM wallet_transactions wt
       JOIN users u ON u.id = wt.user_id
       ORDER BY wt.id DESC LIMIT 60`
    )
    .all();

  res.json({ members: enriched, transactions });
});

app.post('/api/admin/wallets/adjust', requirePermission('customers', 'promotions', 'orders'), (req: AuthedRequest, res) => {
  const userId = Number(req.body?.userId || 0);
  const amountVnd = Math.floor(Number(req.body?.amountVnd || 0));
  const pointsDelta = Math.floor(Number(req.body?.pointsDelta || 0));
  const applyBonus = Boolean(req.body?.applyBonus);
  const note = String(req.body?.note || '').trim();

  const target = db.prepare('SELECT id, email, full_name, wallet_balance_vnd FROM users WHERE id = ?').get(userId) as any;
  if (!target) {
    res.status(404).json({ error: 'Không tìm thấy thành viên.' });
    return;
  }

  let bonusPct = 0;
  let bonusVnd = 0;
  let totalCreditVnd = amountVnd;
  let autoPoints = 0;

  if (amountVnd > 0 && applyBonus) {
    bonusPct = resolveWalletBonusPct(amountVnd);
    bonusVnd = Math.round((amountVnd * bonusPct) / 100);
    totalCreditVnd = amountVnd + bonusVnd;
    autoPoints = Math.floor(totalCreditVnd / 10000);
  }

  const finalPoints = pointsDelta + autoPoints;
  const refCode = `ADM-${Date.now().toString(36).toUpperCase()}`;

  db.transaction(() => {
    if (totalCreditVnd !== 0) {
      db.prepare('UPDATE users SET wallet_balance_vnd = MAX(0, wallet_balance_vnd + ?) WHERE id = ?').run(
        totalCreditVnd,
        userId
      );
      db.prepare(`
        INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        userId,
        totalCreditVnd > 0 ? 'topup' : 'spend',
        Math.abs(amountVnd),
        bonusVnd,
        bonusPct,
        finalPoints,
        note || (totalCreditVnd > 0 ? `Admin nạp ví +${totalCreditVnd.toLocaleString('vi-VN')}₫` : `Admin điều chỉnh ví ${totalCreditVnd.toLocaleString('vi-VN')}₫`),
        refCode
      );
    }

    if (finalPoints !== 0) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
        VALUES (?, NULL, 'admin_adjustment', ?, 'admin_adjust', ?, ?, datetime('now', '+365 days'))
      `).run(
        userId,
        finalPoints,
        note || `Admin điều chỉnh điểm (${refCode})`,
        note || `Admin points adjustment (${refCode})`
      );
    }

    if (totalCreditVnd !== 0 || finalPoints !== 0) {
      const partsVi: string[] = [];
      const partsEn: string[] = [];
      if (totalCreditVnd !== 0) {
        partsVi.push(`${totalCreditVnd > 0 ? '+' : ''}${totalCreditVnd.toLocaleString('vi-VN')}₫ Ví ROAR`);
        partsEn.push(`${totalCreditVnd > 0 ? '+' : ''}${totalCreditVnd.toLocaleString('en-US')} VND Wallet`);
      }
      if (finalPoints !== 0) {
        partsVi.push(`${finalPoints > 0 ? '+' : ''}${finalPoints.toLocaleString('vi-VN')} điểm ROAR`);
        partsEn.push(`${finalPoints > 0 ? '+' : ''}${finalPoints.toLocaleString('en-US')} ROAR pts`);
      }
      createUserNotification(userId, {
        titleVi: `Cập nhật số dư tài khoản (${partsVi.join(' · ')})`,
        titleEn: `Account Balance Updated (${partsEn.join(' · ')})`,
        messageVi: note
          ? `${note} (Mã giao dịch: ${refCode}).`
          : `Hệ thống đã cập nhật ${partsVi.join(' và ')} vào tài khoản thành viên của bạn (${refCode}).`,
        messageEn: note
          ? `${note} (Ref: ${refCode}).`
          : `Your account was updated with ${partsEn.join(' and ')} (${refCode}).`,
        category: 'loyalty',
        linkUrl: totalCreditVnd !== 0 ? '/account?tab=wallet' : '/account?tab=rewards',
      });
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'wallet_adjust', 'user', userId, {
      amountVnd,
      bonusPct,
      bonusVnd,
      finalPoints,
      note,
    });
  })();

  const syncedTier = syncUserTierInDb(userId);
  scheduleSnapshotSync(db);
  const updated = db.prepare('SELECT member_code, wallet_balance_vnd FROM users WHERE id = ?').get(userId) as any;
  const pts = getPointsSummary(userId);
  res.json({
    ok: true,
    memberCode: updated?.member_code || '',
    tier: syncedTier,
    walletBalanceVnd: Number(updated?.wallet_balance_vnd || 0),
    availablePoints: pts.available,
    points: pts,
    referenceCode: refCode,
  });
});

// ---------- MEMBER PROFILE & ACCOUNT ----------
app.patch('/api/account/profile', requireAuth, (req: AuthedRequest, res) => {
  const { fullName, phone, addresses, notificationPrefs, privacyPrefs, bio, city, birthday } = req.body || {};
  const userId = req.authUser!.userId;
  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!current) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  const nextName = fullName ? String(fullName).trim().slice(0, 80) : current.full_name;
  const nextBio = bio !== undefined ? String(bio).trim().slice(0, 260) : (current.bio || '');
  const nextCity = city !== undefined ? String(city).trim().slice(0, 60) : (current.city || '');
  const rawBday = birthday !== undefined ? String(birthday).trim().slice(0, 10) : (current.birthday || '');
  const nextBirthday = /^\d{4}-\d{2}-\d{2}$/.test(rawBday) ? rawBday : rawBday === '' ? '' : (current.birthday || '');
  db.prepare(`
    UPDATE users SET full_name = ?, phone = ?, addresses_json = ?, notification_prefs_json = ?, privacy_prefs_json = ?, bio = ?, city = ?, birthday = ?
    WHERE id = ?
  `).run(
    nextName,
    phone !== undefined ? String(phone).trim().slice(0, 30) : current.phone,
    addresses ? JSON.stringify(addresses) : current.addresses_json,
    notificationPrefs ? JSON.stringify(notificationPrefs) : current.notification_prefs_json,
    privacyPrefs ? JSON.stringify(privacyPrefs) : current.privacy_prefs_json,
    nextBio,
    nextCity,
    nextBirthday,
    userId
  );
  if (fullName && nextName !== current.full_name) {
    db.prepare('UPDATE community_brew_posts SET author_name = ? WHERE user_id = ?').run(nextName, userId);
    db.prepare('UPDATE community_brew_comments SET author_name = ? WHERE user_id = ?').run(nextName, userId);
    db.prepare('UPDATE community_qa_questions SET author_name = ? WHERE user_id = ?').run(nextName, userId);
    db.prepare('UPDATE community_qa_answers SET author_name = ? WHERE user_id = ?').run(nextName, userId);
  }
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.post('/api/account/change-password', requireAuth, (req: AuthedRequest, res) => {
  const { currentPassword, newPassword, otpChallengeId, otpCode } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    res.status(400).json({ error: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới tối thiểu 8 ký tự.' });
    return;
  }
  const user = db
    .prepare('SELECT id, email, password_hash FROM users WHERE id = ?')
    .get(req.authUser!.userId) as { id: number; email: string; password_hash: string } | undefined;
  if (!user || !verifyPassword(String(currentPassword), user.password_hash)) {
    res.status(401).json({ error: 'Mật khẩu hiện tại không chính xác.' });
    return;
  }
  const otpCheck = verifyAndConsumeOtpChallenge(db, {
    challengeId: String(otpChallengeId || ''),
    code: String(otpCode || ''),
    purpose: 'change_password',
    expectedEmail: user.email,
    expectedUserId: user.id,
    consume: true,
  });
  if (!otpCheck.ok) {
    res.status(otpCheck.status).json({
      error: otpCheck.error,
      requiresOtp: true,
      attemptsRemaining: otpCheck.attemptsRemaining,
    });
    return;
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(newPassword)), user.id);
  createUserNotification(user.id, {
    titleVi: 'Đổi mật khẩu thành công',
    titleEn: 'Password Updated Successfully',
    messageVi: 'Mật khẩu tài khoản ROAR COFFEE® của bạn đã được cập nhật an toàn qua mã OTP 6 chữ số.',
    messageEn: 'Your ROAR COFFEE® account password has been safely updated with 6-digit OTP verification.',
    category: 'system',
    linkUrl: '/account?tab=settings',
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.post('/api/account/request-deletion', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE users SET deletion_requested = 1 WHERE id = ?').run(req.authUser!.userId);
  res.json({ ok: true });
});

app.get('/api/account/dashboard', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const syncedTier = syncUserTierInDb(userId);
  const user = db.prepare('SELECT id, email, full_name, phone, role, member_code, tier, email_verified, avatar_url, bio, city, birthday, addresses_json, notification_prefs_json, privacy_prefs_json, deletion_requested FROM users WHERE id = ?').get(userId) as any;
  const points = getPointsSummary(userId);
  const ledger = db
    .prepare('SELECT * FROM points_ledger WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50')
    .all(userId);
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(userId) as any[];
  const ordersWithItems = orders.map((o) => ({
    ...o,
    items: db
      .prepare(
        "SELECT oi.*, p.slug as product_slug, p.image_key as product_image_key, p.category as product_category, CASE WHEN (p.pricing_tiers_json IS NOT NULL AND p.pricing_tiers_json != '[]' AND p.pricing_tiers_json != '') THEN 'kg' ELSE 'unit' END as unit FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?"
      )
      .all(o.id),
    gift_dispatches: maskGiftDispatches(
      db.prepare('SELECT * FROM gift_voucher_dispatches WHERE order_id = ? ORDER BY id ASC').all(o.id) as any[]
    ),
  }));
  const now = new Date().toISOString().slice(0, 10);
  const activeVouchers = db
    .prepare('SELECT * FROM promotions WHERE active = 1 AND start_date <= ? AND end_date >= ? ORDER BY id DESC')
    .all(now, now);
  const tiers = db.prepare('SELECT * FROM membership_tiers ORDER BY min_spend_vnd ASC').all();
  const loyaltySettings = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get();
  const notifications = db
    .prepare('SELECT * FROM user_notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 40')
    .all(userId);
  const unreadNotifications = (
    db.prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ? AND is_read = 0').get(userId) as { c: number }
  ).c;
  const gameClaims = db
    .prepare('SELECT * FROM game_reward_claims WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 30')
    .all(userId);

  res.json({
    user: {
      ...user,
      tier: syncedTier,
      addresses: JSON.parse(user.addresses_json || '[]'),
      notificationPrefs: JSON.parse(user.notification_prefs_json || '{}'),
      privacyPrefs: JSON.parse(user.privacy_prefs_json || '{}'),
    },
    points,
    ledger,
    orders: ordersWithItems,
    activeVouchers,
    gameClaims,
    tiers,
    loyaltySettings,
    notifications,
    unreadNotifications,
  });
});

app.post('/api/account/notifications/read', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const { notificationId } = req.body || {};
  if (notificationId) {
    db.prepare('UPDATE user_notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(Number(notificationId), userId);
  } else {
    db.prepare('UPDATE user_notifications SET is_read = 1 WHERE user_id = ?').run(userId);
  }
  const unreadRow = db
    .prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ? AND is_read = 0')
    .get(userId) as { c: number };
  res.json({ ok: true, unreadNotifications: unreadRow.c });
});

app.delete('/api/account/notifications/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid notification ID' });
    return;
  }
  const info = db.prepare('DELETE FROM user_notifications WHERE id = ? AND user_id = ?').run(id, userId);
  const unreadRow = db
    .prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ? AND is_read = 0')
    .get(userId) as { c: number };
  res.json({ ok: true, deletedCount: info.changes, unreadNotifications: unreadRow.c, unreadCount: unreadRow.c });
});

app.post('/api/account/notifications/delete', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const { notificationId, scope } = req.body || {};
  let deletedCount = 0;
  if (notificationId) {
    const info = db.prepare('DELETE FROM user_notifications WHERE id = ? AND user_id = ?').run(Number(notificationId), userId);
    deletedCount = info.changes;
  } else if (scope === 'read') {
    const info = db.prepare('DELETE FROM user_notifications WHERE user_id = ? AND is_read = 1').run(userId);
    deletedCount = info.changes;
  } else if (scope === 'all') {
    const info = db.prepare('DELETE FROM user_notifications WHERE user_id = ?').run(userId);
    deletedCount = info.changes;
  }
  const unreadRow = db
    .prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ? AND is_read = 0')
    .get(userId) as { c: number };
  res.json({ ok: true, deletedCount, unreadNotifications: unreadRow.c, unreadCount: unreadRow.c });
});

// ---------- PUBLIC STOREFRONT & CATALOG ----------
app.get('/api/site-bootstrap', (_req, res) => {
  const settingsRows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const row of settingsRows) settings[row.key] = row.value;

  const personalities = db.prepare('SELECT * FROM personalities ORDER BY sort_order ASC').all();
  const origins = db.prepare('SELECT * FROM coffee_origins ORDER BY id ASC').all().map((o: any) => ({
    ...o,
    related_skus: JSON.parse(o.related_skus_json || '[]'),
  }));
  const tiers = db.prepare('SELECT * FROM membership_tiers ORDER BY min_spend_vnd ASC').all();
  const loyaltySettings = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get();
  const pageRows = db.prepare('SELECT * FROM cms_pages ORDER BY slug ASC').all() as any[];
  const cmsPages: Record<string, any> = {};
  for (const p of pageRows) {
    let sections = [];
    try {
      sections = JSON.parse(p.sections_json || '[]');
    } catch {
      sections = [];
    }
    cmsPages[p.slug] = { ...p, sections };
  }

  res.json({ settings, personalities, origins, tiers, loyaltySettings, cmsPages });
});

app.get('/api/exchange-rate/vietcombank', async (req, res) => {
  const modeParam = req.query.mode;
  const modeOverride: VcbRateMode | undefined =
    modeParam === 'buy' || modeParam === 'transfer' || modeParam === 'sell' ? modeParam : undefined;
  const rate = await getVietcombankUsdRate(db, {
    force: req.query.refresh === '1',
    modeOverride,
  });
  res.json({ rate });
});

app.get('/api/pages/:slug', (req, res) => {
  const p = db.prepare('SELECT * FROM cms_pages WHERE slug = ?').get(req.params.slug) as any;
  if (!p) {
    res.status(404).json({ error: 'Page not found' });
    return;
  }
  let sections = [];
  try {
    sections = JSON.parse(p.sections_json || '[]');
  } catch {
    sections = [];
  }
  res.json({ page: { ...p, sections } });
});

app.get('/api/products', (req, res) => {
  const { category, sub_group, search, screen, processing, coffee_type, mascot, status } = req.query;
  let sql = "SELECT * FROM products WHERE status != 'draft'";
  const params: any[] = [];

  const normalizedCategory =
    category === 'ca-phe-phin-giay' || category === 'drip-bag'
      ? 'drip_bag'
      : category === 'hat-do-an-nhe-cacao' || category === 'nuts-snacks-cacao'
        ? 'nuts_snacks_cacao'
        : category;

  if (normalizedCategory && normalizedCategory !== 'all') {
    if (normalizedCategory === 'gift_voucher') {
      sql += " AND (category = 'gift_voucher' OR categories_json LIKE '%\"gift_voucher\"%' OR sub_category IN ('Gift Voucher', 'Quà Tặng Merchandise') OR slug LIKE 'gift-voucher-%' OR slug LIKE 'merch-%')";
    } else if (normalizedCategory === 'roasted') {
      sql += " AND (category = 'roasted' OR categories_json LIKE '%\"roasted\"%') AND COALESCE(sub_category, '') NOT IN ('Gift Voucher', 'Quà Tặng Merchandise') AND slug NOT LIKE 'merch-%'";
    } else {
      sql += ' AND (category = ? OR categories_json LIKE ?)';
      params.push(normalizedCategory, `%"${normalizedCategory}"%`);
    }
  }
  if (sub_group && sub_group !== 'all') {
    sql += ' AND LOWER(sub_category) = ?';
    params.push(String(sub_group).trim().toLowerCase());
  }
  if (screen && screen !== 'all') {
    sql += ' AND screen_size = ?';
    params.push(screen);
  }
  if (processing && processing !== 'all') {
    sql += ' AND processing_method = ?';
    params.push(processing);
  }
  if (coffee_type && coffee_type !== 'all') {
    sql += ' AND LOWER(coffee_type) LIKE ?';
    params.push(`%${String(coffee_type).toLowerCase()}%`);
  }
  if (mascot) {
    sql += ' AND mascot_slug = ?';
    params.push(mascot);
  }
  if (status && status !== 'all') {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (search) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    sql += ' AND (LOWER(name_vi) LIKE ? OR LOWER(name_en) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(variants_json) LIKE ? OR LOWER(barcode) LIKE ? OR LOWER(sub_category) LIKE ? OR LOWER(grading_spec) LIKE ? OR LOWER(coffee_type) LIKE ? OR LOWER(origin_region) LIKE ?)';
    params.push(q, q, q, q, q, q, q, q, q);
  }

  sql += ' ORDER BY featured DESC, id ASC';
  const rows = db.prepare(sql).all(...params) as any[];
  const dripBagOrder: Record<string, number> = {
    'phin-giay-dam-vi': 1,
    'phin-giay-gu-viet': 2,
    'phin-giay-vi-thanh': 3,
  };
  if (normalizedCategory === 'drip_bag') {
    rows.sort((a, b) => (dripBagOrder[a.slug] ?? 99) - (dripBagOrder[b.slug] ?? 99) || a.id - b.id);
  } else if (normalizedCategory === 'nuts_snacks_cacao') {
    rows.sort(
      (a, b) =>
        (NUTS_SNACKS_PRIORITY_ORDER[String(a.sku || '')] ?? 99) -
          (NUTS_SNACKS_PRIORITY_ORDER[String(b.sku || '')] ?? 99) ||
        a.id - b.id
    );
  }
  const products = rows.map((raw) => {
    const p = standardizeCoffeeProductName(raw);
    return {
      ...p,
      categories: resolveProductCategories(p),
      barcode: p.barcode || '',
      blend_summary_vi: p.blend_public ? p.blend_summary_vi : 'Tỷ lệ phối trộn bảo mật nội bộ',
      blend_summary_en: p.blend_public ? p.blend_summary_en : 'Confidential proprietary blend ratio',
      brewing_methods: JSON.parse(p.brewing_methods_json || '[]'),
      variants: JSON.parse(p.variants_json || '[]'),
      pricing_tiers: JSON.parse(p.pricing_tiers_json || '[]'),
      packaging_options: JSON.parse(p.packaging_options_json || '[]'),
      gallery_images: JSON.parse(p.gallery_images_json || '[]'),
    };
  });
  res.json({ products });
});

function computeWeakEtag(raw: string): string {
  return `W/"${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24)}"`;
}

function loadPublicCatalogDatasetForQuery(req: express.Request) {
  const rawDetail = String(req.query.detail || 'compact').toLowerCase();
  const detailLevel: 'compact' | 'full' = rawDetail === 'full' ? 'full' : 'compact';
  const rawCategory = String(req.query.category || 'all').trim().toLowerCase().slice(0, 48);
  const rawSearch = String(req.query.search || '').trim().toLowerCase().slice(0, 80);

  const rows = db
    .prepare("SELECT * FROM products WHERE status != 'draft' ORDER BY featured DESC, id ASC")
    .all() as any[];

  const prepared = rows.map((raw) => {
    const p = standardizeCoffeeProductName(raw);
    let variants: any[] = [];
    try {
      variants = JSON.parse(p.variants_json || '[]');
    } catch {
      variants = [];
    }
    return {
      ...p,
      variants,
    };
  });

  // Always normalize across the full catalog first so GS1 EAN-13 barcodes stay 100% canonical
  const fullDataset = buildCatalogExportDataset(prepared, null);
  const filteredIds =
    rawCategory !== 'all' || rawSearch
      ? fullDataset.normalizedProducts
          .filter((p) => {
            if (rawCategory !== 'all' && p.category.toLowerCase() !== rawCategory) return false;
            if (!rawSearch) return true;
            return (
              p.name_vi.toLowerCase().includes(rawSearch) ||
              p.name_en.toLowerCase().includes(rawSearch) ||
              p.sku.toLowerCase().includes(rawSearch) ||
              p.barcode.toLowerCase().includes(rawSearch) ||
              p.variants.some(
                (v) =>
                  v.sku.toLowerCase().includes(rawSearch) ||
                  v.barcode.toLowerCase().includes(rawSearch)
              )
            );
          })
          .map((p) => p.id)
      : null;

  const finalDataset = filteredIds ? buildCatalogExportDataset(prepared, filteredIds) : fullDataset;
  return { finalDataset, detailLevel, rawCategory, rawSearch };
}

app.options('/api/public/catalog.json', (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
  res.status(204).end();
});

app.get('/api/public/catalog.json', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'public, max-age=300');

  const { finalDataset, detailLevel, rawCategory, rawSearch } = loadPublicCatalogDatasetForQuery(req);
  const baseOrigin = resolvePublicBaseUrl(req);
  const payload = buildCatalogAiStudioJsonObject(finalDataset, {
    detailLevel,
    baseOrigin,
  });
  const stableBodyForHash = JSON.stringify({
    categories: payload.categories,
    products: payload.products,
    detailLevel,
    rawCategory,
    rawSearch,
  });
  const etag = computeWeakEtag(stableBodyForHash);
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }

  res.json({
    ...payload,
    endpoint: `${baseOrigin}/api/public/catalog.json`,
    csvFeed: `${baseOrigin}/api/public/catalog.csv`,
    promotionsFeed: `${baseOrigin}/api/public/promotions.json`,
    filters: {
      category: rawCategory,
      detail: detailLevel,
      search: rawSearch || null,
    },
  });
});

app.options('/api/public/catalog.csv', (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
  res.status(204).end();
});

app.get('/api/public/catalog.csv', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'public, max-age=300');

  const { finalDataset } = loadPublicCatalogDatasetForQuery(req);
  const csv = buildCatalogCsvString(finalDataset);
  const etag = computeWeakEtag(csv);
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  res.setHeader('Content-Disposition', 'inline; filename="roar-coffee-catalog-gs1.csv"');
  res.type('text/csv; charset=utf-8').send(csv);
});

app.options('/api/public/promotions.json', (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, If-None-Match');
  res.status(204).end();
});

app.get('/api/public/promotions.json', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Cache-Control', 'public, max-age=300');

  const today = new Date().toISOString().slice(0, 10);
  const promoRows = db
    .prepare(
      'SELECT id, code, title_vi, title_en, discount_type, discount_value, min_order_vnd, start_date, end_date, usage_limit, used_count FROM promotions WHERE active = 1 AND start_date <= ? AND end_date >= ? AND used_count < usage_limit ORDER BY id DESC'
    )
    .all(today, today) as any[];
  const comboRows = db
    .prepare('SELECT id, slug, title_vi, title_en, subtitle_vi, subtitle_en, discount_percent, product_slugs_json, is_featured FROM combos WHERE active = 1 ORDER BY is_featured DESC, sort_order ASC, id ASC')
    .all() as any[];

  const combos = comboRows.map((r) => ({
    id: r.id,
    slug: r.slug,
    titleVi: r.title_vi,
    titleEn: r.title_en,
    subtitleVi: r.subtitle_vi || '',
    subtitleEn: r.subtitle_en || '',
    discountPercent: Number(r.discount_percent || 0),
    featured: Boolean(r.is_featured),
    productSlugs: (() => {
      try {
        const parsed = JSON.parse(r.product_slugs_json || '[]');
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    })(),
  }));

  const stableData = {
    schemaVersion: 'roar-coffee-promotions-v1',
    brand: 'ROAR Coffee Vietnam',
    promotions: promoRows.map((p) => ({
      id: p.id,
      code: p.code,
      titleVi: p.title_vi,
      titleEn: p.title_en,
      discountType: p.discount_type,
      discountValue: Number(p.discount_value || 0),
      minOrderVnd: Number(p.min_order_vnd || 0),
      startDate: p.start_date,
      endDate: p.end_date,
      remainingQuota: Math.max(0, Number(p.usage_limit || 0) - Number(p.used_count || 0)),
    })),
    combos,
  };

  const etag = computeWeakEtag(JSON.stringify(stableData));
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }

  res.json({
    ...stableData,
    exportedAt: new Date().toISOString(),
  });
});

app.get('/api/products/:slug', (req, res) => {
  const p = db.prepare("SELECT * FROM products WHERE slug = ? AND status != 'draft'").get(req.params.slug) as any;
  if (!p) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  const reviews = db
    .prepare('SELECT * FROM product_reviews WHERE product_id = ? ORDER BY created_at DESC')
    .all(p.id);
  const pCats = resolveProductCategories(p);
  const related = db
    .prepare("SELECT * FROM products WHERE (category = ? OR categories_json LIKE ?) AND id != ? AND status != 'draft' LIMIT 4")
    .all(p.category, `%"${pCats[0] || p.category}"%`, p.id) as any[];

  const normP = standardizeCoffeeProductName(p);
  res.json({
    product: {
      ...normP,
      categories: pCats,
      barcode: normP.barcode || '',
      blend_summary_vi: normP.blend_public ? normP.blend_summary_vi : 'Tỷ lệ phối trộn bảo mật nội bộ',
      blend_summary_en: normP.blend_public ? normP.blend_summary_en : 'Confidential proprietary blend ratio',
      brewing_methods: JSON.parse(normP.brewing_methods_json || '[]'),
      variants: JSON.parse(normP.variants_json || '[]'),
      pricing_tiers: JSON.parse(normP.pricing_tiers_json || '[]'),
      packaging_options: JSON.parse(normP.packaging_options_json || '[]'),
      gallery_images: JSON.parse(normP.gallery_images_json || '[]'),
    },
    reviews,
    related: related.map((raw) => {
      const r = standardizeCoffeeProductName(raw);
      return {
        ...r,
        categories: resolveProductCategories(r),
        barcode: r.barcode || '',
        variants: JSON.parse(r.variants_json || '[]'),
        pricing_tiers: JSON.parse(r.pricing_tiers_json || '[]'),
        gallery_images: JSON.parse(r.gallery_images_json || '[]'),
      };
    }),
  });
});

app.post('/api/products/:slug/reviews', requireAuth, (req: AuthedRequest, res) => {
  const {
    rating,
    comment,
    brewMethod,
    scoreBody,
    scoreAcidity,
    scoreAroma,
    scoreSweetness,
    photoDataUrl,
  } = req.body || {};
  const product = db.prepare('SELECT id, name_vi, name_en FROM products WHERE slug = ?').get(req.params.slug) as
    | { id: number; name_vi: string; name_en: string }
    | undefined;
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  const r = Number(rating);
  if (!Number.isInteger(r) || r < 1 || r > 5 || !comment || String(comment).trim().length < 5) {
    res.status(400).json({ error: 'Valid rating (1-5) and comment (min 5 chars) required' });
    return;
  }

  const clampSensory = (val: any, fallback: number) => {
    const n = Math.round(Number(val));
    return Number.isFinite(n) ? Math.max(1, Math.min(5, n)) : fallback;
  };
  const sBody = clampSensory(scoreBody, 4);
  const sAcidity = clampSensory(scoreAcidity, 3);
  const sAroma = clampSensory(scoreAroma, 5);
  const sSweetness = clampSensory(scoreSweetness, 4);
  const cleanBrew = String(brewMethod || '').trim().slice(0, 60);

  let savedPhotoUrl = '';
  if (typeof photoDataUrl === 'string' && photoDataUrl.trim()) {
    const trimmedPhoto = photoDataUrl.trim();
    const match = trimmedPhoto.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Ảnh đánh giá phải có định dạng JPG, PNG hoặc WebP hợp lệ.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 2.5 * 1024 * 1024) {
      res.status(400).json({ error: 'Dung lượng ảnh tối đa 2.5MB.' });
      return;
    }
    const reviewUploadDir = path.resolve(process.cwd(), 'public', 'uploads', 'reviews');
    fs.mkdirSync(reviewUploadDir, { recursive: true });
    const fileName = `rev-${product.id}-${req.authUser!.userId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(reviewUploadDir, fileName), buf);
    savedPhotoUrl = `/uploads/reviews/${fileName}`;
  }

  const user = db.prepare('SELECT full_name FROM users WHERE id = ?').get(req.authUser!.userId) as { full_name: string };
  const verifiedOrder = db
    .prepare(`
      SELECT o.id FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      WHERE o.user_id = ? AND oi.product_id = ? AND o.order_status != 'Cancelled'
      LIMIT 1
    `)
    .get(req.authUser!.userId, product.id);

  // Award +30 ROAR points once per product when user submits a photo review
  let pointsAwarded = 0;
  if (savedPhotoUrl) {
    const alreadyRewarded = db
      .prepare('SELECT id FROM product_reviews WHERE product_id = ? AND user_id = ? AND points_awarded > 0 LIMIT 1')
      .get(product.id, req.authUser!.userId);
    if (!alreadyRewarded) {
      pointsAwarded = 30;
    }
  }

  db.prepare(`
    INSERT INTO product_reviews (
      product_id, user_id, author_name, rating, comment, verified_purchase,
      photo_url, brew_method, score_body, score_acidity, score_aroma, score_sweetness, points_awarded
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    product.id,
    req.authUser!.userId,
    user.full_name,
    r,
    String(comment).trim().slice(0, 1000),
    verifiedOrder ? 1 : 0,
    savedPhotoUrl,
    cleanBrew,
    sBody,
    sAcidity,
    sAroma,
    sSweetness,
    pointsAwarded
  );

  if (pointsAwarded > 0) {
    db.prepare(`
      INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
      VALUES (?, 'earn_available', ?, ?, ?)
    `).run(
      req.authUser!.userId,
      pointsAwarded,
      `Thưởng +${pointsAwarded} điểm đánh giá kèm ảnh thực tế (${product.name_vi})`,
      `+${pointsAwarded} points for verified photo review (${product.name_en})`
    );
    createUserNotification(req.authUser!.userId, {
      titleVi: `Cảm ơn đánh giá ảnh thật — Cộng ngay +${pointsAwarded} điểm ROAR!`,
      titleEn: `Thanks for your photo review — +${pointsAwarded} ROAR points!`,
      messageVi: `Ảnh ly cà phê & ghi chú gu vị cho ${product.name_vi} của bạn đã được đăng kèm +${pointsAwarded} điểm thưởng.`,
      messageEn: `Your photo review and tasting scores for ${product.name_en} earned +${pointsAwarded} ROAR points.`,
      category: 'loyalty',
      linkUrl: `/product/${req.params.slug}`,
    });
  }

  res.status(201).json({ ok: true, pointsAwarded, photoUrl: savedPhotoUrl });
});

// ---------- PROMOTIONS ----------
app.get('/api/promotions', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const rows = db
    .prepare('SELECT * FROM promotions WHERE active = 1 AND start_date <= ? AND end_date >= ? AND used_count < usage_limit ORDER BY id DESC')
    .all(today, today);
  res.json({ promotions: rows });
});

app.get('/api/combos', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM combos WHERE active = 1 ORDER BY is_featured DESC, sort_order ASC, id ASC')
    .all() as any[];
  const combos = rows.map((r) => ({
    ...r,
    productSlugs: (() => {
      try {
        const parsed = JSON.parse(r.product_slugs_json || '[]');
        return Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        return [];
      }
    })(),
  }));
  res.json({ combos });
});

function maskGiftDispatches(rows: any[]): any[] {
  return rows.map((row) =>
    row && row.status === 'pending_payment'
      ? { ...row, voucher_code: 'ROAR-GIFT-••••-••••', is_code_masked: true }
      : { ...row, is_code_masked: false }
  );
}

function isDigitalGiftVoucherProduct(product: any): boolean {
  if (!product) return false;
  const sub = String(product.sub_category || '').trim().toLowerCase();
  const slug = String(product.slug || '').trim().toLowerCase();
  const sku = String(product.sku || '').trim().toUpperCase();
  const cat = String(product.category || '').trim().toLowerCase();
  if (sub === 'quà tặng merchandise' || slug.startsWith('merch-') || sku.startsWith('RC-MERCH-')) {
    return false;
  }
  return (
    sub === 'gift voucher' ||
    sub.includes('voucher') ||
    slug.startsWith('gift-voucher-') ||
    slug.includes('voucher') ||
    sku.startsWith('RC-GIFT-') ||
    (cat === 'gift_voucher' && !slug.startsWith('merch-'))
  );
}

function generateGiftVoucherCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const makeSeg = () => {
    const bytes = crypto.randomBytes(4);
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = `ROAR-GIFT-${makeSeg()}-${makeSeg()}`;
    const exists = db.prepare('SELECT id FROM gift_voucher_dispatches WHERE voucher_code = ?').get(code);
    if (!exists) return code;
  }
  return `ROAR-GIFT-${Date.now().toString(36).toUpperCase().slice(-8)}`;
}

function resolveRoarCubeVoucherRule(normalizedCode: string): {
  discountType: 'fixed' | 'percent' | 'free_shipping';
  discountValue: number;
  minOrderVnd: number;
  maxDiscountVnd: number;
  titleVi: string;
  titleEn: string;
} | null {
  if (/^ROAR-TOP-[A-Z0-9]{4,8}$/.test(normalizedCode)) {
    return {
      discountType: 'fixed',
      discountValue: 15000,
      minOrderVnd: 99000,
      maxDiscountVnd: 15000,
      titleVi: 'ROAR Cube 3D · Miễn phí Topping (-15.000₫)',
      titleEn: 'ROAR Cube 3D · Free Topping (-15,000 VND)',
    };
  }
  if (/^ROAR-10P-[A-Z0-9]{4,8}$/.test(normalizedCode)) {
    return {
      discountType: 'percent',
      discountValue: 10,
      minOrderVnd: 199000,
      maxDiscountVnd: 60000,
      titleVi: 'ROAR Cube 3D · Giảm 10% Đơn Cà Phê',
      titleEn: 'ROAR Cube 3D · 10% OFF Coffee Order',
    };
  }
  if (/^ROAR-UP-[A-Z0-9]{4,8}$/.test(normalizedCode)) {
    return {
      discountType: 'free_shipping',
      discountValue: 35000,
      minOrderVnd: 150000,
      maxDiscountVnd: 35000,
      titleVi: 'ROAR Cube 3D · Miễn Phí Vận Chuyển / Free Upsize',
      titleEn: 'ROAR Cube 3D · Free Shipping / Upsize',
    };
  }
  if (/^ROAR-25K-[A-Z0-9]{4,8}$/.test(normalizedCode)) {
    return {
      discountType: 'fixed',
      discountValue: 25000,
      minOrderVnd: 220000,
      maxDiscountVnd: 25000,
      titleVi: 'ROAR Cube 3D · Giảm Trực Tiếp 25.000₫',
      titleEn: 'ROAR Cube 3D · 25,000 VND Instant Voucher',
    };
  }
  if (/^ROAR-VIP-[A-Z0-9]{4,8}$/.test(normalizedCode)) {
    return {
      discountType: 'fixed',
      discountValue: 60000,
      minOrderVnd: 450000,
      maxDiscountVnd: 60000,
      titleVi: 'ROAR Cube 3D · Đặc Quyền VIP (-60.000₫)',
      titleEn: 'ROAR Cube 3D · VIP Reserve (-60,000 VND)',
    };
  }
  return null;
}

app.post('/api/promotions/validate', (req: AuthedRequest, res) => {
  const { code, subtotal } = req.body || {};
  if (!code) {
    res.status(400).json({ error: 'Promo code required' });
    return;
  }
  const normalizedCode = String(code).trim().toUpperCase();

  // ROAR Cube 3D Voucher Server Validation (single-use check against orders)
  const cubeRule = resolveRoarCubeVoucherRule(normalizedCode);
  if (cubeRule) {
    const alreadyUsed = db
      .prepare('SELECT id FROM orders WHERE UPPER(voucher_code) = ? LIMIT 1')
      .get(normalizedCode) as any;
    if (alreadyUsed) {
      res.status(400).json({ error: 'Mã Voucher ROAR Cube 3D này đã được sử dụng.' });
      return;
    }
    const sub = Number(subtotal || 0);
    if (sub < cubeRule.minOrderVnd) {
      res.status(400).json({ error: `Voucher áp dụng cho đơn từ ${cubeRule.minOrderVnd.toLocaleString('vi-VN')} ₫ trở lên.` });
      return;
    }
    let discountAmount = 0;
    if (cubeRule.discountType === 'percent') {
      discountAmount = Math.min(cubeRule.maxDiscountVnd, Math.round((sub * cubeRule.discountValue) / 100));
    } else if (cubeRule.discountType === 'fixed') {
      discountAmount = Math.min(sub, cubeRule.discountValue);
    } else if (cubeRule.discountType === 'free_shipping') {
      discountAmount = cubeRule.discountValue;
    }
    res.json({
      valid: true,
      isRoarCubeVoucher: true,
      promo: {
        id: 0,
        code: normalizedCode,
        discount_type: cubeRule.discountType,
        discount_value: cubeRule.discountValue,
        title_vi: cubeRule.titleVi,
        title_en: cubeRule.titleEn,
      },
      discountAmount,
    });
    return;
  }
  const giftDispatch = db
    .prepare('SELECT * FROM gift_voucher_dispatches WHERE UPPER(voucher_code) = ?')
    .get(normalizedCode) as any;

  if (giftDispatch) {
    if (giftDispatch.status === 'pending_payment') {
      res.status(400).json({ error: 'E-Voucher quà tặng đang chờ xác nhận thanh toán để kích hoạt.' });
      return;
    }
    if (giftDispatch.status === 'redeemed') {
      res.status(400).json({ error: 'Mã E-Voucher quà tặng này đã được sử dụng trước đó.' });
      return;
    }
    if (giftDispatch.status === 'cancelled' || giftDispatch.status === 'expired' || new Date(giftDispatch.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Mã E-Voucher quà tặng đã hết hạn hoặc đã bị hủy.' });
      return;
    }
    const sub = Number(subtotal || 0);
    const discountAmount = Math.min(sub > 0 ? sub : giftDispatch.face_value_vnd, Number(giftDispatch.face_value_vnd || 0));
    res.json({
      valid: true,
      isGiftVoucher: true,
      promo: {
        id: giftDispatch.id,
        code: giftDispatch.voucher_code,
        discount_type: 'fixed',
        discount_value: giftDispatch.face_value_vnd,
        title_vi: `Phiếu Quà Tặng ROAR E-Voucher (${Number(giftDispatch.face_value_vnd).toLocaleString('vi-VN')}₫)`,
        title_en: `ROAR Digital Gift Voucher (${Number(giftDispatch.face_value_vnd).toLocaleString('en-US')} VND)`,
        terms_vi: `Áp dụng cho ${giftDispatch.recipient_name}. Hạn dùng tới ${String(giftDispatch.expires_at).slice(0, 10)}.`,
        terms_en: `Issued for ${giftDispatch.recipient_name}. Valid until ${String(giftDispatch.expires_at).slice(0, 10)}.`,
      },
      discountAmount,
    });
    return;
  }

  const gameClaim = db
    .prepare("SELECT * FROM game_reward_claims WHERE UPPER(claim_code) = ? AND reward_type = 'product_gift'")
    .get(normalizedCode) as any;

  if (gameClaim) {
    if (gameClaim.status === 'redeemed' || gameClaim.status === 'fulfilled') {
      res.status(400).json({ error: 'Mã quà tặng Mini-Game này đã được sử dụng trong đơn hàng trước đó.' });
      return;
    }
    if (gameClaim.status !== 'active' || new Date(gameClaim.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Mã quà tặng Mini-Game đã hết hạn hoặc bị hủy.' });
      return;
    }
    if (!req.authUser || Number(gameClaim.user_id) !== Number(req.authUser.userId)) {
      res.status(403).json({ error: 'Vui lòng đăng nhập đúng tài khoản thành viên đã trúng quà để áp dụng quà tặng này.' });
      return;
    }
    const rwCfg = gameClaim.reward_id
      ? (db.prepare('SELECT min_order_value FROM game_rewards WHERE id = ?').get(gameClaim.reward_id) as any)
      : null;
    const minOrder = Number(rwCfg?.min_order_value || 0);
    if (minOrder > 0 && Number(subtotal || 0) < minOrder) {
      res.status(400).json({ error: `Quà tặng áp dụng cho đơn từ ${minOrder.toLocaleString('vi-VN')} ₫ trở lên.` });
      return;
    }
    res.json({
      valid: true,
      isGameGift: true,
      promo: {
        id: gameClaim.id,
        code: gameClaim.claim_code,
        discount_type: 'product_gift',
        discount_value: 0,
        title_vi: `Quà tặng Mini-Game: ${gameClaim.gift_product_name_vi || gameClaim.reward_label_vi}`,
        title_en: `Mini-Game Gift: ${gameClaim.gift_product_name_en || gameClaim.reward_label_en}`,
        gift_product_name_vi: gameClaim.gift_product_name_vi,
        gift_product_name_en: gameClaim.gift_product_name_en,
        gift_product_variant: gameClaim.gift_product_variant,
        gift_image_key: gameClaim.gift_image_key,
        terms_vi: `Gửi kèm miễn phí trong đơn hàng của bạn. HSD: ${String(gameClaim.expires_at).slice(0, 10)}.`,
        terms_en: `Included free inside your order parcel. Expires: ${String(gameClaim.expires_at).slice(0, 10)}.`,
      },
      discountAmount: 0,
    });
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const promo = db
    .prepare('SELECT * FROM promotions WHERE UPPER(code) = ? AND active = 1 AND start_date <= ? AND end_date >= ?')
    .get(normalizedCode, today, today) as any;

  if (!promo) {
    res.status(404).json({ error: 'Promotion code not found or expired' });
    return;
  }
  if (promo.used_count >= promo.usage_limit) {
    res.status(400).json({ error: 'Promotion usage limit reached' });
    return;
  }
  if (Number(subtotal || 0) < promo.min_order_value) {
    res.status(400).json({ error: `Minimum order value of ${promo.min_order_value.toLocaleString()} VND required` });
    return;
  }
  if (promo.member_only && !req.authUser) {
    res.status(401).json({ error: 'Sign in as a ROAR Member to redeem this voucher' });
    return;
  }

  let discount = 0;
  const sub = Math.max(0, Number(subtotal || 0));
  if (promo.discount_type === 'percent') {
    discount = Math.round((sub * promo.discount_value) / 100);
    if (promo.max_discount > 0) discount = Math.min(discount, promo.max_discount);
    discount = Math.min(sub, discount);
  } else if (promo.discount_type === 'fixed') {
    discount = sub > 0 ? Math.min(sub, promo.discount_value) : promo.discount_value;
  } else if (promo.discount_type === 'free_shipping') {
    discount = promo.discount_value;
  }

  res.json({ valid: true, promo, discountAmount: discount });
});

// ---------- CUSTOMER AUTO-REGISTRATION HELPERS ----------
function normalizeMemberPhoneKey(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('84') && digits.length >= 10) return `0${digits.slice(2)}`;
  return digits;
}

interface ResolvedOrderCustomer {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  memberCode: string;
  tier: string;
  isNewMember: boolean;
  matchedExisting: boolean;
  welcomePoints: number;
}

function resolveOrCreateOrderCustomer(params: {
  authUser?: { userId: number; email: string; role: string } | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  sourceLabelVi?: string;
  sourceLabelEn?: string;
}): ResolvedOrderCustomer {
  const cleanName = String(params.customerName || '').trim() || 'ROAR Customer';
  const cleanEmail = String(params.customerEmail || '').trim().toLowerCase();
  const cleanPhone = String(params.customerPhone || '').trim();
  const phoneKey = normalizeMemberPhoneKey(cleanPhone);

  let authUserRow: any = null;
  if (params.authUser?.userId) {
    authUserRow = db
      .prepare('SELECT id, email, full_name, phone, role, member_code, tier FROM users WHERE id = ?')
      .get(params.authUser.userId);
  }

  const authEmail = String(authUserRow?.email || '').toLowerCase();
  const authPhoneKey = normalizeMemberPhoneKey(String(authUserRow?.phone || ''));
  // Only bind directly to session user if non-admin OR email/phone matches session user
  const shouldUseSessionUser =
    Boolean(authUserRow) &&
    (authUserRow.role !== 'admin' ||
      (cleanEmail ? cleanEmail === authEmail : !phoneKey || phoneKey === authPhoneKey));

  if (shouldUseSessionUser && authUserRow) {
    if (cleanPhone && !String(authUserRow.phone || '').trim()) {
      db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(cleanPhone, authUserRow.id);
    }
    return {
      id: Number(authUserRow.id),
      email: authUserRow.email,
      fullName: authUserRow.full_name || cleanName,
      phone: cleanPhone || authUserRow.phone || '',
      memberCode: authUserRow.member_code,
      tier: authUserRow.tier,
      isNewMember: false,
      matchedExisting: true,
      welcomePoints: 0,
    };
  }

  let existingUser: any = null;
  if (cleanEmail) {
    existingUser = db
      .prepare('SELECT id, email, full_name, phone, member_code, tier FROM users WHERE LOWER(TRIM(email)) = ?')
      .get(cleanEmail);
  }
  if (!existingUser && phoneKey.length >= 8) {
    const candidates = db
      .prepare("SELECT id, email, full_name, phone, member_code, tier FROM users WHERE phone IS NOT NULL AND TRIM(phone) != ''")
      .all() as any[];
    existingUser = candidates.find((u) => normalizeMemberPhoneKey(u.phone) === phoneKey) || null;
  }

  if (existingUser) {
    if (cleanPhone && !String(existingUser.phone || '').trim()) {
      db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(cleanPhone, existingUser.id);
    }
    if (cleanEmail) {
      db.prepare('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND LOWER(TRIM(customer_email)) = ?').run(
        Number(existingUser.id),
        cleanEmail
      );
    }
    return {
      id: Number(existingUser.id),
      email: existingUser.email,
      fullName: existingUser.full_name || cleanName,
      phone: cleanPhone || existingUser.phone || '',
      memberCode: existingUser.member_code,
      tier: existingUser.tier,
      isNewMember: false,
      matchedExisting: true,
      welcomePoints: 0,
    };
  }

  let memberCode = `RC-MEM-${Math.floor(100000 + Math.random() * 900000)}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const existsCode = db.prepare('SELECT id FROM users WHERE member_code = ?').get(memberCode);
    if (!existsCode) break;
    memberCode = `RC-MEM-${Math.floor(100000 + Math.random() * 900000)}`;
  }

  const memberEmail = cleanEmail || `${phoneKey || `guest${Date.now()}`}@member.roarcoffee.vn`;
  const randomPasswordHash = hashPassword(crypto.randomBytes(24).toString('hex'));
  const ins = db
    .prepare(`
      INSERT INTO users (email, password_hash, full_name, phone, role, member_code, tier, email_verified)
      VALUES (?, ?, ?, ?, 'customer', ?, 'ROAR Member', 0)
    `)
    .run(memberEmail, randomPasswordHash, cleanName, cleanPhone, memberCode);
  const newUserId = Number(ins.lastInsertRowid);
  const welcomePts = 50;

  db.prepare(`
    INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
    VALUES (?, 'earn_available', ?, ?, ?)
  `).run(
    newUserId,
    welcomePts,
    params.sourceLabelVi || 'Quà chào mừng thành viên mới ROAR CLUB khi đặt đơn hàng đầu tiên',
    params.sourceLabelEn || 'ROAR CLUB welcome bonus points on first order'
  );

  createUserNotification(newUserId, {
    titleVi: `Chào mừng ${cleanName} gia nhập ROAR CLUB!`,
    titleEn: `Welcome ${cleanName} to ROAR CLUB!`,
    messageVi: `Tài khoản thành viên ${memberCode} đã được khởi tạo tự động kèm ${welcomePts} điểm thưởng chào mừng.`,
    messageEn: `Your ROAR Member account (${memberCode}) is now active with ${welcomePts} welcome points.`,
    category: 'loyalty',
    linkUrl: '/account?tab=rewards',
  });

  if (cleanEmail) {
    db.prepare('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND LOWER(TRIM(customer_email)) = ?').run(
      newUserId,
      cleanEmail
    );
  }

  return {
    id: newUserId,
    email: memberEmail,
    fullName: cleanName,
    phone: cleanPhone,
    memberCode,
    tier: 'ROAR Member',
    isNewMember: true,
    matchedExisting: false,
    welcomePoints: welcomePts,
  };
}

function syncUnlinkedOrderCustomers(): void {
  const unlinked = db
    .prepare(
      "SELECT id, customer_name, customer_email, customer_phone FROM orders WHERE user_id IS NULL ORDER BY id ASC"
    )
    .all() as Array<{ id: number; customer_name: string; customer_email: string; customer_phone: string }>;
  if (unlinked.length === 0) return;
  const tx = db.transaction(() => {
    for (const o of unlinked) {
      if (!String(o.customer_email || '').trim() && !String(o.customer_phone || '').trim()) continue;
      const customer = resolveOrCreateOrderCustomer({
        customerName: o.customer_name || 'ROAR Customer',
        customerEmail: o.customer_email || '',
        customerPhone: o.customer_phone || '',
      });
      db.prepare('UPDATE orders SET user_id = ? WHERE id = ? AND user_id IS NULL').run(customer.id, o.id);
    }
  });
  tx();
}

// ---------- CHECKOUT & ORDERS ----------
const orderIdempotencyStore = new Map<string, { expiresAt: number; payload: Record<string, any> }>();
const ORDER_IDEMPOTENCY_TTL_MS = 5 * 60 * 1000;
const ORDER_DEDUPE_WINDOW_MS = 30 * 1000;

function pruneOrderIdempotencyStore(now: number): void {
  if (orderIdempotencyStore.size < 120) return;
  for (const [k, v] of orderIdempotencyStore.entries()) {
    if (v.expiresAt <= now) orderIdempotencyStore.delete(k);
  }
}

app.post('/api/orders', (req: AuthedRequest, res) => {
  const {
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress,
    currency = 'VND',
    items,
    voucherCode,
    pointsToRedeem = 0,
    paymentMethod,
    deliveryPlan = 'once',
    notes = '',
    invoiceInfo,
  } = req.body || {};

  if (!customerName || !customerEmail || !customerPhone || !shippingAddress || !Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Missing required checkout details or items' });
    return;
  }

  const nowMs = Date.now();
  pruneOrderIdempotencyStore(nowMs);
  const rawIdemHeader = String(req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || '').trim().slice(0, 120);
  const itemsSig = items
    .map((it: any) => `${Number(it?.productId || 0)}:${String(it?.sku || '')}:${String(it?.variantLabel || '')}:${Number(it?.quantity || 0)}`)
    .sort()
    .join('|');
  const autoFingerprint = crypto
    .createHash('sha256')
    .update(
      [
        String(customerPhone).trim(),
        String(customerEmail).trim().toLowerCase(),
        String(paymentMethod || 'cod').toLowerCase(),
        String(voucherCode || '').trim().toUpperCase(),
        String(pointsToRedeem || 0),
        itemsSig,
      ].join('::')
    )
    .digest('hex')
    .slice(0, 32);
  const idempotencyKey = rawIdemHeader ? `hdr:${rawIdemHeader}` : `fp:${autoFingerprint}`;
  const idemOwnerScope = req.authUser
    ? `user:${req.authUser.userId}`
    : `guest:${String(customerEmail || customerPhone || '').trim().toLowerCase()}`;
  const idemTenantId = String(req.authUser?.tenantId || 'roar_default').trim();
  const idemCompanyId = String(req.authUser?.companyId || 'roar-hq').trim();
  const idemRequestHash = crypto
    .createHash('sha256')
    .update(
      JSON.stringify({
        ownerScope: idemOwnerScope,
        tenantId: idemTenantId,
        companyId: idemCompanyId,
        autoFingerprint,
      })
    )
    .digest('hex');

  const cachedOrderHit = orderIdempotencyStore.get(idempotencyKey);
  if (cachedOrderHit && cachedOrderHit.expiresAt > nowMs) {
    const cachedMeta = cachedOrderHit as {
      expiresAt: number;
      payload: unknown;
      ownerScope?: string;
      tenantId?: string;
      companyId?: string;
      requestHash?: string;
    };
    if (
      rawIdemHeader &&
      ((cachedMeta.ownerScope && cachedMeta.ownerScope !== idemOwnerScope) ||
        (cachedMeta.tenantId && cachedMeta.tenantId !== idemTenantId) ||
        (cachedMeta.companyId && cachedMeta.companyId !== idemCompanyId) ||
        (cachedMeta.requestHash && cachedMeta.requestHash !== idemRequestHash))
    ) {
      res.status(409).json({
        error: 'Idempotency key đã được sử dụng bởi phiên/khách hàng hoặc nội dung đơn hàng khác.',
      });
      return;
    }
    res.setHeader('X-Idempotent-Replay', 'true');
    res.status(201).json(cachedOrderHit.payload);
    return;
  }
  try {
    const dbIdemRow = db
      .prepare(
        `SELECT order_number, total_vnd, owner_scope, tenant_id, company_id, request_hash, response_json
         FROM roar_order_idempotency WHERE idempotency_key = ?`
      )
      .get(idempotencyKey) as
      | {
          order_number?: string;
          total_vnd?: number;
          owner_scope?: string;
          tenant_id?: string;
          company_id?: string;
          request_hash?: string;
          response_json?: string;
        }
      | undefined;
    if (dbIdemRow?.order_number && rawIdemHeader) {
      if (
        (dbIdemRow.owner_scope && dbIdemRow.owner_scope !== idemOwnerScope) ||
        (dbIdemRow.tenant_id && dbIdemRow.tenant_id !== idemTenantId) ||
        (dbIdemRow.company_id && dbIdemRow.company_id !== idemCompanyId) ||
        (dbIdemRow.request_hash && dbIdemRow.request_hash !== idemRequestHash)
      ) {
        res.status(409).json({
          error: 'Idempotency key đã được sử dụng bởi phiên/khách hàng hoặc nội dung đơn hàng khác.',
        });
        return;
      }
      if (dbIdemRow.response_json) {
        try {
          const parsedReplay = JSON.parse(dbIdemRow.response_json);
          res.setHeader('X-Idempotent-Replay', 'true');
          res.status(201).json({ ...parsedReplay, idempotentReplay: true });
          return;
        } catch {
          // fall back to order row lookup below
        }
      }
      const existingOrder = db
        .prepare('SELECT order_number, total, payment_status, order_status FROM orders WHERE order_number = ?')
        .get(dbIdemRow.order_number) as
        | { order_number: string; total: number; payment_status: string; order_status: string }
        | undefined;
      if (existingOrder) {
        res.setHeader('X-Idempotent-Replay', 'true');
        res.status(201).json({
          ok: true,
          order: {
            orderNumber: existingOrder.order_number,
            total: existingOrder.total,
            paymentStatus: existingOrder.payment_status,
            orderStatus: existingOrder.order_status,
          },
          idempotentReplay: true,
        });
        return;
      }
    }
  } catch (idemReadErr: any) {
    if (rawIdemHeader && !String(idemReadErr?.message || '').includes('no such table')) {
      res.status(503).json({ error: 'Không thể xác minh khóa chống trùng đơn hàng. Vui lòng thử lại.' });
      return;
    }
  }

  const requireInvoice = Boolean(invoiceInfo && invoiceInfo.required);
  const invoiceCompanyName = requireInvoice ? String(invoiceInfo?.companyName || '').trim().slice(0, 180) : '';
  const invoiceTaxId = requireInvoice ? String(invoiceInfo?.taxId || '').trim().slice(0, 32) : '';
  const invoiceCompanyAddress = requireInvoice ? String(invoiceInfo?.companyAddress || '').trim().slice(0, 320) : '';
  const invoiceEmailRaw = requireInvoice
    ? String(invoiceInfo?.invoiceEmail || customerEmail || '').trim().toLowerCase().slice(0, 160)
    : '';

  if (requireInvoice) {
    if (!invoiceCompanyName || !invoiceTaxId || !invoiceCompanyAddress) {
      res.status(400).json({
        error: 'Vui lòng nhập đầy đủ Tên công ty, Mã số thuế (MST) và Địa chỉ xuất hóa đơn VAT.',
      });
      return;
    }
    if (!/^[0-9A-Za-z-]{8,24}$/.test(invoiceTaxId)) {
      res.status(400).json({
        error: 'Mã số thuế (MST) không hợp lệ (cần 8–24 ký tự số hoặc dấu gạch nối, vd: 0312345678).',
      });
      return;
    }
    if (invoiceEmailRaw && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invoiceEmailRaw)) {
      res.status(400).json({ error: 'Email nhận hóa đơn điện tử không hợp lệ.' });
      return;
    }
  }

  const createOrderTx = db.transaction(() => {
    const customerRecord = resolveOrCreateOrderCustomer({
      authUser: req.authUser || null,
      customerName: String(customerName).trim(),
      customerEmail: String(customerEmail).trim().toLowerCase(),
      customerPhone: String(customerPhone).trim(),
    });
    const effectiveUserId = customerRecord.id;

    let subtotal = 0;
    const resolvedItems: Array<{
      productId: number;
      productSlug: string;
      sku: string;
      nameVi: string;
      nameEn: string;
      variantLabel: string;
      quantity: number;
      unitPriceVnd: number;
      lineTotalVnd: number;
      isDigitalVoucher: boolean;
    }> = [];

    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(item.productId)) as any;
      if (!product) throw new Error('Product not found in catalog');
      const qty = Math.max(1, Number(item.quantity || 1));
      const pricingTiers = JSON.parse(product.pricing_tiers_json || '[]');
      const variants = JSON.parse(product.variants_json || '[]') as Array<{
        label: string;
        labelEn?: string;
        sku?: string;
        priceVnd: number;
        stock?: number;
        [key: string]: any;
      }>;

      let unitPriceVnd = product.price_vnd;
      let variantLabel = String(item.variantLabel || 'Standard');
      let resolvedSku = String(product.sku || '');
      let matchedVariantIndex = -1;

      if (Array.isArray(pricingTiers) && pricingTiers.length > 0) {
        const tier = resolveVolumeTier(pricingTiers, qty);
        if (tier) {
          unitPriceVnd = tier.priceVnd;
          variantLabel = `${qty} kg (${tier.labelVi})`;
        } else {
          variantLabel = `${qty} kg`;
        }
      } else {
        matchedVariantIndex = variants.findIndex(
          (v) =>
            (item.sku && v.sku && v.sku === item.sku) ||
            v.label === item.variantLabel ||
            (v.labelEn && v.labelEn === item.variantLabel)
        );
        const matchedVariant = matchedVariantIndex >= 0 ? variants[matchedVariantIndex] : undefined;
        const baseUnitVnd = matchedVariant ? matchedVariant.priceVnd : product.price_vnd;
        const baseUnitUsd = matchedVariant ? matchedVariant.priceUsd : product.price_usd;
        const retailDisc = applyRetailPackDiscount(baseUnitVnd, baseUnitUsd, qty, product.category);
        unitPriceVnd = retailDisc.unitPriceVnd;
        variantLabel = matchedVariant ? matchedVariant.label : String(item.variantLabel || 'Standard');
        if (matchedVariant?.sku) resolvedSku = String(matchedVariant.sku);
      }

      const lineTotalVnd = unitPriceVnd * qty;
      subtotal += lineTotalVnd;
      resolvedItems.push({
        productId: product.id,
        productSlug: String(product.slug || ''),
        sku: resolvedSku,
        nameVi: product.name_vi,
        nameEn: product.name_en,
        variantLabel,
        quantity: qty,
        unitPriceVnd,
        lineTotalVnd,
        isDigitalVoucher: isDigitalGiftVoucherProduct(product),
      });

      const hasVariantStockTracking =
        matchedVariantIndex >= 0 && typeof variants[matchedVariantIndex]?.stock === 'number';

      if (hasVariantStockTracking) {
        const prevVarStock = Math.max(0, Number(variants[matchedVariantIndex].stock || 0));
        const nextVarStock = Math.max(0, prevVarStock - qty);
        variants[matchedVariantIndex] = { ...variants[matchedVariantIndex], stock: nextVarStock };
        const nextTotalInv = variants.reduce((acc, v) => acc + Math.max(0, Number(v.stock ?? 0)), 0);
        const nextProdStatus = nextTotalInv === 0 && product.status === 'active' ? 'out_of_stock' : product.status;
        db.prepare('UPDATE products SET variants_json = ?, inventory = ?, status = ? WHERE id = ?').run(
          JSON.stringify(variants),
          nextTotalInv,
          nextProdStatus,
          product.id
        );
        db.prepare(`
          INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
          VALUES (?, ?, ?, ?, ?, ?, 'order_deduct', ?, ?)
        `).run(
          product.id,
          resolvedSku,
          `${product.name_vi} (${variantLabel})`,
          nextVarStock - prevVarStock,
          prevVarStock,
          nextVarStock,
          `Xuất kho tự động biến thể ${resolvedSku} cho đơn hàng mới`,
          req.authUser?.email || 'checkout'
        );
      } else if (product.inventory > 0) {
        const nextQty = Math.max(0, Number(product.inventory) - qty);
        const nextProdStatus = nextQty === 0 && product.status === 'active' ? 'out_of_stock' : product.status;
        db.prepare('UPDATE products SET inventory = ?, status = ? WHERE id = ?').run(nextQty, nextProdStatus, product.id);
        db.prepare(`
          INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
          VALUES (?, ?, ?, ?, ?, ?, 'order_deduct', ?, ?)
        `).run(
          product.id,
          resolvedSku,
          product.name_vi,
          nextQty - Number(product.inventory),
          Number(product.inventory),
          nextQty,
          `Xuất kho tự động cho đơn hàng mới`,
          req.authUser?.email || 'checkout'
        );
      }
    }

    const isVoucherOnlyOrder = resolvedItems.length > 0 && resolvedItems.every((ri) => ri.isDigitalVoucher);
    const hasDigitalVouchers = resolvedItems.some((ri) => ri.isDigitalVoucher);

    const shippingRow = db.prepare("SELECT value FROM site_settings WHERE key = 'shipping_rules_json'").get() as
      | { value: string }
      | undefined;
    const baseShippingFee = isVoucherOnlyOrder
      ? 0
      : calculateShippingFee(subtotal, {
          shipping_rules_json: shippingRow?.value || '',
        }).feeVnd;
    let shippingFee = baseShippingFee;
    let discountAmount = 0;
    let appliedVoucher = '';
    let redeemedGiftDispatchId: number | null = null;
    let redeemedGameClaimId: number | null = null;
    let redeemedGameGiftNote = '';

    if (voucherCode) {
      const normalizedCode = String(voucherCode).trim().toUpperCase();
      const today = new Date().toISOString().slice(0, 10);
      const giftDispatch = db
        .prepare("SELECT * FROM gift_voucher_dispatches WHERE UPPER(voucher_code) = ? AND status = 'active' AND expires_at >= datetime('now')")
        .get(normalizedCode) as any;

      if (giftDispatch) {
        appliedVoucher = giftDispatch.voucher_code;
        discountAmount = Math.min(subtotal, Number(giftDispatch.face_value_vnd || 0));
        redeemedGiftDispatchId = Number(giftDispatch.id);
      } else if (normalizedCode.startsWith('ROAR-GC-')) {
        const dgc = db
          .prepare("SELECT * FROM digital_gift_cards WHERE UPPER(card_code) = ? AND status = 'active' AND remaining_balance_vnd > 0")
          .get(normalizedCode) as any;
        if (dgc) {
          const usable = Math.min(subtotal, Number(dgc.remaining_balance_vnd || 0));
          const upd = db
            .prepare(`
              UPDATE digital_gift_cards
              SET remaining_balance_vnd = remaining_balance_vnd - ?,
                  status = CASE WHEN remaining_balance_vnd - ? <= 0 THEN 'redeemed' ELSE 'active' END,
                  updated_at = datetime('now')
              WHERE id = ? AND status = 'active' AND remaining_balance_vnd >= ?
            `)
            .run(usable, usable, dgc.id, usable);
          if (upd.changes !== 1) {
            throw new Error('Thẻ quà tặng vừa được sử dụng hoặc không đủ số dư.');
          }
          appliedVoucher = dgc.card_code;
          discountAmount = usable;
        }
      } else {
        const gameGiftClaim = db
          .prepare("SELECT * FROM game_reward_claims WHERE UPPER(claim_code) = ? AND reward_type = 'product_gift' AND status = 'active' AND expires_at >= datetime('now')")
          .get(normalizedCode) as any;
        if (gameGiftClaim && Number(gameGiftClaim.user_id) === Number(effectiveUserId)) {
          const rwCfg = gameGiftClaim.reward_id
            ? (db.prepare('SELECT min_order_value FROM game_rewards WHERE id = ?').get(gameGiftClaim.reward_id) as any)
            : null;
          const minOrder = Number(rwCfg?.min_order_value || 0);
          if (subtotal >= minOrder) {
            appliedVoucher = gameGiftClaim.claim_code;
            redeemedGameClaimId = Number(gameGiftClaim.id);
            redeemedGameGiftNote = `[Quà tặng Mini-Game kèm đơn: ${gameGiftClaim.gift_product_name_vi || gameGiftClaim.reward_label_vi}${gameGiftClaim.gift_product_variant ? ` (${gameGiftClaim.gift_product_variant})` : ''} · Mã ${gameGiftClaim.claim_code}]`;
          } else {
            throw new Error(`Quà tặng Mini-Game áp dụng cho đơn từ ${minOrder.toLocaleString('vi-VN')} ₫ trở lên.`);
          }
        } else {
          const promo = db
            .prepare('SELECT * FROM promotions WHERE UPPER(code) = ? AND active = 1 AND start_date <= ? AND end_date >= ? AND used_count < usage_limit')
            .get(normalizedCode, today, today) as any;
          if (promo && subtotal >= promo.min_order_value && (!promo.member_only || req.authUser)) {
            const promoUpd = db
              .prepare('UPDATE promotions SET used_count = used_count + 1 WHERE id = ? AND used_count < usage_limit')
              .run(promo.id);
            if (promoUpd.changes !== 1) {
              throw new Error('Mã khuyến mãi vừa hết lượt sử dụng.');
            }
            appliedVoucher = promo.code;
            if (promo.discount_type === 'percent') {
              discountAmount = Math.round((subtotal * promo.discount_value) / 100);
              if (promo.max_discount > 0) discountAmount = Math.min(discountAmount, promo.max_discount);
              discountAmount = Math.min(subtotal, discountAmount);
            } else if (promo.discount_type === 'fixed') {
              discountAmount = Math.min(subtotal, promo.discount_value);
            } else if (promo.discount_type === 'free_shipping') {
              shippingFee = 0;
            }
          } else {
            const cubeRule = resolveRoarCubeVoucherRule(normalizedCode);
            const alreadyUsed = cubeRule
              ? (db.prepare('SELECT id FROM orders WHERE UPPER(voucher_code) = ? LIMIT 1').get(normalizedCode) as any)
              : null;
            if (cubeRule && !alreadyUsed && subtotal >= cubeRule.minOrderVnd) {
              appliedVoucher = normalizedCode;
              if (cubeRule.discountType === 'percent') {
                discountAmount = Math.min(subtotal, cubeRule.maxDiscountVnd, Math.round((subtotal * cubeRule.discountValue) / 100));
              } else if (cubeRule.discountType === 'fixed') {
                discountAmount = Math.min(subtotal, cubeRule.discountValue);
              } else if (cubeRule.discountType === 'free_shipping') {
                shippingFee = 0;
              }
            } else {
              throw new Error(`Mã ưu đãi "${normalizedCode}" không hợp lệ, đã hết lượt hoặc chưa đủ giá trị đơn tối thiểu.`);
            }
          }
        }
      }
    }

    const isSubscriptionOrder = deliveryPlan === 'biweekly' || deliveryPlan === 'monthly';
    const subscriptionDiscount = isSubscriptionOrder ? Math.round(subtotal * 0.1) : 0;
    const voucherDiscountOnly = discountAmount;
    discountAmount = Math.min(subtotal, voucherDiscountOnly + subscriptionDiscount);

    let pointsRedeemed = 0;
    let pointsDiscount = 0;
    const requestedPoints = Math.max(0, Math.floor(Number(pointsToRedeem || 0)));

    if (requestedPoints > 0 && req.authUser && paymentMethod !== 'points') {
      const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
      const vndPerPoint = Math.max(1, Number(loyalty?.vnd_per_point || 100));
      const summary = getPointsSummary(req.authUser.userId);
      const remainingSubtotal = Math.max(0, subtotal - discountAmount);
      const maxDiscountByPct = Math.floor((subtotal * (loyalty?.max_redeem_percent || 30)) / 100);
      const maxDiscountVnd = Math.min(maxDiscountByPct, remainingSubtotal);
      const maxPointsByRule = Math.floor(maxDiscountVnd / vndPerPoint);
      pointsRedeemed = Math.min(requestedPoints, summary.available, maxPointsByRule);
      pointsDiscount = pointsRedeemed * vndPerPoint;
    }

    const total = Math.max(0, subtotal - discountAmount - pointsDiscount + shippingFee);
    const orderNumber = `RC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    let initialPaymentStatus = total === 0 ? 'paid' : 'awaiting_payment';
    if (paymentMethod === 'wallet') {
      if (!req.authUser) {
        throw new Error('Vui lòng đăng nhập để thanh toán bằng Ví Thành viên ROAR.');
      }
      if (total > 0) {
        const uWallet = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(req.authUser.userId) as any;
        const currentBal = Number(uWallet?.wallet_balance_vnd || 0);
        if (currentBal < total) {
          throw new Error(`Số dư Ví ROAR (${currentBal.toLocaleString('vi-VN')}₫) không đủ để thanh toán đơn hàng ${total.toLocaleString('vi-VN')}₫.`);
        }
        const debitRes = db
          .prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd - ? WHERE id = ? AND wallet_balance_vnd >= ?')
          .run(total, req.authUser.userId, total);
        if (debitRes.changes !== 1) {
          throw new Error(`Số dư Ví ROAR (${currentBal.toLocaleString('vi-VN')}₫) không đủ để thanh toán đơn hàng ${total.toLocaleString('vi-VN')}₫.`);
        }
        db.prepare(`
          INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
          VALUES (?, 'spend', ?, 0, 0, 0, ?, ?)
        `).run(
          req.authUser.userId,
          -total,
          `Thanh toán đơn hàng ${orderNumber}`,
          orderNumber
        );
      }
      initialPaymentStatus = 'paid';
    } else if (paymentMethod === 'points') {
      if (!req.authUser) {
        throw new Error('Vui lòng đăng nhập để mua hàng bằng Điểm thưởng ROAR.');
      }
      const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
      const vndPerPoint = Math.max(1, Number(loyalty?.vnd_per_point || 100));
      const summary = getPointsSummary(req.authUser.userId);
      const pointsNeeded = Math.ceil(total / vndPerPoint);
      if (summary.available < pointsNeeded) {
        throw new Error(`Bạn cần ${pointsNeeded.toLocaleString('vi-VN')} điểm để thanh toán đơn này (hiện có ${summary.available.toLocaleString('vi-VN')} điểm).`);
      }
      pointsRedeemed = pointsNeeded;
      pointsDiscount = total;
      initialPaymentStatus = 'paid';
    }

    const initialOrderStatus = isVoucherOnlyOrder && initialPaymentStatus === 'paid' ? 'Completed' : 'Pending';

    const orderResult = db
      .prepare(`
        INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
          currency, subtotal, discount_amount, points_redeemed, points_discount, shipping_fee, total,
          voucher_code, payment_method, payment_status, order_status, notes,
          require_invoice, invoice_company_name, invoice_tax_id, invoice_company_address, invoice_email
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        orderNumber,
        effectiveUserId,
        String(customerName).trim(),
        String(customerEmail).trim().toLowerCase(),
        String(customerPhone).trim(),
        String(shippingAddress).trim(),
        currency || 'VND',
        subtotal,
        discountAmount,
        pointsRedeemed,
        pointsDiscount,
        shippingFee,
        total,
        appliedVoucher,
        paymentMethod || 'cod',
        initialPaymentStatus,
        initialOrderStatus,
        [String(notes || '').trim(), redeemedGameGiftNote].filter(Boolean).join(' '),
        requireInvoice ? 1 : 0,
        invoiceCompanyName,
        invoiceTaxId,
        invoiceCompanyAddress,
        invoiceEmailRaw
      );

    const orderId = Number(orderResult.lastInsertRowid);
    if (redeemedGiftDispatchId) {
      const upd = db
        .prepare("UPDATE gift_voucher_dispatches SET status = 'redeemed', redeemed_order_id = ?, redeemed_at = datetime('now') WHERE id = ? AND status = 'active'")
        .run(orderId, redeemedGiftDispatchId);
      if (upd.changes !== 1) {
        throw new Error('Gift voucher was already redeemed');
      }
    }
    if (redeemedGameClaimId) {
      const updClaim = db
        .prepare("UPDATE game_reward_claims SET status = 'redeemed', redeemed_order_id = ?, redeemed_at = datetime('now') WHERE id = ? AND status = 'active'")
        .run(orderId, redeemedGameClaimId);
      if (updClaim.changes !== 1) {
        throw new Error('Game gift reward was already redeemed');
      }
    } else if (appliedVoucher) {
      db.prepare("UPDATE game_reward_claims SET status = 'redeemed', redeemed_order_id = ?, redeemed_at = datetime('now') WHERE UPPER(promo_code) = ? AND user_id = ? AND status = 'active'").run(
        orderId,
        appliedVoucher.toUpperCase(),
        effectiveUserId
      );
    }
    const insertItem = db.prepare(`
      INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ri of resolvedItems) {
      insertItem.run(orderId, ri.productId, ri.sku, ri.nameVi, ri.nameEn, ri.variantLabel, ri.quantity, ri.unitPriceVnd, ri.lineTotalVnd);
    }

    if (isSubscriptionOrder && effectiveUserId && resolvedItems.length > 0) {
      const subItem = resolvedItems[0];
      const subFreqDays = deliveryPlan === 'biweekly' ? 14 : 30;
      const subDiscountPct = subFreqDays <= 14 ? 15 : 12;
      const nextDate = new Date(Date.now() + subFreqDays * 86400000).toISOString().slice(0, 10);
      const subProd = db.prepare('SELECT slug FROM products WHERE id = ?').get(subItem.productId) as any;
      if (subProd?.slug) {
        db.prepare(`
          INSERT INTO coffee_subscriptions (
            user_id, product_slug, product_name_vi, product_name_en, variant_label, grind_type,
            quantity, frequency_days, unit_price_vnd, discount_pct, status, shipping_address, next_delivery_date, total_deliveries
          ) VALUES (?, ?, ?, ?, ?, 'whole_bean', ?, ?, ?, ?, 'active', ?, ?, 1)
        `).run(
          effectiveUserId,
          subProd.slug,
          subItem.nameVi,
          subItem.nameEn,
          subItem.variantLabel,
          Math.max(1, Math.min(20, Math.round(subItem.quantity))),
          subFreqDays,
          subItem.unitPriceVnd,
          subDiscountPct,
          String(shippingAddress || '').trim().slice(0, 300),
          nextDate
        );
      }
    }

    if (pointsRedeemed > 0 && req.authUser) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
        VALUES (?, ?, 'redeem', ?, ?, ?)
      `).run(
        req.authUser.userId,
        orderId,
        -pointsRedeemed,
        `Quy đổi ${pointsRedeemed} điểm cho đơn hàng ${orderNumber}`,
        `Redeemed ${pointsRedeemed} points on order ${orderNumber}`
      );
    }

    const issuedDispatches: any[] = [];
    if (hasDigitalVouchers) {
      const dispatchStatus: 'active' | 'pending_payment' = initialPaymentStatus === 'paid' ? 'active' : 'pending_payment';
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
      const cleanEmail = String(customerEmail).trim().toLowerCase();
      const cleanName = String(customerName).trim();
      const cleanPhone = String(customerPhone).trim();
      const insertDispatch = db.prepare(`
        INSERT INTO gift_voucher_dispatches (
          order_id, order_number, product_id, product_slug, voucher_code, purchase_mode, delivery_channel,
          sender_user_id, sender_name, sender_email, sender_phone, recipient_name, recipient_contact,
          gift_message, face_value_vnd, status, expires_at
        ) VALUES (?, ?, ?, ?, ?, 'self', 'email', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const ri of resolvedItems) {
        if (!ri.isDigitalVoucher) continue;
        const issueQty = Math.min(20, Math.max(1, Math.floor(ri.quantity)));
        for (let q = 0; q < issueQty; q++) {
          const code = generateGiftVoucherCode();
          const ins = insertDispatch.run(
            orderId,
            orderNumber,
            ri.productId,
            ri.productSlug,
            code,
            effectiveUserId,
            cleanName,
            cleanEmail,
            cleanPhone,
            cleanName,
            cleanEmail || cleanPhone,
            String(notes || '').trim().slice(0, 240),
            ri.unitPriceVnd,
            dispatchStatus,
            expiresAt
          );
          issuedDispatches.push({
            id: Number(ins.lastInsertRowid),
            order_id: orderId,
            order_number: orderNumber,
            product_id: ri.productId,
            product_slug: ri.productSlug,
            product_name_vi: ri.nameVi,
            product_name_en: ri.nameEn,
            voucher_code: code,
            purchase_mode: 'self',
            delivery_channel: 'email',
            sender_name: cleanName,
            recipient_name: cleanName,
            recipient_contact: cleanEmail || cleanPhone,
            gift_message: String(notes || '').trim().slice(0, 240),
            face_value_vnd: ri.unitPriceVnd,
            status: dispatchStatus,
            expires_at: expiresAt,
          });
        }
      }
    }

    const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
    const syncedCustomerTier = syncUserTierInDb(effectiveUserId);
    const tierRow = db.prepare('SELECT point_multiplier FROM membership_tiers WHERE name = ?').get(syncedCustomerTier) as { point_multiplier: number } | undefined;
    const mult = tierRow?.point_multiplier || 1.0;
    const netEligible = Math.max(0, subtotal - discountAmount - pointsDiscount);
    const earnedPoints = Math.floor((netEligible / 10000) * (loyalty?.points_per_10k_vnd || 1) * mult);
    const expDays = Math.max(30, Math.floor(Number(loyalty?.expiration_days || 365)));
    if (earnedPoints > 0) {
      if (initialOrderStatus === 'Completed') {
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
          VALUES (?, ?, 'earn_available', ?, 'order_cashback', ?, ?, datetime('now', ?))
        `).run(
          effectiveUserId,
          orderId,
          earnedPoints,
          `Tích điểm hoàn tất đơn E-Voucher ${orderNumber}`,
          `Earned points from completed E-Voucher order ${orderNumber}`,
          `+${expDays} days`
        );
        db.prepare('UPDATE orders SET points_awarded = ? WHERE id = ?').run(earnedPoints, orderId);
      } else {
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
          VALUES (?, ?, 'earn_pending', ?, 'order_cashback', ?, ?)
        `).run(
          effectiveUserId,
          orderId,
          earnedPoints,
          `Điểm chờ duyệt từ đơn hàng ${orderNumber} (Cộng chính thức khi hoàn tất)`,
          `Pending points for order ${orderNumber} (Credited upon completion)`
        );
      }
    }

    const orderGameBonusPoints = subtotal >= 100000 ? 40 : 0;
    if (orderGameBonusPoints > 0) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
        VALUES (?, ?, 'earn_available', ?, 'order_cashback', ?, ?)
      `).run(
        effectiveUserId,
        orderId,
        orderGameBonusPoints,
        `Thưởng +${orderGameBonusPoints} điểm ROAR Play (đổi +2 lượt chơi Mini-Game) từ đơn ${orderNumber}`,
        `Instant +${orderGameBonusPoints} ROAR Play bonus points (+2 Mini-Game plays) from order ${orderNumber}`
      );
    }

    if (issuedDispatches.length > 0 && initialPaymentStatus === 'paid') {
      const codeList = issuedDispatches.map((d) => d.voucher_code).join(', ');
      createUserNotification(effectiveUserId, {
        titleVi: `Đã kích hoạt ${issuedDispatches.length} mã E-Voucher (${orderNumber})`,
        titleEn: `Activated ${issuedDispatches.length} E-Voucher code(s) (${orderNumber})`,
        messageVi: `Thanh toán hoàn tất! Mã E-Voucher điện tử của bạn: ${codeList}. Bạn có thể sao chép và dùng ngay trong Ví Voucher.`,
        messageEn: `Payment complete! Your E-Voucher code(s): ${codeList}. Ready to use in My Vouchers.`,
        category: 'promo',
        linkUrl: '/account?tab=vouchers',
      });
    } else {
      createUserNotification(effectiveUserId, {
        titleVi: `Đã tiếp nhận đơn hàng ${orderNumber}`,
        titleEn: `Order ${orderNumber} received`,
        messageVi: `Đơn hàng trị giá ${total.toLocaleString('vi-VN')} ₫ đang chờ xác nhận.${orderGameBonusPoints > 0 ? ` Bạn được tặng ngay +${orderGameBonusPoints} điểm ROAR (+2 lượt chơi Mini-Game).` : ''}`,
        messageEn: `Your order totaling ${total.toLocaleString('en-US')} VND is awaiting confirmation.${orderGameBonusPoints > 0 ? ` +${orderGameBonusPoints} instant ROAR Play points (+2 Mini-Game plays) credited.` : ''}`,
        category: 'order',
        linkUrl: issuedDispatches.length > 0 ? '/account?tab=vouchers' : '/play',
      });
    }

    const freshUserRow = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(effectiveUserId) as any;
    const freshPoints = getPointsSummary(effectiveUserId);
    const freshWalletBalanceVnd = Number(freshUserRow?.wallet_balance_vnd || 0);

    // B01 Parity: Register every Website / Checkout order into canonical lifecycle, event log & outbox inside the SAME transaction
    const qtySumRow = db.prepare('SELECT COALESCE(SUM(quantity), 0) AS q FROM order_items WHERE order_id = ?').get(orderId) as { q?: number } | undefined;
    registerOrderInCanonicalLifecycle(db, {
      orderNumber,
      initialStatus: initialOrderStatus,
      sourceChannel: req.body?.ambassadorCode ? 'affiliate' : 'web_shop',
      tenantId: req.authUser?.tenantId || 'roar_default',
      companyId: req.authUser?.companyId || 'roar-hq',
      orderedQtyTotal: Number(qtySumRow?.q || 0),
      totalVnd: Number(total || 0),
      paymentMethod: String(paymentMethod || 'cod'),
      actorEmail: String(customerEmail).trim().toLowerCase(),
      eventMetadata: { orderId, paymentStatus: initialPaymentStatus },
    });

    return {
      order: {
        orderId,
        orderNumber,
        total,
        subtotal,
        discountAmount,
        voucherDiscount: voucherDiscountOnly,
        subscriptionDiscount,
        pointsRedeemed,
        pointsDiscount,
        shippingFee,
        paymentStatus: initialPaymentStatus,
        orderStatus: initialOrderStatus,
        orderBonusPoints: orderGameBonusPoints,
        paymentMethod: String(paymentMethod || 'cod'),
        customerEmail: String(customerEmail).trim().toLowerCase(),
        walletBalanceVnd: freshWalletBalanceVnd,
        invoiceInfo: requireInvoice
          ? {
              required: true,
              companyName: invoiceCompanyName,
              taxId: invoiceTaxId,
              companyAddress: invoiceCompanyAddress,
              invoiceEmail: invoiceEmailRaw,
            }
          : { required: false },
      },
      giftDispatches: maskGiftDispatches(issuedDispatches),
      updatedWalletBalanceVnd: freshWalletBalanceVnd,
      updatedPoints: freshPoints,
      membership: {
        isNewMember: customerRecord.isNewMember,
        matchedExisting: customerRecord.matchedExisting,
        memberCode: customerRecord.memberCode,
        tier: customerRecord.tier,
        fullName: customerRecord.fullName,
        welcomePoints: customerRecord.welcomePoints,
      },
      newCustomerRecord: customerRecord.isNewMember ? customerRecord : null,
    };
  });

  try {
    const created = createOrderTx();
    syncWebsiteOrderToErpRealtime(
      created.order.orderId,
      `Website ROAR (${String(req.body?.customerName || 'Khách lẻ').trim()})`
    );
    void dispatchOperationalAlert(db, {
      eventType: 'new_order',
      title: `Đơn hàng mới ${created.order.orderNumber} (${Number(created.order.total || 0).toLocaleString('vi-VN')}₫)`,
      message: `Khách: ${String(req.body?.customerName || 'Khách ROAR').trim()} · Thanh toán: ${String(req.body?.paymentMethod || 'cod').toUpperCase()} · ${created.order.paymentStatus}`,
      meta: { orderNumber: created.order.orderNumber, total: created.order.total },
    });
    let authPayload: { token: string; user: any } | undefined;
    if (!req.authUser && created.newCustomerRecord) {
      const m = created.newCustomerRecord;
      const token = signSessionToken({ userId: m.id, email: m.email, role: 'customer' });
      setSessionCookie(req, res, token);
      authPayload = {
        token,
        user: {
          id: m.id,
          email: m.email,
          fullName: m.fullName,
          phone: m.phone,
          role: 'customer',
          memberCode: m.memberCode,
          tier: m.tier,
          emailVerified: false,
          points: { available: m.welcomePoints, pending: 0, redeemed: 0, expired: 0, expiringSoon: 0 },
          walletBalanceVnd: 0,
        },
      };
    }
    // Credit ROAR Ambassador Mini-Shop 8% commission if order came via /dai-su/:code
    try {
      const incomingAmbCode = String(req.body?.ambassadorCode || '').trim();
      if (incomingAmbCode) {
        const buyerUserId = req.authUser?.userId || created.newCustomerRecord?.id || null;
        creditAffiliateOrderCommission(
          db,
          { createUserNotification },
          {
            ambassadorCode: incomingAmbCode,
            orderId: created.order.orderId,
            orderNumber: created.order.orderNumber,
            buyerUserId,
            buyerName: String(req.body?.customerName || 'Khách ROAR').trim(),
            eligibleSubtotalVnd: Math.max(0, Number(created.order.subtotal || 0) - Number(created.order.discountAmount || 0)),
          }
        );
      }
    } catch {
      // non-fatal affiliate commission hook
    }

    // Trigger Referral Rewards: First-order +50,000 VND Wallet bonus + recurring F1 (5%–12%) & F2 (2%–5%) commission points
    try {
      const buyerEmail = String(created.order.customerEmail || '').trim().toLowerCase();
      const buyerUserId = req.authUser?.userId || created.newCustomerRecord?.id || null;
      const eligibleVnd = Math.max(
        0,
        Number(created.order.subtotal || 0) - Number(created.order.discountAmount || 0) - Number(created.order.pointsDiscount || 0)
      );
      settleReferralOrderRewards({
        orderId: created.order.orderId,
        orderNumber: created.order.orderNumber,
        buyerUserId,
        buyerEmail,
        buyerName: String(req.body?.customerName || 'Khách ROAR').trim(),
        eligibleVnd: eligibleVnd > 0 ? eligibleVnd : Number(created.order.total || 0),
      });
    } catch {
      // non-fatal referral bonus hook
    }

    dispatchOrderConfirmationEmail({
      customerEmail: created.order.customerEmail,
      customerName: String(customerName).trim(),
      orderNumber: created.order.orderNumber,
      totalVnd: created.order.total,
      paymentMethod: created.order.paymentMethod,
      memberCode: created.membership?.memberCode,
      giftDispatches: created.giftDispatches,
      invoiceInfo: created.order.invoiceInfo,
    });
    scheduleSnapshotSync(db);
    const responseBody = {
      ok: true,
      order: created.order,
      giftDispatches: created.giftDispatches,
      updatedWalletBalanceVnd: created.updatedWalletBalanceVnd,
      updatedPoints: created.updatedPoints,
      membership: created.membership,
      ...(authPayload ? { auth: authPayload } : {}),
    };
    const replayPayload = {
      ok: true,
      order: created.order,
      giftDispatches: created.giftDispatches,
      updatedWalletBalanceVnd: created.updatedWalletBalanceVnd,
      updatedPoints: created.updatedPoints,
      membership: created.membership,
      idempotentReplay: true,
    };
    orderIdempotencyStore.set(idempotencyKey, {
      expiresAt: Date.now() + (rawIdemHeader ? ORDER_IDEMPOTENCY_TTL_MS : ORDER_DEDUPE_WINDOW_MS),
      payload: replayPayload,
      ownerScope: idemOwnerScope,
      tenantId: idemTenantId,
      companyId: idemCompanyId,
      requestHash: idemRequestHash,
    } as any);
    try {
      const insIdem = db.prepare(
        `INSERT INTO roar_order_idempotency (
          idempotency_key, order_number, user_id, total_vnd, owner_scope, tenant_id, company_id, channel, request_hash, response_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'web_shop', ?, ?)`
      ).run(
        idempotencyKey,
        String(created.order.orderNumber || ''),
        req.authUser?.userId || null,
        Number(created.order.total || 0),
        idemOwnerScope,
        idemTenantId,
        idemCompanyId,
        idemRequestHash,
        JSON.stringify(replayPayload)
      );
      if (insIdem.changes === 0 && rawIdemHeader) {
        throw new Error('Không thể lưu khóa chống trùng đơn hàng.');
      }
    } catch (idemWriteErr: any) {
      if (rawIdemHeader) {
        console.error('[idempotency] failed to persist key:', idemWriteErr?.message || idemWriteErr);
      }
    }
    res.status(201).json(responseBody);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Unable to create order' });
  }
});

// ---------- GIFTPOP-STYLE GIFT VOUCHER CHECKOUT & DISPATCH ----------

app.post('/api/gift-vouchers/checkout', (req: AuthedRequest, res) => {
  const {
    productId,
    productSlug = '',
    purchaseMode = 'gift',
    deliveryChannel = 'zalo_sms',
    senderName,
    senderEmail = '',
    senderPhone = '',
    recipients = [],
    selfQuantity = 1,
    giftMessage = '',
    promoCode = '',
    pointsToRedeem = 0,
    paymentMethod = 'vietqr',
  } = req.body || {};

  const mode = purchaseMode === 'self' ? 'self' : 'gift';
  const channel = deliveryChannel === 'email' ? 'email' : 'zalo_sms';

  let product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(productId)) as any;
  if (!product && productSlug) {
    product = db.prepare('SELECT * FROM products WHERE slug = ?').get(String(productSlug).trim()) as any;
  }
  if (!isDigitalGiftVoucherProduct(product)) {
    res.status(404).json({ error: 'Sản phẩm Gift Voucher không tồn tại' });
    return;
  }

  let authUserRow: any = null;
  if (req.authUser) {
    authUserRow = db.prepare('SELECT id, full_name, email, phone, member_code, tier, wallet_balance_vnd FROM users WHERE id = ?').get(req.authUser.userId);
  }

  const finalSenderName = String(senderName || authUserRow?.full_name || '').trim();
  const finalSenderEmail = String(senderEmail || authUserRow?.email || '').trim().toLowerCase();
  const finalSenderPhone = String(senderPhone || authUserRow?.phone || '').trim();
  const senderPhoneKey = normalizeMemberPhoneKey(finalSenderPhone);

  if (!finalSenderName || (!finalSenderEmail && !finalSenderPhone)) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên và số điện thoại hoặc email của người mua.' });
    return;
  }
  if (finalSenderEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(finalSenderEmail)) {
    res.status(400).json({ error: 'Địa chỉ Email người mua không hợp lệ.' });
    return;
  }

  let normalizedRecipients: Array<{ name: string; contact: string }> = [];
  if (mode === 'self') {
    const qty = Math.min(20, Math.max(1, Math.floor(Number(selfQuantity || 1))));
    const contact = channel === 'email' ? (finalSenderEmail || finalSenderPhone) : (finalSenderPhone || finalSenderEmail);
    if (!contact) {
      res.status(400).json({ error: 'Vui lòng nhập thông tin nhận E-Voucher của bạn.' });
      return;
    }
    for (let i = 0; i < qty; i++) {
      normalizedRecipients.push({ name: finalSenderName, contact });
    }
  } else {
    if (!Array.isArray(recipients) || recipients.length === 0 || recipients.length > 20) {
      res.status(400).json({ error: 'Vui lòng thêm từ 1 đến 20 người nhận Voucher.' });
      return;
    }
    for (const r of recipients) {
      const rName = String(r?.name || '').trim();
      const rContact = String(r?.contact || '').trim();
      if (!rName || !rContact) {
        res.status(400).json({ error: 'Mỗi người nhận cần nhập đầy đủ tên và SĐT Zalo hoặc Email.' });
        return;
      }
      normalizedRecipients.push({ name: rName.slice(0, 80), contact: rContact.slice(0, 120) });
    }
  }

  const cleanGiftMsg = String(giftMessage || '').trim().slice(0, 300);
  const allowedMethods = new Set(['vietqr', 'vnpay_qr', 'zalopay', 'momo', 'shopeepay', 'wallet', 'points']);
  const finalMethod = allowedMethods.has(String(paymentMethod)) ? String(paymentMethod) : 'vietqr';

  const tx = db.transaction(() => {
    const resolvedCustomer = resolveOrCreateOrderCustomer({
      authUser: req.authUser || null,
      customerName: finalSenderName,
      customerEmail: finalSenderEmail,
      customerPhone: finalSenderPhone,
      sourceLabelVi: 'Quà chào mừng thành viên mới ROAR CLUB khi đặt E-Voucher',
      sourceLabelEn: 'ROAR CLUB welcome bonus points on first E-Voucher order',
    });
    const effectiveUserId = resolvedCustomer.id;
    const isNewMember = resolvedCustomer.isNewMember;
    const matchedExisting = resolvedCustomer.matchedExisting;
    const memberRecord = {
      id: resolvedCustomer.id,
      email: resolvedCustomer.email,
      fullName: resolvedCustomer.fullName,
      phone: resolvedCustomer.phone,
      memberCode: resolvedCustomer.memberCode,
      tier: resolvedCustomer.tier,
      welcomePoints: resolvedCustomer.welcomePoints,
    };

    const unitPriceVnd = Number(product.price_vnd || 0);
    const qty = normalizedRecipients.length;
    const subtotal = unitPriceVnd * qty;
    let discountAmount = 0;
    let appliedPromo = '';

    if (promoCode) {
      const normalizedCode = String(promoCode).trim().toUpperCase();
      const today = new Date().toISOString().slice(0, 10);
      const promo = db
        .prepare("SELECT * FROM promotions WHERE UPPER(code) = ? AND active = 1 AND start_date <= ? AND end_date >= ? AND used_count < usage_limit AND discount_type != 'free_shipping'")
        .get(normalizedCode, today, today) as any;
      if (promo && subtotal >= promo.min_order_value && (!promo.member_only || req.authUser)) {
        appliedPromo = promo.code;
        if (promo.discount_type === 'percent') {
          discountAmount = Math.round((subtotal * promo.discount_value) / 100);
          if (promo.max_discount > 0) discountAmount = Math.min(discountAmount, promo.max_discount);
        } else if (promo.discount_type === 'fixed') {
          discountAmount = Math.min(subtotal, promo.discount_value);
        }
        db.prepare('UPDATE promotions SET used_count = used_count + 1 WHERE id = ?').run(promo.id);
      }
    }

    let pointsRedeemed = 0;
    let pointsDiscount = 0;
    const requestedPoints = Math.max(0, Math.floor(Number(pointsToRedeem || 0)));
    if (requestedPoints > 0 && req.authUser && finalMethod !== 'points') {
      const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
      const vndPerPoint = Math.max(1, Number(loyalty?.vnd_per_point || 100));
      const summary = getPointsSummary(req.authUser.userId);
      const remainingSubtotal = Math.max(0, subtotal - discountAmount);
      const maxDiscountVnd = Math.min(Math.floor((subtotal * (loyalty?.max_redeem_percent || 30)) / 100), remainingSubtotal);
      const maxPointsByRule = Math.floor(maxDiscountVnd / vndPerPoint);
      pointsRedeemed = Math.min(requestedPoints, summary.available, maxPointsByRule);
      pointsDiscount = pointsRedeemed * vndPerPoint;
    }

    const total = Math.max(0, subtotal - discountAmount - pointsDiscount);
    const orderNumber = `RC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    let initialPaymentStatus = 'awaiting_payment';
    let initialOrderStatus = 'Pending';
    let dispatchStatus: 'pending_payment' | 'active' = 'pending_payment';

    if (finalMethod === 'wallet') {
      if (!req.authUser) {
        throw new Error('Vui lòng đăng nhập để thanh toán bằng Ví Thành viên ROAR.');
      }
      if (total > 0) {
        const uWallet = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(req.authUser.userId) as any;
        const currentBal = Number(uWallet?.wallet_balance_vnd || 0);
        if (currentBal < total) {
          throw new Error(`Số dư Ví ROAR (${currentBal.toLocaleString('vi-VN')}₫) không đủ để thanh toán (${total.toLocaleString('vi-VN')}₫).`);
        }
        const debitRes = db
          .prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd - ? WHERE id = ? AND wallet_balance_vnd >= ?')
          .run(total, req.authUser.userId, total);
        if (debitRes.changes === 0) {
          throw new Error(`Số dư Ví ROAR (${currentBal.toLocaleString('vi-VN')}₫) không đủ để thanh toán (${total.toLocaleString('vi-VN')}₫).`);
        }
        db.prepare(`
          INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
          VALUES (?, 'spend', ?, 0, 0, 0, ?, ?)
        `).run(req.authUser.userId, -total, `Mua / Tặng Gift Voucher ${orderNumber}`, orderNumber);
      }
      initialPaymentStatus = 'paid';
      initialOrderStatus = 'Completed';
      dispatchStatus = 'active';
    } else if (finalMethod === 'points') {
      if (!req.authUser) {
        throw new Error('Vui lòng đăng nhập để đổi bằng Điểm thưởng ROAR.');
      }
      const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
      const vndPerPoint = Math.max(1, Number(loyalty?.vnd_per_point || 100));
      const summary = getPointsSummary(req.authUser.userId);
      const pointsNeeded = Math.ceil(total / vndPerPoint);
      if (summary.available < pointsNeeded) {
        throw new Error(`Bạn cần ${pointsNeeded.toLocaleString('vi-VN')} điểm để thanh toán (hiện có ${summary.available.toLocaleString('vi-VN')} điểm).`);
      }
      pointsRedeemed = pointsNeeded;
      pointsDiscount = total;
      initialPaymentStatus = 'paid';
      initialOrderStatus = 'Completed';
      dispatchStatus = 'active';
    } else if (total === 0) {
      initialPaymentStatus = 'paid';
      initialOrderStatus = 'Completed';
      dispatchStatus = 'active';
    }

    const channelLabel = channel === 'email' ? 'Email' : 'SMS / Zalo';
    const shippingSummary = `[E-Voucher Digital Dispatch · ${channelLabel}] ${mode === 'gift' ? `Tặng ${qty} người nhận` : 'Mua cho bản thân'}`;
    const orderNote = [
      `[Giftpop E-Voucher · ${mode === 'gift' ? 'Mua tặng' : 'Mua cho tôi'} · ${channelLabel}]`,
      cleanGiftMsg ? `Lời chúc: "${cleanGiftMsg}"` : '',
      `Người nhận: ${normalizedRecipients.map((r) => `${r.name} (${r.contact})`).join(', ')}`,
    ]
      .filter(Boolean)
      .join(' | ');

    const resolvedOrderEmail =
      finalSenderEmail || memberRecord?.email || `${senderPhoneKey || 'guest'}@member.roarcoffee.vn`;

    const orderInsert = db
      .prepare(`
        INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone, shipping_address,
          currency, subtotal, discount_amount, points_redeemed, points_discount, shipping_fee, total,
          voucher_code, payment_method, payment_status, order_status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, 'VND', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        orderNumber,
        effectiveUserId,
        finalSenderName,
        resolvedOrderEmail,
        finalSenderPhone || resolvedOrderEmail,
        shippingSummary,
        subtotal,
        discountAmount,
        pointsRedeemed,
        pointsDiscount,
        total,
        appliedPromo,
        finalMethod,
        initialPaymentStatus,
        initialOrderStatus,
        orderNote
      );

    const orderId = Number(orderInsert.lastInsertRowid);
    db.prepare(`
      INSERT INTO order_items (order_id, product_id, sku, product_name_vi, product_name_en, variant_label, quantity, unit_price_vnd, line_total_vnd)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      orderId,
      product.id,
      product.sku,
      product.name_vi,
      product.name_en,
      `E-Voucher (${unitPriceVnd.toLocaleString('vi-VN')}₫) · ${channelLabel}`,
      qty,
      unitPriceVnd,
      subtotal
    );

    if (pointsRedeemed > 0 && req.authUser) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
        VALUES (?, ?, 'redeem', ?, ?, ?)
      `).run(
        req.authUser.userId,
        orderId,
        -pointsRedeemed,
        `Quy đổi ${pointsRedeemed} điểm cho đơn Gift Voucher ${orderNumber}`,
        `Redeemed ${pointsRedeemed} points on Gift Voucher order ${orderNumber}`
      );
    }

    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
    const insertDispatch = db.prepare(`
      INSERT INTO gift_voucher_dispatches (
        order_id, order_number, product_id, product_slug, voucher_code, purchase_mode, delivery_channel,
        sender_user_id, sender_name, sender_email, sender_phone, recipient_name, recipient_contact,
        gift_message, face_value_vnd, status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const dispatches: any[] = [];
    for (const r of normalizedRecipients) {
      const voucherCode = generateGiftVoucherCode();
      const ins = insertDispatch.run(
        orderId,
        orderNumber,
        product.id,
        product.slug,
        voucherCode,
        mode,
        channel,
        effectiveUserId,
        finalSenderName,
        resolvedOrderEmail,
        finalSenderPhone,
        r.name,
        r.contact,
        cleanGiftMsg,
        unitPriceVnd,
        dispatchStatus,
        expiresAt
      );
      dispatches.push({
        id: Number(ins.lastInsertRowid),
        order_id: orderId,
        order_number: orderNumber,
        product_id: product.id,
        product_slug: product.slug,
        voucher_code: voucherCode,
        purchase_mode: mode,
        delivery_channel: channel,
        sender_name: finalSenderName,
        recipient_name: r.name,
        recipient_contact: r.contact,
        gift_message: cleanGiftMsg,
        face_value_vnd: unitPriceVnd,
        status: dispatchStatus,
        expires_at: expiresAt,
      });
    }

    if (effectiveUserId) {
      createUserNotification(effectiveUserId, {
        titleVi: dispatchStatus === 'active' ? `Đã kích hoạt ${qty} E-Voucher (${orderNumber})` : `Đã tạo đơn E-Voucher ${orderNumber}`,
        titleEn: dispatchStatus === 'active' ? `Activated ${qty} E-Voucher(s) (${orderNumber})` : `Gift Voucher order ${orderNumber} created`,
        messageVi:
          dispatchStatus === 'active'
            ? `Các mã quà tặng ${dispatches.map((d) => d.voucher_code).join(', ')} đã sẵn sàng gửi đến người nhận.`
            : `Đơn quà tặng trị giá ${total.toLocaleString('vi-VN')}₫ đang chờ xác nhận thanh toán QR để kích hoạt mã.`,
        messageEn:
          dispatchStatus === 'active'
            ? `Voucher codes ${dispatches.map((d) => d.voucher_code).join(', ')} are active and ready to share.`
            : `Gift order totaling ${total.toLocaleString('en-US')} VND is awaiting QR payment verification.`,
        category: 'promo',
        linkUrl: '/account?tab=vouchers',
      });
    }

    const freshWalletRow = db.prepare('SELECT wallet_balance_vnd FROM users WHERE id = ?').get(effectiveUserId) as any;
    const freshWalletBalanceVnd = Number(freshWalletRow?.wallet_balance_vnd || 0);
    const freshPoints = getPointsSummary(effectiveUserId);

    return {
      order: {
        orderId,
        orderNumber,
        subtotal,
        discountAmount,
        pointsDiscount,
        shippingFee: 0,
        total,
        walletBalanceVnd: freshWalletBalanceVnd,
        paymentMethod: finalMethod,
        paymentStatus: initialPaymentStatus,
        orderStatus: initialOrderStatus,
        customerEmail: resolvedOrderEmail,
        customerPhone: finalSenderPhone,
      },
      dispatches: maskGiftDispatches(dispatches),
      updatedWalletBalanceVnd: freshWalletBalanceVnd,
      updatedPoints: freshPoints,
      membership: memberRecord
        ? {
            isNewMember,
            matchedExisting,
            memberCode: memberRecord.memberCode,
            tier: memberRecord.tier,
            fullName: memberRecord.fullName,
            email: isNewMember ? memberRecord.email : undefined,
            phone: isNewMember ? memberRecord.phone : undefined,
            welcomePoints: isNewMember ? memberRecord.welcomePoints : 0,
          }
        : { isNewMember: false, matchedExisting: false },
      newMemberRecord: isNewMember ? memberRecord : null,
    };
  });

  try {
    const result = tx();
    let authPayload: { token: string; user: any } | undefined;
    if (!req.authUser && result.newMemberRecord) {
      const m = result.newMemberRecord;
      const token = signSessionToken({ userId: m.id, email: m.email, role: 'customer' });
      setSessionCookie(req, res, token);
      authPayload = {
        token,
        user: {
          id: m.id,
          email: m.email,
          fullName: m.fullName,
          phone: m.phone,
          role: 'customer',
          memberCode: m.memberCode,
          tier: m.tier,
          emailVerified: false,
          points: { available: m.welcomePoints, pending: 0, redeemed: 0, expired: 0, expiringSoon: 0 },
          walletBalanceVnd: 0,
        },
      };
    }
    const { newMemberRecord: _omit, ...publicPayload } = result;
    dispatchOrderConfirmationEmail({
      customerEmail: publicPayload.order.customerEmail,
      customerName: publicPayload.membership?.fullName || finalSenderName,
      orderNumber: publicPayload.order.orderNumber,
      totalVnd: publicPayload.order.total,
      paymentMethod: publicPayload.order.paymentMethod,
      memberCode: publicPayload.membership?.memberCode,
      giftDispatches: publicPayload.dispatches,
    });
    if (publicPayload.order.paymentStatus === 'paid' && Array.isArray(publicPayload.dispatches)) {
      dispatchGiftVoucherCodesEmail({
        orderNumber: publicPayload.order.orderNumber,
        senderName: publicPayload.membership?.fullName || finalSenderName,
        buyerEmail: publicPayload.order.customerEmail,
        skipBuyerEmail: true,
        dispatches: publicPayload.dispatches,
      });
    }
    scheduleSnapshotSync(db);
    res.status(201).json({ ok: true, ...publicPayload, ...(authPayload ? { auth: authPayload } : {}) });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Không thể khởi tạo đơn Gift Voucher.' });
  }
});

app.get('/api/gift-vouchers/mine', requireAuth, (req: AuthedRequest, res) => {
  const userRow = db.prepare('SELECT id, email, phone FROM users WHERE id = ?').get(req.authUser!.userId) as any;
  const rows = db
    .prepare(`
      SELECT d.*, p.name_vi as product_name_vi, p.name_en as product_name_en, p.image_key as product_image_key,
             o.payment_status as parent_payment_status, o.order_status as parent_order_status
      FROM gift_voucher_dispatches d
      LEFT JOIN products p ON p.id = d.product_id
      LEFT JOIN orders o ON o.id = d.order_id
      WHERE d.sender_user_id = ?
         OR (LOWER(d.sender_email) != '' AND LOWER(d.sender_email) = ?)
         OR (LOWER(d.recipient_contact) != '' AND (LOWER(d.recipient_contact) = ? OR d.recipient_contact = ?))
      ORDER BY d.id DESC
      LIMIT 60
    `)
    .all(
      req.authUser!.userId,
      String(userRow?.email || '').toLowerCase(),
      String(userRow?.email || '').toLowerCase(),
      String(userRow?.phone || '')
    ) as any[];

  // Auto-heal any pending_payment voucher whose parent order is already paid or Completed
  for (const row of rows) {
    const parentPaid = row.parent_payment_status === 'paid' || row.parent_payment_status === 'paid_wallet';
    const parentCompleted = row.parent_order_status === 'Completed';
    const parentCancelled = row.parent_order_status === 'Cancelled' || row.parent_order_status === 'Returned';
    if (row.status === 'pending_payment' && !parentCancelled && (parentPaid || parentCompleted)) {
      db.prepare("UPDATE gift_voucher_dispatches SET status = 'active' WHERE id = ?").run(row.id);
      row.status = 'active';
    }
  }
  res.json({ dispatches: maskGiftDispatches(rows) });
});

app.post('/api/orders/:orderNumber/confirm-payment-reference', (req, res) => {
  const { email, transactionRef = '' } = req.body || {};
  const order = db
    .prepare('SELECT * FROM orders WHERE order_number = ? AND LOWER(customer_email) = ?')
    .get(req.params.orderNumber, String(email || '').trim().toLowerCase()) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  const refNote = transactionRef
    ? ` [Customer QR/Wallet Ref: ${String(transactionRef).trim()}]`
    : ' [Customer reported QR/Wallet transfer completed - pending reconciliation]';
  db.prepare("UPDATE orders SET payment_status = 'pending_verification', notes = notes || ?, updated_at = datetime('now') WHERE id = ?").run(
    refNote,
    order.id
  );
  if (order.user_id) {
    createUserNotification(order.user_id, {
      titleVi: `Đã ghi nhận thanh toán đơn ${order.order_number}`,
      titleEn: `Payment reference logged for ${order.order_number}`,
      messageVi: 'Hệ thống đang đối soát giao dịch QR / Ví điện tử của bạn và sẽ duyệt đơn trong thời gian sớm nhất.',
      messageEn: 'We have logged your QR / e-wallet transfer reference and are verifying your order.',
      category: 'order',
      linkUrl: '/account?tab=orders',
    });
  }
  syncWebsiteOrderToErpRealtime(order.id, 'Website Thanh toán QR/CK');
  res.json({ ok: true, paymentStatus: 'pending_verification' });
});

app.get('/api/orders/track', (req, res) => {
  const rawOrderNumber = String(req.query.orderNumber || '').trim();
  const rawPhone = String(req.query.phone || '').trim();
  const rawEmail = String(req.query.email || '').trim().toLowerCase();
  const rawQuery = String(req.query.q || '').trim();

  if (!rawOrderNumber && !rawPhone && !rawEmail && !rawQuery) {
    res.status(400).json({ error: 'Vui lòng nhập Mã đơn hàng, Số điện thoại hoặc Email để tra cứu.' });
    return;
  }

  const normalizeDigits = (val: string) => val.replace(/\D/g, '');
  const buildPhonePatterns = (val: string): string[] => {
    const d = normalizeDigits(val);
    if (!d) return [];
    const candidates = new Set<string>([d]);
    if (d.startsWith('84') && d.length >= 10) {
      candidates.add(`0${d.slice(2)}`);
    } else if (d.startsWith('0') && d.length >= 10) {
      candidates.add(`84${d.slice(1)}`);
    }
    return Array.from(candidates);
  };

  let matchingOrders: any[] = [];
  const phoneNormalizedSql = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(customer_phone, ' ', ''), '-', ''), '.', ''), '+', ''), '(', '')";

  if (rawOrderNumber && rawEmail) {
    matchingOrders = db
      .prepare('SELECT * FROM orders WHERE UPPER(TRIM(order_number)) = ? AND LOWER(TRIM(customer_email)) = ? ORDER BY id DESC')
      .all(rawOrderNumber.toUpperCase(), rawEmail) as any[];
  } else if (rawOrderNumber) {
    matchingOrders = db
      .prepare('SELECT * FROM orders WHERE UPPER(TRIM(order_number)) = ? ORDER BY id DESC')
      .all(rawOrderNumber.toUpperCase()) as any[];
  } else if (rawEmail) {
    matchingOrders = db
      .prepare('SELECT * FROM orders WHERE LOWER(TRIM(customer_email)) = ? ORDER BY id DESC LIMIT 20')
      .all(rawEmail) as any[];
  } else if (rawPhone) {
    const patterns = buildPhonePatterns(rawPhone);
    if (patterns.length > 0) {
      const placeholders = patterns.map(() => `${phoneNormalizedSql} = ?`).join(' OR ');
      matchingOrders = db
        .prepare(`SELECT * FROM orders WHERE (${placeholders}) ORDER BY id DESC LIMIT 20`)
        .all(...patterns) as any[];
    }
  } else if (rawQuery) {
    if (rawQuery.includes('@')) {
      matchingOrders = db
        .prepare('SELECT * FROM orders WHERE LOWER(TRIM(customer_email)) = ? ORDER BY id DESC LIMIT 20')
        .all(rawQuery.toLowerCase()) as any[];
    } else {
      const byOrderNo = db
        .prepare('SELECT * FROM orders WHERE UPPER(TRIM(order_number)) = ? ORDER BY id DESC')
        .all(rawQuery.toUpperCase()) as any[];
      if (byOrderNo.length > 0) {
        matchingOrders = byOrderNo;
      } else {
        const patterns = buildPhonePatterns(rawQuery);
        if (patterns.length > 0) {
          const placeholders = patterns.map(() => `${phoneNormalizedSql} = ?`).join(' OR ');
          matchingOrders = db
            .prepare(`SELECT * FROM orders WHERE (${placeholders}) ORDER BY id DESC LIMIT 20`)
            .all(...patterns) as any[];
        }
      }
    }
  }

  if (!matchingOrders || matchingOrders.length === 0) {
    res.status(404).json({ error: 'Không tìm thấy đơn hàng phù hợp với thông tin đã nhập.' });
    return;
  }

  const enriched = matchingOrders.map((o) => ({
    ...o,
    shipping_tracking: buildLiveShippingTracking(o),
    items: db
      .prepare(
        "SELECT oi.*, p.image_key as product_image_key, p.slug as product_slug, p.category as product_category, CASE WHEN (p.pricing_tiers_json IS NOT NULL AND p.pricing_tiers_json != '[]' AND p.pricing_tiers_json != '') THEN 'kg' ELSE 'unit' END as unit FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?"
      )
      .all(o.id),
    gift_dispatches: maskGiftDispatches(
      db.prepare('SELECT * FROM gift_voucher_dispatches WHERE order_id = ? ORDER BY id ASC').all(o.id) as any[]
    ),
  }));

  res.json({ orders: enriched, order: enriched[0] });
});

app.get('/api/orders/shipping-status', (req, res) => {
  const rawOrderId = String(req.query.orderId || req.query.orderNumber || '').trim().toUpperCase();
  const rawEmail = String(req.query.email || '').trim().toLowerCase();

  if (!rawOrderId || !rawEmail) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ Mã đơn hàng (Order ID) và Email đặt hàng.' });
    return;
  }

  const order = db
    .prepare('SELECT * FROM orders WHERE UPPER(TRIM(order_number)) = ? AND LOWER(TRIM(customer_email)) = ? ORDER BY id DESC LIMIT 1')
    .get(rawOrderId, rawEmail) as any;

  if (!order) {
    res.status(404).json({ error: 'Không tìm thấy đơn hàng khớp với Mã đơn hàng và Email đã nhập.' });
    return;
  }

  const items = db
    .prepare(
      "SELECT oi.*, p.image_key as product_image_key, p.slug as product_slug, p.category as product_category, CASE WHEN (p.pricing_tiers_json IS NOT NULL AND p.pricing_tiers_json != '[]' AND p.pricing_tiers_json != '') THEN 'kg' ELSE 'unit' END as unit FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?"
    )
    .all(order.id);

  const shipping = buildLiveShippingTracking(order);
  res.json({
    ok: true,
    shipping,
    order: {
      ...order,
      shipping_tracking: shipping,
      items,
    },
  });
});

function settleOrderCancellationOrReturn(order: any, nextStatus: 'Cancelled' | 'Returned', actorEmail: string): void {
  const id = Number(order.id);
  const orderItems = db
    .prepare('SELECT product_id, sku, variant_label, quantity FROM order_items WHERE order_id = ?')
    .all(id) as Array<{
      product_id: number;
      sku?: string;
      variant_label?: string;
      quantity: number;
    }>;
  for (const item of orderItems) {
    const prod = db
      .prepare('SELECT id, sku, name_vi, inventory, status, variants_json FROM products WHERE id = ?')
      .get(item.product_id) as any;
    if (prod) {
      let variants: any[] = [];
      try {
        variants = JSON.parse(prod.variants_json || '[]');
      } catch {
        variants = [];
      }
      const matchIdx = Array.isArray(variants)
        ? variants.findIndex(
            (v: any) =>
              typeof v?.stock === 'number' &&
              ((item.sku && v.sku && v.sku === item.sku) ||
                (item.variant_label && (v.label === item.variant_label || v.labelEn === item.variant_label)))
          )
        : -1;

      if (matchIdx >= 0) {
        const prevVarStock = Math.max(0, Number(variants[matchIdx].stock || 0));
        const nextVarStock = prevVarStock + item.quantity;
        variants[matchIdx] = { ...variants[matchIdx], stock: nextVarStock };
        const nextTotalInv = variants.reduce((acc: number, v: any) => acc + Math.max(0, Number(v.stock ?? 0)), 0);
        const nextProdStatus = prod.status === 'out_of_stock' && nextTotalInv > 0 ? 'active' : prod.status;
        db.prepare('UPDATE products SET variants_json = ?, inventory = ?, status = ? WHERE id = ?').run(
          JSON.stringify(variants),
          nextTotalInv,
          nextProdStatus,
          item.product_id
        );
        db.prepare(`
          INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
          VALUES (?, ?, ?, ?, ?, ?, 'order_cancel_restock', ?, ?)
        `).run(
          prod.id,
          variants[matchIdx].sku || item.sku || prod.sku,
          `${prod.name_vi} (${variants[matchIdx].label || item.variant_label || ''})`,
          item.quantity,
          prevVarStock,
          nextVarStock,
          `Hoàn kho tự động biến thể từ đơn ${order.order_number} (${nextStatus})`,
          actorEmail
        );
      } else {
        const nextQty = Number(prod.inventory || 0) + item.quantity;
        const nextProdStatus = prod.status === 'out_of_stock' && nextQty > 0 ? 'active' : prod.status;
        db.prepare('UPDATE products SET inventory = ?, status = ? WHERE id = ?').run(nextQty, nextProdStatus, item.product_id);
        db.prepare(`
          INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
          VALUES (?, ?, ?, ?, ?, ?, 'order_cancel_restock', ?, ?)
        `).run(
          prod.id,
          item.sku || prod.sku,
          prod.name_vi,
          item.quantity,
          Number(prod.inventory || 0),
          nextQty,
          `Hoàn kho tự động từ đơn ${order.order_number} (${nextStatus})`,
          actorEmail
        );
      }
    } else {
      db.prepare('UPDATE products SET inventory = inventory + ? WHERE id = ?').run(item.quantity, item.product_id);
    }
  }

  // Cancel unredeemed Gift Vouchers purchased in this order, and restore any Gift Voucher/Game Claim/Promo redeemed ON this order
  db.prepare("UPDATE gift_voucher_dispatches SET status = 'cancelled' WHERE order_id = ? AND status IN ('pending_payment', 'active')").run(id);
  db.prepare("UPDATE gift_voucher_dispatches SET status = 'active', redeemed_order_id = NULL, redeemed_at = NULL WHERE redeemed_order_id = ? AND status = 'redeemed'").run(id);
  db.prepare("UPDATE game_reward_claims SET status = 'active', redeemed_order_id = NULL, redeemed_at = NULL WHERE redeemed_order_id = ? AND status = 'redeemed'").run(id);
  if (order.voucher_code) {
    db.prepare('UPDATE promotions SET used_count = MAX(0, used_count - 1) WHERE UPPER(code) = ?').run(
      String(order.voucher_code).trim().toUpperCase()
    );
  }

  // Remove pending points tied to this order
  db.prepare("DELETE FROM points_ledger WHERE order_id = ? AND entry_type = 'earn_pending'").run(id);

  // Refund ROAR Wallet payment idempotently
  if (order.user_id && order.payment_method === 'wallet' && order.payment_status === 'paid' && Number(order.total || 0) > 0) {
    const refundRef = `REFUND-${order.order_number}`;
    const alreadyRefunded = db.prepare('SELECT id FROM wallet_transactions WHERE reference_code = ? LIMIT 1').get(refundRef);
    if (!alreadyRefunded) {
      const refundAmt = Number(order.total || 0);
      db.prepare('UPDATE users SET wallet_balance_vnd = wallet_balance_vnd + ? WHERE id = ?').run(refundAmt, order.user_id);
      db.prepare(`
        INSERT INTO wallet_transactions (user_id, tx_type, amount_vnd, bonus_vnd, bonus_pct, points_delta, note, reference_code)
        VALUES (?, 'refund', ?, 0, 0, 0, ?, ?)
      `).run(
        order.user_id,
        refundAmt,
        `Hoàn tiền Ví ROAR từ đơn ${order.order_number} (${nextStatus})`,
        refundRef
      );
      db.prepare("UPDATE orders SET payment_status = 'refunded', updated_at = datetime('now') WHERE id = ?").run(id);
      createUserNotification(order.user_id, {
        titleVi: `Đã hoàn ${refundAmt.toLocaleString('vi-VN')}₫ vào Ví ROAR (Đơn ${order.order_number})`,
        titleEn: `Refunded ${refundAmt.toLocaleString('en-US')} VND to ROAR Wallet (${order.order_number})`,
        messageVi: `Số tiền thanh toán bằng Ví ROAR cho đơn ${order.order_number} đã được hoàn lại toàn bộ vào số dư ví của bạn.`,
        messageEn: `Your ROAR Wallet payment for order ${order.order_number} has been fully refunded to your wallet.`,
        category: 'order',
        linkUrl: '/account?tab=wallet',
      });
    }
  }

  // Refund redeemed ROAR Points idempotently
  if (order.user_id && Number(order.points_redeemed || 0) > 0) {
    const refundDescVi = `Hoàn lại ${Number(order.points_redeemed)} điểm đã đổi cho đơn ${order.order_number}`;
    const alreadyRefundedPts = db
      .prepare("SELECT id FROM points_ledger WHERE order_id = ? AND entry_type = 'earn_available' AND description_vi = ? LIMIT 1")
      .get(id, refundDescVi);
    if (!alreadyRefundedPts) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
        VALUES (?, ?, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
      `).run(
        order.user_id,
        id,
        Number(order.points_redeemed),
        refundDescVi,
        `Refunded ${Number(order.points_redeemed)} redeemed points from ${nextStatus.toLowerCase()} order ${order.order_number}`
      );
    }
  }

  // Reverse any awarded completion points OR instant +40 ROAR Play order bonus points idempotently
  if (order.user_id) {
    const earnedRows = db
      .prepare("SELECT COALESCE(SUM(points), 0) as totalEarned FROM points_ledger WHERE order_id = ? AND entry_type = 'earn_available' AND points > 0 AND description_vi NOT LIKE 'Hoàn lại %'")
      .get(id) as { totalEarned: number };
    const totalToReverse = Math.max(Number(order.points_awarded || 0), Number(earnedRows?.totalEarned || 0));
    if (totalToReverse > 0) {
      const alreadyReversed = db.prepare("SELECT id FROM points_ledger WHERE order_id = ? AND entry_type = 'reverse' LIMIT 1").get(id);
      if (!alreadyReversed) {
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
          VALUES (?, ?, 'reverse', ?, ?, ?)
        `).run(
          order.user_id,
          id,
          -totalToReverse,
          `Hoàn trừ điểm thưởng do đơn hàng ${order.order_number} bị ${nextStatus}`,
          `Reversed reward points for ${nextStatus.toLowerCase()} order ${order.order_number}`
        );
      }
    }
    syncUserTierInDb(order.user_id);
  }
}

app.post('/api/orders/:orderNumber/request-action', requireAuth, (req: AuthedRequest, res) => {
  const { action } = req.body || {};
  const order = db
    .prepare('SELECT * FROM orders WHERE order_number = ? AND user_id = ?')
    .get(req.params.orderNumber, req.authUser!.userId) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  if (action === 'cancel' && (order.order_status === 'Pending' || order.order_status === 'Confirmed')) {
    db.transaction(() => {
      const upd = db
        .prepare("UPDATE orders SET order_status = 'Cancelled', updated_at = datetime('now') WHERE id = ? AND order_status IN ('Pending', 'Confirmed')")
        .run(order.id);
      if (upd.changes !== 1) return;
      settleOrderCancellationOrReturn(order, 'Cancelled', req.authUser?.email || 'customer');
    })();
    scheduleSnapshotSync(db);
    syncWebsiteOrderToErpRealtime(order.id, `Khách hủy đơn (${req.authUser?.email || order.customer_email})`);
    void dispatchOperationalAlert(db, {
      eventType: 'cancel_return',
      title: `Khách hủy đơn ${order.order_number}`,
      message: `${req.authUser?.email || order.customer_email} vừa hủy đơn ${order.order_number} (${Number(order.total || 0).toLocaleString('vi-VN')}₫). Hệ thống đã tự động hoàn kho/ví/điểm.`,
      meta: { orderNumber: order.order_number, action: 'cancel' },
    });
    res.json({ ok: true, status: 'Cancelled' });
    return;
  }
  if (action === 'return' && order.order_status === 'Completed') {
    db.prepare("UPDATE orders SET notes = notes || ' [Return Requested]', updated_at = datetime('now') WHERE id = ?").run(order.id);
    syncWebsiteOrderToErpRealtime(order.id, `Yêu cầu đổi trả (${req.authUser?.email || order.customer_email})`);
    void dispatchOperationalAlert(db, {
      eventType: 'cancel_return',
      title: `Yêu cầu Đổi/Trả đơn ${order.order_number}`,
      message: `${req.authUser?.email || order.customer_email} gửi yêu cầu đổi trả cho đơn ${order.order_number}.`,
      meta: { orderNumber: order.order_number, action: 'return' },
    });
    res.json({ ok: true, status: 'Return Requested' });
    return;
  }
  res.status(400).json({ error: 'Action not allowed for current order status' });
});

// ---------- B2B / OEM / EXPORT / CONTACT / NEWSLETTER ----------
app.post('/api/b2b/inquiries', (req, res) => {
  const {
    inquiryType,
    companyName = '',
    contactName: rawContactName,
    fullName,
    email,
    phone,
    country: rawCountry,
    countryOrRegion,
    businessType = '',
    productSku = '',
    packagingOption = '',
    estimatedVolume = '',
    message,
  } = req.body || {};

  const contactName = rawContactName || fullName || '';
  const country = rawCountry || countryOrRegion || 'Vietnam';

  if (!inquiryType || !contactName || !email || !phone || !message) {
    res.status(400).json({ error: 'Please complete all required inquiry fields' });
    return;
  }
  const validTypes = [
    'sample_request',
    'green_quotation',
    'wholesale_partner',
    'horeca',
    'oem_private_label',
    'export_inquiry',
    'corporate_gifting',
    'contact',
  ];
  if (!validTypes.includes(inquiryType)) {
    res.status(400).json({ error: 'Invalid inquiry type' });
    return;
  }

  const result = db
    .prepare(`
      INSERT INTO b2b_inquiries (
        inquiry_type, company_name, contact_name, email, phone, country,
        business_type, product_sku, packaging_option, estimated_volume, message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      inquiryType,
      String(companyName).trim(),
      String(contactName).trim(),
      String(email).trim().toLowerCase(),
      String(phone).trim(),
      String(country).trim(),
      String(businessType).trim(),
      String(productSku).trim(),
      String(packagingOption).trim(),
      String(estimatedVolume).trim(),
      String(message).trim()
    );

  const inquiryId = Number(result.lastInsertRowid);
  syncWebsiteLeadToErpRealtime({
    code: `WEB-B2B-${inquiryId}`,
    fullName: String(contactName).trim() || String(companyName).trim(),
    phone: String(phone).trim(),
    email: String(email).trim().toLowerCase(),
    companyName: String(companyName).trim(),
    sourceChannel: `Website B2B (${inquiryType})`,
    inquiryType,
    notes: `${String(productSku).trim() ? `SKU: ${String(productSku).trim()} · ` : ''}${String(estimatedVolume).trim() ? `Sản lượng: ${String(estimatedVolume).trim()} · ` : ''}${String(message).trim()}`.trim(),
  });
  dispatchB2BInquiryEmail({
    inquiryId,
    inquiryType,
    companyName: String(companyName).trim(),
    contactName: String(contactName).trim(),
    email: String(email).trim().toLowerCase(),
    phone: String(phone).trim(),
    productSku: String(productSku).trim(),
    estimatedVolume: String(estimatedVolume).trim(),
    message: String(message).trim(),
  });
  res.status(201).json({ ok: true, id: inquiryId, inquiryId });
});

app.post('/api/newsletter', (req, res) => {
  const { email, lang = 'vi' } = req.body || {};
  if (!email || !String(email).includes('@')) {
    res.status(400).json({ error: 'Valid email address is required' });
    return;
  }
  const normalized = String(email).trim().toLowerCase();
  db.prepare('INSERT OR IGNORE INTO newsletter_subscribers (email, lang) VALUES (?, ?)').run(normalized, lang === 'en' ? 'en' : 'vi');
  res.status(201).json({ ok: true });
});

// ---------- JOURNAL ----------
function isSafeImageKeyOrUrl(val: unknown): string {
  const s = String(val || '').trim().slice(0, 600);
  if (!s) return '';
  if (/^(javascript|data|vbscript):/i.test(s)) return '';
  return s;
}

function parseJournalGalleryJson(raw: unknown): Array<{ imageKey: string; captionVi: string; captionEn: string }> {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw || '[]') : Array.isArray(raw) ? raw : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, 10)
      .map((item: any) => ({
        imageKey: isSafeImageKeyOrUrl(item?.imageKey),
        captionVi: String(item?.captionVi || '').trim().slice(0, 400),
        captionEn: String(item?.captionEn || item?.captionVi || '').trim().slice(0, 400),
      }))
      .filter((item) => Boolean(item.imageKey));
  } catch {
    return [];
  }
}

function isSafeHttpSourceUrl(raw: unknown): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString().slice(0, 600);
  } catch {
    return '';
  }
  return '';
}

const JOURNAL_WORKFLOW_STATES = new Set(['draft', 'qc_pending', 'published', 'archived']);
const JOURNAL_WORKFLOW_TRANSITIONS: Record<string, Set<string>> = {
  draft: new Set(['qc_pending', 'archived']),
  qc_pending: new Set(['draft', 'published', 'archived']),
  published: new Set(['archived', 'draft']),
  archived: new Set(['draft']),
};

function mapJournalRow(a: any) {
  let tags: string[] = [];
  try {
    tags = JSON.parse(a.tags_json || '[]');
  } catch {
    tags = [];
  }
  const published = Number(a.published ?? 1);
  const rawWorkflow = String(a.workflow_status || '').trim().toLowerCase();
  const workflow_status = JOURNAL_WORKFLOW_STATES.has(rawWorkflow)
    ? rawWorkflow
    : published === 1
      ? 'published'
      : 'draft';
  const stream = resolveArticleStream({ stream: a.stream, series: a.series });
  return {
    ...a,
    tags,
    gallery: parseJournalGalleryJson(a.gallery_json),
    chart_type: String(a.chart_type || ''),
    cms_edited: Number(a.cms_edited || 0),
    published,
    stream,
    series: String(a.series || ''),
    workflow_status,
    source_url: String(a.source_url || ''),
    source_label: String(a.source_label || ''),
    import_hash: String(a.import_hash || ''),
    qc_note: String(a.qc_note || ''),
    qc_checked_by: String(a.qc_checked_by || ''),
    bulletin_date: String(a.bulletin_date || ''),
    ordinal: Number(a.ordinal || 0),
    contract_month: a.contract_month == null || a.contract_month === '' ? null : Number(a.contract_month),
    contract_year: a.contract_year == null || a.contract_year === '' ? null : Number(a.contract_year),
    price_value: a.price_value == null || a.price_value === '' ? null : Number(a.price_value),
    price_currency: String(a.price_currency || 'USD'),
    price_unit: String(a.price_unit || ''),
    market_observations: normalizeMarketObservations(a.market_observations_json),
    revision_version: Number(a.revision_version || 1),
    updated_at: String(a.updated_at || ''),
  };
}

function escapeMarketSitemapXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

app.get('/sitemap-market.xml', (req, res) => {
  const base = resolvePublicBaseUrl(req).replace(/\/+$/, '');
  const rows = db
    .prepare(
      `SELECT slug, series, stream, updated_at, published_at
       FROM journal_articles
       WHERE published = 1 AND (workflow_status IS NULL OR workflow_status = '' OR workflow_status = 'published')
       ORDER BY CASE WHEN bulletin_date <> '' THEN bulletin_date ELSE published_at END DESC, id DESC`
    )
    .all() as any[];
  const marketRows = rows.filter((r) => resolveArticleStream(r) === 'market_news');
  const urls = [
    `  <url>\n    <loc>${escapeMarketSitemapXml(`${base}/ban-tin-thi-truong`)}</loc>\n    <xhtml:link rel="alternate" hreflang="vi" href="${escapeMarketSitemapXml(`${base}/ban-tin-thi-truong`)}" />\n    <xhtml:link rel="alternate" hreflang="en" href="${escapeMarketSitemapXml(`${base}/en/ban-tin-thi-truong`)}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeMarketSitemapXml(`${base}/ban-tin-thi-truong`)}" />\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>`,
  ];
  for (const row of marketRows) {
    const safeSlug = encodeURIComponent(String(row.slug || ''));
    if (!safeSlug) continue;
    const viUrl = `${base}/ban-tin-thi-truong/${safeSlug}`;
    const enUrl = `${base}/en/ban-tin-thi-truong/${safeSlug}`;
    const lastmod = String(row.updated_at || row.published_at || '').slice(0, 10);
    urls.push(
      `  <url>\n    <loc>${escapeMarketSitemapXml(viUrl)}</loc>${lastmod ? `\n    <lastmod>${escapeMarketSitemapXml(lastmod)}</lastmod>` : ''}\n    <xhtml:link rel="alternate" hreflang="vi" href="${escapeMarketSitemapXml(viUrl)}" />\n    <xhtml:link rel="alternate" hreflang="en" href="${escapeMarketSitemapXml(enUrl)}" />\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeMarketSitemapXml(viUrl)}" />\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`
    );
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(xml);
});

app.get('/api/journal', (req, res) => {
  const { category, series, stream, search } = req.query;
  let sql = `SELECT * FROM journal_articles WHERE published = 1 AND (workflow_status IS NULL OR workflow_status = '' OR workflow_status = 'published')`;
  const params: any[] = [];
  if (category && category !== 'all') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (series && series !== 'all') {
    sql += ' AND LOWER(series) = LOWER(?)';
    params.push(String(series).trim());
  }
  if (search) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    sql += ' AND (LOWER(title_vi) LIKE ? OR LOWER(title_en) LIKE ? OR LOWER(excerpt_vi) LIKE ? OR LOWER(excerpt_en) LIKE ?)';
    params.push(q, q, q, q);
  }
  sql += ' ORDER BY CASE WHEN bulletin_date <> \'\' THEN bulletin_date ELSE published_at END DESC, id DESC';
  let articles = db.prepare(sql).all(...params).map(mapJournalRow);
  if (stream && stream !== 'all') {
    const targetStream = normalizeEditorialStream(stream);
    articles = articles.filter((a) => a.stream === targetStream);
  }
  res.json({ articles });
});

app.get('/api/journal/:slug', (req, res) => {
  const article = db
    .prepare(
      `SELECT * FROM journal_articles
       WHERE slug = ? AND published = 1 AND (workflow_status IS NULL OR workflow_status = '' OR workflow_status = 'published')`
    )
    .get(req.params.slug) as any;
  if (!article) {
    res.status(404).json({ error: 'Article not found' });
    return;
  }
  const mapped = mapJournalRow(article);
  const requestedStream = req.query.stream ? String(req.query.stream).trim() : '';
  if (requestedStream && requestedStream !== 'all') {
    if (mapped.stream !== normalizeEditorialStream(requestedStream)) {
      res.status(404).json({ error: 'Article not found in this stream' });
      return;
    }
  }
  const related = db
    .prepare(
      `SELECT * FROM journal_articles
       WHERE id != ? AND published = 1 AND (workflow_status IS NULL OR workflow_status = '' OR workflow_status = 'published')
       ORDER BY CASE WHEN category = ? THEN 0 ELSE 1 END, published_at DESC, id DESC LIMIT 12`
    )
    .all(article.id, article.category)
    .map(mapJournalRow)
    .filter((r) => r.stream === mapped.stream)
    .slice(0, 3);
  res.json({
    article: mapped,
    related,
  });
});

const HANDBOOK_TOPIC_LABELS: Record<string, { vi: string; en: string }> = {
  phin: { vi: 'Pha Phin & Gu Việt', en: 'Vietnamese Phin' },
  espresso: { vi: 'Espresso & Quầy Bar', en: 'Espresso & Bar' },
  manual: { vi: 'Pour-Over & Pha Thủ Công', en: 'Manual & Cold Brew' },
  science: { vi: 'Nước, Cỡ Xay & Bảo Quản', en: 'Water, Grind & Care' },
  instant: { vi: 'Pha Nhanh & Tiện Lợi', en: 'Instant & Travel' },
};

function parseStringArrayJson(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 30);
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 30);
      }
    } catch {
      return [];
    }
  }
  return [];
}

function mapBrewingHandbookRow(row: any) {
  let spec = { dose: '', water: '', temp: '', time: '', grindVi: '', grindEn: '' };
  try {
    const parsed = typeof row.spec_json === 'string' ? JSON.parse(row.spec_json) : row.spec_json;
    if (parsed && typeof parsed === 'object') {
      spec = {
        dose: String(parsed.dose || ''),
        water: String(parsed.water || ''),
        temp: String(parsed.temp || ''),
        time: String(parsed.time || ''),
        grindVi: String(parsed.grindVi || ''),
        grindEn: String(parsed.grindEn || parsed.grindVi || ''),
      };
    }
  } catch {
    // default empty spec
  }
  const topic = HANDBOOK_TOPIC_LABELS[row.topic] ? row.topic : 'phin';
  return {
    id: Number(row.id),
    slug: String(row.slug || ''),
    topic,
    topicVi: String(row.topic_vi || HANDBOOK_TOPIC_LABELS[topic].vi),
    topicEn: String(row.topic_en || HANDBOOK_TOPIC_LABELS[topic].en),
    titleVi: String(row.title_vi || ''),
    titleEn: String(row.title_en || row.title_vi || ''),
    excerptVi: String(row.excerpt_vi || ''),
    excerptEn: String(row.excerpt_en || row.excerpt_vi || ''),
    readMinutes: Number(row.read_minutes || 4),
    coverImageKey: String(row.cover_image_key || 'journal_phin_ritual'),
    spec,
    introVi: parseStringArrayJson(row.intro_vi_json),
    introEn: parseStringArrayJson(row.intro_en_json),
    stepsVi: parseStringArrayJson(row.steps_vi_json),
    stepsEn: parseStringArrayJson(row.steps_en_json),
    baristaTipVi: String(row.barista_tip_vi || ''),
    baristaTipEn: String(row.barista_tip_en || row.barista_tip_vi || ''),
    primaryProductSlug: String(row.primary_product_slug || 'roar-phin-heritage'),
    secondaryProductSlug: String(row.secondary_product_slug || 'roar-dam-bold'),
    upsellHeadlineVi: String(row.upsell_headline_vi || ''),
    upsellHeadlineEn: String(row.upsell_headline_en || row.upsell_headline_vi || ''),
    upsellReasonVi: String(row.upsell_reason_vi || ''),
    upsellReasonEn: String(row.upsell_reason_en || row.upsell_reason_vi || ''),
    sortOrder: Number(row.sort_order || 0),
    cmsEdited: Number(row.cms_edited || 0),
    published: Number(row.published ?? 1),
    updatedAt: String(row.updated_at || ''),
  };
}

app.get('/api/brewing-handbook', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM brewing_handbook_articles WHERE published = 1 ORDER BY sort_order ASC, id ASC')
    .all() as any[];
  res.json({ articles: rows.map(mapBrewingHandbookRow) });
});

app.get('/api/brewing-handbook/:slug', (req, res) => {
  const row = db
    .prepare('SELECT * FROM brewing_handbook_articles WHERE slug = ? AND published = 1')
    .get(req.params.slug) as any;
  if (!row) {
    res.status(404).json({ error: 'Brewing guide not found' });
    return;
  }
  res.json({ article: mapBrewingHandbookRow(row) });
});

// ---------- PROTECTED ADMIN CMS ROUTES ----------
app.get('/api/admin/overview', requirePermission('overview'), (_req, res) => {
  const revRow = db
    .prepare("SELECT COALESCE(SUM(total), 0) as revenue, COUNT(*) as totalOrders, COALESCE(AVG(total), 0) as aov FROM orders WHERE order_status != 'Cancelled'")
    .get() as { revenue: number; totalOrders: number; aov: number };
  const completedOrders = (db.prepare("SELECT COUNT(*) as c FROM orders WHERE order_status = 'Completed'").get() as { c: number }).c;
  const pendingOrders = (db.prepare("SELECT COUNT(*) as c FROM orders WHERE order_status IN ('Pending', 'Confirmed', 'Processing', 'Shipping')").get() as { c: number }).c;
  const memberCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role != 'admin'").get() as { c: number }).c;
  const b2bCount = (db.prepare('SELECT COUNT(*) as c FROM b2b_inquiries').get() as { c: number }).c;
  const newsletterCount = (db.prepare('SELECT COUNT(*) as c FROM newsletter_subscribers').get() as { c: number }).c;
  const productCount = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  const activeProducts = (db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'active'").get() as { c: number }).c;
  const articleCount = (db.prepare('SELECT COUNT(*) as c FROM journal_articles').get() as { c: number }).c;
  const mediaCount = (db.prepare('SELECT COUNT(*) as c FROM media_assets').get() as { c: number }).c;
  const issuedPts = (db.prepare("SELECT COALESCE(SUM(points), 0) as s FROM points_ledger WHERE entry_type IN ('earn_available','admin_adjustment') AND points > 0").get() as { s: number }).s;
  const redeemedPts = (db.prepare("SELECT COALESCE(SUM(ABS(points)), 0) as s FROM points_ledger WHERE entry_type = 'redeem'").get() as { s: number }).s;
  const gameSummary = db
    .prepare('SELECT COUNT(*) as totalPlays, COUNT(DISTINCT user_id) as gamePlayers FROM game_plays')
    .get() as { totalPlays: number; gamePlayers: number };
  const gameClaimsCount = (db.prepare('SELECT COUNT(*) as c FROM game_reward_claims').get() as { c: number }).c;

  // 30-day padded daily series
  const ordersDailyRows = db
    .prepare(`
      SELECT substr(created_at, 1, 10) as d,
             COALESCE(SUM(CASE WHEN order_status != 'Cancelled' THEN total ELSE 0 END), 0) as revenue,
             COUNT(*) as orders
      FROM orders
      WHERE date(created_at) >= date('now', '-29 days')
      GROUP BY substr(created_at, 1, 10)
    `)
    .all() as Array<{ d: string; revenue: number; orders: number }>;
  const playsDailyRows = db
    .prepare(`
      SELECT play_date as d, COUNT(*) as plays
      FROM game_plays
      WHERE play_date >= date('now', '-29 days')
      GROUP BY play_date
    `)
    .all() as Array<{ d: string; plays: number }>;
  const membersDailyRows = db
    .prepare(`
      SELECT substr(created_at, 1, 10) as d, COUNT(*) as cnt
      FROM users
      WHERE role != 'admin' AND date(created_at) >= date('now', '-29 days')
      GROUP BY substr(created_at, 1, 10)
    `)
    .all() as Array<{ d: string; cnt: number }>;

  const ordersDailyMap = new Map(ordersDailyRows.map((r) => [r.d, r]));
  const playsDailyMap = new Map(playsDailyRows.map((r) => [r.d, r.plays]));
  const membersDailyMap = new Map(membersDailyRows.map((r) => [r.d, r.cnt]));

  const dailyTrend: Array<{
    date: string;
    label: string;
    revenue: number;
    orders: number;
    gamePlays: number;
    newMembers: number;
  }> = [];
  const nowDate = new Date();
  for (let i = 29; i >= 0; i--) {
    const dt = new Date(nowDate.getTime() - i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const label = `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    const oRow = ordersDailyMap.get(iso);
    dailyTrend.push({
      date: iso,
      label,
      revenue: Number(oRow?.revenue || 0),
      orders: Number(oRow?.orders || 0),
      gamePlays: Number(playsDailyMap.get(iso) || 0),
      newMembers: Number(membersDailyMap.get(iso) || 0),
    });
  }

  const orderStatusBreakdown = db
    .prepare('SELECT order_status as status, COUNT(*) as count, COALESCE(SUM(total), 0) as revenue FROM orders GROUP BY order_status ORDER BY count DESC')
    .all();

  const categorySalesRows = db
    .prepare(`
      SELECT COALESCE(p.category, 'roasted') as category,
             COALESCE(SUM(oi.quantity), 0) as unitsSold,
             COALESCE(SUM(oi.line_total_vnd), 0) as revenue
      FROM order_items oi
      LEFT JOIN products p ON p.id = oi.product_id
      GROUP BY COALESCE(p.category, 'roasted')
    `)
    .all() as Array<{ category: string; unitsSold: number; revenue: number }>;
  const categoryCountRows = db
    .prepare('SELECT category, COUNT(*) as productCount FROM products GROUP BY category')
    .all() as Array<{ category: string; productCount: number }>;
  const categorySalesMap = new Map(categorySalesRows.map((r) => [r.category, r]));
  const categoryMix = categoryCountRows.map((c) => {
    const s = categorySalesMap.get(c.category);
    return {
      category: c.category,
      productCount: Number(c.productCount || 0),
      unitsSold: Number(s?.unitsSold || 0),
      revenue: Number(s?.revenue || 0),
    };
  });

  const paymentBreakdown = db
    .prepare('SELECT payment_method as method, COUNT(*) as count, COALESCE(SUM(total), 0) as revenue FROM orders GROUP BY payment_method ORDER BY count DESC')
    .all();

  const memberTiers = db
    .prepare("SELECT tier, COUNT(*) as count FROM users WHERE role != 'admin' GROUP BY tier ORDER BY count DESC")
    .all();

  const b2bStatusBreakdown = db
    .prepare('SELECT status, COUNT(*) as count FROM b2b_inquiries GROUP BY status ORDER BY count DESC')
    .all();

  const topGames = db
    .prepare(`
      SELECT game_key,
             COUNT(*) as plays,
             SUM(CASE WHEN reward_id IS NOT NULL THEN 1 ELSE 0 END) as wins
      FROM game_plays
      GROUP BY game_key
      ORDER BY plays DESC
      LIMIT 6
    `)
    .all();

  const productPerf = db
    .prepare(`
      SELECT sku, product_name_vi, product_name_en, SUM(quantity) as units_sold, SUM(line_total_vnd) as revenue
      FROM order_items
      GROUP BY sku, product_name_vi, product_name_en
      ORDER BY revenue DESC
      LIMIT 8
    `)
    .all();

  const recentOrders = db
    .prepare('SELECT id, order_number, customer_name, total, order_status, payment_status, created_at FROM orders ORDER BY id DESC LIMIT 6')
    .all();

  const lowStockProducts = db
    .prepare("SELECT id, sku, name_vi, name_en, inventory, category FROM products WHERE status = 'active' AND inventory <= 15 ORDER BY inventory ASC LIMIT 5")
    .all();

  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40').all();

  res.json({
    metrics: {
      revenue: revRow.revenue,
      totalOrders: revRow.totalOrders,
      avgOrderValue: Math.round(revRow.aov),
      completedOrders,
      pendingOrders,
      members: memberCount,
      b2bInquiries: b2bCount,
      newsletterCount,
      products: productCount,
      activeProducts,
      articles: articleCount,
      mediaAssets: mediaCount,
      pointsIssued: issuedPts,
      pointsRedeemed: redeemedPts,
      totalGamePlays: Number(gameSummary.totalPlays || 0),
      gamePlayers: Number(gameSummary.gamePlayers || 0),
      gameClaims: gameClaimsCount,
    },
    dailyTrend,
    orderStatusBreakdown,
    categoryMix,
    paymentBreakdown,
    memberTiers,
    b2bStatusBreakdown,
    topGames,
    productPerformance: productPerf,
    recentOrders,
    lowStockProducts,
    auditLogs,
  });
});

function toSafeSlug(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

app.get('/api/admin/products', requirePermission('products'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM products ORDER BY category ASC, id DESC').all() as any[];
  const products = rows.map((raw) => {
    const p = standardizeCoffeeProductName(raw);
    return {
      ...p,
      categories: resolveProductCategories(p),
      barcode: p.barcode || '',
      brewing_methods: JSON.parse(p.brewing_methods_json || '[]'),
      variants: JSON.parse(p.variants_json || '[]'),
      pricing_tiers: JSON.parse(p.pricing_tiers_json || '[]'),
      packaging_options: JSON.parse(p.packaging_options_json || '[]'),
      gallery_images: JSON.parse(p.gallery_images_json || '[]'),
    };
  });
  res.json({ products });
});

app.post('/api/admin/products', requirePermission('products'), async (req: AuthedRequest, res) => {
  const b = req.body || {};
  const parsedMultiCats = parseRawCategories(b.categories);
  const primaryCategory = b.category || parsedMultiCats[0];
  if (!b.sku || !b.name_vi || !primaryCategory) {
    res.status(400).json({ error: 'Vui lòng nhập Mã SKU, Tên sản phẩm và Danh mục.' });
    return;
  }
  const normalizedCategories = Array.from(new Set([primaryCategory, ...parsedMultiCats]));
  const slug = toSafeSlug(b.slug || b.name_vi || b.sku) || `sp-${Date.now()}`;
  const existingSlug = db.prepare('SELECT id FROM products WHERE slug = ? OR sku = ?').get(slug, String(b.sku).trim());
  if (existingSlug) {
    res.status(409).json({ error: 'Mã SKU hoặc đường dẫn (slug) đã tồn tại.' });
    return;
  }
  const vcb = await getVietcombankUsdRate(db);
  const pricingTiers = Array.isArray(b.pricing_tiers) ? normalizeVolumeTiers(b.pricing_tiers, vcb.activeRate) : [];
  const effectivePriceVnd =
    pricingTiers.length > 0 && (primaryCategory === 'roasted_beans' || !Number(b.price_vnd))
      ? pricingTiers[0].priceVnd
      : Number(b.price_vnd || 0);
  const effectivePriceUsd =
    Number(b.price_usd) > 0
      ? Number(b.price_usd)
      : pricingTiers.length > 0
        ? pricingTiers[0].priceUsd
        : convertVndToUsdByRate(effectivePriceVnd, vcb.activeRate);
  const effectiveVariants =
    pricingTiers.length > 0 && primaryCategory === 'roasted_beans'
      ? pricingTiers.map((t) => ({ label: t.labelVi, priceVnd: t.priceVnd, priceUsd: t.priceUsd }))
      : Array.isArray(b.variants)
        ? b.variants
        : [];
  const effectiveBarcode = String(b.barcode || '').trim() || generateEan13Barcode(`${b.sku}-${Date.now()}`);

  const sanitizedRichDossierJson = (() => {
    if (typeof b.rich_dossier_json !== 'string' || !b.rich_dossier_json.trim()) return '';
    try {
      const parsed = JSON.parse(b.rich_dossier_json);
      return parsed && typeof parsed === 'object' ? JSON.stringify(parsed) : '';
    } catch {
      return '';
    }
  })();

  const sanitizedPackaging3dJson = sanitizePackaging3DConfigForDb(
    b.packaging_3d_json !== undefined ? b.packaging_3d_json : b.packaging_3d
  );

  const result = db
    .prepare(`
      INSERT INTO products (
        slug, sku, barcode, category, categories_json, sub_category, name_vi, name_en, subtitle_vi, subtitle_en,
        description_vi, description_en, coffee_type, blend_summary_vi, blend_summary_en, blend_public,
        roast_profile_vi, roast_profile_en, tasting_notes_vi, tasting_notes_en,
        brewing_methods_json, variants_json, pricing_tiers_json, packaging_options_json,
        price_vnd, price_usd, inventory, moq, status, is_demo_data,
        mascot_slug, screen_size, processing_method, origin_region,
        harvest_year, moisture_content, density, defect_info, grading_spec, image_key, gallery_images_json, rich_dossier_json, packaging_3d_json, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      slug,
      String(b.sku).trim(),
      effectiveBarcode,
      primaryCategory,
      JSON.stringify(normalizedCategories),
      b.sub_category || '',
      String(b.name_vi).trim(),
      String(b.name_en || b.name_vi).trim(),
      b.subtitle_vi || '',
      b.subtitle_en || b.subtitle_vi || '',
      b.description_vi || '',
      b.description_en || b.description_vi || '',
      b.coffee_type || '',
      b.blend_summary_vi || '',
      b.blend_summary_en || '',
      b.blend_public ? 1 : 0,
      b.roast_profile_vi || '',
      b.roast_profile_en || '',
      b.tasting_notes_vi || '',
      b.tasting_notes_en || b.tasting_notes_vi || '',
      JSON.stringify(Array.isArray(b.brewing_methods) ? b.brewing_methods : []),
      JSON.stringify(effectiveVariants),
      JSON.stringify(pricingTiers),
      JSON.stringify(Array.isArray(b.packaging_options) ? b.packaging_options : []),
      effectivePriceVnd,
      effectivePriceUsd,
      Number(b.inventory || 0),
      b.moq || (primaryCategory === 'roasted_beans' ? '1 kg' : '1'),
      b.status || 'active',
      b.is_demo_data ? 1 : 0,
      b.mascot_slug || '',
      b.screen_size || '',
      b.processing_method || '',
      b.origin_region || '',
      b.harvest_year || 'Đang cập nhật vụ mùa',
      b.moisture_content || 'Đang chờ phiếu kiểm nghiệm COA',
      b.density || 'Đang chờ phiếu kiểm nghiệm COA',
      b.defect_info || 'Đang chờ phiếu kiểm nghiệm COA',
      b.grading_spec || '',
      b.image_key || 'product_robusta_house',
      JSON.stringify(Array.isArray(b.gallery_images) ? b.gallery_images : []),
      sanitizedRichDossierJson,
      sanitizedPackaging3dJson,
      b.featured ? 1 : 0
    );

  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_PRODUCT', 'product', Number(result.lastInsertRowid), { sku: b.sku, barcode: effectiveBarcode, categories: normalizedCategories });
  scheduleSnapshotSync(db);
  res.status(201).json({ ok: true, id: Number(result.lastInsertRowid), barcode: effectiveBarcode, categories: normalizedCategories });
});

app.patch('/api/admin/products/:id', requirePermission('products'), async (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    return;
  }
  const b = req.body || {};
  const nextSlug = b.slug ? toSafeSlug(b.slug) || existing.slug : existing.slug;
  const vcb = await getVietcombankUsdRate(db);

  const requestedMultiCats = b.categories !== undefined ? parseRawCategories(b.categories) : null;
  const nextCategory = b.category ?? (requestedMultiCats && requestedMultiCats.length > 0 ? requestedMultiCats[0] : existing.category);
  const nextCategories =
    requestedMultiCats !== null
      ? Array.from(new Set([nextCategory, ...requestedMultiCats]))
      : b.category !== undefined && b.category !== existing.category
        ? Array.from(new Set([nextCategory, ...resolveProductCategories(existing).filter((c) => c !== existing.category)]))
        : resolveProductCategories(existing);

  const nextPricingTiers =
    b.pricing_tiers !== undefined
      ? normalizeVolumeTiers(b.pricing_tiers, vcb.activeRate)
      : JSON.parse(existing.pricing_tiers_json || '[]');

  let resolvedPriceVnd = b.price_vnd !== undefined ? Number(b.price_vnd) : existing.price_vnd;
  let resolvedPriceUsd = b.price_usd !== undefined ? Number(b.price_usd) : existing.price_usd;

  if (nextCategory === 'roasted_beans' && nextPricingTiers.length > 0 && b.pricing_tiers !== undefined) {
    resolvedPriceVnd = nextPricingTiers[0].priceVnd;
    resolvedPriceUsd = nextPricingTiers[0].priceUsd;
  } else if (b.price_vnd !== undefined && b.price_usd === undefined) {
    resolvedPriceUsd = convertVndToUsdByRate(Number(b.price_vnd), vcb.activeRate);
  }

  const nextVariantsJson =
    b.pricing_tiers !== undefined && nextCategory === 'roasted_beans' && nextPricingTiers.length > 0
      ? JSON.stringify(nextPricingTiers.map((t: any) => ({ label: t.labelVi, priceVnd: t.priceVnd, priceUsd: t.priceUsd })))
      : b.variants !== undefined
        ? JSON.stringify(b.variants)
        : existing.variants_json;

  const nextBarcode = b.barcode !== undefined ? String(b.barcode).trim() : existing.barcode || '';

  const nextRichDossierJson = (() => {
    if (b.rich_dossier_json === undefined) return existing.rich_dossier_json || '';
    if (typeof b.rich_dossier_json !== 'string' || !b.rich_dossier_json.trim()) return '';
    try {
      const parsed = JSON.parse(b.rich_dossier_json);
      return parsed && typeof parsed === 'object' ? JSON.stringify(parsed) : '';
    } catch {
      return existing.rich_dossier_json || '';
    }
  })();

  const nextPackaging3dJson =
    b.packaging_3d_json !== undefined || b.packaging_3d !== undefined
      ? sanitizePackaging3DConfigForDb(b.packaging_3d_json !== undefined ? b.packaging_3d_json : b.packaging_3d)
      : existing.packaging_3d_json || '';

  db.prepare(`
    UPDATE products SET
      sku = ?, barcode = ?, slug = ?, category = ?, categories_json = ?, sub_category = ?,
      name_vi = ?, name_en = ?, subtitle_vi = ?, subtitle_en = ?,
      description_vi = ?, description_en = ?, coffee_type = ?,
      blend_summary_vi = ?, blend_summary_en = ?, blend_public = ?,
      roast_profile_vi = ?, roast_profile_en = ?,
      tasting_notes_vi = ?, tasting_notes_en = ?,
      brewing_methods_json = ?, variants_json = ?, pricing_tiers_json = ?, packaging_options_json = ?,
      price_vnd = ?, price_usd = ?, inventory = ?, moq = ?, status = ?,
      mascot_slug = ?, screen_size = ?, processing_method = ?, origin_region = ?,
      harvest_year = ?, moisture_content = ?, density = ?, defect_info = ?,
      grading_spec = ?, image_key = ?, gallery_images_json = ?, rich_dossier_json = ?, packaging_3d_json = ?, featured = ?
    WHERE id = ?
  `).run(
    b.sku ?? existing.sku,
    nextBarcode,
    nextSlug,
    nextCategory,
    JSON.stringify(nextCategories),
    b.sub_category ?? existing.sub_category,
    b.name_vi ?? existing.name_vi,
    b.name_en ?? existing.name_en,
    b.subtitle_vi ?? existing.subtitle_vi,
    b.subtitle_en ?? existing.subtitle_en,
    b.description_vi ?? existing.description_vi,
    b.description_en ?? existing.description_en,
    b.coffee_type ?? existing.coffee_type,
    b.blend_summary_vi ?? existing.blend_summary_vi,
    b.blend_summary_en ?? existing.blend_summary_en,
    b.blend_public !== undefined ? (b.blend_public ? 1 : 0) : existing.blend_public,
    b.roast_profile_vi ?? existing.roast_profile_vi,
    b.roast_profile_en ?? existing.roast_profile_en,
    b.tasting_notes_vi ?? existing.tasting_notes_vi,
    b.tasting_notes_en ?? existing.tasting_notes_en,
    b.brewing_methods !== undefined ? JSON.stringify(b.brewing_methods) : existing.brewing_methods_json,
    nextVariantsJson,
    b.pricing_tiers !== undefined ? JSON.stringify(nextPricingTiers) : existing.pricing_tiers_json,
    b.packaging_options !== undefined ? JSON.stringify(b.packaging_options) : existing.packaging_options_json,
    resolvedPriceVnd,
    resolvedPriceUsd,
    b.inventory !== undefined ? Number(b.inventory) : existing.inventory,
    b.moq ?? existing.moq,
    b.status ?? existing.status,
    b.mascot_slug ?? existing.mascot_slug,
    b.screen_size ?? existing.screen_size,
    b.processing_method ?? existing.processing_method,
    b.origin_region ?? existing.origin_region,
    b.harvest_year ?? existing.harvest_year,
    b.moisture_content ?? existing.moisture_content,
    b.density ?? existing.density,
    b.defect_info ?? existing.defect_info,
    b.grading_spec ?? existing.grading_spec,
    b.image_key ?? existing.image_key,
    b.gallery_images !== undefined ? JSON.stringify(b.gallery_images) : existing.gallery_images_json,
    nextRichDossierJson,
    nextPackaging3dJson,
    b.featured !== undefined ? (b.featured ? 1 : 0) : existing.featured,
    id
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_PRODUCT', 'product', id, { sku: b.sku ?? existing.sku, barcode: nextBarcode, categories: nextCategories });
  scheduleSnapshotSync(db);
  res.json({ ok: true, price_usd: resolvedPriceUsd, barcode: nextBarcode, categories: nextCategories });
});

app.delete('/api/admin/products/:id', requirePermission('products'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
    return;
  }
  const refs = (db.prepare('SELECT COUNT(*) as c FROM order_items WHERE product_id = ?').get(id) as { c: number }).c;
  if (refs > 0 && req.query.archive !== 'true') {
    res.status(409).json({
      error: 'Sản phẩm đã phát sinh trong đơn hàng. Hãy chọn Lưu trữ (ẩn khỏi cửa hàng) thay vì xóa vĩnh viễn.',
      canArchive: true,
    });
    return;
  }
  if (refs > 0 && req.query.archive === 'true') {
    db.prepare("UPDATE products SET status = 'draft' WHERE id = ?").run(id);
    logAudit(req.authUser!.userId, req.authUser!.email, 'ARCHIVE_PRODUCT', 'product', id, { sku: existing.sku });
    scheduleSnapshotSync(db);
    res.json({ ok: true, archived: true });
    return;
  }
  db.prepare('DELETE FROM product_reviews WHERE product_id = ?').run(id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_PRODUCT', 'product', id, { sku: existing.sku });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.get('/api/admin/orders', requirePermission('orders'), (_req, res) => {
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as any[];
  const enriched = orders.map((o) => ({
    ...o,
    items: db
      .prepare(
        "SELECT oi.*, p.image_key as product_image_key, p.slug as product_slug, p.category as product_category, CASE WHEN (p.pricing_tiers_json IS NOT NULL AND p.pricing_tiers_json != '[]' AND p.pricing_tiers_json != '') THEN 'kg' ELSE 'unit' END as unit FROM order_items oi LEFT JOIN products p ON oi.product_id = p.id WHERE oi.order_id = ?"
      )
      .all(o.id),
  }));
  res.json({ orders: enriched });
});

app.post('/api/admin/orders/bulk-status', requirePermission('orders'), (req: AuthedRequest, res) => {
  const ALLOWED_STATUSES = new Set([
    'Pending',
    'Confirmed',
    'Processing',
    'Shipping',
    'Completed',
    'Cancelled',
    'Returned',
  ]);
  const rawIds = Array.isArray(req.body?.orderIds) ? req.body.orderIds : [];
  const nextStatus = String(req.body?.orderStatus || '').trim();
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 240) : '';

  if (!ALLOWED_STATUSES.has(nextStatus)) {
    res.status(400).json({ error: 'Invalid order status value' });
    return;
  }
  const cleanIds = Array.from(
    new Set(
      rawIds
        .map((n: any) => Number(n))
        .filter((n: number) => Number.isInteger(n) && n > 0)
    )
  ).slice(0, 100);

  if (cleanIds.length === 0) {
    res.status(400).json({ error: 'No valid order IDs provided' });
    return;
  }

  let updatedCount = 0;
  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const tx = db.transaction(() => {
    const getStmt = db.prepare('SELECT id, order_number, payment_status, notes FROM orders WHERE id = ?');
    const updStmt = db.prepare(
      "UPDATE orders SET order_status = ?, payment_status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?"
    );
    for (const orderId of cleanIds) {
      const existing = getStmt.get(orderId) as any;
      if (!existing) continue;
      const nextPayment =
        nextStatus === 'Completed' && existing.payment_status !== 'paid' && existing.payment_status !== 'paid_wallet'
          ? 'paid'
          : existing.payment_status;
      const nextNotes = note
        ? `${existing.notes ? `${existing.notes}\n` : ''}[Cập nhật hàng loạt ${stamp}] ${note}`
        : existing.notes;
      updStmt.run(nextStatus, nextPayment, nextNotes, orderId);
      updatedCount += 1;
    }
  });
  tx();

  logAudit(
    req.authUser?.userId || null,
    'bulk_order_status',
    'orders',
    cleanIds.join(',').slice(0, 120),
    `Updated ${updatedCount} orders to ${nextStatus}`
  );
  scheduleSnapshotSync(db);
  for (const oid of cleanIds) {
    syncWebsiteOrderToErpRealtime(Number(oid), `Website Admin (${req.authUser?.email || 'admin'})`);
  }
  res.json({ ok: true, updatedCount, orderStatus: nextStatus });
});

app.patch('/api/admin/orders/:id', requirePermission('orders'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { orderStatus, paymentStatus, trackingCode, resolutionNote } = req.body || {};
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }

  const updateTx = db.transaction(() => {
    const prevStatus = order.order_status;
    const nextStatus = orderStatus || prevStatus;
    const nextPayment = paymentStatus || order.payment_status;
    const nextTracking = trackingCode !== undefined ? String(trackingCode).trim() : order.tracking_code;
    const cleanResolution = typeof resolutionNote === 'string' ? resolutionNote.trim() : '';
    const nextNotes = cleanResolution
      ? `${order.notes ? `${order.notes}\n` : ''}[Xử lý ${new Date().toISOString().slice(0, 16).replace('T', ' ')}] ${cleanResolution}`
      : order.notes;

    const nextPaymentResolved =
      nextStatus === 'Completed' && nextPayment !== 'paid' && nextPayment !== 'paid_wallet'
        ? 'paid'
        : nextPayment;

    db.prepare(`
      UPDATE orders SET order_status = ?, payment_status = ?, tracking_code = ?, notes = ?, updated_at = datetime('now') WHERE id = ?
    `).run(nextStatus, nextPaymentResolved, nextTracking, nextNotes, id);

    // Activate any digital Gift Vouchers tied to this order once payment is reconciled or order is marked Completed
    const shouldActivateVouchers =
      (nextPaymentResolved === 'paid' || nextPaymentResolved === 'paid_wallet' || nextStatus === 'Completed') &&
      nextStatus !== 'Cancelled' &&
      nextStatus !== 'Returned';

    if (shouldActivateVouchers) {
      const pendingVouchers = db
        .prepare("SELECT * FROM gift_voucher_dispatches WHERE order_id = ? AND status = 'pending_payment'")
        .all(id) as any[];
      if (pendingVouchers.length > 0) {
        db.prepare("UPDATE gift_voucher_dispatches SET status = 'active' WHERE order_id = ? AND status = 'pending_payment'").run(id);
        const activatedList = pendingVouchers.map((v) => ({ ...v, status: 'active' }));
        if (order.user_id) {
          createUserNotification(order.user_id, {
            titleVi: `Đã mở khóa ${activatedList.length} mã E-Voucher (${order.order_number})`,
            titleEn: `Unlocked ${activatedList.length} E-Voucher code(s) (${order.order_number})`,
            messageVi: `Đơn ${order.order_number} đã xác nhận thanh toán. Mã E-Voucher điện tử: ${activatedList.map((v) => v.voucher_code).join(', ')}.`,
            messageEn: `Payment verified for ${order.order_number}. Active E-Voucher code(s): ${activatedList.map((v) => v.voucher_code).join(', ')}.`,
            category: 'promo',
            linkUrl: '/account?tab=vouchers',
          });
        }
        dispatchGiftVoucherCodesEmail({
          orderNumber: order.order_number,
          senderName: order.customer_name || 'ROAR Member',
          buyerEmail: order.customer_email,
          dispatches: activatedList,
        });
      }
    }

    // Restock inventory + refund wallet/points + restore voucher when cancelling or returning from an active order state
    if (
      prevStatus !== nextStatus &&
      prevStatus !== 'Cancelled' &&
      prevStatus !== 'Returned' &&
      (nextStatus === 'Cancelled' || nextStatus === 'Returned')
    ) {
      settleOrderCancellationOrReturn(order, nextStatus, req.authUser?.email || 'admin');
    }

    // Server-side loyalty points settlement: credit on Completed (prevent duplicate credits!)
    if (order.user_id && nextStatus === 'Completed' && !order.points_awarded) {
      const loyalty = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get() as any;
      const syncedBuyerTier = syncUserTierInDb(order.user_id);
      const tier = db.prepare('SELECT point_multiplier FROM membership_tiers WHERE name = ?').get(syncedBuyerTier) as { point_multiplier: number } | undefined;
      const netEligible = Math.max(0, order.subtotal - order.discount_amount - order.points_discount);
      const pts = Math.floor((netEligible / 10000) * (loyalty?.points_per_10k_vnd || 1) * (tier?.point_multiplier || 1));
      const expDays = Math.max(30, Math.floor(Number(loyalty?.expiration_days || 365)));

      db.prepare("DELETE FROM points_ledger WHERE order_id = ? AND entry_type = 'earn_pending'").run(order.id);
      if (pts > 0) {
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, ?, 'earn_available', ?, ?, ?, datetime('now', ?))
        `).run(
          order.user_id,
          order.id,
          pts,
          `Tích điểm hoàn tất đơn hàng ${order.order_number}`,
          `Earned points from completed order ${order.order_number}`,
          `+${expDays} days`
        );
      }
      db.prepare('UPDATE orders SET points_awarded = ? WHERE id = ?').run(pts, order.id);
    }

    // Ensure idempotent F1/F2 referral commissions are settled when order is Paid or Completed
    if ((nextStatus === 'Completed' || nextPayment === 'paid') && nextStatus !== 'Cancelled' && nextStatus !== 'Returned') {
      try {
        const netEligible = Math.max(0, Number(order.subtotal || 0) - Number(order.discount_amount || 0) - Number(order.points_discount || 0));
        settleReferralOrderRewards({
          orderId: order.id,
          orderNumber: order.order_number,
          buyerUserId: order.user_id || null,
          buyerEmail: String(order.customer_email || ''),
          buyerName: String(order.customer_name || 'Khách ROAR'),
          eligibleVnd: netEligible > 0 ? netEligible : Number(order.total || 0),
        });
      } catch {
        // non-fatal
      }
    }

    // Automatically push bilingual notification to customer when order status or resolution changes
    if (order.user_id && (prevStatus !== nextStatus || cleanResolution || (nextPayment === 'paid' && order.payment_status !== 'paid'))) {
      const statusCopy: Record<string, { vi: string; en: string; msgVi: string; msgEn: string }> = {
        Confirmed: {
          vi: `Đơn hàng ${order.order_number} đã được duyệt`,
          en: `Order ${order.order_number} confirmed`,
          msgVi: 'ROAR COFFEE đã duyệt đơn hàng của bạn và chuyển sang bộ phận rang đóng gói.',
          msgEn: 'Your order has been approved and queued for fresh batch packaging.',
        },
        Processing: {
          vi: `Đơn ${order.order_number} đang được đóng gói`,
          en: `Packing order ${order.order_number}`,
          msgVi: 'Xưởng rang đang niêm phong túi van một chiều và bàn giao cho đơn vị vận chuyển.',
          msgEn: 'Our roastery team is packing your bags and preparing courier dispatch.',
        },
        Shipping: {
          vi: `Đơn ${order.order_number} đang trên đường giao`,
          en: `Order ${order.order_number} is out for delivery`,
          msgVi: nextTracking
            ? `Đơn hàng đã bàn giao cho đơn vị vận chuyển. Mã vận đơn: ${nextTracking}.`
            : 'Đơn hàng đã được giao cho đơn vị vận chuyển.',
          msgEn: nextTracking
            ? `Shipped via carrier with tracking code ${nextTracking}.`
            : 'Your order has been handed to the delivery carrier.',
        },
        Completed: {
          vi: `Hoàn tất đơn hàng ${order.order_number}`,
          en: `Order ${order.order_number} delivered & completed`,
          msgVi: 'Cảm ơn bạn đã thưởng thức ROAR COFFEE! Điểm thưởng thành viên đã được cộng vào ví điểm.',
          msgEn: 'Thank you for brewing with ROAR COFFEE! Your loyalty points have been settled.',
        },
        Cancelled: {
          vi: `Đơn hàng ${order.order_number} đã hủy`,
          en: `Order ${order.order_number} cancelled`,
          msgVi: cleanResolution || 'Đơn hàng đã được hủy theo yêu cầu hoặc xử lý hoàn tất từ bộ phận CSKH.',
          msgEn: cleanResolution || 'This order has been cancelled and inventory released.',
        },
        Returned: {
          vi: `Đã giải quyết trả hàng / hoàn tiền đơn ${order.order_number}`,
          en: `Return / refund resolved for ${order.order_number}`,
          msgVi: cleanResolution || 'Yêu cầu trả hàng / hoàn tiền của bạn đã được xử lý.',
          msgEn: cleanResolution || 'Your return / refund resolution has been completed.',
        },
      };

      const mapped = statusCopy[nextStatus];
      if (mapped) {
        createUserNotification(order.user_id, {
          titleVi: mapped.vi,
          titleEn: mapped.en,
          messageVi: cleanResolution && nextStatus !== 'Cancelled' && nextStatus !== 'Returned' ? `${mapped.msgVi} (${cleanResolution})` : mapped.msgVi,
          messageEn: cleanResolution && nextStatus !== 'Cancelled' && nextStatus !== 'Returned' ? `${mapped.msgEn} (${cleanResolution})` : mapped.msgEn,
          category: 'order',
          linkUrl: '/account?tab=orders',
        });
      } else if (nextPayment === 'paid' && order.payment_status !== 'paid') {
        createUserNotification(order.user_id, {
          titleVi: `Xác nhận thanh toán đơn ${order.order_number}`,
          titleEn: `Payment confirmed for ${order.order_number}`,
          messageVi: 'Bộ phận kế toán đã xác nhận thanh toán thành công cho đơn hàng của bạn.',
          messageEn: 'Payment reconciliation succeeded for your order.',
          category: 'order',
          linkUrl: '/account?tab=orders',
        });
      }
    }
  });

  updateTx();
  if (orderStatus && orderStatus !== order.order_status && logisticsZnsCtrl) {
    void logisticsZnsCtrl
      .dispatchOrderStatusZns({
        orderId: order.id,
        orderNumber: order.order_number,
        orderStatus,
        customerName: order.customer_name || 'Quý khách',
        customerPhone: order.customer_phone || '',
        totalVnd: Number(order.total_vnd || 0),
        trackingCode: trackingCode !== undefined ? String(trackingCode).trim() : order.tracking_code || '',
      })
      .catch(() => {});
  }
  let syncedMember: { memberCode: string; walletBalanceVnd: number; availablePoints: number; tier: string } | null = null;
  if (order.user_id) {
    const syncedTier = syncUserTierInDb(order.user_id);
    const uRow = db.prepare('SELECT member_code, wallet_balance_vnd FROM users WHERE id = ?').get(order.user_id) as any;
    const pts = getPointsSummary(order.user_id);
    if (uRow?.member_code) {
      syncedMember = {
        memberCode: uRow.member_code,
        walletBalanceVnd: Number(uRow.wallet_balance_vnd || 0),
        availablePoints: pts.available,
        tier: syncedTier,
      };
    }
  }
  scheduleSnapshotSync(db);
  syncWebsiteOrderToErpRealtime(id, `Website Admin (${req.authUser?.email || 'admin'})`);
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_ORDER', 'order', id, {
    orderStatus,
    paymentStatus,
    trackingCode,
    resolutionNote,
  });
  const updatedOrder = db.prepare('SELECT order_number, order_status, payment_status, tracking_code FROM orders WHERE id = ?').get(id) as any;
  res.json({
    ok: true,
    orderNumber: updatedOrder?.order_number || order.order_number,
    orderStatus: updatedOrder?.order_status || orderStatus || order.order_status,
    paymentStatus: updatedOrder?.payment_status || paymentStatus || order.payment_status,
    trackingCode: updatedOrder?.tracking_code ?? trackingCode ?? order.tracking_code,
    ...(syncedMember ? { memberSync: syncedMember } : {}),
  });
});

app.get('/api/admin/customers', requirePermission('customers'), (_req, res) => {
  ensureMemberVaultTables();
  syncUnlinkedOrderCustomers();
  const users = db
    .prepare('SELECT id, email, full_name, phone, role, admin_role, member_code, tier, wallet_balance_vnd, email_verified, company_name, b2b_verified, deletion_requested, created_at, password_hash FROM users ORDER BY id DESC')
    .all() as any[];
  const enriched = users.map((u) => {
    const syncedTier = syncUserTierInDb(u.id);
    const orderStats = db
      .prepare("SELECT COUNT(*) as c, COALESCE(SUM(total), 0) as spent FROM orders WHERE (user_id = ? OR LOWER(TRIM(customer_email)) = LOWER(TRIM(?))) AND order_status != 'Cancelled'")
      .get(u.id, u.email || '') as { c: number; spent: number };
    const unreadNotifications = (
      db.prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ? AND is_read = 0').get(u.id) as { c: number }
    ).c;
    const savedRecipesCount = (
      db.prepare('SELECT COUNT(*) as c FROM user_saved_recipes WHERE user_id = ?').get(u.id) as { c: number }
    ).c;
    const savedGamesCount = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM (
             SELECT game_key FROM user_game_saves WHERE user_id = ?
             UNION
             SELECT DISTINCT game_key FROM game_plays WHERE user_id = ?
           )`
        )
        .get(u.id, u.id) as { c: number }
    ).c;
    const { password_hash: rawHash, ...safeUser } = u;
    return {
      ...safeUser,
      has_password: Boolean(rawHash && String(rawHash).includes(':')),
      tier: syncedTier,
      points: getPointsSummary(u.id),
      orderCount: orderStats.c,
      totalSpent: orderStats.spent,
      unreadNotifications,
      savedRecipesCount,
      savedGamesCount,
    };
  });
  const tiers = db.prepare('SELECT * FROM membership_tiers ORDER BY min_spend_vnd ASC').all();
  const loyaltySettings = db.prepare('SELECT * FROM loyalty_settings WHERE id = 1').get();
  res.json({ customers: enriched, tiers, loyaltySettings });
});

app.patch('/api/admin/customers/:id', requirePermission('customers'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { tier, b2bVerified, pointsDelta, adjustmentNote } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const normalizedTier = tier ? normalizeMembershipTierName(String(tier)) : null;
  if (normalizedTier) db.prepare('UPDATE users SET tier = ? WHERE id = ?').run(normalizedTier, id);
  if (b2bVerified !== undefined) db.prepare('UPDATE users SET b2b_verified = ? WHERE id = ?').run(b2bVerified ? 1 : 0, id);
  if (pointsDelta && Number(pointsDelta) !== 0) {
    const delta = Math.trunc(Number(pointsDelta));
    db.prepare(`
      INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
      VALUES (?, 'admin_adjustment', ?, ?, ?)
    `).run(id, delta, adjustmentNote || 'Điều chỉnh điểm bởi Quản trị viên', adjustmentNote || 'Administrator adjustment');
    createUserNotification(id, {
      titleVi: delta > 0 ? `Bạn nhận được +${delta} điểm thưởng ROAR` : `Điều chỉnh ${delta} điểm thưởng ROAR`,
      titleEn: delta > 0 ? `You received +${delta} ROAR bonus points` : `ROAR points adjustment (${delta})`,
      messageVi: adjustmentNote || 'Quản trị viên ROAR COFFEE vừa cập nhật quỹ điểm thành viên của bạn.',
      messageEn: adjustmentNote || 'A ROAR COFFEE administrator updated your loyalty point balance.',
      category: 'loyalty',
      linkUrl: '/account?tab=rewards',
    });
    if (delta > 0) {
      syncUserTierInDb(id);
    }
  }
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_CUSTOMER', 'user', id, { tier: normalizedTier || tier, pointsDelta });
  res.json({ ok: true });
});

app.post('/api/admin/customers/:id/notify', requirePermission('customers'), (req: AuthedRequest, res) => {
  const targetParam = req.params.id;
  const { titleVi, titleEn, messageVi, messageEn, category = 'promo', linkUrl = '/account?tab=vouchers' } = req.body || {};
  if (!titleVi || !messageVi) {
    res.status(400).json({ error: 'Vui lòng nhập tiêu đề và nội dung thông báo.' });
    return;
  }

  let sentCount = 0;
  if (targetParam === 'all') {
    const customers = db.prepare("SELECT id FROM users WHERE role != 'admin'").all() as Array<{ id: number }>;
    for (const c of customers) {
      createUserNotification(c.id, {
        titleVi: String(titleVi).trim(),
        titleEn: String(titleEn || titleVi).trim(),
        messageVi: String(messageVi).trim(),
        messageEn: String(messageEn || messageVi).trim(),
        category: ['order', 'promo', 'loyalty', 'system'].includes(category) ? category : 'promo',
        linkUrl,
      });
      sentCount += 1;
    }
  } else {
    const uid = Number(targetParam);
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(uid);
    if (!user) {
      res.status(404).json({ error: 'Không tìm thấy khách hàng' });
      return;
    }
    createUserNotification(uid, {
      titleVi: String(titleVi).trim(),
      titleEn: String(titleEn || titleVi).trim(),
      messageVi: String(messageVi).trim(),
      messageEn: String(messageEn || messageVi).trim(),
      category: ['order', 'promo', 'loyalty', 'system'].includes(category) ? category : 'promo',
      linkUrl,
    });
    sentCount = 1;
  }

  logAudit(req.authUser!.userId, req.authUser!.email, 'SEND_CUSTOMER_NOTIFICATION', 'user_notifications', targetParam, { sentCount });
  res.status(201).json({ ok: true, sentCount });
});

app.patch('/api/admin/loyalty-settings', requirePermission('customers'), (req: AuthedRequest, res) => {
  const { pointsPer10kVnd, vndPerPoint, expirationDays, maxRedeemPercent } = req.body || {};
  db.prepare(`
    UPDATE loyalty_settings SET points_per_10k_vnd = ?, vnd_per_point = ?, expiration_days = ?, max_redeem_percent = ?, updated_at = datetime('now')
    WHERE id = 1
  `).run(
    Number(pointsPer10kVnd || 1),
    Number(vndPerPoint || 100),
    Number(expirationDays || 365),
    Number(maxRedeemPercent || 30)
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_LOYALTY_POLICY', 'loyalty_settings', 1, req.body);
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.get('/api/admin/promotions', requirePermission('promotions'), (_req, res) => {
  res.json({ promotions: db.prepare('SELECT * FROM promotions ORDER BY id DESC').all() });
});

app.post('/api/admin/promotions', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  if (!b.code || !b.title_vi || !b.title_en || !b.start_date || !b.end_date) {
    res.status(400).json({ error: 'Code, bilingual titles, start_date, and end_date are required' });
    return;
  }
  const cleanCode = String(b.code).trim().toUpperCase();
  const result = db
    .prepare(`
      INSERT INTO promotions (
        code, title_vi, title_en, description_vi, description_en, promo_type, discount_type,
        discount_value, max_discount, min_order_value, eligible_category, start_date, end_date,
        usage_limit, member_only, min_tier, terms_vi, terms_en, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `)
    .run(
      cleanCode,
      b.title_vi,
      b.title_en,
      b.description_vi || '',
      b.description_en || '',
      b.promo_type || 'seasonal',
      b.discount_type || 'percent',
      Number(b.discount_value || 0),
      Number(b.max_discount || 0),
      Number(b.min_order_value || 0),
      b.eligible_category || 'all',
      b.start_date,
      b.end_date,
      Number(b.usage_limit || 500),
      b.member_only ? 1 : 0,
      b.min_tier || '',
      b.terms_vi || '',
      b.terms_en || ''
    );

  if (b.notifyCustomers !== false) {
    const members = db.prepare("SELECT id FROM users WHERE role != 'admin'").all() as Array<{ id: number }>;
    for (const m of members) {
      createUserNotification(m.id, {
        titleVi: `Ưu đãi mới: ${b.title_vi} (${cleanCode})`,
        titleEn: `New offer: ${b.title_en} (${cleanCode})`,
        messageVi: b.description_vi || `Sử dụng mã ${cleanCode} tại giỏ hàng hoặc trang thanh toán trước ${b.end_date}.`,
        messageEn: b.description_en || `Apply code ${cleanCode} at checkout before ${b.end_date}.`,
        category: 'promo',
        linkUrl: '/account?tab=vouchers',
      });
    }
  }

  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_PROMOTION', 'promotion', Number(result.lastInsertRowid), { code: cleanCode });
  scheduleSnapshotSync(db);
  res.status(201).json({ ok: true });
});

app.patch('/api/admin/promotions/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { active } = req.body || {};
  db.prepare('UPDATE promotions SET active = ? WHERE id = ?').run(active ? 1 : 0, id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'TOGGLE_PROMOTION', 'promotion', id, { active });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

// ---------- ADMIN COMBOS MANAGEMENT ----------
function mapComboRow(row: any) {
  let productSlugs: string[] = [];
  try {
    const parsed = JSON.parse(row.product_slugs_json || '[]');
    if (Array.isArray(parsed)) productSlugs = parsed.map((s) => String(s));
  } catch {
    productSlugs = [];
  }
  return { ...row, productSlugs };
}

app.get('/api/admin/combos', requirePermission('products', 'promotions'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM combos ORDER BY sort_order ASC, id DESC').all() as any[];
  res.json({ combos: rows.map(mapComboRow) });
});

app.post('/api/admin/combos', requirePermission('products', 'promotions'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  const titleVi = String(b.title_vi || '').trim().slice(0, 160);
  const titleEn = String(b.title_en || '').trim().slice(0, 160);
  const productSlugs = Array.isArray(b.productSlugs)
    ? b.productSlugs.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 8)
    : [];

  if (!titleVi || !titleEn || productSlugs.length === 0) {
    res.status(400).json({ error: 'Vui lòng nhập tên Combo song ngữ và chọn ít nhất 1 sản phẩm.' });
    return;
  }

  const rawSlug = String(b.slug || titleEn || `combo-${Date.now()}`)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
  const slug = rawSlug || `combo-${Date.now()}`;
  const exists = db.prepare('SELECT id FROM combos WHERE slug = ?').get(slug);
  const finalSlug = exists ? `${slug}-${Date.now().toString(36).slice(-4)}` : slug;

  const discountPct = Math.max(0, Math.min(50, Math.round(Number(b.discount_pct ?? 12))));
  const promoCode = String(b.promo_code || 'ROARCOMBO12').trim().toUpperCase().slice(0, 40);
  const badgeText = String(b.badge_text || `${promoCode || 'COMBO'} · -${discountPct}%`).trim().slice(0, 60);
  const sortOrder = Math.max(0, Math.round(Number(b.sort_order ?? 10)));

  const seasonTag = String(b.season_tag || 'all').trim().slice(0, 40);
  const startsAt = String(b.starts_at || '').trim().slice(0, 20);
  const endsAt = String(b.ends_at || '').trim().slice(0, 20);
  const giftNoteVi = String(b.gift_note_vi || '').trim().slice(0, 220);
  const giftNoteEn = String(b.gift_note_en || '').trim().slice(0, 220);

  const result = db
    .prepare(`
      INSERT INTO combos (slug, title_vi, title_en, desc_vi, desc_en, badge_text, discount_pct, promo_code, product_slugs_json, active, is_featured, sort_order, season_tag, starts_at, ends_at, gift_note_vi, gift_note_en)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      finalSlug,
      titleVi,
      titleEn,
      String(b.desc_vi || '').trim().slice(0, 400),
      String(b.desc_en || '').trim().slice(0, 400),
      badgeText,
      discountPct,
      promoCode,
      JSON.stringify(productSlugs),
      b.active === false || b.active === 0 ? 0 : 1,
      b.is_featured === false || b.is_featured === 0 ? 0 : 1,
      sortOrder,
      seasonTag,
      startsAt,
      endsAt,
      giftNoteVi,
      giftNoteEn
    );

  const createdId = Number(result.lastInsertRowid);
  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_COMBO', 'combo', createdId, { slug: finalSlug, discountPct, seasonTag });
  scheduleSnapshotSync(db);
  const row = db.prepare('SELECT * FROM combos WHERE id = ?').get(createdId);
  res.status(201).json({ ok: true, combo: mapComboRow(row) });
});

app.patch('/api/admin/combos/:id', requirePermission('products', 'promotions'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM combos WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Combo not found' });
    return;
  }
  const b = req.body || {};
  const titleVi = b.title_vi !== undefined ? String(b.title_vi).trim().slice(0, 160) : existing.title_vi;
  const titleEn = b.title_en !== undefined ? String(b.title_en).trim().slice(0, 160) : existing.title_en;
  const descVi = b.desc_vi !== undefined ? String(b.desc_vi).trim().slice(0, 400) : existing.desc_vi;
  const descEn = b.desc_en !== undefined ? String(b.desc_en).trim().slice(0, 400) : existing.desc_en;
  const discountPct =
    b.discount_pct !== undefined
      ? Math.max(0, Math.min(50, Math.round(Number(b.discount_pct))))
      : Number(existing.discount_pct);
  const promoCode =
    b.promo_code !== undefined ? String(b.promo_code).trim().toUpperCase().slice(0, 40) : existing.promo_code;
  const badgeText =
    b.badge_text !== undefined ? String(b.badge_text).trim().slice(0, 60) : existing.badge_text;
  const productSlugsJson = Array.isArray(b.productSlugs)
    ? JSON.stringify(b.productSlugs.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 8))
    : existing.product_slugs_json;
  const active = b.active !== undefined ? (b.active ? 1 : 0) : existing.active;
  const isFeatured = b.is_featured !== undefined ? (b.is_featured ? 1 : 0) : existing.is_featured;
  const sortOrder = b.sort_order !== undefined ? Math.max(0, Math.round(Number(b.sort_order))) : existing.sort_order;
  const seasonTag = b.season_tag !== undefined ? String(b.season_tag).trim().slice(0, 40) : (existing.season_tag || 'all');
  const startsAt = b.starts_at !== undefined ? String(b.starts_at).trim().slice(0, 20) : (existing.starts_at || '');
  const endsAt = b.ends_at !== undefined ? String(b.ends_at).trim().slice(0, 20) : (existing.ends_at || '');
  const giftNoteVi = b.gift_note_vi !== undefined ? String(b.gift_note_vi).trim().slice(0, 220) : (existing.gift_note_vi || '');
  const giftNoteEn = b.gift_note_en !== undefined ? String(b.gift_note_en).trim().slice(0, 220) : (existing.gift_note_en || '');

  db.prepare(`
    UPDATE combos
    SET title_vi = ?, title_en = ?, desc_vi = ?, desc_en = ?, badge_text = ?, discount_pct = ?, promo_code = ?,
        product_slugs_json = ?, active = ?, is_featured = ?, sort_order = ?,
        season_tag = ?, starts_at = ?, ends_at = ?, gift_note_vi = ?, gift_note_en = ?,
        updated_at = datetime('now')
    WHERE id = ?
  `).run(
    titleVi, titleEn, descVi, descEn, badgeText, discountPct, promoCode,
    productSlugsJson, active, isFeatured, sortOrder,
    seasonTag, startsAt, endsAt, giftNoteVi, giftNoteEn, id
  );

  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_COMBO', 'combo', id, { active, discountPct, seasonTag });
  scheduleSnapshotSync(db);
  const row = db.prepare('SELECT * FROM combos WHERE id = ?').get(id);
  res.json({ ok: true, combo: mapComboRow(row) });
});

app.delete('/api/admin/combos/:id', requirePermission('products', 'promotions'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, slug FROM combos WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Combo not found' });
    return;
  }
  db.prepare('DELETE FROM combos WHERE id = ?').run(id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_COMBO', 'combo', id, { slug: existing.slug });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

// ---------- INTERACTIVE GAMES & REWARD REPLACEMENT ENGINE ----------
function generateGameClaimCode(prefix: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const makeSeg = (len: number) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };
  for (let i = 0; i < 12; i++) {
    const code = `${prefix}-${makeSeg(4)}-${makeSeg(4)}`;
    const exists = db.prepare('SELECT id FROM game_reward_claims WHERE claim_code = ?').get(code);
    if (!exists) return code;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function generateGamePromoCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 12; i++) {
    const bytes = crypto.randomBytes(6);
    let seg = '';
    for (let j = 0; j < 6; j++) seg += alphabet[bytes[j] % alphabet.length];
    const code = `ROAR-GM-${seg}`;
    const exists = db.prepare('SELECT id FROM promotions WHERE code = ?').get(code);
    if (!exists) return code;
  }
  return `ROAR-GM-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function maskWinnerDisplayName(fullName: string): string {
  const trimmed = String(fullName || '').trim();
  if (!trimmed) return 'ROAR Member';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return `${parts[0].slice(0, 2)}***`;
  const last = parts[parts.length - 1];
  return `${parts.slice(0, -1).join(' ')} ${last.slice(0, 1)}***`;
}

function pickWeightedGameReward(rewards: any[]): any {
  const totalWeight = rewards.reduce((acc, r) => acc + Math.max(1, Number(r.weight || 1)), 0);
  if (totalWeight <= 0) return rewards[0];
  let roll = Math.random() * totalWeight;
  for (const r of rewards) {
    roll -= Math.max(1, Number(r.weight || 1));
    if (roll <= 0) return r;
  }
  return rewards[rewards.length - 1];
}

app.get('/api/games', (req: AuthedRequest, res) => {
  const configs = db
    .prepare(
      `SELECT * FROM game_configs
       ORDER BY CASE game_key
         WHEN 'wheel' THEN 1
         WHEN 'latteart' THEN 2
         WHEN 'roaster' THEN 3
         WHEN 'phinstack' THEN 4
         WHEN 'pinball' THEN 5
         WHEN 'beandash' THEN 6
         WHEN 'wordbrew' THEN 7
         WHEN 'mergecup' THEN 8
         WHEN 'tripletile' THEN 9
         WHEN 'layersort' THEN 10
         WHEN 'baristarush' THEN 11
         WHEN 'woodbolts' THEN 12
         WHEN 'fruitninja' THEN 13
         WHEN 'candysaga' THEN 14
         WHEN 'cubeaway' THEN 15
         WHEN 'blockblast' THEN 16
         WHEN 'shake' THEN 17
         WHEN 'fortune' THEN 18
         WHEN 'quiz' THEN 19
         WHEN 'memory' THEN 20
         WHEN 'harvest' THEN 21
         WHEN 'mystery' THEN 22
         ELSE 23
       END`
    )
    .all() as any[];
  const rewards = db
    .prepare('SELECT * FROM game_rewards ORDER BY game_key ASC, slot_order ASC, id ASC')
    .all() as any[];
  const today = getVietnamDateStr(0);

  const playsTodayByGame: Record<string, number> = {};
  const remainingFreeToday: Record<string, number> = {};
  let myClaims: any[] = [];
  let userPoints = null;

  if (req.authUser) {
    const playRows = db
      .prepare('SELECT game_key, COUNT(*) as cnt FROM game_plays WHERE user_id = ? AND play_date = ? GROUP BY game_key')
      .all(req.authUser.userId, today) as Array<{ game_key: string; cnt: number }>;
    for (const pr of playRows) {
      playsTodayByGame[pr.game_key] = Number(pr.cnt || 0);
    }
    myClaims = db
      .prepare('SELECT * FROM game_reward_claims WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 40')
      .all(req.authUser.userId);
    userPoints = getPointsSummary(req.authUser.userId);
  }

  const shareBonusToday = req.authUser ? getDailyShareBonusCount(db, req.authUser.userId, today) : 0;

  for (const cfg of configs) {
    const used = playsTodayByGame[cfg.game_key] || 0;
    remainingFreeToday[cfg.game_key] = Math.max(
      0,
      Number(cfg.daily_free_plays || 0) + shareBonusToday - used
    );
  }

  const recentWinnersRaw = db
    .prepare(
      `SELECT c.id, c.game_key, c.reward_type, c.reward_label_vi, c.reward_label_en,
              c.gift_product_name_vi, c.gift_product_name_en, c.created_at, u.full_name
       FROM game_reward_claims c
       LEFT JOIN users u ON u.id = c.user_id
       ORDER BY c.id DESC
       LIMIT 12`
    )
    .all() as any[];

  const recentWinners = recentWinnersRaw.map((w) => ({
    id: w.id,
    game_key: w.game_key,
    display_name: maskWinnerDisplayName(w.full_name),
    reward_type: w.reward_type,
    reward_label_vi: w.reward_label_vi,
    reward_label_en: w.reward_label_en,
    gift_product_name_vi: w.gift_product_name_vi,
    gift_product_name_en: w.gift_product_name_en,
    created_at: w.created_at,
  }));

  res.json({
    configs,
    rewards,
    remainingFreeToday,
    playsTodayByGame,
    shareBonusToday,
    myClaims,
    userPoints,
    recentWinners,
  });
});

app.post('/api/games/play', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const gameKey = String(req.body?.gameKey || '').trim() as GameKey;
  const useExtraPoints = Boolean(req.body?.useExtraPoints);
  const score = Math.max(0, Math.floor(Number(req.body?.score || 0)));
  const validKeys = Object.keys(GAME_CATEGORY_MAP) as GameKey[];
  if (!validKeys.includes(gameKey)) {
    res.status(400).json({ error: 'Mini-game không hợp lệ.' });
    return;
  }

  let cfg = db.prepare('SELECT * FROM game_configs WHERE game_key = ?').get(gameKey) as any;
  if (!cfg) {
    const fallbackCfg = DEFAULT_GAME_CONFIGS.find((c) => c.game_key === gameKey);
    if (fallbackCfg) {
      db.prepare(`
        INSERT OR IGNORE INTO game_configs (
          game_key, title_vi, title_en, subtitle_vi, subtitle_en,
          daily_free_plays, extra_play_cost_points, min_score_to_win, active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        fallbackCfg.game_key,
        fallbackCfg.title_vi,
        fallbackCfg.title_en,
        fallbackCfg.subtitle_vi,
        fallbackCfg.subtitle_en,
        fallbackCfg.daily_free_plays,
        fallbackCfg.extra_play_cost_points,
        fallbackCfg.min_score_to_win,
        fallbackCfg.active ? 1 : 0
      );
      cfg = db.prepare('SELECT * FROM game_configs WHERE game_key = ?').get(gameKey) as any;
    }
  }
  if (!cfg || !cfg.active) {
    res.status(400).json({ error: 'Mini-game này hiện đang tạm bảo trì.' });
    return;
  }

  const today = getVietnamDateStr(0);

  try {
    const outcome = db.transaction(() => {
      const playsRow = db
        .prepare('SELECT COUNT(*) as cnt FROM game_plays WHERE user_id = ? AND game_key = ? AND play_date = ?')
        .get(userId, gameKey, today) as { cnt: number };
      const playsToday = Number(playsRow?.cnt || 0);
      const shareBonusToday = getDailyShareBonusCount(db, userId, today);
      const freeRemaining = Math.max(0, Number(cfg.daily_free_plays || 0) + shareBonusToday - playsToday);

      let usedPoints = 0;
      if (freeRemaining <= 0) {
        if (!useExtraPoints) {
          throw Object.assign(new Error('Bạn đã hết lượt miễn phí hôm nay. Dùng điểm ROAR để chơi thêm lượt mới nhé!'), {
            status: 400,
            outOfFreePlays: true,
          });
        }
        const cost = Math.max(1, Number(cfg.extra_play_cost_points || 20));
        const ptsSummary = getPointsSummary(userId);
        if (ptsSummary.available < cost) {
          throw Object.assign(
            new Error(`Cần ${cost} điểm ROAR để chơi thêm (bạn đang có ${ptsSummary.available} điểm).`),
            { status: 400 }
          );
        }
        usedPoints = cost;
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
          VALUES (?, NULL, 'redeem', ?, ?, ?)
        `).run(
          userId,
          -cost,
          `Đổi ${cost} điểm chơi thêm ${cfg.title_vi}`,
          `Spent ${cost} pts for extra play: ${cfg.title_en}`
        );
      }

      const minScoreReq = Number(cfg.min_score_to_win || 0);
      if (minScoreReq > 0 && score < minScoreReq) {
        db.prepare(`
          INSERT INTO game_plays (user_id, game_key, play_date, used_points, score, reward_id, claim_id)
          VALUES (?, ?, ?, ?, ?, NULL, NULL)
        `).run(userId, gameKey, today, usedPoints, score);
        return {
          won: false,
          score,
          minScoreRequired: minScoreReq,
          usedPoints,
          reward: null,
          claim: null,
          promoCode: '',
        };
      }

      let eligible = db
        .prepare(
          `SELECT * FROM game_rewards
           WHERE game_key = ? AND active = 1 AND (stock_total < 0 OR stock_remaining > 0)
           ORDER BY slot_order ASC, id ASC`
        )
        .all(gameKey) as any[];

      if (eligible.length === 0) {
        const defaultRewards = DEFAULT_GAME_REWARDS.filter((r) => r.game_key === gameKey);
        if (defaultRewards.length > 0) {
          const insReward = db.prepare(`
            INSERT INTO game_rewards (
              game_key, slot_order, label_vi, label_en, description_vi, description_en,
              reward_type, reward_value, min_order_value, max_discount,
              gift_product_id, gift_product_slug, gift_product_name_vi, gift_product_name_en,
              gift_product_variant, gift_image_key,
              weight, stock_total, stock_remaining, color_hex, badge_vi, badge_en, active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `);
          for (const r of defaultRewards) {
            insReward.run(
              r.game_key,
              r.slot_order,
              r.label_vi,
              r.label_en,
              r.description_vi || '',
              r.description_en || '',
              r.reward_type,
              r.reward_value,
              r.min_order_value || 0,
              r.max_discount || 0,
              r.gift_product_id ?? null,
              r.gift_product_slug || '',
              r.gift_product_name_vi || '',
              r.gift_product_name_en || '',
              r.gift_product_variant || '',
              r.gift_image_key || 'product_robusta_house',
              r.weight,
              r.stock_total,
              r.stock_remaining,
              r.color_hex,
              r.badge_vi || '',
              r.badge_en || '',
              r.active ? 1 : 0
            );
          }
          eligible = db
            .prepare(
              `SELECT * FROM game_rewards
               WHERE game_key = ? AND active = 1 AND (stock_total < 0 OR stock_remaining > 0)
               ORDER BY slot_order ASC, id ASC`
            )
            .all(gameKey) as any[];
        }
      }

      if (eligible.length === 0) {
        throw Object.assign(new Error('Kho phần thưởng của trò chơi này đang được cập nhật thêm. Vui lòng thử lại sau!'), {
          status: 400,
        });
      }

      const wonReward = pickWeightedGameReward(eligible);
      if (Number(wonReward.stock_total) >= 0) {
        const updStock = db
          .prepare('UPDATE game_rewards SET stock_remaining = stock_remaining - 1 WHERE id = ? AND stock_remaining > 0')
          .run(wonReward.id);
        if (updStock.changes !== 1) {
          throw Object.assign(new Error('Phần thưởng vừa hết suất, vui lòng thử quay lại!'), { status: 409 });
        }
      }

      let promoCode = '';
      let claimCode = '';
      let claimStatus: 'active' | 'fulfilled' = 'active';
      const expiryIso = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 19).replace('T', ' ');
      const endDateStr = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

      if (wonReward.reward_type === 'points') {
        claimCode = generateGameClaimCode('PTS');
        claimStatus = 'fulfilled';
        const wonPts = Number(wonReward.reward_value || 0);
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, NULL, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
        `).run(
          userId,
          wonPts,
          `Thưởng Mini-Game (${cfg.title_vi}): ${wonReward.label_vi}`,
          `Mini-Game Reward (${cfg.title_en}): ${wonReward.label_en}`
        );
        createUserNotification(userId, {
          titleVi: `Thưởng Mini-Game ${cfg.title_vi}: +${wonPts.toLocaleString('vi-VN')} điểm ROAR!`,
          titleEn: `${cfg.title_en} Reward: +${wonPts.toLocaleString('en-US')} ROAR pts!`,
          messageVi: `Chúc mừng bạn trúng "${wonReward.label_vi}" từ trò chơi ${cfg.title_vi}. Điểm đã được cộng ngay vào tài khoản thành viên!`,
          messageEn: `You won "${wonReward.label_en}" in ${cfg.title_en}. Points have been credited immediately!`,
          category: 'event',
          linkUrl: '/account?tab=rewards',
        });
        syncUserTierInDb(userId);
      } else if (
        wonReward.reward_type === 'voucher_percent' ||
        wonReward.reward_type === 'voucher_fixed' ||
        wonReward.reward_type === 'free_shipping'
      ) {
        promoCode = generateGamePromoCode();
        claimCode = promoCode;
        const discountType =
          wonReward.reward_type === 'voucher_percent'
            ? 'percent'
            : wonReward.reward_type === 'voucher_fixed'
              ? 'fixed'
              : 'free_shipping';
        db.prepare(`
          INSERT INTO promotions (
            code, title_vi, title_en, description_vi, description_en, promo_type, discount_type,
            discount_value, max_discount, min_order_value, eligible_category, start_date, end_date,
            usage_limit, used_count, per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
          ) VALUES (?, ?, ?, ?, ?, 'game_reward', ?, ?, ?, ?, 'all', ?, ?, 1, 0, 1, 0, 1, '', ?, ?, 1)
        `).run(
          promoCode,
          `[Mini-Game] ${wonReward.label_vi}`,
          `[Mini-Game] ${wonReward.label_en}`,
          wonReward.description_vi || wonReward.label_vi,
          wonReward.description_en || wonReward.label_en,
          discountType,
          Number(wonReward.reward_value || 0),
          Number(wonReward.max_discount || 0),
          Number(wonReward.min_order_value || 0),
          today,
          endDateStr,
          `Mã thưởng cá nhân từ ${cfg.title_vi}. HSD tới ${endDateStr}.`,
          `Personal reward code from ${cfg.title_en}. Valid until ${endDateStr}.`
        );
        createUserNotification(userId, {
          titleVi: `Chúc mừng trúng thưởng ${wonReward.label_vi}!`,
          titleEn: `You won ${wonReward.label_en}!`,
          messageVi: `Mã ưu đãi ${promoCode} từ ${cfg.title_vi} đã được lưu vào tài khoản của bạn.`,
          messageEn: `Voucher ${promoCode} from ${cfg.title_en} has been saved to your account.`,
          category: 'promo',
          linkUrl: '/checkout',
        });
      } else {
        claimCode = generateGameClaimCode('GIFT-ROAR');
        createUserNotification(userId, {
          titleVi: `Trúng Quà Tặng Sản Phẩm: ${wonReward.gift_product_name_vi || wonReward.label_vi}`,
          titleEn: `Won Product Gift: ${wonReward.gift_product_name_en || wonReward.label_en}`,
          messageVi: `Nhập hoặc chọn mã ${claimCode} tại trang Thanh toán để nhận quà kèm đơn hàng.`,
          messageEn: `Apply gift code ${claimCode} at Checkout to receive your free gift with order.`,
          category: 'promo',
          linkUrl: '/checkout',
        });
      }

      const claimRes = db
        .prepare(`
          INSERT INTO game_reward_claims (
            user_id, game_key, reward_id, claim_code, reward_type,
            reward_label_vi, reward_label_en, reward_value, promo_code,
            gift_product_id, gift_product_slug, gift_product_name_vi, gift_product_name_en,
            gift_product_variant, gift_image_key, status, expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          userId,
          gameKey,
          wonReward.id,
          claimCode,
          wonReward.reward_type,
          wonReward.label_vi,
          wonReward.label_en,
          Number(wonReward.reward_value || 0),
          promoCode,
          wonReward.gift_product_id ?? null,
          wonReward.gift_product_slug || '',
          wonReward.gift_product_name_vi || '',
          wonReward.gift_product_name_en || '',
          wonReward.gift_product_variant || '',
          wonReward.gift_image_key || '',
          claimStatus,
          expiryIso
        );
      const claimId = Number(claimRes.lastInsertRowid);
      const claim = db.prepare('SELECT * FROM game_reward_claims WHERE id = ?').get(claimId);

      db.prepare(`
        INSERT INTO game_plays (user_id, game_key, play_date, used_points, score, reward_id, claim_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(userId, gameKey, today, usedPoints, score, wonReward.id, claimId);

      return {
        won: true,
        score,
        usedPoints,
        reward: wonReward,
        claim,
        promoCode,
      };
    })();

    recordWeeklyTournamentScore(db, userId, gameKey, score || (outcome?.won ? 180 : 60));
    try {
      upsertUserGameSave(userId, {
        gameKey,
        gameTitle: String(cfg?.title_vi || gameKey),
        category: String((GAME_CATEGORY_MAP as Record<string, string>)[gameKey] || 'arcade'),
        lastScore: score,
        highScore: score,
        incrementPlay: true,
        resumePath: `/play?game=${encodeURIComponent(gameKey)}`,
      });
    } catch {
      // non-blocking member game archive sync
    }

    const remainingRow = db
      .prepare('SELECT COUNT(*) as cnt FROM game_plays WHERE user_id = ? AND game_key = ? AND play_date = ?')
      .get(userId, gameKey, today) as { cnt: number };
    const shareBonusAfter = getDailyShareBonusCount(db, userId, today);

    res.json({
      ok: true,
      ...outcome,
      remainingFreeToday: Math.max(
        0,
        Number(cfg.daily_free_plays || 0) + shareBonusAfter - Number(remainingRow?.cnt || 0)
      ),
      points: getPointsSummary(userId),
    });
  } catch (err: any) {
    res.status(err.status || 400).json({
      error: err.message || 'Không thể thực hiện lượt chơi lúc này.',
      outOfFreePlays: Boolean(err.outOfFreePlays),
    });
  }
});

// =========================================================================
// ROAR CUBE AWAY 3D — PROGRESSION, UPGRADES, SKINS, STREAKS, EVENTS & SOCIAL
// =========================================================================

function formatPublicPlayerName(fullName: string | null | undefined, memberCode?: string): string {
  const clean = String(fullName || '').trim();
  if (!clean) return memberCode || 'ROAR Player';
  return clean;
}

function safeJsonArray<T>(raw: string | null | undefined, fallback: T[]): T[] {
  try {
    const parsed = JSON.parse(String(raw || ''));
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function safeUpgradesJson(raw: string | null | undefined): { radar: number; thruster: number; shield: number; arsenal: number } {
  try {
    const p = JSON.parse(String(raw || '{}'));
    return {
      radar: Math.max(0, Math.min(5, Number(p.radar || 0))),
      thruster: Math.max(0, Math.min(5, Number(p.thruster || 0))),
      shield: Math.max(0, Math.min(5, Number(p.shield || 0))),
      arsenal: Math.max(0, Math.min(5, Number(p.arsenal || 0))),
    };
  } catch {
    return { radar: 0, thruster: 0, shield: 0, arsenal: 0 };
  }
}

function hydrateCubeAwayProfile(userId: number): CubeAwayProfile {
  db.prepare('INSERT OR IGNORE INTO cubeaway_profiles (user_id) VALUES (?)').run(userId);
  const row = db
    .prepare(
      `SELECT p.*, u.full_name, u.member_code, u.tier
       FROM cubeaway_profiles p
       JOIN users u ON u.id = p.user_id
       WHERE p.user_id = ?`
    )
    .get(userId) as any;

  const today = getVietnamDateStr(0);
  const yesterday = getVietnamDateStr(-1);

  let streakDays = Number(row.streak_days || 0);
  let claimedDays = safeJsonArray<number>(row.streak_claimed_days_json, []);
  if (row.last_login_date && row.last_login_date !== today && row.last_login_date !== yesterday) {
    streakDays = 0;
    claimedDays = [];
  }

  return {
    user_id: Number(row.user_id),
    display_name: formatPublicPlayerName(row.full_name, row.member_code),
    member_code: String(row.member_code || ''),
    tier: String(row.tier || 'ROAR Member'),
    avatar_badge: String(row.avatar_badge || 'lion'),
    xp: Number(row.xp || 0),
    level: Number(row.level || 1),
    coins: Number(row.coins || 0),
    current_level: Number(row.current_level || 1),
    max_level: Number(row.max_level || 1),
    total_score: Number(row.total_score || 0),
    levels_cleared: Number(row.levels_cleared || 0),
    daily_cleared_count: Number(row.daily_cleared_count || 0),
    last_daily_date: String(row.last_daily_date || ''),
    active_skin: (row.active_skin || 'arcade') as CubeSkinId,
    unlocked_skins: safeJsonArray<CubeSkinId>(row.unlocked_skins_json, ['arcade']),
    active_backdrop: (row.active_backdrop || 'indigo_studio') as ArenaBackdropId,
    unlocked_backdrops: safeJsonArray<ArenaBackdropId>(row.unlocked_backdrops_json, ['indigo_studio']),
    upgrades: safeUpgradesJson(row.upgrades_json),
    tool_hammer: Number(row.tool_hammer || 0),
    tool_shuffle: Number(row.tool_shuffle || 0),
    tool_hint: Number(row.tool_hint || 0),
    streak_days: streakDays,
    last_login_date: String(row.last_login_date || ''),
    streak_claimed_days: claimedDays,
    event_cleared_stages: safeJsonArray<string>(row.event_cleared_stages_json, []),
  };
}

app.get('/api/cubeaway/state', (req: AuthedRequest, res) => {
  const today = getVietnamDateStr(0);
  const activeEvent = getActiveSpecialEvent(Date.now());
  const profile = req.authUser ? hydrateCubeAwayProfile(req.authUser.userId) : null;
  res.json({
    todayDate: today,
    activeEvent,
    profile,
  });
});

app.post('/api/cubeaway/complete-stage', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const mode = String(req.body?.mode || 'campaign') as 'campaign' | 'daily' | 'event';
  const stageKey = String(req.body?.stageKey || 'lvl-1').slice(0, 64);
  const levelNumber = Math.max(1, Math.floor(Number(req.body?.levelNumber || 1)));
  const score = Math.max(0, Math.floor(Number(req.body?.score || 0)));
  const movesUsed = Math.max(1, Math.floor(Number(req.body?.movesUsed || 1)));
  const timeMs = Math.max(500, Math.floor(Number(req.body?.timeMs || 10000)));
  const stars = Math.max(1, Math.min(3, Math.floor(Number(req.body?.stars || 3))));
  const baseCoins = Math.max(10, Math.min(400, Math.floor(Number(req.body?.coinReward || 45))));
  const baseXp = Math.max(10, Math.min(500, Math.floor(Number(req.body?.xpReward || 60))));

  if (!['campaign', 'daily', 'event'].includes(mode)) {
    res.status(400).json({ error: 'Chế độ chơi không hợp lệ.' });
    return;
  }

  const today = getVietnamDateStr(0);
  const activeEvent = getActiveSpecialEvent(Date.now());

  const result = db.transaction(() => {
    const profile = hydrateCubeAwayProfile(userId);
    const arsenalMult = 1 + profile.upgrades.arsenal * 0.2;
    const isFirstDailyToday = mode === 'daily' && profile.last_daily_date !== today;
    const dailyBonusMult = isFirstDailyToday ? 2 : 1;

    const earnedCoins = Math.round(baseCoins * arsenalMult * dailyBonusMult);
    const earnedXp = Math.round(baseXp * dailyBonusMult);

    let nextXp = profile.xp + earnedXp;
    let nextLevel = profile.level;
    let leveledUp = false;
    let bonusHammers = 0;

    while (nextXp >= computeXpForNextLevel(nextLevel)) {
      nextXp -= computeXpForNextLevel(nextLevel);
      nextLevel += 1;
      leveledUp = true;
      bonusHammers += profile.upgrades.arsenal > 0 ? 1 : 0;
    }

    const nextMaxLevel = mode === 'campaign' ? Math.max(profile.max_level, levelNumber + 1) : profile.max_level;
    const nextCurrentLevel = mode === 'campaign' ? levelNumber + 1 : profile.current_level;
    const nextDailyCleared = isFirstDailyToday ? profile.daily_cleared_count + 1 : profile.daily_cleared_count;
    const nextLastDaily = mode === 'daily' ? today : profile.last_daily_date;

    const eventStages = new Set(profile.event_cleared_stages);
    let eventCompletedNow = false;
    let eventBonusCoins = 0;
    let eventBonusRoarPts = 0;

    if (mode === 'event') {
      eventStages.add(stageKey);
      const allEventKeys = activeEvent.stages.map((s) => s.stageKey);
      const alreadyDoneAll = allEventKeys.every((k) => profile.event_cleared_stages.includes(k));
      const nowDoneAll = allEventKeys.every((k) => eventStages.has(k));
      if (!alreadyDoneAll && nowDoneAll) {
        eventCompletedNow = true;
        eventBonusCoins = activeEvent.bonusCoins;
        eventBonusRoarPts = activeEvent.bonusRoarPoints;
        db.prepare(`
          INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, NULL, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
        `).run(
          userId,
          eventBonusRoarPts,
          `Hoàn thành sự kiện Cube Away 3D: ${activeEvent.titleVi}`,
          `Completed Cube Away 3D Event: ${activeEvent.titleEn}`
        );
        syncUserTierInDb(userId);
      }
    }

    if (isFirstDailyToday) {
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en, expires_at)
        VALUES (?, NULL, 'earn_available', 25, ?, ?, datetime('now', '+365 days'))
      `).run(
        userId,
        `Thưởng Thử Thách Ngày Cube Away 3D (${today})`,
        `Cube Away 3D Daily Challenge Bonus (${today})`
      );
      syncUserTierInDb(userId);
    }

    db.prepare(`
      INSERT INTO cubeaway_scores (user_id, mode, stage_key, score, moves_used, time_ms, stars, play_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, mode, stageKey, score, movesUsed, timeMs, stars, today);

    db.prepare(`
      UPDATE cubeaway_profiles
      SET xp = ?,
          level = ?,
          coins = coins + ?,
          current_level = ?,
          max_level = ?,
          total_score = total_score + ?,
          levels_cleared = levels_cleared + 1,
          daily_cleared_count = ?,
          last_daily_date = ?,
          tool_hammer = tool_hammer + ?,
          event_cleared_stages_json = ?,
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(
      nextXp,
      nextLevel,
      earnedCoins + eventBonusCoins,
      nextCurrentLevel,
      nextMaxLevel,
      score,
      nextDailyCleared,
      nextLastDaily,
      bonusHammers,
      JSON.stringify([...eventStages]),
      userId
    );

    return {
      earnedCoins: earnedCoins + eventBonusCoins,
      earnedXp,
      leveledUp,
      newCharLevel: nextLevel,
      isFirstDailyToday,
      dailyRoarPoints: isFirstDailyToday ? 25 : 0,
      eventCompletedNow,
      eventBonusRoarPts,
      profile: hydrateCubeAwayProfile(userId),
    };
  })();

  res.json({ ok: true, ...result });
});

app.post('/api/cubeaway/upgrade', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const upgradeId = String(req.body?.upgradeId || '').trim() as CharacterUpgradeId;
  const spec = CHARACTER_UPGRADES.find((u) => u.id === upgradeId);
  if (!spec) {
    res.status(400).json({ error: 'Kỹ năng nâng cấp không hợp lệ.' });
    return;
  }

  try {
    const updatedProfile = db.transaction(() => {
      const profile = hydrateCubeAwayProfile(userId);
      const currentLvl = profile.upgrades[upgradeId] || 0;
      if (currentLvl >= spec.maxLevel) {
        throw new Error('Kỹ năng này đã đạt cấp tối đa!');
      }
      const cost = spec.baseCost + currentLvl * spec.costStep;
      if (profile.coins < cost) {
        throw new Error(`Cần ${cost} Cube Coins để nâng cấp (bạn đang có ${profile.coins} xu).`);
      }
      const nextUpgrades = { ...profile.upgrades, [upgradeId]: currentLvl + 1 };
      const bonusHammer = upgradeId === 'arsenal' ? 1 : 0;
      const bonusHint = upgradeId === 'radar' ? 1 : 0;

      db.prepare(`
        UPDATE cubeaway_profiles
        SET coins = coins - ?,
            upgrades_json = ?,
            tool_hammer = tool_hammer + ?,
            tool_hint = tool_hint + ?,
            updated_at = datetime('now')
        WHERE user_id = ?
      `).run(cost, JSON.stringify(nextUpgrades), bonusHammer, bonusHint, userId);

      return hydrateCubeAwayProfile(userId);
    })();
    res.json({ ok: true, profile: updatedProfile });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Không thể nâng cấp.' });
  }
});

app.post('/api/cubeaway/buy-tool', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const tool = String(req.body?.tool || '').trim() as 'hammer' | 'shuffle' | 'hint';
  const item = TOOL_SHOP_ITEMS.find((t) => t.tool === tool);
  if (!item) {
    res.status(400).json({ error: 'Vật phẩm không hợp lệ.' });
    return;
  }

  try {
    const updatedProfile = db.transaction(() => {
      const profile = hydrateCubeAwayProfile(userId);
      if (profile.coins < item.costCoins) {
        throw new Error(`Không đủ Xu (cần ${item.costCoins} Xu).`);
      }
      const col = tool === 'hammer' ? 'tool_hammer' : tool === 'shuffle' ? 'tool_shuffle' : 'tool_hint';
      db.prepare(`UPDATE cubeaway_profiles SET coins = coins - ?, ${col} = ${col} + 1, updated_at = datetime('now') WHERE user_id = ?`).run(
        item.costCoins,
        userId
      );
      return hydrateCubeAwayProfile(userId);
    })();
    res.json({ ok: true, profile: updatedProfile });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Không thể mua vật phẩm.' });
  }
});

app.post('/api/cubeaway/use-tool', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const tool = String(req.body?.tool || '').trim() as 'hammer' | 'shuffle' | 'hint';
  if (!['hammer', 'shuffle', 'hint'].includes(tool)) {
    res.status(400).json({ error: 'Công cụ không hợp lệ.' });
    return;
  }
  const col = tool === 'hammer' ? 'tool_hammer' : tool === 'shuffle' ? 'tool_shuffle' : 'tool_hint';
  const upd = db.prepare(`UPDATE cubeaway_profiles SET ${col} = ${col} - 1, updated_at = datetime('now') WHERE user_id = ? AND ${col} > 0`).run(userId);
  if (upd.changes !== 1) {
    res.status(400).json({ error: 'Bạn đã hết lượt sử dụng vật phẩm này!' });
    return;
  }
  res.json({ ok: true, profile: hydrateCubeAwayProfile(userId) });
});

app.post('/api/cubeaway/customize', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const kind = String(req.body?.kind || 'skin');
  const itemId = String(req.body?.itemId || '').trim();
  const avatarBadge = String(req.body?.avatarBadge || '').trim();

  if (kind === 'avatar' && avatarBadge) {
    db.prepare("UPDATE cubeaway_profiles SET avatar_badge = ?, updated_at = datetime('now') WHERE user_id = ?").run(avatarBadge.slice(0, 32), userId);
    res.json({ ok: true, profile: hydrateCubeAwayProfile(userId) });
    return;
  }

  try {
    const updatedProfile = db.transaction(() => {
      const profile = hydrateCubeAwayProfile(userId);
      if (kind === 'skin') {
        const skin = CUBE_SKINS.find((s) => s.id === itemId);
        if (!skin) throw new Error('Giao diện khối không tồn tại.');
        const unlocked = new Set(profile.unlocked_skins);
        let cost = 0;
        if (!unlocked.has(skin.id)) {
          cost = skin.costCoins;
          if (profile.coins < cost) {
            throw new Error(`Cần ${cost} Cube Coins để mở khóa ${skin.nameVi}.`);
          }
          unlocked.add(skin.id);
        }
        db.prepare(`
          UPDATE cubeaway_profiles
          SET coins = coins - ?, active_skin = ?, unlocked_skins_json = ?, updated_at = datetime('now')
          WHERE user_id = ?
        `).run(cost, skin.id, JSON.stringify([...unlocked]), userId);
      } else if (kind === 'backdrop') {
        const bd = ARENA_BACKDROPS.find((b) => b.id === itemId);
        if (!bd) throw new Error('Phông nền 3D không tồn tại.');
        const unlocked = new Set(profile.unlocked_backdrops);
        let cost = 0;
        if (!unlocked.has(bd.id)) {
          cost = bd.costCoins;
          if (profile.coins < cost) {
            throw new Error(`Cần ${cost} Cube Coins để mở khóa ${bd.nameVi}.`);
          }
          unlocked.add(bd.id);
        }
        db.prepare(`
          UPDATE cubeaway_profiles
          SET coins = coins - ?, active_backdrop = ?, unlocked_backdrops_json = ?, updated_at = datetime('now')
          WHERE user_id = ?
        `).run(cost, bd.id, JSON.stringify([...unlocked]), userId);
      } else {
        throw new Error('Tùy chọn không hợp lệ.');
      }
      return hydrateCubeAwayProfile(userId);
    })();
    res.json({ ok: true, profile: updatedProfile });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Không thể cập nhật giao diện.' });
  }
});

app.post('/api/cubeaway/claim-streak', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const today = getVietnamDateStr(0);
  const yesterday = getVietnamDateStr(-1);

  try {
    const result = db.transaction(() => {
      const profile = hydrateCubeAwayProfile(userId);
      if (profile.last_login_date === today) {
        throw new Error('Bạn đã nhận quà đăng nhập Cube Away hôm nay rồi!');
      }
      const nextStreak = profile.last_login_date === yesterday ? profile.streak_days + 1 : 1;
      const cycleDay = ((nextStreak - 1) % 7) + 1;
      const spec = CUBE_STREAK_REWARDS[cycleDay - 1] || CUBE_STREAK_REWARDS[0];
      const nextClaimed = cycleDay === 1 ? [1] : Array.from(new Set([...profile.streak_claimed_days, cycleDay]));

      let hammerAdd = 0;
      let shuffleAdd = 0;
      let hintAdd = 0;
      if (spec.toolGift?.tool === 'hammer') hammerAdd = spec.toolGift.qty;
      if (spec.toolGift?.tool === 'shuffle') shuffleAdd = spec.toolGift.qty;
      if (spec.toolGift?.tool === 'hint') hintAdd = spec.toolGift.qty;

      const unlockedSkins = new Set(profile.unlocked_skins);
      if (spec.skinUnlock) unlockedSkins.add(spec.skinUnlock);

      let nextXp = profile.xp + spec.xp;
      let nextLevel = profile.level;
      while (nextXp >= computeXpForNextLevel(nextLevel)) {
        nextXp -= computeXpForNextLevel(nextLevel);
        nextLevel += 1;
      }

      db.prepare(`
        UPDATE cubeaway_profiles
        SET xp = ?,
            level = ?,
            coins = coins + ?,
            tool_hammer = tool_hammer + ?,
            tool_shuffle = tool_shuffle + ?,
            tool_hint = tool_hint + ?,
            unlocked_skins_json = ?,
            streak_days = ?,
            last_login_date = ?,
            streak_claimed_days_json = ?,
            updated_at = datetime('now')
        WHERE user_id = ?
      `).run(
        nextXp,
        nextLevel,
        spec.coins,
        hammerAdd,
        shuffleAdd,
        hintAdd,
        JSON.stringify([...unlockedSkins]),
        nextStreak,
        today,
        JSON.stringify(nextClaimed),
        userId
      );

      return {
        claimedDay: cycleDay,
        streakDays: nextStreak,
        reward: spec,
        profile: hydrateCubeAwayProfile(userId),
      };
    })();
    res.json({ ok: true, ...result });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Không thể điểm danh lúc này.' });
  }
});

app.get('/api/cubeaway/leaderboard', (req: AuthedRequest, res) => {
  const tab = String(req.query.tab || 'global');
  const today = getVietnamDateStr(0);
  const viewerId = req.authUser?.userId || 0;

  if (tab === 'daily') {
    const rows = db
      .prepare(
        `SELECT s.user_id, u.full_name, u.member_code, u.tier, p.avatar_badge, p.level,
                MAX(s.score) as best_score, MIN(s.time_ms) as best_time_ms, MIN(s.moves_used) as min_moves
         FROM cubeaway_scores s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN cubeaway_profiles p ON p.user_id = s.user_id
         WHERE s.mode = 'daily' AND s.play_date = ?
         GROUP BY s.user_id
         ORDER BY best_score DESC, best_time_ms ASC
         LIMIT 25`
      )
      .all(today) as any[];
    res.json({
      tab: 'daily',
      entries: rows.map((r, i) => ({
        rank: i + 1,
        userId: r.user_id,
        displayName: formatPublicPlayerName(r.full_name, r.member_code),
        memberCode: r.member_code,
        tier: r.tier,
        avatarBadge: r.avatar_badge || 'lion',
        charLevel: r.level || 1,
        score: Number(r.best_score || 0),
        timeMs: Number(r.best_time_ms || 0),
        isMe: r.user_id === viewerId,
      })),
    });
    return;
  }

  if (tab === 'friends' && viewerId > 0) {
    const friendRows = db
      .prepare(
        `SELECT u.id as user_id, u.full_name, u.member_code, u.tier, p.avatar_badge, p.level, p.max_level, p.total_score, p.streak_days
         FROM cubeaway_profiles p
         JOIN users u ON u.id = p.user_id
         WHERE p.user_id = ?
            OR p.user_id IN (
              SELECT CASE WHEN f.user_a = ? THEN f.user_b ELSE f.user_a END
              FROM cubeaway_friendships f
              WHERE (f.user_a = ? OR f.user_b = ?) AND f.status = 'accepted'
            )
         ORDER BY p.total_score DESC, p.max_level DESC
         LIMIT 30`
      )
      .all(viewerId, viewerId, viewerId, viewerId) as any[];

    res.json({
      tab: 'friends',
      entries: friendRows.map((r, i) => ({
        rank: i + 1,
        userId: r.user_id,
        displayName: formatPublicPlayerName(r.full_name, r.member_code),
        memberCode: r.member_code,
        tier: r.tier,
        avatarBadge: r.avatar_badge || 'lion',
        charLevel: r.level || 1,
        maxLevel: r.max_level || 1,
        score: Number(r.total_score || 0),
        streakDays: Number(r.streak_days || 0),
        isMe: r.user_id === viewerId,
      })),
    });
    return;
  }

  const globalRows = db
    .prepare(
      `SELECT p.user_id, u.full_name, u.member_code, u.tier, p.avatar_badge, p.level, p.max_level, p.total_score, p.streak_days
       FROM cubeaway_profiles p
       JOIN users u ON u.id = p.user_id
       ORDER BY p.total_score DESC, p.max_level DESC, p.level DESC
       LIMIT 30`
    )
    .all() as any[];

  res.json({
    tab: 'global',
    entries: globalRows.map((r, i) => ({
      rank: i + 1,
      userId: r.user_id,
      displayName: formatPublicPlayerName(r.full_name, r.member_code),
      memberCode: r.member_code,
      tier: r.tier,
      avatarBadge: r.avatar_badge || 'lion',
      charLevel: r.level || 1,
      maxLevel: r.max_level || 1,
      score: Number(r.total_score || 0),
      streakDays: Number(r.streak_days || 0),
      isMe: r.user_id === viewerId,
    })),
  });
});

app.get('/api/cubeaway/friends', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const q = String(req.query.q || '').trim().toLowerCase();
  const today = getVietnamDateStr(0);

  const relations = db
    .prepare(
      `SELECT f.*,
              CASE WHEN f.user_a = ? THEN f.user_b ELSE f.user_a END as other_id
       FROM cubeaway_friendships f
       WHERE f.user_a = ? OR f.user_b = ?`
    )
    .all(userId, userId, userId) as any[];

  const relationByOther = new Map<number, any>();
  for (const r of relations) {
    relationByOther.set(Number(r.other_id), r);
  }

  const giftsSentToday = new Set(
    (
      db
        .prepare('SELECT receiver_id FROM cubeaway_friend_gifts WHERE sender_id = ? AND gift_date = ?')
        .all(userId, today) as Array<{ receiver_id: number }>
    ).map((g) => Number(g.receiver_id))
  );

  const friends: any[] = [];
  const incomingRequests: any[] = [];
  const outgoingRequests: any[] = [];

  for (const r of relations) {
    const otherId = Number(r.other_id);
    const other = db
      .prepare(
        `SELECT u.id, u.full_name, u.member_code, u.tier,
                COALESCE(p.avatar_badge, 'lion') as avatar_badge,
                COALESCE(p.level, 1) as char_level,
                COALESCE(p.max_level, 1) as max_level,
                COALESCE(p.total_score, 0) as total_score
         FROM users u
         LEFT JOIN cubeaway_profiles p ON p.user_id = u.id
         WHERE u.id = ?`
      )
      .get(otherId) as any;
    if (!other) continue;
    const card = {
      friendshipId: r.id,
      userId: other.id,
      displayName: formatPublicPlayerName(other.full_name, other.member_code),
      memberCode: other.member_code,
      tier: other.tier,
      avatarBadge: other.avatar_badge,
      charLevel: other.char_level,
      maxLevel: other.max_level,
      totalScore: other.total_score,
      giftedToday: giftsSentToday.has(other.id),
    };
    if (r.status === 'accepted') friends.push(card);
    else if (Number(r.requester_id) === userId) outgoingRequests.push(card);
    else incomingRequests.push(card);
  }

  const allCandidates = db
    .prepare(
      `SELECT u.id, u.full_name, u.member_code, u.tier,
              COALESCE(p.avatar_badge, 'lion') as avatar_badge,
              COALESCE(p.level, 1) as char_level,
              COALESCE(p.max_level, 1) as max_level,
              COALESCE(p.total_score, 0) as total_score
       FROM users u
       LEFT JOIN cubeaway_profiles p ON p.user_id = u.id
       WHERE u.id != ?
         AND (? = '' OR LOWER(u.full_name) LIKE ? OR LOWER(u.member_code) LIKE ?)
       ORDER BY COALESCE(p.total_score, 0) DESC, u.id ASC
       LIMIT 16`
    )
    .all(userId, q, `%${q}%`, `%${q}%`) as any[];

  const directory = allCandidates
    .filter((c) => !relationByOther.has(Number(c.id)))
    .slice(0, 8)
    .map((c) => ({
      userId: c.id,
      displayName: formatPublicPlayerName(c.full_name, c.member_code),
      memberCode: c.member_code,
      tier: c.tier,
      avatarBadge: c.avatar_badge,
      charLevel: c.char_level,
      maxLevel: c.max_level,
      totalScore: c.total_score,
    }));

  res.json({
    friends,
    incomingRequests,
    outgoingRequests,
    directory,
  });
});

app.post('/api/cubeaway/friends/request', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const targetUserId = Number(req.body?.targetUserId || 0);
  const memberCode = String(req.body?.memberCode || '').trim().toUpperCase();

  let target: any = null;
  if (targetUserId > 0) {
    target = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(targetUserId);
  } else if (memberCode) {
    target = db.prepare('SELECT id, full_name FROM users WHERE UPPER(TRIM(member_code)) = ?').get(memberCode);
  }

  if (!target || Number(target.id) === userId) {
    res.status(404).json({ error: 'Không tìm thấy người chơi phù hợp.' });
    return;
  }

  const a = Math.min(userId, Number(target.id));
  const b = Math.max(userId, Number(target.id));
  const existing = db.prepare('SELECT * FROM cubeaway_friendships WHERE user_a = ? AND user_b = ?').get(a, b) as any;

  if (existing) {
    if (existing.status === 'accepted') {
      res.status(400).json({ error: 'Hai bạn đã kết bạn rồi!' });
      return;
    }
    if (Number(existing.requester_id) !== userId) {
      db.prepare("UPDATE cubeaway_friendships SET status = 'accepted', updated_at = datetime('now') WHERE id = ?").run(existing.id);
      res.json({ ok: true, status: 'accepted' });
      return;
    }
    res.status(400).json({ error: 'Đã gửi lời mời kết bạn trước đó.' });
    return;
  }

  db.prepare(`
    INSERT INTO cubeaway_friendships (user_a, user_b, requester_id, status)
    VALUES (?, ?, ?, 'pending')
  `).run(a, b, userId);

  res.json({ ok: true, status: 'pending' });
});

app.post('/api/cubeaway/friends/respond', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const friendshipId = Number(req.body?.friendshipId || 0);
  const action = String(req.body?.action || 'accept');

  const row = db.prepare('SELECT * FROM cubeaway_friendships WHERE id = ?').get(friendshipId) as any;
  if (!row || (Number(row.user_a) !== userId && Number(row.user_b) !== userId)) {
    res.status(404).json({ error: 'Không tìm thấy lời mời.' });
    return;
  }
  if (action === 'accept' && Number(row.requester_id) !== userId) {
    db.prepare("UPDATE cubeaway_friendships SET status = 'accepted', updated_at = datetime('now') WHERE id = ?").run(friendshipId);
    res.json({ ok: true, status: 'accepted' });
  } else {
    db.prepare('DELETE FROM cubeaway_friendships WHERE id = ?').run(friendshipId);
    res.json({ ok: true, status: 'removed' });
  }
});

app.post('/api/cubeaway/friends/gift', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const friendId = Number(req.body?.friendId || 0);
  if (!friendId || friendId === userId) {
    res.status(400).json({ error: 'Bạn bè không hợp lệ.' });
    return;
  }

  const a = Math.min(userId, friendId);
  const b = Math.max(userId, friendId);
  const rel = db
    .prepare("SELECT id FROM cubeaway_friendships WHERE user_a = ? AND user_b = ? AND status = 'accepted'")
    .get(a, b);
  if (!rel) {
    res.status(400).json({ error: 'Cần kết bạn trước khi gửi quà năng lượng.' });
    return;
  }

  const today = getVietnamDateStr(0);
  try {
    db.transaction(() => {
      db.prepare('INSERT INTO cubeaway_friend_gifts (sender_id, receiver_id, gift_date, coins_amount) VALUES (?, ?, ?, 15)').run(
        userId,
        friendId,
        today
      );
      hydrateCubeAwayProfile(friendId);
      hydrateCubeAwayProfile(userId);
      db.prepare("UPDATE cubeaway_profiles SET coins = coins + 15, updated_at = datetime('now') WHERE user_id = ?").run(friendId);
      db.prepare("UPDATE cubeaway_profiles SET coins = coins + 5, updated_at = datetime('now') WHERE user_id = ?").run(userId);
    })();
    res.json({ ok: true, profile: hydrateCubeAwayProfile(userId) });
  } catch {
    res.status(400).json({ error: 'Bạn đã gửi quà cho người bạn này hôm nay rồi!' });
  }
});

registerRealtimeSagaRoutes(app);

app.get('/api/admin/games', requirePermission('promotions'), (_req, res) => {
  const configs = db.prepare('SELECT * FROM game_configs ORDER BY game_key ASC').all();
  const rewards = db.prepare('SELECT * FROM game_rewards ORDER BY game_key ASC, slot_order ASC, id ASC').all();
  const claims = db
    .prepare(
      `SELECT c.*, u.full_name as user_name, u.email as user_email, u.member_code
       FROM game_reward_claims c
       LEFT JOIN users u ON u.id = c.user_id
       ORDER BY c.id DESC
       LIMIT 120`
    )
    .all();
  const checkinSchedule = getCheckinRewardSchedule();
  res.json({ configs, rewards, claims, checkinSchedule });
});

app.patch('/api/admin/games/configs/:gameKey', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const gameKey = String(req.params.gameKey || '').trim();
  const existing = db.prepare('SELECT * FROM game_configs WHERE game_key = ?').get(gameKey) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy cấu hình mini-game' });
    return;
  }
  const b = req.body || {};
  db.prepare(`
    UPDATE game_configs SET
      title_vi = ?, title_en = ?, subtitle_vi = ?, subtitle_en = ?,
      daily_free_plays = ?, extra_play_cost_points = ?, min_score_to_win = ?, active = ?,
      updated_at = datetime('now')
    WHERE game_key = ?
  `).run(
    b.title_vi ?? existing.title_vi,
    b.title_en ?? existing.title_en,
    b.subtitle_vi ?? existing.subtitle_vi,
    b.subtitle_en ?? existing.subtitle_en,
    b.daily_free_plays !== undefined ? Math.max(0, Number(b.daily_free_plays)) : existing.daily_free_plays,
    b.extra_play_cost_points !== undefined ? Math.max(1, Number(b.extra_play_cost_points)) : existing.extra_play_cost_points,
    b.min_score_to_win !== undefined ? Math.max(0, Number(b.min_score_to_win)) : existing.min_score_to_win,
    b.active !== undefined ? (b.active ? 1 : 0) : existing.active,
    gameKey
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_GAME_CONFIG', 'game_config', gameKey, b);
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.post('/api/admin/games/rewards', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  if (!b.game_key || !b.label_vi || !b.reward_type) {
    res.status(400).json({ error: 'game_key, label_vi và reward_type là bắt buộc' });
    return;
  }
  const maxSlot = (
    db.prepare('SELECT COALESCE(MAX(slot_order), 0) as m FROM game_rewards WHERE game_key = ?').get(b.game_key) as {
      m: number;
    }
  ).m;
  const stockTotal = b.stock_total !== undefined ? Number(b.stock_total) : -1;
  const stockRemaining = b.stock_remaining !== undefined ? Number(b.stock_remaining) : stockTotal;

  const result = db
    .prepare(`
      INSERT INTO game_rewards (
        game_key, slot_order, label_vi, label_en, description_vi, description_en,
        reward_type, reward_value, min_order_value, max_discount,
        gift_product_id, gift_product_slug, gift_product_name_vi, gift_product_name_en,
        gift_product_variant, gift_image_key, weight, stock_total, stock_remaining,
        color_hex, badge_vi, badge_en, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      b.game_key,
      b.slot_order !== undefined ? Number(b.slot_order) : maxSlot + 1,
      String(b.label_vi).trim(),
      String(b.label_en || b.label_vi).trim(),
      b.description_vi || '',
      b.description_en || b.description_vi || '',
      b.reward_type,
      Number(b.reward_value || 0),
      Number(b.min_order_value || 0),
      Number(b.max_discount || 0),
      b.gift_product_id ? Number(b.gift_product_id) : null,
      b.gift_product_slug || '',
      b.gift_product_name_vi || '',
      b.gift_product_name_en || b.gift_product_name_vi || '',
      b.gift_product_variant || '',
      b.gift_image_key || 'product_robusta_house',
      Math.max(1, Number(b.weight || 10)),
      stockTotal,
      stockRemaining,
      b.color_hex || '#00552B',
      b.badge_vi || '',
      b.badge_en || b.badge_vi || '',
      b.active !== undefined ? (b.active ? 1 : 0) : 1
    );
  const newId = Number(result.lastInsertRowid);
  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_GAME_REWARD', 'game_reward', newId, {
    game_key: b.game_key,
    label_vi: b.label_vi,
  });
  scheduleSnapshotSync(db);
  res.status(201).json({ ok: true, id: newId });
});

app.put('/api/admin/games/rewards/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM game_rewards WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy phần thưởng' });
    return;
  }
  const b = req.body || {};
  db.prepare(`
    UPDATE game_rewards SET
      game_key = ?, slot_order = ?, label_vi = ?, label_en = ?,
      description_vi = ?, description_en = ?, reward_type = ?, reward_value = ?,
      min_order_value = ?, max_discount = ?, gift_product_id = ?, gift_product_slug = ?,
      gift_product_name_vi = ?, gift_product_name_en = ?, gift_product_variant = ?, gift_image_key = ?,
      weight = ?, stock_total = ?, stock_remaining = ?, color_hex = ?,
      badge_vi = ?, badge_en = ?, active = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.game_key ?? existing.game_key,
    b.slot_order !== undefined ? Number(b.slot_order) : existing.slot_order,
    b.label_vi ?? existing.label_vi,
    b.label_en ?? existing.label_en,
    b.description_vi ?? existing.description_vi,
    b.description_en ?? existing.description_en,
    b.reward_type ?? existing.reward_type,
    b.reward_value !== undefined ? Number(b.reward_value) : existing.reward_value,
    b.min_order_value !== undefined ? Number(b.min_order_value) : existing.min_order_value,
    b.max_discount !== undefined ? Number(b.max_discount) : existing.max_discount,
    b.gift_product_id !== undefined ? (b.gift_product_id ? Number(b.gift_product_id) : null) : existing.gift_product_id,
    b.gift_product_slug ?? existing.gift_product_slug,
    b.gift_product_name_vi ?? existing.gift_product_name_vi,
    b.gift_product_name_en ?? existing.gift_product_name_en,
    b.gift_product_variant ?? existing.gift_product_variant,
    b.gift_image_key ?? existing.gift_image_key,
    b.weight !== undefined ? Math.max(1, Number(b.weight)) : existing.weight,
    b.stock_total !== undefined ? Number(b.stock_total) : existing.stock_total,
    b.stock_remaining !== undefined ? Number(b.stock_remaining) : existing.stock_remaining,
    b.color_hex ?? existing.color_hex,
    b.badge_vi ?? existing.badge_vi,
    b.badge_en ?? existing.badge_en,
    b.active !== undefined ? (b.active ? 1 : 0) : existing.active,
    id
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_OR_REPLACE_GAME_REWARD', 'game_reward', id, {
    label_vi: b.label_vi ?? existing.label_vi,
    reward_type: b.reward_type ?? existing.reward_type,
    gift_product_slug: b.gift_product_slug ?? existing.gift_product_slug,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.delete('/api/admin/games/rewards/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, game_key, label_vi FROM game_rewards WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy phần thưởng' });
    return;
  }
  db.prepare('DELETE FROM game_rewards WHERE id = ?').run(id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_GAME_REWARD', 'game_reward', id, existing);
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.patch('/api/admin/games/claims/:id', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM game_reward_claims WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy lượt nhận thưởng' });
    return;
  }
  const b = req.body || {};
  const allowedStatuses = ['active', 'redeemed', 'fulfilled', 'expired', 'cancelled'];
  const nextStatus = allowedStatuses.includes(b.status) ? b.status : existing.status;
  db.prepare('UPDATE game_reward_claims SET status = ?, admin_note = ? WHERE id = ?').run(
    nextStatus,
    b.admin_note !== undefined ? String(b.admin_note) : existing.admin_note,
    id
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_GAME_CLAIM', 'game_reward_claim', id, {
    status: nextStatus,
  });
  res.json({ ok: true });
});

app.put('/api/admin/games/checkin-schedule', requirePermission('promotions'), (req: AuthedRequest, res) => {
  const schedule = req.body?.schedule;
  if (!Array.isArray(schedule) || schedule.length !== 7) {
    res.status(400).json({ error: 'Cần đủ 7 ngày điểm danh hợp lệ.' });
    return;
  }
  const normalized: CheckinScheduleDay[] = schedule.map((d: any, idx: number) => ({
    day: idx + 1,
    points: Math.max(0, Math.round(Number(d.points ?? 10))),
    bonusVi: String(d.bonusVi || '').trim(),
    bonusEn: String(d.bonusEn || d.bonusVi || '').trim(),
  }));
  db.prepare(`
    INSERT INTO site_settings (key, value) VALUES ('checkin_schedule_json', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(JSON.stringify(normalized));
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_CHECKIN_SCHEDULE', 'site_settings', 'checkin_schedule_json', {
    days: 7,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true, schedule: normalized });
});

app.get('/api/admin/games/analytics', requirePermission('promotions'), (req, res) => {
  const daysRaw = String(req.query.days || '14').toLowerCase();
  const days = daysRaw === 'all' || daysRaw === '0' ? 0 : Math.min(90, Math.max(7, Number(daysRaw) || 14));
  const sinceDate = days > 0 ? getVietnamDateStr(-(days - 1)) : '1970-01-01';

  const configs = db
    .prepare(
      `SELECT * FROM game_configs
       ORDER BY CASE game_key
         WHEN 'wheel' THEN 1
         WHEN 'latteart' THEN 2
         WHEN 'roaster' THEN 3
         WHEN 'phinstack' THEN 4
         WHEN 'pinball' THEN 5
         WHEN 'beandash' THEN 6
         WHEN 'wordbrew' THEN 7
         WHEN 'mergecup' THEN 8
         WHEN 'tripletile' THEN 9
         WHEN 'layersort' THEN 10
         WHEN 'baristarush' THEN 11
         WHEN 'woodbolts' THEN 12
         WHEN 'fruitninja' THEN 13
         WHEN 'candysaga' THEN 14
         WHEN 'cubeaway' THEN 15
         WHEN 'blockblast' THEN 16
         WHEN 'shake' THEN 17
         WHEN 'fortune' THEN 18
         WHEN 'quiz' THEN 19
         WHEN 'memory' THEN 20
         WHEN 'harvest' THEN 21
         WHEN 'mystery' THEN 22
         ELSE 23
       END`
    )
    .all() as any[];

  const plays = db
    .prepare('SELECT id, user_id, game_key, play_date, used_points, reward_id, claim_id FROM game_plays WHERE play_date >= ?')
    .all(sinceDate) as Array<{
      id: number;
      user_id: number;
      game_key: string;
      play_date: string;
      used_points: number;
      reward_id: number | null;
      claim_id: number | null;
    }>;

  const claims = db
    .prepare(
      `SELECT c.id, c.user_id, c.game_key, c.reward_type, c.claim_code, c.promo_code, c.status,
              c.redeemed_order_id, c.redeemed_at, substr(c.created_at, 1, 10) as claim_date,
              COALESCE(o.total, 0) as order_total, o.order_status
       FROM game_reward_claims c
       LEFT JOIN orders o ON (
         o.id = c.redeemed_order_id
         OR (c.promo_code != '' AND UPPER(o.voucher_code) = UPPER(c.promo_code))
       )
       WHERE substr(c.created_at, 1, 10) >= ?`
    )
    .all(sinceDate) as Array<{
      id: number;
      user_id: number;
      game_key: string;
      reward_type: string;
      claim_code: string;
      promo_code: string;
      status: string;
      redeemed_order_id: number | null;
      redeemed_at: string | null;
      claim_date: string;
      order_total: number;
      order_status: string | null;
    }>;

  const totalCheckins = (
    db.prepare('SELECT COUNT(*) as c FROM daily_checkins WHERE checkin_date >= ?').get(sinceDate) as { c: number }
  ).c;

  const isClaimConverted = (c: (typeof claims)[number]) =>
    c.status === 'redeemed' ||
    (c.status === 'fulfilled' && c.reward_type !== 'points') ||
    (Boolean(c.redeemed_order_id) && c.order_status !== 'Cancelled') ||
    (Number(c.order_total || 0) > 0 && c.order_status !== 'Cancelled');

  const isRedeemableType = (rt: string) => rt !== 'points';

  const uniquePlayerSet = new Set(plays.map((p) => p.user_id));
  const totalPlays = plays.length;
  const totalWins = plays.filter((p) => p.reward_id !== null).length;
  const totalPointsSpent = plays.reduce((acc, p) => acc + Number(p.used_points || 0), 0);

  const redeemableClaimsList = claims.filter((c) => isRedeemableType(c.reward_type));
  const convertedClaimsList = redeemableClaimsList.filter(isClaimConverted);
  const seenOrderKeys = new Set<string>();
  let attributedRevenueVnd = 0;
  for (const c of convertedClaimsList) {
    if (Number(c.order_total || 0) > 0) {
      const k = c.redeemed_order_id ? `oid:${c.redeemed_order_id}` : `code:${c.claim_code}`;
      if (!seenOrderKeys.has(k)) {
        seenOrderKeys.add(k);
        attributedRevenueVnd += Number(c.order_total || 0);
      }
    }
  }

  const summary = {
    totalPlays,
    uniquePlayers: uniquePlayerSet.size,
    totalWins,
    winRatePct: totalPlays > 0 ? Math.round((totalWins / totalPlays) * 1000) / 10 : 0,
    totalPointsSpent,
    totalRedeemableClaims: redeemableClaimsList.length,
    totalRedeemedOrders: convertedClaimsList.length,
    conversionRatePct:
      redeemableClaimsList.length > 0
        ? Math.round((convertedClaimsList.length / redeemableClaimsList.length) * 1000) / 10
        : 0,
    attributedRevenueVnd,
    totalCheckins: Number(totalCheckins || 0),
  };

  const byGame = configs.map((cfg) => {
    const gPlays = plays.filter((p) => p.game_key === cfg.game_key);
    const gWins = gPlays.filter((p) => p.reward_id !== null).length;
    const gUnique = new Set(gPlays.map((p) => p.user_id)).size;
    const gPts = gPlays.reduce((acc, p) => acc + Number(p.used_points || 0), 0);
    const gRedeemable = redeemableClaimsList.filter((c) => c.game_key === cfg.game_key);
    const gConverted = gRedeemable.filter(isClaimConverted);
    const gRevSeen = new Set<string>();
    let gRev = 0;
    for (const c of gConverted) {
      if (Number(c.order_total || 0) > 0) {
        const k = c.redeemed_order_id ? `oid:${c.redeemed_order_id}` : `code:${c.claim_code}`;
        if (!gRevSeen.has(k)) {
          gRevSeen.add(k);
          gRev += Number(c.order_total || 0);
        }
      }
    }
    return {
      game_key: cfg.game_key,
      title_vi: cfg.title_vi,
      title_en: cfg.title_en,
      plays: gPlays.length,
      uniquePlayers: gUnique,
      wins: gWins,
      winRatePct: gPlays.length > 0 ? Math.round((gWins / gPlays.length) * 1000) / 10 : 0,
      pointsSpent: gPts,
      redeemableClaims: gRedeemable.length,
      redeemedOrders: gConverted.length,
      conversionRatePct: gRedeemable.length > 0 ? Math.round((gConverted.length / gRedeemable.length) * 1000) / 10 : 0,
      attributedRevenueVnd: gRev,
    };
  });

  const windowDays = days > 0 ? days : 30;
  const dailyMap = new Map<string, { plays: number; wins: number; conversions: number }>();
  for (let i = windowDays - 1; i >= 0; i--) {
    const dStr = getVietnamDateStr(-i);
    dailyMap.set(dStr, { plays: 0, wins: 0, conversions: 0 });
  }
  for (const p of plays) {
    const cur = dailyMap.get(p.play_date);
    if (cur) {
      cur.plays += 1;
      if (p.reward_id !== null) cur.wins += 1;
    }
  }
  for (const c of convertedClaimsList) {
    const dKey = String(c.redeemed_at || c.claim_date || '').slice(0, 10);
    const cur = dailyMap.get(dKey);
    if (cur) cur.conversions += 1;
  }
  const dailySeries = Array.from(dailyMap.entries()).map(([date, val]) => ({
    date,
    label: date.slice(5),
    plays: val.plays,
    wins: val.wins,
    conversions: val.conversions,
  }));

  const rewardTypeMeta: Array<{ type: string; label: string }> = [
    { type: 'points', label: 'Điểm ROAR' },
    { type: 'voucher_percent', label: 'Voucher %' },
    { type: 'voucher_fixed', label: 'Voucher Tiền' },
    { type: 'free_shipping', label: 'Freeship' },
    { type: 'product_gift', label: 'Quà Sản Phẩm' },
  ];
  const byRewardType = rewardTypeMeta.map((rt) => {
    const rows = claims.filter((c) => c.reward_type === rt.type);
    const red = rows.filter((c) => (rt.type === 'points' ? c.status === 'fulfilled' : isClaimConverted(c))).length;
    return {
      reward_type: rt.type,
      label: rt.label,
      issued: rows.length,
      redeemed: red,
      conversionPct: rows.length > 0 ? Math.round((red / rows.length) * 1000) / 10 : 0,
    };
  });

  res.json({
    days,
    summary,
    byGame,
    dailySeries,
    byRewardType,
  });
});

app.get('/api/admin/b2b', requirePermission('b2b'), (_req, res) => {
  res.json({ inquiries: db.prepare('SELECT * FROM b2b_inquiries ORDER BY id DESC').all() });
});

app.patch('/api/admin/b2b/:id', requirePermission('b2b'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, quotedPrice, adminNotes } = req.body || {};
  db.prepare('UPDATE b2b_inquiries SET status = ?, quoted_price = ?, admin_notes = ? WHERE id = ?').run(
    status || 'reviewing',
    quotedPrice || '',
    adminNotes || '',
    id
  );
  scheduleSnapshotSync(db);
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_B2B_INQUIRY', 'b2b_inquiry', id, { status });
  res.json({ ok: true, id });
});

app.delete('/api/admin/b2b/:id', requirePermission('b2b'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM b2b_inquiries WHERE id = ?').run(id);
  scheduleSnapshotSync(db);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_B2B_INQUIRY', 'b2b_inquiry', id, {});
  res.json({ ok: true, id });
});

app.get('/api/admin/newsletter', requirePermission('b2b'), (_req, res) => {
  res.json({ subscribers: db.prepare('SELECT * FROM newsletter_subscribers ORDER BY id DESC').all() });
});

app.delete('/api/admin/newsletter/:id', requirePermission('b2b'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM newsletter_subscribers WHERE id = ?').run(id);
  scheduleSnapshotSync(db);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_NEWSLETTER_SUBSCRIBER', 'newsletter', id, {});
  res.json({ ok: true, id });
});

app.patch('/api/admin/personalities/:id', requirePermission('brand'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { customImageUrl, storyVi, storyEn, traitsVi, traitsEn } = req.body || {};
  const existing = db.prepare('SELECT * FROM personalities WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Personality not found' });
    return;
  }
  db.prepare(`
    UPDATE personalities SET custom_image_url = ?, story_vi = ?, story_en = ?, traits_vi = ?, traits_en = ? WHERE id = ?
  `).run(
    customImageUrl ?? existing.custom_image_url,
    storyVi ?? existing.story_vi,
    storyEn ?? existing.story_en,
    traitsVi ?? existing.traits_vi,
    traitsEn ?? existing.traits_en,
    id
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_PERSONALITY', 'personality', id, {});
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.patch('/api/admin/origins/:id', requirePermission('brand'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  const existing = db.prepare('SELECT * FROM coffee_origins WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Origin not found' });
    return;
  }
  db.prepare(`
    UPDATE coffee_origins SET sourcing_status = ?, characteristics_vi = ?, characteristics_en = ?, photo_attribution = ? WHERE id = ?
  `).run(
    b.sourcing_status ?? existing.sourcing_status,
    b.characteristics_vi ?? existing.characteristics_vi,
    b.characteristics_en ?? existing.characteristics_en,
    b.photo_attribution ?? existing.photo_attribution,
    id
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_ORIGIN', 'coffee_origin', id, {});
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

// ---------- WORDPRESS-STYLE MEDIA LIBRARY & JOURNAL POSTS & SETTINGS ----------
app.get('/api/admin/media', requirePermission('media', 'posts', 'products', 'pages', 'brand'), (_req, res) => {
  const assets = db.prepare('SELECT * FROM media_assets ORDER BY id DESC').all();
  res.json({ assets });
});

app.post('/api/admin/media', requirePermission('media'), (req: AuthedRequest, res) => {
  const { filename, dataUrl, externalUrl, title = '', altText = '' } = req.body || {};
  if (typeof externalUrl === 'string' && externalUrl.trim()) {
    const cleanUrl = externalUrl.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      res.status(400).json({ error: 'Đường dẫn ảnh phải bắt đầu bằng https:// hoặc http://' });
      return;
    }
    const cleanTitle = String(title || filename || 'ROAR External Media').trim();
    const cleanAlt = String(altText || cleanTitle).trim();
    const storedName = String(filename || 'external-image.webp').trim().slice(0, 120);
    const info = db
      .prepare(`
        INSERT INTO media_assets (filename, url, title, alt_text, mime_type, size_bytes, source_type)
        VALUES (?, ?, ?, ?, 'image/webp', ?, 'external_url')
      `)
      .run(storedName, cleanUrl, cleanTitle, cleanAlt, cleanUrl.length);
    const asset = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(Number(info.lastInsertRowid));
    logAudit(req.authUser!.userId, req.authUser!.email, 'UPLOAD_MEDIA', 'media_asset', Number(info.lastInsertRowid), { url: cleanUrl });
    scheduleSnapshotSync(db);
    res.status(201).json({ ok: true, asset });
    return;
  }

  if (!filename || !dataUrl || typeof dataUrl !== 'string') {
    res.status(400).json({ error: 'Thiếu tệp hình ảnh hợp lệ.' });
    return;
  }
  const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) {
    res.status(400).json({ error: 'Chỉ hỗ trợ định dạng ảnh PNG, JPG, WEBP hoặc GIF.' });
    return;
  }
  const mimeType = match[1].toLowerCase().replace('image/jpg', 'image/jpeg');
  const extMap: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
  };
  const ext = extMap[mimeType] || 'png';
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  const maxBytes = 10 * 1024 * 1024;
  if (buffer.length === 0 || buffer.length > maxBytes) {
    res.status(400).json({ error: 'Dung lượng ảnh phải lớn hơn 0 và không vượt quá 10MB.' });
    return;
  }

  const baseName = toSafeSlug(String(filename).replace(/\.[^.]+$/, '')) || 'roar-media';
  const storedName = `${Date.now()}-${baseName.slice(0, 48)}.${ext}`;
  const fullPath = path.join(UPLOADS_DIR, storedName);
  fs.writeFileSync(fullPath, buffer);
  const url = `/uploads/${storedName}`;

  const cleanTitle = String(title || baseName).trim();
  const cleanAlt = String(altText || cleanTitle).trim();
  const info = db
    .prepare(`
      INSERT INTO media_assets (filename, url, title, alt_text, mime_type, size_bytes, source_type)
      VALUES (?, ?, ?, ?, ?, ?, 'uploaded')
    `)
    .run(storedName, url, cleanTitle, cleanAlt, mimeType, buffer.length);

  const asset = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(Number(info.lastInsertRowid));
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPLOAD_MEDIA', 'media_asset', Number(info.lastInsertRowid), { url });
  scheduleSnapshotSync(db);
  res.status(201).json({ ok: true, asset });
});

app.patch('/api/admin/media/:id', requirePermission('media'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy hình ảnh' });
    return;
  }
  const { title, altText } = req.body || {};
  db.prepare('UPDATE media_assets SET title = ?, alt_text = ? WHERE id = ?').run(
    title ?? existing.title,
    altText ?? existing.alt_text,
    id
  );
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.delete('/api/admin/media/:id', requirePermission('media'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy hình ảnh' });
    return;
  }
  if (typeof existing.url === 'string' && existing.url.startsWith('/uploads/')) {
    const fileName = path.basename(existing.url);
    const filePath = path.join(UPLOADS_DIR, fileName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
  db.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_MEDIA', 'media_asset', id, { url: existing.url });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.get('/api/admin/journal', requirePermission('posts'), (req, res) => {
  const rows = db.prepare('SELECT * FROM journal_articles ORDER BY id DESC').all() as any[];
  let articles = rows.map(mapJournalRow);
  const streamFilter = req.query.stream ? String(req.query.stream).trim() : '';
  if (streamFilter && streamFilter !== 'all') {
    const normalized = normalizeEditorialStream(streamFilter);
    articles = articles.filter((a) => a.stream === normalized);
  }
  res.json({ articles });
});

app.post('/api/admin/journal', requirePermission('posts'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  if (!b.title_vi || !b.category) {
    res.status(400).json({ error: 'Vui lòng nhập Tiêu đề bài viết và Chuyên mục.' });
    return;
  }
  const stream = normalizeEditorialStream(
    b.stream ?? b.series ?? (String(b.category).toLowerCase() === 'market-news' ? 'market_news' : 'journal')
  );
  const bulletinDate = normalizeBulletinDate(b.bulletin_date);
  const ordinal = normalizeOrdinal(b.ordinal);
  let slug = buildCanonicalEditorialSlug({
    stream,
    bulletinDate,
    ordinal,
    slug: typeof b.slug === 'string' ? b.slug : undefined,
    title: String(b.title_vi),
  });
  const conflict = db.prepare('SELECT id FROM journal_articles WHERE slug = ?').get(slug);
  if (conflict) slug = `${slug}-${Date.now().toString().slice(-4)}`;

  const safeCover = isSafeImageKeyOrUrl(b.image_key) || 'hero_roar_coffee';
  const safeGallery = parseJournalGalleryJson(b.gallery);
  const safeChartType = String(b.chart_type || '').trim().slice(0, 60);
  const safeSeries = String(
    b.series || (stream === 'market_news' ? 'market-news' : stream === 'roar_journey' ? 'roar-journey' : '')
  ).trim().slice(0, 80);
  const safeSourceUrl = isSafeHttpReferenceUrl(b.source_url);
  const safeSourceLabel = String(b.source_label || '').trim().slice(0, 120);

  // Default new articles to 'draft'; publishing explicitly requires 'publish_posts'
  const rawWorkflow = String(b.workflow_status || '').trim().toLowerCase();
  const workflowStatus = JOURNAL_WORKFLOW_STATES.has(rawWorkflow)
    ? rawWorkflow
    : b.published === 1 || b.published === true
      ? 'published'
      : 'draft';
  if (workflowStatus === 'published' && !userHasPublishPermission(req.authUser!.userId)) {
    res.status(403).json({
      error: 'Tài khoản cần quyền xuất bản (publish_posts) để đăng bài trực tiếp.',
    });
    return;
  }
  const isPublished = workflowStatus === 'published';

  const resInsert = db
    .prepare(`
      INSERT INTO journal_articles (
        slug, category, stream, series, tags_json, title_vi, title_en, excerpt_vi, excerpt_en,
        content_vi, content_en, author, read_minutes, image_key, gallery_json, chart_type,
        source_url, source_label, bulletin_date, ordinal, contract_month, contract_year,
        price_value, price_currency, price_unit, market_observations_json, revision_version,
        workflow_status, qc_note, cms_edited, published, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, ?, datetime('now'))
    `)
    .run(
      slug,
      String(b.category).trim().slice(0, 80),
      stream,
      safeSeries,
      JSON.stringify(Array.isArray(b.tags) ? b.tags.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 20) : []),
      String(b.title_vi).trim(),
      String(b.title_en || b.title_vi).trim(),
      String(b.excerpt_vi || ''),
      String(b.excerpt_en || b.excerpt_vi || ''),
      String(b.content_vi || ''),
      String(b.content_en || b.content_vi || ''),
      String(b.author || 'Ban Biên Tập ROAR COFFEE').trim().slice(0, 120),
      Math.max(1, Math.min(60, Number(b.read_minutes || 4) || 4)),
      safeCover,
      JSON.stringify(safeGallery),
      safeChartType,
      safeSourceUrl,
      safeSourceLabel,
      bulletinDate,
      ordinal,
      normalizeContractMonth(b.contract_month),
      normalizeContractYear(b.contract_year),
      normalizePriceValue(b.price_value),
      String(b.price_currency || 'USD').trim().toUpperCase().slice(0, 10) || 'USD',
      String(b.price_unit || '').trim().slice(0, 40),
      JSON.stringify(normalizeMarketObservations(b.market_observations)),
      workflowStatus,
      String(b.qc_note || '').trim().slice(0, 500),
      isPublished ? 1 : 0
    );
  const newId = Number(resInsert.lastInsertRowid);
  publicApiResponseCache.clear();
  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_ARTICLE', 'journal_article', newId, {
    slug,
    stream,
    series: safeSeries,
    workflow_status: workflowStatus,
  });
  scheduleSnapshotSync(db);
  res.status(201).json({ ok: true, id: newId, slug, stream, workflow_status: workflowStatus, published: isPublished ? 1 : 0 });
});

app.post('/api/admin/journal/import', requirePermission('posts'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  const rawItems = Array.isArray(b.articles) ? b.articles : [];
  if (rawItems.length === 0 || rawItems.length > 100) {
    res.status(400).json({ error: 'Vui lòng cung cấp danh sách từ 1 đến 100 bài viết để nhập.' });
    return;
  }
  const overwriteCmsEdited = b.overwriteCmsEdited === true;
  const confirmRevision = b.confirmRevision === true;
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  let unchanged = 0;
  let requiresConfirmation = 0;
  const items: Array<{ slug: string; action: string; id?: number; workflow_status?: string; revision_version?: number }> = [];

  const runImport = db.transaction(() => {
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') {
        skipped += 1;
        items.push({ slug: '(invalid)', action: 'skipped_invalid' });
        continue;
      }
      const titleVi = String(raw.title_vi || '').trim();
      if (!titleVi) {
        skipped += 1;
        items.push({ slug: '(empty)', action: 'skipped_missing_fields' });
        continue;
      }
      const stream = normalizeEditorialStream(raw.stream ?? raw.series ?? 'market_news');
      const safeSeries = String(
        raw.series || (stream === 'market_news' ? 'market-news' : stream === 'roar_journey' ? 'roar-journey' : '')
      ).trim().slice(0, 80);
      const category = String(
        raw.category || (stream === 'market_news' ? 'market-news' : 'Coffee knowledge')
      ).trim().slice(0, 80);
      const bulletinDate = normalizeBulletinDate(raw.bulletin_date);
      const ordinal = normalizeOrdinal(raw.ordinal);
      const contractMonth = normalizeContractMonth(raw.contract_month);
      const contractYear = normalizeContractYear(raw.contract_year);
      const priceValue = normalizePriceValue(raw.price_value);
      const priceCurrency = String(raw.price_currency || 'USD').trim().toUpperCase().slice(0, 10) || 'USD';
      const priceUnit = String(raw.price_unit || '').trim().slice(0, 40);
      const marketObservations = normalizeMarketObservations(raw.market_observations);
      const slug = buildCanonicalEditorialSlug({
        stream,
        bulletinDate,
        ordinal,
        slug: typeof raw.slug === 'string' ? raw.slug : undefined,
        title: titleVi,
      });
      if (!slug) {
        skipped += 1;
        items.push({ slug: '(empty)', action: 'skipped_missing_fields' });
        continue;
      }
      const safeCover = isSafeImageKeyOrUrl(raw.image_key) || 'hero_roar_coffee';
      const safeGallery = parseJournalGalleryJson(raw.gallery);
      const safeChartType = String(raw.chart_type || '').trim().slice(0, 60);
      const safeSourceUrl = isSafeHttpReferenceUrl(raw.source_url);
      const safeSourceLabel = String(raw.source_label || '').trim().slice(0, 120);
      const tags = Array.isArray(raw.tags)
        ? raw.tags.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 20)
        : [];
      const payloadForHash = JSON.stringify({
        stream,
        bulletin_date: bulletinDate,
        ordinal,
        category,
        series: safeSeries,
        tags,
        title_vi: titleVi,
        title_en: String(raw.title_en || titleVi).trim(),
        excerpt_vi: String(raw.excerpt_vi || ''),
        excerpt_en: String(raw.excerpt_en || raw.excerpt_vi || ''),
        content_vi: String(raw.content_vi || ''),
        content_en: String(raw.content_en || raw.content_vi || ''),
        author: String(raw.author || 'Ban Biên Tập ROAR COFFEE').trim().slice(0, 120),
        read_minutes: Math.max(1, Math.min(60, Number(raw.read_minutes || 4) || 4)),
        image_key: safeCover,
        gallery: safeGallery,
        chart_type: safeChartType,
        source_url: safeSourceUrl,
        source_label: safeSourceLabel,
        contract_month: contractMonth,
        contract_year: contractYear,
        price_value: priceValue,
        price_currency: priceCurrency,
        price_unit: priceUnit,
        market_observations: marketObservations,
      });
      const importHash = crypto.createHash('sha256').update(payloadForHash).digest('hex');

      const findExisting = () => {
        if (bulletinDate && ordinal > 0) {
          const byKey = db
            .prepare(
              `SELECT id, slug, import_hash, cms_edited, workflow_status, published, revision_version
               FROM journal_articles
               WHERE stream = ? AND bulletin_date = ? AND ordinal = ?
               LIMIT 1`
            )
            .get(stream, bulletinDate, ordinal) as any;
          if (byKey) return byKey;
        }
        return db
          .prepare(
            `SELECT id, slug, import_hash, cms_edited, workflow_status, published, revision_version
             FROM journal_articles WHERE slug = ? LIMIT 1`
          )
          .get(slug) as any;
      };

      let existing = findExisting();
      if (!existing) {
        try {
          // Imported articles ALWAYS land in draft (published=0) pending QC review.
          const ins = db
            .prepare(
              `INSERT INTO journal_articles (
                slug, category, stream, series, tags_json, title_vi, title_en, excerpt_vi, excerpt_en,
                content_vi, content_en, author, read_minutes, image_key, gallery_json, chart_type,
                source_url, source_label, bulletin_date, ordinal, contract_month, contract_year,
                price_value, price_currency, price_unit, market_observations_json, import_hash, revision_version,
                workflow_status, cms_edited, published, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'draft', 0, 0, datetime('now'))`
            )
            .run(
              slug,
              category,
              stream,
              safeSeries,
              JSON.stringify(tags),
              titleVi,
              String(raw.title_en || titleVi).trim(),
              String(raw.excerpt_vi || ''),
              String(raw.excerpt_en || raw.excerpt_vi || ''),
              String(raw.content_vi || ''),
              String(raw.content_en || raw.content_vi || ''),
              String(raw.author || 'Ban Biên Tập ROAR COFFEE').trim().slice(0, 120),
              Math.max(1, Math.min(60, Number(raw.read_minutes || 4) || 4)),
              safeCover,
              JSON.stringify(safeGallery),
              safeChartType,
              safeSourceUrl,
              safeSourceLabel,
              bulletinDate,
              ordinal,
              contractMonth,
              contractYear,
              priceValue,
              priceCurrency,
              priceUnit,
              JSON.stringify(marketObservations),
              importHash
            );
          inserted += 1;
          items.push({
            slug,
            action: 'inserted_draft',
            id: Number(ins.lastInsertRowid),
            workflow_status: 'draft',
            revision_version: 1,
          });
          continue;
        } catch (err: any) {
          if (String(err?.code || '').includes('SQLITE_CONSTRAINT')) {
            existing = findExisting();
          } else {
            throw err;
          }
        }
      }

      if (!existing) {
        skipped += 1;
        items.push({ slug, action: 'skipped_conflict' });
        continue;
      }

      if (existing.import_hash === importHash) {
        unchanged += 1;
        skipped += 1;
        items.push({
          slug: existing.slug,
          action: 'skipped_unchanged',
          id: existing.id,
          workflow_status: existing.workflow_status,
          revision_version: Number(existing.revision_version || 1),
        });
      } else if ((Number(existing.published) === 1 || existing.workflow_status === 'published') && !confirmRevision) {
        requiresConfirmation += 1;
        skipped += 1;
        items.push({
          slug: existing.slug,
          action: 'requires_revision_confirmation',
          id: existing.id,
          workflow_status: existing.workflow_status,
          revision_version: Number(existing.revision_version || 1),
        });
      } else if (Number(existing.cms_edited || 0) === 1 && !overwriteCmsEdited) {
        skipped += 1;
        items.push({
          slug: existing.slug,
          action: 'skipped_cms_edited',
          id: existing.id,
          workflow_status: existing.workflow_status,
          revision_version: Number(existing.revision_version || 1),
        });
      } else {
        const nextRev = Number(existing.revision_version || 1) + 1;
        db.prepare(
          `UPDATE journal_articles SET
            category = ?, stream = ?, series = ?, tags_json = ?, title_vi = ?, title_en = ?,
            excerpt_vi = ?, excerpt_en = ?, content_vi = ?, content_en = ?, author = ?,
            read_minutes = ?, image_key = ?, gallery_json = ?, chart_type = ?,
            source_url = ?, source_label = ?,
            contract_month = ?, contract_year = ?, price_value = ?, price_currency = ?, price_unit = ?,
            market_observations_json = ?,
            import_hash = ?, revision_version = ?, updated_at = datetime('now')
           WHERE id = ?`
        ).run(
          category,
          stream,
          safeSeries,
          JSON.stringify(tags),
          titleVi,
          String(raw.title_en || titleVi).trim(),
          String(raw.excerpt_vi || ''),
          String(raw.excerpt_en || raw.excerpt_vi || ''),
          String(raw.content_vi || ''),
          String(raw.content_en || raw.content_vi || ''),
          String(raw.author || 'Ban Biên Tập ROAR COFFEE').trim().slice(0, 120),
          Math.max(1, Math.min(60, Number(raw.read_minutes || 4) || 4)),
          safeCover,
          JSON.stringify(safeGallery),
          safeChartType,
          safeSourceUrl,
          safeSourceLabel,
          contractMonth,
          contractYear,
          priceValue,
          priceCurrency,
          priceUnit,
          JSON.stringify(marketObservations),
          importHash,
          nextRev,
          existing.id
        );
        updated += 1;
        items.push({
          slug: existing.slug,
          action: 'updated',
          id: existing.id,
          workflow_status: existing.workflow_status,
          revision_version: nextRev,
        });
      }
    }
  });
  runImport.immediate();
  publicApiResponseCache.clear();
  logAudit(req.authUser!.userId, req.authUser!.email, 'IMPORT_ARTICLES', 'journal_article', 0, {
    inserted,
    updated,
    unchanged,
    skipped,
    requiresConfirmation,
  });
  scheduleSnapshotSync(db);
  const httpStatus = requiresConfirmation > 0 && inserted === 0 && updated === 0 ? 409 : 200;
  res.status(httpStatus).json({
    ok: httpStatus === 200,
    inserted,
    updated,
    unchanged,
    skipped,
    requiresConfirmation,
    items,
  });
});

app.post('/api/admin/journal/:id/workflow', requirePermission('posts'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM journal_articles WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy bài viết' });
    return;
  }
  const target = String(req.body?.targetStatus || '').trim().toLowerCase();
  if (!JOURNAL_WORKFLOW_STATES.has(target)) {
    res.status(400).json({ error: 'Trạng thái không hợp lệ. Chỉ chấp nhận draft, qc_pending, published, archived.' });
    return;
  }
  const current = JOURNAL_WORKFLOW_STATES.has(String(existing.workflow_status || '').toLowerCase())
    ? String(existing.workflow_status).toLowerCase()
    : Number(existing.published) === 1
      ? 'published'
      : 'draft';
  if (current === target) {
    res.json({ ok: true, id, workflow_status: current, published: Number(existing.published), unchanged: true });
    return;
  }
  if ((target === 'published' || current === 'published') && !userHasPublishPermission(req.authUser!.userId)) {
    res.status(403).json({
      error: 'Tài khoản cần quyền xuất bản (publish_posts) để xuất bản hoặc gỡ bài viết.',
    });
    return;
  }
  if (!JOURNAL_WORKFLOW_TRANSITIONS[current]?.has(target)) {
    res.status(409).json({
      error: `Không thể chuyển trực tiếp từ "${current}" sang "${target}". Quy trình chuẩn: draft -> qc_pending -> published.`,
      currentStatus: current,
      targetStatus: target,
    });
    return;
  }
  const qcNote = String(req.body?.qc_note || '').trim().slice(0, 500);
  const nextPublished = target === 'published' ? 1 : 0;
  const qcCheckedBy = target === 'published' || target === 'qc_pending' ? req.authUser!.email : existing.qc_checked_by || '';
  db.prepare(
    `UPDATE journal_articles SET
      workflow_status = ?, published = ?, qc_note = ?, qc_checked_by = ?, cms_edited = 1, updated_at = datetime('now')
     WHERE id = ?`
  ).run(target, nextPublished, qcNote || existing.qc_note || '', qcCheckedBy, id);
  publicApiResponseCache.clear();
  logAudit(req.authUser!.userId, req.authUser!.email, 'WORKFLOW_ARTICLE', 'journal_article', id, {
    slug: existing.slug,
    from: current,
    to: target,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true, id, previousStatus: current, workflow_status: target, published: nextPublished });
});

app.patch('/api/admin/journal/:id', requirePermission('posts'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM journal_articles WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy bài viết' });
    return;
  }
  const b = req.body || {};
  const nextStream =
    b.stream !== undefined
      ? normalizeEditorialStream(b.stream)
      : resolveArticleStream({ stream: existing.stream, series: b.series ?? existing.series });
  const nextSlug = b.slug ? toSafeSlug(b.slug) || existing.slug : existing.slug;
  if (nextSlug !== existing.slug) {
    const slugConflict = db.prepare('SELECT id FROM journal_articles WHERE slug = ? AND id != ?').get(nextSlug, id);
    if (slugConflict) {
      res.status(409).json({ error: 'Đường dẫn tĩnh (slug) này đã tồn tại ở bài viết khác.' });
      return;
    }
  }
  const currentWorkflow = JOURNAL_WORKFLOW_STATES.has(String(existing.workflow_status || '').toLowerCase())
    ? String(existing.workflow_status).toLowerCase()
    : Number(existing.published) === 1
      ? 'published'
      : 'draft';
  const rawWorkflow = b.workflow_status !== undefined ? String(b.workflow_status || '').trim().toLowerCase() : '';
  let nextWorkflow = currentWorkflow;
  if (rawWorkflow) {
    if (!JOURNAL_WORKFLOW_STATES.has(rawWorkflow)) {
      res.status(400).json({ error: 'Trạng thái không hợp lệ.' });
      return;
    }
    nextWorkflow = rawWorkflow;
  } else if (b.published !== undefined) {
    nextWorkflow = b.published ? 'published' : 'draft';
  }
  if (nextWorkflow !== currentWorkflow) {
    if ((nextWorkflow === 'published' || currentWorkflow === 'published') && !userHasPublishPermission(req.authUser!.userId)) {
      res.status(403).json({
        error: 'Tài khoản cần quyền xuất bản (publish_posts) để xuất bản hoặc gỡ bài viết.',
      });
      return;
    }
    if (!JOURNAL_WORKFLOW_TRANSITIONS[currentWorkflow]?.has(nextWorkflow)) {
      res.status(409).json({
        error: `Không thể chuyển trực tiếp từ "${currentWorkflow}" sang "${nextWorkflow}". Quy trình chuẩn: draft -> qc_pending -> published.`,
        currentStatus: currentWorkflow,
        targetStatus: nextWorkflow,
      });
      return;
    }
  }
  const nextPublished = nextWorkflow === 'published' ? 1 : 0;
  const nextImageKey = b.image_key !== undefined ? isSafeImageKeyOrUrl(b.image_key) || existing.image_key : existing.image_key;
  const nextGalleryJson =
    b.gallery !== undefined ? JSON.stringify(parseJournalGalleryJson(b.gallery)) : existing.gallery_json || '[]';
  const nextChartType =
    b.chart_type !== undefined ? String(b.chart_type || '').trim().slice(0, 60) : existing.chart_type || '';
  const nextSeries = b.series !== undefined ? String(b.series || '').trim().slice(0, 80) : existing.series || '';
  const nextSourceUrl = b.source_url !== undefined ? isSafeHttpReferenceUrl(b.source_url) : existing.source_url || '';
  const nextSourceLabel =
    b.source_label !== undefined ? String(b.source_label || '').trim().slice(0, 120) : existing.source_label || '';
  const nextQcNote = b.qc_note !== undefined ? String(b.qc_note || '').trim().slice(0, 500) : existing.qc_note || '';
  const nextBulletinDate =
    b.bulletin_date !== undefined ? normalizeBulletinDate(b.bulletin_date) : String(existing.bulletin_date || '');
  const nextOrdinal = b.ordinal !== undefined ? normalizeOrdinal(b.ordinal) : Number(existing.ordinal || 0);
  const nextContractMonth =
    b.contract_month !== undefined ? normalizeContractMonth(b.contract_month) : existing.contract_month;
  const nextContractYear =
    b.contract_year !== undefined ? normalizeContractYear(b.contract_year) : existing.contract_year;
  const nextPriceValue = b.price_value !== undefined ? normalizePriceValue(b.price_value) : existing.price_value;
  const nextPriceCurrency =
    b.price_currency !== undefined
      ? String(b.price_currency || 'USD').trim().toUpperCase().slice(0, 10) || 'USD'
      : String(existing.price_currency || 'USD');
  const nextPriceUnit =
    b.price_unit !== undefined ? String(b.price_unit || '').trim().slice(0, 40) : String(existing.price_unit || '');
  const nextMarketObservationsJson =
    b.market_observations !== undefined
      ? JSON.stringify(normalizeMarketObservations(b.market_observations))
      : String(existing.market_observations_json || '[]');

  db.prepare(`
    UPDATE journal_articles SET
      slug = ?, category = ?, stream = ?, series = ?, tags_json = ?,
      title_vi = ?, title_en = ?, excerpt_vi = ?, excerpt_en = ?,
      content_vi = ?, content_en = ?, author = ?, read_minutes = ?,
      image_key = ?, gallery_json = ?, chart_type = ?,
      source_url = ?, source_label = ?,
      bulletin_date = ?, ordinal = ?, contract_month = ?, contract_year = ?,
      price_value = ?, price_currency = ?, price_unit = ?,
      market_observations_json = ?,
      workflow_status = ?, qc_note = ?,
      cms_edited = 1, published = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextSlug,
    b.category !== undefined ? String(b.category).trim().slice(0, 80) : existing.category,
    nextStream,
    nextSeries,
    b.tags !== undefined
      ? JSON.stringify(Array.isArray(b.tags) ? b.tags.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 20) : [])
      : existing.tags_json,
    b.title_vi !== undefined ? String(b.title_vi).trim() : existing.title_vi,
    b.title_en !== undefined ? String(b.title_en).trim() : existing.title_en,
    b.excerpt_vi !== undefined ? String(b.excerpt_vi) : existing.excerpt_vi,
    b.excerpt_en !== undefined ? String(b.excerpt_en) : existing.excerpt_en,
    b.content_vi !== undefined ? String(b.content_vi) : existing.content_vi,
    b.content_en !== undefined ? String(b.content_en) : existing.content_en,
    b.author !== undefined ? String(b.author).trim().slice(0, 120) : existing.author,
    b.read_minutes !== undefined ? Math.max(1, Math.min(60, Number(b.read_minutes) || 4)) : existing.read_minutes,
    nextImageKey,
    nextGalleryJson,
    nextChartType,
    nextSourceUrl,
    nextSourceLabel,
    nextBulletinDate,
    nextOrdinal,
    nextContractMonth,
    nextContractYear,
    nextPriceValue,
    nextPriceCurrency,
    nextPriceUnit,
    nextMarketObservationsJson,
    nextWorkflow,
    nextQcNote,
    nextPublished,
    id
  );
  publicApiResponseCache.clear();
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_ARTICLE', 'journal_article', id, {
    slug: nextSlug,
    stream: nextStream,
    workflow_status: nextWorkflow,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true, stream: nextStream, workflow_status: nextWorkflow, published: nextPublished });
});

app.delete('/api/admin/journal/:id', requirePermission('posts'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM journal_articles WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy bài viết' });
    return;
  }
  if (
    (Number(existing.published) === 1 || String(existing.workflow_status || '').toLowerCase() === 'published') &&
    !userHasPublishPermission(req.authUser!.userId)
  ) {
    res.status(403).json({
      error: 'Tài khoản cần quyền xuất bản (publish_posts) để xóa bài viết đang công khai.',
    });
    return;
  }
  db.prepare('DELETE FROM journal_articles WHERE id = ?').run(id);
  publicApiResponseCache.clear();
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_ARTICLE', 'journal_article', id, { slug: existing.slug });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

// ---------- BREWING HANDBOOK CMS ROUTES (CẨM NANG PHA CHẾ) ----------
app.get('/api/admin/brewing-handbook', requirePermission('posts'), (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM brewing_handbook_articles ORDER BY sort_order ASC, id ASC')
    .all() as any[];
  res.json({ articles: rows.map(mapBrewingHandbookRow) });
});

app.post('/api/admin/brewing-handbook', requirePermission('posts'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  const titleVi = String(b.titleVi || '').trim();
  if (!titleVi) {
    res.status(400).json({ error: 'Vui lòng nhập tiêu đề bài Cẩm nang pha chế.' });
    return;
  }
  const topic = HANDBOOK_TOPIC_LABELS[b.topic] ? String(b.topic) : 'phin';
  let slug = toSafeSlug(b.slug || titleVi);
  if (!slug) slug = `cam-nang-${Date.now()}`;
  const conflict = db.prepare('SELECT id FROM brewing_handbook_articles WHERE slug = ?').get(slug);
  if (conflict) slug = `${slug}-${Date.now().toString().slice(-4)}`;

  const safeCover = isSafeImageKeyOrUrl(b.coverImageKey) || 'journal_phin_ritual';
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM brewing_handbook_articles').get() as {
    m: number;
  };
  const specObj = {
    dose: String(b.spec?.dose || '25g').slice(0, 80),
    water: String(b.spec?.water || '90ml').slice(0, 100),
    temp: String(b.spec?.temp || '92–95°C').slice(0, 60),
    time: String(b.spec?.time || '4:30').slice(0, 60),
    grindVi: String(b.spec?.grindVi || 'Vừa-thô').slice(0, 100),
    grindEn: String(b.spec?.grindEn || b.spec?.grindVi || 'Medium-Coarse').slice(0, 100),
  };
  const introVi = parseStringArrayJson(b.introVi);
  const introEn = parseStringArrayJson(b.introEn);
  const stepsVi = parseStringArrayJson(b.stepsVi);
  const stepsEn = parseStringArrayJson(b.stepsEn);

  const info = db
    .prepare(`
      INSERT INTO brewing_handbook_articles (
        slug, topic, topic_vi, topic_en, title_vi, title_en, excerpt_vi, excerpt_en,
        read_minutes, cover_image_key, spec_json, intro_vi_json, intro_en_json,
        steps_vi_json, steps_en_json, barista_tip_vi, barista_tip_en,
        primary_product_slug, secondary_product_slug, upsell_headline_vi, upsell_headline_en,
        upsell_reason_vi, upsell_reason_en, sort_order, cms_edited, published
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `)
    .run(
      slug,
      topic,
      HANDBOOK_TOPIC_LABELS[topic].vi,
      HANDBOOK_TOPIC_LABELS[topic].en,
      titleVi,
      String(b.titleEn || titleVi).trim(),
      String(b.excerptVi || ''),
      String(b.excerptEn || b.excerptVi || ''),
      Math.max(1, Math.min(45, Number(b.readMinutes || 4) || 4)),
      safeCover,
      JSON.stringify(specObj),
      JSON.stringify(introVi),
      JSON.stringify(introEn.length ? introEn : introVi),
      JSON.stringify(stepsVi),
      JSON.stringify(stepsEn.length ? stepsEn : stepsVi),
      String(b.baristaTipVi || ''),
      String(b.baristaTipEn || b.baristaTipVi || ''),
      String(b.primaryProductSlug || 'roar-phin-heritage').trim().slice(0, 120),
      String(b.secondaryProductSlug || 'roar-dam-bold').trim().slice(0, 120),
      String(b.upsellHeadlineVi || ''),
      String(b.upsellHeadlineEn || b.upsellHeadlineVi || ''),
      String(b.upsellReasonVi || ''),
      String(b.upsellReasonEn || b.upsellReasonVi || ''),
      Number(b.sortOrder || maxOrderRow.m + 1),
      b.published === 0 || b.published === false ? 0 : 1
    );
  const newId = Number(info.lastInsertRowid);
  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_HANDBOOK', 'brewing_handbook', newId, { slug });
  scheduleSnapshotSync(db);
  res.status(201).json({ ok: true, id: newId, slug });
});

app.patch('/api/admin/brewing-handbook/:id', requirePermission('posts'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM brewing_handbook_articles WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy bài Cẩm nang pha chế' });
    return;
  }
  const b = req.body || {};
  const nextSlug = b.slug ? toSafeSlug(b.slug) || existing.slug : existing.slug;
  if (nextSlug !== existing.slug) {
    const conflict = db
      .prepare('SELECT id FROM brewing_handbook_articles WHERE slug = ? AND id != ?')
      .get(nextSlug, id);
    if (conflict) {
      res.status(409).json({ error: 'Đường dẫn (slug) này đã tồn tại ở bài cẩm nang khác.' });
      return;
    }
  }
  const nextTopic =
    b.topic !== undefined && HANDBOOK_TOPIC_LABELS[b.topic] ? String(b.topic) : String(existing.topic || 'phin');
  const nextCover =
    b.coverImageKey !== undefined
      ? isSafeImageKeyOrUrl(b.coverImageKey) || existing.cover_image_key
      : existing.cover_image_key;
  const nextSpecJson =
    b.spec !== undefined
      ? JSON.stringify({
          dose: String(b.spec?.dose || '').slice(0, 80),
          water: String(b.spec?.water || '').slice(0, 100),
          temp: String(b.spec?.temp || '').slice(0, 60),
          time: String(b.spec?.time || '').slice(0, 60),
          grindVi: String(b.spec?.grindVi || '').slice(0, 100),
          grindEn: String(b.spec?.grindEn || b.spec?.grindVi || '').slice(0, 100),
        })
      : existing.spec_json;

  db.prepare(`
    UPDATE brewing_handbook_articles SET
      slug = ?, topic = ?, topic_vi = ?, topic_en = ?,
      title_vi = ?, title_en = ?, excerpt_vi = ?, excerpt_en = ?,
      read_minutes = ?, cover_image_key = ?, spec_json = ?,
      intro_vi_json = ?, intro_en_json = ?, steps_vi_json = ?, steps_en_json = ?,
      barista_tip_vi = ?, barista_tip_en = ?,
      primary_product_slug = ?, secondary_product_slug = ?,
      upsell_headline_vi = ?, upsell_headline_en = ?,
      upsell_reason_vi = ?, upsell_reason_en = ?,
      sort_order = ?, cms_edited = 1, published = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextSlug,
    nextTopic,
    HANDBOOK_TOPIC_LABELS[nextTopic].vi,
    HANDBOOK_TOPIC_LABELS[nextTopic].en,
    b.titleVi !== undefined ? String(b.titleVi).trim() : existing.title_vi,
    b.titleEn !== undefined ? String(b.titleEn).trim() : existing.title_en,
    b.excerptVi !== undefined ? String(b.excerptVi) : existing.excerpt_vi,
    b.excerptEn !== undefined ? String(b.excerptEn) : existing.excerpt_en,
    b.readMinutes !== undefined ? Math.max(1, Math.min(45, Number(b.readMinutes) || 4)) : existing.read_minutes,
    nextCover,
    nextSpecJson,
    b.introVi !== undefined ? JSON.stringify(parseStringArrayJson(b.introVi)) : existing.intro_vi_json,
    b.introEn !== undefined ? JSON.stringify(parseStringArrayJson(b.introEn)) : existing.intro_en_json,
    b.stepsVi !== undefined ? JSON.stringify(parseStringArrayJson(b.stepsVi)) : existing.steps_vi_json,
    b.stepsEn !== undefined ? JSON.stringify(parseStringArrayJson(b.stepsEn)) : existing.steps_en_json,
    b.baristaTipVi !== undefined ? String(b.baristaTipVi) : existing.barista_tip_vi,
    b.baristaTipEn !== undefined ? String(b.baristaTipEn) : existing.barista_tip_en,
    b.primaryProductSlug !== undefined
      ? String(b.primaryProductSlug).trim().slice(0, 120)
      : existing.primary_product_slug,
    b.secondaryProductSlug !== undefined
      ? String(b.secondaryProductSlug).trim().slice(0, 120)
      : existing.secondary_product_slug,
    b.upsellHeadlineVi !== undefined ? String(b.upsellHeadlineVi) : existing.upsell_headline_vi,
    b.upsellHeadlineEn !== undefined ? String(b.upsellHeadlineEn) : existing.upsell_headline_en,
    b.upsellReasonVi !== undefined ? String(b.upsellReasonVi) : existing.upsell_reason_vi,
    b.upsellReasonEn !== undefined ? String(b.upsellReasonEn) : existing.upsell_reason_en,
    b.sortOrder !== undefined ? Number(b.sortOrder) || existing.sort_order : existing.sort_order,
    b.published !== undefined ? (b.published ? 1 : 0) : existing.published,
    id
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_HANDBOOK', 'brewing_handbook', id, { slug: nextSlug });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

app.delete('/api/admin/brewing-handbook/:id', requirePermission('posts'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM brewing_handbook_articles WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy bài Cẩm nang pha chế' });
    return;
  }
  db.prepare('DELETE FROM brewing_handbook_articles WHERE id = ?').run(id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_HANDBOOK', 'brewing_handbook', id, {
    slug: existing.slug,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

// ---------- CMS SUBPAGES EDITOR (TRANG CON WEBSITE) ----------
app.get('/api/admin/pages', requirePermission('pages'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM cms_pages ORDER BY group_name ASC, slug ASC').all() as any[];
  const pages = rows.map((p) => {
    let sections = [];
    try {
      sections = JSON.parse(p.sections_json || '[]');
    } catch {
      sections = [];
    }
    return { ...p, sections };
  });
  res.json({ pages });
});

app.patch('/api/admin/pages/:slug', requirePermission('pages'), (req: AuthedRequest, res) => {
  const slug = req.params.slug;
  const existing = db.prepare('SELECT * FROM cms_pages WHERE slug = ?').get(slug) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy trang con' });
    return;
  }
  const b = req.body || {};
  db.prepare(`
    UPDATE cms_pages SET
      eyebrow_vi = ?, eyebrow_en = ?,
      title_vi = ?, title_en = ?,
      subtitle_vi = ?, subtitle_en = ?,
      body_vi = ?, body_en = ?,
      hero_image_key = ?,
      cta_label_vi = ?, cta_label_en = ?, cta_url = ?,
      sections_json = ?,
      updated_at = datetime('now')
    WHERE slug = ?
  `).run(
    b.eyebrow_vi ?? existing.eyebrow_vi,
    b.eyebrow_en ?? existing.eyebrow_en,
    b.title_vi ?? existing.title_vi,
    b.title_en ?? existing.title_en,
    b.subtitle_vi ?? existing.subtitle_vi,
    b.subtitle_en ?? existing.subtitle_en,
    b.body_vi ?? existing.body_vi,
    b.body_en ?? existing.body_en,
    b.hero_image_key ?? existing.hero_image_key,
    b.cta_label_vi ?? existing.cta_label_vi,
    b.cta_label_en ?? existing.cta_label_en,
    b.cta_url ?? existing.cta_url,
    b.sections !== undefined ? JSON.stringify(Array.isArray(b.sections) ? b.sections : []) : existing.sections_json,
    slug
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_CMS_PAGE', 'cms_page', slug, {
    title_vi: b.title_vi ?? existing.title_vi,
  });
  const updated = db.prepare('SELECT * FROM cms_pages WHERE slug = ?').get(slug) as any;
  scheduleSnapshotSync(db);
  res.json({ ok: true, page: { ...updated, sections: JSON.parse(updated.sections_json || '[]') } });
});

// ---------- ADMIN TEAM & RBAC PERMISSIONS MANAGEMENT ----------
app.get('/api/admin/team', requirePermission('team'), (_req, res) => {
  const adminRows = db
    .prepare(
      "SELECT id, email, full_name, phone, role, admin_role, admin_permissions_json, member_code, tier, created_at, password_hash FROM users WHERE role = 'admin' ORDER BY id ASC"
    )
    .all() as any[];

  const admins = adminRows.map((u) => {
    const rbac = resolveEffectiveAdminPermissions(u);
    return {
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      phone: u.phone,
      role: u.role,
      adminRole: rbac.adminRole,
      adminPermissions: rbac.adminPermissions,
      memberCode: u.member_code,
      tier: u.tier,
      createdAt: u.created_at,
      hasPassword: Boolean(u.password_hash && String(u.password_hash).includes(':')),
    };
  });

  const nonAdmins = db
    .prepare(
      "SELECT id, email, full_name, phone, role, member_code FROM users WHERE role != 'admin' ORDER BY id DESC LIMIT 100"
    )
    .all() as any[];

  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50').all();

  res.json({ admins, nonAdmins, auditLogs });
});

app.post('/api/admin/team', requirePermission('team'), (req: AuthedRequest, res) => {
  const { email, fullName, phone = '', password, adminRole = 'content_editor', permissions } = req.body || {};
  if (!email) {
    res.status(400).json({ error: 'Vui lòng nhập email quản trị viên.' });
    return;
  }
  const normalizedEmail = String(email).trim().toLowerCase();
  const validRole = Object.keys(ADMIN_ROLE_PRESETS).includes(adminRole) ? adminRole : 'custom_staff';
  const resolvedPerms: string[] =
    validRole === 'super_admin'
      ? [...ALL_ADMIN_PERMISSIONS]
      : Array.isArray(permissions)
        ? permissions.filter((p): p is string => (ALL_ADMIN_PERMISSIONS as readonly string[]).includes(p))
        : ADMIN_ROLE_PRESETS[validRole] || ['overview'];

  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as any;
  if (existing) {
    const actorRow = db
      .prepare('SELECT id, email, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
      .get(req.authUser!.userId) as any;
    const actorRbac = resolveEffectiveAdminPermissions(actorRow);
    const targetRbac = resolveEffectiveAdminPermissions(existing);

    if (existing.role === 'admin' && targetRbac.adminRole === 'super_admin' && actorRbac.adminRole !== 'super_admin') {
      res.status(403).json({ error: 'Chỉ Super Admin mới có thể chỉnh sửa tài khoản Super Admin.' });
      return;
    }
    if (validRole === 'super_admin' && actorRbac.adminRole !== 'super_admin') {
      res.status(403).json({ error: 'Chỉ Super Admin mới có thể cấp quyền Super Admin.' });
      return;
    }

    const rawPromotePassword = password !== undefined && password !== null ? String(password) : '';
    if (rawPromotePassword.length > 0 && rawPromotePassword.length < 8) {
      res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' });
      return;
    }

    db.prepare(`
      UPDATE users SET role = 'admin', admin_role = ?, admin_permissions_json = ?, email_verified = 1 WHERE id = ?
    `).run(validRole, JSON.stringify(resolvedPerms), existing.id);

    if (rawPromotePassword.length >= 8) {
      db.prepare('UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?').run(
        hashPassword(rawPromotePassword),
        existing.id
      );
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'PROMOTE_ADMIN_MEMBER', 'user', existing.id, {
      email: normalizedEmail,
      adminRole: validRole,
      permissions: resolvedPerms,
      passwordSet: rawPromotePassword.length >= 8,
    });
    res.status(200).json({ ok: true, id: existing.id, promoted: true });
    return;
  }

  if (!fullName || !password || String(password).length < 8) {
    res.status(400).json({ error: 'Tài khoản mới cần Họ tên và Mật khẩu tối thiểu 8 ký tự.' });
    return;
  }

  const memberCode = `RC-ADM-${Math.floor(1000 + Math.random() * 9000)}`;
  const ins = db
    .prepare(`
      INSERT INTO users (
        email, password_hash, full_name, phone, role, admin_role, admin_permissions_json,
        member_code, tier, email_verified
      ) VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, 'ROAR Gold', 1)
    `)
    .run(
      normalizedEmail,
      hashPassword(String(password)),
      String(fullName).trim(),
      String(phone || '').trim(),
      validRole,
      JSON.stringify(resolvedPerms),
      memberCode
    );

  const newId = Number(ins.lastInsertRowid);
  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_ADMIN_MEMBER', 'user', newId, {
    email: normalizedEmail,
    adminRole: validRole,
    permissions: resolvedPerms,
  });
  res.status(201).json({ ok: true, id: newId });
});

app.patch('/api/admin/team/:id', requirePermission('team'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as any;
  if (!target) {
    res.status(404).json({ error: 'Không tìm thấy thành viên' });
    return;
  }

  const { adminRole, permissions, revokeAdmin, fullName } = req.body || {};
  const superAdminCount = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'admin' AND admin_role = 'super_admin'").get() as { c: number }
  ).c;

  if (revokeAdmin) {
    if (target.id === req.authUser!.userId) {
      res.status(400).json({ error: 'Không thể tự thu hồi quyền quản trị của chính tài khoản đang đăng nhập.' });
      return;
    }
    if (target.admin_role === 'super_admin' && superAdminCount <= 1) {
      res.status(400).json({ error: 'Phải giữ lại ít nhất 1 Quản trị Tối cao (Super Admin).' });
      return;
    }
    db.prepare("UPDATE users SET role = 'customer', admin_role = 'none', admin_permissions_json = '[]' WHERE id = ?").run(id);
    logAudit(req.authUser!.userId, req.authUser!.email, 'REVOKE_ADMIN_MEMBER', 'user', id, { email: target.email });
    res.json({ ok: true });
    return;
  }

  const nextRole =
    adminRole && Object.keys(ADMIN_ROLE_PRESETS).includes(adminRole)
      ? String(adminRole)
      : target.admin_role && target.admin_role !== 'none'
        ? target.admin_role
        : 'custom_staff';

  if (target.admin_role === 'super_admin' && nextRole !== 'super_admin' && superAdminCount <= 1) {
    res.status(400).json({ error: 'Không thể hạ cấp Quản trị Tối cao cuối cùng trong hệ thống.' });
    return;
  }

  const nextPerms: string[] =
    nextRole === 'super_admin'
      ? [...ALL_ADMIN_PERMISSIONS]
      : Array.isArray(permissions)
        ? permissions.filter((p): p is string => (ALL_ADMIN_PERMISSIONS as readonly string[]).includes(p))
        : ADMIN_ROLE_PRESETS[nextRole] || JSON.parse(target.admin_permissions_json || '[]');

  if (target.id === req.authUser!.userId && nextRole !== 'super_admin' && !nextPerms.includes('team')) {
    res.status(400).json({ error: 'Không thể tự bỏ quyền Phân quyền Thành viên của chính bạn.' });
    return;
  }

  db.prepare(`
    UPDATE users SET
      role = 'admin',
      admin_role = ?,
      admin_permissions_json = ?,
      full_name = ?
    WHERE id = ?
  `).run(nextRole, JSON.stringify(nextPerms), fullName ? String(fullName).trim() : target.full_name, id);

  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_ADMIN_RBAC', 'user', id, {
    email: target.email,
    adminRole: nextRole,
    permissions: nextPerms,
  });
  res.json({ ok: true });
});

app.post('/api/admin/users/:id/reset-password', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const newPassword = String(req.body?.newPassword || '');
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'ID tài khoản không hợp lệ.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' });
    return;
  }

  const actorRow = db
    .prepare('SELECT id, email, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
    .get(req.authUser!.userId) as any;
  if (!actorRow || actorRow.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Administrator role required' });
    return;
  }

  const target = db
    .prepare('SELECT id, email, full_name, role, admin_role, admin_permissions_json FROM users WHERE id = ?')
    .get(id) as any;
  if (!target) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    return;
  }

  const actorRbac = resolveEffectiveAdminPermissions(actorRow);
  const isActorSuper = actorRbac.adminRole === 'super_admin';

  if (target.role === 'admin') {
    if (!isActorSuper && !actorRbac.adminPermissions.includes('team')) {
      res.status(403).json({ error: 'Bạn cần quyền Phân quyền Thành viên (team) để đặt lại mật khẩu Quản trị viên.' });
      return;
    }
    const targetRbac = resolveEffectiveAdminPermissions(target);
    if (targetRbac.adminRole === 'super_admin' && !isActorSuper) {
      res.status(403).json({ error: 'Chỉ Super Admin mới được phép đặt lại mật khẩu của tài khoản Super Admin.' });
      return;
    }
  } else {
    const canManageCustomers =
      isActorSuper ||
      actorRbac.adminPermissions.includes('customers') ||
      actorRbac.adminPermissions.includes('team');
    if (!canManageCustomers) {
      res.status(403).json({ error: 'Bạn chưa được cấp quyền Khách hàng hoặc Phân quyền Thành viên để đặt lại mật khẩu.' });
      return;
    }
  }

  db.prepare('UPDATE users SET password_hash = ?, reset_token = NULL, reset_expires = NULL WHERE id = ?').run(
    hashPassword(newPassword),
    id
  );

  logAudit(req.authUser!.userId, req.authUser!.email, 'ADMIN_RESET_PASSWORD', 'user', id, {
    targetEmail: target.email,
    targetRole: target.role,
  });

  createUserNotification(id, {
    titleVi: 'Mật khẩu tài khoản vừa được Quản trị viên đặt lại',
    titleEn: 'Your account password was reset by an administrator',
    messageVi: 'Quản trị viên ROAR COFFEE vừa đặt lại mật khẩu đăng nhập cho tài khoản của bạn. Vui lòng đổi lại mật khẩu cá nhân sau khi đăng nhập nếu cần.',
    messageEn: 'A ROAR COFFEE administrator reset your sign-in password. You may change it from your Account settings after signing in.',
    category: 'system',
    linkUrl: '/account',
  });

  res.json({ ok: true });
});

app.get('/api/admin/settings', requirePermission('settings'), (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

app.patch('/api/admin/settings', requirePermission('settings'), (req: AuthedRequest, res) => {
  const rawBody = (req.body || {}) as Record<string, unknown>;
  const updates = (
    rawBody.settings && typeof rawBody.settings === 'object' && !Array.isArray(rawBody.settings)
      ? rawBody.settings
      : rawBody
  ) as Record<string, unknown>;
  const urlKeys = new Set(['facebook_url', 'instagram_url', 'tiktok_url', 'youtube_url', 'zalo_url']);
  const pixelPatterns: Record<string, { regex: RegExp; hint: string }> = {
    tracking_ga4_id: {
      regex: /^(G-[A-Z0-9]{6,16}|AW-[0-9]{6,14}|GT-[A-Z0-9]{6,16})$/i,
      hint: 'Mã Google Analytics 4 không hợp lệ (ví dụ: G-XXXXXXXXXX)',
    },
    tracking_meta_pixel_id: {
      regex: /^[0-9]{10,20}$/,
      hint: 'Meta/Facebook Pixel ID chỉ gồm 10–20 chữ số',
    },
    tracking_tiktok_pixel_id: {
      regex: /^[A-Z0-9]{10,28}$/i,
      hint: 'TikTok Pixel ID không hợp lệ (10–28 ký tự chữ và số)',
    },
    tracking_zalo_pixel_id: {
      regex: /^[A-Za-z0-9_-]{6,40}$/,
      hint: 'Zalo Pixel ID không hợp lệ',
    },
    google_site_verification: {
      regex: /^[A-Za-z0-9_-]{8,128}$/,
      hint: 'Mã Google Search Console Meta Verification không hợp lệ',
    },
  };
  const upsert = db.prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, rawVal] of Object.entries(updates)) {
    if (rawVal && typeof rawVal === 'object') continue;
    const val = String(rawVal ?? '').trim();
    if (urlKeys.has(k) && val) {
      if (!/^https?:\/\//i.test(val)) {
        res.status(400).json({ error: `Liên kết ${k} phải bắt đầu bằng https:// hoặc http://` });
        return;
      }
    }
    if (pixelPatterns[k] && val) {
      if (!pixelPatterns[k].regex.test(val)) {
        res.status(400).json({ error: pixelPatterns[k].hint });
        return;
      }
    }
    upsert.run(k, val);
  }
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_SITE_SETTINGS', 'site_settings', 'global', updates);
  scheduleSnapshotSync(db);
  res.json({ ok: true });
});

// ---------- PORTABLE GITHUB SNAPSHOT SYNC / DOWNLOAD / RESTORE ----------
app.post('/api/admin/snapshot/sync', requirePermission('settings'), (req: AuthedRequest, res) => {
  const snap = exportCmsSnapshotToDisk(db);
  logAudit(req.authUser!.userId, req.authUser!.email, 'SYNC_CMS_SNAPSHOT', 'snapshot', 'roar-cms-snapshot.json', {
    products: snap.tables.products.length,
    origins: snap.tables.coffee_origins.length,
    pages: snap.tables.cms_pages.length,
    articles: snap.tables.journal_articles.length,
  });
  res.json({
    ok: true,
    exportedAt: snap.exportedAt,
    counts: {
      products: snap.tables.products.length,
      origins: snap.tables.coffee_origins.length,
      pages: snap.tables.cms_pages.length,
      articles: snap.tables.journal_articles.length,
      personalities: snap.tables.personalities.length,
      promotions: snap.tables.promotions.length,
      media: snap.tables.media_assets.length,
    },
  });
});

app.get('/api/admin/snapshot/download', requirePermission('settings'), (_req, res) => {
  const snap = buildCmsSnapshot(db);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="roar-coffee-cms-backup.json"');
  res.send(JSON.stringify(snap, null, 2));
});

app.post('/api/admin/snapshot/restore', requirePermission('settings'), (req: AuthedRequest, res) => {
  const body = req.body || {};
  const restored = restoreFromSnapshot(db, {
    force: true,
    snapshotData: body && body.tables ? body : undefined,
  });
  if (!restored) {
    res.status(400).json({ error: 'Không tìm thấy tệp Snapshot hợp lệ để khôi phục.' });
    return;
  }
  exportCmsSnapshotToDisk(db);
  logAudit(req.authUser!.userId, req.authUser!.email, 'RESTORE_CMS_SNAPSHOT', 'snapshot', 'roar-cms-snapshot.json', {});
  res.json({ ok: true });
});

// ---------- PRODUCTION DATA VAULT (NON-DESTRUCTIVE ADDITIVE BACKUP & CLOUD SYNC) ----------
app.get('/api/admin/production-vault/summary', requirePermission('settings'), (_req, res) => {
  try {
    const summary = getProductionVaultSummary(db);
    res.json({ ok: true, ...summary, summary });
  } catch (err: any) {
    console.error('Production vault summary error:', err);
    res.status(500).json({ error: 'Không thể đọc trạng thái kho dữ liệu Production.' });
  }
});

app.get('/api/admin/production-vault/export', requirePermission('settings'), (req: AuthedRequest, res) => {
  try {
    const vault = exportProductionVault(db);
    logAudit(req.authUser!.userId, req.authUser!.email, 'EXPORT_PRODUCTION_VAULT', 'production_vault', 'full', {
      users: vault.counts.users,
      orders: vault.counts.orders,
      walletTransactions: vault.counts.walletTransactions,
      gameProgressRows: vault.counts.gameProgressRows,
    });
    if (req.query.download === '1') {
      const dateStr = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="roar-production-vault-${dateStr}.json"`);
      res.send(JSON.stringify(vault, null, 2));
      return;
    }
    res.json({ ok: true, ...vault, vault });
  } catch (err: any) {
    console.error('Production vault export error:', err);
    res.status(500).json({ error: 'Không thể xuất kho dữ liệu Production.' });
  }
});

app.post('/api/admin/production-vault/merge', requirePermission('settings'), (req: AuthedRequest, res) => {
  try {
    const body = req.body || {};
    const payload = body.vault && body.vault.domains ? body.vault : body;
    if (!payload || !payload.domains || typeof payload.domains !== 'object') {
      res.status(400).json({ error: 'Tệp hoặc dữ liệu Production Vault không đúng định dạng.' });
      return;
    }
    const stats = mergeProductionVault(db, payload);
    const summary = getProductionVaultSummary(db);
    logAudit(req.authUser!.userId, req.authUser!.email, 'MERGE_PRODUCTION_VAULT', 'production_vault', 'additive_merge', {
      usersInserted: stats.usersInserted,
      ordersMerged: stats.ordersMerged,
      walletTransactionsMerged: stats.walletTransactionsMerged,
      gameProgressMerged: stats.gameProgressMerged,
    });
    res.json({ ok: true, stats, summary });
  } catch (err: any) {
    console.error('Production vault merge error:', err);
    res.status(500).json({ error: err?.message || 'Không thể gộp dữ liệu Production Vault.' });
  }
});

// ---------- ADMIN AI AUTO-TRANSLATION (VI -> EN) & VIETCOMBANK EXCHANGE RATE SYNC ----------
app.post('/api/admin/translate-vi-en', requirePermission('products', 'posts', 'pages', 'brand'), async (req, res) => {
  try {
    const translations = await translateProductViToEn(req.body || {});
    res.json({ ok: true, translations });
  } catch (err: any) {
    if (err instanceof GeminiTranslationError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    res.status(500).json({ error: err?.message || 'Lỗi dịch tự động VI → EN' });
  }
});

app.post('/api/admin/exchange-rate/vietcombank/sync', requirePermission('products', 'settings'), async (req: AuthedRequest, res) => {
  const { rateMode, applyToAllProducts } = req.body || {};
  const validMode: VcbRateMode | undefined =
    rateMode === 'buy' || rateMode === 'transfer' || rateMode === 'sell' ? rateMode : undefined;
  if (validMode) {
    db.prepare(
      "INSERT INTO site_settings (key, value) VALUES ('vcb_rate_mode', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    ).run(validMode);
  }
  const rate = await getVietcombankUsdRate(db, { force: true, modeOverride: validMode });

  let updatedProducts = 0;
  if (applyToAllProducts) {
    const allProducts = db.prepare('SELECT id, price_vnd, variants_json, pricing_tiers_json FROM products').all() as Array<{
      id: number;
      price_vnd: number;
      variants_json: string;
      pricing_tiers_json: string;
    }>;
    const updStmt = db.prepare('UPDATE products SET price_usd = ?, variants_json = ?, pricing_tiers_json = ? WHERE id = ?');
    const tx = db.transaction(() => {
      for (const p of allProducts) {
        const nextUsd = convertVndToUsdByRate(p.price_vnd, rate.activeRate);
        let variants: any[] = [];
        try {
          variants = JSON.parse(p.variants_json || '[]');
        } catch {
          variants = [];
        }
        const nextVariants = Array.isArray(variants)
          ? variants.map((v) => ({
              ...v,
              priceUsd:
                Number(v.priceVnd) > 0
                  ? convertVndToUsdByRate(Number(v.priceVnd), rate.activeRate)
                  : Number(v.priceUsd || 0),
            }))
          : [];

        let pricingTiers: any[] = [];
        try {
          pricingTiers = JSON.parse(p.pricing_tiers_json || '[]');
        } catch {
          pricingTiers = [];
        }
        const nextTiers = Array.isArray(pricingTiers)
          ? pricingTiers.map((t) => ({
              ...t,
              priceUsd:
                Number(t.priceVnd) > 0
                  ? convertVndToUsdByRate(Number(t.priceVnd), rate.activeRate)
                  : Number(t.priceUsd || 0),
            }))
          : [];

        updStmt.run(nextUsd, JSON.stringify(nextVariants), JSON.stringify(nextTiers), p.id);
        updatedProducts += 1;
      }
    });
    tx();
    logAudit(req.authUser!.userId, req.authUser!.email, 'SYNC_VCB_RATES_CATALOG', 'products', 'all', {
      activeRate: rate.activeRate,
      rateMode: rate.rateMode,
      updatedProducts,
    });
  }
  scheduleSnapshotSync(db);
  res.json({ ok: true, rate, updatedProducts });
});

// ============================================================================
// 1. BROADCAST & TARGETED PUSH NOTIFICATIONS CENTER
// ============================================================================
const ALLOWED_NOTIF_CATEGORIES = new Set(['order', 'promo', 'loyalty', 'system', 'event']);

app.get('/api/admin/notifications/campaigns', requirePermission('customers'), (_req, res) => {
  const campaigns = db
    .prepare('SELECT * FROM notification_campaigns ORDER BY id DESC LIMIT 60')
    .all() as any[];
  const totalMembers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role != 'admin'").get() as { c: number }).c;
  const pushOptInCount = (db.prepare("SELECT COUNT(DISTINCT user_id) as c FROM push_subscriptions WHERE permission_status = 'granted'").get() as { c: number }).c;
  const totalUnread = (db.prepare('SELECT COUNT(*) as c FROM user_notifications WHERE is_read = 0').get() as { c: number }).c;
  const totalSentAllTime = (db.prepare('SELECT COUNT(*) as c FROM user_notifications').get() as { c: number }).c;

  res.json({
    campaigns: campaigns.map((c) => {
      let targetMeta = {};
      try {
        targetMeta = JSON.parse(c.target_meta_json || '{}');
      } catch {
        targetMeta = {};
      }
      return { ...c, targetMeta };
    }),
    stats: {
      totalMembers,
      pushOptInCount,
      totalUnread,
      totalSentAllTime,
    },
  });
});

app.post('/api/admin/notifications/broadcast', requirePermission('customers'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  const titleVi = String(b.titleVi || '').trim().slice(0, 160);
  const titleEn = String(b.titleEn || titleVi).trim().slice(0, 160);
  const messageVi = String(b.messageVi || '').trim().slice(0, 1200);
  const messageEn = String(b.messageEn || messageVi).trim().slice(0, 1200);
  const category = ALLOWED_NOTIF_CATEGORIES.has(String(b.category || ''))
    ? (String(b.category) as 'order' | 'promo' | 'loyalty' | 'system' | 'event')
    : 'promo';
  const rawLink = String(b.linkUrl || '/promotions').trim();
  const linkUrl = rawLink.startsWith('/') ? rawLink.slice(0, 200) : '/promotions';
  const targetMode = ['all', 'selected', 'tier', 'b2b', 'inactive'].includes(String(b.targetMode || ''))
    ? String(b.targetMode)
    : 'all';
  const pushEnabled = b.pushEnabled !== false ? 1 : 0;

  if (!titleVi || !messageVi) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.' });
    return;
  }

  let recipientRows: Array<{ id: number }> = [];
  const targetMeta: Record<string, any> = {};

  if (targetMode === 'all') {
    recipientRows = db.prepare("SELECT id FROM users WHERE role != 'admin'").all() as Array<{ id: number }>;
  } else if (targetMode === 'selected') {
    const ids = Array.isArray(b.userIds)
      ? Array.from(new Set(b.userIds.map((x: any) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0)))
      : [];
    if (ids.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 thành viên nhận thông báo.' });
      return;
    }
    const placeholders = ids.map(() => '?').join(',');
    recipientRows = db.prepare(`SELECT id FROM users WHERE id IN (${placeholders})`).all(...ids) as Array<{ id: number }>;
    targetMeta.selectedCount = recipientRows.length;
    targetMeta.userIds = ids.slice(0, 50);
  } else if (targetMode === 'tier') {
    const tierName = normalizeMembershipTierName(String(b.tier || 'ROAR Member'));
    recipientRows = db.prepare("SELECT id FROM users WHERE role != 'admin' AND tier = ?").all(tierName) as Array<{ id: number }>;
    targetMeta.tier = tierName;
  } else if (targetMode === 'b2b') {
    recipientRows = db.prepare("SELECT id FROM users WHERE role = 'b2b_partner' OR b2b_verified = 1").all() as Array<{ id: number }>;
  } else if (targetMode === 'inactive') {
    const days = Math.max(7, Math.min(365, Math.round(Number(b.inactiveDays || 30))));
    recipientRows = db
      .prepare(`
        SELECT u.id FROM users u
        WHERE u.role != 'admin'
          AND NOT EXISTS (
            SELECT 1 FROM orders o
            WHERE (o.user_id = u.id OR LOWER(TRIM(o.customer_email)) = LOWER(TRIM(u.email)))
              AND o.created_at >= datetime('now', '-' || ? || ' days')
          )
      `)
      .all(days) as Array<{ id: number }>;
    targetMeta.inactiveDays = days;
  }

  const sendTx = db.transaction(() => {
    for (const r of recipientRows) {
      createUserNotification(r.id, {
        titleVi,
        titleEn,
        messageVi,
        messageEn,
        category,
        linkUrl,
      });
    }
    const campRes = db
      .prepare(`
        INSERT INTO notification_campaigns (
          title_vi, title_en, message_vi, message_en, category, target_mode, target_meta_json,
          link_url, push_enabled, recipient_count, created_by_email
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        titleVi,
        titleEn,
        messageVi,
        messageEn,
        category,
        targetMode,
        JSON.stringify(targetMeta),
        linkUrl,
        pushEnabled,
        recipientRows.length,
        req.authUser!.email
      );
    return Number(campRes.lastInsertRowid);
  });

  const campaignId = sendTx();
  logAudit(req.authUser!.userId, req.authUser!.email, 'BROADCAST_NOTIFICATION', 'notification_campaign', campaignId, {
    category,
    targetMode,
    recipientCount: recipientRows.length,
    pushEnabled: Boolean(pushEnabled),
  });

  res.status(201).json({
    ok: true,
    campaignId,
    sentCount: recipientRows.length,
  });
});

let cleanedDuplicateTierNotifs = false;
app.get('/api/account/notifications/poll', requireAuth, (req: AuthedRequest, res) => {
  if (!cleanedDuplicateTierNotifs) {
    cleanedDuplicateTierNotifs = true;
    try {
      db.prepare(`
        DELETE FROM user_notifications
        WHERE title_vi LIKE 'Chúc mừng thăng hạng thành viên:%'
          AND id NOT IN (
            SELECT MIN(id) FROM user_notifications
            WHERE title_vi LIKE 'Chúc mừng thăng hạng thành viên:%'
            GROUP BY user_id, title_vi
          )
      `).run();
    } catch {
      // ignore cleanup error
    }
  }
  const sinceId = Math.max(0, Math.floor(Number(req.query.sinceId || 0)));
  const unreadCount = (
    db.prepare('SELECT COUNT(*) as c FROM user_notifications WHERE user_id = ? AND is_read = 0').get(req.authUser!.userId) as { c: number }
  ).c;
  const latest = db
    .prepare(`
      SELECT id, title_vi, title_en, message_vi, message_en, category, link_url, is_read, created_at
      FROM user_notifications
      WHERE user_id = ? AND id > ?
      ORDER BY id DESC
      LIMIT 10
    `)
    .all(req.authUser!.userId, sinceId);
  const maxRow = db
    .prepare('SELECT COALESCE(MAX(id), 0) as maxId FROM user_notifications WHERE user_id = ?')
    .get(req.authUser!.userId) as { maxId: number };
  res.json({ unreadCount, latest, latestId: maxRow.maxId });
});

app.post('/api/account/push-preference', requireAuth, (req: AuthedRequest, res) => {
  const allowed = ['granted', 'in_app', 'denied', 'default', 'disabled'];
  const rawStatus = String(req.body?.permissionStatus || '');
  const permissionStatus = allowed.includes(rawStatus)
    ? rawStatus
    : req.body?.enabled === false
      ? 'disabled'
      : 'in_app';
  const deviceLabel = String(req.body?.deviceLabel || 'Web Browser').trim().slice(0, 100);
  const rawDeviceKey = String(req.body?.deviceKey || `${req.authUser!.userId}:${req.headers['user-agent'] || 'browser'}`);
  const endpointHash = crypto.createHash('sha256').update(`${req.authUser!.userId}:${rawDeviceKey}`).digest('hex').slice(0, 48);

  db.prepare(`
    INSERT INTO push_subscriptions (user_id, device_label, permission_status, endpoint_hash, last_seen_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(endpoint_hash) DO UPDATE SET
      device_label = excluded.device_label,
      permission_status = excluded.permission_status,
      last_seen_at = datetime('now')
  `).run(req.authUser!.userId, deviceLabel, permissionStatus, endpointHash);

  res.json({ ok: true, permissionStatus, enabled: permissionStatus !== 'disabled' });
});

// ============================================================================
// 2. WEBAUTHN BIOMETRIC AUTHENTICATION (FINGERPRINT / FACE ID PASSKEYS)
// ============================================================================
function base64UrlToBuffer(val: string): Buffer {
  const padded = val.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((val.length + 3) % 4);
  return Buffer.from(padded, 'base64');
}

function bufferToBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function resolveWebAuthnRpId(req: express.Request): string {
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  return rawHost.split(':')[0].toLowerCase() || 'localhost';
}

app.get('/api/auth/webauthn/credentials', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT id, credential_id, device_name, alg, sign_count, last_used_at, created_at FROM webauthn_credentials WHERE user_id = ? ORDER BY id DESC')
    .all(req.authUser!.userId);
  res.json({ credentials: rows });
});

app.delete('/api/auth/webauthn/credentials/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const result = db
    .prepare('DELETE FROM webauthn_credentials WHERE id = ? AND user_id = ?')
    .run(id, req.authUser!.userId);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Không tìm thấy khóa sinh trắc học này.' });
    return;
  }
  logAudit(req.authUser!.userId, req.authUser!.email, 'REVOKE_BIOMETRIC_PASSKEY', 'webauthn_credentials', id, {});
  res.json({ ok: true });
});

app.post('/api/auth/webauthn/register/options', requireAuth, (req: AuthedRequest, res) => {
  const user = db.prepare('SELECT id, email, full_name FROM users WHERE id = ?').get(req.authUser!.userId) as any;
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }
  const challenge = bufferToBase64Url(crypto.randomBytes(32));
  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.prepare('DELETE FROM webauthn_challenges WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO webauthn_challenges (challenge, user_id, email, flow, expires_at, used) VALUES (?, ?, ?, ?, ?, 0)').run(
    challenge,
    user.id,
    user.email,
    'register',
    expiresAt
  );

  const existing = db
    .prepare('SELECT credential_id FROM webauthn_credentials WHERE user_id = ?')
    .all(user.id) as Array<{ credential_id: string }>;

  const rpId = resolveWebAuthnRpId(req);
  res.json({
    challenge,
    rp: { name: 'ROAR COFFEE®', id: rpId },
    user: {
      id: bufferToBase64Url(Buffer.from(`roar-user-${user.id}`, 'utf8')),
      name: user.email,
      displayName: user.full_name || user.email,
    },
    pubKeyCredParams: [
      { type: 'public-key', alg: -7 }, // ES256 (ECDSA P-256)
      { type: 'public-key', alg: -257 }, // RS256
    ],
    timeout: 60000,
    attestation: 'none',
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      residentKey: 'preferred',
      userVerification: 'required',
    },
    excludeCredentials: existing.map((c) => ({ type: 'public-key', id: c.credential_id })),
  });
});

app.post('/api/auth/webauthn/register/verify', requireAuth, (req: AuthedRequest, res) => {
  const { credentialId, clientDataJSON, authenticatorData, publicKeySpki, alg, deviceName, transports } = req.body || {};
  if (!credentialId || !clientDataJSON || !authenticatorData || !publicKeySpki) {
    res.status(400).json({ error: 'Dữ liệu xác thực sinh trắc học không đầy đủ.' });
    return;
  }

  let clientData: any;
  try {
    clientData = JSON.parse(base64UrlToBuffer(String(clientDataJSON)).toString('utf8'));
  } catch {
    res.status(400).json({ error: 'clientDataJSON không hợp lệ.' });
    return;
  }

  if (clientData.type !== 'webauthn.create' || !clientData.challenge) {
    res.status(400).json({ error: 'Loại yêu cầu WebAuthn không hợp lệ.' });
    return;
  }

  const chRow = db
    .prepare("SELECT * FROM webauthn_challenges WHERE challenge = ? AND flow = 'register' AND used = 0")
    .get(String(clientData.challenge)) as any;
  if (!chRow || Number(chRow.expires_at) < Date.now() || Number(chRow.user_id) !== req.authUser!.userId) {
    res.status(400).json({ error: 'Phiên đăng ký sinh trắc học đã hết hạn. Vui lòng thử lại.' });
    return;
  }

  // Validate rpIdHash & SPKI public key parses cleanly
  const authDataBuf = base64UrlToBuffer(String(authenticatorData));
  if (authDataBuf.length < 37) {
    res.status(400).json({ error: 'authenticatorData không hợp lệ.' });
    return;
  }
  const rpId = resolveWebAuthnRpId(req);
  const expectedRpHash = crypto.createHash('sha256').update(rpId).digest();
  const actualRpHash = authDataBuf.subarray(0, 32);
  if (!crypto.timingSafeEqual(expectedRpHash, actualRpHash)) {
    res.status(400).json({ error: 'Tên miền xác thực sinh trắc học không khớp.' });
    return;
  }

  try {
    const spkiBuf = base64UrlToBuffer(String(publicKeySpki));
    crypto.createPublicKey({ key: spkiBuf, format: 'der', type: 'spki' });
  } catch {
    res.status(400).json({ error: 'Khóa công khai sinh trắc học không hợp lệ.' });
    return;
  }

  const signCount = authDataBuf.readUInt32BE(33);
  const cleanName = String(deviceName || 'Thiết bị Vân tay / Face ID').trim().slice(0, 80);
  const cleanTransports = Array.isArray(transports) ? transports.map((x: any) => String(x)).slice(0, 6) : ['internal'];

  db.prepare('UPDATE webauthn_challenges SET used = 1 WHERE challenge = ?').run(chRow.challenge);
  db.prepare(`
    INSERT INTO webauthn_credentials (user_id, credential_id, public_key_spki, alg, sign_count, device_name, transports_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(credential_id) DO UPDATE SET
      public_key_spki = excluded.public_key_spki,
      device_name = excluded.device_name,
      sign_count = excluded.sign_count
  `).run(
    req.authUser!.userId,
    String(credentialId),
    String(publicKeySpki),
    Number(alg || -7),
    signCount,
    cleanName,
    JSON.stringify(cleanTransports)
  );

  logAudit(req.authUser!.userId, req.authUser!.email, 'REGISTER_BIOMETRIC_PASSKEY', 'webauthn_credentials', String(credentialId).slice(0, 24), {
    deviceName: cleanName,
  });

  createUserNotification(req.authUser!.userId, {
    titleVi: `Đã bật đăng nhập Vân tay / Face ID (${cleanName})`,
    titleEn: `Biometric Sign-In Enabled (${cleanName})`,
    messageVi: 'Từ nay bạn có thể đăng nhập ROAR COFFEE chỉ với 1 chạm bằng vân tay hoặc nhận diện khuôn mặt an toàn chuẩn FIDO2.',
    messageEn: 'You can now sign in to ROAR COFFEE in one tap with hardware-backed Fingerprint or Face ID.',
    category: 'system',
    linkUrl: '/account?tab=profile',
  });

  res.status(201).json({ ok: true });
});

app.post('/api/auth/webauthn/login/options', (req, res) => {
  const rawEmail = String(req.body?.email || '').trim().toLowerCase();
  const challenge = bufferToBase64Url(crypto.randomBytes(32));
  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.prepare('DELETE FROM webauthn_challenges WHERE expires_at < ?').run(Date.now());

  let userRow: any = null;
  let allowCredentials: Array<{ type: 'public-key'; id: string }> = [];

  if (rawEmail) {
    userRow = db.prepare('SELECT id, email FROM users WHERE email = ?').get(rawEmail);
    if (userRow) {
      const creds = db
        .prepare('SELECT credential_id FROM webauthn_credentials WHERE user_id = ?')
        .all(userRow.id) as Array<{ credential_id: string }>;
      allowCredentials = creds.map((c) => ({ type: 'public-key', id: c.credential_id }));
      if (allowCredentials.length === 0) {
        res.status(404).json({
          error: 'Tài khoản này chưa đăng ký Vân tay / Khuôn mặt. Vui lòng đăng nhập bằng mật khẩu rồi bật Sinh trắc học tại mục Hồ sơ & Bảo mật.',
        });
        return;
      }
    }
  } else {
    const anyCreds = db.prepare('SELECT credential_id FROM webauthn_credentials ORDER BY id DESC LIMIT 20').all() as Array<{ credential_id: string }>;
    allowCredentials = anyCreds.map((c) => ({ type: 'public-key', id: c.credential_id }));
  }

  db.prepare('INSERT INTO webauthn_challenges (challenge, user_id, email, flow, expires_at, used) VALUES (?, ?, ?, ?, ?, 0)').run(
    challenge,
    userRow?.id || null,
    rawEmail,
    'login',
    expiresAt
  );

  res.json({
    challenge,
    rpId: resolveWebAuthnRpId(req),
    timeout: 60000,
    userVerification: 'required',
    allowCredentials,
  });
});

app.post('/api/auth/webauthn/login/verify', (req, res) => {
  const { credentialId, clientDataJSON, authenticatorData, signature } = req.body || {};
  if (!credentialId || !clientDataJSON || !authenticatorData || !signature) {
    res.status(400).json({ error: 'Thiếu dữ liệu xác thực sinh trắc học.' });
    return;
  }

  const cred = db.prepare('SELECT * FROM webauthn_credentials WHERE credential_id = ?').get(String(credentialId)) as any;
  if (!cred) {
    res.status(401).json({ error: 'Thiết bị sinh trắc học chưa được đăng ký trên hệ thống.' });
    return;
  }

  let clientData: any;
  const clientDataBuf = base64UrlToBuffer(String(clientDataJSON));
  try {
    clientData = JSON.parse(clientDataBuf.toString('utf8'));
  } catch {
    res.status(400).json({ error: 'clientDataJSON không hợp lệ.' });
    return;
  }

  if (clientData.type !== 'webauthn.get' || !clientData.challenge) {
    res.status(401).json({ error: 'Yêu cầu xác thực sinh trắc học không hợp lệ.' });
    return;
  }

  const chRow = db
    .prepare("SELECT * FROM webauthn_challenges WHERE challenge = ? AND flow = 'login' AND used = 0")
    .get(String(clientData.challenge)) as any;
  if (!chRow || Number(chRow.expires_at) < Date.now()) {
    res.status(401).json({ error: 'Phiên xác thực sinh trắc học đã hết hạn. Vui lòng thử lại.' });
    return;
  }

  const authDataBuf = base64UrlToBuffer(String(authenticatorData));
  if (authDataBuf.length < 37) {
    res.status(401).json({ error: 'Dữ liệu thiết bị không hợp lệ.' });
    return;
  }

  const rpId = resolveWebAuthnRpId(req);
  const expectedRpHash = crypto.createHash('sha256').update(rpId).digest();
  const actualRpHash = authDataBuf.subarray(0, 32);
  if (!crypto.timingSafeEqual(expectedRpHash, actualRpHash)) {
    res.status(401).json({ error: 'Tên miền xác thực không khớp.' });
    return;
  }

  const flags = authDataBuf[32];
  const userPresent = (flags & 0x01) !== 0;
  if (!userPresent) {
    res.status(401).json({ error: 'Không xác nhận được thao tác người dùng trên cảm biến.' });
    return;
  }

  const nextSignCount = authDataBuf.readUInt32BE(33);
  if (Number(cred.sign_count) > 0 && nextSignCount > 0 && nextSignCount <= Number(cred.sign_count)) {
    res.status(401).json({ error: 'Phát hiện bất thường bộ đếm bảo mật (Replay Protection).' });
    return;
  }

  const clientDataHash = crypto.createHash('sha256').update(clientDataBuf).digest();
  const signedPayload = Buffer.concat([authDataBuf, clientDataHash]);
  const sigBuf = base64UrlToBuffer(String(signature));

  let verified = false;
  try {
    const pubKey = crypto.createPublicKey({
      key: base64UrlToBuffer(String(cred.public_key_spki)),
      format: 'der',
      type: 'spki',
    });
    verified = crypto.verify('sha256', signedPayload, pubKey, sigBuf);
  } catch {
    verified = false;
  }

  if (!verified) {
    res.status(401).json({ error: 'Chữ ký sinh trắc học không hợp lệ.' });
    return;
  }

  db.prepare('UPDATE webauthn_challenges SET used = 1 WHERE challenge = ?').run(chRow.challenge);
  db.prepare("UPDATE webauthn_credentials SET sign_count = ?, last_used_at = datetime('now') WHERE id = ?").run(
    nextSignCount,
    cred.id
  );

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(cred.user_id) as any;
  if (!user) {
    res.status(401).json({ error: 'Tài khoản không tồn tại.' });
    return;
  }

  const syncedTier = syncUserTierInDb(user.id);
  const token = signSessionToken({ userId: user.id, email: user.email, role: user.role });
  setSessionCookie(req, res, token);
  const rbac = resolveEffectiveAdminPermissions(user);

  res.json({
    token,
    biometricDevice: cred.device_name,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      phone: user.phone,
      role: user.role,
      adminRole: rbac.adminRole,
      adminPermissions: rbac.adminPermissions,
      memberCode: user.member_code,
      tier: syncedTier,
      emailVerified: Boolean(user.email_verified),
      totpEnabled: Boolean(user.totp_enabled),
      companyName: user.company_name,
      b2bVerified: Boolean(user.b2b_verified),
    },
  });
});

// ============================================================================
// 3. PERSONALIZED TASTE PROFILE & SMART RECOMMENDATION ENGINE
// ============================================================================
app.get('/api/account/preferences', requireAuth, (req: AuthedRequest, res) => {
  const row = db.prepare('SELECT * FROM user_taste_preferences WHERE user_id = ?').get(req.authUser!.userId) as any;
  if (!row) {
    res.json({
      preferences: {
        brewMethods: ['phin'],
        roastLevel: 'medium_dark',
        flavorNotes: ['chocolate', 'bold'],
        caffeineLevel: 'balanced',
        favoriteCategories: ['roasted'],
        budgetRange: 'standard',
      },
    });
    return;
  }
  const safeArr = (s: string) => {
    try {
      const p = JSON.parse(s || '[]');
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  };
  res.json({
    preferences: {
      brewMethods: safeArr(row.brew_methods_json),
      roastLevel: row.roast_level || 'medium_dark',
      flavorNotes: safeArr(row.flavor_notes_json),
      caffeineLevel: row.caffeine_level || 'balanced',
      favoriteCategories: safeArr(row.favorite_categories_json),
      budgetRange: row.budget_range || 'standard',
      updatedAt: row.updated_at,
    },
  });
});

app.put('/api/account/preferences', requireAuth, (req: AuthedRequest, res) => {
  const b = req.body || {};
  const brewMethods = Array.isArray(b.brewMethods) ? b.brewMethods.map((x: any) => String(x).slice(0, 30)).slice(0, 6) : [];
  const flavorNotes = Array.isArray(b.flavorNotes) ? b.flavorNotes.map((x: any) => String(x).slice(0, 30)).slice(0, 6) : [];
  const favoriteCategories = Array.isArray(b.favoriteCategories) ? b.favoriteCategories.map((x: any) => String(x).slice(0, 30)).slice(0, 6) : [];
  const roastLevel = ['light', 'medium', 'medium_dark', 'dark'].includes(String(b.roastLevel)) ? String(b.roastLevel) : 'medium_dark';
  const caffeineLevel = ['low', 'balanced', 'high'].includes(String(b.caffeineLevel)) ? String(b.caffeineLevel) : 'balanced';
  const budgetRange = ['economy', 'standard', 'premium'].includes(String(b.budgetRange)) ? String(b.budgetRange) : 'standard';

  db.prepare(`
    INSERT INTO user_taste_preferences (user_id, brew_methods_json, roast_level, flavor_notes_json, caffeine_level, favorite_categories_json, budget_range, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      brew_methods_json = excluded.brew_methods_json,
      roast_level = excluded.roast_level,
      flavor_notes_json = excluded.flavor_notes_json,
      caffeine_level = excluded.caffeine_level,
      favorite_categories_json = excluded.favorite_categories_json,
      budget_range = excluded.budget_range,
      updated_at = datetime('now')
  `).run(
    req.authUser!.userId,
    JSON.stringify(brewMethods),
    roastLevel,
    JSON.stringify(flavorNotes),
    caffeineLevel,
    JSON.stringify(favoriteCategories),
    budgetRange
  );

  res.json({ ok: true });
});

app.get('/api/recommendations/personalized', (req: AuthedRequest, res) => {
  const userId = req.authUser?.userId || null;
  const queryBrew = String(req.query.brew || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const queryRoast = String(req.query.roast || '').trim().toLowerCase();
  const queryFlavors = String(req.query.flavor || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const recentSlugs = String(req.query.recentSlugs || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10);

  let prefBrew = queryBrew;
  let prefRoast = queryRoast;
  let prefFlavors = queryFlavors;
  const purchasedCounts = new Map<number, { qty: number; lastDate: string; nameVi: string; nameEn: string }>();
  const purchasedCategories = new Set<string>();

  if (userId) {
    const prefRow = db.prepare('SELECT * FROM user_taste_preferences WHERE user_id = ?').get(userId) as any;
    if (prefRow) {
      if (prefBrew.length === 0) {
        try { prefBrew = JSON.parse(prefRow.brew_methods_json || '[]'); } catch {}
      }
      if (!prefRoast) prefRoast = String(prefRow.roast_level || '');
      if (prefFlavors.length === 0) {
        try { prefFlavors = JSON.parse(prefRow.flavor_notes_json || '[]'); } catch {}
      }
    }

    const orderRows = db
      .prepare(`
        SELECT oi.product_id, oi.quantity, o.created_at, p.category, p.name_vi, p.name_en
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        JOIN products p ON p.id = oi.product_id
        WHERE (o.user_id = ? OR LOWER(TRIM(o.customer_email)) = LOWER(TRIM(?)))
          AND o.order_status != 'Cancelled'
        ORDER BY o.created_at DESC
        LIMIT 60
      `)
      .all(userId, req.authUser?.email || '') as any[];

    for (const r of orderRows) {
      purchasedCategories.add(String(r.category || ''));
      const prev = purchasedCounts.get(Number(r.product_id));
      if (!prev) {
        purchasedCounts.set(Number(r.product_id), {
          qty: Number(r.quantity || 1),
          lastDate: String(r.created_at || ''),
          nameVi: r.name_vi,
          nameEn: r.name_en,
        });
      } else {
        prev.qty += Number(r.quantity || 1);
      }
    }
  }

  const allProducts = db
    .prepare("SELECT * FROM products WHERE status = 'active' AND category != 'green_bean' ORDER BY featured DESC, id ASC")
    .all() as any[];

  const mapped = allProducts
    .filter((p) => !String(p.slug || '').startsWith('gift-voucher-'))
    .map((p) => ({
      ...p,
      barcode: p.barcode || '',
      blend_summary_vi: p.blend_public ? p.blend_summary_vi : 'Tỷ lệ phối trộn bảo mật nội bộ',
      blend_summary_en: p.blend_public ? p.blend_summary_en : 'Confidential proprietary blend ratio',
      brewing_methods: JSON.parse(p.brewing_methods_json || '[]'),
      variants: JSON.parse(p.variants_json || '[]'),
      pricing_tiers: JSON.parse(p.pricing_tiers_json || '[]'),
      packaging_options: JSON.parse(p.packaging_options_json || '[]'),
      gallery_images: JSON.parse(p.gallery_images_json || '[]'),
    }));

  const scored = mapped.map((p) => {
    let score = 68;
    const reasonsVi: string[] = [];
    const reasonsEn: string[] = [];
    const haystack = [
      p.name_vi,
      p.name_en,
      p.slug,
      p.category,
      p.coffee_type,
      p.roast_profile_vi,
      p.roast_profile_en,
      p.tasting_notes_vi,
      p.tasting_notes_en,
      ...(p.brewing_methods || []),
    ]
      .join(' ')
      .toLowerCase();

    const prevPurchase = purchasedCounts.get(p.id);
    if (prevPurchase) {
      score += 18;
      reasonsVi.push(`Đã đặt ${prevPurchase.qty} lần — đặt lại nhanh`);
      reasonsEn.push(`Ordered ${prevPurchase.qty}× previously — quick reorder`);
    } else if (purchasedCategories.has(p.category)) {
      score += 10;
      reasonsVi.push('Cùng dòng sản phẩm bạn từng yêu thích');
      reasonsEn.push('Matches categories from your past orders');
    }

    if (recentSlugs.includes(p.slug)) {
      score += 9;
      reasonsVi.push('Bạn vừa xem gần đây');
      reasonsEn.push('Based on your recent browsing');
    }

    for (const b of prefBrew) {
      if (
        (b === 'phin' && (haystack.includes('phin') || haystack.includes('robusta') || haystack.includes('dam'))) ||
        (b === 'espresso' && (haystack.includes('espresso') || haystack.includes('culi') || haystack.includes('blend'))) ||
        (b === 'pourover' && (haystack.includes('arabica') || haystack.includes('pour') || haystack.includes('v60') || haystack.includes('reserve'))) ||
        (b === 'instant' && (p.category === 'instant' || haystack.includes('instant') || haystack.includes('hòa tan'))) ||
        (b === 'coldbrew' && (haystack.includes('cold brew') || haystack.includes('arabica') || haystack.includes('reserve')))
      ) {
        score += 12;
        const brewLabelVi =
          b === 'phin' ? 'Pha Phin' : b === 'espresso' ? 'Espresso máy' : b === 'pourover' ? 'Pour-Over' : b === 'instant' ? 'Hòa tan tiện lợi' : 'Cold Brew';
        const brewLabelEn =
          b === 'phin' ? 'Phin Brew' : b === 'espresso' ? 'Espresso' : b === 'pourover' ? 'Pour-Over' : b === 'instant' ? 'Instant Convenience' : 'Cold Brew';
        reasonsVi.push(`Chuẩn gu ${brewLabelVi}`);
        reasonsEn.push(`Tailored for ${brewLabelEn}`);
        break;
      }
    }

    if (prefRoast) {
      if (
        (prefRoast === 'dark' && (haystack.includes('đậm') || haystack.includes('bold') || haystack.includes('dark') || haystack.includes('robusta'))) ||
        (prefRoast === 'medium_dark' && (haystack.includes('vừa') || haystack.includes('espresso') || haystack.includes('phin') || haystack.includes('medium'))) ||
        (prefRoast === 'light' && (haystack.includes('arabica') || haystack.includes('reserve') || haystack.includes('nhẹ') || haystack.includes('floral')))
      ) {
        score += 8;
        reasonsVi.push('Đúng độ rang bạn chọn');
        reasonsEn.push('Matches your roast preference');
      }
    }

    for (const fl of prefFlavors) {
      if (
        (fl === 'bold' && (haystack.includes('đậm') || haystack.includes('bold') || haystack.includes('robusta') || haystack.includes('culi'))) ||
        (fl === 'chocolate' && (haystack.includes('cacao') || haystack.includes('sô-cô-la') || haystack.includes('chocolate') || haystack.includes('espresso') || haystack.includes('phin'))) ||
        (fl === 'fruity' && (haystack.includes('arabica') || haystack.includes('chua') || haystack.includes('trái cây') || haystack.includes('floral') || haystack.includes('reserve'))) ||
        (fl === 'creamy' && (haystack.includes('hòa tan') || haystack.includes('instant') || haystack.includes('gold') || haystack.includes('silver') || haystack.includes('sữa')))
      ) {
        score += 7;
        break;
      }
    }

    if (p.featured) score += 3;
    const finalScore = Math.min(99, Math.max(72, score));

    return {
      product: p,
      matchScore: finalScore,
      isRepurchase: Boolean(prevPurchase),
      reasonVi: reasonsVi[0] || 'Tuyển chọn bán chạy phù hợp khẩu vị Việt Nam',
      reasonEn: reasonsEn[0] || 'Top-rated ROAR pick tailored to your profile',
    };
  });

  scored.sort((a, b) => b.matchScore - a.matchScore);
  const recommendations = scored.slice(0, 6);
  const repurchaseItems = scored.filter((s) => s.isRepurchase).slice(0, 4);

  const combosRows = db.prepare('SELECT * FROM combos WHERE active = 1 ORDER BY is_featured DESC, sort_order ASC').all() as any[];
  const personalizedCombos = combosRows.map(mapComboRow).slice(0, 4);

  res.json({
    personalizedForUser: Boolean(userId),
    hasOrderHistory: purchasedCounts.size > 0,
    preferences: { brewMethods: prefBrew, roastLevel: prefRoast || 'medium_dark', flavorNotes: prefFlavors },
    recommendations,
    repurchaseItems,
    personalizedCombos,
  });
});

// ============================================================================
// 4. ADMIN INVENTORY MANAGEMENT, VARIANT STOCK & REAL-TIME OPS ANALYTICS
// ============================================================================
app.get('/api/admin/inventory/overview', requirePermission('products'), (_req, res) => {
  const products = db
    .prepare('SELECT id, slug, sku, name_vi, name_en, category, sub_category, price_vnd, inventory, low_stock_threshold, status, image_key, variants_json FROM products ORDER BY inventory ASC, id ASC')
    .all() as any[];

  const velocityRows = db
    .prepare(`
      SELECT oi.product_id, COALESCE(SUM(oi.quantity), 0) as sold30d
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.order_status != 'Cancelled'
        AND o.created_at >= datetime('now', '-30 days')
      GROUP BY oi.product_id
    `)
    .all() as Array<{ product_id: number; sold30d: number }>;
  const velocityMap = new Map<number, number>();
  for (const v of velocityRows) velocityMap.set(Number(v.product_id), Number(v.sold30d || 0));

  let totalUnits = 0;
  let totalStockValueVnd = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let totalVariantSkus = 0;
  const variantAlerts: Array<{
    productId: number;
    productNameVi: string;
    productNameEn: string;
    category: string;
    variantSku: string;
    variantLabel: string;
    stock: number;
    lowStockThreshold: number;
    priceVnd: number;
    stockState: 'out' | 'low' | 'healthy';
  }> = [];

  const items = products.map((p) => {
    let parsedVariants: any[] = [];
    try {
      parsedVariants = JSON.parse(p.variants_json || '[]');
    } catch {
      parsedVariants = [];
    }
    const hasVarStock = Array.isArray(parsedVariants) && parsedVariants.some((v) => typeof v?.stock === 'number');
    const qty = hasVarStock
      ? parsedVariants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0)
      : Number(p.inventory || 0);
    const threshold = Number(p.low_stock_threshold || 15);
    const sold30d = velocityMap.get(Number(p.id)) || 0;
    const dailyRate = sold30d / 30;
    const daysOfSupply = dailyRate > 0 ? Math.round(qty / dailyRate) : null;

    const itemStockValue = hasVarStock
      ? parsedVariants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)) * Number(v.priceVnd || p.price_vnd || 0), 0)
      : qty * Number(p.price_vnd || 0);

    totalUnits += qty;
    totalStockValueVnd += itemStockValue;
    if (qty <= 0) outOfStockCount += 1;
    else if (qty <= threshold) lowStockCount += 1;

    const normalizedVariants = (Array.isArray(parsedVariants) ? parsedVariants : []).map((v: any) => {
      const vStock = typeof v.stock === 'number' ? Math.max(0, v.stock) : null;
      const vThresh = Number(v.lowStockThreshold || Math.max(5, Math.round(threshold / 2)));
      const vState: 'out' | 'low' | 'healthy' =
        vStock === null ? (qty <= 0 ? 'out' : qty <= threshold ? 'low' : 'healthy') : vStock <= 0 ? 'out' : vStock <= vThresh ? 'low' : 'healthy';
      if (vStock !== null) {
        totalVariantSkus += 1;
        if (vState === 'out' || vState === 'low') {
          variantAlerts.push({
            productId: p.id,
            productNameVi: p.name_vi,
            productNameEn: p.name_en,
            category: p.category,
            variantSku: String(v.sku || p.sku),
            variantLabel: String(v.label || ''),
            stock: vStock,
            lowStockThreshold: vThresh,
            priceVnd: Number(v.priceVnd || p.price_vnd || 0),
            stockState: vState,
          });
        }
      }
      return {
        ...v,
        stock: vStock,
        lowStockThreshold: vThresh,
        stockState: vState,
      };
    });

    return {
      ...p,
      inventory: qty,
      low_stock_threshold: threshold,
      sold30d,
      daysOfSupply,
      stockValueVnd: itemStockValue,
      stockState: qty <= 0 ? 'out' : qty <= threshold ? 'low' : 'healthy',
      variants: normalizedVariants,
    };
  });

  const logs = db
    .prepare('SELECT * FROM inventory_logs ORDER BY id DESC LIMIT 100')
    .all();

  res.json({
    kpis: {
      totalSkus: products.length,
      totalVariantSkus,
      totalUnits,
      totalStockValueVnd,
      lowStockCount,
      outOfStockCount,
    },
    items,
    variantAlerts,
    logs,
  });
});

app.post('/api/admin/inventory/adjust', requirePermission('products'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  const productId = Number(b.productId);
  const variantSku = String(b.variantSku || '').trim();
  const product = db
    .prepare('SELECT id, sku, name_vi, inventory, low_stock_threshold, status, variants_json FROM products WHERE id = ?')
    .get(productId) as any;
  if (!product) {
    res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
    return;
  }

  let variants: any[] = [];
  try {
    variants = JSON.parse(product.variants_json || '[]');
  } catch {
    variants = [];
  }

  const note = String(b.note || '').trim().slice(0, 240);
  const varIdx = variantSku
    ? variants.findIndex((v: any) => String(v?.sku || '').trim().toUpperCase() === variantSku.toUpperCase())
    : -1;

  if (variantSku && varIdx >= 0) {
    const targetVar = variants[varIdx];
    const prevVarQty = Math.max(0, Number(targetVar.stock ?? 0));
    let nextVarQty = prevVarQty;
    if (b.exactQty !== undefined && b.exactQty !== '') {
      nextVarQty = Math.max(0, Math.round(Number(b.exactQty)));
    } else {
      const delta = Math.round(Number(b.delta || 0));
      nextVarQty = Math.max(0, prevVarQty + delta);
    }
    const actualDelta = nextVarQty - prevVarQty;
    const nextVarThreshold =
      b.lowStockThreshold !== undefined && b.lowStockThreshold !== ''
        ? Math.max(1, Math.min(5000, Math.round(Number(b.lowStockThreshold))))
        : Number(targetVar.lowStockThreshold || 6);
    const reason = ['restock', 'audit_adjust', 'damaged', 'order_deduct', 'order_cancel_restock'].includes(String(b.reason || ''))
      ? String(b.reason)
      : actualDelta >= 0
        ? 'restock'
        : 'audit_adjust';

    variants[varIdx] = {
      ...targetVar,
      stock: nextVarQty,
      lowStockThreshold: nextVarThreshold,
      status: nextVarQty > 0 ? 'active' : 'out_of_stock',
    };
    const nextTotalInventory = variants.reduce((sum: number, v: any) => sum + Math.max(0, Number(v.stock ?? 0)), 0);
    let nextStatus = product.status;
    if (nextTotalInventory === 0 && product.status === 'active') nextStatus = 'out_of_stock';
    else if (nextTotalInventory > 0 && product.status === 'out_of_stock') nextStatus = 'active';

    db.prepare('UPDATE products SET variants_json = ?, inventory = ?, status = ? WHERE id = ?').run(
      JSON.stringify(variants),
      nextTotalInventory,
      nextStatus,
      productId
    );

    if (actualDelta !== 0 || note) {
      db.prepare(`
        INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        product.id,
        targetVar.sku || product.sku,
        `${product.name_vi} (${targetVar.label || variantSku})`,
        actualDelta,
        prevVarQty,
        nextVarQty,
        reason,
        note || `Điều chỉnh tồn kho biến thể ${variantSku}`,
        req.authUser!.email
      );
    }

    logAudit(req.authUser!.userId, req.authUser!.email, 'ADJUST_VARIANT_INVENTORY', 'product', productId, {
      sku: targetVar.sku,
      prevQty: prevVarQty,
      nextQty: nextVarQty,
      delta: actualDelta,
      reason,
    });
    scheduleSnapshotSync(db);

    res.json({
      ok: true,
      variantSku: targetVar.sku,
      variantStock: nextVarQty,
      inventory: nextTotalInventory,
      low_stock_threshold: nextVarThreshold,
      status: nextStatus,
    });
    return;
  }

  const prevQty = Number(product.inventory || 0);
  let nextQty = prevQty;
  if (b.exactQty !== undefined && b.exactQty !== '') {
    nextQty = Math.max(0, Math.round(Number(b.exactQty)));
  } else {
    const delta = Math.round(Number(b.delta || 0));
    nextQty = Math.max(0, prevQty + delta);
  }
  const actualDelta = nextQty - prevQty;
  const nextThreshold =
    b.lowStockThreshold !== undefined && b.lowStockThreshold !== ''
      ? Math.max(1, Math.min(5000, Math.round(Number(b.lowStockThreshold))))
      : Number(product.low_stock_threshold || 15);
  const reason = ['restock', 'audit_adjust', 'damaged', 'order_deduct', 'order_cancel_restock'].includes(String(b.reason || ''))
    ? String(b.reason)
    : actualDelta >= 0
      ? 'restock'
      : 'audit_adjust';

  let nextStatus = product.status;
  if (nextQty === 0 && product.status === 'active') nextStatus = 'out_of_stock';
  else if (nextQty > 0 && product.status === 'out_of_stock') nextStatus = 'active';

  // If product has variant-level stock and admin adjusted total product stock directly, apply delta to first variant
  let nextVariantsJson = product.variants_json;
  if (Array.isArray(variants) && variants.length > 0 && typeof variants[0]?.stock === 'number' && actualDelta !== 0) {
    variants[0] = {
      ...variants[0],
      stock: Math.max(0, Number(variants[0].stock || 0) + actualDelta),
    };
    nextQty = variants.reduce((sum: number, v: any) => sum + Math.max(0, Number(v.stock ?? 0)), 0);
    nextVariantsJson = JSON.stringify(variants);
  }

  db.prepare('UPDATE products SET inventory = ?, low_stock_threshold = ?, status = ?, variants_json = ? WHERE id = ?').run(
    nextQty,
    nextThreshold,
    nextStatus,
    nextVariantsJson,
    productId
  );

  if (actualDelta !== 0 || note) {
    db.prepare(`
      INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(product.id, product.sku, product.name_vi, actualDelta, prevQty, nextQty, reason, note || 'Cập nhật tồn kho từ CMS', req.authUser!.email);
  }

  logAudit(req.authUser!.userId, req.authUser!.email, 'ADJUST_INVENTORY', 'product', productId, {
    sku: product.sku,
    prevQty,
    nextQty,
    delta: actualDelta,
    reason,
  });
  scheduleSnapshotSync(db);

  res.json({ ok: true, inventory: nextQty, low_stock_threshold: nextThreshold, status: nextStatus });
});

app.post('/api/admin/inventory/bulk-restock', requirePermission('products'), (req: AuthedRequest, res) => {
  const addQty = Math.max(5, Math.min(2000, Math.round(Number(req.body?.addQty || 50))));
  const allProducts = db
    .prepare("SELECT id, sku, name_vi, inventory, low_stock_threshold, status, variants_json FROM products WHERE status IN ('active', 'out_of_stock')")
    .all() as any[];

  let restockedCount = 0;

  const tx = db.transaction(() => {
    for (const p of allProducts) {
      let variants: any[] = [];
      try {
        variants = JSON.parse(p.variants_json || '[]');
      } catch {
        variants = [];
      }
      const hasVarStock = Array.isArray(variants) && variants.some((v) => typeof v?.stock === 'number');
      if (hasVarStock) {
        let changed = false;
        for (let i = 0; i < variants.length; i += 1) {
          const v = variants[i];
          const vStock = Math.max(0, Number(v.stock || 0));
          const vThresh = Number(v.lowStockThreshold || 6);
          if (vStock <= vThresh) {
            const nextV = vStock + addQty;
            variants[i] = { ...v, stock: nextV, status: 'active' };
            changed = true;
            restockedCount += 1;
            db.prepare(`
              INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
              VALUES (?, ?, ?, ?, ?, ?, 'restock', ?, ?)
            `).run(p.id, v.sku || p.sku, `${p.name_vi} (${v.label || ''})`, addQty, vStock, nextV, `Nhập kho hàng loạt (+${addQty}) cho biến thể sắp hết`, req.authUser!.email);
          }
        }
        if (changed) {
          const totalInv = variants.reduce((s, v) => s + Math.max(0, Number(v.stock || 0)), 0);
          db.prepare("UPDATE products SET variants_json = ?, inventory = ?, status = 'active' WHERE id = ?").run(
            JSON.stringify(variants),
            totalInv,
            p.id
          );
        }
      } else if (Number(p.inventory || 0) <= Number(p.low_stock_threshold || 15)) {
        const prev = Number(p.inventory || 0);
        const next = prev + addQty;
        restockedCount += 1;
        db.prepare("UPDATE products SET inventory = ?, status = CASE WHEN status = 'out_of_stock' THEN 'active' ELSE status END WHERE id = ?").run(
          next,
          p.id
        );
        db.prepare(`
          INSERT INTO inventory_logs (product_id, sku, product_name, delta, previous_qty, new_qty, reason, note, actor_email)
          VALUES (?, ?, ?, ?, ?, ?, 'restock', ?, ?)
        `).run(p.id, p.sku, p.name_vi, addQty, prev, next, `Nhập kho hàng loạt (+${addQty}) cho SKU sắp hết`, req.authUser!.email);
      }
    }
  });
  tx();

  logAudit(req.authUser!.userId, req.authUser!.email, 'BULK_RESTOCK_INVENTORY', 'products', 'low_stock', {
    restockedSkus: restockedCount,
    addQty,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true, restockedCount, addQty });
});

// ================= BACK-IN-STOCK RESTOCK ALERTS =================
app.post('/api/restock-alerts', (req: AuthedRequest, res) => {
  const b = req.body || {};
  const productId = Number(b.productId || 0);
  const sku = String(b.sku || '').trim().slice(0, 80);
  const variantLabel = String(b.variantLabel || '').trim().slice(0, 120);
  const email = String(b.email || req.authUser?.email || '').trim().toLowerCase().slice(0, 140);
  const phone = String(b.phone || '').trim().slice(0, 32);

  if (!email && !phone) {
    return res.status(400).json({ error: 'Vui lòng nhập Email hoặc Số điện thoại nhận thông báo.' });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
  }

  const productSlug = String(b.productSlug || '').trim().slice(0, 120);
  const product = productId
    ? (db.prepare('SELECT id, slug, sku, name_vi FROM products WHERE id = ?').get(productId) as any)
    : productSlug
      ? (db.prepare('SELECT id, slug, sku, name_vi FROM products WHERE slug = ?').get(productSlug) as any)
      : (db.prepare('SELECT id, slug, sku, name_vi FROM products WHERE sku = ? OR variants_json LIKE ? LIMIT 1').get(sku, `%${sku}%`) as any);
  if (!product) {
    return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
  }

  const resolvedSku = sku || product.sku;
  const existing = db
    .prepare(`
      SELECT id FROM restock_alerts
      WHERE product_id = ? AND sku = ? AND status = 'pending'
        AND ((contact_email != '' AND contact_email = ?) OR (contact_phone != '' AND contact_phone = ?))
      LIMIT 1
    `)
    .get(product.id, resolvedSku, email, phone) as { id: number } | undefined;

  if (existing) {
    return res.json({
      ok: true,
      alreadyRegistered: true,
      alertId: existing.id,
      message: 'Bạn đã đăng ký nhận thông báo cho sản phẩm này rồi.',
    });
  }

  const info = db
    .prepare(`
      INSERT INTO restock_alerts (product_id, product_slug, sku, variant_label, product_name, contact_email, contact_phone, user_id, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')
    `)
    .run(
      product.id,
      product.slug,
      resolvedSku,
      variantLabel,
      product.name_vi,
      email,
      phone,
      req.authUser?.userId || null
    );

  res.status(201).json({
    ok: true,
    alertId: Number(info.lastInsertRowid),
    message: 'Đã đăng ký! ROAR sẽ báo ngay khi có mẻ hàng mới về kho.',
  });
});

app.get('/api/admin/restock-alerts', requirePermission('overview'), (req, res) => {
  const status = String(req.query.status || 'all');
  const rows =
    status === 'pending' || status === 'notified'
      ? db
          .prepare(`
            SELECT a.*, p.inventory as current_inventory, p.status as product_status
            FROM restock_alerts a
            LEFT JOIN products p ON p.id = a.product_id
            WHERE a.status = ?
            ORDER BY a.created_at DESC
            LIMIT 200
          `)
          .all(status)
      : db
          .prepare(`
            SELECT a.*, p.inventory as current_inventory, p.status as product_status
            FROM restock_alerts a
            LEFT JOIN products p ON p.id = a.product_id
            ORDER BY CASE WHEN a.status = 'pending' THEN 0 ELSE 1 END, a.created_at DESC
            LIMIT 200
          `)
          .all();
  res.json({ alerts: rows });
});

app.post('/api/admin/restock-alerts/:id/notify', requirePermission('products'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const alert = db.prepare('SELECT * FROM restock_alerts WHERE id = ?').get(id) as any;
  if (!alert) return res.status(404).json({ error: 'Không tìm thấy đăng ký thông báo.' });

  db.prepare("UPDATE restock_alerts SET status = 'notified', notified_at = datetime('now') WHERE id = ?").run(id);

  if (alert.user_id) {
    db.prepare(`
      INSERT INTO user_notifications (user_id, title_vi, title_en, message_vi, message_en, type, link_url)
      VALUES (?, ?, ?, ?, ?, 'restock', ?)
    `).run(
      alert.user_id,
      `Đã có hàng trở lại: ${alert.product_name}`,
      `Back in Stock: ${alert.product_name}`,
      `${alert.product_name}${alert.variant_label ? ` (${alert.variant_label})` : ''} vừa được nhập kho mới tại ROAR COFFEE®. Đặt ngay trước khi hết mẻ!`,
      `${alert.product_name}${alert.variant_label ? ` (${alert.variant_label})` : ''} is freshly restocked at ROAR COFFEE®. Order now!`,
      `/product/${alert.product_slug}`
    );
  }

  logAudit(req.authUser!.userId, req.authUser!.email, 'NOTIFY_RESTOCK_ALERT', 'restock_alerts', String(id), {
    sku: alert.sku,
    contact: alert.contact_email || alert.contact_phone,
  });
  res.json({ ok: true });
});

app.get('/api/admin/ops/analytics', requirePermission('overview'), (req, res) => {
  const preset = String(req.query.preset || '30d');
  const granularity = ['day', 'week', 'month'].includes(String(req.query.granularity || ''))
    ? (String(req.query.granularity) as 'day' | 'week' | 'month')
    : 'day';
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  let fromStr = String(req.query.from || '').slice(0, 10);
  let toStr = String(req.query.to || '').slice(0, 10);

  const isoDaysAgo = (days: number) => {
    const d = new Date(now.getTime() - days * 86400000);
    return d.toISOString().slice(0, 10);
  };

  if (preset === 'today') {
    fromStr = todayStr;
    toStr = todayStr;
  } else if (preset === '7d') {
    fromStr = isoDaysAgo(6);
    toStr = todayStr;
  } else if (preset === '30d') {
    fromStr = isoDaysAgo(29);
    toStr = todayStr;
  } else if (preset === 'month') {
    fromStr = `${todayStr.slice(0, 8)}01`;
    toStr = todayStr;
  } else if (preset === 'quarter') {
    const qStartMonth = Math.floor(now.getUTCMonth() / 3) * 3;
    const d = new Date(Date.UTC(now.getUTCFullYear(), qStartMonth, 1));
    fromStr = d.toISOString().slice(0, 10);
    toStr = todayStr;
  } else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fromStr)) fromStr = isoDaysAgo(29);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(toStr)) toStr = todayStr;
    if (fromStr > toStr) {
      const tmp = fromStr;
      fromStr = toStr;
      toStr = tmp;
    }
  }

  const ordersInRange = db
    .prepare(`
      SELECT id, order_number, customer_name, customer_email, customer_phone,
             subtotal, shipping_fee, discount_amount, total,
             payment_method, payment_status, order_status, created_at
      FROM orders
      WHERE date(created_at) >= ? AND date(created_at) <= ?
      ORDER BY created_at DESC, id DESC
    `)
    .all(fromStr, toStr) as any[];

  const validOrders = ordersInRange.filter((o) => o.order_status !== 'Cancelled' && o.order_status !== 'Returned');
  const periodRevenue = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const periodOrders = validOrders.length;
  const periodAov = periodOrders > 0 ? Math.round(periodRevenue / periodOrders) : 0;

  // Quick KPI snapshots (Today / 7d / 30d)
  const quickKpi = (startDate: string) => {
    const row = db
      .prepare(`
        SELECT COALESCE(SUM(total), 0) as revenue, COUNT(*) as orders
        FROM orders
        WHERE order_status NOT IN ('Cancelled', 'Returned') AND date(created_at) >= ?
      `)
      .get(startDate) as { revenue: number; orders: number };
    return { revenue: Number(row?.revenue || 0), orders: Number(row?.orders || 0) };
  };

  // Time series bucket aggregation
  const seriesMap = new Map<string, { bucket: string; label: string; revenue: number; orders: number }>();
  const formatBucket = (dateStr: string) => {
    const d = dateStr.slice(0, 10);
    if (granularity === 'month') return { bucket: d.slice(0, 7), label: d.slice(0, 7) };
    if (granularity === 'week') {
      const dt = new Date(`${d}T00:00:00Z`);
      const day = dt.getUTCDay() || 7;
      dt.setUTCDate(dt.getUTCDate() - day + 1);
      const wk = dt.toISOString().slice(0, 10);
      return { bucket: wk, label: `Tuần ${wk.slice(5)}` };
    }
    return { bucket: d, label: d.slice(5) };
  };

  // Pre-seed daily buckets for smooth Recharts rendering when granularity === 'day' and span <= 45 days
  const startMs = new Date(`${fromStr}T00:00:00Z`).getTime();
  const endMs = new Date(`${toStr}T00:00:00Z`).getTime();
  const spanDays = Math.max(0, Math.round((endMs - startMs) / 86400000));
  if (granularity === 'day' && spanDays <= 45) {
    for (let i = 0; i <= spanDays; i += 1) {
      const d = new Date(startMs + i * 86400000).toISOString().slice(0, 10);
      const { bucket, label } = formatBucket(d);
      seriesMap.set(bucket, { bucket, label, revenue: 0, orders: 0 });
    }
  }
  for (const o of validOrders) {
    const { bucket, label } = formatBucket(String(o.created_at || todayStr));
    const entry = seriesMap.get(bucket) || { bucket, label, revenue: 0, orders: 0 };
    entry.revenue += Number(o.total || 0);
    entry.orders += 1;
    seriesMap.set(bucket, entry);
  }
  const timeSeries = Array.from(seriesMap.values()).sort((a, b) => a.bucket.localeCompare(b.bucket));

  // Category revenue & top-selling products/variants in selected range
  const orderItemsRows = db
    .prepare(`
      SELECT oi.product_id, oi.sku, oi.product_name_vi AS name_vi, oi.product_name_en AS name_en, oi.variant_label,
             oi.quantity, oi.line_total_vnd, p.category, p.sub_category
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.order_status NOT IN ('Cancelled', 'Returned')
        AND date(o.created_at) >= ? AND date(o.created_at) <= ?
    `)
    .all(fromStr, toStr) as any[];

  const CATEGORY_LABELS: Record<string, { vi: string; en: string }> = {
    roasted: { vi: 'Cà phê Rang xay', en: 'Roasted Ground' },
    roasted_beans: { vi: 'Cà phê Hạt rang', en: 'Whole Beans' },
    drip_bag: { vi: 'Cà phê Phin giấy', en: 'Drip Bag Coffee' },
    instant: { vi: 'Cà phê Hòa tan', en: 'Instant Coffee' },
    green_bean: { vi: 'Cà phê Nhân xanh', en: 'Green Beans' },
    pepper: { vi: 'Tiêu Tây Nguyên', en: 'Highland Pepper' },
    nuts_snacks_cacao: { vi: 'Hạt, Đồ ăn nhẹ & Cacao', en: 'Nuts, Snacks & Cacao' },
    gift_voucher: { vi: 'Quà tặng & Voucher', en: 'Gifts & Vouchers' },
  };

  const catMap = new Map<string, { category: string; labelVi: string; labelEn: string; revenue: number; units: number }>();
  for (const key of Object.keys(CATEGORY_LABELS)) {
    catMap.set(key, {
      category: key,
      labelVi: CATEGORY_LABELS[key].vi,
      labelEn: CATEGORY_LABELS[key].en,
      revenue: 0,
      units: 0,
    });
  }
  const topProdMap = new Map<string, { sku: string; nameVi: string; nameEn: string; variantLabel: string; category: string; units: number; revenue: number }>();

  for (const row of orderItemsRows) {
    const cat = String(row.category || 'roasted');
    const cEntry = catMap.get(cat) || {
      category: cat,
      labelVi: CATEGORY_LABELS[cat]?.vi || cat,
      labelEn: CATEGORY_LABELS[cat]?.en || cat,
      revenue: 0,
      units: 0,
    };
    cEntry.revenue += Number(row.line_total_vnd || 0);
    cEntry.units += Number(row.quantity || 0);
    catMap.set(cat, cEntry);

    const topKey = `${row.sku || row.product_id}::${row.variant_label || ''}`;
    const pEntry = topProdMap.get(topKey) || {
      sku: String(row.sku || ''),
      nameVi: String(row.name_vi || ''),
      nameEn: String(row.name_en || ''),
      variantLabel: String(row.variant_label || ''),
      category: cat,
      units: 0,
      revenue: 0,
    };
    pEntry.units += Number(row.quantity || 0);
    pEntry.revenue += Number(row.line_total_vnd || 0);
    topProdMap.set(topKey, pEntry);
  }

  const categoryBreakdown = Array.from(catMap.values()).sort((a, b) => b.revenue - a.revenue);
  const topProducts = Array.from(topProdMap.values())
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units)
    .slice(0, 10);

  // Live Inventory & Stock Health (product + variant SKUs)
  const products = db
    .prepare('SELECT id, slug, sku, name_vi, name_en, category, sub_category, price_vnd, inventory, low_stock_threshold, status, variants_json FROM products ORDER BY id ASC')
    .all() as any[];

  let totalStockUnits = 0;
  let totalStockValueVnd = 0;
  let healthySkus = 0;
  let lowStockSkus = 0;
  let outOfStockSkus = 0;

  const skuStockRows: Array<{
    productId: number;
    sku: string;
    variantSku: string | null;
    nameVi: string;
    nameEn: string;
    variantLabel: string;
    category: string;
    subCategory: string;
    priceVnd: number;
    stock: number;
    lowStockThreshold: number;
    stockValueVnd: number;
    stockState: 'healthy' | 'low' | 'out';
  }> = [];

  for (const p of products) {
    let variants: any[] = [];
    try {
      variants = JSON.parse(p.variants_json || '[]');
    } catch {
      variants = [];
    }
    const hasVarStock = Array.isArray(variants) && variants.some((v) => typeof v?.stock === 'number');
    if (hasVarStock) {
      for (const v of variants) {
        const st = Math.max(0, Number(v.stock ?? 0));
        const th = Number(v.lowStockThreshold || Math.max(5, Math.round(Number(p.low_stock_threshold || 15) / 2)));
        const price = Number(v.priceVnd || p.price_vnd || 0);
        const val = st * price;
        const state: 'healthy' | 'low' | 'out' = st <= 0 ? 'out' : st <= th ? 'low' : 'healthy';
        totalStockUnits += st;
        totalStockValueVnd += val;
        if (state === 'out') outOfStockSkus += 1;
        else if (state === 'low') lowStockSkus += 1;
        else healthySkus += 1;
        skuStockRows.push({
          productId: p.id,
          sku: p.sku,
          variantSku: String(v.sku || p.sku),
          nameVi: p.name_vi,
          nameEn: p.name_en,
          variantLabel: String(v.label || ''),
          category: p.category,
          subCategory: p.sub_category || '',
          priceVnd: price,
          stock: st,
          lowStockThreshold: th,
          stockValueVnd: val,
          stockState: state,
        });
      }
    } else {
      const st = Math.max(0, Number(p.inventory || 0));
      const th = Number(p.low_stock_threshold || 15);
      const price = Number(p.price_vnd || 0);
      const val = st * price;
      const state: 'healthy' | 'low' | 'out' = st <= 0 ? 'out' : st <= th ? 'low' : 'healthy';
      totalStockUnits += st;
      totalStockValueVnd += val;
      if (state === 'out') outOfStockSkus += 1;
      else if (state === 'low') lowStockSkus += 1;
      else healthySkus += 1;
      skuStockRows.push({
        productId: p.id,
        sku: p.sku,
        variantSku: null,
        nameVi: p.name_vi,
        nameEn: p.name_en,
        variantLabel: 'Mặc định',
        category: p.category,
        subCategory: p.sub_category || '',
        priceVnd: price,
        stock: st,
        lowStockThreshold: th,
        stockValueVnd: val,
        stockState: state,
      });
    }
  }

  const lowStockAlerts = skuStockRows
    .filter((r) => r.stockState === 'out' || r.stockState === 'low')
    .sort((a, b) => a.stock - b.stock);

  const inventoryLogs = db
    .prepare('SELECT * FROM inventory_logs ORDER BY id DESC LIMIT 150')
    .all();

  res.json({
    generatedAt: new Date().toISOString(),
    range: { preset, from: fromStr, to: toStr, granularity },
    kpis: {
      periodRevenue,
      periodOrders,
      periodAov,
      today: quickKpi(todayStr),
      last7d: quickKpi(isoDaysAgo(6)),
      last30d: quickKpi(isoDaysAgo(29)),
      totalStockUnits,
      totalStockValueVnd,
      totalTrackedSkus: skuStockRows.length,
      healthySkus,
      lowStockSkus,
      outOfStockSkus,
    },
    timeSeries,
    categoryBreakdown,
    topProducts,
    stockHealth: [
      { key: 'healthy', labelVi: 'An toàn', labelEn: 'Healthy', count: healthySkus },
      { key: 'low', labelVi: 'Sắp hết', labelEn: 'Low Stock', count: lowStockSkus },
      { key: 'out', labelVi: 'Hết hàng', labelEn: 'Out of Stock', count: outOfStockSkus },
    ],
    lowStockAlerts,
    skuStockRows,
    orders: ordersInRange,
    inventoryLogs,
  });
});

// ============================================================================
// 5. AUTOMATED CUSTOMER CARE (CRM) ENGINE
// ============================================================================
const CRM_DEFAULT_RULES = [
  {
    rule_key: 'welcome_new_member',
    name_vi: 'Chào mừng thành viên mới & Tặng mã đơn đầu',
    name_en: 'Welcome New Members & First-Order Perk',
    trigger_type: 'welcome_new_member',
    days_threshold: 7,
    voucher_code: 'ROARWELCOME10',
    bonus_points: 20,
    title_vi: 'Chào mừng bạn đến với đại gia đình ROAR COFFEE!',
    title_en: 'Welcome to the ROAR COFFEE Community!',
    message_vi: 'Cảm ơn bạn đã đăng ký thành viên ROAR. Tặng bạn +20 điểm thưởng và mã ưu đãi đơn hàng đầu tiên — khám phá ngay các dòng hạt rang tươi hôm nay!',
    message_en: 'Thank you for joining ROAR. Enjoy +20 bonus points and a welcome offer for your very first fresh-roast order!',
    link_url: '/shop',
  },
  {
    rule_key: 'repurchase_reminder_21d',
    name_vi: 'Nhắc đặt lại hạt rang mới (Chu kỳ 21 ngày)',
    name_en: 'Fresh Bean Repurchase Reminder (21-Day Cycle)',
    trigger_type: 'repurchase_reminder_21d',
    days_threshold: 21,
    voucher_code: 'ROARCARE10',
    bonus_points: 15,
    title_vi: 'Hũ cà phê ở nhà sắp hết chưa? Rang mẻ mới tặng bạn -10%!',
    title_en: 'Running low on beans? Fresh roast ready with 10% OFF!',
    message_vi: 'Đã gần 3 tuần kể từ đơn hàng trước — ROAR vừa ra mẻ rang mới cực thơm! Dùng mã ROARCARE10 giảm 10% và nhận ngay +15 điểm chăm sóc.',
    message_en: 'It has been ~3 weeks since your last bag — a fresh batch just came off the roaster! Use ROARCARE10 for 10% OFF plus +15 bonus points.',
    link_url: '/account?tab=dashboard',
  },
  {
    rule_key: 'winback_inactive_30d',
    name_vi: 'Kích hoạt lại khách hàng vắng mặt (>30 ngày)',
    name_en: 'Win-Back Inactive Members (30+ Days)',
    trigger_type: 'winback_inactive_30d',
    days_threshold: 30,
    voucher_code: 'ROARSEASON15',
    bonus_points: 30,
    title_vi: 'ROAR COFFEE nhớ bạn! Gửi tặng mã -15% & +30 điểm thưởng',
    title_en: 'We miss you at ROAR COFFEE! Here is 15% OFF & +30 pts',
    message_vi: 'Lâu rồi chưa thấy bạn ghé thưởng thức cà phê mới. Nhận ngay +30 điểm ROAR và mã ROARSEASON15 (-15%) áp dụng cho mọi sản phẩm & combo mùa này.',
    message_en: 'It has been a while! Enjoy +30 bonus points and code ROARSEASON15 for 15% OFF any fresh roast or seasonal combo.',
    link_url: '/promotions',
  },
  {
    rule_key: 'post_purchase_care',
    name_vi: 'Chăm sóc sau mua hàng & Gợi ý công thức pha chuẩn',
    name_en: 'Post-Purchase Care & Brew Guide Follow-Up',
    trigger_type: 'post_purchase_thankyou',
    days_threshold: 3,
    voucher_code: '',
    bonus_points: 10,
    title_vi: 'Cảm ơn đơn hàng ROAR của bạn — Xem mẹo pha chuẩn vị quán!',
    title_en: 'Thank you for your ROAR order — Unlock Barista Brew Tips!',
    message_vi: 'Hy vọng bạn hài lòng với mẻ cà phê mới nhận. Ghé Cẩm nang pha chế 25 bài để chiết xuất trọn vị thơm ngon nhất — tặng thêm +10 điểm tri ân!',
    message_en: 'Hope you are loving your fresh roast! Check out our 25 Brewing Guides for optimal extraction — plus +10 thank-you points!',
    link_url: '/brewing-handbook',
  },
  {
    rule_key: 'vip_gold_reserve_perk',
    name_vi: 'Chăm sóc VIP Hạng Bạc / Vàng / Thượng Hạng',
    name_en: 'VIP Silver / Gold / Reserve Exclusive Care',
    trigger_type: 'vip_tier_upgrade',
    days_threshold: 14,
    voucher_code: 'ROARFESTIVE20',
    bonus_points: 50,
    title_vi: 'Đặc quyền Thành viên VIP ROAR: Giảm 20% Combo Thượng Hạng',
    title_en: 'ROAR VIP Member Exclusive: 20% OFF Reserve Combos',
    message_vi: 'Tri ân thành viên thân thiết ROAR CLUB: Tặng +50 điểm thưởng và quyền ưu tiên mã ROARFESTIVE20 (-20%) cho bộ sưu tập mùa lễ hội.',
    message_en: 'Thank you for being a ROAR VIP member: enjoy +50 bonus points and priority access to ROARFESTIVE20 (20% OFF).',
    link_url: '/promotions',
  },
  {
    rule_key: 'no_order_activation',
    name_vi: 'Nhắc thành viên đã đăng ký nhưng chưa phát sinh đơn',
    name_en: 'Convert Registered Members Without Orders',
    trigger_type: 'no_order_yet',
    days_threshold: 5,
    voucher_code: 'ROARCARE10',
    bonus_points: 25,
    title_vi: 'Đừng bỏ lỡ ưu đãi thành viên mới & Combo thử vị ROAR!',
    title_en: 'Try Your First ROAR Roast with 10% OFF + 25 Bonus Points',
    message_vi: 'Bạn đã tạo tài khoản ROAR nhưng chưa thử ly cà phê đầu tiên? Chọn ngay gu pha yêu thích và áp mã ROARCARE10 để nhận ưu đãi ngay hôm nay.',
    message_en: 'Ready for your first ROAR cup? Pick your taste profile and apply ROARCARE10 for an instant member discount today.',
    link_url: '/shop',
  },
  {
    rule_key: 'birthday_month_gift',
    name_vi: 'Quà sinh nhật tháng & Tri ân Hội viên ROAR Club',
    name_en: 'Birthday Club Monthly Gift & Loyalty Perk',
    trigger_type: 'birthday_club',
    days_threshold: 30,
    voucher_code: 'ROARBIRTHDAY20',
    bonus_points: 40,
    title_vi: 'Chúc mừng sinh nhật rực rỡ! ROAR tặng bạn -20% & +40 điểm',
    title_en: 'Happy Birthday from ROAR! Enjoy 20% OFF & +40 Bonus Points',
    message_vi: 'Chúc bạn tuổi mới thật nhiều năng lượng cùng hương cà phê Cao Nguyên! Áp mã ROARBIRTHDAY20 để giảm 20% đơn hàng yêu thích trong tháng này.',
    message_en: 'Wishing you an inspiring year ahead! Redeem ROARBIRTHDAY20 for 20% OFF your favorite roast this month plus +40 loyalty points.',
    link_url: '/account?tab=passport',
  },
  {
    rule_key: 'subscription_refill_care',
    name_vi: 'Chăm sóc gói giao hạt định kỳ (Auto-Restock)',
    name_en: 'Subscription Auto-Restock & Roast Care',
    trigger_type: 'subscription_active',
    days_threshold: 14,
    voucher_code: 'ROARSUB15',
    bonus_points: 20,
    title_vi: 'Mẻ rang định kỳ của bạn sắp khởi hành — Quà tri ân +20 điểm!',
    title_en: 'Your Scheduled Fresh Roast Is Coming — +20 Bonus Points!',
    message_vi: 'Cảm ơn bạn đã đồng hành cùng gói giao cà phê định kỳ ROAR. Bạn có thể linh hoạt đổi gu hạt hoặc tặng thêm gói quà bằng mã ROARSUB15 (-15%).',
    message_en: 'Thank you for subscribing to fresh ROAR roasts! Customize your grind anytime or gift a friend 15% OFF with ROARSUB15.',
    link_url: '/subscription',
  },
];

const ALLOWED_CRM_TRIGGERS = new Set([
  'welcome_new_member',
  'repurchase_reminder_21d',
  'winback_inactive_30d',
  'post_purchase_thankyou',
  'vip_tier_upgrade',
  'no_order_yet',
  'birthday_club',
  'subscription_active',
  'all_members',
]);

function findEligibleUsersForCrmRule(rule: any): Array<{ id: number; email: string; full_name: string; tier: string }> {
  const days = Math.max(1, Math.round(Number(rule.days_threshold || 21)));
  const trigger = String(rule.trigger_type || '');

  if (trigger === 'welcome_new_member') {
    return db
      .prepare(`
        SELECT id, email, full_name, tier FROM users
        WHERE role != 'admin'
          AND created_at >= datetime('now', '-' || ? || ' days')
      `)
      .all(days) as any[];
  }
  if (trigger === 'repurchase_reminder_21d') {
    return db
      .prepare(`
        SELECT u.id, u.email, u.full_name, u.tier
        FROM users u
        WHERE u.role != 'admin'
          AND EXISTS (
            SELECT 1 FROM orders o
            WHERE (o.user_id = u.id OR LOWER(TRIM(o.customer_email)) = LOWER(TRIM(u.email)))
              AND o.order_status != 'Cancelled'
          )
          AND NOT EXISTS (
            SELECT 1 FROM orders o2
            WHERE (o2.user_id = u.id OR LOWER(TRIM(o2.customer_email)) = LOWER(TRIM(u.email)))
              AND o2.order_status != 'Cancelled'
              AND o2.created_at >= datetime('now', '-' || ? || ' days')
          )
      `)
      .all(days) as any[];
  }
  if (trigger === 'winback_inactive_30d') {
    return db
      .prepare(`
        SELECT u.id, u.email, u.full_name, u.tier
        FROM users u
        WHERE u.role != 'admin'
          AND NOT EXISTS (
            SELECT 1 FROM orders o
            WHERE (o.user_id = u.id OR LOWER(TRIM(o.customer_email)) = LOWER(TRIM(u.email)))
              AND o.created_at >= datetime('now', '-' || ? || ' days')
          )
      `)
      .all(days) as any[];
  }
  if (trigger === 'post_purchase_thankyou') {
    return db
      .prepare(`
        SELECT DISTINCT u.id, u.email, u.full_name, u.tier
        FROM users u
        JOIN orders o ON (o.user_id = u.id OR LOWER(TRIM(o.customer_email)) = LOWER(TRIM(u.email)))
        WHERE u.role != 'admin'
          AND o.order_status IN ('Confirmed', 'Processing', 'Shipping', 'Completed')
          AND o.created_at >= datetime('now', '-' || ? || ' days')
      `)
      .all(Math.max(days, 14)) as any[];
  }
  if (trigger === 'vip_tier_upgrade') {
    return db
      .prepare(`
        SELECT id, email, full_name, tier FROM users
        WHERE role != 'admin'
          AND tier IN ('ROAR Silver', 'ROAR Gold', 'ROAR Reserve')
      `)
      .all() as any[];
  }
  if (trigger === 'no_order_yet') {
    return db
      .prepare(`
        SELECT u.id, u.email, u.full_name, u.tier FROM users u
        WHERE u.role != 'admin'
          AND NOT EXISTS (
            SELECT 1 FROM orders o
            WHERE o.user_id = u.id OR LOWER(TRIM(o.customer_email)) = LOWER(TRIM(u.email))
          )
      `)
      .all() as any[];
  }
  if (trigger === 'subscription_active') {
    try {
      const subs = db
        .prepare(`
          SELECT DISTINCT u.id, u.email, u.full_name, u.tier
          FROM users u
          JOIN coffee_subscriptions s ON s.user_id = u.id
          WHERE u.role != 'admin' AND s.status = 'active'
        `)
        .all() as any[];
      return subs;
    } catch {
      return [];
    }
  }
  if (trigger === 'birthday_club' || trigger === 'all_members') {
    return db
      .prepare(`SELECT id, email, full_name, tier FROM users WHERE role != 'admin'`)
      .all() as any[];
  }
  return [];
}

function executeCrmRule(rule: any, actorEmail: string) {
  const candidates = findEligibleUsersForCrmRule(rule);
  let sentCount = 0;

  const tx = db.transaction(() => {
    for (const u of candidates) {
      // Prevent spamming identical title within 7 days
      const recentDup = db
        .prepare(`
          SELECT id FROM user_notifications
          WHERE user_id = ? AND title_vi = ? AND created_at >= datetime('now', '-7 days')
          LIMIT 1
        `)
        .get(u.id, rule.title_vi);
      if (recentDup) continue;

      createUserNotification(u.id, {
        titleVi: rule.title_vi,
        titleEn: rule.title_en,
        messageVi: rule.message_vi,
        messageEn: rule.message_en,
        category: rule.voucher_code ? 'promo' : 'loyalty',
        linkUrl: rule.link_url || '/promotions',
      });

      const pts = Math.max(0, Math.round(Number(rule.bonus_points || 0)));
      if (pts > 0) {
        db.prepare(`
          INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
          VALUES (?, 'earn_available', ?, ?, ?)
        `).run(u.id, pts, `Quà CSKH tự động: ${rule.name_vi}`, `Automated CRM reward: ${rule.name_en}`);
      }
      sentCount += 1;
    }

    db.prepare(`
      UPDATE crm_automation_rules
      SET last_run_at = datetime('now'), total_sent = total_sent + ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(sentCount, rule.id);

    const summaryText =
      sentCount > 0
        ? `Đã gửi chăm sóc tới ${sentCount}/${candidates.length} thành viên phù hợp${rule.bonus_points > 0 ? ` (+${rule.bonus_points} điểm)` : ''}${rule.voucher_code ? ` · Mã ${rule.voucher_code}` : ''}.`
        : `Tìm thấy ${candidates.length} thành viên nhưng đều đã nhận chăm sóc trong 7 ngày gần nhất (bỏ qua chống trùng lặp).`;

    db.prepare(`
      INSERT INTO crm_automation_runs (rule_key, rule_name, matched_count, sent_count, actor_email, summary_text)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(rule.rule_key, rule.name_vi, candidates.length, sentCount, actorEmail, summaryText);

    return { matchedCount: candidates.length, sentCount, summaryText };
  });

  const result = tx();
  scheduleSnapshotSync(db);
  return result;
}

app.get('/api/admin/crm/rules', requirePermission('customers'), (_req, res) => {
  const rules = db.prepare('SELECT * FROM crm_automation_rules ORDER BY id ASC').all() as any[];
  const enriched = rules.map((r) => ({
    ...r,
    eligibleCount: findEligibleUsersForCrmRule(r).length,
  }));
  const runs = db.prepare('SELECT * FROM crm_automation_runs ORDER BY id DESC LIMIT 40').all();
  res.json({ rules: enriched, runs });
});

app.post('/api/admin/crm/rules', requirePermission('customers'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  const nameVi = String(b.name_vi || '').trim().slice(0, 140);
  const nameEn = String(b.name_en || nameVi).trim().slice(0, 140);
  const titleVi = String(b.title_vi || '').trim().slice(0, 160);
  const titleEn = String(b.title_en || titleVi).trim().slice(0, 160);
  const messageVi = String(b.message_vi || '').trim().slice(0, 800);
  const messageEn = String(b.message_en || messageVi).trim().slice(0, 800);
  if (!nameVi || !titleVi || !messageVi) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên kịch bản, tiêu đề và nội dung CSKH.' });
    return;
  }
  const triggerType = ALLOWED_CRM_TRIGGERS.has(String(b.trigger_type))
    ? String(b.trigger_type)
    : 'all_members';
  const rawKey = String(b.rule_key || nameEn || nameVi)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 50);
  let ruleKey = rawKey.length >= 4 ? rawKey : `crm_custom_${Date.now().toString(36)}`;
  if (db.prepare('SELECT id FROM crm_automation_rules WHERE rule_key = ?').get(ruleKey)) {
    ruleKey = `${ruleKey.slice(0, 46)}_${Date.now().toString(36).slice(-4)}`;
  }

  const daysThreshold = Math.max(1, Math.min(365, Math.round(Number(b.days_threshold) || 7)));
  const voucherCode = String(b.voucher_code || '').trim().toUpperCase().slice(0, 40);
  const bonusPoints = Math.max(0, Math.min(1000, Math.round(Number(b.bonus_points) || 0)));
  const linkUrl = String(b.link_url || '/promotions').startsWith('/')
    ? String(b.link_url).slice(0, 160)
    : '/promotions';
  const active = b.active === false || b.active === 0 ? 0 : 1;

  const info = db
    .prepare(`
      INSERT INTO crm_automation_rules (
        rule_key, name_vi, name_en, trigger_type, days_threshold, voucher_code, bonus_points,
        title_vi, title_en, message_vi, message_en, link_url, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      ruleKey, nameVi, nameEn, triggerType, daysThreshold, voucherCode, bonusPoints,
      titleVi, titleEn, messageVi, messageEn, linkUrl, active
    );

  const created = db.prepare('SELECT * FROM crm_automation_rules WHERE id = ?').get(info.lastInsertRowid);
  logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_CRM_RULE', 'crm_automation_rules', Number(info.lastInsertRowid), { ruleKey });
  scheduleSnapshotSync(db);
  res.status(201).json({ ok: true, rule: { ...(created as any), eligibleCount: findEligibleUsersForCrmRule(created).length } });
});

app.patch('/api/admin/crm/rules/:id', requirePermission('customers'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM crm_automation_rules WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'CRM rule not found' });
    return;
  }
  const b = req.body || {};
  const nextTrigger =
    b.trigger_type !== undefined && ALLOWED_CRM_TRIGGERS.has(String(b.trigger_type))
      ? String(b.trigger_type)
      : existing.trigger_type;
  db.prepare(`
    UPDATE crm_automation_rules
    SET name_vi = ?, name_en = ?, trigger_type = ?, days_threshold = ?, voucher_code = ?, bonus_points = ?,
        title_vi = ?, title_en = ?, message_vi = ?, message_en = ?, link_url = ?, active = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    b.name_vi !== undefined ? String(b.name_vi).trim().slice(0, 140) : existing.name_vi,
    b.name_en !== undefined ? String(b.name_en).trim().slice(0, 140) : existing.name_en,
    nextTrigger,
    b.days_threshold !== undefined ? Math.max(1, Math.min(365, Math.round(Number(b.days_threshold)))) : existing.days_threshold,
    b.voucher_code !== undefined ? String(b.voucher_code).trim().toUpperCase().slice(0, 40) : existing.voucher_code,
    b.bonus_points !== undefined ? Math.max(0, Math.min(1000, Math.round(Number(b.bonus_points)))) : existing.bonus_points,
    b.title_vi !== undefined ? String(b.title_vi).trim().slice(0, 160) : existing.title_vi,
    b.title_en !== undefined ? String(b.title_en).trim().slice(0, 160) : existing.title_en,
    b.message_vi !== undefined ? String(b.message_vi).trim().slice(0, 800) : existing.message_vi,
    b.message_en !== undefined ? String(b.message_en).trim().slice(0, 800) : existing.message_en,
    b.link_url !== undefined ? (String(b.link_url).startsWith('/') ? String(b.link_url).slice(0, 160) : '/promotions') : existing.link_url,
    b.active !== undefined ? (b.active ? 1 : 0) : existing.active,
    id
  );
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_CRM_RULE', 'crm_automation_rules', id, { active: b.active });
  scheduleSnapshotSync(db);
  const updated = db.prepare('SELECT * FROM crm_automation_rules WHERE id = ?').get(id);
  res.json({ ok: true, rule: updated });
});

app.delete('/api/admin/crm/rules/:id', requirePermission('customers'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM crm_automation_rules WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'CRM rule not found' });
    return;
  }
  db.prepare('DELETE FROM crm_automation_rules WHERE id = ?').run(id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_CRM_RULE', 'crm_automation_rules', id, { ruleKey: existing.rule_key });
  scheduleSnapshotSync(db);
  res.json({ ok: true, deletedRuleKey: existing.rule_key });
});

app.post('/api/admin/crm/reset-defaults', requirePermission('customers'), (req: AuthedRequest, res) => {
  const upsert = db.prepare(`
    INSERT INTO crm_automation_rules (
      rule_key, name_vi, name_en, trigger_type, days_threshold, voucher_code, bonus_points,
      title_vi, title_en, message_vi, message_en, link_url, active, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
    ON CONFLICT(rule_key) DO UPDATE SET
      name_vi = excluded.name_vi,
      name_en = excluded.name_en,
      trigger_type = excluded.trigger_type,
      days_threshold = excluded.days_threshold,
      voucher_code = excluded.voucher_code,
      bonus_points = excluded.bonus_points,
      title_vi = excluded.title_vi,
      title_en = excluded.title_en,
      message_vi = excluded.message_vi,
      message_en = excluded.message_en,
      link_url = excluded.link_url,
      active = 1,
      updated_at = datetime('now')
  `);
  const tx = db.transaction(() => {
    for (const r of CRM_DEFAULT_RULES) {
      upsert.run(
        r.rule_key, r.name_vi, r.name_en, r.trigger_type, r.days_threshold,
        r.voucher_code, r.bonus_points, r.title_vi, r.title_en, r.message_vi, r.message_en, r.link_url
      );
    }
  });
  tx();
  logAudit(req.authUser!.userId, req.authUser!.email, 'RESET_CRM_DEFAULTS', 'crm_automation_rules', 'all', { count: CRM_DEFAULT_RULES.length });
  scheduleSnapshotSync(db);
  const rules = (db.prepare('SELECT * FROM crm_automation_rules ORDER BY id ASC').all() as any[]).map((r) => ({
    ...r,
    eligibleCount: findEligibleUsersForCrmRule(r).length,
  }));
  res.json({ ok: true, rules });
});

app.post('/api/admin/crm/rules/:id/run', requirePermission('customers'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const rule = db.prepare('SELECT * FROM crm_automation_rules WHERE id = ?').get(id) as any;
  if (!rule) {
    res.status(404).json({ error: 'CRM rule not found' });
    return;
  }
  const result = executeCrmRule(rule, req.authUser!.email);
  logAudit(req.authUser!.userId, req.authUser!.email, 'RUN_CRM_RULE', 'crm_automation_rules', id, result);
  res.json({ ok: true, ...result });
});

app.post('/api/admin/crm/run-all', requirePermission('customers'), (req: AuthedRequest, res) => {
  const activeRules = db.prepare('SELECT * FROM crm_automation_rules WHERE active = 1 ORDER BY id ASC').all() as any[];
  let totalMatched = 0;
  let totalSent = 0;
  for (const r of activeRules) {
    const out = executeCrmRule(r, req.authUser!.email);
    totalMatched += out.matchedCount;
    totalSent += out.sentCount;
  }
  logAudit(req.authUser!.userId, req.authUser!.email, 'RUN_ALL_CRM_RULES', 'crm_automation_rules', 'all', {
    rulesRun: activeRules.length,
    totalMatched,
    totalSent,
  });
  res.json({ ok: true, rulesRun: activeRules.length, totalMatched, totalSent });
});

// ---------- COFFEE SUBSCRIPTIONS (GIAO CÀ PHÊ ĐỊNH KỲ) ----------
function computeSubscriptionDiscount(frequencyDays: number): number {
  if (frequencyDays <= 14) return 15;
  if (frequencyDays <= 15) return 13;
  if (frequencyDays <= 30) return 12;
  return 10;
}

function addDaysIso(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

app.get('/api/subscriptions', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(`
      SELECT s.*, p.image_key, p.sku
      FROM coffee_subscriptions s
      LEFT JOIN products p ON p.slug = s.product_slug
      WHERE s.user_id = ?
      ORDER BY CASE s.status WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END, s.id DESC
    `)
    .all(req.authUser!.userId);
  res.json({ subscriptions: rows });
});

app.post('/api/subscriptions', requireAuth, (req: AuthedRequest, res) => {
  const { productSlug, variantLabel, grindType, quantity, frequencyDays, shippingAddress, notes } = req.body || {};
  const product = db.prepare("SELECT * FROM products WHERE slug = ? AND status != 'draft'").get(String(productSlug || '')) as any;
  if (!product) {
    res.status(404).json({ error: 'Không tìm thấy sản phẩm để đăng ký giao định kỳ.' });
    return;
  }
  const freq = [14, 15, 30, 45].includes(Number(frequencyDays)) ? Number(frequencyDays) : 30;
  const qty = Math.max(1, Math.min(20, Math.round(Number(quantity || 1))));
  const discountPct = computeSubscriptionDiscount(freq);
  const variants = JSON.parse(product.variants_json || '[]') as Array<{ label: string; priceVnd: number }>;
  const matchedVariant = variants.find((v) => v.label === variantLabel) || variants[0];
  const unitPriceVnd = Number(matchedVariant?.priceVnd || product.price_vnd || 0);
  const cleanGrind = ['whole_bean', 'phin', 'espresso', 'pourover', 'coldbrew', 'standard_pack'].includes(String(grindType))
    ? String(grindType)
    : product.category === 'roasted' || product.category === 'roasted_beans'
      ? 'whole_bean'
      : 'standard_pack';
  const nextDate = addDaysIso(2);

  const info = db
    .prepare(`
      INSERT INTO coffee_subscriptions (
        user_id, product_id, product_slug, product_name_vi, product_name_en,
        variant_label, grind_type, quantity, frequency_days, unit_price_vnd, discount_pct,
        status, shipping_address, notes, next_delivery_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)
    `)
    .run(
      req.authUser!.userId,
      product.id,
      product.slug,
      product.name_vi,
      product.name_en,
      matchedVariant?.label || String(variantLabel || '250g'),
      cleanGrind,
      qty,
      freq,
      unitPriceVnd,
      discountPct,
      String(shippingAddress || '').trim().slice(0, 300),
      String(notes || '').trim().slice(0, 300),
      nextDate
    );

  db.prepare(`
    INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en)
    VALUES (?, 'earn_available', 25, ?, ?)
  `).run(
    req.authUser!.userId,
    `Thưởng +25 điểm kích hoạt Gói Giao Định Kỳ (${product.name_vi})`,
    `+25 points for starting ROAR Coffee Subscription (${product.name_en})`
  );
  createUserNotification(req.authUser!.userId, {
    titleVi: `Kích hoạt Gói Giao Định Kỳ -${discountPct}% thành công!`,
    titleEn: `ROAR Coffee Subscription (-${discountPct}%) Activated!`,
    messageVi: `Mẻ rang mới ${product.name_vi} (${qty} gói · chu kỳ ${freq} ngày) dự kiến giao kỳ đầu ngày ${nextDate} kèm Freeship & +25 điểm thưởng.`,
    messageEn: `Fresh roast ${product.name_en} (${qty}× every ${freq} days) scheduled for ${nextDate} with Free Shipping & +25 bonus points.`,
    category: 'order',
    linkUrl: '/account?tab=dashboard',
  });

  const created = db.prepare('SELECT * FROM coffee_subscriptions WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ ok: true, subscription: created });
});

app.patch('/api/subscriptions/:id', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM coffee_subscriptions WHERE id = ? AND user_id = ?').get(id, req.authUser!.userId) as any;
  if (!existing) {
    res.status(404).json({ error: 'Subscription not found' });
    return;
  }
  const { status, frequencyDays, grindType, quantity, shippingAddress, action, productSlug, variantLabel, nextDeliveryDate } = req.body || {};
  let nextStatus = existing.status;
  let nextFreq = existing.frequency_days;
  let nextDiscount = existing.discount_pct;
  let nextGrind = existing.grind_type;
  let nextQty = existing.quantity;
  let nextDelivery = existing.next_delivery_date;
  let totalDeliveries = Number(existing.total_deliveries || 0);
  let nextSlug = existing.product_slug;
  let nextNameVi = existing.product_name_vi;
  let nextNameEn = existing.product_name_en;
  let nextVariant = existing.variant_label;
  let nextUnitPrice = existing.unit_price_vnd;

  if (productSlug && String(productSlug).trim() !== existing.product_slug) {
    const swapProd = db.prepare('SELECT slug, name_vi, name_en, price_vnd FROM products WHERE slug = ?').get(String(productSlug).trim()) as any;
    if (swapProd) {
      nextSlug = swapProd.slug;
      nextNameVi = swapProd.name_vi;
      nextNameEn = swapProd.name_en;
      nextUnitPrice = Number(swapProd.price_vnd || existing.unit_price_vnd);
    }
  }
  if (variantLabel !== undefined && String(variantLabel).trim()) {
    nextVariant = String(variantLabel).trim().slice(0, 80);
  }
  if (nextDeliveryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(nextDeliveryDate).trim())) {
    nextDelivery = String(nextDeliveryDate).trim();
  }
  if (['active', 'paused', 'cancelled'].includes(String(status))) {
    nextStatus = String(status);
  }
  if ([14, 15, 30, 45].includes(Number(frequencyDays))) {
    nextFreq = Number(frequencyDays);
    nextDiscount = computeSubscriptionDiscount(nextFreq);
  }
  if (['whole_bean', 'phin', 'espresso', 'pourover', 'coldbrew', 'standard_pack'].includes(String(grindType))) {
    nextGrind = String(grindType);
  }
  if (quantity !== undefined) {
    nextQty = Math.max(1, Math.min(20, Math.round(Number(quantity))));
  }
  if (action === 'skip_cycle') {
    const baseMs = Date.parse(existing.next_delivery_date) || Date.now();
    nextDelivery = new Date(baseMs + nextFreq * 86400000).toISOString().slice(0, 10);
  } else if (action === 'deliver_now') {
    nextDelivery = addDaysIso(nextFreq);
    totalDeliveries += 1;
    createUserNotification(req.authUser!.userId, {
      titleVi: `Đang chuẩn bị rang giao ngay: ${nextNameVi}`,
      titleEn: `Roasting Your Immediate Refill: ${nextNameEn}`,
      messageVi: `Yêu cầu giao kỳ tiếp theo sớm đã được ghi nhận. Kỳ định kỳ kế tiếp sẽ tự động dời sang ${nextDelivery}.`,
      messageEn: `Immediate delivery request confirmed. Next scheduled cycle shifts to ${nextDelivery}.`,
      category: 'order',
      linkUrl: '/account?tab=subscriptions',
    });
  }

  db.prepare(`
    UPDATE coffee_subscriptions
    SET product_slug = ?, product_name_vi = ?, product_name_en = ?, variant_label = ?, unit_price_vnd = ?,
        status = ?, frequency_days = ?, discount_pct = ?, grind_type = ?, quantity = ?,
        shipping_address = ?, next_delivery_date = ?, total_deliveries = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextSlug,
    nextNameVi,
    nextNameEn,
    nextVariant,
    nextUnitPrice,
    nextStatus,
    nextFreq,
    nextDiscount,
    nextGrind,
    nextQty,
    shippingAddress !== undefined ? String(shippingAddress).trim().slice(0, 300) : existing.shipping_address,
    nextDelivery,
    totalDeliveries,
    id
  );

  const updated = db.prepare('SELECT * FROM coffee_subscriptions WHERE id = ?').get(id);
  res.json({ ok: true, subscription: updated });
});

app.get('/api/admin/subscriptions', requirePermission('orders'), (_req, res) => {
  const rows = db
    .prepare(`
      SELECT s.*, u.full_name, u.email, u.phone, u.tier
      FROM coffee_subscriptions s
      JOIN users u ON u.id = s.user_id
      ORDER BY s.id DESC
      LIMIT 150
    `)
    .all();
  res.json({ subscriptions: rows });
});

app.patch('/api/admin/subscriptions/:id', requirePermission('orders'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM coffee_subscriptions WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Subscription not found' });
    return;
  }
  const { status, dispatchNow } = req.body || {};
  const nextStatus = ['active', 'paused', 'cancelled'].includes(String(status)) ? String(status) : existing.status;
  const nextDelivery = dispatchNow ? addDaysIso(Number(existing.frequency_days || 30)) : existing.next_delivery_date;
  const nextCount = dispatchNow ? Number(existing.total_deliveries || 0) + 1 : Number(existing.total_deliveries || 0);
  db.prepare(`
    UPDATE coffee_subscriptions
    SET status = ?, next_delivery_date = ?, total_deliveries = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(nextStatus, nextDelivery, nextCount, id);
  if (dispatchNow) {
    createUserNotification(existing.user_id, {
      titleVi: `Mẻ cà phê định kỳ #${nextCount} đang được giao tới bạn!`,
      titleEn: `Subscription Batch #${nextCount} Dispatched!`,
      messageVi: `ROAR COFFEE vừa xuất kho mẻ rang tươi ${existing.product_name_vi} (${existing.quantity} gói). Kỳ tiếp theo dự kiến: ${nextDelivery}.`,
      messageEn: `Your fresh roast ${existing.product_name_en} (${existing.quantity}×) is on its way. Next scheduled delivery: ${nextDelivery}.`,
      category: 'order',
      linkUrl: '/subscriptions',
    });
  }
  res.json({ ok: true });
});

// ---------- ROAST BATCH TRACEABILITY (TRUY XUẤT MẺ RANG & MÃ LÔ) ----------
function enrichRoastBatch(row: any) {
  if (!row) return null;
  const roastMs = Date.parse(row.roast_date);
  const daysSinceRoast = Number.isFinite(roastMs) ? Math.max(0, Math.floor((Date.now() - roastMs) / 86400000)) : 0;
  const fromDay = Number(row.best_from_day || 4);
  const toDay = Number(row.best_to_day || 45);
  let freshnessStage: 'degassing' | 'peak' | 'mature' = 'peak';
  let freshnessLabelVi = 'Đang ở Đỉnh Hương Vị — Pha ngon nhất ngay hôm nay';
  let freshnessLabelEn = 'Peak Flavor Window — Brew at Optimal Aroma Today';
  if (daysSinceRoast < fromDay) {
    freshnessStage = 'degassing';
    freshnessLabelVi = `Đang xả khí CO₂ tự nhiên (ngon nhất sau ${fromDay - daysSinceRoast} ngày nữa)`;
    freshnessLabelEn = `Natural CO₂ degassing (peak opens in ${fromDay - daysSinceRoast} days)`;
  } else if (daysSinceRoast > toDay) {
    freshnessStage = 'mature';
    freshnessLabelVi = 'Mẻ ổn định — Phù hợp pha Cold Brew / Sữa đá êm dịu';
    freshnessLabelEn = 'Mellowed lot — Smooth for Cold Brew & Iced Milk Coffee';
  }
  let curve: Array<{ min: number; tempC: number; phase: string }> = [];
  try {
    curve = JSON.parse(row.roast_curve_json || '[]');
  } catch {
    curve = [];
  }
  return {
    ...row,
    daysSinceRoast,
    freshnessStage,
    freshnessLabelVi,
    freshnessLabelEn,
    roastCurve: curve,
  };
}

app.get('/api/roast-batches', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM roast_batches WHERE active = 1 ORDER BY roast_date DESC, id DESC LIMIT 40')
    .all() as any[];
  res.json({ batches: rows.map(enrichRoastBatch) });
});

app.get('/api/roast-batches/by-product/:slug', (req, res) => {
  const row = db
    .prepare('SELECT * FROM roast_batches WHERE product_slug = ? AND active = 1 ORDER BY roast_date DESC, id DESC LIMIT 1')
    .get(req.params.slug) as any;
  res.json({ batch: enrichRoastBatch(row) });
});

app.get('/api/roast-batches/:code', (req, res) => {
  const q = String(req.params.code || '').trim().toUpperCase();
  const row = db
    .prepare('SELECT * FROM roast_batches WHERE UPPER(batch_code) = ? OR LOWER(product_slug) = LOWER(?) ORDER BY roast_date DESC LIMIT 1')
    .get(q, q) as any;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy mã lô rang này trong hệ thống ROAR COFFEE.' });
    return;
  }
  res.json({ batch: enrichRoastBatch(row) });
});

app.get('/api/admin/roast-batches', requirePermission('products'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM roast_batches ORDER BY roast_date DESC, id DESC LIMIT 100').all() as any[];
  res.json({ batches: rows.map(enrichRoastBatch) });
});

app.post('/api/admin/roast-batches', requirePermission('products'), (req: AuthedRequest, res) => {
  const b = req.body || {};
  const batchCode = String(b.batch_code || '').trim().toUpperCase();
  if (!batchCode || !b.product_slug || !b.roast_date) {
    res.status(400).json({ error: 'Mã lô (batch_code), sản phẩm và ngày rang là bắt buộc.' });
    return;
  }
  const prod = db.prepare('SELECT name_vi, name_en FROM products WHERE slug = ?').get(String(b.product_slug)) as any;
  const defaultCurve = [
    { min: 0, tempC: 195, phase: 'Charge' },
    { min: 1.5, tempC: 88, phase: 'Turning Point' },
    { min: 4.5, tempC: 148, phase: 'Yellowing' },
    { min: 7.5, tempC: 178, phase: 'Maillard' },
    { min: 9.2, tempC: 196, phase: 'First Crack' },
    { min: 11.2, tempC: 210, phase: 'Drop' },
  ];
  try {
    const info = db
      .prepare(`
        INSERT INTO roast_batches (
          batch_code, product_slug, product_name_vi, product_name_en, origin_region, farm_partner,
          harvest_crop, altitude_m, process_method, moisture_pct, roast_date, roast_level, agtron_score,
          roaster_master, best_from_day, best_to_day, roast_curve_json, cupping_score,
          tasting_notes_vi, tasting_notes_en, coa_ref, active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `)
      .run(
        batchCode,
        String(b.product_slug).trim(),
        String(b.product_name_vi || prod?.name_vi || b.product_slug).trim(),
        String(b.product_name_en || prod?.name_en || b.product_slug).trim(),
        String(b.origin_region || 'Tây Nguyên Việt Nam').trim(),
        String(b.farm_partner || 'Nông trại liên kết ROAR').trim(),
        String(b.harvest_crop || 'Vụ mùa 2025/2026').trim(),
        String(b.altitude_m || '1,450m').trim(),
        String(b.process_method || 'Honey / CBU').trim(),
        String(b.moisture_pct || '11.5%').trim(),
        String(b.roast_date).trim(),
        String(b.roast_level || 'Medium-Dark').trim(),
        String(b.agtron_score || '50').trim(),
        String(b.roaster_master || 'Nguyễn Hoàng Minh (Q-Grader)').trim(),
        Number(b.best_from_day || 4),
        Number(b.best_to_day || 45),
        JSON.stringify(Array.isArray(b.roastCurve) && b.roastCurve.length >= 3 ? b.roastCurve : defaultCurve),
        Number(b.cupping_score || 85.0),
        String(b.tasting_notes_vi || '').trim(),
        String(b.tasting_notes_en || '').trim(),
        String(b.coa_ref || `COA-${batchCode}`).trim()
      );
    logAudit(req.authUser!.userId, req.authUser!.email, 'CREATE_ROAST_BATCH', 'roast_batches', Number(info.lastInsertRowid), { batchCode });
    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
  } catch (err: any) {
    res.status(400).json({ error: err.message?.includes('UNIQUE') ? 'Mã lô rang đã tồn tại.' : 'Không thể tạo lô rang.' });
  }
});

app.delete('/api/admin/roast-batches/:id', requirePermission('products'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM roast_batches WHERE id = ?').run(id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'DELETE_ROAST_BATCH', 'roast_batches', id, {});
  res.json({ ok: true });
});

// ---------- REFERRAL PROGRAM (MỜI BẠN BÈ F1/F2 & QUÀ ĐÔI) ----------
app.get('/api/referrals/validate/:code', (req, res) => {
  const row = findReferrerByCode(String(req.params.code || ''));
  if (!row) {
    res.status(404).json({ valid: false });
    return;
  }
  const policy = getReferralPolicyFromDb();
  const parts = String(row.full_name || 'Thành viên ROAR').trim().split(/\s+/);
  const maskedName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : parts[0];
  res.json({
    valid: true,
    referralCode: row.referral_code,
    memberCode: row.member_code,
    referrerName: maskedName,
    discountVnd: 50000,
    voucherCode: 'ROARREF50K',
    signupBonusRefereePts: policy.signupBonusRefereePts,
  });
});

app.get('/api/account/referral', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  let u = db
    .prepare('SELECT id, member_code, referral_code, tier, referred_by_user_id FROM users WHERE id = ?')
    .get(userId) as any;
  if (u && !u.referral_code) {
    const newCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(newCode, u.id);
    u.referral_code = newCode;
  }

  const policy = getReferralPolicyFromDb();
  const syncedTier = syncUserTierInDb(userId);

  const f1List = db
    .prepare(`
      SELECT r.*,
             COALESCE(u2.full_name, r.referee_email) AS referee_name,
             COALESCE(u2.member_code, '') AS referee_member_code
      FROM referrals r
      LEFT JOIN users u2 ON u2.id = r.referee_user_id
      WHERE r.referrer_user_id = ?
      ORDER BY r.id DESC
      LIMIT 100
    `)
    .all(userId) as any[];

  const f2List = db
    .prepare(`
      SELECT r.*,
             COALESCE(u1.full_name, '') AS referrer_name,
             COALESCE(u1.member_code, '') AS referrer_member_code,
             COALESCE(u2.full_name, r.referee_email) AS referee_name,
             COALESCE(u2.member_code, '') AS referee_member_code
      FROM referrals r
      LEFT JOIN users u1 ON u1.id = r.referrer_user_id
      LEFT JOIN users u2 ON u2.id = r.referee_user_id
      WHERE r.parent_f2_user_id = ?
      ORDER BY r.id DESC
      LIMIT 100
    `)
    .all(userId) as any[];

  const referredByRow = db
    .prepare(`
      SELECT r.referral_code, r.created_at, u.full_name AS referrer_name, u.member_code AS referrer_member_code
      FROM referrals r
      JOIN users u ON u.id = r.referrer_user_id
      WHERE r.referee_user_id = ?
      LIMIT 1
    `)
    .get(userId) as any;

  const rewardedCount = f1List.filter((x) => x.status === 'rewarded').length;
  const activeF1Count = f1List.filter((x) => x.status === 'active' || x.status === 'rewarded' || Number(x.orders_count || 0) > 0).length;
  const totalEarnedVnd = f1List
    .filter((x) => x.status === 'rewarded')
    .reduce((sum, x) => sum + Number(x.referrer_reward_vnd || 0), 0);
  const totalF1Points = f1List.reduce((sum, x) => sum + Number(x.f1_commission_points || 0), 0);
  const totalF2Points = f2List.reduce((sum, x) => sum + Number(x.f2_commission_points || 0), 0);
  const f2Level = calculateF2CommissionRate(activeF1Count, syncedTier, policy);
  const cashbackPct = calculateMembershipCashbackRate(syncedTier, policy);

  res.json({
    referralCode: u?.referral_code || '',
    memberCode: u?.member_code || '',
    sharePath: `/account?ref=${encodeURIComponent(u?.referral_code || '')}`,
    rewardPerOrderVnd: 50000,
    friendDiscountVnd: 50000,
    friendVoucherCode: 'ROARREF50K',
    totalInvited: f1List.length,
    totalF1Invited: f1List.length,
    activeF1Count,
    totalF2Invited: f2List.length,
    rewardedCount,
    totalEarnedVnd,
    totalF1Points,
    totalF2Points,
    totalCommissionPoints: totalF1Points + totalF2Points,
    f2Level,
    cashbackPct,
    policy,
    referredBy: referredByRow || null,
    referrals: f1List,
    f1Referrals: f1List,
    f2Referrals: f2List,
  });
});

app.get('/api/games/referral-leaderboard', (_req, res) => {
  try {
    const rows = db
      .prepare(`
        SELECT u.full_name, COUNT(r.id) AS invites
        FROM referrals r
        JOIN users u ON u.id = r.referrer_user_id
        WHERE r.status != 'flagged'
        GROUP BY r.referrer_user_id
        ORDER BY invites DESC
        LIMIT 5
      `)
      .all() as Array<{ full_name: string; invites: number }>;

    const leaderboard = rows.map((row, idx) => {
      const parts = String(row.full_name || 'Thành viên ROAR').trim().split(/\s+/);
      const maskedName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : parts[0];
      const count = Number(row.invites || 0);
      return {
        rank: idx + 1,
        name: maskedName,
        invites: count,
        badgeVi: count >= 10 ? 'Huyền Thoại ROAR' : count >= 5 ? 'Thủ Lĩnh Cộng Đồng' : 'Đại Sứ Cà Phê',
        badgeEn: count >= 10 ? 'ROAR Legend' : count >= 5 ? 'Squad Captain' : 'Coffee Ambassador',
      };
    });
    res.json({ leaderboard });
  } catch {
    res.json({ leaderboard: [] });
  }
});

app.get('/api/games/weekly-league', (_req, res) => {
  try {
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon...
    const diffToMon = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() - diffToMon);
    const sundayEnd = new Date(monday);
    sundayEnd.setDate(monday.getDate() + 6);
    sundayEnd.setHours(23, 59, 59, 999);

    const weekStartIso = monday.toISOString();

    const playerRows = db
      .prepare(`
        SELECT
          u.id AS user_id,
          u.full_name,
          u.tier,
          COUNT(gp.id) AS plays,
          COALESCE(SUM(CASE WHEN gp.score > 0 THEN gp.score ELSE 120 END), 0) AS weekly_score,
          COALESCE(
            (SELECT imc.neighborhood_area FROM issued_member_cards imc
             WHERE imc.user_id = u.id AND imc.card_type = 'roar_neighbor' AND TRIM(imc.neighborhood_area) != ''
             ORDER BY imc.id DESC LIMIT 1),
            'ROAR Club Toàn Quốc'
          ) AS area
        FROM game_plays gp
        JOIN users u ON u.id = gp.user_id
        WHERE gp.created_at >= ?
        GROUP BY u.id
        ORDER BY weekly_score DESC, plays DESC
        LIMIT 8
      `)
      .all(weekStartIso) as Array<{
      user_id: number;
      full_name: string;
      tier: string;
      plays: number;
      weekly_score: number;
      area: string;
    }>;

    const topPlayers = playerRows.map((row, idx) => {
      const parts = String(row.full_name || 'Thành viên ROAR').trim().split(/\s+/);
      const maskedName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : parts[0];
      return {
        rank: idx + 1,
        name: maskedName,
        tier: row.tier || 'ROAR Member',
        area: row.area || 'ROAR Club Toàn Quốc',
        plays: Number(row.plays || 0),
        score: Number(row.weekly_score || 0),
      };
    });

    const areaMap = new Map<string, { area: string; members: number; plays: number; totalScore: number }>();
    for (const p of topPlayers) {
      const key = p.area;
      const prev = areaMap.get(key) || { area: key, members: 0, plays: 0, totalScore: 0 };
      prev.members += 1;
      prev.plays += p.plays;
      prev.totalScore += p.score;
      areaMap.set(key, prev);
    }

    const neighborCards = db
      .prepare(`
        SELECT neighborhood_area, COUNT(*) AS cards
        FROM issued_member_cards
        WHERE card_type = 'roar_neighbor' AND TRIM(neighborhood_area) != ''
        GROUP BY neighborhood_area
        ORDER BY cards DESC
        LIMIT 6
      `)
      .all() as Array<{ neighborhood_area: string; cards: number }>;

    for (const nc of neighborCards) {
      if (!areaMap.has(nc.neighborhood_area)) {
        areaMap.set(nc.neighborhood_area, {
          area: nc.neighborhood_area,
          members: Number(nc.cards || 1),
          plays: Number(nc.cards || 1),
          totalScore: Number(nc.cards || 1) * 180,
        });
      }
    }

    const topAreas = Array.from(areaMap.values())
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 6)
      .map((item, idx) => ({ rank: idx + 1, ...item }));

    res.json({
      weekStart: monday.toISOString().slice(0, 10),
      weekEnd: sundayEnd.toISOString().slice(0, 10),
      resetsAt: sundayEnd.toISOString(),
      prizes: [
        { rank: 1, rewardVi: '+300 điểm ROAR + Hộp Phin Giấy 10 gói', rewardEn: '+300 ROAR pts + Drip Bag Box 10' },
        { rank: 2, rewardVi: '+150 điểm ROAR + Voucher -15%', rewardEn: '+150 ROAR pts + 15% OFF Voucher' },
        { rank: 3, rewardVi: '+80 điểm ROAR + Freeship 0₫', rewardEn: '+80 ROAR pts + Free Shipping' },
      ],
      topPlayers,
      topAreas,
    });
  } catch {
    res.json({
      weekStart: new Date().toISOString().slice(0, 10),
      weekEnd: new Date().toISOString().slice(0, 10),
      resetsAt: new Date(Date.now() + 86400000 * 3).toISOString(),
      prizes: [],
      topPlayers: [],
      topAreas: [],
    });
  }
});

// ─── Suspended Coffee Wall ("Cà Phê Treo") Real Persistent Community API ────
const ensureSuspendedCoffeeTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS suspended_coffee_cups (
      id TEXT PRIMARY KEY,
      sender TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'TP. Hồ Chí Minh',
      drink_vi TEXT NOT NULL,
      drink_en TEXT NOT NULL,
      mood TEXT NOT NULL DEFAULT 'cheer',
      message_vi TEXT NOT NULL,
      message_en TEXT NOT NULL,
      claimed INTEGER NOT NULL DEFAULT 0,
      claimed_by TEXT DEFAULT '',
      pickup_code TEXT DEFAULT '',
      thanks_count INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  const existing = db.prepare('SELECT COUNT(*) AS cnt FROM suspended_coffee_cups').get() as { cnt: number };
  if ((existing?.cnt || 0) === 0) {
    const seedStmt = db.prepare(`
      INSERT INTO suspended_coffee_cups (id, sender, city, drink_vi, drink_en, mood, message_vi, message_en, claimed, thanks_count, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, datetime('now', ?))
    `);
    const seeds = [
      [
        'cup-seed-1',
        'Minh Khôi',
        'TP. Hồ Chí Minh',
        'Phin Sữa Đá Bản Lĩnh',
        'Bold Iced Milk Phin',
        'deadline',
        'Chúc người nhận ly này hoàn thành deadline thật gọn gàng rồi nghỉ ngơi sớm nhé. Bạn đang làm rất tốt rồi!',
        'Wishing whoever claims this cup a smooth finish on your deadline. You are doing great!',
        18,
        '-2 hours',
      ],
      [
        'cup-seed-2',
        'Thảo Nguyên',
        'Đà Lạt',
        'Pour-Over Arabica Cầu Đất',
        'Cau Dat Arabica Pour-Over',
        'rainy',
        'Ngoài trời có mưa cũng đừng buồn nhé. Uống một ngụm cà phê ấm, nghe chút nhạc Jazz và cho bản thân chậm lại 10 phút.',
        'Rainy days are made for slowing down. Take a warm sip, put on some Jazz, and breathe.',
        24,
        '-5 hours',
      ],
      [
        'cup-seed-3',
        'Anh Tuấn · Roaster',
        'Buôn Ma Thuột',
        'Đen Đá Robusta Honey S18',
        'Iced Black Robusta Honey S18',
        'monday',
        'Sáng đầu tuần nhiều việc thật, nhưng cứ đi từng bước chắc chắn như từng giọt phin rơi vậy. Cố lên nhé người bạn xa lạ!',
        'Mondays feel heavy, but steady drops fill the cup. Wishing you strong focus all week!',
        31,
        '-8 hours',
      ],
      [
        'cup-seed-4',
        'Ngọc Hân',
        'Hà Nội',
        'Cà Phê Muối Kem Béo',
        'Salted Cream Coffee',
        'cheer',
        'Hôm nay mình vừa nhận tin vui công việc, gửi tặng lại bạn một chút ngọt ngào & may mắn cho ngày mới rực rỡ!',
        'Got good news today, so I am paying it forward. Hope this sweet cup brings luck your way!',
        15,
        '-12 hours',
      ],
      [
        'cup-seed-5',
        'Ẩn danh từ Đà Nẵng',
        'Đà Nẵng',
        'Espresso Gold Sáng Tạo',
        'Creative Espresso Gold',
        'deadline',
        'Nếu bạn đang bí ý tưởng, hãy đứng dậy uống ngụm nước, hít hương cà phê và thử lại. Đột phá luôn ở ngay phía trước!',
        'Stuck on an idea? Stand up, breathe in fresh coffee aroma, and try once more. Breakthroughs come next!',
        12,
        '-1 day',
      ],
    ];
    for (const s of seeds) {
      seedStmt.run(...s);
    }
  }
};

app.get('/api/community/suspended-cups', (_req, res) => {
  try {
    ensureSuspendedCoffeeTable();
    const rows = db
      .prepare('SELECT * FROM suspended_coffee_cups ORDER BY datetime(created_at) DESC LIMIT 60')
      .all() as any[];
    res.json({
      cups: rows.map((r) => ({
        id: r.id,
        sender: r.sender,
        city: r.city,
        drinkVi: r.drink_vi,
        drinkEn: r.drink_en,
        mood: r.mood,
        messageVi: r.message_vi,
        messageEn: r.message_en,
        claimed: Boolean(r.claimed),
        claimedBy: r.claimed_by || undefined,
        pickupCode: r.pickup_code || undefined,
        thanksCount: Number(r.thanks_count || 0),
        createdAt: String(r.created_at || '').slice(0, 10),
      })),
    });
  } catch {
    res.json({ cups: [] });
  }
});

app.post('/api/community/suspended-cups', (req: AuthedRequest, res) => {
  try {
    ensureSuspendedCoffeeTable();
    const body = req.body || {};
    const messageVi = String(body.messageVi || body.message || '').trim().slice(0, 320);
    if (messageVi.length < 8) {
      res.status(400).json({ error: 'Lời nhắn cần ít nhất 8 ký tự.' });
      return;
    }
    const id = `cup-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
    const sender = String(body.sender || 'Người bạn ROAR ẩn danh').trim().slice(0, 60);
    const city = String(body.city || 'Việt Nam').trim().slice(0, 50);
    const drinkVi = String(body.drinkVi || 'Phin Sữa Đá Bản Lĩnh').trim().slice(0, 80);
    const drinkEn = String(body.drinkEn || drinkVi).trim().slice(0, 80);
    const allowedMoods = new Set(['deadline', 'monday', 'rainy', 'cheer']);
    const mood = allowedMoods.has(body.mood) ? body.mood : 'cheer';

    db.prepare(`
      INSERT INTO suspended_coffee_cups (id, sender, city, drink_vi, drink_en, mood, message_vi, message_en, claimed, thanks_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
    `).run(id, sender, city, drinkVi, drinkEn, mood, messageVi, String(body.messageEn || messageVi).trim().slice(0, 320));

    res.status(201).json({
      ok: true,
      cup: {
        id,
        sender,
        city,
        drinkVi,
        drinkEn,
        mood,
        messageVi,
        messageEn: String(body.messageEn || messageVi).trim().slice(0, 320),
        claimed: false,
        thanksCount: 1,
        createdAt: new Date().toISOString().slice(0, 10),
      },
    });
  } catch {
    res.status(500).json({ error: 'Không thể treo ly cà phê lúc này.' });
  }
});

app.post('/api/community/suspended-cups/:id/claim', (req: AuthedRequest, res) => {
  try {
    ensureSuspendedCoffeeTable();
    const id = String(req.params.id || '').trim();
    const claimedBy = String(req.body?.claimedBy || 'Một người bạn ROAR').trim().slice(0, 60);
    const pickupCode = `ROAR-TREO-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const info = db
      .prepare(`
        UPDATE suspended_coffee_cups
        SET claimed = 1, claimed_by = ?, pickup_code = ?, thanks_count = thanks_count + 1
        WHERE id = ? AND claimed = 0
      `)
      .run(claimedBy, pickupCode, id);

    if (info.changes === 0) {
      res.status(409).json({ error: 'Ly cà phê này vừa được người khác nhận mất rồi! Hãy chọn ly khác nhé.' });
      return;
    }

    res.json({ ok: true, pickupCode, voucherCode: 'ROARWARM10' });
  } catch {
    res.status(500).json({ error: 'Không thể nhận ly cà phê lúc này.' });
  }
});

app.post('/api/community/suspended-cups/:id/thank', (req, res) => {
  try {
    ensureSuspendedCoffeeTable();
    const id = String(req.params.id || '').trim();
    db.prepare('UPDATE suspended_coffee_cups SET thanks_count = thanks_count + 1 WHERE id = ?').run(id);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Lỗi gửi lời cảm ơn.' });
  }
});

// ─── ROAR Peer-to-Peer Bean Transfer API (Atomic SQLite points_ledger) ─────
const ensureP2PTransferTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roar_p2p_transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL,
      sender_user_id INTEGER NOT NULL,
      sender_name TEXT NOT NULL,
      recipient_user_id INTEGER NOT NULL,
      recipient_name TEXT NOT NULL,
      recipient_hint TEXT NOT NULL DEFAULT '',
      points INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
};

app.get('/api/account/p2p-transfers', requireAuth, (req: AuthedRequest, res) => {
  try {
    ensureP2PTransferTable();
    const userId = req.authUser!.userId;
    const summary = getPointsSummary(userId);
    const rows = db
      .prepare(`
        SELECT * FROM roar_p2p_transfers
        WHERE sender_user_id = ? OR recipient_user_id = ?
        ORDER BY id DESC LIMIT 25
      `)
      .all(userId, userId) as any[];
    res.json({
      ok: true,
      availablePoints: Math.max(0, Math.floor(Number(summary.available || 0))),
      transfers: rows.map((r) => ({
        id: r.id,
        refCode: r.ref_code,
        direction: r.sender_user_id === userId ? 'sent' : 'received',
        counterpartyName: r.sender_user_id === userId ? r.recipient_name : r.sender_name,
        points: Number(r.points || 0),
        note: r.note || '',
        createdAt: r.created_at,
      })),
    });
  } catch {
    res.status(500).json({ error: 'Không thể tải lịch sử tặng điểm ROAR.' });
  }
});

app.post('/api/account/p2p-transfer', requireAuth, (req: AuthedRequest, res) => {
  try {
    ensureP2PTransferTable();
    const senderId = req.authUser!.userId;
    const rawQuery = String(req.body?.recipientQuery || '').trim();
    const points = Math.floor(Number(req.body?.points || 0));
    const note = String(req.body?.note || '').trim().slice(0, 140);

    if (!rawQuery || rawQuery.length < 4) {
      res.status(400).json({ error: 'Nhập SĐT, Email hoặc Mã thẻ RC26/RN26 của người nhận.' });
      return;
    }
    if (!Number.isFinite(points) || points < 20 || points > 5000) {
      res.status(400).json({ error: 'Số điểm tặng mỗi lần từ 20 đến 5.000 điểm ROAR.' });
      return;
    }

    const qLower = rawQuery.toLowerCase();
    const qUpper = rawQuery.toUpperCase();
    const qDigits = rawQuery.replace(/[^\d]/g, '');

    let recipient = db
      .prepare(`
        SELECT id, full_name, email, phone FROM users
        WHERE LOWER(email) = ? OR UPPER(referral_code) = ? OR (? != '' AND REPLACE(REPLACE(phone, ' ', ''), '-', '') = ?)
        LIMIT 1
      `)
      .get(qLower, qUpper, qDigits, qDigits) as { id: number; full_name: string; email: string; phone: string } | undefined;

    if (!recipient) {
      try {
        const cardOwner = db
          .prepare(`
            SELECT u.id, u.full_name, u.email, u.phone
            FROM issued_member_cards imc
            JOIN users u ON u.id = imc.user_id
            WHERE UPPER(imc.card_code) = ?
            LIMIT 1
          `)
          .get(qUpper) as { id: number; full_name: string; email: string; phone: string } | undefined;
        if (cardOwner) recipient = cardOwner;
      } catch {
        // ignore if table absent
      }
    }

    if (!recipient) {
      res.status(404).json({ error: 'Không tìm thấy thành viên ROAR tương ứng với SĐT / Email / Mã thẻ này.' });
      return;
    }
    if (recipient.id === senderId) {
      res.status(400).json({ error: 'Bạn không thể tự tặng điểm cho chính mình.' });
      return;
    }

    const sender = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(senderId) as { id: number; full_name: string } | undefined;
    const senderName = sender?.full_name || 'Thành viên ROAR';
    const recipientName = recipient.full_name || 'Thành viên ROAR';
    const refCode = `P2P-${Date.now().toString(36).toUpperCase().slice(-6)}`;

    const txResult = db.transaction(() => {
      const summary = getPointsSummary(senderId);
      const avail = Math.max(0, Math.floor(Number(summary.available || 0)));
      if (avail < points) {
        throw Object.assign(
          new Error(`Số điểm ROAR khả dụng không đủ (hiện có ${avail.toLocaleString('vi-VN')} điểm).`),
          { status: 400 }
        );
      }

      const viSenderDesc = `Tặng ${points} điểm ROAR cho ${recipientName}${note ? ` (${note})` : ''}`;
      const enSenderDesc = `Gifted ${points} ROAR Points to ${recipientName}${note ? ` (${note})` : ''}`;
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
        VALUES (?, NULL, 'redeem', ?, ?, ?)
      `).run(senderId, -points, viSenderDesc, enSenderDesc);

      const viRecipDesc = `Nhận quà ${points} điểm ROAR từ ${senderName}${note ? ` (${note})` : ''}`;
      const enRecipDesc = `Received ${points} ROAR Points gift from ${senderName}${note ? ` (${note})` : ''}`;
      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
        VALUES (?, NULL, 'earn_available', ?, ?, ?)
      `).run(recipient!.id, points, viRecipDesc, enRecipDesc);

      db.prepare(`
        INSERT INTO roar_p2p_transfers (ref_code, sender_user_id, sender_name, recipient_user_id, recipient_name, recipient_hint, points, note)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(refCode, senderId, senderName, recipient!.id, recipientName, rawQuery, points, note);

      return { availablePoints: avail - points };
    })();

    res.status(201).json({
      ok: true,
      refCode,
      recipientName,
      points,
      availablePoints: txResult.availablePoints,
    });
  } catch (err: any) {
    res.status(err?.status || 500).json({ error: err?.message || 'Không thể thực hiện tặng điểm lúc này.' });
  }
});

// ─── ROAR Points Flash Store (Đổi Điểm Săn Quà 0₫ Theo Khung Giờ) ───────────
const ensureFlashStoreTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roar_flash_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      voucher_code TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL DEFAULT '',
      item_key TEXT NOT NULL,
      item_title_vi TEXT NOT NULL,
      item_title_en TEXT NOT NULL DEFAULT '',
      points_spent INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
};

const FLASH_STORE_CATALOG = [
  {
    key: 'drip-bag-5pack',
    titleVi: 'Hộp 5 Gói Cà Phê Phin Giấy Cầu Đất',
    titleEn: '5-Pack Cau Dat Drip Bag Coffee',
    subtitleVi: 'Pha nhanh 90 giây tại văn phòng · Rang mộc 100%',
    subtitleEn: '90-second office pour-over · 100% pure roast',
    retailVnd: 85000,
    pointsCost: 150,
    totalStock: 40,
    category: 'Cà phê nhanh',
  },
  {
    key: 'nuts-cacao-duo',
    titleVi: 'Combo Hạt Điều Rang Củi & Cacao 150g',
    titleEn: 'Roasted Cashew & Pure Cacao 150g Duo',
    subtitleVi: 'Bữa phụ chuẩn eat-clean hợp mọi gu cà phê',
    subtitleEn: 'Clean snack pairing for any ROAR brew',
    retailVnd: 135000,
    pointsCost: 260,
    totalStock: 25,
    category: 'Hạt & Cacao',
  },
  {
    key: 'fine-robusta-250g',
    titleVi: 'Túi 250g Fine Robusta Đắk Lắk Rang Mới',
    titleEn: '250g Freshly Roasted Dak Lak Fine Robusta',
    subtitleVi: 'Chọn nguyên hạt hoặc xay Phin/Espresso theo yêu cầu',
    subtitleEn: 'Whole bean or custom Phin/Espresso grind',
    retailVnd: 165000,
    pointsCost: 320,
    totalStock: 30,
    category: 'Hạt rang mới',
  },
  {
    key: 'arabica-caudat-250g',
    titleVi: 'Túi 250g Arabica Cầu Đất 1.500m Honey',
    titleEn: '250g Cau Dat 1,500m Honey Arabica',
    subtitleVi: 'Hương hoa cam, mật ong rừng & hậu vị ngọt thanh',
    subtitleEn: 'Citrus blossom, wild honey & clean sweet finish',
    retailVnd: 210000,
    pointsCost: 380,
    totalStock: 20,
    category: 'Specialty',
  },
  {
    key: 'voucher-100k-order',
    titleVi: 'Voucher Giảm Trực Tiếp 100.000₫ (Đơn Từ 300K)',
    titleEn: '100,000 VND Instant Voucher (Orders 300K+)',
    subtitleVi: 'Dùng ngay tại giỏ hàng hoặc quầy ROAR Café',
    subtitleEn: 'Apply instantly at checkout or ROAR Café bar',
    retailVnd: 100000,
    pointsCost: 420,
    totalStock: 35,
    category: 'Voucher tiền mặt',
  },
  {
    key: 'roar-tumbler-pro',
    titleVi: 'Ly Giữ Nhiệt ROAR Matte Olive 500ml',
    titleEn: 'ROAR Matte Olive Insulated Tumbler 500ml',
    subtitleVi: 'Inox 304 giữ đá 12h · Phiên bản giới hạn ROAR Club',
    subtitleEn: '304 steel 12h ice retention · ROAR Club edition',
    retailVnd: 320000,
    pointsCost: 550,
    totalStock: 12,
    category: 'Phụ kiện giới hạn',
  },
] as const;

app.get('/api/points-flash-store', (req: AuthedRequest, res) => {
  try {
    ensureFlashStoreTable();
    const countsRows = db
      .prepare('SELECT item_key, COUNT(*) as cnt FROM roar_flash_redemptions GROUP BY item_key')
      .all() as Array<{ item_key: string; cnt: number }>;
    const countMap = new Map(countsRows.map((r) => [r.item_key, Number(r.cnt || 0)]));

    const items = FLASH_STORE_CATALOG.map((item) => {
      const claimed = countMap.get(item.key) || 0;
      const remaining = Math.max(0, item.totalStock - claimed);
      return { ...item, claimed, remaining };
    });

    let availablePoints = 0;
    let myClaims: any[] = [];
    if (req.authUser?.userId) {
      const summary = getPointsSummary(req.authUser.userId);
      availablePoints = Math.max(0, Math.floor(Number(summary.available || 0)));
      myClaims = db
        .prepare(`
          SELECT id, voucher_code, item_key, item_title_vi, item_title_en, points_spent, status, created_at
          FROM roar_flash_redemptions
          WHERE user_id = ?
          ORDER BY id DESC LIMIT 20
        `)
        .all(req.authUser.userId) as any[];
    }

    res.json({ ok: true, availablePoints, items, myClaims });
  } catch {
    res.status(500).json({ error: 'Không thể tải gian hàng đổi điểm Flash lúc này.' });
  }
});

app.post('/api/points-flash-store/redeem', requireAuth, (req: AuthedRequest, res) => {
  try {
    ensureFlashStoreTable();
    const userId = req.authUser!.userId;
    const itemKey = String(req.body?.itemKey || '').trim();
    const catalogItem = FLASH_STORE_CATALOG.find((i) => i.key === itemKey);
    if (!catalogItem) {
      res.status(400).json({ error: 'Món quà đổi điểm không hợp lệ.' });
      return;
    }

    const userRow = db.prepare('SELECT id, full_name FROM users WHERE id = ?').get(userId) as
      | { id: number; full_name: string }
      | undefined;
    const userName = userRow?.full_name || 'Thành viên ROAR';
    const voucherCode = `ROAR-FL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const result = db.transaction(() => {
      const claimedRow = db
        .prepare('SELECT COUNT(*) as cnt FROM roar_flash_redemptions WHERE item_key = ?')
        .get(catalogItem.key) as { cnt: number };
      const claimedCount = Number(claimedRow?.cnt || 0);
      if (claimedCount >= catalogItem.totalStock) {
        throw Object.assign(new Error('Suất đổi điểm Flash cho món này đã hết. Hẹn bạn khung giờ tiếp theo!'), { status: 409 });
      }

      const todayUserRow = db
        .prepare(`
          SELECT COUNT(*) as cnt FROM roar_flash_redemptions
          WHERE user_id = ? AND item_key = ? AND date(created_at) = date('now')
        `)
        .get(userId, catalogItem.key) as { cnt: number };
      if (Number(todayUserRow?.cnt || 0) >= 2) {
        throw Object.assign(new Error('Mỗi thành viên đổi tối đa 2 suất/món trong cùng ngày.'), { status: 429 });
      }

      const summary = getPointsSummary(userId);
      const avail = Math.max(0, Math.floor(Number(summary.available || 0)));
      if (avail < catalogItem.pointsCost) {
        throw Object.assign(
          new Error(`Bạn cần ${catalogItem.pointsCost.toLocaleString('vi-VN')} điểm ROAR (hiện có ${avail.toLocaleString('vi-VN')} điểm).`),
          { status: 400 }
        );
      }

      db.prepare(`
        INSERT INTO points_ledger (user_id, order_id, entry_type, points, description_vi, description_en)
        VALUES (?, NULL, 'redeem', ?, ?, ?)
      `).run(
        userId,
        -catalogItem.pointsCost,
        `Đổi điểm Flash 0₫: ${catalogItem.titleVi} (${voucherCode})`,
        `Flash Points Redeem: ${catalogItem.titleEn} (${voucherCode})`
      );

      db.prepare(`
        INSERT INTO roar_flash_redemptions (voucher_code, user_id, user_name, item_key, item_title_vi, item_title_en, points_spent, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'active')
      `).run(voucherCode, userId, userName, catalogItem.key, catalogItem.titleVi, catalogItem.titleEn, catalogItem.pointsCost);

      return { availablePoints: avail - catalogItem.pointsCost, remaining: Math.max(0, catalogItem.totalStock - claimedCount - 1) };
    })();

    res.status(201).json({
      ok: true,
      voucherCode,
      itemTitleVi: catalogItem.titleVi,
      pointsSpent: catalogItem.pointsCost,
      availablePoints: result.availablePoints,
      remaining: result.remaining,
    });
  } catch (err: any) {
    const status = typeof err?.status === 'number' ? err.status : 500;
    const message = status < 500 && err?.message ? err.message : 'Không thể đổi điểm lúc này. Vui lòng thử lại sau.';
    res.status(status).json({ error: message });
  }
});

// ─── B2B Micro-Roast Co-Op Pooling API (20kg–50kg Shared Wholesale Batches) ──
const ensureRoastCoopTables = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roast_coop_batches (
      id TEXT PRIMARY KEY,
      batch_code TEXT NOT NULL,
      title_vi TEXT NOT NULL,
      title_en TEXT NOT NULL,
      origin_region TEXT NOT NULL,
      roast_profile TEXT NOT NULL,
      target_kg INTEGER NOT NULL,
      pledged_kg INTEGER NOT NULL DEFAULT 0,
      retail_price_kg_vnd INTEGER NOT NULL,
      coop_price_kg_vnd INTEGER NOT NULL,
      roast_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open'
    );
    CREATE TABLE IF NOT EXISTS roast_coop_pledges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id TEXT NOT NULL,
      pledge_code TEXT NOT NULL,
      cafe_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      kg INTEGER NOT NULL,
      roast_note TEXT NOT NULL DEFAULT 'Medium-Dark',
      grind_type TEXT NOT NULL DEFAULT 'Nguyên hạt',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const cnt = db.prepare('SELECT COUNT(*) AS cnt FROM roast_coop_batches').get() as { cnt: number };
  if ((cnt?.cnt || 0) === 0) {
    const nextWed = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const nextFri = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
    const nextMon = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const insBatch = db.prepare(`
      INSERT INTO roast_coop_batches (id, batch_code, title_vi, title_en, origin_region, roast_profile, target_kg, pledged_kg, retail_price_kg_vnd, coop_price_kg_vnd, roast_date, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')
    `);
    insBatch.run('coop-robusta-50', 'COOP-RB50', 'Fine Robusta Honey S18 Đắk Lắk (Mẻ Sỉ 50kg)', 'Dak Lak Fine Robusta Honey S18 (50kg Pool)', 'Đắk Lắk · 750m', 'Medium-Dark · Pha Máy & Phin', 50, 32, 265000, 198000, nextWed);
    insBatch.run('coop-arabica-30', 'COOP-AR30', 'Arabica Cầu Đất Washed 1,600m (Mẻ Sỉ 30kg)', 'Cau Dat Washed Arabica 1,600m (30kg Pool)', 'Lâm Đồng · 1,600m', 'Medium · Espresso & Pour-Over', 30, 19, 395000, 315000, nextFri);
    insBatch.run('coop-blend-50', 'COOP-BL50', 'Espresso Blend 70/30 Sữa Đá Quán (Mẻ Sỉ 50kg)', '70/30 Cafe Milk Espresso Blend (50kg Pool)', 'Đắk Lắk × Cầu Đất', 'Medium-Dark · Crema Dày', 50, 38, 295000, 224000, nextMon);

    const insPledge = db.prepare(`
      INSERT INTO roast_coop_pledges (batch_id, pledge_code, cafe_name, contact_phone, kg, roast_note, grind_type)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insPledge.run('coop-robusta-50', 'COOP-A12B', 'Mộc Corner Coffee Q.3', '0909***218', 15, 'Medium-Dark', 'Nguyên hạt');
    insPledge.run('coop-robusta-50', 'COOP-C44D', 'Văn Phòng TechHub Thủ Đức', '0938***704', 17, 'Medium-Dark', 'Xay Phin');
    insPledge.run('coop-arabica-30', 'COOP-E71F', 'Lumen Specialty Café', '0912***890', 12, 'Medium', 'Nguyên hạt');
    insPledge.run('coop-arabica-30', 'COOP-G82K', 'Bếp Bánh Sourdough Q.2', '0987***115', 7, 'Medium', 'Xay Espresso');
    insPledge.run('coop-blend-50', 'COOP-M90P', 'Chuỗi Xe Mang Đi Gò Vấp', '0903***442', 25, 'Medium-Dark', 'Nguyên hạt');
    insPledge.run('coop-blend-50', 'COOP-R19T', 'Kiosk Chung Cư Vinhomes', '0977***611', 13, 'Medium-Dark', 'Xay Espresso');
  }
};

// =========================================================================
// MEMBER VAULT: SAVED RECIPES (THI CÔNG THỨC) & SAVED/PLAYED GAMES ARCHIVE
// =========================================================================
let memberVaultTablesReady = false;
function ensureMemberVaultTables() {
  if (memberVaultTablesReady) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_saved_recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      source_entry_id TEXT NOT NULL,
      title TEXT NOT NULL,
      author_name TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'phin',
      product_slug TEXT NOT NULL DEFAULT 'robusta-house-blend',
      ratio TEXT NOT NULL DEFAULT '',
      ingredients TEXT NOT NULL DEFAULT '',
      steps TEXT NOT NULL DEFAULT '',
      is_own_submission INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, source_entry_id)
    );
    CREATE INDEX IF NOT EXISTS idx_user_saved_recipes_user ON user_saved_recipes(user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS user_game_saves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      game_key TEXT NOT NULL,
      game_title TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'arcade',
      current_level INTEGER NOT NULL DEFAULT 1,
      max_level INTEGER NOT NULL DEFAULT 1,
      high_score INTEGER NOT NULL DEFAULT 0,
      last_score INTEGER NOT NULL DEFAULT 0,
      play_count INTEGER NOT NULL DEFAULT 0,
      resume_path TEXT NOT NULL DEFAULT '/play',
      is_bookmarked INTEGER NOT NULL DEFAULT 0,
      saved_state_json TEXT NOT NULL DEFAULT '{}',
      last_played_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, game_key)
    );
    CREATE INDEX IF NOT EXISTS idx_user_game_saves_user ON user_game_saves(user_id, last_played_at DESC);
  `);
  memberVaultTablesReady = true;
}

function resolveGameDisplayMeta(gameKey: string): { titleVi: string; titleEn: string; category: string } {
  const fromDb = db
    .prepare('SELECT title_vi, title_en FROM game_configs WHERE game_key = ?')
    .get(gameKey) as { title_vi?: string; title_en?: string } | undefined;
  const fromDefaults = DEFAULT_GAME_CONFIGS.find((c) => c.game_key === gameKey);
  const category = String((GAME_CATEGORY_MAP as Record<string, string>)[gameKey] || 'arcade');
  return {
    titleVi: String(fromDb?.title_vi || fromDefaults?.title_vi || gameKey),
    titleEn: String(fromDb?.title_en || fromDefaults?.title_en || gameKey),
    category,
  };
}

function upsertUserGameSave(
  userId: number,
  input: {
    gameKey: string;
    gameTitle?: string;
    category?: string;
    currentLevel?: number;
    maxLevel?: number;
    highScore?: number;
    lastScore?: number;
    incrementPlay?: boolean;
    resumePath?: string;
    isBookmarked?: boolean;
    savedStateJson?: string;
  }
) {
  ensureMemberVaultTables();
  const cleanKey = String(input.gameKey || '').trim().slice(0, 80);
  if (!cleanKey) return null;
  const meta = resolveGameDisplayMeta(cleanKey);
  const existing = db
    .prepare('SELECT * FROM user_game_saves WHERE user_id = ? AND game_key = ?')
    .get(userId, cleanKey) as any;

  const title = String(input.gameTitle || existing?.game_title || meta.titleVi).trim().slice(0, 140);
  const category = String(input.category || existing?.category || meta.category).trim().slice(0, 60);
  const currentLevel = Math.max(1, Math.min(999, Math.floor(Number(input.currentLevel ?? existing?.current_level ?? 1) || 1)));
  const maxLevel = Math.max(
    currentLevel,
    Math.min(999, Math.floor(Number(input.maxLevel ?? existing?.max_level ?? 1) || 1)),
    Number(existing?.max_level || 1)
  );
  const lastScore = Math.max(0, Math.floor(Number(input.lastScore ?? input.highScore ?? existing?.last_score ?? 0) || 0));
  const highScore = Math.max(
    Number(existing?.high_score || 0),
    Math.max(0, Math.floor(Number(input.highScore ?? 0) || 0)),
    lastScore
  );
  const playCount = Math.max(
    input.incrementPlay ? 1 : 0,
    Number(existing?.play_count || 0) + (input.incrementPlay ? 1 : 0)
  );
  const resumePath =
    String(input.resumePath || existing?.resume_path || `/play?game=${encodeURIComponent(cleanKey)}`)
      .trim()
      .slice(0, 220);
  const safeResumePath = resumePath.startsWith('/') ? resumePath : `/play?game=${encodeURIComponent(cleanKey)}`;
  const isBookmarked =
    typeof input.isBookmarked === 'boolean'
      ? input.isBookmarked
        ? 1
        : 0
      : Number(existing?.is_bookmarked || 0);
  const savedStateJson = String(input.savedStateJson || existing?.saved_state_json || '{}').slice(0, 4000);
  const nowIso = new Date().toISOString();

  if (existing) {
    db.prepare(`
      UPDATE user_game_saves
      SET game_title = ?, category = ?, current_level = ?, max_level = ?, high_score = ?, last_score = ?,
          play_count = ?, resume_path = ?, is_bookmarked = ?, saved_state_json = ?,
          last_played_at = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
    `).run(
      title,
      category,
      currentLevel,
      maxLevel,
      highScore,
      lastScore,
      playCount,
      safeResumePath,
      isBookmarked,
      savedStateJson,
      nowIso,
      nowIso,
      existing.id,
      userId
    );
  } else {
    db.prepare(`
      INSERT INTO user_game_saves (
        user_id, game_key, game_title, category, current_level, max_level,
        high_score, last_score, play_count, resume_path, is_bookmarked, saved_state_json,
        last_played_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      cleanKey,
      title,
      category,
      currentLevel,
      maxLevel,
      highScore,
      lastScore,
      playCount,
      safeResumePath,
      isBookmarked,
      savedStateJson,
      nowIso,
      nowIso
    );
  }
  return db.prepare('SELECT * FROM user_game_saves WHERE user_id = ? AND game_key = ?').get(userId, cleanKey);
}

function getMergedUserSavedGames(userId: number) {
  ensureMemberVaultTables();
  const savedRows = db
    .prepare('SELECT * FROM user_game_saves WHERE user_id = ? ORDER BY last_played_at DESC, updated_at DESC')
    .all(userId) as any[];

  const legacyRows = db
    .prepare(
      `SELECT game_key, COUNT(*) as play_count, MAX(score) as high_score, MAX(created_at) as last_played_at
       FROM game_plays
       WHERE user_id = ?
       GROUP BY game_key`
    )
    .all(userId) as any[];

  const map = new Map<string, any>();
  for (const row of savedRows) {
    const meta = resolveGameDisplayMeta(row.game_key);
    map.set(row.game_key, {
      id: row.id,
      user_id: row.user_id,
      game_key: row.game_key,
      game_title: row.game_title || meta.titleVi,
      game_title_en: meta.titleEn,
      category: row.category || meta.category,
      current_level: Number(row.current_level || 1),
      max_level: Number(row.max_level || 1),
      high_score: Number(row.high_score || 0),
      last_score: Number(row.last_score || 0),
      play_count: Number(row.play_count || 0),
      resume_path: row.resume_path || `/play?game=${encodeURIComponent(row.game_key)}`,
      is_bookmarked: Boolean(row.is_bookmarked),
      last_played_at: row.last_played_at || row.updated_at,
    });
  }

  for (const leg of legacyRows) {
    const key = String(leg.game_key || '').trim();
    if (!key) continue;
    const meta = resolveGameDisplayMeta(key);
    const existing = map.get(key);
    if (existing) {
      existing.high_score = Math.max(existing.high_score, Number(leg.high_score || 0));
      existing.play_count = Math.max(existing.play_count, Number(leg.play_count || 0));
    } else {
      map.set(key, {
        id: 0,
        user_id: userId,
        game_key: key,
        game_title: meta.titleVi,
        game_title_en: meta.titleEn,
        category: meta.category,
        current_level: 1,
        max_level: 1,
        high_score: Number(leg.high_score || 0),
        last_score: Number(leg.high_score || 0),
        play_count: Number(leg.play_count || 0),
        resume_path: `/play?game=${encodeURIComponent(key)}`,
        is_bookmarked: false,
        last_played_at: leg.last_played_at || new Date().toISOString(),
      });
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    String(b.last_played_at || '').localeCompare(String(a.last_played_at || ''))
  );
}

// Game Progress Sync (used by PlayGamesPage.tsx)
app.get('/api/games/progress', requireAuth, (req: AuthedRequest, res) => {
  const games = getMergedUserSavedGames(req.authUser!.userId);
  const progressByGame: Record<string, any> = {};
  for (const g of games) {
    progressByGame[g.game_key] = {
      current_level: g.current_level,
      max_level: g.max_level,
      best_score: g.high_score,
      plays_count: g.play_count,
      last_played_at: Date.parse(String(g.last_played_at || '')) || Date.now(),
    };
  }
  res.json({
    ok: true,
    lastPlayedGame: games[0]?.game_key || null,
    progressByGame,
  });
});

app.put('/api/games/progress', requireAuth, (req: AuthedRequest, res) => {
  const gameKey = String(req.body?.gameKey || '').trim();
  if (!gameKey) {
    res.status(400).json({ error: 'Thiếu mã trò chơi (gameKey).' });
    return;
  }
  const saved = upsertUserGameSave(req.authUser!.userId, {
    gameKey,
    currentLevel: Number(req.body?.currentLevel || 1),
    maxLevel: Number(req.body?.maxLevel || 1),
    highScore: Number(req.body?.bestScore || 0),
    lastScore: Number(req.body?.bestScore || 0),
    incrementPlay: Boolean(req.body?.incrementPlay),
    resumePath: `/play?game=${encodeURIComponent(gameKey)}`,
  });
  res.json({ ok: true, game: saved });
});

// Account Saved Recipes (Thi Công Thức → Member Account)
app.get('/api/account/saved-recipes', requireAuth, (req: AuthedRequest, res) => {
  ensureMemberVaultTables();
  const rows = db
    .prepare('SELECT * FROM user_saved_recipes WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
    .all(req.authUser!.userId);
  res.json({ ok: true, recipes: rows });
});

app.post('/api/account/saved-recipes', requireAuth, (req: AuthedRequest, res) => {
  ensureMemberVaultTables();
  const userId = req.authUser!.userId;
  const title = String(req.body?.title || '').trim().slice(0, 140);
  if (title.length < 2) {
    res.status(400).json({ error: 'Tên công thức tối thiểu 2 ký tự.' });
    return;
  }
  const sourceEntryId =
    String(req.body?.sourceEntryId || req.body?.entryId || `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
      .trim()
      .slice(0, 120);
  const authorName = String(req.body?.authorName || '').trim().slice(0, 100);
  const category = String(req.body?.category || 'phin').trim().slice(0, 40);
  const productSlug = String(req.body?.productSlug || 'robusta-house-blend').trim().slice(0, 100);
  const ratio = String(req.body?.ratio || '').trim().slice(0, 140);
  const ingredients = String(req.body?.ingredients || '').trim().slice(0, 1200);
  const steps = String(req.body?.steps || '').trim().slice(0, 2400);
  const isOwnSubmission = req.body?.isOwnSubmission ? 1 : 0;
  const notes = String(req.body?.notes || '').trim().slice(0, 500);
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO user_saved_recipes (
      user_id, source_entry_id, title, author_name, category, product_slug,
      ratio, ingredients, steps, is_own_submission, notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, source_entry_id) DO UPDATE SET
      title = excluded.title,
      author_name = excluded.author_name,
      category = excluded.category,
      product_slug = excluded.product_slug,
      ratio = excluded.ratio,
      ingredients = excluded.ingredients,
      steps = excluded.steps,
      is_own_submission = MAX(user_saved_recipes.is_own_submission, excluded.is_own_submission),
      notes = excluded.notes,
      updated_at = excluded.updated_at
  `).run(
    userId,
    sourceEntryId,
    title,
    authorName,
    category,
    productSlug,
    ratio,
    ingredients,
    steps,
    isOwnSubmission,
    notes,
    nowIso,
    nowIso
  );

  const saved = db
    .prepare('SELECT * FROM user_saved_recipes WHERE user_id = ? AND source_entry_id = ?')
    .get(userId, sourceEntryId);
  res.json({ ok: true, recipe: saved });
});

app.delete('/api/account/saved-recipes/:id', requireAuth, (req: AuthedRequest, res) => {
  ensureMemberVaultTables();
  const userId = req.authUser!.userId;
  const rawParam = String(req.params.id || '').trim();
  const numericId = Number(rawParam);
  const info = Number.isInteger(numericId) && numericId > 0
    ? db.prepare('DELETE FROM user_saved_recipes WHERE (id = ? OR source_entry_id = ?) AND user_id = ?').run(numericId, rawParam, userId)
    : db.prepare('DELETE FROM user_saved_recipes WHERE source_entry_id = ? AND user_id = ?').run(rawParam, userId);
  res.json({ ok: true, deleted: info.changes > 0 });
});

// Account Saved & Played Games Archive
app.get('/api/account/saved-games', requireAuth, (req: AuthedRequest, res) => {
  const games = getMergedUserSavedGames(req.authUser!.userId);
  res.json({ ok: true, games });
});

app.post('/api/account/saved-games', requireAuth, (req: AuthedRequest, res) => {
  const gameKey = String(req.body?.gameKey || '').trim();
  if (!gameKey) {
    res.status(400).json({ error: 'Thiếu mã trò chơi (gameKey).' });
    return;
  }
  const saved = upsertUserGameSave(req.authUser!.userId, {
    gameKey,
    gameTitle: req.body?.gameTitle ? String(req.body.gameTitle) : undefined,
    category: req.body?.category ? String(req.body.category) : undefined,
    currentLevel: req.body?.currentLevel !== undefined ? Number(req.body.currentLevel) : undefined,
    maxLevel: req.body?.maxLevel !== undefined ? Number(req.body.maxLevel) : undefined,
    highScore: req.body?.highScore !== undefined ? Number(req.body.highScore) : undefined,
    lastScore: req.body?.lastScore !== undefined ? Number(req.body.lastScore) : undefined,
    incrementPlay: Boolean(req.body?.incrementPlay),
    resumePath: req.body?.resumePath ? String(req.body.resumePath) : `/play?game=${encodeURIComponent(gameKey)}`,
    isBookmarked: typeof req.body?.isBookmarked === 'boolean' ? req.body.isBookmarked : undefined,
  });
  res.json({ ok: true, game: saved });
});

app.delete('/api/account/saved-games/:gameKey', requireAuth, (req: AuthedRequest, res) => {
  ensureMemberVaultTables();
  const gameKey = String(req.params.gameKey || '').trim();
  const info = db
    .prepare('DELETE FROM user_game_saves WHERE user_id = ? AND game_key = ?')
    .run(req.authUser!.userId, gameKey);
  res.json({ ok: true, deleted: info.changes > 0 });
});

// Admin CMS: Member Activity Drawer (Saved Recipes & Played Games per member)
app.get('/api/admin/users/:id/activity', requirePermission('customers'), (req: AuthedRequest, res) => {
  ensureMemberVaultTables();
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'ID thành viên không hợp lệ.' });
    return;
  }
  const member = db
    .prepare('SELECT id, full_name, email, phone, member_code, role, admin_role, tier, wallet_balance_vnd, created_at FROM users WHERE id = ?')
    .get(targetId) as any;
  if (!member) {
    res.status(404).json({ error: 'Không tìm thấy thành viên.' });
    return;
  }
  const savedRecipes = db
    .prepare('SELECT * FROM user_saved_recipes WHERE user_id = ? ORDER BY updated_at DESC, id DESC')
    .all(targetId);
  const savedGames = getMergedUserSavedGames(targetId);
  res.json({ ok: true, member, savedRecipes, savedGames });
});

// Admin CMS: Global Searchable Member Hub (All saved recipes + played games across members)
app.get('/api/admin/member-hub', requirePermission('customers'), (_req: AuthedRequest, res) => {
  ensureMemberVaultTables();
  const recipes = db
    .prepare(`
      SELECT r.*, u.full_name as member_name, u.email as member_email, u.member_code
      FROM user_saved_recipes r
      JOIN users u ON u.id = r.user_id
      ORDER BY r.updated_at DESC, r.id DESC
      LIMIT 300
    `)
    .all();

  const savedGameRows = db
    .prepare(`
      SELECT g.*, u.full_name as member_name, u.email as member_email, u.member_code
      FROM user_game_saves g
      JOIN users u ON u.id = g.user_id
      ORDER BY g.last_played_at DESC, g.updated_at DESC
      LIMIT 400
    `)
    .all() as any[];

  const legacyGameRows = db
    .prepare(`
      SELECT gp.user_id, gp.game_key, COUNT(*) as play_count, MAX(gp.score) as high_score,
             MAX(gp.created_at) as last_played_at,
             u.full_name as member_name, u.email as member_email, u.member_code
      FROM game_plays gp
      JOIN users u ON u.id = gp.user_id
      GROUP BY gp.user_id, gp.game_key
      ORDER BY last_played_at DESC
      LIMIT 400
    `)
    .all() as any[];

  const gameMap = new Map<string, any>();
  for (const row of savedGameRows) {
    const meta = resolveGameDisplayMeta(row.game_key);
    gameMap.set(`${row.user_id}:${row.game_key}`, {
      ...row,
      game_title: row.game_title || meta.titleVi,
      game_title_en: meta.titleEn,
      category: row.category || meta.category,
      is_bookmarked: Boolean(row.is_bookmarked),
      resume_path: row.resume_path || `/play?game=${encodeURIComponent(row.game_key)}`,
    });
  }
  for (const leg of legacyGameRows) {
    const k = `${leg.user_id}:${leg.game_key}`;
    const meta = resolveGameDisplayMeta(leg.game_key);
    const ex = gameMap.get(k);
    if (ex) {
      ex.high_score = Math.max(Number(ex.high_score || 0), Number(leg.high_score || 0));
      ex.play_count = Math.max(Number(ex.play_count || 0), Number(leg.play_count || 0));
    } else {
      gameMap.set(k, {
        id: 0,
        user_id: leg.user_id,
        member_name: leg.member_name,
        member_email: leg.member_email,
        member_code: leg.member_code,
        game_key: leg.game_key,
        game_title: meta.titleVi,
        game_title_en: meta.titleEn,
        category: meta.category,
        current_level: 1,
        max_level: 1,
        high_score: Number(leg.high_score || 0),
        last_score: Number(leg.high_score || 0),
        play_count: Number(leg.play_count || 0),
        resume_path: `/play?game=${encodeURIComponent(leg.game_key)}`,
        is_bookmarked: false,
        last_played_at: leg.last_played_at,
      });
    }
  }

  const games = Array.from(gameMap.values()).sort((a, b) =>
    String(b.last_played_at || '').localeCompare(String(a.last_played_at || ''))
  );

  res.json({ ok: true, recipes, games });
});

app.get('/api/b2b/roast-coop', (_req, res) => {
  try {
    ensureRoastCoopTables();
    const batches = db.prepare('SELECT * FROM roast_coop_batches ORDER BY rowid ASC').all() as any[];
    const pledges = db
      .prepare('SELECT * FROM roast_coop_pledges ORDER BY id DESC LIMIT 40')
      .all() as any[];
    res.json({
      ok: true,
      batches: batches.map((b) => {
        const batchPledges = pledges.filter((p) => p.batch_id === b.id).slice(0, 6);
        const remainingKg = Math.max(0, Number(b.target_kg) - Number(b.pledged_kg));
        return {
          id: b.id,
          batchCode: b.batch_code,
          titleVi: b.title_vi,
          titleEn: b.title_en,
          originRegion: b.origin_region,
          roastProfile: b.roast_profile,
          targetKg: Number(b.target_kg),
          pledgedKg: Number(b.pledged_kg),
          remainingKg,
          fillPct: Math.min(100, Math.round((Number(b.pledged_kg) / Math.max(1, Number(b.target_kg))) * 100)),
          retailPriceKgVnd: Number(b.retail_price_kg_vnd),
          coopPriceKgVnd: Number(b.coop_price_kg_vnd),
          roastDate: b.roast_date,
          status: remainingKg === 0 ? 'locked' : b.status,
          participants: batchPledges.map((p) => ({
            pledgeCode: p.pledge_code,
            cafeName: p.cafe_name,
            kg: Number(p.kg),
            grindType: p.grind_type,
            createdAt: String(p.created_at || '').slice(0, 10),
          })),
        };
      }),
    });
  } catch {
    res.status(500).json({ error: 'Không thể tải danh sách mẻ rang ghép sỉ.' });
  }
});

app.post('/api/b2b/roast-coop/:id/pledge', (req, res) => {
  try {
    ensureRoastCoopTables();
    const batchId = String(req.params.id || '').trim();
    const cafeName = String(req.body?.cafeName || '').trim().slice(0, 80);
    const contactPhone = String(req.body?.contactPhone || '').trim().slice(0, 24);
    const kg = Math.round(Number(req.body?.kg || 0));
    const roastNote = String(req.body?.roastNote || 'Medium-Dark').trim().slice(0, 40);
    const grindType = String(req.body?.grindType || 'Nguyên hạt').trim().slice(0, 40);

    if (cafeName.length < 2 || contactPhone.length < 8) {
      res.status(400).json({ error: 'Nhập tên quán / văn phòng và số điện thoại liên hệ hợp lệ.' });
      return;
    }
    if (!Number.isFinite(kg) || kg < 2 || kg > 25) {
      res.status(400).json({ error: 'Mức góp mẻ rang từ 2kg đến 25kg mỗi suất.' });
      return;
    }

    const pledgeCode = `COOP-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const result = db.transaction(() => {
      const batch = db.prepare('SELECT * FROM roast_coop_batches WHERE id = ?').get(batchId) as any;
      if (!batch) throw Object.assign(new Error('Không tìm thấy mẻ rang ghép sỉ này.'), { status: 404 });
      const remaining = Math.max(0, Number(batch.target_kg) - Number(batch.pledged_kg));
      if (remaining <= 0) throw Object.assign(new Error('Mẻ rang này đã đủ kg và khóa sổ rang!'), { status: 409 });
      if (kg > remaining) throw Object.assign(new Error(`Mẻ này chỉ còn trống ${remaining}kg. Vui lòng chọn ≤ ${remaining}kg.`), { status: 400 });

      db.prepare('UPDATE roast_coop_batches SET pledged_kg = pledged_kg + ? WHERE id = ?').run(kg, batchId);
      db.prepare(`
        INSERT INTO roast_coop_pledges (batch_id, pledge_code, cafe_name, contact_phone, kg, roast_note, grind_type)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(batchId, pledgeCode, cafeName, contactPhone, kg, roastNote, grindType);

      const totalVnd = kg * Number(batch.coop_price_kg_vnd);
      const savedVnd = kg * Math.max(0, Number(batch.retail_price_kg_vnd) - Number(batch.coop_price_kg_vnd));
      return {
        pledgeCode,
        batchTitle: batch.title_vi,
        roastDate: batch.roast_date,
        kg,
        totalVnd,
        savedVnd,
      };
    })();

    res.status(201).json({ ok: true, pledge: result });
  } catch (err: any) {
    res.status(err?.status || 500).json({ error: err?.message || 'Không thể đăng ký góp mẻ rang lúc này.' });
  }
});

app.post('/api/games/referral-boost', (req: AuthedRequest, res) => {
  const code = String(req.body?.referralCode || '').trim().toUpperCase();
  if (!code || code.length < 4) {
    res.status(400).json({ error: 'Vui lòng nhập mã giới thiệu hợp lệ.' });
    return;
  }

  const referrer = findReferrerByCode(code);
  if (!referrer) {
    res.status(404).json({ error: 'Không tìm thấy mã giới thiệu này trên hệ thống ROAR.' });
    return;
  }

  const userId = req.authUser?.userId;
  if (!userId) {
    res.json({
      ok: true,
      voucherCode: 'ROARREF50K',
      message: `Mã ${referrer.referral_code} hợp lệ! Đăng ký hoặc đặt đơn đầu tiên để dùng Voucher giảm 50.000₫ (ROARREF50K).`,
    });
    return;
  }

  if (referrer.id === userId) {
    res.status(400).json({ error: 'Bạn không thể tự áp dụng mã giới thiệu của chính mình.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM referrals WHERE referee_user_id = ?')
    .get(userId) as { id: number } | undefined;

  if (existing) {
    res.status(400).json({ error: 'Tài khoản của bạn đã từng áp dụng mã giới thiệu trước đó rồi nhé!' });
    return;
  }

  const me = db.prepare('SELECT email, full_name, phone FROM users WHERE id = ?').get(userId) as
    | { email: string; full_name: string; phone: string }
    | undefined;
  if (
    me &&
    ((me.email && String(me.email).trim().toLowerCase() === String(referrer.email || '').trim().toLowerCase()) ||
      (me.phone &&
        String(me.phone).trim().replace(/\s+/g, '').length >= 8 &&
        String(me.phone).trim().replace(/\s+/g, '') === String(referrer.phone || '').trim().replace(/\s+/g, '')))
  ) {
    res.status(400).json({ error: 'Hệ thống chống gian lận không cho phép tự giới thiệu cùng thông tin tài khoản.' });
    return;
  }

  const { referrerBonusPts, refereeBonusPts } = db.transaction(() => {
    const out = linkNewUserReferral({
      referrer,
      refereeUserId: userId,
      refereeEmail: me?.email || '',
      refereeName: me?.full_name || me?.email || 'Thành viên ROAR',
      refereePhone: me?.phone || '',
      sourceNoteVi: `Quà kết nối mã giới thiệu ${referrer.referral_code} từ ${referrer.full_name}`,
      sourceNoteEn: `Referral code welcome bonus (${referrer.referral_code}) from ${referrer.full_name}`,
    });

    createUserNotification(userId, {
      titleVi: `Kết nối mã giới thiệu ${referrer.referral_code} (+${out.refereeBonusPts} điểm)!`,
      titleEn: `Referral Code ${referrer.referral_code} Linked (+${out.refereeBonusPts} pts)!`,
      messageVi: `Bạn vừa nhận +${out.refereeBonusPts} điểm ROAR & mở khóa mã ưu đãi ROARREF50K giảm 50.000₫ cho đơn hàng đầu tiên.`,
      messageEn: `You earned +${out.refereeBonusPts} ROAR points & unlocked ROARREF50K (50,000 VND OFF first order).`,
      category: 'loyalty',
      linkUrl: '/account?tab=rewards',
    });

    return out;
  })();

  scheduleSnapshotSync(db);
  res.json({
    ok: true,
    voucherCode: 'ROARREF50K',
    bonusPoints: refereeBonusPts,
    referrerBonusPoints: referrerBonusPts,
    message: `Kết nối thành công với mã ${referrer.referral_code}! Bạn nhận +${refereeBonusPts} điểm ROAR, người mời nhận +${referrerBonusPts} điểm & mở khóa Voucher ROARREF50K (-50.000₫).`,
  });
});

app.get('/api/admin/referrals', requirePermission('customers', 'promotions'), (_req, res) => {
  const rows = db
    .prepare(`
      SELECT r.*,
             u1.full_name AS referrer_name, u1.email AS referrer_email, u1.member_code AS referrer_member_code,
             COALESCE(u2.full_name, r.referee_email) AS referee_name,
             COALESCE(u2.member_code, '') AS referee_member_code,
             u3.member_code AS parent_f2_member_code, u3.full_name AS parent_f2_name
      FROM referrals r
      JOIN users u1 ON u1.id = r.referrer_user_id
      LEFT JOIN users u2 ON u2.id = r.referee_user_id
      LEFT JOIN users u3 ON u3.id = r.parent_f2_user_id
      ORDER BY r.id DESC
      LIMIT 200
    `)
    .all() as any[];

  const policy = getReferralPolicyFromDb();
  const stats = {
    totalLinks: rows.length,
    activeLinks: rows.filter((r) => r.status === 'active' || r.status === 'rewarded').length,
    f2ChainLinks: rows.filter((r) => Boolean(r.parent_f2_user_id)).length,
    totalF1Points: rows.reduce((s, r) => s + Number(r.f1_commission_points || 0), 0),
    totalF2Points: rows.reduce((s, r) => s + Number(r.f2_commission_points || 0), 0),
    totalReferralGmv: rows.reduce((s, r) => s + Number(r.total_spend_vnd || 0), 0),
  };

  res.json({ referrals: rows, policy, stats });
});

app.patch('/api/admin/referrals/:id', requirePermission('customers', 'promotions'), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').trim();
  if (!['registered', 'active', 'rewarded', 'flagged'].includes(status)) {
    res.status(400).json({ error: 'Trạng thái liên kết giới thiệu không hợp lệ.' });
    return;
  }
  const existing = db.prepare('SELECT id, status FROM referrals WHERE id = ?').get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Không tìm thấy liên kết giới thiệu.' });
    return;
  }
  db.prepare('UPDATE referrals SET status = ? WHERE id = ?').run(status, id);
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_REFERRAL_STATUS', 'referrals', id, {
    prevStatus: existing.status,
    nextStatus: status,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true, id, status });
});

app.get('/api/admin/referral-policy', requirePermission('customers', 'promotions', 'settings'), (_req, res) => {
  res.json({ policy: getReferralPolicyFromDb() });
});

app.patch('/api/admin/referral-policy', requirePermission('customers', 'promotions', 'settings'), (req: AuthedRequest, res) => {
  const saved = saveReferralPolicyToDb(req.body || {});
  logAudit(req.authUser!.userId, req.authUser!.email, 'UPDATE_REFERRAL_POLICY', 'site_settings', 0, {
    f1Brackets: saved.f1Brackets,
    f2Brackets: saved.f2Brackets,
    signupBonusReferrerPts: saved.signupBonusReferrerPts,
    signupBonusRefereePts: saved.signupBonusRefereePts,
  });
  scheduleSnapshotSync(db);
  res.json({ ok: true, policy: saved });
});

app.get('/api/admin/points-ledger', requirePermission('customers', 'promotions', 'orders'), (req, res) => {
  const sourceFilter = String(req.query.source || 'all').trim();
  const q = String(req.query.q || '').trim().toLowerCase();

  const rawRows = db
    .prepare(`
      SELECT pl.*, u.full_name AS user_name, u.email AS user_email, u.member_code, o.order_number
      FROM points_ledger pl
      JOIN users u ON u.id = pl.user_id
      LEFT JOIN orders o ON o.id = pl.order_id
      ORDER BY pl.id DESC
      LIMIT 300
    `)
    .all() as any[];

  const policy = getReferralPolicyFromDb();
  const enrichedAll = rawRows.map((r) => {
    const inferredSource = inferPointsLedgerSource(r);
    const signedPts =
      r.entry_type === 'redeem' || r.entry_type === 'reverse' || r.entry_type === 'expire'
        ? -Math.abs(Number(r.points || 0))
        : Number(r.points || 0);
    return {
      ...r,
      source: inferredSource,
      points: signedPts,
      vnd_equivalent: Math.abs(signedPts) * (policy.vndPerPoint || 100),
    };
  });

  const filtered = enrichedAll.filter((r) => {
    if (sourceFilter && sourceFilter !== 'all' && r.source !== sourceFilter) return false;
    if (q) {
      const hay = `${r.user_name || ''} ${r.user_email || ''} ${r.member_code || ''} ${r.order_number || ''} ${r.description_vi || ''} ${r.description_en || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const summary = {
    totalEarned: enrichedAll.filter((r) => r.points > 0).reduce((s, r) => s + r.points, 0),
    totalRedeemed: enrichedAll.filter((r) => r.points < 0).reduce((s, r) => s + Math.abs(r.points), 0),
    totalF1F2: enrichedAll
      .filter((r) => r.source === 'referral_f1' || r.source === 'referral_f2' || r.source === 'referral_signup')
      .reduce((s, r) => s + Math.max(0, r.points), 0),
    totalGamesAndCheckin: enrichedAll
      .filter((r) => r.source === 'game_reward' || r.source === 'daily_checkin')
      .reduce((s, r) => s + Math.max(0, r.points), 0),
  };

  const memberRows = db
    .prepare('SELECT id, full_name, email, member_code, tier FROM users ORDER BY id DESC LIMIT 120')
    .all() as any[];
  const members = memberRows.map((m) => ({
    ...m,
    points: getPointsSummary(m.id).available,
  }));

  res.json({ ledger: filtered.slice(0, 200), summary, members });
});

app.post('/api/admin/points-ledger/adjust', requirePermission('customers', 'promotions'), (req: AuthedRequest, res) => {
  const userId = Number(req.body?.userId || 0);
  const points = Math.round(Number(req.body?.points || 0));
  const source = String(req.body?.source || 'admin_adjust').trim().slice(0, 40) || 'admin_adjust';
  const description = String(req.body?.description || '').trim().slice(0, 240);

  if (!userId || !Number.isFinite(points) || points === 0) {
    res.status(400).json({ error: 'Vui lòng chọn thành viên và nhập số điểm khác 0.' });
    return;
  }
  const target = db.prepare('SELECT id, full_name, email FROM users WHERE id = ?').get(userId) as any;
  if (!target) {
    res.status(404).json({ error: 'Không tìm thấy thành viên.' });
    return;
  }

  const policy = getReferralPolicyFromDb();
  const expDays = Math.max(30, Math.round(Number(policy.pointExpiryDays || 90)));

  const newBalance = db.transaction(() => {
    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en, expires_at)
      VALUES (?, NULL, 'admin_adjustment', ?, ?, ?, ?, datetime('now', ?))
    `).run(
      userId,
      points,
      source,
      description || `Admin điều chỉnh ${points > 0 ? `+${points}` : points} điểm ROAR`,
      description || `Admin adjusted ${points > 0 ? `+${points}` : points} ROAR points`,
      `+${expDays} days`
    );

    createUserNotification(userId, {
      category: 'loyalty',
      titleVi: `Sổ Điểm ROAR cập nhật (${points > 0 ? `+${points}` : points} điểm)`,
      titleEn: `ROAR Points Updated (${points > 0 ? `+${points}` : points} pts)`,
      messageVi: description || `Quản trị viên đã cập nhật ${points > 0 ? `+${points}` : points} điểm vào tài khoản thành viên của bạn.`,
      messageEn: description || `An administrator adjusted your balance by ${points > 0 ? `+${points}` : points} ROAR points.`,
      linkUrl: '/account?tab=rewards',
    });

    logAudit(req.authUser!.userId, req.authUser!.email, 'ADMIN_POINTS_LEDGER_ADJUST', 'points_ledger', userId, {
      points,
      source,
      description,
    });

    syncUserTierInDb(userId);
    return getPointsSummary(userId).available;
  })();

  scheduleSnapshotSync(db);
  res.json({ ok: true, userId, points, newBalance });
});

// ---------- INTERACTIVE GIFT UNBOXING (MỞ QUÀ TẶNG TƯƠNG TÁC) ----------
app.post('/api/gifts/unboxing', (req: AuthedRequest, res) => {
  const { senderName, recipientName, message, cardTheme, voucherCode, giftSummaryVi, giftSummaryEn, productSlugs, audioMood } = req.body || {};
  const cleanRecipient = String(recipientName || '').trim().slice(0, 80);
  const cleanSender = String(senderName || '').trim().slice(0, 80) || 'Người bạn từ ROAR COFFEE';
  const cleanMsg = String(message || '').trim().slice(0, 500);
  if (!cleanRecipient || cleanMsg.length < 3) {
    res.status(400).json({ error: 'Vui lòng nhập tên người nhận và lời chúc.' });
    return;
  }
  const theme = ['gold', 'emerald', 'cream'].includes(String(cardTheme)) ? String(cardTheme) : 'gold';
  const mood = ['cafe', 'rain', 'lofi'].includes(String(audioMood)) ? String(audioMood) : 'cafe';
  const slugs = Array.isArray(productSlugs) ? productSlugs.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 4) : [];
  const token = `roar-gift-${crypto.randomBytes(6).toString('hex')}`;

  db.prepare(`
    INSERT INTO gift_unboxings (
      gift_token, sender_user_id, sender_name, recipient_name, message, card_theme,
      voucher_code, gift_summary_vi, gift_summary_en, product_slugs_json, audio_mood
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    token,
    req.authUser?.userId || null,
    cleanSender,
    cleanRecipient,
    cleanMsg,
    theme,
    String(voucherCode || 'ROARCOMBO12').trim().toUpperCase().slice(0, 32),
    String(giftSummaryVi || 'Combo Quà Tặng ROAR COFFEE Đặc Sản').trim().slice(0, 160),
    String(giftSummaryEn || 'ROAR COFFEE Specialty Gift Set').trim().slice(0, 160),
    JSON.stringify(slugs),
    mood
  );

  res.status(201).json({
    ok: true,
    giftToken: token,
    sharePath: `/gift/${token}`,
  });
});

app.get('/api/gifts/unboxing/:token', (req, res) => {
  const token = String(req.params.token || '').trim();
  const row = db.prepare('SELECT * FROM gift_unboxings WHERE gift_token = ?').get(token) as any;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy thiệp quà tặng này.' });
    return;
  }
  db.prepare(`
    UPDATE gift_unboxings
    SET opened_count = opened_count + 1,
        first_opened_at = COALESCE(first_opened_at, datetime('now'))
    WHERE id = ?
  `).run(row.id);

  let slugs: string[] = [];
  try {
    slugs = JSON.parse(row.product_slugs_json || '[]');
  } catch {
    slugs = [];
  }
  const products = slugs.length
    ? (db
        .prepare(`SELECT id, slug, sku, name_vi, name_en, subtitle_vi, subtitle_en, price_vnd, price_usd, image_key, variants_json FROM products WHERE slug IN (${slugs.map(() => '?').join(',')})`)
        .all(...slugs) as any[]
      ).map((p) => ({
        ...p,
        variants: JSON.parse(p.variants_json || '[]'),
      }))
    : [];

  res.json({
    gift: {
      giftToken: row.gift_token,
      senderName: row.sender_name,
      recipientName: row.recipient_name,
      message: row.message,
      cardTheme: row.card_theme,
      voucherCode: row.voucher_code,
      giftSummaryVi: row.gift_summary_vi,
      giftSummaryEn: row.gift_summary_en,
      audioMood: row.audio_mood,
      openedCount: Number(row.opened_count || 0) + 1,
      claimedAt: row.claimed_at,
      createdAt: row.created_at,
      products,
    },
  });
});

app.post('/api/gifts/unboxing/:token/claim', (req, res) => {
  const token = String(req.params.token || '').trim();
  const row = db.prepare('SELECT id, voucher_code FROM gift_unboxings WHERE gift_token = ?').get(token) as any;
  if (!row) {
    res.status(404).json({ error: 'Gift not found' });
    return;
  }
  db.prepare("UPDATE gift_unboxings SET claimed_at = COALESCE(claimed_at, datetime('now')) WHERE id = ?").run(row.id);
  res.json({ ok: true, voucherCode: row.voucher_code || 'ROARCOMBO12' });
});

app.get('/api/admin/gifts/unboxings', requirePermission('promotions'), (_req, res) => {
  const legacyRows = (
    db.prepare('SELECT * FROM gift_unboxings ORDER BY id DESC LIMIT 100').all() as any[]
  ).map((r) => ({
    ...r,
    source: 'legacy',
    status: r.claimed_at ? 'claimed' : 'active',
    card_title: r.gift_summary_vi || 'Thiệp Mở Quà Sáp Vàng',
    seal_broken_count: r.opened_count || 0,
  }));

  let v2Rows: any[] = [];
  try {
    v2Rows = (
      db
        .prepare(
          `SELECT id, gift_id, sender_name, recipient_name, card_title, message, voucher_code,
                  occasion_code, seal_code, seal_finish, status, opened_count, seal_broken_count,
                  claimed_at, created_at
           FROM gift_cards_v2
           WHERE status != 'archived'
           ORDER BY id DESC LIMIT 150`
        )
        .all() as any[]
    ).map((r) => ({
      id: `v2-${r.id}`,
      gift_token: r.gift_id,
      sender_name: r.sender_name || 'ROAR COFFEE',
      recipient_name: r.recipient_name || 'Người nhận',
      card_title: r.card_title || 'Thiệp Mở Quà Sáp Vàng',
      message: r.message || '',
      voucher_code: r.voucher_code || '—',
      occasion_code: r.occasion_code || '',
      seal_code: r.seal_code || '',
      seal_finish: r.seal_finish || '',
      status: r.status || 'active',
      opened_count: r.opened_count || 0,
      seal_broken_count: r.seal_broken_count || 0,
      claimed_at: r.claimed_at || null,
      created_at: r.created_at || '',
      source: 'v2',
    }));
  } catch {
    v2Rows = [];
  }

  const seenTokens = new Set<string>();
  const merged = [...v2Rows, ...legacyRows]
    .filter((item) => {
      const key = String(item.gift_token || item.id);
      if (seenTokens.has(key)) return false;
      seenTokens.add(key);
      return true;
    })
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, 150);

  res.json({ gifts: merged });
});

registerMarketPricesRoutes(app, db, { isProd: IS_PROD, requirePermission });
registerVisitAnalyticsRoutes(app, db);
registerBaristaLensRoutes(app, db);
registerRecoveryEngineRoutes({
  app,
  db,
  requireOrdersPermission: requirePermission('orders'),
  logAudit,
});
logisticsZnsCtrl = registerLogisticsZnsRoutes({
  app,
  db,
  requireOrdersPermission: requirePermission('orders'),
  logAudit,
});
registerMultiBranchRoutes({
  app,
  db,
  requireAuth,
  logAudit,
});
registerRoarCafeChainRoutes({
  app,
  db,
  requireAuth,
  requireOrdersPermission: requirePermission('orders'),
  logAudit,
});
registerGrowthExpansionRoutes({
  app,
  db,
  requireOrdersPermission: requirePermission('orders'),
  getLogisticsZnsCtrl: () => logisticsZnsCtrl,
  logAudit,
});
registerEcosystemExpansionRoutes({
  app,
  db,
  requireOrdersPermission: requirePermission('orders'),
  logAudit,
});
registerViralEngagementRoutes(app, db, {
  requireAuth,
  getVietnamDateStr,
  getPointsSummary,
  syncUserTierInDb,
  createUserNotification,
});
registerAffiliateRoutes(app, db, {
  requireAuth,
  createUserNotification,
});
registerRoarEnterpriseRoutes(app, db, {
  requirePermission,
});
registerRoarProSuiteRoutes(app, db, {
  requireAuth,
  requirePermission,
});
registerRoarSpecialtySuiteRoutes(app, db, {
  requireAuth,
  requirePermission,
});
registerOpsPosRoutes(app, db, {
  requirePermission,
  getPointsSummary,
  syncUserTierInDb,
  createUserNotification,
  scheduleSnapshotSync,
});
registerCommunityRoutes(app, db, {
  requireAuth,
  createUserNotification,
  scheduleSnapshotSync,
});
registerEcosystemNewRoutes(app, db, {
  requireAuth,
  requirePermission,
  createUserNotification,
});
registerCommunityCommerceRoutes({
  app,
  db,
  requireAuth,
  createUserNotification,
  scheduleSnapshotSync,
});
registerEngagementRoutes(app, db, {
  requireAuth,
  createUserNotification,
  scheduleSnapshotSync,
});
registerRoarGiftRoutes(app, db, {
  requireAuth,
  requirePermission,
});
registerSocialFlowRoutes(app, db, {
  requirePermission,
  logAudit,
  scheduleSnapshotSync,
});

// ---------- DAILY QUESTS & 6-SLOT COFFEE STAMP PASSPORT ----------
const DAILY_QUEST_CATALOG = [
  {
    key: 'play_game',
    points: 10,
    titleVi: 'Chơi 1 ván game tại ROAR Play & Win',
    titleEn: 'Play 1 round at ROAR Play & Win',
    descVi: 'Trải nghiệm bất kỳ trò chơi nào trong 79 game ROAR để nhận điểm & dấu hộ chiếu.',
    descEn: 'Enjoy any of our 79 ROAR games to earn points & a passport stamp.',
    ctaPath: '/play',
  },
  {
    key: 'explore_nuts',
    points: 10,
    titleVi: 'Khám phá Hạt, Đồ ăn nhẹ & Cacao',
    titleEn: 'Explore Nuts, Snacks & Cacao',
    descVi: 'Ghé gian hàng Hạt điều, Mắc ca, Granola & Cacao nguyên chất Tây Nguyên.',
    descEn: 'Browse roasted cashews, macadamias, granola & pure highland cacao.',
    ctaPath: '/coffee/hat-do-an-nhe-cacao',
  },
  {
    key: 'build_combo',
    points: 10,
    titleVi: 'Phối 1 Combo Quà Tặng Tiết Kiệm',
    titleEn: 'Explore Combo & Gift Box Builder',
    descVi: 'Thử ghép cặp Cà phê × Hạt & tạo Thiệp điện tử miễn phí.',
    descEn: 'Pair Coffee × Nuts & preview a custom Digital Greeting Card.',
    ctaPath: '/combo-tiet-kiem',
  },
  {
    key: 'share_roar',
    points: 10,
    titleVi: 'Chia sẻ ROAR COFFEE® hoặc Phòng Đấu QR',
    titleEn: 'Share ROAR COFFEE® or Live Cafe Arena',
    descVi: 'Sao chép link mời bạn bè thưởng thức cà phê & thi đấu bảng xếp hạng.',
    descEn: 'Copy a share link to invite friends to ROAR Coffee & Live Arena.',
    ctaPath: '/cafe-arena',
  },
] as const;

const ALLOWED_QUEST_KEYS = new Set<string>(DAILY_QUEST_CATALOG.map((q) => q.key));

function ensurePassportState(userId: number) {
  db.prepare(`
    INSERT OR IGNORE INTO quest_passport_state (user_id, stamps, cycle_count, mid_claimed_cycle, last_voucher_code)
    VALUES (?, 0, 0, 0, '')
  `).run(userId);
  return db.prepare('SELECT * FROM quest_passport_state WHERE user_id = ?').get(userId) as {
    user_id: number;
    stamps: number;
    cycle_count: number;
    mid_claimed_cycle: number;
    last_voucher_code: string;
    updated_at: string;
  };
}

app.get('/api/quests/status', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const today = getVietnamDateStr();
  const doneRows = db
    .prepare('SELECT quest_key, points_awarded, created_at FROM daily_quest_completions WHERE user_id = ? AND quest_date = ?')
    .all(userId, today) as Array<{ quest_key: string; points_awarded: number; created_at: string }>;
  const doneSet = new Set(doneRows.map((r) => r.quest_key));
  const passport = ensurePassportState(userId);
  const currentCycle = Number(passport.cycle_count || 0) + 1;

  res.json({
    ok: true,
    today,
    quests: DAILY_QUEST_CATALOG.map((q) => ({
      ...q,
      completed: doneSet.has(q.key),
    })),
    completedToday: doneSet.size,
    totalQuests: DAILY_QUEST_CATALOG.length,
    passport: {
      stamps: Number(passport.stamps || 0),
      maxStamps: 6,
      cycleCount: Number(passport.cycle_count || 0),
      canClaimMid: Number(passport.stamps || 0) >= 3 && Number(passport.mid_claimed_cycle || 0) < currentCycle,
      midClaimedThisCycle: Number(passport.mid_claimed_cycle || 0) >= currentCycle,
      canClaimFull: Number(passport.stamps || 0) >= 6,
      lastVoucherCode: passport.last_voucher_code || '',
    },
  });
});

app.post('/api/quests/complete', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const questKey = String(req.body?.questKey || '').trim();
  if (!ALLOWED_QUEST_KEYS.has(questKey)) {
    res.status(400).json({ error: 'Nhiệm vụ không hợp lệ.' });
    return;
  }
  const quest = DAILY_QUEST_CATALOG.find((q) => q.key === questKey)!;
  const today = getVietnamDateStr();

  const txResult = db.transaction(() => {
    const ins = db
      .prepare(`
        INSERT OR IGNORE INTO daily_quest_completions (user_id, quest_date, quest_key, points_awarded)
        VALUES (?, ?, ?, ?)
      `)
      .run(userId, today, questKey, quest.points);

    if (ins.changes === 0) {
      const passport = ensurePassportState(userId);
      return { alreadyCompleted: true, stamps: Number(passport.stamps || 0), pointsAwarded: 0 };
    }

    ensurePassportState(userId);
    db.prepare(`
      UPDATE quest_passport_state
      SET stamps = stamps + 1, updated_at = datetime('now')
      WHERE user_id = ?
    `).run(userId);

    db.prepare(`
      INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en, expires_at)
      VALUES (?, 'earn_available', ?, ?, ?, datetime('now', '+365 days'))
    `).run(
      userId,
      quest.points,
      `Nhiệm vụ ngày ROAR: ${quest.titleVi} (+${quest.points} điểm & +1 dấu hộ chiếu)`,
      `ROAR Daily Quest: ${quest.titleEn} (+${quest.points} pts & +1 stamp)`
    );
    syncUserTierInDb(userId);
    const updatedPassport = ensurePassportState(userId);
    return { alreadyCompleted: false, stamps: Number(updatedPassport.stamps || 0), pointsAwarded: quest.points };
  })();

  res.json({ ok: true, ...txResult });
});

app.post('/api/quests/claim-passport', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const tier = String(req.body?.tier || '').trim();
  if (tier !== 'mid' && tier !== 'full') {
    res.status(400).json({ error: 'Mốc đổi thưởng hộ chiếu không hợp lệ.' });
    return;
  }

  try {
    const out = db.transaction(() => {
      const passport = ensurePassportState(userId);
      const currentCycle = Number(passport.cycle_count || 0) + 1;

      if (tier === 'mid') {
        if (Number(passport.stamps || 0) < 3) {
          throw new Error('Bạn cần đủ ít nhất 3 con dấu để nhận thưởng mốc 3/6.');
        }
        if (Number(passport.mid_claimed_cycle || 0) >= currentCycle) {
          throw new Error('Bạn đã nhận thưởng mốc 3/6 của chu kỳ hộ chiếu này rồi.');
        }
        db.prepare(`
          UPDATE quest_passport_state
          SET mid_claimed_cycle = ?, updated_at = datetime('now')
          WHERE user_id = ?
        `).run(currentCycle, userId);

        db.prepare(`
          INSERT INTO points_ledger (user_id, entry_type, points, description_vi, description_en, expires_at)
          VALUES (?, 'earn_available', 40, ?, ?, datetime('now', '+365 days'))
        `).run(
          userId,
          'Thưởng Hộ chiếu ROAR mốc 3/6 con dấu (+40 điểm)',
          'ROAR Coffee Passport 3/6 Stamp Bonus (+40 pts)'
        );
        syncUserTierInDb(userId);
        return { rewardType: 'points', pointsAwarded: 40, voucherCode: '' };
      }

      if (Number(passport.stamps || 0) < 6) {
        throw new Error('Bạn cần tích đủ 6/6 con dấu để mở khóa Voucher -15% độc quyền.');
      }

      const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
      const voucherCode = `ROARPASS-${suffix}`;
      const startDate = getVietnamDateStr();
      const endDate = addDaysIso(30);

      db.prepare(`
        INSERT INTO promotions (
          code, title_vi, title_en, description_vi, description_en,
          promo_type, discount_type, discount_value, max_discount, min_order_value,
          eligible_category, start_date, end_date, usage_limit, used_count,
          per_customer_limit, combinable, member_only, min_tier, terms_vi, terms_en, active
        ) VALUES (?, ?, ?, ?, ?, 'passport_reward', 'percent', 15, 60000, 150000, 'all', ?, ?, 1, 0, 1, 0, 1, '', ?, ?, 1)
      `).run(
        voucherCode,
        'Voucher Hộ Chiếu ROAR 6/6 (-15%)',
        'ROAR 6/6 Passport Reward (-15%)',
        'Giảm 15% tối đa 60.000₫ cho đơn từ 150.000₫ dành riêng cho Hội viên hoàn thành 6 dấu Hộ Chiếu.',
        '15% off up to 60,000 VND on orders from 150,000 VND for completing 6 Passport Stamps.',
        startDate,
        endDate,
        'Áp dụng 1 lần duy nhất cho mọi danh mục ROAR trong vòng 30 ngày.',
        'Single use across all ROAR categories within 30 days.'
      );

      db.prepare(`
        UPDATE quest_passport_state
        SET stamps = MAX(0, stamps - 6),
            cycle_count = cycle_count + 1,
            last_voucher_code = ?,
            updated_at = datetime('now')
        WHERE user_id = ?
      `).run(voucherCode, userId);

      createUserNotification(userId, {
        titleVi: `Mở khóa Voucher Hộ Chiếu ${voucherCode} (-15%)!`,
        titleEn: `Unlocked Passport Voucher ${voucherCode} (-15%)!`,
        messageVi: `Chúc mừng bạn hoàn thành 6/6 con dấu ROAR! Dùng mã ${voucherCode} để giảm 15% (tối đa 60.000₫) cho đơn từ 150.000₫ trong 30 ngày.`,
        messageEn: `Congrats on 6/6 ROAR Passport stamps! Use code ${voucherCode} for 15% off (up to 60,000 VND) within 30 days.`,
        category: 'promo',
        linkUrl: '/shop',
      });

      return { rewardType: 'voucher', pointsAwarded: 0, voucherCode };
    })();

    res.json({ ok: true, ...out });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || 'Không thể nhận thưởng Hộ chiếu.' });
  }
});

// ---------- LIVE CAFE MINI-TOURNAMENT QR ARENA ----------
const ARENA_ALLOWED_GAMES = new Set([
  'roarroasterytycoon',
  'roarroguedeck',
  'roardungeonrpg',
  'roartacticsgrid',
  'roarmetroidrun',
  'roarcaromaster',
  'roarbaucuatet',
  'roarcuppinglab',
  'roarroastcurve',
  'roarwordsearch',
  'roaroanquan',
  'roarludo',
  'roardripdraw',
  'roarespressopipe',
  'roarothello',
  'roarsuika',
  'roarpenalty',
  'roarnutsort',
  'roardarts',
  'roarrhythmchef',
  'neonsaber',
  'piano',
  'stack',
  'flappy',
  'billiards',
  'runner',
  'darts',
]);

function generateArenaRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 10; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[bytes[i] % chars.length];
    const exists = db.prepare('SELECT 1 FROM cafe_arena_rooms WHERE code = ?').get(code);
    if (!exists) return code;
  }
  return `R${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

app.get('/api/cafe-arena/rooms', (_req, res) => {
  db.prepare("UPDATE cafe_arena_rooms SET status = 'ended' WHERE status = 'active' AND ends_at <= datetime('now')").run();
  const rooms = db
    .prepare(`
      SELECT r.*,
        (SELECT COUNT(*) FROM cafe_arena_scores s WHERE s.room_code = r.code) AS player_count,
        (SELECT MAX(score) FROM cafe_arena_scores s WHERE s.room_code = r.code) AS top_score
      FROM cafe_arena_rooms r
      ORDER BY CASE r.status WHEN 'active' THEN 0 ELSE 1 END, r.id DESC
      LIMIT 16
    `)
    .all();
  res.json({ ok: true, rooms });
});

app.post('/api/cafe-arena/rooms', requireAuth, (req: AuthedRequest, res) => {
  const {
    title = '',
    cafeName = 'ROAR COFFEE® Flagship',
    gameKey = 'roarsuika',
    durationMinutes = 15,
    prizeTop1Vi = '1 Ly Cà Phê / Gói Hạt ROAR Miễn Phí',
    prizeTop2Vi = 'Voucher Giảm 30% Tại Quầy',
    prizeTop3Vi = 'Voucher Giảm 15% + 50 Điểm ROAR',
  } = req.body || {};

  const cleanGame = ARENA_ALLOWED_GAMES.has(String(gameKey).trim()) ? String(gameKey).trim() : 'roarsuika';
  const cleanTitle = String(title || 'Giải Đấu Quán ROAR Cup').trim().slice(0, 90) || 'Giải Đấu Quán ROAR Cup';
  const cleanCafe = String(cafeName || 'ROAR COFFEE® Flagship').trim().slice(0, 80) || 'ROAR COFFEE® Flagship';
  const cleanDuration = Math.max(5, Math.min(180, Math.round(Number(durationMinutes || 15))));
  const cleanP1 = String(prizeTop1Vi || '1 Ly Cà Phê / Gói Hạt ROAR Miễn Phí').trim().slice(0, 110);
  const cleanP2 = String(prizeTop2Vi || 'Voucher Giảm 30% Tại Quầy').trim().slice(0, 110);
  const cleanP3 = String(prizeTop3Vi || 'Voucher Giảm 15% + 50 Điểm ROAR').trim().slice(0, 110);

  const hostRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(req.authUser!.userId) as any;
  const hostName = String(hostRow?.full_name || req.authUser!.email || 'ROAR Host').slice(0, 80);
  const code = generateArenaRoomCode();
  const endsAtIso = new Date(Date.now() + cleanDuration * 60000).toISOString().replace('T', ' ').slice(0, 19);

  db.prepare(`
    INSERT INTO cafe_arena_rooms (
      code, title, cafe_name, game_key, host_user_id, host_name,
      prize_top1_vi, prize_top2_vi, prize_top3_vi, duration_minutes, status, ends_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
  `).run(code, cleanTitle, cleanCafe, cleanGame, req.authUser!.userId, hostName, cleanP1, cleanP2, cleanP3, cleanDuration, endsAtIso);

  const created = db.prepare('SELECT * FROM cafe_arena_rooms WHERE code = ?').get(code);
  res.status(201).json({ ok: true, room: created });
});

app.get('/api/cafe-arena/rooms/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (!code) {
    res.status(400).json({ error: 'Mã phòng đấu không hợp lệ.' });
    return;
  }
  db.prepare("UPDATE cafe_arena_rooms SET status = 'ended' WHERE code = ? AND status = 'active' AND ends_at <= datetime('now')").run(code);
  const room = db.prepare('SELECT * FROM cafe_arena_rooms WHERE code = ?').get(code) as any;
  if (!room) {
    res.status(404).json({ error: 'Không tìm thấy phòng đấu QR này.' });
    return;
  }
  const scores = db
    .prepare(`
      SELECT id, player_name, score, user_id, updated_at
      FROM cafe_arena_scores
      WHERE room_code = ?
      ORDER BY score DESC, updated_at ASC
      LIMIT 30
    `)
    .all(code);

  const endsMs = Date.parse(String(room.ends_at).replace(' ', 'T') + 'Z');
  const remainingSeconds = room.status === 'active' && Number.isFinite(endsMs) ? Math.max(0, Math.floor((endsMs - Date.now()) / 1000)) : 0;

  res.json({ ok: true, room, scores, remainingSeconds });
});

app.post('/api/cafe-arena/rooms/:code/submit', (req: AuthedRequest, res) => {
  const code = String(req.params.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  db.prepare("UPDATE cafe_arena_rooms SET status = 'ended' WHERE code = ? AND status = 'active' AND ends_at <= datetime('now')").run(code);
  const room = db.prepare('SELECT * FROM cafe_arena_rooms WHERE code = ?').get(code) as any;
  if (!room) {
    res.status(404).json({ error: 'Không tìm thấy phòng đấu QR.' });
    return;
  }
  if (room.status !== 'active') {
    res.status(400).json({ error: 'Phòng đấu này đã kết thúc thời gian thi đấu.' });
    return;
  }

  const rawName = String(req.body?.playerName || '').trim().replace(/[<>]/g, '').slice(0, 32);
  if (rawName.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập tên người chơi (từ 2 đến 32 ký tự).' });
    return;
  }
  const cleanScore = Math.max(0, Math.min(9999999, Math.round(Number(req.body?.score || 0))));
  const playerKey = rawName.toLowerCase().replace(/\s+/g, ' ');
  const userId = req.authUser?.userId || null;

  db.prepare(`
    INSERT INTO cafe_arena_scores (room_code, player_name, player_key, user_id, score, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(room_code, player_key) DO UPDATE SET
      player_name = excluded.player_name,
      score = MAX(cafe_arena_scores.score, excluded.score),
      updated_at = CASE WHEN excluded.score > cafe_arena_scores.score THEN datetime('now') ELSE cafe_arena_scores.updated_at END
  `).run(code, rawName, playerKey, userId, cleanScore);

  const scores = db
    .prepare(`
      SELECT id, player_name, score, user_id, updated_at
      FROM cafe_arena_scores
      WHERE room_code = ?
      ORDER BY score DESC, updated_at ASC
      LIMIT 30
    `)
    .all(code);
  const rank = scores.findIndex((s: any) => String(s.player_name).toLowerCase().replace(/\s+/g, ' ') === playerKey) + 1;

  res.json({ ok: true, rank: rank || null, score: cleanScore, scores });
});

app.post('/api/cafe-arena/rooms/:code/close', requireAuth, (req: AuthedRequest, res) => {
  const code = String(req.params.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const room = db.prepare('SELECT * FROM cafe_arena_rooms WHERE code = ?').get(code) as any;
  if (!room) {
    res.status(404).json({ error: 'Không tìm thấy phòng đấu.' });
    return;
  }
  const isAdmin = req.authUser!.role === 'admin';
  if (Number(room.host_user_id) !== Number(req.authUser!.userId) && !isAdmin) {
    res.status(403).json({ error: 'Chỉ chủ phòng hoặc Quản trị viên mới có thể kết thúc phòng đấu.' });
    return;
  }
  db.prepare("UPDATE cafe_arena_rooms SET status = 'ended' WHERE code = ?").run(code);
  res.json({ ok: true, code, status: 'ended' });
});

app.post('/api/notify', async (req, res) => {
  try {
    const result = await dispatchAdminNotification((req.body || {}) as Record<string, unknown>);
    res.status(result.status).json(result.payload);
  } catch {
    res.status(400).json({ ok: false, error: 'Invalid request payload' });
  }
});

// ---------- ROAR CLUB & NEIGHBOR CARDS + HIGHLAND FARM COMMUNITY ----------
function generateRoarCardSerial(cardType: 'roar_club' | 'roar_neighbor'): string {
  const prefix = cardType === 'roar_neighbor' ? 'RN' : 'RC';
  const year = new Date().getFullYear().toString().slice(-2);
  const seg1 = Math.floor(1000 + Math.random() * 9000);
  const seg2 = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${year}-${seg1}-${seg2}`;
}

function generateFarmTreeCode(plotCode: string): string {
  const prefix =
    plotCode === 'cau-dat-arabica' ? 'CD-A15' : plotCode === 'mang-den-bourbon' ? 'MD-B12' : 'DL-R08';
  const num = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}-${num}`;
}

app.get('/api/farm-membership/hub', (req: AuthedRequest, res) => {
  const userId = req.authUser?.userId || null;
  const lookupPhone = String(req.query.phone || '').replace(/\s+/g, '').slice(0, 20);

  let myCards: any[] = [];
  if (userId) {
    myCards = db
      .prepare('SELECT * FROM issued_member_cards WHERE user_id = ? ORDER BY issued_at DESC')
      .all(userId);
  } else if (lookupPhone.length >= 8) {
    myCards = db
      .prepare('SELECT * FROM issued_member_cards WHERE phone = ? ORDER BY issued_at DESC')
      .all(lookupPhone);
  }

  const totalClubCards = (
    db.prepare("SELECT COUNT(*) as c FROM issued_member_cards WHERE card_type = 'roar_club'").get() as { c: number }
  ).c;
  const totalNeighborCards = (
    db.prepare("SELECT COUNT(*) as c FROM issued_member_cards WHERE card_type = 'roar_neighbor'").get() as { c: number }
  ).c;
  const totalTrees = (db.prepare('SELECT COUNT(*) as c FROM farm_tree_adoptions').get() as { c: number }).c;
  const totalRsvps = (db.prepare('SELECT COUNT(*) as c FROM farm_experience_rsvps').get() as { c: number }).c;

  const recentTrees = db
    .prepare(
      `SELECT id, user_id, member_name, tree_code, plot_code, tree_nickname, dedication_note, water_count, last_watered_at, created_at
       FROM farm_tree_adoptions
       ORDER BY created_at DESC, id DESC
       LIMIT 18`
    )
    .all();

  const myRsvps = userId
    ? db
        .prepare('SELECT * FROM farm_experience_rsvps WHERE user_id = ? ORDER BY created_at DESC LIMIT 10')
        .all(userId)
    : [];

  const dispatches = db
    .prepare(
      `SELECT id, plot_code, season_label, title_vi, title_en, summary_vi, summary_en, moisture_note, created_at
       FROM farm_seasonal_dispatches
       WHERE published = 1
       ORDER BY created_at DESC, id DESC
       LIMIT 12`
    )
    .all();

  const hasNeighborCard = Array.isArray(myCards) && myCards.some((c: any) => c.card_type === 'roar_neighbor' && c.status === 'active');

  res.json({
    ok: true,
    myCards,
    hasNeighborCard,
    myRsvps,
    recentTrees,
    dispatches,
    stats: {
      totalClubCards: totalClubCards + 428,
      totalNeighborCards: totalNeighborCards + 196,
      totalTrees: totalTrees + 142,
      totalRsvps: totalRsvps + 84,
    },
  });
});

app.get('/api/farm-membership/cards/verify/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  if (!code) {
    res.status(400).json({ error: 'Mã thẻ không hợp lệ.' });
    return;
  }
  const card = db
    .prepare(
      `SELECT id, card_type, card_number, holder_name, tier_name, neighborhood_area, favorite_drink, status, issued_at
       FROM issued_member_cards WHERE card_number = ?`
    )
    .get(code) as any;
  if (!card) {
    res.status(404).json({ ok: false, error: 'Không tìm thấy số thẻ trên hệ thống ROAR COFFEE®.' });
    return;
  }
  const monthCupUsed = db
    .prepare(
      `SELECT COUNT(*) as c FROM member_card_checkins
       WHERE card_number = ? AND redeemed_free_cup = 1 AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`
    )
    .get(code) as { c: number };
  const totalCheckins = db
    .prepare('SELECT COUNT(*) as c FROM member_card_checkins WHERE card_number = ?')
    .get(code) as { c: number };
  res.json({
    ok: true,
    card,
    checkinsCount: totalCheckins.c,
    monthlyFreeCupRedeemed: monthCupUsed.c > 0,
  });
});

app.post('/api/farm-membership/cards/issue', (req: AuthedRequest, res) => {
  const cardTypeRaw = String(req.body?.cardType || 'roar_club');
  const cardType: 'roar_club' | 'roar_neighbor' =
    cardTypeRaw === 'roar_neighbor' ? 'roar_neighbor' : 'roar_club';

  const userId = req.authUser?.userId || null;
  let dbUser: any = null;
  if (userId) {
    dbUser = db
      .prepare('SELECT id, full_name, phone, email, tier FROM users WHERE id = ?')
      .get(userId);
  }

  const holderName = String(req.body?.holderName || dbUser?.full_name || '').trim().replace(/[<>]/g, '').slice(0, 60);
  const phone = String(req.body?.phone || dbUser?.phone || '').trim().replace(/[^0-9+]/g, '').slice(0, 20);
  const email = String(req.body?.email || dbUser?.email || '').trim().slice(0, 120);
  const neighborhoodArea = String(req.body?.neighborhoodArea || '').trim().replace(/[<>]/g, '').slice(0, 80);
  const favoriteDrink = String(req.body?.favoriteDrink || 'Phin Sữa Đá').trim().replace(/[<>]/g, '').slice(0, 48);

  if (holderName.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên chủ thẻ (tối thiểu 2 ký tự).' });
    return;
  }
  if (phone.length < 8) {
    res.status(400).json({ error: 'Vui lòng nhập số điện thoại hợp lệ để kích hoạt thẻ.' });
    return;
  }
  if (cardType === 'roar_neighbor' && neighborhoodArea.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập khu vực / tòa nhà / phường để phát hành Thẻ Hàng Xóm ROAR.' });
    return;
  }

  const existing = userId
    ? (db
        .prepare('SELECT * FROM issued_member_cards WHERE user_id = ? AND card_type = ? LIMIT 1')
        .get(userId, cardType) as any)
    : (db
        .prepare('SELECT * FROM issued_member_cards WHERE phone = ? AND card_type = ? LIMIT 1')
        .get(phone, cardType) as any);

  if (existing) {
    db.prepare(
      `UPDATE issued_member_cards
       SET holder_name = ?, neighborhood_area = COALESCE(NULLIF(?, ''), neighborhood_area), favorite_drink = ?
       WHERE id = ?`
    ).run(holderName, neighborhoodArea, favoriteDrink, existing.id);
    const updated = db.prepare('SELECT * FROM issued_member_cards WHERE id = ?').get(existing.id);
    res.json({ ok: true, alreadyIssued: true, bonusPoints: 0, card: updated });
    return;
  }

  const canonicalClubTier = String(dbUser?.tier || 'ROAR Member');
  const tierName =
    cardType === 'roar_neighbor'
      ? `Hàng Xóm · ${canonicalClubTier}`
      : canonicalClubTier;
  const welcomeVoucher = cardType === 'roar_neighbor' ? 'ROARNEIGHBOR12' : 'ROARWELCOME10';

  let cardNumber = generateRoarCardSerial(cardType);
  for (let i = 0; i < 6; i++) {
    const dup = db.prepare('SELECT id FROM issued_member_cards WHERE card_number = ?').get(cardNumber);
    if (!dup) break;
    cardNumber = generateRoarCardSerial(cardType);
  }

  const info = db
    .prepare(
      `INSERT INTO issued_member_cards (
        user_id, card_type, card_number, holder_name, phone, email, tier_name, neighborhood_area, favorite_drink, welcome_voucher
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, cardType, cardNumber, holderName, phone, email, tierName, neighborhoodArea, favoriteDrink, welcomeVoucher);

  // Unified Charter: Every ROAR Neighbor Pass holder automatically receives a synced base ROAR Club Card (RC26) if not yet issued
  let autoIssuedClubCard: any = null;
  if (cardType === 'roar_neighbor') {
    const existingClub = userId
      ? (db
          .prepare(`SELECT * FROM issued_member_cards WHERE user_id = ? AND card_type = 'roar_club' LIMIT 1`)
          .get(userId) as any)
      : (db
          .prepare(`SELECT * FROM issued_member_cards WHERE phone = ? AND card_type = 'roar_club' LIMIT 1`)
          .get(phone) as any);
    if (!existingClub) {
      let clubSerial = generateRoarCardSerial('roar_club');
      for (let i = 0; i < 6; i++) {
        const dup = db.prepare('SELECT id FROM issued_member_cards WHERE card_number = ?').get(clubSerial);
        if (!dup) break;
        clubSerial = generateRoarCardSerial('roar_club');
      }
      const clubInfo = db
        .prepare(
          `INSERT INTO issued_member_cards (
            user_id, card_type, card_number, holder_name, phone, email, tier_name, neighborhood_area, favorite_drink, welcome_voucher
          ) VALUES (?, 'roar_club', ?, ?, ?, ?, ?, '', ?, 'ROARWELCOME10')`
        )
        .run(userId, clubSerial, holderName, phone, email, canonicalClubTier, favoriteDrink);
      autoIssuedClubCard = db
        .prepare('SELECT * FROM issued_member_cards WHERE id = ?')
        .get(clubInfo.lastInsertRowid);
    }
  }

  let bonusPoints = 0;
  if (userId) {
    bonusPoints = 25;
    db.prepare(
      `INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
       VALUES (?, NULL, 'earn_available', ?, 'welcome_bonus', ?, ?)`
    ).run(
      userId,
      bonusPoints,
      `Thưởng kích hoạt ${cardType === 'roar_neighbor' ? 'Thẻ Hàng Xóm ROAR' : 'Thẻ Thành Viên ROAR Club'} (${cardNumber})`,
      `Bonus points for activating ${cardType === 'roar_neighbor' ? 'ROAR Neighbor Pass' : 'ROAR Club Card'} (${cardNumber})`
    );
    syncUserTierInDb(userId);
  }

  const card = db.prepare('SELECT * FROM issued_member_cards WHERE id = ?').get(info.lastInsertRowid);
  res.json({ ok: true, alreadyIssued: false, bonusPoints, card, autoIssuedClubCard });
});

app.post('/api/farm-membership/trees/adopt', (req: AuthedRequest, res) => {
  const userId = req.authUser?.userId || null;
  const dbUser = userId
    ? (db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as { full_name: string } | undefined)
    : undefined;

  const memberName = String(req.body?.memberName || dbUser?.full_name || '').trim().replace(/[<>]/g, '').slice(0, 50);
  const rawPlot = String(req.body?.plotCode || 'cau-dat-arabica');
  const plotCode = ['cau-dat-arabica', 'dak-lak-robusta', 'mang-den-bourbon'].includes(rawPlot)
    ? rawPlot
    : 'cau-dat-arabica';
  const treeNickname = String(req.body?.treeNickname || '').trim().replace(/[<>]/g, '').slice(0, 48);
  const dedicationNote = String(req.body?.dedicationNote || '').trim().replace(/[<>]/g, '').slice(0, 140);

  if (memberName.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập tên người đồng hành cây cà phê.' });
    return;
  }
  if (treeNickname.length < 2) {
    res.status(400).json({ error: 'Vui lòng đặt tên thân thương cho cây cà phê của bạn.' });
    return;
  }

  let treeCode = generateFarmTreeCode(plotCode);
  for (let i = 0; i < 6; i++) {
    if (!db.prepare('SELECT id FROM farm_tree_adoptions WHERE tree_code = ?').get(treeCode)) break;
    treeCode = generateFarmTreeCode(plotCode);
  }

  const info = db
    .prepare(
      `INSERT INTO farm_tree_adoptions (user_id, member_name, tree_code, plot_code, tree_nickname, dedication_note)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(userId, memberName, treeCode, plotCode, treeNickname, dedicationNote);

  let bonusPoints = 0;
  if (userId) {
    bonusPoints = 15;
    db.prepare(
      `INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
       VALUES (?, NULL, 'earn_available', ?, 'welcome_bonus', ?, ?)`
    ).run(
      userId,
      bonusPoints,
      `Thưởng đồng hành cây cà phê giáo dục ${treeNickname} (${treeCode})`,
      `Bonus points for educational coffee tree companionship ${treeNickname} (${treeCode})`
    );
    syncUserTierInDb(userId);
  }

  const tree = db.prepare('SELECT * FROM farm_tree_adoptions WHERE id = ?').get(info.lastInsertRowid);
  res.json({ ok: true, bonusPoints, tree });
});

app.post('/api/farm-membership/trees/:id/care', (req: AuthedRequest, res) => {
  const treeId = Number(req.params.id || 0);
  if (!Number.isFinite(treeId) || treeId <= 0) {
    res.status(400).json({ error: 'ID cây không hợp lệ.' });
    return;
  }
  const tree = db.prepare('SELECT * FROM farm_tree_adoptions WHERE id = ?').get(treeId) as any;
  if (!tree) {
    res.status(404).json({ error: 'Không tìm thấy cây cà phê này.' });
    return;
  }
  db.prepare(
    "UPDATE farm_tree_adoptions SET water_count = water_count + 1, last_watered_at = datetime('now') WHERE id = ?"
  ).run(treeId);
  const updated = db.prepare('SELECT * FROM farm_tree_adoptions WHERE id = ?').get(treeId);
  res.json({ ok: true, tree: updated });
});

app.post('/api/farm-membership/experiences/rsvp', (req: AuthedRequest, res) => {
  const userId = req.authUser?.userId || null;
  const experienceCode = String(req.body?.experienceCode || '').trim().slice(0, 48);
  const fullName = String(req.body?.fullName || '').trim().replace(/[<>]/g, '').slice(0, 60);
  const phone = String(req.body?.phone || '').trim().replace(/[^0-9+]/g, '').slice(0, 20);
  const email = String(req.body?.email || '').trim().slice(0, 120);
  const guestsCount = Math.max(1, Math.min(10, Math.floor(Number(req.body?.guestsCount || 1))));
  const cardNumber = String(req.body?.cardNumber || '').trim().toUpperCase().slice(0, 24);
  const note = String(req.body?.note || '').trim().replace(/[<>]/g, '').slice(0, 200);

  if (!experienceCode || fullName.length < 2 || phone.length < 8) {
    res.status(400).json({ error: 'Vui lòng điền đầy đủ họ tên, số điện thoại và chương trình trải nghiệm.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO farm_experience_rsvps (user_id, experience_code, full_name, phone, email, guests_count, card_number, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(userId, experienceCode, fullName, phone, email, guestsCount, cardNumber, note);

  const rsvp = db.prepare('SELECT * FROM farm_experience_rsvps WHERE id = ?').get(info.lastInsertRowid);
  res.json({ ok: true, rsvp });
});

// ---------- VISUAL QR VIRAL ONBOARDING (ZALO / MESSENGER + F1/F2 REFERRAL) ----------
app.get('/api/onboarding/invite-preview', (req, res) => {
  const ref = String(req.query.ref || '').trim().toUpperCase();
  const policy = getReferralPolicyFromDb();
  const inviter = ref ? findReferrerByCode(ref) : undefined;
  let socialProfile: any = null;
  if (inviter) {
    socialProfile = db
      .prepare('SELECT zalo_contact, messenger_contact, custom_note_vi FROM qr_invite_profiles WHERE user_id = ?')
      .get(inviter.id);
  }
  const f1Count = inviter
    ? (db.prepare('SELECT COUNT(*) as c FROM referrals WHERE referrer_user_id = ?').get(inviter.id) as { c: number }).c
    : 0;

  res.json({
    ok: true,
    inviter: inviter
      ? {
          id: inviter.id,
          fullName: inviter.full_name,
          tier: inviter.tier || 'ROAR Member',
          referralCode: inviter.referral_code || inviter.member_code,
          zaloContact: socialProfile?.zalo_contact || inviter.phone || '',
          messengerContact: socialProfile?.messenger_contact || '',
          customNoteVi: socialProfile?.custom_note_vi || '',
          f1Count,
        }
      : null,
    officialZalo: 'https://zalo.me/0904313192',
    officialMessenger: 'https://m.me/RoArCoffee.vn',
    welcomeBonusPts: 50 + (inviter ? Math.max(0, Math.round(Number(policy.signupBonusRefereePts ?? 50))) : 0),
    promoCode: inviter ? 'ROARINVITE15' : 'ROARWELCOME10',
    f1CommissionRange: `${policy.f1Brackets.under500kPct}%–${policy.f1Brackets.over5mPct}%`,
    f2CommissionRange: `${policy.f2Brackets.basicPct}%–${policy.f2Brackets.leaderPct}%`,
  });
});

app.get('/api/onboarding/invite-profile', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const userRow = db
    .prepare('SELECT id, full_name, phone, member_code, referral_code, tier FROM users WHERE id = ?')
    .get(userId) as any;
  if (!userRow) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    return;
  }
  let referralCode = userRow.referral_code;
  if (!referralCode) {
    referralCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(referralCode, userId);
  }
  const profile = db
    .prepare('SELECT zalo_contact, messenger_contact, custom_note_vi FROM qr_invite_profiles WHERE user_id = ?')
    .get(userId) as any;
  const f1Count = (db.prepare('SELECT COUNT(*) as c FROM referrals WHERE referrer_user_id = ?').get(userId) as { c: number }).c;
  const f2Count = (db.prepare('SELECT COUNT(*) as c FROM referrals WHERE parent_f2_user_id = ?').get(userId) as { c: number }).c;

  res.json({
    ok: true,
    referralCode,
    fullName: userRow.full_name,
    tier: userRow.tier || 'ROAR Member',
    zaloContact: profile?.zalo_contact || userRow.phone || '',
    messengerContact: profile?.messenger_contact || '',
    customNoteVi: profile?.custom_note_vi || '',
    f1Count,
    f2Count,
  });
});

app.post('/api/onboarding/invite-profile', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const userRow = db.prepare('SELECT id, referral_code FROM users WHERE id = ?').get(userId) as any;
  if (!userRow) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    return;
  }
  let referralCode = userRow.referral_code;
  if (!referralCode) {
    referralCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    db.prepare('UPDATE users SET referral_code = ? WHERE id = ?').run(referralCode, userId);
  }
  const zaloContact = String(req.body?.zaloContact || '').trim().replace(/[<>]/g, '').slice(0, 120);
  const messengerContact = String(req.body?.messengerContact || '').trim().replace(/[<>]/g, '').slice(0, 120);
  const customNoteVi = String(req.body?.customNoteVi || '').trim().replace(/[<>]/g, '').slice(0, 180);

  db.prepare(`
    INSERT INTO qr_invite_profiles (user_id, referral_code, zalo_contact, messenger_contact, custom_note_vi, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      referral_code = excluded.referral_code,
      zalo_contact = excluded.zalo_contact,
      messenger_contact = excluded.messenger_contact,
      custom_note_vi = excluded.custom_note_vi,
      updated_at = datetime('now')
  `).run(userId, referralCode, zaloContact, messengerContact, customNoteVi);

  res.json({ ok: true, referralCode, zaloContact, messengerContact, customNoteVi });
});

// Per-IP rate limiter for zero-friction Invisible Onboarding (prevents automated spam / referral farming)
const invisibleOnboardingRateMap = new Map<string, { count: number; resetAt: number }>();
function checkInvisibleOnboardingRateLimit(ip: string): boolean {
  const now = Date.now();
  const key = ip || 'unknown';
  const entry = invisibleOnboardingRateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    invisibleOnboardingRateMap.set(key, { count: 1, resetAt: now + 60 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

function buildInvisibleDeviceEmail(deviceKey: string): string {
  const cleanKey = String(deviceKey || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (cleanKey.length >= 12) {
    const hash = crypto.createHash('sha256').update(`roar-inv:${cleanKey}`).digest('hex').slice(0, 14);
    return `qr-${hash}@member.roarcoffee.vn`;
  }
  const rand = crypto.randomBytes(7).toString('hex');
  return `qr-${rand}@member.roarcoffee.vn`;
}

app.post('/api/onboarding/invisible', (req: AuthedRequest, res) => {
  const referralCode = String(req.body?.referralCode || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  const deviceKey = String(req.body?.deviceKey || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const sourceChannel = String(req.body?.sourceChannel || 'qr_scan').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'qr_scan';
  const preferredName = String(req.body?.preferredName || '').trim().replace(/[<>]/g, '').slice(0, 60);

  // 1. If already authenticated, return their live member session + card immediately (idempotent, no duplicate)
  if (req.authUser) {
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser.userId) as any;
    if (existing) {
      let existingCard = db
        .prepare('SELECT * FROM issued_member_cards WHERE user_id = ? ORDER BY id DESC LIMIT 1')
        .get(existing.id) as any;
      if (!existingCard) {
        const cardNumber = generateRoarCardSerial('roar_club');
        const ins = db
          .prepare(
            `INSERT INTO issued_member_cards (user_id, card_type, card_number, holder_name, phone, email, tier_name, neighborhood_area, favorite_drink, welcome_voucher)
             VALUES (?, 'roar_club', ?, ?, ?, ?, ?, '', 'Phin Sữa Đá', 'ROARWELCOME10')`
          )
          .run(existing.id, cardNumber, existing.full_name, existing.phone || '', existing.email, existing.tier || 'ROAR Member');
        existingCard = db.prepare('SELECT * FROM issued_member_cards WHERE id = ?').get(ins.lastInsertRowid);
      }
      const rbac = resolveEffectiveAdminPermissions(existing);
      const token = signSessionToken({ userId: existing.id, email: existing.email, role: existing.role });
      setSessionCookie(req, res, token);
      res.json({
        ok: true,
        isNewMember: false,
        alreadyMember: true,
        token,
        promoCode: existingCard?.welcome_voucher || 'ROARWELCOME10',
        promotionsUrl: `/promotions?promo=${encodeURIComponent(existingCard?.welcome_voucher || 'ROARWELCOME10')}`,
        card: existingCard,
        inviter: null,
        user: {
          id: existing.id,
          email: existing.email,
          fullName: existing.full_name,
          phone: existing.phone || '',
          role: existing.role,
          adminRole: rbac.adminRole,
          adminPermissions: rbac.adminPermissions,
          memberCode: existing.member_code,
          referralCode: existing.referral_code || '',
          tier: syncUserTierInDb(existing.id),
          emailVerified: Boolean(existing.email_verified),
          points: getPointsSummary(existing.id),
          walletBalanceVnd: Number(existing.wallet_balance_vnd || 0),
        },
      });
      return;
    }
  }

  // 2. Check deterministic device-key email to seamlessly resume existing instant member on same device
  const deviceEmail = buildInvisibleDeviceEmail(deviceKey);
  if (deviceKey.length >= 12) {
    const existingByDevice = db.prepare('SELECT * FROM users WHERE email = ?').get(deviceEmail) as any;
    if (existingByDevice) {
      let existingCard = db
        .prepare('SELECT * FROM issued_member_cards WHERE user_id = ? ORDER BY id DESC LIMIT 1')
        .get(existingByDevice.id) as any;
      if (!existingCard) {
        const cardNumber = generateRoarCardSerial('roar_club');
        const ins = db
          .prepare(
            `INSERT INTO issued_member_cards (user_id, card_type, card_number, holder_name, phone, email, tier_name, neighborhood_area, favorite_drink, welcome_voucher)
             VALUES (?, 'roar_club', ?, ?, ?, ?, ?, '', 'Phin Sữa Đá', 'ROARWELCOME10')`
          )
          .run(existingByDevice.id, cardNumber, existingByDevice.full_name, existingByDevice.phone || '', existingByDevice.email, existingByDevice.tier || 'ROAR Member');
        existingCard = db.prepare('SELECT * FROM issued_member_cards WHERE id = ?').get(ins.lastInsertRowid);
      }
      const token = signSessionToken({ userId: existingByDevice.id, email: existingByDevice.email, role: existingByDevice.role });
      setSessionCookie(req, res, token);
      res.json({
        ok: true,
        isNewMember: false,
        resumed: true,
        token,
        promoCode: existingCard?.welcome_voucher || 'ROARWELCOME10',
        promotionsUrl: `/promotions?promo=${encodeURIComponent(existingCard?.welcome_voucher || 'ROARWELCOME10')}`,
        card: existingCard,
        inviter: null,
        user: {
          id: existingByDevice.id,
          email: existingByDevice.email,
          fullName: existingByDevice.full_name,
          phone: existingByDevice.phone || '',
          role: existingByDevice.role,
          memberCode: existingByDevice.member_code,
          referralCode: existingByDevice.referral_code || '',
          tier: syncUserTierInDb(existingByDevice.id),
          emailVerified: Boolean(existingByDevice.email_verified),
          points: getPointsSummary(existingByDevice.id),
          walletBalanceVnd: Number(existingByDevice.wallet_balance_vnd || 0),
        },
      });
      return;
    }
  }

  // 3. Rate-limit brand-new invisible account creation per IP
  const clientIp = String(req.headers['x-forwarded-for'] || req.ip || '').split(',')[0].trim();
  if (!checkInvisibleOnboardingRateLimit(clientIp)) {
    res.status(429).json({ error: 'Bạn đã tạo quá nhiều thẻ nhanh trong giờ này. Vui lòng thử lại sau ít phút.' });
    return;
  }

  const rawReferrer = referralCode ? findReferrerByCode(referralCode) : undefined;
  const referrerRow =
    rawReferrer && String(rawReferrer.email || '').trim().toLowerCase() !== deviceEmail
      ? rawReferrer
      : undefined;

  const suffixNum = Math.floor(100000 + Math.random() * 900000);
  const memberCode = `RC-MEM-${suffixNum}`;
  const ownRefCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const displayName = preferredName.length >= 2 ? preferredName : `Thành viên ROAR #${String(suffixNum).slice(-4)}`;
  const generatedPassword = crypto.randomBytes(18).toString('base64url');
  let cardNumber = generateRoarCardSerial('roar_club');
  for (let i = 0; i < 6; i++) {
    if (!db.prepare('SELECT id FROM issued_member_cards WHERE card_number = ?').get(cardNumber)) break;
    cardNumber = generateRoarCardSerial('roar_club');
  }
  const promoCode = referrerRow ? 'ROARINVITE15' : 'ROARWELCOME10';

  const { userId, totalStartPts, issuedCard } = db.transaction(() => {
    const result = db
      .prepare(`
        INSERT INTO users (email, password_hash, full_name, phone, role, member_code, tier, email_verified, verification_token, company_name, referral_code, referred_by_user_id)
        VALUES (?, ?, ?, '', 'customer', ?, 'ROAR Member', 1, NULL, '', ?, ?)
      `)
      .run(
        deviceEmail,
        hashPassword(generatedPassword),
        displayName,
        memberCode,
        ownRefCode,
        referrerRow ? referrerRow.id : null
      );

    const newUserId = Number(result.lastInsertRowid);
    const baseWelcomePts = 50;
    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
      VALUES (?, NULL, 'earn_available', ?, 'welcome_bonus', ?, ?)
    `).run(
      newUserId,
      baseWelcomePts,
      `Quà chào mừng kích hoạt 1 chạm (${sourceChannel}) ROAR CLUB`,
      `Instant 1-click (${sourceChannel}) ROAR CLUB welcome bonus`
    );

    let extraRefPts = 0;
    if (referrerRow) {
      const refResult = linkNewUserReferral({
        referrer: referrerRow,
        refereeUserId: newUserId,
        refereeEmail: deviceEmail,
        refereeName: displayName,
        refereePhone: '',
        sourceNoteVi: `Thưởng quét QR / 1 chạm từ ${referrerRow.full_name} (Nhánh F1 · ${referrerRow.referral_code})`,
        sourceNoteEn: `Instant QR / 1-click invite bonus from ${referrerRow.full_name} (F1 · ${referrerRow.referral_code})`,
      });
      extraRefPts = refResult.refereeBonusPts;
    }

    const cardIns = db
      .prepare(
        `INSERT INTO issued_member_cards (
          user_id, card_type, card_number, holder_name, phone, email, tier_name, neighborhood_area, favorite_drink, welcome_voucher
        ) VALUES (?, 'roar_club', ?, ?, '', ?, 'ROAR Member', '', 'Phin Sữa Đá', ?)`
      )
      .run(newUserId, cardNumber, displayName, deviceEmail, promoCode);
    const cardRow = db.prepare('SELECT * FROM issued_member_cards WHERE id = ?').get(cardIns.lastInsertRowid);

    const totalPts = baseWelcomePts + extraRefPts;
    createUserNotification(newUserId, {
      titleVi: `Kích hoạt thành viên ROAR tức thì (+${totalPts} điểm)!`,
      titleEn: `Instant ROAR Club membership active (+${totalPts} pts)!`,
      messageVi: referrerRow
        ? `Thẻ ${cardNumber} đã sẵn sàng, tự động gắn F1 với ${referrerRow.full_name} và nạp mã ${promoCode} (-15%). Bạn có thể bổ sung tên & SĐT bất cứ lúc nào.`
        : `Thẻ ${cardNumber} đã sẵn sàng kèm +${totalPts} điểm và mã ưu đãi ${promoCode} (-10%).`,
      messageEn: referrerRow
        ? `Card ${cardNumber} is active, linked as F1 under ${referrerRow.full_name}, with ${promoCode} (-15%) ready. Personalize your name/phone anytime.`
        : `Card ${cardNumber} is active with +${totalPts} pts and welcome code ${promoCode} (-10%).`,
      category: 'loyalty',
      linkUrl: '/promotions',
    });

    return { userId: newUserId, totalStartPts: totalPts, issuedCard: cardRow };
  })();

  scheduleSnapshotSync(db);
  const token = signSessionToken({ userId, email: deviceEmail, role: 'customer' });
  setSessionCookie(req, res, token);

  res.status(201).json({
    ok: true,
    isNewMember: true,
    token,
    promoCode,
    promotionsUrl: `/promotions?promo=${promoCode}&ref=${ownRefCode}`,
    card: issuedCard,
    inviter: referrerRow
      ? { fullName: referrerRow.full_name, referralCode: referrerRow.referral_code, tier: referrerRow.tier }
      : null,
    user: {
      id: userId,
      email: deviceEmail,
      fullName: displayName,
      phone: '',
      role: 'customer',
      memberCode,
      referralCode: ownRefCode,
      tier: 'ROAR Member',
      emailVerified: true,
      points: { available: totalStartPts, pending: 0, redeemed: 0, expired: 0, expiringSoon: 0 },
      walletBalanceVnd: 0,
    },
  });
});

app.post('/api/onboarding/upgrade-profile', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.authUser!.userId;
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!userRow) {
    res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
    return;
  }

  const nextName = String(req.body?.fullName || '').trim().replace(/[<>]/g, '').slice(0, 60);
  const nextPhone = String(req.body?.phone || '').trim().replace(/[^0-9+]/g, '').slice(0, 20);
  const nextEmailRaw = String(req.body?.email || '').trim().toLowerCase();
  const nextPassword = String(req.body?.password || '');
  const nextDrink = String(req.body?.favoriteDrink || '').trim().replace(/[<>]/g, '').slice(0, 48);

  if (nextName && nextName.length < 2) {
    res.status(400).json({ error: 'Tên hiển thị cần tối thiểu 2 ký tự.' });
    return;
  }
  if (nextEmailRaw && !isValidEmailAddress(nextEmailRaw)) {
    res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
    return;
  }
  if (nextPassword && nextPassword.length < 6) {
    res.status(400).json({ error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' });
    return;
  }
  if (nextEmailRaw && nextEmailRaw !== String(userRow.email || '').toLowerCase()) {
    const dupEmail = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(nextEmailRaw, userId);
    if (dupEmail) {
      res.status(409).json({ error: 'Email này đã được sử dụng bởi tài khoản khác.' });
      return;
    }
  }
  if (nextPhone.length >= 8 && nextPhone !== String(userRow.phone || '').replace(/\s+/g, '')) {
    const dupPhone = db.prepare('SELECT id FROM users WHERE REPLACE(phone, " ", "") = ? AND id != ?').get(nextPhone, userId);
    if (dupPhone) {
      res.status(409).json({ error: 'Số điện thoại này đã liên kết với tài khoản khác.' });
      return;
    }
  }

  const finalName = nextName || userRow.full_name;
  const finalPhone = nextPhone || userRow.phone || '';
  const finalEmail = nextEmailRaw || userRow.email;

  db.transaction(() => {
    if (nextPassword) {
      db.prepare('UPDATE users SET full_name = ?, phone = ?, email = ?, password_hash = ? WHERE id = ?').run(
        finalName,
        finalPhone,
        finalEmail,
        hashPassword(nextPassword),
        userId
      );
    } else {
      db.prepare('UPDATE users SET full_name = ?, phone = ?, email = ? WHERE id = ?').run(
        finalName,
        finalPhone,
        finalEmail,
        userId
      );
    }
    db.prepare(
      `UPDATE issued_member_cards
       SET holder_name = ?, phone = ?, email = ?, favorite_drink = COALESCE(NULLIF(?, ''), favorite_drink)
       WHERE user_id = ?`
    ).run(finalName, finalPhone, finalEmail, nextDrink, userId);
  })();

  scheduleSnapshotSync(db);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  const updatedCard = db.prepare('SELECT * FROM issued_member_cards WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(userId);
  const token = signSessionToken({ userId: updated.id, email: updated.email, role: updated.role });
  setSessionCookie(req, res, token);

  res.json({
    ok: true,
    token,
    card: updatedCard || null,
    user: {
      id: updated.id,
      email: updated.email,
      fullName: updated.full_name,
      phone: updated.phone || '',
      role: updated.role,
      memberCode: updated.member_code,
      referralCode: updated.referral_code || '',
      tier: syncUserTierInDb(updated.id),
      emailVerified: Boolean(updated.email_verified),
      points: getPointsSummary(updated.id),
      walletBalanceVnd: Number(updated.wallet_balance_vnd || 0),
    },
  });
});

app.post('/api/onboarding/qr-register', (req, res) => {
  const fullName = String(req.body?.fullName || '').trim().replace(/[<>]/g, '').slice(0, 60);
  const rawPhone = String(req.body?.phone || '').trim().replace(/[^0-9+]/g, '').slice(0, 20);
  const rawEmail = String(req.body?.email || '').trim().toLowerCase();
  const rawPassword = String(req.body?.password || '').trim();
  const password = rawPassword.length >= 6 ? rawPassword : crypto.randomBytes(16).toString('base64url');
  const referralCode = String(req.body?.referralCode || '').trim().toUpperCase();
  const neighborhoodArea = String(req.body?.neighborhoodArea || '').trim().replace(/[<>]/g, '').slice(0, 80);
  const favoriteDrink = String(req.body?.favoriteDrink || 'Phin Sữa Đá').trim().replace(/[<>]/g, '').slice(0, 48);
  const issueNeighborCard = Boolean(req.body?.issueNeighborCard && neighborhoodArea.length >= 2);

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên của bạn (tối thiểu 2 ký tự).' });
    return;
  }
  if (rawPhone.length < 8 && !isValidEmailAddress(rawEmail)) {
    res.status(400).json({ error: 'Vui lòng nhập số điện thoại hoặc email hợp lệ.' });
    return;
  }
  if (rawPassword.length > 0 && rawPassword.length < 6) {
    res.status(400).json({ error: 'Vui lòng đặt mật khẩu tối thiểu 6 ký tự (hoặc để trống để tự tạo).' });
    return;
  }

  const normalizedEmail = isValidEmailAddress(rawEmail)
    ? rawEmail
    : `${rawPhone.replace(/[^0-9]/g, '')}@member.roarcoffee.vn`;

  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existingEmail) {
    res.status(409).json({ error: 'Số điện thoại hoặc email này đã có tài khoản ROAR CLUB. Vui lòng đăng nhập.' });
    return;
  }
  if (rawPhone.length >= 8) {
    const existingPhone = db.prepare('SELECT id FROM users WHERE REPLACE(phone, " ", "") = ?').get(rawPhone);
    if (existingPhone) {
      res.status(409).json({ error: 'Số điện thoại này đã đăng ký thành viên ROAR CLUB. Vui lòng đăng nhập.' });
      return;
    }
  }

  const rawReferrer = referralCode ? findReferrerByCode(referralCode) : undefined;
  const isSelf =
    rawReferrer &&
    (String(rawReferrer.email || '').trim().toLowerCase() === normalizedEmail ||
      (rawPhone.length >= 8 && String(rawReferrer.phone || '').replace(/\s+/g, '') === rawPhone));
  const referrerRow = rawReferrer && !isSelf ? rawReferrer : undefined;

  const memberCode = `RC-MEM-${Math.floor(100000 + Math.random() * 900000)}`;
  const ownRefCode = `ROAR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const cardType: 'roar_club' | 'roar_neighbor' = issueNeighborCard ? 'roar_neighbor' : 'roar_club';
  let cardNumber = generateRoarCardSerial(cardType);
  for (let i = 0; i < 6; i++) {
    if (!db.prepare('SELECT id FROM issued_member_cards WHERE card_number = ?').get(cardNumber)) break;
    cardNumber = generateRoarCardSerial(cardType);
  }
  const promoCode = referrerRow ? 'ROARINVITE15' : 'ROARWELCOME10';

  const { userId, totalStartPts, issuedCard } = db.transaction(() => {
    const result = db
      .prepare(`
        INSERT INTO users (email, password_hash, full_name, phone, role, member_code, tier, email_verified, verification_token, company_name, referral_code, referred_by_user_id)
        VALUES (?, ?, ?, ?, 'customer', ?, 'ROAR Member', 1, NULL, '', ?, ?)
      `)
      .run(
        normalizedEmail,
        hashPassword(password),
        fullName,
        rawPhone,
        memberCode,
        ownRefCode,
        referrerRow ? referrerRow.id : null
      );

    const newUserId = Number(result.lastInsertRowid);
    const baseWelcomePts = 50;
    db.prepare(`
      INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
      VALUES (?, NULL, 'earn_available', ?, 'welcome_bonus', ?, ?)
    `).run(
      newUserId,
      baseWelcomePts,
      'Quà chào mừng thành viên mới gia nhập qua Visual QR ROAR CLUB',
      'Welcome bonus points on Visual QR ROAR CLUB onboarding'
    );

    let extraRefPts = 0;
    if (referrerRow) {
      const refResult = linkNewUserReferral({
        referrer: referrerRow,
        refereeUserId: newUserId,
        refereeEmail: normalizedEmail,
        refereeName: fullName,
        refereePhone: rawPhone,
        sourceNoteVi: `Thưởng lời mời QR từ ${referrerRow.full_name} (Nhánh F1 · ${referrerRow.referral_code})`,
        sourceNoteEn: `Visual QR Invite Bonus from ${referrerRow.full_name} (F1 · ${referrerRow.referral_code})`,
      });
      extraRefPts = refResult.refereeBonusPts;
    }

    const cardIns = db
      .prepare(
        `INSERT INTO issued_member_cards (
          user_id, card_type, card_number, holder_name, phone, email, tier_name, neighborhood_area, favorite_drink, welcome_voucher
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        newUserId,
        cardType,
        cardNumber,
        fullName,
        rawPhone,
        normalizedEmail,
        cardType === 'roar_neighbor' ? 'Hàng Xóm Thân Thiết' : 'ROAR Member',
        neighborhoodArea,
        favoriteDrink,
        promoCode
      );
    const cardRow = db.prepare('SELECT * FROM issued_member_cards WHERE id = ?').get(cardIns.lastInsertRowid);

    const totalPts = baseWelcomePts + extraRefPts;
    createUserNotification(newUserId, {
      titleVi: `Chào mừng ${fullName} đến với ROAR CLUB (+${totalPts} điểm)!`,
      titleEn: `Welcome ${fullName} to ROAR CLUB (+${totalPts} pts)!`,
      messageVi: referrerRow
        ? `Bạn đã kích hoạt thẻ ${cardNumber}, kết nối F1 cùng ${referrerRow.full_name} và mở khóa mã ưu đãi ${promoCode} (-15%) tại trang Ưu đãi.`
        : `Bạn đã kích hoạt thẻ ${cardNumber} kèm mã ưu đãi ${promoCode} (-10%).`,
      messageEn: referrerRow
        ? `Activated card ${cardNumber}, linked as F1 under ${referrerRow.full_name}, and unlocked ${promoCode} (-15%) on Promotions.`
        : `Activated card ${cardNumber} with welcome code ${promoCode} (-10%).`,
      category: 'loyalty',
      linkUrl: '/promotions',
    });

    return { userId: newUserId, totalStartPts: totalPts, issuedCard: cardRow };
  })();

  scheduleSnapshotSync(db);
  const token = signSessionToken({ userId, email: normalizedEmail, role: 'customer' });
  setSessionCookie(req, res, token);

  res.status(201).json({
    ok: true,
    token,
    promoCode,
    promotionsUrl: `/promotions?promo=${promoCode}&ref=${ownRefCode}`,
    card: issuedCard,
    inviter: referrerRow
      ? { fullName: referrerRow.full_name, referralCode: referrerRow.referral_code, tier: referrerRow.tier }
      : null,
    user: {
      id: userId,
      email: normalizedEmail,
      fullName,
      phone: rawPhone,
      role: 'customer',
      memberCode,
      referralCode: ownRefCode,
      tier: 'ROAR Member',
      emailVerified: true,
      points: { available: totalStartPts, pending: 0, redeemed: 0, expired: 0, expiringSoon: 0 },
      walletBalanceVnd: 0,
    },
  });
});

// ---------- OPS POS MEMBER CARD CHECK-IN ----------
app.get('/api/ops/cards/checkins', requirePermission('orders', 'customers', 'overview'), (_req, res) => {
  const recent = db
    .prepare('SELECT * FROM member_card_checkins ORDER BY created_at DESC, id DESC LIMIT 40')
    .all();
  const todayCount = (
    db.prepare("SELECT COUNT(*) as c FROM member_card_checkins WHERE date(created_at) = date('now')").get() as { c: number }
  ).c;
  const freeCupsToday = (
    db
      .prepare("SELECT COUNT(*) as c FROM member_card_checkins WHERE redeemed_free_cup = 1 AND date(created_at) = date('now')")
      .get() as { c: number }
  ).c;
  res.json({ ok: true, recent, todayCount, freeCupsToday });
});

app.post('/api/ops/cards/checkin', requirePermission('orders', 'customers', 'overview'), (req: AuthedRequest, res) => {
  const rawCode = String(req.body?.cardNumber || '').trim().toUpperCase();
  const codeMatch = rawCode.match(/(?:RC|RN)26-[A-Z0-9]{4}-[A-Z0-9]{4}/);
  const cardNumber = codeMatch ? codeMatch[0] : rawCode.replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  const redeemFreeCup = Boolean(req.body?.redeemFreeCup);
  const locationName = String(req.body?.locationName || 'ROAR Flagship Roastery').trim().slice(0, 80);
  const note = String(req.body?.note || '').trim().replace(/[<>]/g, '').slice(0, 160);

  if (!cardNumber) {
    res.status(400).json({ error: 'Vui lòng quét hoặc nhập mã thẻ hợp lệ (VD: RC26-... hoặc RN26-...).' });
    return;
  }
  const card = db.prepare('SELECT * FROM issued_member_cards WHERE card_number = ?').get(cardNumber) as any;
  if (!card) {
    res.status(404).json({ error: `Không tìm thấy thẻ ${cardNumber} trên hệ thống ROAR COFFEE®.` });
    return;
  }
  if (card.status !== 'active') {
    res.status(400).json({ error: `Thẻ ${cardNumber} hiện đang tạm khóa (${card.status}).` });
    return;
  }

  if (redeemFreeCup) {
    if (card.card_type !== 'roar_neighbor') {
      res.status(400).json({ error: 'Chỉ Thẻ Hàng Xóm ROAR (RN26) mới có suất ly thử miễn phí hàng tháng.' });
      return;
    }
    const usedThisMonth = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM member_card_checkins
           WHERE card_number = ? AND redeemed_free_cup = 1 AND strftime('%Y-%m', created_at) = strftime('%Y-%m', 'now')`
        )
        .get(cardNumber) as { c: number }
    ).c;
    if (usedThisMonth > 0) {
      res.status(400).json({ error: 'Thẻ Hàng Xóm này đã nhận ly thử miễn phí trong tháng này rồi.' });
      return;
    }
  }

  const pointsAwarded = 10;
  const ins = db
    .prepare(
      `INSERT INTO member_card_checkins (
        card_id, card_number, card_type, holder_name, staff_user_id, location_name, redeemed_free_cup, points_awarded, note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      card.id,
      card.card_number,
      card.card_type,
      card.holder_name,
      req.authUser?.userId || null,
      locationName,
      redeemFreeCup ? 1 : 0,
      pointsAwarded,
      note
    );

  if (card.user_id) {
    db.prepare(
      `INSERT INTO points_ledger (user_id, order_id, entry_type, points, source, description_vi, description_en)
       VALUES (?, NULL, 'earn_available', ?, 'daily_checkin', ?, ?)`
    ).run(
      card.user_id,
      pointsAwarded,
      `Check-in thẻ ${card.card_number} tại ${locationName}${redeemFreeCup ? ' · Đổi ly thử Hàng Xóm 0₫' : ''}`,
      `In-store card check-in ${card.card_number} at ${locationName}${redeemFreeCup ? ' · Redeemed Monthly Free Cup' : ''}`
    );
    syncUserTierInDb(card.user_id);
  }

  const checkin = db.prepare('SELECT * FROM member_card_checkins WHERE id = ?').get(ins.lastInsertRowid);
  res.json({ ok: true, checkin, card, pointsAwarded });
});

// ---------- CORPORATE GIFTING QUOTE ----------
app.post('/api/corporate-gifts/quote', (req, res) => {
  const companyName = String(req.body?.companyName || '').trim().replace(/[<>]/g, '').slice(0, 100);
  const contactName = String(req.body?.contactName || '').trim().replace(/[<>]/g, '').slice(0, 80);
  const phone = String(req.body?.phone || '').trim().replace(/[^0-9+]/g, '').slice(0, 20);
  const email = String(req.body?.email || '').trim().slice(0, 120);
  const budgetPerBox = Math.max(150000, Math.min(5000000, Math.round(Number(req.body?.budgetPerBox || 450000))));
  const quantity = Math.max(10, Math.min(10000, Math.round(Number(req.body?.quantity || 50))));
  const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 12) : [];
  const greetingNote = String(req.body?.greetingNote || '').trim().replace(/[<>]/g, '').slice(0, 240);

  if (companyName.length < 2 || contactName.length < 2 || phone.length < 8) {
    res.status(400).json({ error: 'Vui lòng nhập Tên doanh nghiệp, Người liên hệ và Số điện thoại.' });
    return;
  }

  const discountPct =
    quantity >= 1000 ? 22 : quantity >= 500 ? 18 : quantity >= 200 ? 14 : quantity >= 100 ? 10 : quantity >= 50 ? 7 : 5;
  const subtotalVnd = budgetPerBox * quantity;
  const finalTotalVnd = Math.round(subtotalVnd * (1 - discountPct / 100));
  const quoteCode = `RC-CORP-${new Date().getFullYear().toString().slice(-2)}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const ins = db
    .prepare(
      `INSERT INTO corporate_gift_quotes (
        quote_code, company_name, contact_name, phone, email, budget_per_box, quantity, discount_pct, subtotal_vnd, final_total_vnd, items_json, greeting_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      quoteCode,
      companyName,
      contactName,
      phone,
      email,
      budgetPerBox,
      quantity,
      discountPct,
      subtotalVnd,
      finalTotalVnd,
      JSON.stringify(items),
      greetingNote
    );

  const quote = db.prepare('SELECT * FROM corporate_gift_quotes WHERE id = ?').get(ins.lastInsertRowid);
  syncWebsiteLeadToErpRealtime({
    code: quoteCode,
    fullName: contactName || companyName,
    phone,
    email,
    companyName,
    sourceChannel: 'Website Quà Doanh Nghiệp',
    inquiryType: 'corporate_gift',
    expectedValueVnd: finalTotalVnd,
    notes: `Báo giá ${quantity} hộp quà · Chiết khấu ${discountPct}% · Tổng ${finalTotalVnd.toLocaleString('vi-VN')}₫${greetingNote ? ` · ${greetingNote}` : ''}`,
  });
  res.status(201).json({ ok: true, quote });
});

// ---------- ADMIN CMS: CARDS, FARM RSVPS, DISPATCHES & CORPORATE QUOTES ----------
app.get('/api/admin/farm-membership/overview', requirePermission('customers', 'promotions', 'overview'), (_req, res) => {
  const cards = db.prepare('SELECT * FROM issued_member_cards ORDER BY issued_at DESC, id DESC LIMIT 120').all();
  const rsvps = db.prepare('SELECT * FROM farm_experience_rsvps ORDER BY created_at DESC, id DESC LIMIT 80').all();
  const trees = db.prepare('SELECT * FROM farm_tree_adoptions ORDER BY created_at DESC, id DESC LIMIT 80').all();
  const dispatches = db.prepare('SELECT * FROM farm_seasonal_dispatches ORDER BY created_at DESC, id DESC LIMIT 40').all();
  const checkins = db.prepare('SELECT * FROM member_card_checkins ORDER BY created_at DESC, id DESC LIMIT 40').all();
  const quotes = db.prepare('SELECT * FROM corporate_gift_quotes ORDER BY created_at DESC, id DESC LIMIT 40').all();
  res.json({ ok: true, cards, rsvps, trees, dispatches, checkins, quotes });
});

app.patch('/api/admin/farm-membership/cards/:id/status', requirePermission('customers', 'promotions'), (req, res) => {
  const id = Number(req.params.id || 0);
  const status = req.body?.status === 'suspended' ? 'suspended' : 'active';
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ error: 'ID thẻ không hợp lệ.' });
    return;
  }
  db.prepare('UPDATE issued_member_cards SET status = ? WHERE id = ?').run(status, id);
  const updated = db.prepare('SELECT * FROM issued_member_cards WHERE id = ?').get(id);
  res.json({ ok: true, card: updated });
});

app.patch('/api/admin/farm-membership/rsvps/:id/status', requirePermission('customers', 'promotions'), (req, res) => {
  const id = Number(req.params.id || 0);
  const raw = String(req.body?.status || 'confirmed');
  const status = ['confirmed', 'attended', 'cancelled'].includes(raw) ? raw : 'confirmed';
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ error: 'ID đăng ký không hợp lệ.' });
    return;
  }
  db.prepare('UPDATE farm_experience_rsvps SET status = ? WHERE id = ?').run(status, id);
  const updated = db.prepare('SELECT * FROM farm_experience_rsvps WHERE id = ?').get(id);
  res.json({ ok: true, rsvp: updated });
});

app.post('/api/admin/farm-membership/dispatches', requirePermission('customers', 'promotions', 'overview'), (req, res) => {
  const plotCode = String(req.body?.plotCode || 'cau-dat-arabica').trim().slice(0, 48);
  const seasonLabel = String(req.body?.seasonLabel || 'Vụ mùa mới').trim().slice(0, 60);
  const titleVi = String(req.body?.titleVi || '').trim().replace(/[<>]/g, '').slice(0, 140);
  const titleEn = String(req.body?.titleEn || titleVi).trim().replace(/[<>]/g, '').slice(0, 140);
  const summaryVi = String(req.body?.summaryVi || '').trim().replace(/[<>]/g, '').slice(0, 400);
  const summaryEn = String(req.body?.summaryEn || summaryVi).trim().replace(/[<>]/g, '').slice(0, 400);
  const moistureNote = String(req.body?.moistureNote || 'Độ ẩm 11.4%').trim().slice(0, 60);

  if (titleVi.length < 4 || summaryVi.length < 8) {
    res.status(400).json({ error: 'Vui lòng nhập tiêu đề và tóm tắt bản tin mùa vụ.' });
    return;
  }

  const ins = db
    .prepare(
      `INSERT INTO farm_seasonal_dispatches (plot_code, season_label, title_vi, title_en, summary_vi, summary_en, moisture_note)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(plotCode, seasonLabel, titleVi, titleEn, summaryVi, summaryEn, moistureNote);

  const dispatch = db.prepare('SELECT * FROM farm_seasonal_dispatches WHERE id = ?').get(ins.lastInsertRowid);
  res.status(201).json({ ok: true, dispatch });
});

app.get('/api/admin/production-readiness', requirePermission('overview'), (_req: AuthedRequest, res) => {
  try {
    const activeProducts = Number(
      (db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'active'").get() as any)?.c || 0
    );
    const outOfStockProducts = Number(
      (db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'active' AND inventory <= 0 AND category != 'gift_voucher'").get() as any)?.c || 0
    );
    const missingImageProducts = Number(
      (db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'active' AND (image_key IS NULL OR TRIM(image_key) = '')").get() as any)?.c || 0
    );
    const totalOrders = Number((db.prepare('SELECT COUNT(*) as c FROM orders').get() as any)?.c || 0);
    const totalUsers = Number((db.prepare('SELECT COUNT(*) as c FROM users').get() as any)?.c || 0);
    const activePromos = Number((db.prepare('SELECT COUNT(*) as c FROM promotions WHERE active = 1').get() as any)?.c || 0);
    const dbFilePath = path.join(ACTIVE_DATA_DIR, 'roar_coffee.db');
    const dbSizeMb = fs.existsSync(dbFilePath)
      ? Math.round((fs.statSync(dbFilePath).size / (1024 * 1024)) * 100) / 100
      : 0;
    const snapshotPath = path.resolve(process.cwd(), 'public/roar-snapshot.json');
    const snapshotUpdatedAt = fs.existsSync(snapshotPath)
      ? fs.statSync(snapshotPath).mtime.toISOString()
      : null;

    const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    const hasAlerts = Boolean(
      (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) || process.env.RESEND_API_KEY
    );
    const hasVietQrWebhook = Boolean(process.env.ROAR_VIETQR_WEBHOOK_SECRET);
    const hasShippingCarrier = Boolean(
      process.env.GHN_API_TOKEN || process.env.GHTK_API_TOKEN || process.env.VIETTELPOST_API_TOKEN
    );
    const hasFirebaseConfig = fs.existsSync(path.resolve(process.cwd(), 'firebase-applet-config.json'));

    const checks = [
      {
        id: 'auth_secret',
        category: 'security',
        critical: true,
        status: IS_AUTH_SECRET_CONFIGURED ? 'pass' : 'warn',
        labelVi: 'Khóa ký phiên đăng nhập (AUTH_SECRET)',
        labelEn: 'Session Signing Secret (AUTH_SECRET)',
        detailVi: IS_AUTH_SECRET_CONFIGURED
          ? 'Đã thiết lập khóa bí mật riêng trong biến môi trường — giữ phiên đăng nhập ổn định khi khởi động lại.'
          : 'Đang dùng khóa ngẫu nhiên an toàn trong RAM. Nên đặt AUTH_SECRET (≥32 ký tự) trong Secrets để không mất phiên khi deploy mới.',
        detailEn: IS_AUTH_SECRET_CONFIGURED
          ? 'Dedicated secret configured in environment — sessions persist across restarts.'
          : 'Using secure ephemeral random key in memory. Set AUTH_SECRET (32+ chars) in Secrets for persistent sessions across restarts.',
      },
      {
        id: 'persistent_storage',
        category: 'database',
        critical: true,
        status: IS_EXTERNAL_DATA_DIR ? 'pass' : 'warn',
        labelVi: 'Ổ lưu trữ cơ sở dữ liệu bền vững (ROAR_DATA_DIR)',
        labelEn: 'Persistent Data Volume (ROAR_DATA_DIR)',
        detailVi: IS_EXTERNAL_DATA_DIR
          ? `Đã gắn ổ dữ liệu bền vững (${dbSizeMb} MB) + SQLite busy_timeout 5s.`
          : `Đang lưu tại thư mục cục bộ (${dbSizeMb} MB). Hãy gắn ROAR_DATA_DIR hoặc bật Cloud Vault Sync trước khi chạy lượng đơn lớn.`,
        detailEn: IS_EXTERNAL_DATA_DIR
          ? `Mounted persistent data directory (${dbSizeMb} MB) with 5s SQLite busy_timeout.`
          : `Using local directory (${dbSizeMb} MB). Mount ROAR_DATA_DIR or use Production Cloud Vault sync for zero-loss redeploys.`,
      },
      {
        id: 'firebase_cloud',
        category: 'database',
        critical: true,
        status: hasFirebaseConfig ? 'pass' : 'warn',
        labelVi: 'Kết nối Cloud Firestore & Đồng bộ Đơn hàng/Ví',
        labelEn: 'Cloud Firestore Sync & Auth Ready',
        detailVi: hasFirebaseConfig
          ? 'Đã liên kết dự án Firebase Firestore & đồng bộ đầy đủ quy tắc bảo mật.'
          : 'Chưa phát hiện cấu hình Firebase Cloud.',
        detailEn: hasFirebaseConfig
          ? 'Firebase Firestore project linked with synchronized security rules.'
          : 'Firebase Cloud configuration not detected.',
      },
      {
        id: 'catalog_health',
        category: 'catalog',
        critical: true,
        status: activeProducts > 0 && missingImageProducts === 0 && outOfStockProducts === 0 ? 'pass' : 'warn',
        labelVi: 'Sức khỏe danh mục sản phẩm & tồn kho',
        labelEn: 'Catalog Health & Inventory Readiness',
        detailVi: `${activeProducts} sản phẩm đang bán · ${missingImageProducts} thiếu ảnh · ${outOfStockProducts} hết tồn kho.`,
        detailEn: `${activeProducts} active products · ${missingImageProducts} missing images · ${outOfStockProducts} out of stock.`,
      },
      {
        id: 'vietqr_auto',
        category: 'payments',
        critical: false,
        status: hasVietQrWebhook ? 'pass' : 'info',
        labelVi: 'Tự động đối soát chuyển khoản VietQR (SePay/Casso)',
        labelEn: 'Automated VietQR Reconciliation Webhook',
        detailVi: hasVietQrWebhook
          ? 'Đã bật khóa xác thực webhook đối soát tự động.'
          : 'Chưa gắn webhook tự động — vẫn nhận chuyển khoản VietQR & duyệt tay 1 chạm trong Admin.',
        detailEn: hasVietQrWebhook
          ? 'Webhook secret configured for instant auto-reconciliation.'
          : 'Manual 1-click verification active; optionally set ROAR_VIETQR_WEBHOOK_SECRET for auto-settlement.',
      },
      {
        id: 'alerts',
        category: 'operations',
        critical: false,
        status: hasAlerts ? 'pass' : 'info',
        labelVi: 'Cảnh báo đơn hàng mới tức thì (Telegram / Resend Email)',
        labelEn: 'Instant Order Alerts (Telegram / Resend Email)',
        detailVi: hasAlerts
          ? 'Đã kết nối kênh cảnh báo đơn hàng & yêu cầu B2B tự động.'
          : 'Chưa cấu hình Telegram/Resend — vẫn nhận thông báo trực tiếp trong chuông Admin.',
        detailEn: hasAlerts
          ? 'Real-time Telegram/Email alert channels active.'
          : 'Optional: add TELEGRAM_BOT_TOKEN or RESEND_API_KEY for instant phone/email alerts.',
      },
      {
        id: 'ai_concierge',
        category: 'ai',
        critical: false,
        status: hasGemini ? 'pass' : 'info',
        labelVi: 'Trợ lý AI Barista & Dịch thuật tự động',
        labelEn: 'AI Barista Concierge & Auto-Translation',
        detailVi: hasGemini
          ? 'Đã cấu hình khóa máy chủ cho AI Barista, Soi Hạt & Giọng đọc.'
          : 'Chưa có GEMINI_API_KEY — các tính năng bán hàng vẫn hoạt động bình thường, AI dùng phản hồi dự phòng.',
        detailEn: hasGemini
          ? 'Server-side AI key active for Barista Concierge, Vision & TTS.'
          : 'Set GEMINI_API_KEY in Secrets to enable live AI Barista & Vision features.',
      },
      {
        id: 'shipping_carriers',
        category: 'operations',
        critical: false,
        status: hasShippingCarrier ? 'pass' : 'info',
        labelVi: 'Kết nối API Vận chuyển (GHN / GHTK / Viettel Post)',
        labelEn: 'Shipping Carrier Live APIs (GHN / GHTK / VTP)',
        detailVi: hasShippingCarrier
          ? 'Đã kết nối ít nhất 1 đơn vị vận chuyển thực tế.'
          : 'Đang dùng bảng cước nội bộ + xuất CSV vận đơn GHN/GHTK hàng loạt trong Admin.',
        detailEn: hasShippingCarrier
          ? 'At least one live shipping carrier token configured.'
          : 'Using smart local shipping tiers + bulk GHN/GHTK CSV export in Admin.',
      },
    ];

    const weights = checks.reduce((acc, c) => acc + (c.critical ? 20 : 10), 0);
    const earned = checks.reduce(
      (acc, c) => acc + (c.status === 'pass' ? (c.critical ? 20 : 10) : c.status === 'info' ? 5 : 0),
      0
    );
    const scorePct = weights > 0 ? Math.min(100, Math.round((earned / weights) * 100)) : 100;

    res.json({
      ok: true,
      env: IS_PROD ? 'production' : 'development',
      scorePct,
      uptimeSec: Math.round(process.uptime()),
      metrics: {
        activeProducts,
        outOfStockProducts,
        missingImageProducts,
        totalOrders,
        totalUsers,
        activePromos,
        dbSizeMb,
        snapshotUpdatedAt,
      },
      checks,
      checkedAt: new Date().toISOString(),
    });
  } catch {
    res.status(500).json({ error: 'Không thể kiểm tra trạng thái sẵn sàng Production.' });
  }
});

app.get('/api/health', (_req, res) => {
  try {
    const ping = db.prepare('SELECT 1 as ok').get() as { ok?: number } | undefined;
    const activeProducts = Number(
      (db.prepare("SELECT COUNT(*) as c FROM products WHERE status = 'active'").get() as any)?.c || 0
    );
    res.status(200).json({
      ok: ping?.ok === 1,
      db: 'connected',
      env: IS_PROD ? 'production' : 'development',
      uptimeSec: Math.round(process.uptime()),
      activeProducts,
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      ok: false,
      db: 'unavailable',
      env: IS_PROD ? 'production' : 'development',
      timestamp: new Date().toISOString(),
    });
  }
});

registerAlpha3StableRoutes(app, {
  db,
  isExternalDataDir: IS_EXTERNAL_DATA_DIR,
  isAuthSecretConfigured: IS_AUTH_SECRET_CONFIGURED,
});

registerProductionOpsRoutes(app, db);

// Global JSON Error Middleware (catches malformed JSON 400 and unexpected API errors cleanly)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!err) {
    next();
    return;
  }
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    res.status(400).json({ error: 'Invalid JSON request payload' });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request payload exceeds size limit' });
    return;
  }
  console.error(`[Unhandled Express Error] ${req.method} ${req.path}:`, err?.message || err);
  if (req.path.startsWith('/api/')) {
    res.status(500).json({ error: 'Internal server error' });
    return;
  }
  res.status(500).type('text/plain').send('Internal Server Error');
});

// ---------- VITE / STATIC SERVING ----------
async function startServer() {
  const httpServer = http.createServer(app);
  httpServer.on('error', (err) => {
    console.error('[HTTP server error]', err);
  });
  attachRealtimeWebSocketServer(httpServer);
  registerRoarErpSuite(app, httpServer);
  const distDir = path.resolve(process.cwd(), 'dist');
  const useProdStatic = IS_PROD && fs.existsSync(distDir);
  const disableHmr = process.env.DISABLE_HMR === 'true';

  if (useProdStatic) {
    const indexHtmlPath = path.join(distDir, 'index.html');
    let cachedIndexHtml: string | null = null;
    const getIndexHtmlTemplate = () => {
      if (!cachedIndexHtml && fs.existsSync(indexHtmlPath)) {
        cachedIndexHtml = fs.readFileSync(indexHtmlPath, 'utf-8');
      }
      return cachedIndexHtml || '';
    };

    app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src/assets'), { maxAge: '7d', etag: true }));
    app.use(
      express.static(distDir, {
        index: false,
        etag: true,
        setHeaders(res, filePath) {
          if (/(?:index\.html|sw\.js|registerSW\.js|manifest\.webmanifest)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (/[\\/]assets[\\/]/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(?:png|jpe?g|webp|avif|svg|ico|woff2?|mp3|wav)$/i.test(filePath)) {
            res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found' });
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      if (isPrivateNoIndexPath(req.path)) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      }
      const template = getIndexHtmlTemplate();
      if (!template) {
        res.sendFile(indexHtmlPath);
        return;
      }
      try {
        const html = injectServerRouteSeo(template, req, db);
        res.type('text/html; charset=utf-8').send(html);
      } catch {
        res.sendFile(indexHtmlPath);
      }
    });
  } else {
    let viteInstance: Awaited<ReturnType<typeof import('vite')['createServer']>> | null = null;
    let viteReadyPromise: Promise<Awaited<ReturnType<typeof import('vite')['createServer']>>> | null = null;

    const getVite = () => {
      if (viteInstance) return Promise.resolve(viteInstance);
      if (!viteReadyPromise) {
        viteReadyPromise = (async () => {
          const { createServer: createViteServer } = await import('vite');
          const vite = await createViteServer({
            server: {
              middlewareMode: true,
              allowedHosts: true,
              hmr: disableHmr ? false : true,
              ws: disableHmr ? false : { server: httpServer },
              watch: disableHmr ? null : {},
            },
            appType: 'spa',
          });
          viteInstance = vite;
          return vite;
        })();
        viteReadyPromise.catch((err) => {
          viteReadyPromise = null;
          console.error('[Vite dev middleware failed to initialize]', err);
        });
      }
      return viteReadyPromise;
    };

    if (disableHmr) {
      // Vite 8 still serves /@vite/client with a WebSocket connect call on port 24678
      // even when hmr: false & ws: false; replace the WebSocket transport with a no-op
      // connected transport so transport.connect succeeds and import.meta.hot.send never throws.
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const vite = viteInstance || (await getVite());
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) return next();
          const patchedCode = transformed.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
          );
          res
            .status(200)
            .set({
              'Content-Type': 'application/javascript; charset=utf-8',
              'Cache-Control': 'no-cache',
            })
            .send(patchedCode);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(async (req, res, next) => {
      try {
        const vite = viteInstance || (await getVite());
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });

    httpServer.once('listening', () => {
      setImmediate(() => {
        void getVite();
      });
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ROAR COFFEE platform listening on http://localhost:${PORT}`);
  });

  // Graceful Shutdown for Cloud Run / container rolling restarts
  let shuttingDown = false;
  const gracefulShutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Shutdown] Received ${signal} — closing HTTP server and SQLite cleanly...`);
    const forceTimer = setTimeout(() => {
      try {
        db.close();
      } catch {
        // ignore
      }
      process.exit(0);
    }, 8000);
    forceTimer.unref();

    httpServer.close(() => {
      try {
        db.close();
      } catch {
        // ignore
      }
      clearTimeout(forceTimer);
      process.exit(0);
    });
  };
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('[Fatal server startup error]', err);
  process.exit(1);
});
