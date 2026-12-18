import { loadStaticSnapshot, ROAR_MERCHANDISE_FALLBACK_PRODUCTS } from './staticFallback';
import { resolveProductCategories } from './productCategories';
import { getFirebaseAuth, isFirebaseAdminUser } from './firebaseClient';
import {
  deleteUploadedMediaAsset,
  loadUploadedMediaLibrary,
  saveUploadedMediaAsset,
  updateUploadedMediaAsset,
} from './mediaStorage';
import { calculateShippingFee, resolveVolumeTier } from './pricing';
import { ALL_ADMIN_PERMISSIONS } from './rbac';
import { buildLiveShippingTracking } from './shippingTracking';
import { handleStaticGiftFallback, listStaticGiftCardsForAdmin } from './staticGiftRuntime';
import { handleStaticSocialFlowApi } from './staticSocialflowRuntime';
import {
  isValidStaticOtpEmail,
  issueStaticOtpChallenge,
  normalizeStaticOtpEmail,
  verifyStaticOtpChallenge,
  type StaticOtpPurpose,
} from './staticOtpRuntime';
import {
  getTierIndexByName,
  normalizeMembershipTierName,
  resolveEffectiveMembershipTier,
  ROAR_MEMBERSHIP_TIERS,
} from './membershipTiers';
import {
  DEFAULT_CHECKIN_SCHEDULE,
  DEFAULT_GAME_CONFIGS,
  DEFAULT_GAME_REWARDS,
  type CheckinScheduleDay,
  type GameKey,
} from './gamesCatalog';
import {
  getStaticDailyShareBonusCount,
  handleStaticViralRequest,
  recordStaticWeeklyTournamentScore,
} from './staticViralRuntime';
import { tryHandleStaticAffiliateApi } from './staticAffiliateRuntime';
import { tryHandleStaticEnterpriseApi } from './staticEnterpriseRuntime';
import { appendLocalAuditLog, tryHandleStaticProSuiteApi } from './staticProSuiteRuntime';
import { tryHandleStaticSpecialtySuiteApi } from './staticSpecialtySuiteRuntime';
import { handleStaticCommunityFallback } from './staticCommunityRuntime';
import {
  createWaxSealGiftCard,
  loadLocalGameProgressHub,
  loadWaxSealGiftCard,
  markWaxSealGiftClaimed,
  saveLocalGameProgressHub,
  syncCloudGameProgressHub,
} from './growthCloudService';
import {
  getDefaultCrmRules,
  sanitizeRuleKey,
  VALID_CRM_TRIGGERS,
  type CrmRuleRecord,
  type CrmRunRecord,
} from './crmCatalog';
import {
  deleteCrmRuleFromFirestore,
  loadCrmFromFirestore,
  logCrmRunToFirestore,
  syncAllRulesToFirestore,
  upsertCrmRuleToFirestore,
} from './crmCloudService';
import {
  adminApproveCloudWalletTopup,
  adminDeleteCloudInquiry,
  adminDeleteCloudNewsletter,
  adminSyncCloudWalletBalance,
  adminUpdateCloudInquiry,
  adminUpdateCloudOrderStatus,
  fetchCloudMemberSync,
  hydrateAdminDataFromFirestore,
  lookupCloudOrderTracking,
  lookupCloudOrderTrackingBatch,
  pushCloudInquiry,
  pushCloudMemberSignup,
  pushCloudNewsletter,
  pushCloudOrder,
  pushCloudPaymentConfirmation,
  pushCloudSubscription,
  pushCloudWalletTopup,
  pushCloudWalletWithdrawal,
  recoverCloudMemberByCredentials,
  syncMemberGameProgressToCloud,
  upsertCloudMemberVault,
} from './vercelCloudStore';
import {
  calculateF1CommissionRate,
  calculateF2CommissionRate,
  calculateMembershipCashbackRate,
  resolveSpecialPromoRule,
  ROAR_REFERRAL_POLICY_DEFAULT,
  type PointsLedgerRecord,
  type PointsLedgerSource,
  type ReferralLinkRecord,
  type RoarReferralPolicyConfig,
} from './referralEcosystem';
import { fireAdminNotify } from './vietqr';

const STATIC_STATE_KEY = 'roar_static_runtime_v1';
let lastAdminCloudHydrationMs = 0;

function formatCloudTs(raw: unknown): string {
  if (!raw) return new Date().toISOString().slice(0, 19).replace('T', ' ');
  if (typeof raw === 'string') return raw.slice(0, 19).replace('T', ' ');
  if (typeof (raw as { toDate?: () => Date })?.toDate === 'function') {
    return (raw as { toDate: () => Date }).toDate().toISOString().slice(0, 19).replace('T', ' ');
  }
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function applyCloudAuthorityToUser(
  state: StaticRuntimeState,
  user: StaticUserRecord,
  cloudSync: { approvedWalletVnd?: unknown; approvedPoints?: unknown; tier?: unknown }
): boolean {
  let changed = false;
  const cloudWallet = Math.max(0, Math.round(Number(cloudSync.approvedWalletVnd ?? 0)));
  const cloudPoints = Math.max(0, Math.round(Number(cloudSync.approvedPoints ?? 0)));
  const localSpentVnd = (state.walletTransactions || [])
    .filter((tx) => tx.user_id === user.id && tx.tx_type === 'spend' && Number(tx.amount_vnd || 0) < 0)
    .reduce((sum, tx) => sum + Math.abs(Number(tx.amount_vnd || 0)), 0);
  const effectiveCloudBal = Math.max(0, cloudWallet - localSpentVnd);

  const prevCloudWallet = typeof user._lastCloudWalletVnd === 'number' ? user._lastCloudWalletVnd : null;
  const prevCloudPoints = typeof user._lastCloudPoints === 'number' ? user._lastCloudPoints : null;

  if (prevCloudWallet === null) {
    if (effectiveCloudBal !== (user.walletBalance ?? 0) && (effectiveCloudBal > (user.walletBalance ?? 0) || (user.walletBalance ?? 0) === 0)) {
      user.walletBalance = effectiveCloudBal;
      changed = true;
    }
    user._lastCloudWalletVnd = cloudWallet;
    changed = true;
  } else if (prevCloudWallet !== cloudWallet) {
    // Cloud wallet authority changed (up OR down via admin adjustment/topup/withdrawal)
    user.walletBalance = effectiveCloudBal;
    user._lastCloudWalletVnd = cloudWallet;
    changed = true;
  }

  if (prevCloudPoints === null) {
    if (cloudPoints > (user.points ?? 0)) {
      user.points = cloudPoints;
      changed = true;
    }
    user._lastCloudPoints = cloudPoints;
    changed = true;
  } else if (prevCloudPoints !== cloudPoints) {
    user.points = cloudPoints;
    user._lastCloudPoints = cloudPoints;
    changed = true;
  }

  if (cloudSync.tier) {
    const normalized = normalizeMembershipTierName(String(cloudSync.tier));
    if (normalized !== user.tier && getTierIndexByName(normalized) >= getTierIndexByName(user.tier)) {
      user.tier = normalized;
      changed = true;
    }
  }
  return changed;
}

function syncOrderGiftDispatches(order: any): boolean {
  if (!order || !Array.isArray(order.gift_dispatches) || order.gift_dispatches.length === 0) return false;
  const status = String(order.order_status || '');
  const pay = String(order.payment_status || '');
  const isCancelled = status === 'Cancelled' || status === 'Returned';
  const isPaidOrCompleted = pay === 'paid' || pay === 'paid_wallet' || status === 'Completed';
  let changed = false;

  if (isCancelled) {
    order.gift_dispatches = order.gift_dispatches.map((d: any) => {
      if (d.status === 'pending_payment' || d.status === 'active') {
        changed = true;
        return { ...d, status: 'cancelled' };
      }
      return d;
    });
  } else if (isPaidOrCompleted) {
    order.gift_dispatches = order.gift_dispatches.map((d: any) => {
      if (d.status === 'pending_payment' || d.is_code_masked) {
        changed = true;
        return { ...d, status: d.status === 'pending_payment' ? 'active' : d.status, is_code_masked: false };
      }
      return d;
    });
  }
  return changed;
}

async function hydrateStaticStateFromCloud(state: StaticRuntimeState, force = false): Promise<boolean> {
  const now = Date.now();
  if (!force && now - lastAdminCloudHydrationMs < 15000) return false;
  const cloud = await hydrateAdminDataFromFirestore();
  if (!cloud) return false;
  lastAdminCloudHydrationMs = now;
  let dirty = false;

  // 1. Merge member signups (by lowercase email)
  for (const reg of cloud.memberSignups) {
    const email = String(reg.email || '').trim().toLowerCase();
    if (!email) continue;
    let existing = state.users.find((u) => u.email.toLowerCase() === email);
    if (!existing) {
      const nextId = Math.max(10, ...state.users.map((u) => u.id)) + 1;
      existing = {
        id: nextId,
        email,
        password: '',
        fullName: String(reg.fullName || email.split('@')[0]),
        phone: String(reg.phone || ''),
        role: reg.role === 'b2b_partner' ? 'b2b_partner' : 'customer',
        memberCode: String(reg.memberCode || `RC-MEM-${nextId}`),
        tier: String(reg.tier || 'ROAR Member'),
        emailVerified: true,
        companyName: String(reg.companyName || ''),
        b2bVerified: false,
        walletBalance: 0,
        points: 50,
        createdAt: formatCloudTs(reg.createdAt),
      };
      state.users.push(existing);
      dirty = true;
    }
  }

  // 2. Apply authoritative Cloud member wallet balances & points (bidirectional up/down)
  for (const syncDoc of cloud.memberSyncs) {
    const code = String(syncDoc.memberCode || '').trim();
    if (!code) continue;
    const matched = state.users.find((u) => u.memberCode === code);
    if (matched) {
      if (applyCloudAuthorityToUser(state, matched, syncDoc)) {
        dirty = true;
      }
    }
  }

  // 3. Merge Cloud orders (by order_number)
  for (const ord of cloud.orders) {
    const orderNo = String(ord.orderNumber || '').trim();
    if (!orderNo) continue;
    const exists = state.orders.find((o) => String(o.order_number || '') === orderNo);
    if (!exists) {
      const email = String(ord.customerEmail || '').trim().toLowerCase();
      const owner = state.users.find((u) => u.email.toLowerCase() === email);
      state.orders.unshift({
        id: Date.now() + Math.floor(Math.random() * 10000),
        order_number: orderNo,
        user_id: owner?.id || null,
        customer_name: String(ord.customerName || ''),
        customer_email: email,
        customer_phone: String(ord.customerPhone || ''),
        shipping_address: String(ord.shippingAddress || ''),
        currency: String(ord.currency || 'VND'),
        subtotal: Number(ord.subtotalVnd || 0),
        discount_amount: Number(ord.discountVnd || 0),
        points_redeemed: 0,
        points_discount: 0,
        shipping_fee: Number(ord.shippingFeeVnd || 0),
        total: Number(ord.totalVnd || 0),
        voucher_code: String(ord.voucherCode || ''),
        payment_method: String(ord.paymentMethod || 'bank_transfer'),
        payment_status: String(ord.paymentStatus || 'unpaid'),
        order_status: String(ord.orderStatus || 'Pending'),
        tracking_code: String(ord.trackingCode || ''),
        notes: String(ord.notes || ''),
        created_at: formatCloudTs(ord.createdAt),
        updated_at: formatCloudTs(ord.updatedAt),
        items: Array.isArray(ord.items)
          ? ord.items.map((it: any, i: number) => ({
              id: i + 1,
              sku: String(it.sku || ''),
              product_name_vi: String(it.name || ''),
              product_name_en: String(it.name || ''),
              variant_label: String(it.variant || ''),
              quantity: Number(it.quantity || 1),
              unit_price_vnd: Number(it.unitPriceVnd || 0),
              line_total_vnd: Number(it.lineTotalVnd || 0),
            }))
          : [],
      });
      dirty = true;
    } else {
      const cloudStatus = String(ord.orderStatus || exists.order_status);
      const cloudPay = String(ord.paymentStatus || exists.payment_status);
      if (exists.order_status !== cloudStatus || exists.payment_status !== cloudPay) {
        exists.order_status = cloudStatus;
        exists.payment_status = cloudPay;
        if (ord.trackingCode) exists.tracking_code = String(ord.trackingCode);
        dirty = true;
      }
      if (syncOrderGiftDispatches(exists)) {
        dirty = true;
      }
    }
  }

  // 4. Merge Cloud wallet top-up requests (by reference_code)
  const existingReqs = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];
  let reqsDirty = false;
  for (const topup of cloud.walletTopups) {
    const refCode = String(topup.refCode || '').trim();
    if (!refCode) continue;
    const found = existingReqs.find((r) => String(r.reference_code || '') === refCode);
    const email = String(topup.email || '').trim().toLowerCase();
    const owner = state.users.find((u) => u.email.toLowerCase() === email || u.memberCode === String(topup.memberCode || ''));
    if (!found) {
      existingReqs.unshift({
        id: Date.now() + Math.floor(Math.random() * 10000),
        user_id: owner?.id || 0,
        full_name: String(topup.fullName || owner?.fullName || 'ROAR Member'),
        email,
        member_code: String(topup.memberCode || owner?.memberCode || ''),
        amount_vnd: Number(topup.amountVnd || 0),
        bonus_pct: Number(topup.bonusPct || 0),
        bonus_vnd: Number(topup.bonusVnd || 0),
        total_credit_vnd: Number(topup.totalCreditVnd || 0),
        points_delta: Number(topup.pointsDelta || 0),
        reference_code: refCode,
        status: String(topup.status || 'pending'),
        created_at: formatCloudTs(topup.createdAt),
      });
      reqsDirty = true;
    } else if (topup.status && found.status !== topup.status) {
      found.status = String(topup.status);
      reqsDirty = true;
    }
  }
  if (reqsDirty) {
    state.settingsOverlay._wallet_requests = JSON.stringify(existingReqs);
    dirty = true;
  }

  // 5. Merge Cloud inquiries, Customer Payment Confirmations, and Wallet Withdrawal Requests
  const existingWithdrawals = (state.settingsOverlay._wallet_withdrawals
    ? JSON.parse(state.settingsOverlay._wallet_withdrawals)
    : []) as any[];
  let withdrawalsDirty = false;

  for (const inq of cloud.inquiries) {
    const inqId = String(inq.inquiryId || inq._docId || '');
    const email = String(inq.email || '').trim().toLowerCase();
    const msg = String(inq.message || '');
    const company = String(inq.companyName || '');

    // 5a. Hydrate customer bank transfer confirmations directly onto matching orders
    if (company === 'PAYMENT_CONFIRM' || msg.startsWith('[PAYMENT_CONFIRM]')) {
      try {
        const jsonPart = msg.replace(/^\[PAYMENT_CONFIRM\]\s*/, '');
        const parsed = JSON.parse(jsonPart);
        const orderNo = String(parsed.orderNumber || inq.productSku || '').trim().toUpperCase();
        const transferRef = String(parsed.transferReference || '').trim();
        const matchedOrder = state.orders.find((o) => String(o.order_number || '').trim().toUpperCase() === orderNo);
        if (matchedOrder) {
          if (matchedOrder.payment_status === 'unpaid' || matchedOrder.payment_status === 'awaiting_payment') {
            matchedOrder.payment_status = 'pending_verification';
            dirty = true;
          }
          if (transferRef && !String(matchedOrder.notes || '').includes(transferRef)) {
            matchedOrder.notes = [matchedOrder.notes, `[Mã GD khách báo: ${transferRef}]`].filter(Boolean).join(' ');
            dirty = true;
          }
        }
      } catch {
        // ignore malformed payload
      }
      continue;
    }

    // 5b. Hydrate customer wallet withdrawal requests into Admin's withdrawal queue
    if (company === 'WALLET_WITHDRAW' || msg.startsWith('[WALLET_WITHDRAW]')) {
      try {
        const jsonPart = msg.replace(/^\[WALLET_WITHDRAW\]\s*/, '');
        const parsed = JSON.parse(jsonPart);
        const refCode = String(parsed.referenceCode || inq.productSku || '').trim();
        if (refCode) {
          const mappedStatus =
            inq.status === 'won' ? 'approved' : inq.status === 'closed' ? 'rejected' : 'pending';
          const existingW = existingWithdrawals.find(
            (w) => String(w.reference_code || '') === refCode || (w._cloudId && w._cloudId === inqId)
          );
          const owner = state.users.find(
            (u) => u.email.toLowerCase() === email || u.memberCode === String(parsed.memberCode || '')
          );
          if (!existingW) {
            existingWithdrawals.unshift({
              id: Date.now() + Math.floor(Math.random() * 10000),
              _cloudId: inqId,
              user_id: owner?.id || 0,
              full_name: String(parsed.fullName || inq.contactName || owner?.fullName || 'ROAR Member'),
              email,
              member_code: String(parsed.memberCode || owner?.memberCode || ''),
              amount_vnd: Number(parsed.amountVnd || inq.estimatedVolume || 0),
              bank_name: String(parsed.bankName || ''),
              bank_account_number: String(parsed.bankAccountNumber || ''),
              bank_account_name: String(parsed.bankAccountName || ''),
              note: String(parsed.note || ''),
              reference_code: refCode,
              status: mappedStatus,
              created_at: formatCloudTs(inq.createdAt),
            });
            withdrawalsDirty = true;
          } else {
            if (!existingW._cloudId && inqId) {
              existingW._cloudId = inqId;
              withdrawalsDirty = true;
            }
            if (existingW.status !== mappedStatus && mappedStatus !== 'pending') {
              existingW.status = mappedStatus;
              withdrawalsDirty = true;
            }
          }
        }
      } catch {
        // ignore malformed payload
      }
      continue;
    }

    const existingInq = state.b2bInquiries.find(
      (b) => (b._cloudId && b._cloudId === inqId) || (String(b.email || '').toLowerCase() === email && String(b.message || '') === msg)
    );
    if (!existingInq) {
      state.b2bInquiries.unshift({
        id: Date.now() + Math.floor(Math.random() * 10000),
        _cloudId: inqId,
        inquiry_type: String(inq.inquiryType || 'contact'),
        company_name: company,
        contact_name: String(inq.contactName || ''),
        email,
        phone: String(inq.phone || ''),
        country: String(inq.country || 'Vietnam'),
        product_sku: String(inq.productSku || ''),
        estimated_volume: String(inq.estimatedVolume || ''),
        message: msg,
        status: String(inq.status || 'new'),
        quoted_price: '',
        admin_notes: String(inq.adminNotes || ''),
        created_at: formatCloudTs(inq.createdAt),
      });
      dirty = true;
    } else {
      if (!existingInq._cloudId && inqId) {
        existingInq._cloudId = inqId;
        dirty = true;
      }
      const cloudStatus = String(inq.status || existingInq.status);
      const cloudNotes = String(inq.adminNotes || '');
      if (existingInq.status !== cloudStatus || (cloudNotes && existingInq.admin_notes !== cloudNotes)) {
        existingInq.status = cloudStatus;
        if (cloudNotes) existingInq.admin_notes = cloudNotes;
        dirty = true;
      }
    }
  }
  if (withdrawalsDirty) {
    state.settingsOverlay._wallet_withdrawals = JSON.stringify(existingWithdrawals);
    dirty = true;
  }

  // 6. Merge Cloud newsletter subscribers
  for (const sub of cloud.newsletter) {
    const subId = String(sub.subId || sub._docId || '');
    const email = String(sub.email || '').trim().toLowerCase();
    if (!email) continue;
    const foundSub = state.newsletterSubscribers.find((n) => n.email.toLowerCase() === email);
    if (!foundSub) {
      state.newsletterSubscribers.unshift({
        id: Date.now() + Math.floor(Math.random() * 10000),
        _cloudId: subId,
        email,
        lang: sub.lang === 'en' ? 'en' : 'vi',
        created_at: formatCloudTs(sub.createdAt),
      });
      dirty = true;
    } else if (!foundSub._cloudId && subId) {
      foundSub._cloudId = subId;
      dirty = true;
    }
  }

  if (dirty) writeState(state);
  return dirty;
}

interface StaticUserRecord {
  id: number;
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: 'customer' | 'b2b_partner' | 'admin';
  adminRole?: string;
  adminPermissions?: string[];
  memberCode: string;
  tier: string;
  emailVerified: boolean;
  companyName?: string;
  b2bVerified?: boolean;
  walletBalance?: number;
  points?: number;
  addresses?: any[];
  referredByUserId?: number | null;
  referredByCode?: string;
  avatarUrl?: string;
  bio?: string;
  city?: string;
  birthday?: string;
  _lastCloudWalletVnd?: number;
  _lastCloudPoints?: number;
  createdAt: string;
}

interface StaticRuntimeState {
  users: StaticUserRecord[];
  orders: any[];
  b2bInquiries: any[];
  newsletterSubscribers: Array<{ id: number; _cloudId?: string; email: string; lang: string; created_at: string }>;
  settingsOverlay: Record<string, string>;
  productsOverlay: Record<number, any>;
  createdProducts: any[];
  walletTransactions: any[];
  checkins: Record<number, { streak: number; lastCheckinDate: string; history: any[] }>;
  productReviews?: Record<string, any[]>;
  gameConfigs?: any[];
  gameRewards?: any[];
  gamePlays?: any[];
  gameClaims?: any[];
  generatedPromos?: any[];
  checkinSchedule?: CheckinScheduleDay[];
  inventoryLogs?: any[];
  subscriptions?: any[];
  crmRules?: CrmRuleRecord[];
  crmRuns?: CrmRunRecord[];
  combos?: any[];
  pointsLedger?: PointsLedgerRecord[];
  referrals?: ReferralLinkRecord[];
  referralPolicy?: RoarReferralPolicyConfig;
  roastBatches?: any[];
  giftUnboxings?: any[];
  uploadedMedia?: Array<{
    id: number;
    filename: string;
    url: string;
    title: string;
    alt_text: string;
    mime_type: string;
    size_bytes: number;
    source_type: string;
    created_at: string;
  }>;
  userNotifications?: Array<{
    id: number;
    user_id: number;
    title_vi: string;
    title_en: string;
    message_vi: string;
    message_en: string;
    category: string;
    link_url: string;
    is_read: number;
    created_at: string;
  }>;
}

function getDefaultUsers(): StaticUserRecord[] {
  return [
    {
      id: 1,
      email: 'admin@roarcoffee.vn',
      password: 'RoarAdmin2026!',
      fullName: 'ROAR Super Admin',
      phone: '0904313192',
      role: 'admin',
      adminRole: 'super_admin',
      adminPermissions: [...ALL_ADMIN_PERMISSIONS],
      memberCode: 'RC-ADM-000001',
      tier: 'ROAR Reserve',
      emailVerified: true,
      createdAt: '2026-01-01 08:00:00',
    },
    {
      id: 2,
      email: 'customer@roarcoffee.vn',
      password: 'RoarMember2026!',
      fullName: 'Nguyễn Minh Quân',
      phone: '0912345678',
      role: 'customer',
      memberCode: 'RC-MEM-100001',
      tier: 'ROAR Member',
      emailVerified: true,
      createdAt: '2026-02-01 09:00:00',
    },
    {
      id: 3,
      email: 'taminhnghia.com@gmail.com',
      password: '',
      fullName: 'Tạ Minh Nghĩa (Super Admin)',
      phone: '',
      role: 'admin',
      adminRole: 'super_admin',
      adminPermissions: [...ALL_ADMIN_PERMISSIONS],
      memberCode: 'RC-ADM-0003',
      tier: 'ROAR Reserve',
      emailVerified: true,
      createdAt: '2026-01-02 08:00:00',
    },
  ];
}

function getDefaultOrders(): any[] {
  return [
    {
      id: 9001,
      order_number: 'RC-20261114-1892',
      user_id: 2,
      customer_name: 'Nguyễn Minh Khôi',
      customer_email: 'member@roarcoffee.vn',
      customer_phone: '0909 123 456',
      shipping_address: '12 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
      currency: 'VND',
      subtotal: 440000,
      discount_amount: 0,
      points_redeemed: 0,
      points_discount: 0,
      shipping_fee: 0,
      total: 440000,
      voucher_code: '',
      payment_method: 'momo',
      payment_status: 'paid',
      order_status: 'Shipping',
      tracking_code: 'GHN-ROAR-884210',
      notes: 'Đã đóng gói chống sốc',
      created_at: '2026-11-18 09:15:00',
      updated_at: '2026-11-20 10:30:00',
      items: [
        {
          id: 1,
          sku: 'RC-ESG-500',
          product_name_vi: 'ROAR Espresso Gold (Đại Bàng)',
          product_name_en: 'ROAR Espresso Gold (Eagle)',
          variant_label: '500g · Whole Bean (Gold)',
          quantity: 1,
          unit_price_vnd: 440000,
          line_total_vnd: 440000,
        },
      ],
    },
    {
      id: 9002,
      order_number: 'RC-20261115-2048',
      user_id: 2,
      customer_name: 'Nguyễn Minh Khôi',
      customer_email: 'member@roarcoffee.vn',
      customer_phone: '0909 123 456',
      shipping_address: '45 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
      currency: 'VND',
      subtotal: 390000,
      discount_amount: 50000,
      points_redeemed: 0,
      points_discount: 0,
      shipping_fee: 35000,
      total: 375000,
      voucher_code: 'ROARESPRESSO50',
      payment_method: 'vietqr',
      payment_status: 'pending_verification',
      order_status: 'Pending',
      tracking_code: '',
      notes: 'Giao giờ hành chính.',
      created_at: '2026-11-20 08:40:00',
      updated_at: '2026-11-20 08:40:00',
      items: [
        {
          id: 2,
          sku: 'RC-ESP-250',
          product_name_vi: 'ROAR Espresso (Cáo)',
          product_name_en: 'ROAR Espresso (Fox)',
          variant_label: '250g · Whole Bean',
          quantity: 2,
          unit_price_vnd: 195000,
          line_total_vnd: 390000,
        },
      ],
    },
    {
      id: 9003,
      order_number: 'RC-20261101-1001',
      user_id: 2,
      customer_name: 'Nguyễn Minh Khôi',
      customer_email: 'member@roarcoffee.vn',
      customer_phone: '0909 123 456',
      shipping_address: '12 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
      currency: 'VND',
      subtotal: 490000,
      discount_amount: 0,
      points_redeemed: 0,
      points_discount: 0,
      shipping_fee: 0,
      total: 490000,
      voucher_code: '',
      payment_method: 'bank_transfer',
      payment_status: 'confirmed_demo',
      order_status: 'Completed',
      tracking_code: 'VN-DEMO-1001',
      notes: '',
      created_at: '2026-11-01 10:00:00',
      updated_at: '2026-11-03 14:20:00',
      items: [
        {
          id: 3,
          sku: 'RC-RES-250',
          product_name_vi: 'ROAR Signature Reserve (Báo Đen)',
          product_name_en: 'ROAR Signature Reserve (Black Panther)',
          variant_label: '250g · Signature Tin (Whole Bean)',
          quantity: 1,
          unit_price_vnd: 490000,
          line_total_vnd: 490000,
        },
      ],
    },
  ];
}

function ensureNormalizedUsers(rawUsers: StaticUserRecord[]): StaticUserRecord[] {
  const normalized = rawUsers.map((u: StaticUserRecord) => {
    const isAdmin = u.role === 'admin';
    const adminRole = isAdmin
      ? u.adminRole && u.adminRole !== 'none'
        ? u.adminRole
        : 'super_admin'
      : 'none';
    const adminPermissions =
      adminRole === 'super_admin'
        ? [...ALL_ADMIN_PERMISSIONS]
        : Array.isArray(u.adminPermissions)
          ? u.adminPermissions
          : [];
    return {
      ...u,
      adminRole,
      adminPermissions,
      tier: normalizeMembershipTierName(u.tier),
    };
  });

  const bootstrapAdmins = [
    {
      email: 'taminhnghia.com@gmail.com',
      fullName: 'Tạ Minh Nghĩa (Super Admin)',
      memberCode: 'RC-ADM-0003',
    },
    {
      email: 'roarcoffee.vn@gmail.com',
      fullName: 'ROAR COFFEE Official (Super Admin)',
      memberCode: 'RC-ADM-0004',
    },
  ];
  for (const ba of bootstrapAdmins) {
    const ownerIdx = normalized.findIndex((u) => u.email.toLowerCase() === ba.email);
    if (ownerIdx === -1) {
      const nextId = Math.max(10, ...normalized.map((u) => u.id)) + 1;
      normalized.push({
        id: nextId,
        email: ba.email,
        password: '',
        fullName: ba.fullName,
        phone: '',
        role: 'admin',
        adminRole: 'super_admin',
        adminPermissions: [...ALL_ADMIN_PERMISSIONS],
        memberCode: ba.memberCode,
        tier: 'ROAR Reserve',
        emailVerified: true,
        createdAt: '2026-01-02 08:00:00',
      });
    } else {
      normalized[ownerIdx] = {
        ...normalized[ownerIdx],
        role: 'admin',
        adminRole: 'super_admin',
        adminPermissions: [...ALL_ADMIN_PERMISSIONS],
        emailVerified: true,
      };
    }
  }
  return normalized;
}

function readState(): StaticRuntimeState {
  try {
    const raw = window.localStorage.getItem(STATIC_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const rawUsers = Array.isArray(parsed.users) && parsed.users.length > 0 ? parsed.users : getDefaultUsers();
      return {
        users: ensureNormalizedUsers(rawUsers),
        orders: Array.isArray(parsed.orders) && parsed.orders.length > 0 ? parsed.orders : getDefaultOrders(),
        b2bInquiries: Array.isArray(parsed.b2bInquiries) ? parsed.b2bInquiries : [],
        newsletterSubscribers: Array.isArray(parsed.newsletterSubscribers) ? parsed.newsletterSubscribers : [],
        settingsOverlay: parsed.settingsOverlay || {},
        productsOverlay: parsed.productsOverlay || {},
        createdProducts: Array.isArray(parsed.createdProducts) ? parsed.createdProducts : [],
        walletTransactions: Array.isArray(parsed.walletTransactions) ? parsed.walletTransactions : [],
        checkins: parsed.checkins && typeof parsed.checkins === 'object' ? parsed.checkins : {},
        productReviews: parsed.productReviews && typeof parsed.productReviews === 'object' ? parsed.productReviews : {},
        gameConfigs: Array.isArray(parsed.gameConfigs) ? parsed.gameConfigs : undefined,
        gameRewards: Array.isArray(parsed.gameRewards) ? parsed.gameRewards : undefined,
        gamePlays: Array.isArray(parsed.gamePlays) ? parsed.gamePlays : [],
        gameClaims: Array.isArray(parsed.gameClaims) ? parsed.gameClaims : [],
        generatedPromos: Array.isArray(parsed.generatedPromos) ? parsed.generatedPromos : [],
        checkinSchedule: Array.isArray(parsed.checkinSchedule) ? parsed.checkinSchedule : undefined,
        inventoryLogs: Array.isArray(parsed.inventoryLogs) ? parsed.inventoryLogs : [],
        subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [],
        crmRules: Array.isArray(parsed.crmRules) ? parsed.crmRules : undefined,
        crmRuns: Array.isArray(parsed.crmRuns) ? parsed.crmRuns : [],
        combos: Array.isArray(parsed.combos) ? parsed.combos : undefined,
        pointsLedger: Array.isArray(parsed.pointsLedger) ? parsed.pointsLedger : [],
        referrals: Array.isArray(parsed.referrals) ? parsed.referrals : [],
        referralPolicy: parsed.referralPolicy && typeof parsed.referralPolicy === 'object' ? parsed.referralPolicy : undefined,
        roastBatches: Array.isArray(parsed.roastBatches) ? parsed.roastBatches : undefined,
        giftUnboxings: Array.isArray(parsed.giftUnboxings) ? parsed.giftUnboxings : [],
        userNotifications: Array.isArray(parsed.userNotifications) ? parsed.userNotifications : [],
        uploadedMedia: Array.isArray(parsed.uploadedMedia) ? parsed.uploadedMedia : [],
      };
    }
  } catch {
    // ignore
  }
  return {
    users: getDefaultUsers(),
    orders: getDefaultOrders(),
    b2bInquiries: [],
    newsletterSubscribers: [],
    settingsOverlay: {},
    productsOverlay: {},
    createdProducts: [],
    walletTransactions: [],
    checkins: {},
    productReviews: {},
    gamePlays: [],
    gameClaims: [],
    generatedPromos: [],
    inventoryLogs: [],
    subscriptions: [],
    crmRuns: [],
    pointsLedger: [],
    referrals: [],
    giftUnboxings: [],
    userNotifications: [],
  };
}

export function getStaticProductReviews(slug: string): any[] {
  const st = readState();
  const list = st.productReviews?.[slug];
  return Array.isArray(list) ? list : [];
}

function writeState(state: StaticRuntimeState): void {
  try {
    window.localStorage.setItem(STATIC_STATE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent('roar:runtime-updated'));
  } catch {
    // ignore
  }
}

function normalizePhoneKey(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('84') && digits.length >= 10) return `0${digits.slice(2)}`;
  return digits;
}

function resolveOrCreateStaticCustomer(
  state: StaticRuntimeState,
  params: {
    authUser?: StaticUserRecord | null;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
  }
): { user: StaticUserRecord; isNewMember: boolean; matchedExisting: boolean; welcomePoints: number } {
  const cleanName = String(params.customerName || '').trim() || 'ROAR Customer';
  const cleanEmail = String(params.customerEmail || '').trim().toLowerCase();
  const cleanPhone = String(params.customerPhone || '').trim();
  const phoneKey = normalizePhoneKey(cleanPhone);

  const authU = params.authUser || null;
  const authEmail = authU ? authU.email.toLowerCase() : '';
  const authPhoneKey = authU ? normalizePhoneKey(authU.phone) : '';
  const shouldUseSessionUser =
    Boolean(authU) &&
    (authU!.role !== 'admin' ||
      (cleanEmail ? cleanEmail === authEmail : !phoneKey || phoneKey === authPhoneKey));

  if (shouldUseSessionUser && authU) {
    if (cleanPhone && !String(authU.phone || '').trim()) {
      authU.phone = cleanPhone;
    }
    return { user: authU, isNewMember: false, matchedExisting: true, welcomePoints: 0 };
  }

  let existing =
    (cleanEmail ? state.users.find((x) => x.email.toLowerCase() === cleanEmail) : undefined) ||
    (phoneKey.length >= 8 ? state.users.find((x) => normalizePhoneKey(x.phone) === phoneKey) : undefined) ||
    null;

  if (existing) {
    if (cleanPhone && !String(existing.phone || '').trim()) {
      existing.phone = cleanPhone;
    }
    return { user: existing, isNewMember: false, matchedExisting: true, welcomePoints: 0 };
  }

  const nextId = Math.max(10, ...state.users.map((x) => x.id)) + 1;
  const newMember: StaticUserRecord = {
    id: nextId,
    email: cleanEmail || `${phoneKey || `guest${Date.now()}`}@member.roarcoffee.vn`,
    password: `auto-${Date.now()}`,
    fullName: cleanName,
    phone: cleanPhone,
    role: 'customer',
    memberCode: `RC-MEM-${Math.floor(100000 + Math.random() * 900000)}`,
    tier: 'ROAR Member',
    emailVerified: false,
    walletBalance: 0,
    points: 50,
    createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
  };
  state.users.push(newMember);
  return { user: newMember, isNewMember: true, matchedExisting: false, welcomePoints: 50 };
}

function syncStaticOrderCustomers(state: StaticRuntimeState): boolean {
  let changed = false;
  for (const order of state.orders) {
    const hasValidUser = order.user_id && state.users.some((u) => u.id === Number(order.user_id));
    if (hasValidUser) continue;
    const email = String(order.customer_email || '').trim().toLowerCase();
    const phone = String(order.customer_phone || '').trim();
    const name = String(order.customer_name || '').trim() || 'ROAR Customer';
    if (!email && !phone) continue;
    const resolved = resolveOrCreateStaticCustomer(state, {
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
    });
    order.user_id = resolved.user.id;
    changed = true;
  }
  if (changed) writeState(state);
  return changed;
}

function jsonResponse(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function dedupeTierUpgradeNotifications(state: StaticRuntimeState): boolean {
  if (!Array.isArray(state.userNotifications) || state.userNotifications.length === 0) return false;
  const seenTierKeys = new Set<string>();
  const beforeLen = state.userNotifications.length;
  state.userNotifications = state.userNotifications.filter((n) => {
    const title = String(n.title_vi || '');
    if (!title.startsWith('Chúc mừng thăng hạng thành viên:')) return true;
    const key = `${n.user_id}::${title}`;
    if (seenTierKeys.has(key)) return false;
    seenTierKeys.add(key);
    return true;
  });
  return state.userNotifications.length !== beforeLen;
}

function syncStaticUserTier(state: StaticRuntimeState, user: StaticUserRecord): boolean {
  const cleaned = dedupeTierUpgradeNotifications(state);
  const xPhoneKey = normalizePhoneKey(user.phone);
  const lifetimeSpendVnd = state.orders
    .filter(
      (o) =>
        o.order_status !== 'Cancelled' &&
        (Number(o.user_id) === user.id ||
          String(o.customer_email || '').trim().toLowerCase() === user.email.toLowerCase() ||
          (xPhoneKey.length >= 8 && normalizePhoneKey(o.customer_phone) === xPhoneKey))
    )
    .reduce((s, o) => s + Number(o.total || 0), 0);

  const prevIdx = getTierIndexByName(user.tier);
  const effective = resolveEffectiveMembershipTier({
    currentTierName: user.tier,
    lifetimeSpendVnd,
    lifetimePoints: Number(user.points ?? 0),
  }).tier.name;
  const nextIdx = getTierIndexByName(effective);

  if (effective !== user.tier) {
    user.tier = effective;
    if (nextIdx > prevIdx) {
      const titleVi = `Chúc mừng thăng hạng thành viên: ${effective}!`;
      const alreadySent = (state.userNotifications || []).some(
        (n) => n.user_id === user.id && n.title_vi === titleVi
      );
      if (!alreadySent) {
        pushMemberNotification(state, user.id, {
          title_vi: titleVi,
          title_en: `Tier Upgraded to ${effective}!`,
          message_vi: `Tài khoản của bạn vừa đạt hạng ${effective} với tỷ lệ hoàn điểm và ưu đãi thành viên cao hơn.`,
          message_en: `Your membership reached ${effective} with higher cashback rates and exclusive perks.`,
          category: 'loyalty',
          link_url: '/account?tab=rewards',
        });
      }
    }
    return true;
  }
  return cleaned;
}

function toPublicUser(u: StaticUserRecord, state?: StaticRuntimeState) {
  const effectiveAdminRole =
    u.role === 'admin'
      ? u.adminRole && u.adminRole !== 'none'
        ? u.adminRole
        : 'super_admin'
      : 'none';
  const effectiveAdminPerms =
    effectiveAdminRole === 'super_admin'
      ? [...ALL_ADMIN_PERMISSIONS]
      : Array.isArray(u.adminPermissions)
        ? u.adminPermissions
        : [];
  const unreadNotifications = state
    ? (state.userNotifications || []).filter((n) => n.user_id === u.id && !n.is_read).length
    : 0;
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role,
    adminRole: effectiveAdminRole,
    adminPermissions: effectiveAdminPerms,
    memberCode: u.memberCode,
    tier: normalizeMembershipTierName(u.tier),
    emailVerified: u.emailVerified,
    companyName: u.companyName || '',
    b2bVerified: Boolean(u.b2bVerified),
    addresses: Array.isArray(u.addresses) ? u.addresses : [],
    walletBalance: u.walletBalance ?? 0,
    walletBalanceVnd: u.walletBalance ?? 0,
    avatarUrl: u.avatarUrl || '',
    bio: u.bio || '',
    city: u.city || '',
    birthday: u.birthday || '',
    points: { available: u.points ?? 50, pending: 0, redeemed: 0, expired: 0, expiringSoon: 0 },
    unreadNotifications,
  };
}

function resolveTokenUser(headers: Headers, state: StaticRuntimeState): StaticUserRecord | null {
  const auth = headers.get('Authorization') || '';
  const token = auth.replace(/^Bearer\s+/i, '').trim() || window.localStorage.getItem('roar_auth_token') || '';
  if (!token.startsWith('static-token-')) return null;
  const uid = Number(token.replace('static-token-', ''));
  return state.users.find((u) => u.id === uid) || null;
}

function requireStaticAdmin(
  state: StaticRuntimeState,
  headers: Headers
): { ok: true; user: StaticUserRecord } | { ok: false; response: Response } {
  const admin = resolveTokenUser(headers, state);
  if (!admin || admin.role !== 'admin') {
    return { ok: false, response: jsonResponse({ error: 'Admin access required' }, 403) };
  }
  return { ok: true, user: admin };
}

function getReferralPolicy(state: StaticRuntimeState): RoarReferralPolicyConfig {
  const p = state.referralPolicy;
  if (!p) return ROAR_REFERRAL_POLICY_DEFAULT;
  return {
    ...ROAR_REFERRAL_POLICY_DEFAULT,
    ...p,
    f1Brackets: { ...ROAR_REFERRAL_POLICY_DEFAULT.f1Brackets, ...(p.f1Brackets || {}) },
    f2Brackets: { ...ROAR_REFERRAL_POLICY_DEFAULT.f2Brackets, ...(p.f2Brackets || {}) },
    membershipCashback:
      Array.isArray(p.membershipCashback) && p.membershipCashback.length > 0
        ? p.membershipCashback
        : ROAR_REFERRAL_POLICY_DEFAULT.membershipCashback,
  };
}

function appendPointsLedger(
  state: StaticRuntimeState,
  user: StaticUserRecord,
  entry: {
    source: PointsLedgerSource;
    entry_type: 'earn' | 'redeem' | 'adjust' | 'expire';
    points: number;
    order_number?: string;
    related_member_code?: string;
    related_member_name?: string;
    commission_rate_pct?: number;
    order_amount_vnd?: number;
    description_vi: string;
    description_en: string;
  }
): PointsLedgerRecord {
  const policy = getReferralPolicy(state);
  const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const expStr =
    entry.points > 0
      ? new Date(Date.now() + Math.max(30, policy.pointExpiryDays || 90) * 86400000).toISOString().slice(0, 10)
      : undefined;
  const rec: PointsLedgerRecord = {
    id: Date.now() + Math.floor(Math.random() * 100000),
    user_id: user.id,
    member_code: user.memberCode,
    user_name: user.fullName,
    user_email: user.email,
    source: entry.source,
    entry_type: entry.entry_type,
    points: Math.round(entry.points),
    vnd_equivalent: Math.round(Math.abs(entry.points) * (policy.vndPerPoint || 100)),
    order_number: entry.order_number,
    related_member_code: entry.related_member_code,
    related_member_name: entry.related_member_name,
    commission_rate_pct: entry.commission_rate_pct,
    order_amount_vnd: entry.order_amount_vnd,
    description_vi: entry.description_vi,
    description_en: entry.description_en,
    expires_at: expStr,
    created_at: nowStr,
  };
  if (!Array.isArray(state.pointsLedger)) state.pointsLedger = [];
  state.pointsLedger.unshift(rec);
  if (state.pointsLedger.length > 1500) state.pointsLedger = state.pointsLedger.slice(0, 1500);
  return rec;
}

function pushMemberNotification(
  state: StaticRuntimeState,
  userId: number,
  notif: { title_vi: string; title_en: string; message_vi: string; message_en: string; category: string; link_url: string }
): void {
  if (!Array.isArray(state.userNotifications)) state.userNotifications = [];
  const nowMs = Date.now();
  const isRecentDup = state.userNotifications.some((n) => {
    if (n.user_id !== userId || n.title_vi !== notif.title_vi || n.message_vi !== notif.message_vi) return false;
    const createdMs = Date.parse(String(n.created_at || '').replace(' ', 'T') + 'Z');
    if (Number.isFinite(createdMs) && Math.abs(nowMs - createdMs) < 60_000) return true;
    return Number(n.id || 0) > nowMs - 60_000;
  });
  if (isRecentDup) return;
  const maxExistingId = state.userNotifications.reduce((m, n) => Math.max(m, Number(n.id || 0)), 0);
  const nextId = Math.max(nowMs, maxExistingId + 1);
  state.userNotifications.unshift({
    id: nextId,
    user_id: userId,
    title_vi: notif.title_vi,
    title_en: notif.title_en,
    message_vi: notif.message_vi,
    message_en: notif.message_en,
    category: notif.category,
    link_url: notif.link_url,
    is_read: 0,
    created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
  });
  if (state.userNotifications.length > 500) state.userNotifications = state.userNotifications.slice(0, 500);
  if (typeof window !== 'undefined') {
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('roar:notifications-updated', { detail: { userId, latestId: nextId } }));
    }, 30);
  }
}

export async function handleStaticApiFallback(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response | null> {
  const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.pathname + input.search : input.url;
  let pathname = urlStr;
  let searchParams = new URLSearchParams();
  try {
    const u = new URL(urlStr, window.location.origin);
    pathname = u.pathname;
    searchParams = u.searchParams;
  } catch {
    // fallback
  }

  if (!pathname.startsWith('/api/')) return null;

  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers || {});
  let body: any = {};
  if (typeof init.body === 'string' && init.body.trim()) {
    try {
      body = JSON.parse(init.body);
    } catch {
      body = {};
    }
  }

  const state = readState();
  const snap = await loadStaticSnapshot();

  // 1. Auth: Register
  if (pathname === '/api/socialflow/track-utm' && method === 'POST') {
    return handleStaticSocialFlowApi({
      pathname,
      method,
      body,
      actorEmail: 'visitor@roarcoffee.vn',
      state,
      snap,
      writeState,
      jsonResponse,
    });
  }

  // 1a. Auth: In-App OTP Request & Verify (Register / Forgot Password / Change Password)
  if (pathname === '/api/auth/otp/request' && method === 'POST') {
    const rawPurpose = String(body.purpose || '').trim() as StaticOtpPurpose;
    if (!['register', 'forgot_password', 'change_password'].includes(rawPurpose)) {
      return jsonResponse({ error: 'Mục đích xác minh OTP không hợp lệ.' }, 400);
    }

    if (rawPurpose === 'change_password') {
      const u = resolveTokenUser(headers, state);
      if (!u) {
        return jsonResponse({ error: 'Vui lòng đăng nhập trước khi yêu cầu mã OTP đổi mật khẩu.' }, 401);
      }
      if (body.currentPassword !== undefined && String(body.currentPassword) !== String(u.password || '')) {
        return jsonResponse({ error: 'Mật khẩu hiện tại không chính xác.' }, 401);
      }
      const issued = issueStaticOtpChallenge({ purpose: 'change_password', email: u.email, userId: u.id });
      if (!issued.ok) {
        return jsonResponse({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds }, issued.status);
      }
      pushMemberNotification(state, u.id, {
        title_vi: 'Yêu cầu mã OTP đổi mật khẩu',
        title_en: 'Password Change OTP Requested',
        message_vi: 'Hệ thống vừa phát hành mã OTP 6 số trên ứng dụng (hiệu lực 5 phút) để xác minh đổi mật khẩu.',
        message_en: 'A 6-digit in-app OTP (valid 5 minutes) was issued for your password change.',
        category: 'system',
        link_url: '/account?tab=settings',
      });
      writeState(state);
      return jsonResponse({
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
    }

    const email = normalizeStaticOtpEmail(body.email || '');
    if (!isValidStaticOtpEmail(email)) {
      return jsonResponse({ error: 'Vui lòng nhập địa chỉ email hợp lệ.' }, 400);
    }

    if (rawPurpose === 'register') {
      if (state.users.some((u) => u.email.toLowerCase() === email)) {
        return jsonResponse({ error: 'Email này đã được đăng ký tài khoản ROAR COFFEE®.' }, 409);
      }
      const issued = issueStaticOtpChallenge({ purpose: 'register', email, userId: null });
      if (!issued.ok) {
        return jsonResponse({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds }, issued.status);
      }
      return jsonResponse({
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
    }

    // forgot_password
    const matched = state.users.find((u) => u.email.toLowerCase() === email);
    if (!matched) {
      return jsonResponse({ error: 'Email này chưa được đăng ký tài khoản ROAR COFFEE®.' }, 404);
    }
    const issued = issueStaticOtpChallenge({ purpose: 'forgot_password', email: matched.email, userId: matched.id });
    if (!issued.ok) {
      return jsonResponse({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds }, issued.status);
    }
    return jsonResponse({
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
  }

  if (pathname === '/api/auth/otp/verify' && method === 'POST') {
    const rawPurpose = String(body.purpose || '').trim() as StaticOtpPurpose;
    if (!['register', 'forgot_password', 'change_password'].includes(rawPurpose)) {
      return jsonResponse({ error: 'Mục đích xác minh OTP không hợp lệ.' }, 400);
    }
    const u = rawPurpose === 'change_password' ? resolveTokenUser(headers, state) : null;
    if (rawPurpose === 'change_password' && !u) {
      return jsonResponse({ error: 'Vui lòng đăng nhập lại.' }, 401);
    }
    const check = verifyStaticOtpChallenge({
      challengeId: String(body.challengeId || ''),
      code: String(body.code || ''),
      purpose: rawPurpose,
      expectedEmail: rawPurpose === 'change_password' ? u?.email : body.email ? String(body.email) : undefined,
      expectedUserId: rawPurpose === 'change_password' ? u?.id : undefined,
      consume: false,
    });
    if (!check.ok) {
      return jsonResponse({ error: check.error, attemptsRemaining: check.attemptsRemaining }, check.status);
    }
    return jsonResponse({ ok: true, verified: true, challengeId: check.challengeId });
  }

  if (pathname === '/api/auth/forgot-password' && method === 'POST') {
    const email = normalizeStaticOtpEmail(body.email || '');
    if (!isValidStaticOtpEmail(email)) {
      return jsonResponse({ error: 'Vui lòng nhập địa chỉ email hợp lệ.' }, 400);
    }
    const matched = state.users.find((u) => u.email.toLowerCase() === email);
    if (!matched) {
      return jsonResponse({ error: 'Email này chưa được đăng ký tài khoản ROAR COFFEE®.' }, 404);
    }
    const issued = issueStaticOtpChallenge({ purpose: 'forgot_password', email: matched.email, userId: matched.id });
    if (!issued.ok) {
      return jsonResponse({ error: issued.error, retryAfterSeconds: issued.retryAfterSeconds }, issued.status);
    }
    return jsonResponse({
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
  }

  if (pathname === '/api/auth/reset-password' && method === 'POST') {
    const email = normalizeStaticOtpEmail(body.email || '');
    const newPassword = String(body.newPassword || '');
    if (!isValidStaticOtpEmail(email) || newPassword.length < 8) {
      return jsonResponse({ error: 'Vui lòng nhập email hợp lệ, mã OTP 6 số và mật khẩu mới tối thiểu 8 ký tự.' }, 400);
    }
    const matched = state.users.find((u) => u.email.toLowerCase() === email);
    if (!matched) {
      return jsonResponse({ error: 'Mã OTP không hợp lệ hoặc đã hết hạn.' }, 400);
    }
    const check = verifyStaticOtpChallenge({
      challengeId: String(body.otpChallengeId || ''),
      code: String(body.otpCode || body.token || ''),
      purpose: 'forgot_password',
      expectedEmail: email,
      expectedUserId: matched.id,
      consume: true,
    });
    if (!check.ok) {
      return jsonResponse({ error: check.error, attemptsRemaining: check.attemptsRemaining }, check.status);
    }
    matched.password = newPassword;
    pushMemberNotification(state, matched.id, {
      title_vi: 'Đặt lại mật khẩu thành công qua OTP',
      title_en: 'Password Reset Verified via OTP',
      message_vi: 'Mật khẩu tài khoản ROAR COFFEE® của bạn vừa được đặt lại an toàn qua mã OTP 6 số.',
      message_en: 'Your ROAR COFFEE® password was safely reset with 6-digit OTP verification.',
      category: 'system',
      link_url: '/account?tab=settings',
    });
    writeState(state);
    await upsertCloudMemberVault({
      identifier: matched.email,
      password: newPassword,
      memberCode: matched.memberCode,
      displayName: matched.fullName,
      role: matched.role,
    });
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/account/change-password' && method === 'POST') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    if (!currentPassword || newPassword.length < 8) {
      return jsonResponse({ error: 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới tối thiểu 8 ký tự.' }, 400);
    }
    if (String(u.password || '') !== currentPassword) {
      return jsonResponse({ error: 'Mật khẩu hiện tại không chính xác.' }, 401);
    }
    const check = verifyStaticOtpChallenge({
      challengeId: String(body.otpChallengeId || ''),
      code: String(body.otpCode || ''),
      purpose: 'change_password',
      expectedEmail: u.email,
      expectedUserId: u.id,
      consume: true,
    });
    if (!check.ok) {
      return jsonResponse(
        { error: check.error, requiresOtp: true, attemptsRemaining: check.attemptsRemaining },
        check.status
      );
    }
    u.password = newPassword;
    pushMemberNotification(state, u.id, {
      title_vi: 'Đổi mật khẩu thành công',
      title_en: 'Password Updated Successfully',
      message_vi: 'Mật khẩu tài khoản ROAR COFFEE® của bạn đã được cập nhật an toàn qua mã OTP 6 chữ số.',
      message_en: 'Your ROAR COFFEE® password was safely updated using 6-digit OTP verification.',
      category: 'system',
      link_url: '/account?tab=settings',
    });
    writeState(state);
    await upsertCloudMemberVault({
      identifier: u.email,
      password: newPassword,
      memberCode: u.memberCode,
      displayName: u.fullName,
      role: u.role,
    });
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/auth/register' && method === 'POST') {
    const email = normalizeStaticOtpEmail(body.email || '');
    const password = String(body.password || '');
    const fullName = String(body.fullName || '').trim();
    const phone = String(body.phone || '').trim();
    if (!email || !password || !fullName) {
      return jsonResponse({ error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.' }, 400);
    }
    if (!isValidStaticOtpEmail(email)) {
      return jsonResponse({ error: 'Địa chỉ email không hợp lệ.' }, 400);
    }
    if (password.length < 8) {
      return jsonResponse({ error: 'Mật khẩu cần tối thiểu 8 ký tự.' }, 400);
    }
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return jsonResponse({ error: 'Email này đã được đăng ký tài khoản.' }, 409);
    }
    const otpCheck = verifyStaticOtpChallenge({
      challengeId: String(body.otpChallengeId || ''),
      code: String(body.otpCode || ''),
      purpose: 'register',
      expectedEmail: email,
      consume: true,
    });
    if (!otpCheck.ok) {
      return jsonResponse(
        { error: otpCheck.error, requiresOtp: true, attemptsRemaining: otpCheck.attemptsRemaining },
        otpCheck.status
      );
    }
    const role = body.roleIntent === 'b2b_partner' ? 'b2b_partner' : 'customer';
    const policy = getReferralPolicy(state);
    const rawRefCode = String(body.referralCode || '').trim().toUpperCase();
    const phoneKey = normalizePhoneKey(phone);
    let referrer: StaticUserRecord | null = null;
    if (rawRefCode && policy.enabled) {
      const candidate =
        state.users.find(
          (u) =>
            u.memberCode.toUpperCase() === rawRefCode ||
            String((u as any).referralCode || '').toUpperCase() === rawRefCode
        ) || null;
      const isSelfRef =
        Boolean(candidate) &&
        (candidate!.email.toLowerCase() === email ||
          (phoneKey.length >= 8 && normalizePhoneKey(candidate!.phone) === phoneKey));
      if (candidate && (!policy.antiFraudEnabled || !isSelfRef)) {
        referrer = candidate;
      }
    }

    const nextId = Math.max(10, ...state.users.map((u) => u.id)) + 1;
    const welcomePts = 50;
    const refBonusReferee = referrer ? Math.max(0, Number(policy.signupBonusRefereePts || 0)) : 0;
    const newUser: StaticUserRecord = {
      id: nextId,
      email,
      password,
      fullName,
      phone,
      role,
      memberCode: `RC-${role === 'b2b_partner' ? 'B2B' : 'MEM'}-${Math.floor(100000 + Math.random() * 900000)}`,
      tier: 'ROAR Member',
      emailVerified: true,
      companyName: String(body.companyName || '').trim(),
      b2bVerified: false,
      walletBalance: 0,
      points: welcomePts + refBonusReferee,
      referredByUserId: referrer?.id ?? null,
      referredByCode: referrer?.memberCode ?? '',
      createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    state.users.push(newUser);
    appendPointsLedger(state, newUser, {
      source: 'welcome_bonus',
      entry_type: 'earn',
      points: welcomePts,
      description_vi: 'Quà chào mừng thành viên mới ROAR CLUB',
      description_en: 'ROAR CLUB New Member Welcome Bonus',
    });
    pushMemberNotification(state, newUser.id, {
      title_vi: `Chào mừng ${newUser.fullName} gia nhập ROAR CLUB!`,
      title_en: `Welcome ${newUser.fullName} to ROAR CLUB!`,
      message_vi: referrer
        ? `Bạn nhận +${welcomePts + refBonusReferee} điểm thưởng & mã ROARREF50K giảm 50.000₫ đơn đầu từ lời mời của ${referrer.fullName}!`
        : `Tài khoản ${newUser.memberCode} đã kích hoạt kèm +${welcomePts} điểm thưởng chào mừng.`,
      message_en: referrer
        ? `You earned +${welcomePts + refBonusReferee} points & code ROARREF50K (-50,000 VND first order) from ${referrer.fullName}'s invite!`
        : `Your account ${newUser.memberCode} is active with +${welcomePts} welcome points.`,
      category: 'loyalty',
      link_url: '/account?tab=rewards',
    });

    if (referrer) {
      const parentF2 = referrer.referredByUserId
        ? state.users.find((u) => u.id === referrer!.referredByUserId) || null
        : null;
      if (!Array.isArray(state.referrals)) state.referrals = [];
      state.referrals.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        referrer_user_id: referrer.id,
        referrer_member_code: referrer.memberCode,
        referrer_name: referrer.fullName,
        referrer_email: referrer.email,
        referee_user_id: newUser.id,
        referee_member_code: newUser.memberCode,
        referee_name: newUser.fullName,
        referee_email: newUser.email,
        referral_code: referrer.memberCode,
        parent_f2_user_id: parentF2?.id ?? null,
        parent_f2_member_code: parentF2?.memberCode ?? null,
        status: 'registered',
        orders_count: 0,
        total_spend_vnd: 0,
        f1_commission_points: 0,
        f2_commission_points: 0,
        referrer_reward_vnd: 0,
        created_at: newUser.createdAt,
      });

      if (refBonusReferee > 0) {
        appendPointsLedger(state, newUser, {
          source: 'referral_signup',
          entry_type: 'earn',
          points: refBonusReferee,
          related_member_code: referrer.memberCode,
          related_member_name: referrer.fullName,
          description_vi: `Thưởng đăng ký qua mã giới thiệu ${referrer.memberCode} (tặng thêm mã ROARREF50K)`,
          description_en: `Referral signup bonus via ${referrer.memberCode} (+ROARREF50K voucher)`,
        });
      }
      const refBonusReferrer = Math.max(0, Number(policy.signupBonusReferrerPts || 0));
      if (refBonusReferrer > 0) {
        referrer.points = (referrer.points ?? 0) + refBonusReferrer;
        appendPointsLedger(state, referrer, {
          source: 'referral_signup',
          entry_type: 'earn',
          points: refBonusReferrer,
          related_member_code: newUser.memberCode,
          related_member_name: newUser.fullName,
          description_vi: `Thưởng mời thành công thành viên F1: ${newUser.fullName} (${newUser.memberCode})`,
          description_en: `F1 referral signup bonus for inviting ${newUser.fullName} (${newUser.memberCode})`,
        });
      }
      pushMemberNotification(state, referrer.id, {
        title_vi: `Bạn có thành viên F1 mới: ${newUser.fullName}!`,
        title_en: `New F1 Referral Joined: ${newUser.fullName}!`,
        message_vi: `Bạn vừa nhận +${refBonusReferrer} điểm ROAR. Khi F1 mua hàng bạn sẽ nhận thêm 5%–12% điểm hoa hồng trực tiếp.`,
        message_en: `You earned +${refBonusReferrer} ROAR points. Earn 5%–12% direct commission points whenever your F1 orders.`,
        category: 'loyalty',
        link_url: '/account?tab=rewards',
      });
    }

    writeState(state);
    const cloudSynced = await pushCloudMemberSignup({
      memberCode: newUser.memberCode,
      fullName: newUser.fullName,
      email: newUser.email,
      phone: newUser.phone,
      role: newUser.role,
      companyName: newUser.companyName,
    });
    await upsertCloudMemberVault({
      identifier: newUser.email,
      password,
      memberCode: newUser.memberCode,
      displayName: newUser.fullName,
      role: newUser.role,
    });
    if (newUser.phone && newUser.phone.replace(/\D/g, '').length >= 8) {
      await upsertCloudMemberVault({
        identifier: newUser.phone.replace(/\D/g, ''),
        password,
        memberCode: newUser.memberCode,
        displayName: newUser.fullName,
        role: newUser.role,
      });
    }
    return jsonResponse({ ok: true, cloudSynced, user: toPublicUser(newUser), token: `static-token-${newUser.id}` }, 201);
  }

  // 1b. Invisible & Visual QR Onboarding (1-click / instant QR scan membership + F1/F2 referral)
  if (pathname === '/api/onboarding/invite-preview' && method === 'GET') {
    const ref = String(searchParams.get('ref') || '').trim().toUpperCase();
    const policy = getReferralPolicy(state);
    const inviter = ref
      ? state.users.find(
          (u) =>
            u.memberCode.toUpperCase() === ref ||
            String((u as any).referralCode || '').toUpperCase() === ref
        ) || null
      : null;
    const f1Count = inviter
      ? (state.referrals || []).filter((r) => r.referrer_user_id === inviter.id).length
      : 0;
    const profileMap = ((state as any).qrInviteProfiles || {}) as Record<string, any>;
    const prof = inviter ? profileMap[String(inviter.id)] || null : null;
    return jsonResponse({
      ok: true,
      inviter: inviter
        ? {
            id: inviter.id,
            fullName: inviter.fullName,
            tier: inviter.tier || 'ROAR Member',
            referralCode: (inviter as any).referralCode || inviter.memberCode,
            zaloContact: prof?.zaloContact || inviter.phone || '',
            messengerContact: prof?.messengerContact || '',
            customNoteVi: prof?.customNoteVi || '',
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
  }

  if (pathname === '/api/onboarding/invite-profile' && method === 'GET') {
    const current = resolveTokenUser(headers, state);
    if (!current) return jsonResponse({ error: 'Authentication required' }, 401);
    const referralCode = (current as any).referralCode || current.memberCode;
    const profileMap = ((state as any).qrInviteProfiles || {}) as Record<string, any>;
    const prof = profileMap[String(current.id)] || {};
    const f1Count = (state.referrals || []).filter((r) => r.referrer_user_id === current.id).length;
    const f2Count = (state.referrals || []).filter((r) => r.parent_f2_user_id === current.id).length;
    return jsonResponse({
      ok: true,
      referralCode,
      fullName: current.fullName,
      tier: current.tier || 'ROAR Member',
      zaloContact: prof.zaloContact || current.phone || '',
      messengerContact: prof.messengerContact || '',
      customNoteVi: prof.customNoteVi || '',
      f1Count,
      f2Count,
    });
  }

  if (pathname === '/api/onboarding/invite-profile' && method === 'POST') {
    const current = resolveTokenUser(headers, state);
    if (!current) return jsonResponse({ error: 'Authentication required' }, 401);
    const referralCode = (current as any).referralCode || current.memberCode;
    const zaloContact = String(body.zaloContact || '').trim().replace(/[<>]/g, '').slice(0, 120);
    const messengerContact = String(body.messengerContact || '').trim().replace(/[<>]/g, '').slice(0, 120);
    const customNoteVi = String(body.customNoteVi || '').trim().replace(/[<>]/g, '').slice(0, 180);
    if (!(state as any).qrInviteProfiles) (state as any).qrInviteProfiles = {};
    (state as any).qrInviteProfiles[String(current.id)] = { zaloContact, messengerContact, customNoteVi };
    writeState(state);
    return jsonResponse({ ok: true, referralCode, zaloContact, messengerContact, customNoteVi });
  }

  if ((pathname === '/api/onboarding/invisible' || pathname === '/api/onboarding/qr-register') && method === 'POST') {
    const isInvisible = pathname === '/api/onboarding/invisible';
    const current = resolveTokenUser(headers, state);
    if (isInvisible && current) {
      const card = {
        id: current.id,
        card_type: 'roar_club',
        card_number: `RC26-${String(current.id).padStart(4, '0')}-${current.memberCode.slice(-4)}`,
        holder_name: current.fullName,
        phone: current.phone || '',
        email: current.email,
        tier_name: current.tier || 'ROAR Member',
        neighborhood_area: '',
        favorite_drink: 'Phin Sữa Đá',
        welcome_voucher: 'ROARWELCOME10',
        stamps_count: 1,
        issued_at: current.createdAt,
      };
      return jsonResponse({
        ok: true,
        isNewMember: false,
        alreadyMember: true,
        token: `static-token-${current.id}`,
        promoCode: 'ROARWELCOME10',
        promotionsUrl: '/promotions?promo=ROARWELCOME10',
        card,
        inviter: null,
        user: toPublicUser(current),
      });
    }

    const deviceKey = String(body.deviceKey || '').trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const deviceEmail =
      deviceKey.length >= 12
        ? `qr-${deviceKey.slice(0, 14).toLowerCase()}@member.roarcoffee.vn`
        : `qr-${Math.random().toString(36).slice(2, 12)}@member.roarcoffee.vn`;

    if (isInvisible && deviceKey.length >= 12) {
      const resumed = state.users.find((u) => u.email.toLowerCase() === deviceEmail);
      if (resumed) {
        const card = {
          id: resumed.id,
          card_type: 'roar_club',
          card_number: `RC26-${String(resumed.id).padStart(4, '0')}-${resumed.memberCode.slice(-4)}`,
          holder_name: resumed.fullName,
          phone: resumed.phone || '',
          email: resumed.email,
          tier_name: resumed.tier || 'ROAR Member',
          neighborhood_area: '',
          favorite_drink: 'Phin Sữa Đá',
          welcome_voucher: resumed.referredByCode ? 'ROARINVITE15' : 'ROARWELCOME10',
          stamps_count: 1,
          issued_at: resumed.createdAt,
        };
        return jsonResponse({
          ok: true,
          isNewMember: false,
          resumed: true,
          token: `static-token-${resumed.id}`,
          promoCode: card.welcome_voucher,
          promotionsUrl: `/promotions?promo=${card.welcome_voucher}`,
          card,
          inviter: null,
          user: toPublicUser(resumed),
        });
      }
    }

    const suffixNum = Math.floor(100000 + Math.random() * 900000);
    const rawPhone = String(body.phone || '').trim().replace(/[^0-9+]/g, '').slice(0, 20);
    const rawEmail = String(body.email || '').trim().toLowerCase();
    const fullName =
      String(body.fullName || body.preferredName || '').trim().replace(/[<>]/g, '').slice(0, 60) ||
      `Thành viên ROAR #${String(suffixNum).slice(-4)}`;
    const email = isInvisible
      ? deviceEmail
      : isValidStaticOtpEmail(rawEmail)
      ? rawEmail
      : rawPhone.length >= 8
      ? `${rawPhone.replace(/[^0-9]/g, '')}@member.roarcoffee.vn`
      : deviceEmail;

    const rawRefCode = String(body.referralCode || '').trim().toUpperCase();
    const policy = getReferralPolicy(state);
    const referrer = rawRefCode
      ? state.users.find(
          (u) =>
            (u.memberCode.toUpperCase() === rawRefCode ||
              String((u as any).referralCode || '').toUpperCase() === rawRefCode) &&
            u.email.toLowerCase() !== email
        ) || null
      : null;

    const nextId = Math.max(10, ...state.users.map((u) => u.id)) + 1;
    const memberCode = `RC-MEM-${suffixNum}`;
    const ownRefCode = `ROAR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const welcomePts = 50;
    const refBonusReferee = referrer ? Math.max(0, Number(policy.signupBonusRefereePts || 50)) : 0;
    const promoCode = referrer ? 'ROARINVITE15' : 'ROARWELCOME10';
    const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const newUser: StaticUserRecord = {
      id: nextId,
      email,
      password: String(body.password || '').trim() || `roar-instant-${Math.random().toString(36).slice(2, 12)}`,
      fullName,
      phone: rawPhone,
      role: 'customer',
      memberCode,
      tier: 'ROAR Member',
      emailVerified: true,
      companyName: '',
      b2bVerified: false,
      walletBalance: 0,
      points: welcomePts + refBonusReferee,
      referredByUserId: referrer?.id ?? null,
      referredByCode: referrer?.memberCode ?? '',
      createdAt,
    };
    (newUser as any).referralCode = ownRefCode;
    state.users.push(newUser);
    appendPointsLedger(state, newUser, {
      source: 'welcome_bonus',
      entry_type: 'earn',
      points: welcomePts,
      description_vi: 'Quà chào mừng kích hoạt 1 chạm ROAR CLUB',
      description_en: 'Instant 1-click ROAR CLUB Welcome Bonus',
    });

    if (referrer) {
      if (!Array.isArray(state.referrals)) state.referrals = [];
      state.referrals.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        referrer_user_id: referrer.id,
        referrer_member_code: referrer.memberCode,
        referrer_name: referrer.fullName,
        referrer_email: referrer.email,
        referee_user_id: newUser.id,
        referee_member_code: newUser.memberCode,
        referee_name: newUser.fullName,
        referee_email: newUser.email,
        referral_code: (referrer as any).referralCode || referrer.memberCode,
        parent_f2_user_id: referrer.referredByUserId ?? null,
        parent_f2_member_code: referrer.referredByCode || null,
        status: 'registered',
        orders_count: 0,
        total_spend_vnd: 0,
        f1_commission_points: 0,
        f2_commission_points: 0,
        referrer_reward_vnd: 0,
        created_at: createdAt,
      });
      if (refBonusReferee > 0) {
        appendPointsLedger(state, newUser, {
          source: 'referral_signup',
          entry_type: 'earn',
          points: refBonusReferee,
          related_member_code: referrer.memberCode,
          related_member_name: referrer.fullName,
          description_vi: `Thưởng lời mời QR từ ${referrer.fullName} (F1)`,
          description_en: `QR invite F1 bonus from ${referrer.fullName}`,
        });
      }
    }

    const card = {
      id: Date.now(),
      card_type: body.issueNeighborCard ? 'roar_neighbor' : 'roar_club',
      card_number: `${body.issueNeighborCard ? 'RN26' : 'RC26'}-${String(suffixNum).slice(0, 4)}-${ownRefCode.slice(-4)}`,
      holder_name: fullName,
      phone: rawPhone,
      email,
      tier_name: body.issueNeighborCard ? 'Hàng Xóm Thân Thiết' : 'ROAR Member',
      neighborhood_area: String(body.neighborhoodArea || '').trim(),
      favorite_drink: String(body.favoriteDrink || 'Phin Sữa Đá'),
      welcome_voucher: promoCode,
      stamps_count: 1,
      issued_at: createdAt,
    };
    writeState(state);
    pushCloudMemberSignup({
      memberCode: newUser.memberCode,
      fullName: newUser.fullName,
      email: newUser.email,
      phone: newUser.phone,
      role: newUser.role,
      companyName: '',
    }).catch(() => {});

    return jsonResponse(
      {
        ok: true,
        isNewMember: true,
        token: `static-token-${newUser.id}`,
        promoCode,
        promotionsUrl: `/promotions?promo=${promoCode}&ref=${ownRefCode}`,
        card,
        inviter: referrer
          ? { fullName: referrer.fullName, referralCode: (referrer as any).referralCode || referrer.memberCode, tier: referrer.tier }
          : null,
        user: toPublicUser(newUser),
      },
      201
    );
  }

  if (pathname === '/api/onboarding/upgrade-profile' && method === 'POST') {
    const current = resolveTokenUser(headers, state);
    if (!current) return jsonResponse({ error: 'Authentication required' }, 401);
    const nextName = String(body.fullName || '').trim().replace(/[<>]/g, '').slice(0, 60);
    const nextPhone = String(body.phone || '').trim().replace(/[^0-9+]/g, '').slice(0, 20);
    const nextEmail = String(body.email || '').trim().toLowerCase();
    const nextPassword = String(body.password || '');
    if (nextName.length >= 2) current.fullName = nextName;
    if (nextPhone.length >= 8) current.phone = nextPhone;
    if (nextEmail && isValidStaticOtpEmail(nextEmail)) current.email = nextEmail;
    if (nextPassword.length >= 6) current.password = nextPassword;
    writeState(state);
    return jsonResponse({
      ok: true,
      token: `static-token-${current.id}`,
      user: toPublicUser(current),
    });
  }

  // 2. Auth: Login
  if (pathname === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const emailMatch = state.users.find((u) => u.email.toLowerCase() === email);
    if (emailMatch && emailMatch.role === 'admin' && !emailMatch.password) {
      return jsonResponse(
        {
          code: 'PASSWORD_NOT_SET',
          error:
            `Tài khoản Super Admin ${emailMatch.email} đã được cấu hình trên hệ thống nhưng chưa được đặt mật khẩu trên tên miền hiện tại. Vui lòng bấm "Super Admin mẫu" bên dưới để vào Phân quyền thành viên và đặt mật khẩu mới.`,
        },
        401
      );
    }
    let found = state.users.find((u) => u.email.toLowerCase() === email && u.password && u.password === password);
    // Also accept backend default credentials on static hosts (even if localStorage had older defaults)
    if (!found && email === 'admin@roarcoffee.vn' && (password === 'Admin@Roar2026!' || password === 'RoarAdmin2026!' || password === 'RoarAdmin!2026')) {
      found = state.users.find((u) => u.email.toLowerCase() === 'admin@roarcoffee.vn');
    }
    if (!found && email === 'member@roarcoffee.vn' && (password === 'Member@Roar2026!' || password === 'RoarMember2026!' || password === 'RoarMember!2026')) {
      found = state.users.find((u) => u.email.toLowerCase() === 'member@roarcoffee.vn');
      if (!found) {
        found = {
          id: 4,
          email: 'member@roarcoffee.vn',
          password: 'RoarMember!2026',
          fullName: 'Nguyễn Minh Khôi',
          phone: '0912345678',
          role: 'customer',
          memberCode: 'RC-MEM-1001',
          tier: 'ROAR Silver',
          emailVerified: true,
          walletBalance: 500000,
          points: 120,
          createdAt: '2026-02-01 09:00:00',
        };
        state.users.push(found);
        writeState(state);
      }
    }
    if (!found && email === 'editor@roarcoffee.vn' && (password === 'Editor@Roar2026!' || password === 'RoarEditor!2026')) {
      found = state.users.find((u) => u.email.toLowerCase() === 'editor@roarcoffee.vn');
      if (!found) {
        found = {
          id: 5,
          email: 'editor@roarcoffee.vn',
          password: 'RoarEditor!2026',
          fullName: 'Trần Thảo Vy (Biên tập CMS)',
          phone: '0909888777',
          role: 'admin',
          adminRole: 'content_editor',
          adminPermissions: ['overview', 'pages', 'posts', 'media', 'brand'],
          memberCode: 'RC-ADM-0002',
          tier: 'ROAR Gold',
          emailVerified: true,
          createdAt: '2026-01-15 09:00:00',
        };
        state.users.push(found);
        writeState(state);
      }
    }
    // Cross-device Cloud Member Vault recovery on new phones / browsers (Vercel Production)
    if (!found && email && password) {
      const normalizedId = email.includes('@') ? email : email.replace(/\D/g, '') || email;
      const recovered = await recoverCloudMemberByCredentials(normalizedId, password);
      if (recovered) {
        const nextId = Math.max(10, ...state.users.map((u) => u.id)) + 1;
        found = {
          id: nextId,
          email: email.includes('@') ? email : `${normalizedId}@member.roarcoffee.vn`,
          password,
          fullName: recovered.displayName,
          phone: email.includes('@') ? '' : normalizedId,
          role: recovered.role,
          memberCode: recovered.memberCode,
          tier: recovered.tier || 'ROAR Member',
          emailVerified: true,
          walletBalance: recovered.approvedWalletVnd,
          points: recovered.approvedPoints,
          createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
        };
        state.users.push(found);

        // Restore 53+ mini-game progress hub from Cloud Firestore
        if (recovered.gameProgress && Object.keys(recovered.gameProgress).length > 0) {
          const hub = loadLocalGameProgressHub();
          for (const [gk, entry] of Object.entries(recovered.gameProgress)) {
            const prev = hub.progressByGame[gk];
            hub.progressByGame[gk] = {
              current_level: Math.max(Number(entry.current_level || 1), Number(prev?.current_level || 1)),
              max_level: Math.max(Number(entry.max_level || 1), Number(prev?.max_level || 1)),
              best_score: Math.max(Number(entry.best_score || 0), Number(prev?.best_score || 0)),
              plays_count: Math.max(Number(entry.plays_count || 0), Number(prev?.plays_count || 0)),
              last_played_at: Math.max(Number(entry.last_played_at || 0), Number(prev?.last_played_at || 0)),
              state_json: prev?.state_json ?? null,
            };
          }
          if (recovered.lastPlayedGame) hub.lastPlayedGame = recovered.lastPlayedGame;
          saveLocalGameProgressHub(hub);
        }

        // Restore linked order summaries from Cloud order tracking
        for (const lo of recovered.linkedOrders) {
          if (!state.orders.some((o) => String(o.order_number) === lo.order_number)) {
            state.orders.unshift({
              id: Date.now() + Math.floor(Math.random() * 10000),
              order_number: lo.order_number,
              user_id: found.id,
              customer_name: found.fullName,
              customer_email: found.email,
              customer_phone: found.phone,
              shipping_address: '',
              currency: 'VND',
              subtotal: lo.total,
              discount_amount: 0,
              points_redeemed: 0,
              points_discount: 0,
              shipping_fee: 0,
              total: lo.total,
              voucher_code: '',
              payment_method: 'vietqr',
              payment_status: lo.payment_status,
              order_status: lo.order_status,
              tracking_code: lo.tracking_code,
              notes: '',
              created_at: lo.created_at,
              updated_at: lo.updated_at,
              items: [],
            });
          }
        }
        writeState(state);
      }
    }
    if (!found && body?.googleVerified && email) {
      const fbUser = getFirebaseAuth().currentUser;
      if (isFirebaseAdminUser(fbUser) && fbUser?.email?.toLowerCase() === email) {
        found =
          state.users.find((x) => x.email.toLowerCase() === email && x.role === 'admin') ||
          state.users.find((x) => x.role === 'admin') ||
          state.users[0];
        await hydrateStaticStateFromCloud(state, true);
      }
    }
    if (!found) {
      return jsonResponse({ error: 'Sai email hoặc mật khẩu.' }, 401);
    }
    // Sync latest authoritative wallet/points (both up and down) + keep cross-device vault up to date
    if (found.role !== 'admin' && found.memberCode) {
      const liveSync = await fetchCloudMemberSync(found.memberCode);
      if (liveSync && applyCloudAuthorityToUser(state, found, liveSync)) {
        writeState(state);
      }
      if (password) {
        void upsertCloudMemberVault({
          identifier: found.email,
          password,
          memberCode: found.memberCode,
          displayName: found.fullName,
          role: found.role,
        });
      }
    }
    if (syncStaticUserTier(state, found)) writeState(state);
    return jsonResponse({ ok: true, user: toPublicUser(found), token: `static-token-${found.id}` });
  }

  // 2b. Auth: Social (Google / Facebook)
  if (pathname === '/api/auth/social' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim() || (email ? email.split('@')[0] : 'ROAR Member');
    if (!email || !email.includes('@')) {
      return jsonResponse({ error: 'Vui lòng cung cấp email tài khoản hợp lệ.' }, 400);
    }
    let found = state.users.find((u) => u.email.toLowerCase() === email);
    if (!found) {
      const nextId = Math.max(10, ...state.users.map((u) => u.id)) + 1;
      found = {
        id: nextId,
        email,
        password: `social-${Date.now()}`,
        fullName,
        phone: '',
        role: 'customer',
        memberCode: `RC-MEM-${Math.floor(100000 + Math.random() * 900000)}`,
        tier: 'ROAR Member',
        emailVerified: true,
        walletBalance: 0,
        points: 50,
        createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      };
      state.users.push(found);
      writeState(state);
      await pushCloudMemberSignup({
        memberCode: found.memberCode,
        fullName: found.fullName,
        email: found.email,
        phone: found.phone,
        role: found.role,
      });
    } else if (found.role !== 'admin' && found.memberCode) {
      const liveSync = await fetchCloudMemberSync(found.memberCode);
      if (liveSync && applyCloudAuthorityToUser(state, found, liveSync)) {
        writeState(state);
      }
    }
    if (syncStaticUserTier(state, found)) writeState(state);
    return jsonResponse({ ok: true, user: toPublicUser(found), token: `static-token-${found.id}` });
  }

  // 2c. Omniscient Site-Wide ROAR AI Assistant (Offline / Static Hosting Fallback)
  if (pathname === '/api/ai/chat' && method === 'POST') {
    const qRaw = String(body.message || '').trim();
    const q = qRaw.toLowerCase();
    const isEn = body.lang === 'en';
    const kgMatch = q.match(/(\d+)\s*kg/);
    const requestedKg = kgMatch ? Math.max(1, Number(kgMatch[1])) : null;
    const allProds = (snap?.tables?.products || []).filter((p: any) => p.status !== 'draft');
    const promos = (snap?.tables?.promotions || []).filter((pr: any) => Number(pr.active) === 1);

    const hydrate = (p: any) => ({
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
      pricing_tiers: Array.isArray(p.pricing_tiers) ? p.pricing_tiers : JSON.parse(p.pricing_tiers_json || '[]'),
      variants: Array.isArray(p.variants) ? p.variants : JSON.parse(p.variants_json || '[]'),
      to: `/product/${p.slug}`,
    });

    const norm = (s: string) =>
      String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
    const qNorm = norm(qRaw);
    const qTokens = qNorm.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
    const rankedProds = allProds
      .map((p: any) => {
        const hay = norm(`${p.sku} ${p.name_vi} ${p.name_en} ${p.category} ${p.sub_category} ${p.tasting_notes_vi} ${p.origin_region}`);
        let sc = hay.includes(qNorm) && qNorm.length >= 3 ? 10 : 0;
        for (const tk of qTokens) if (hay.includes(tk)) sc += 3;
        return { p, sc };
      })
      .filter((x: any) => x.sc > 0)
      .sort((a: any, b: any) => b.sc - a.sc)
      .map((x: any) => x.p);

    let matched: any[] = [];
    let quickLinks: Array<{ label: string; to: string }> = [];
    let followUpPrompts: string[] = [];
    let reply = '';

    if (q.includes('erp') || q.includes('đồng bộ') || q.includes('kế toán') || q.includes('hrm') || q.includes('nhân sự') || q.includes('wms') || q.includes('odoo')) {
      reply = isEn
        ? 'ROAR Enterprise ERP (/erp) integrates 40+ modules (Sales, Procurement, WMS/FEFO, Roastery MRP, TT200/TT133 Accounting, VietQR Treasury, POS, HRM QR/GPS Attendance, CRM, Odoo-style Realtime BI) with 2-way real-time sync to the ROAR Storefront.'
        : 'Hệ thống ROAR Enterprise ERP (/erp) tích hợp hơn 40 phân hệ chuẩn Odoo (Bán hàng SO, Mua hàng PO, Kho WMS/FEFO, Sản xuất Rang/BOM, Kế toán TT200/TT133, Quỹ VietQR, POS, HRM Chấm công QR/GPS, CRM & Báo cáo BI Realtime) và đồng bộ 2 chiều trực tiếp với Website ROAR COFFEE.';
      quickLinks = [
        { label: isEn ? 'Open ROAR ERP' : 'Mở ROAR Enterprise ERP', to: '/erp' },
        { label: isEn ? 'Café Chain BOM & KDS' : 'Chuỗi Quán ROAR Café', to: '/roar-cafe-chain' },
      ];
      followUpPrompts = ['Bộ 22 công cụ F&B cho chủ quán', 'Gói nhượng quyền ROAR Café', 'Bảng giá hạt rang sỉ 5 mức kg'];
    } else if (q.includes('game') || q.includes('chơi') || q.includes('pvp') || q.includes('săn mã')) {
      reply = isEn
        ? 'ROAR Play & Win (/play) hosts 133+ free mini-games and Live PvP Arena (/pvp) to earn ROAR points, coffee gifts, and discount vouchers (-10%, -25K, Freeship) every day!'
        : 'Sảnh ROAR Play & Win (/play) có hơn 133 Mini-Game miễn phí & Đấu trường PvP (/pvp) giúp bạn tích điểm ROAR, săn quà cà phê và mã giảm giá (-10%, -25K, Freeship) mỗi ngày!';
      quickLinks = [
        { label: isEn ? 'Enter 133+ Mini-Games' : 'Vào sảnh 133+ Mini-Game', to: '/play' },
        { label: isEn ? 'Live PvP Arena' : 'Đấu trường PvP', to: '/pvp' },
        { label: isEn ? 'All Vouchers' : 'Xem Voucher khuyến mãi', to: '/promotions' },
      ];
      followUpPrompts = ['Các mã voucher đang áp dụng', 'Cách tích & đổi điểm thành viên ROAR', 'Xem cà phê bán chạy nhất'];
    } else if (q.includes('phin giấy') || q.includes('drip')) {
      matched = allProds.filter((p: any) => p.category === 'drip_bag').slice(0, 4);
      reply = isEn
        ? 'ROAR Drip Bag Coffee (10g individually sealed per drip bag) comes in Bold, Viet Style, and Smooth profiles — available in 10-bag trial boxes and 30-bag daily zip packs:'
        : 'Cà phê Phin giấy ROAR (10g/phin bọc kín riêng tiện lợi cho văn phòng & du lịch) gồm các gu Đậm Vị, Gu Việt, Vị Thanh — có Hộp 10 phin dùng thử và Túi zip 30 phin tiết kiệm:';
      quickLinks = [{ label: isEn ? 'All Drip Bag Coffee' : 'Xem Cà phê Phin giấy', to: '/coffee/ca-phe-phin-giay' }];
      followUpPrompts = ['Cách pha phin giấy ngon nhất', 'Cà phê hòa tan & cà phê muối', 'Combo tự chọn giảm 15%'];
    } else if (q.includes('hạt') && (q.includes('điều') || q.includes('mắc ca') || q.includes('macca') || q.includes('cacao') || q.includes('granola') || q.includes('hạnh nhân') || q.includes('óc chó') || q.includes('ăn nhẹ') || q.includes('eat'))) {
      matched = allProds.filter((p: any) => p.category === 'nuts_snacks').slice(0, 4);
      reply = isEn
        ? 'ROAR Nuts, Snacks & Pure Cacao features 22 clean-eating SKUs: Dak Lak Macadamia, Salted Cashews, Almonds, Walnuts, Pistachios, Granola, Dried Mango, and 100% Pure Cacao Powder:'
        : 'Danh mục Hạt dinh dưỡng, Đồ ăn nhẹ & Cacao ROAR có 22 sản phẩm tuyển chọn: Hạt điều vỏ lụa, Mắc ca Đắk Lắk, Hạnh nhân, Óc chó, Dẻ cười, Granola Eat-Clean, Xoài sấy & Bột Cacao nguyên chất:';
      quickLinks = [{ label: isEn ? 'Nuts, Snacks & Cacao (22 SKUs)' : 'Xem 22 mã Hạt & Cacao', to: '/coffee/hat-do-an-nhe-cacao' }];
      followUpPrompts = ['Tiêu Tây Nguyên ROAR', 'Đặt hộp quà doanh nghiệp', 'Các mã voucher hôm nay'];
    } else if (q.includes('nhân xanh') || q.includes('green bean') || q.includes('fob') || q.includes('cif') || q.includes('xuất khẩu') || q.includes('oem') || q.includes('b2b')) {
      matched = allProds.filter((p: any) => p.category === 'green_bean').slice(0, 4);
      reply = isEn
        ? 'ROAR B2B & Export supplies 27 Green Coffee SKUs (Robusta/Arabica/Culi × S14/S16/S18 × Natural/Honey/CBU Washed) with COA, OEM private-label roasting, and an FOB/CIF Container Calculator (/xuat-khau-fob-cif).'
        : 'ROAR COFFEE® B2B cung ứng 27 mã Cà phê Nhân xanh chuẩn xuất khẩu (Robusta/Arabica/Culi × S14/S16/S18 × Natural/Honey/CBU Washed) đủ COA, nhận rang gia công OEM và có công cụ tính container FOB/CIF (/xuat-khau-fob-cif).';
      quickLinks = [
        { label: isEn ? '27 Green Coffee SKUs' : 'Ma trận 27 mã Nhân xanh', to: '/coffee/green-beans' },
        { label: isEn ? 'FOB/CIF Calculator' : 'Tính FOB/CIF Xuất khẩu', to: '/xuat-khau-fob-cif' },
        { label: isEn ? 'B2B Partners' : 'Đăng ký Đối tác B2B', to: '/partners' },
      ];
      followUpPrompts = ['Đặt bộ mẫu thử quán 200g × 3', 'Báo giá 50kg hạt rang S18', 'Gói nhượng quyền ROAR Café'];
    } else if (q.includes('nhượng quyền') || q.includes('franchise') || q.includes('mở quán') || q.includes('fnb') || q.includes('văn phòng')) {
      reply = isEn
        ? 'ROAR offers 3 Franchise packages (Takeaway Cart 39M VND, Office Kiosk 95M VND, Standard Café 280M VND) with ROI calculator (/nhuong-quyen-roar-cafe), Office Pantry & Coffee Break Catering (/ca-phe-van-phong-su-kien), plus 22 free F&B Café Tools (/cong-cu-quan-fnb).'
        : 'ROAR COFFEE® có 3 gói Nhượng quyền ROAR Café (Xe Takeaway 39tr, Kiosk Văn phòng 95tr, Quán Standard 280tr) kèm tính hoàn vốn ROI, gói Cà phê Văn phòng/Coffee Break và Bộ 22 công cụ quản lý quán F&B miễn phí.';
      quickLinks = [
        { label: isEn ? 'Franchise & ROI' : 'Nhượng quyền ROAR Café', to: '/nhuong-quyen-roar-cafe' },
        { label: isEn ? '22 Free F&B Tools' : '22 Công cụ Quán F&B', to: '/cong-cu-quan-fnb' },
        { label: isEn ? 'Office & Catering' : 'Cà phê Văn phòng & Sự kiện', to: '/ca-phe-van-phong-su-kien' },
      ];
      followUpPrompts = ['Đặt bộ mẫu thử quán 200g × 3', 'Hệ thống chuỗi quán BOM & KDS', 'Mở ROAR Enterprise ERP'];
    } else if (q.includes('voucher') || q.includes('khuyến mãi') || q.includes('mã giảm') || q.includes('freeship')) {
      const pLines = promos
        .slice(0, 5)
        .map((pr: any) => `• ${pr.code}: ${pr.title_vi} (từ ${Number(pr.min_order_value || 0).toLocaleString('vi-VN')}₫)`)
        .join('\n');
      reply = isEn
        ? `Active ROAR COFFEE® Vouchers:\n${pLines || 'Visit Promotions for our latest deals!'}`
        : `Các mã Voucher ưu đãi đang áp dụng tại ROAR COFFEE®:\n${pLines || 'Xem chi tiết tại trang Khuyến mãi!'}`;
      quickLinks = [
        { label: isEn ? 'Promotions & Vouchers' : 'Xem tất cả Khuyến mãi', to: '/promotions' },
        { label: isEn ? 'Play 133+ Games for Vouchers' : 'Chơi 133+ Mini-Game săn mã', to: '/play' },
      ];
      followUpPrompts = ['Chính sách giao hàng & Freeship', 'Tra cứu đơn hàng', 'Gợi ý cà phê bán chạy'];
    } else if (q.includes('pha chế') || q.includes('cách pha') || q.includes('cẩm nang') || q.includes('đồng hồ') || q.includes('brew') || q.includes('v60')) {
      reply = isEn
        ? 'ROAR Brewing Handbook (/brewing-handbook) has 50 expert guides + a voice-guided Brew Timer (/dong-ho-pha-che) and AI Barista Lens (/ai-barista-lens):\n• Phin: 25g coffee + 25ml bloom (30s) + 65ml at 92–95°C\n• Espresso: 18g → 36g in 27–30s at 93°C\n• V60: 15g + 240ml at 91–93°C'
        : 'Cẩm nang Pha chế ROAR (/brewing-handbook) có 50 bài chuyên sâu kèm Đồng hồ pha chế có giọng đọc (/dong-ho-pha-che) & AI Barista Lens (/ai-barista-lens):\n• Pha Phin: 25g cà phê + ủ 25ml (30s) + rót 65ml nước 92–95°C\n• Espresso: 18g → 36g trong 27–30 giây ở 93°C\n• V60: 15g + 240ml nước 91–93°C';
      matched = allProds.filter((p: any) => p.category === 'roasted' || p.category === 'drip_bag').slice(0, 3);
      quickLinks = [
        { label: isEn ? '50 Brewing Guides' : 'Cẩm nang Pha chế (50 bài)', to: '/brewing-handbook' },
        { label: isEn ? 'Guided Brew Timer' : 'Đồng hồ pha chế giọng nói', to: '/dong-ho-pha-che' },
        { label: 'AI Barista Lens', to: '/ai-barista-lens' },
      ];
      followUpPrompts = ['Tư vấn cà phê pha Phin đậm đà', 'So sánh các dòng cà phê trên Radar 5 trục', 'Xem Tạp chí ROAR Journal'];
    } else if (q.includes('kg') || q.includes('sỉ') || q.includes('hạt rang') || q.includes('s18') || q.includes('báo giá') || q.includes('wholesale')) {
      const beans = allProds.filter((p: any) => {
        if (p.category !== 'roasted_beans') return false;
        const tiers = Array.isArray(p.pricing_tiers) ? p.pricing_tiers : JSON.parse(p.pricing_tiers_json || '[]');
        return Array.isArray(tiers) && tiers.length > 0;
      });
      matched = beans.filter((p: any) => {
        if (q.includes('arabica')) return p.name_vi.toLowerCase().includes('arabica');
        if (q.includes('culi')) return p.name_vi.toLowerCase().includes('culi');
        if (q.includes('honey')) return p.name_vi.toLowerCase().includes('honey');
        if (q.includes('cbu')) return p.name_vi.toLowerCase().includes('cbu');
        if (q.includes('robusta')) return p.name_vi.toLowerCase().includes('robusta');
        return true;
      });
      if (matched.length === 0) matched = beans;
      const top = matched.slice(0, 3);
      if (requestedKg) {
        const lines = top
          .map((p: any) => {
            const tiers = Array.isArray(p.pricing_tiers) ? p.pricing_tiers : JSON.parse(p.pricing_tiers_json || '[]');
            const tier = resolveVolumeTier(tiers, requestedKg);
            const unitP = tier ? tier.priceVnd : p.price_vnd;
            return `• ${p.name_vi} (${p.sub_category}): ${unitP.toLocaleString('vi-VN')} ₫/kg → ${requestedKg} kg = ${(unitP * requestedKg).toLocaleString('vi-VN')} ₫`;
          })
          .join('\n');
        reply = isEn
          ? `Instant quote for ${requestedKg} kg of ROAR Roasted Coffee Beans:\n${lines}`
          : `Báo giá nhanh cho ${requestedKg} kg Cà phê Hạt rang ROAR:\n${lines}`;
      } else {
        reply = isEn
          ? 'ROAR Roasted Coffee Beans feature 6 S18 SKUs with 5 automatic kg tiers (1kg, 5–19kg, 20–49kg, 50–99kg, Wholesale ≥100kg from 180,000 VND/kg). Pick a product below:'
          : 'Danh mục Cà phê Hạt rang ROAR gồm 6 mã S18 với 5 mức giá tự động theo kg (1kg, 5–19kg, 20–49kg, 50–99kg, Sỉ ≥100kg từ 180.000 ₫/kg). Bạn bấm chọn sản phẩm bên dưới nhé:';
      }
      quickLinks = [{ label: isEn ? 'All Roasted Beans (kg)' : 'Xem tất cả Cà phê Hạt rang (kg)', to: '/coffee/roasted-beans' }];
      followUpPrompts = ['Đặt bộ mẫu thử quán 200g × 3', 'Xem 27 mã Nhân xanh B2B', 'Mở ROAR Enterprise ERP'];
    } else if (q.includes('liên hệ') || q.includes('hotline') || q.includes('zalo') || q.includes('địa chỉ') || q.includes('ship') || q.includes('đơn hàng') || q.includes('tra cứu')) {
      reply = isEn
        ? 'ROAR COFFEE® Support: Hotline/Zalo 0904313192 · Email hello@roarcoffee.vn (B2B: b2b@roarcoffee.vn) · Hours 08:00–17:30 Mon–Sat. Nationwide delivery 1–3 days (2–4h HCMC). Track orders anytime at /orders/track.'
        : 'Liên hệ ROAR COFFEE®: Hotline/Zalo 0904313192 · Email hello@roarcoffee.vn (B2B: b2b@roarcoffee.vn) · Giờ làm việc 08:00–17:30 (T2–T7). Giao hàng toàn quốc 1–3 ngày (nội thành HCM 2–4h), tra cứu đơn bằng Mã đơn / SĐT / Email tại /orders/track.';
      quickLinks = [
        { label: isEn ? 'Track Order' : 'Tra cứu đơn hàng', to: '/orders/track' },
        { label: isEn ? 'Contact Us' : 'Trang Liên hệ', to: '/contact' },
      ];
      followUpPrompts = ['Xem mã Voucher khuyến mãi', 'Khám phá Cửa hàng ROAR', 'Chơi 133+ Mini-Game săn quà'];
    } else if (rankedProds.length > 0) {
      matched = rankedProds.slice(0, 4);
      const prodLines = matched
        .map((p: any) => `• ${isEn ? p.name_en : p.name_vi} (${p.sku}): ${Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫`)
        .join('\n');
      reply = isEn
        ? `Matching ROAR COFFEE® products for your search:\n${prodLines}`
        : `Sản phẩm ROAR COFFEE® phù hợp với yêu cầu của bạn:\n${prodLines}`;
      quickLinks = [{ label: isEn ? 'Browse Full Shop' : 'Xem toàn bộ Cửa hàng', to: '/shop' }];
      followUpPrompts = ['Báo giá sỉ hạt rang 20kg', 'Xem Cẩm nang pha chế 50 bài', 'Các mã voucher đang có'];
    } else {
      matched = allProds.filter((p: any) => p.category === 'roasted' || p.category === 'drip_bag' || p.category === 'roasted_beans').slice(0, 3);
      reply = isEn
        ? 'Hello! I am ROAR AI — your all-in-one assistant for the entire ROAR COFFEE® platform: all coffee/nuts/cacao/pepper products, 5-tier kg quotes, 27 green coffee SKUs, 50 brewing guides, 133+ mini-games, vouchers, B2B/franchise, 22 F&B tools, order tracking, and ROAR ERP!'
        : 'Xin chào! Mình là ROAR AI Toàn diện — bạn có thể hỏi bất kỳ nội dung nào trên website: tất cả sản phẩm (cà phê rang xay, hạt rang kg, phin giấy, 27 nhân xanh, hòa tan, 22 hạt & cacao, tiêu, quà tặng), 50 bài pha chế, 133+ Mini-Game, voucher, B2B/nhượng quyền, 22 công cụ F&B hay hệ thống ROAR ERP!';
      quickLinks = [
        { label: isEn ? 'All Products' : 'Cửa hàng ROAR COFFEE', to: '/shop' },
        { label: isEn ? 'ROAR Tools Hub' : 'Trung tâm Tiện ích', to: '/tools' },
        { label: 'ROAR Enterprise ERP', to: '/erp' },
      ];
      followUpPrompts = ['Tư vấn cà phê pha Phin đậm đà', 'Báo giá 25kg hạt rang S18', 'Website có những game & công cụ gì?'];
    }

    return jsonResponse({
      ok: true,
      reply,
      recommendedProducts: matched.slice(0, 4).map(hydrate),
      quickLinks,
      followUpPrompts,
      fallback: true,
    });
  }

  // 3. Auth: Me & Logout
  if (pathname === '/api/auth/me' && method === 'GET') {
    const u = resolveTokenUser(headers, state);
    if (u && syncStaticUserTier(state, u)) writeState(state);
    return jsonResponse({ user: u ? toPublicUser(u, state) : null });
  }
  if (pathname === '/api/auth/logout' && method === 'POST') {
    return jsonResponse({ ok: true });
  }

  // 4. Account Dashboard (with live Cloud Firestore wallet/points authority sync)
  if (pathname === '/api/account/dashboard' && method === 'GET') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const cloudSync = await fetchCloudMemberSync(u.memberCode);
    let stateChanged = false;
    if (cloudSync && applyCloudAuthorityToUser(state, u, cloudSync)) {
      stateChanged = true;
    }
    if (syncStaticUserTier(state, u)) stateChanged = true;
    const userOrders = state.orders.filter(
      (o) => o.user_id === u.id || String(o.customer_email || '').toLowerCase() === u.email.toLowerCase()
    );
    // Live-sync member orders with authoritative Cloud Firestore tracking status
    const cloudTracked = await lookupCloudOrderTrackingBatch(
      userOrders.slice(0, 10).map((o) => String(o.order_number || ''))
    );
    for (const o of userOrders) {
      const live = cloudTracked.get(String(o.order_number || '').trim().toUpperCase());
      if (live) {
        if (o.order_status !== live.order_status || o.payment_status !== live.payment_status || (live.tracking_code && o.tracking_code !== live.tracking_code)) {
          o.order_status = live.order_status;
          o.payment_status = live.payment_status;
          if (live.tracking_code) o.tracking_code = live.tracking_code;
          o.updated_at = live.updated_at;
          stateChanged = true;
        }
      }
      if (syncOrderGiftDispatches(o)) {
        stateChanged = true;
      }
    }
    if (stateChanged) writeState(state);
    const snapTiers = Array.isArray(snap?.tables?.membership_tiers) && snap.tables.membership_tiers.length > 0
      ? snap.tables.membership_tiers
      : ROAR_MEMBERSHIP_TIERS.map((t, idx) => ({
          id: idx + 1,
          name: t.name,
          min_spend_vnd: t.minSpendVnd,
          point_multiplier: t.multiplier,
          benefits_vi: t.benefitsVi.join(' · '),
          benefits_en: t.benefitsEn.join(' · '),
        }));
    const userLedger = (state.pointsLedger || []).filter(
      (l) => l.user_id === u.id || l.member_code === u.memberCode
    );
    const redeemedTotal = userLedger
      .filter((l) => l.points < 0)
      .reduce((s, l) => s + Math.abs(l.points), 0);
    const pointsBySource: Record<string, number> = {};
    for (const l of userLedger) {
      pointsBySource[l.source] = (pointsBySource[l.source] || 0) + l.points;
    }
    return jsonResponse({
      user: {
        id: u.id,
        email: u.email,
        full_name: u.fullName,
        phone: u.phone,
        role: u.role,
        member_code: u.memberCode,
        tier: normalizeMembershipTierName(u.tier),
        email_verified: 1,
        avatar_url: u.avatarUrl || '',
        bio: u.bio || '',
        city: u.city || '',
        birthday: u.birthday || '',
        addresses: Array.isArray(u.addresses) ? u.addresses : [],
      },
      points: { available: u.points ?? 120, pending: 0, redeemed: redeemedTotal, expired: 0, expiringSoon: 0 },
      pointsBySource,
      referralPolicy: getReferralPolicy(state),
      ledger: userLedger.slice(0, 120),
      orders: userOrders,
      giftDispatches: userOrders
        .flatMap((o: any) => (Array.isArray(o.gift_dispatches) ? o.gift_dispatches : []))
        .map((d: any) =>
          d.status === 'pending_payment'
            ? { ...d, voucher_code: 'ROAR-GIFT-••••-••••', is_code_masked: true }
            : d
        ),
      activeVouchers: [...(state.generatedPromos || []), ...(snap?.tables?.promotions || [])].filter((p: any) => p.active),
      gameClaims: (state.gameClaims || []).filter((c: any) => c.user_id === u.id),
      tiers: snapTiers,
      loyaltySettings: (snap?.tables?.loyalty_settings || [])[0] || null,
      notifications: (state.userNotifications || [])
        .filter((n) => n.user_id === u.id)
        .sort((a, b) => b.id - a.id)
        .slice(0, 60),
      unreadNotifications: (state.userNotifications || []).filter((n) => n.user_id === u.id && !n.is_read).length,
    });
  }

  // 4b. Update Member Profile & Shipping Addresses
  if (pathname === '/api/account/profile' && method === 'PATCH') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    if (typeof body.fullName === 'string' && body.fullName.trim()) {
      u.fullName = body.fullName.trim().slice(0, 120);
    }
    if (typeof body.phone === 'string') {
      u.phone = body.phone.trim().slice(0, 32);
    }
    if (typeof body.bio === 'string') {
      u.bio = body.bio.trim().slice(0, 240);
    }
    if (typeof body.city === 'string') {
      u.city = body.city.trim().slice(0, 80);
    }
    if (typeof body.birthday === 'string') {
      const bday = body.birthday.trim().slice(0, 10);
      if (bday === '' || /^\d{4}-\d{2}-\d{2}$/.test(bday)) {
        u.birthday = bday;
      }
    }
    if (Array.isArray(body.addresses)) {
      u.addresses = body.addresses.slice(0, 20).map((a: any, idx: number) => ({
        id: String(a?.id || `addr-${Date.now()}-${idx}`),
        label: String(a?.label || 'Địa chỉ').trim().slice(0, 80),
        recipient: String(a?.recipient || u.fullName || '').trim().slice(0, 120),
        phone: String(a?.phone || u.phone || '').trim().slice(0, 32),
        addressLine: String(a?.addressLine || '').trim().slice(0, 300),
        isDefault: Boolean(a?.isDefault),
      }));
    }
    writeState(state);
    return jsonResponse({ ok: true, user: toPublicUser(u, state) });
  }

  if (pathname === '/api/account/notifications/read' && method === 'POST') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const notifId = body.notificationId ? Number(body.notificationId) : null;
    state.userNotifications = (state.userNotifications || []).map((n) =>
      n.user_id === u.id && (!notifId || n.id === notifId) ? { ...n, is_read: 1 } : n
    );
    writeState(state);
    const unreadCount = (state.userNotifications || []).filter((n) => n.user_id === u.id && !n.is_read).length;
    return jsonResponse({ ok: true, unreadCount });
  }

  const notifDeleteMatch = pathname.match(/^\/api\/account\/notifications\/(\d+)$/);
  if (notifDeleteMatch && method === 'DELETE') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const notifId = Number(notifDeleteMatch[1]);
    const before = (state.userNotifications || []).length;
    state.userNotifications = (state.userNotifications || []).filter(
      (n) => !(n.user_id === u.id && n.id === notifId)
    );
    const deletedCount = before - state.userNotifications.length;
    writeState(state);
    const unreadCount = state.userNotifications.filter((n) => n.user_id === u.id && !n.is_read).length;
    return jsonResponse({ ok: true, deletedCount, unreadCount, unreadNotifications: unreadCount });
  }

  if (pathname === '/api/account/notifications/delete' && method === 'POST') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const notifId = body.notificationId ? Number(body.notificationId) : null;
    const scope = String(body.scope || '');
    const before = (state.userNotifications || []).length;
    state.userNotifications = (state.userNotifications || []).filter((n) => {
      if (n.user_id !== u.id) return true;
      if (notifId) return n.id !== notifId;
      if (scope === 'read') return !n.is_read;
      if (scope === 'all') return false;
      return true;
    });
    const deletedCount = before - state.userNotifications.length;
    writeState(state);
    const unreadCount = state.userNotifications.filter((n) => n.user_id === u.id && !n.is_read).length;
    return jsonResponse({ ok: true, deletedCount, unreadCount, unreadNotifications: unreadCount });
  }

  if (pathname === '/api/account/notifications/poll' && method === 'GET') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    if (dedupeTierUpgradeNotifications(state)) writeState(state);
    const sinceId = Math.max(0, Math.floor(Number(searchParams.get('sinceId') || 0)));
    const mine = (state.userNotifications || []).filter((n) => n.user_id === u.id).sort((a, b) => b.id - a.id);
    const latest = sinceId > 0 ? mine.filter((n) => n.id > sinceId).slice(0, 10) : mine.slice(0, 10);
    const latestId = mine[0]?.id || 0;
    return jsonResponse({
      unreadCount: mine.filter((n) => !n.is_read).length,
      latest,
      latestId,
      maxId: latestId,
    });
  }

  if (pathname === '/api/account/push-preference' && method === 'POST') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const permissionStatus = String(body.permissionStatus || (body.enabled === false ? 'disabled' : 'in_app'));
    state.settingsOverlay[`_push_pref_${u.id}`] = JSON.stringify({
      enabled: permissionStatus !== 'disabled',
      permissionStatus,
      deviceLabel: String(body.deviceLabel || 'Web Browser').slice(0, 100),
      updatedAt: new Date().toISOString(),
    });
    writeState(state);
    return jsonResponse({ ok: true, permissionStatus, enabled: permissionStatus !== 'disabled' });
  }

  // 5. Promotions Validate
  if (pathname === '/api/promotions/validate' && method === 'POST') {
    const code = String(body.code || '').trim().toUpperCase();
    const sub = Number(body.subtotal || 0);
    const u = resolveTokenUser(headers, state);
    const gameClaim = (state.gameClaims || []).find(
      (c: any) => String(c.claim_code || '').toUpperCase() === code && c.reward_type === 'product_gift'
    );
    if (gameClaim) {
      if (gameClaim.status === 'redeemed' || gameClaim.status === 'fulfilled') {
        return jsonResponse({ error: 'Mã quà tặng Mini-Game này đã được sử dụng trước đó.' }, 400);
      }
      if (gameClaim.status !== 'active' || new Date(gameClaim.expires_at).getTime() < Date.now()) {
        return jsonResponse({ error: 'Mã quà tặng Mini-Game đã hết hạn hoặc bị hủy.' }, 400);
      }
      if (!u || gameClaim.user_id !== u.id) {
        return jsonResponse({ error: 'Vui lòng đăng nhập đúng tài khoản đã trúng quà để áp dụng.' }, 403);
      }
      return jsonResponse({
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
          terms_vi: `Gửi kèm miễn phí trong đơn hàng. HSD: ${String(gameClaim.expires_at).slice(0, 10)}.`,
          terms_en: `Included free with your order. Expires: ${String(gameClaim.expires_at).slice(0, 10)}.`,
        },
        discountAmount: 0,
      });
    }

    const promos = [...(state.generatedPromos || []), ...(snap?.tables?.promotions || [])];
    const promo = promos.find((p: any) => String(p.code || '').toUpperCase() === code && p.active && (p.used_count || 0) < (p.usage_limit || 1000));
    if (!promo) {
      const cubeWalletRaw = typeof window !== 'undefined' ? window.localStorage.getItem('roar_cube_vouchers_v2') : null;
      const cubeList = cubeWalletRaw ? JSON.parse(cubeWalletRaw) : [];
      const cv = Array.isArray(cubeList)
        ? cubeList.find((x: any) => String(x.code || '').toUpperCase() === code)
        : null;
      if (cv) {
        if (cv.status === 'used') return jsonResponse({ error: 'Mã Voucher ROAR Cube 3D này đã được sử dụng.' }, 400);
        if (cv.status === 'expired' || new Date(cv.expiresAt).getTime() < Date.now()) {
          return jsonResponse({ error: 'Mã Voucher ROAR Cube 3D này đã hết hạn.' }, 400);
        }
        if (sub < Number(cv.minOrderVnd || 0)) {
          return jsonResponse({ error: `Đơn hàng tối thiểu ${Number(cv.minOrderVnd).toLocaleString('vi-VN')} ₫.` }, 400);
        }
        let dAmt = 0;
        if (cv.discountType === 'percent') {
          dAmt = Math.round((sub * Number(cv.discountValue || 0)) / 100);
          if (cv.maxDiscountVnd > 0) dAmt = Math.min(dAmt, Number(cv.maxDiscountVnd));
        } else if (cv.discountType === 'fixed') {
          dAmt = Math.min(sub, Number(cv.discountValue || 0));
        } else if (cv.discountType === 'free_shipping') {
          dAmt = Number(cv.discountValue || 35000);
        }
        return jsonResponse({
          valid: true,
          promo: {
            id: 0,
            code: cv.code,
            discount_type: cv.discountType,
            discount_value: cv.discountValue,
            title_vi: cv.titleVi,
            title_en: cv.titleEn,
          },
          discountAmount: dAmt,
        });
      }
      // Unified special promo / referral / group / viral / Arrow Cube 3D rule matcher
      const usedExtRaw = typeof window !== 'undefined' ? window.localStorage.getItem('roar_cube_used_external_v1') : null;
      const usedExt: string[] = usedExtRaw ? JSON.parse(usedExtRaw) : [];
      const extRule = resolveSpecialPromoRule(code);
      if (extRule) {
        if (extRule.oneTimeExternal && usedExt.includes(code)) {
          return jsonResponse({ error: 'Mã Voucher ROAR Cube 3D này đã được sử dụng.' }, 400);
        }
        if (sub < extRule.min) return jsonResponse({ error: `Đơn hàng tối thiểu ${extRule.min.toLocaleString('vi-VN')} ₫.` }, 400);
        const dAmt =
          extRule.dtype === 'percent'
            ? Math.min(extRule.max, Math.round((sub * extRule.val) / 100))
            : extRule.dtype === 'fixed'
            ? Math.min(sub, extRule.val)
            : extRule.val;
        return jsonResponse({
          valid: true,
          promo: { id: 0, code, discount_type: extRule.dtype, discount_value: extRule.val, title_vi: extRule.vi, title_en: extRule.en },
          discountAmount: dAmt,
        });
      }
      return jsonResponse({ error: 'Mã khuyến mãi không hợp lệ hoặc đã hết hạn.' }, 404);
    }
    if (sub < Number(promo.min_order_value || 0)) {
      return jsonResponse({ error: `Đơn hàng tối thiểu ${Number(promo.min_order_value).toLocaleString('vi-VN')} ₫.` }, 400);
    }
    let discountAmount = 0;
    if (promo.discount_type === 'percent') {
      discountAmount = Math.round((sub * promo.discount_value) / 100);
      if (promo.max_discount > 0) discountAmount = Math.min(discountAmount, promo.max_discount);
    } else if (promo.discount_type === 'fixed') {
      discountAmount = Math.min(sub, promo.discount_value);
    } else if (promo.discount_type === 'free_shipping') {
      discountAmount = promo.discount_value || 35000;
    }
    return jsonResponse({ valid: true, promo, discountAmount });
  }

  // 6. Create Order & Track Order
  if (pathname === '/api/orders' && method === 'POST') {
    const cleanCustomerName = String(body.customerName || '').trim();
    const cleanCustomerEmail = String(body.customerEmail || '').trim().toLowerCase();
    const cleanCustomerPhone = String(body.customerPhone || '').trim();
    const cleanShippingAddress = String(body.shippingAddress || '').trim();
    if (!cleanCustomerName || !cleanCustomerEmail || !cleanCustomerPhone || !cleanShippingAddress || !Array.isArray(body.items) || body.items.length === 0) {
      return jsonResponse({ error: 'Vui lòng nhập đầy đủ thông tin nhận hàng và sản phẩm.' }, 400);
    }

    const allProds = [...(snap?.tables?.products || []), ...state.createdProducts];
    let subtotal = 0;
    const resolvedItems: any[] = [];
    for (const item of body.items || []) {
      const p = allProds.find((x: any) => x.id === Number(item.productId));
      if (!p) continue;
      const qty = Math.max(1, Number(item.quantity || 1));
      const tiers = Array.isArray(p.pricing_tiers) ? p.pricing_tiers : JSON.parse(p.pricing_tiers_json || '[]');
      const variants = Array.isArray(p.variants) ? p.variants : JSON.parse(p.variants_json || '[]');
      let unitPriceVnd = Number(p.price_vnd || 0);
      let variantLabel = String(item.variantLabel || 'Standard');
      let resolvedSku = String(p.sku || '');
      let resolvedImageKey = String(p.image_key || '');
      let unit: 'kg' | 'unit' = 'unit';
      if (tiers.length > 0) {
        const tier = resolveVolumeTier(tiers, qty);
        if (tier) {
          unitPriceVnd = tier.priceVnd;
          variantLabel = `${qty} kg (${tier.labelVi})`;
          unit = 'kg';
        }
      } else if (variants.length > 0) {
        const matchedVariant = variants.find(
          (v: any) =>
            (item.sku && v.sku && v.sku === item.sku) ||
            v.label === item.variantLabel ||
            (v.labelEn && v.labelEn === item.variantLabel)
        );
        if (matchedVariant) {
          unitPriceVnd = Number(matchedVariant.priceVnd || p.price_vnd || 0);
          variantLabel = String(matchedVariant.label || variantLabel);
          if (matchedVariant.sku) resolvedSku = String(matchedVariant.sku);
          if (matchedVariant.imageKey) resolvedImageKey = String(matchedVariant.imageKey);
        }
      }
      const lineTotalVnd = unitPriceVnd * qty;
      subtotal += lineTotalVnd;
      const isDigitalVoucher = (() => {
        const sub = String(p.sub_category || '').toLowerCase();
        const slug = String(p.slug || '').toLowerCase();
        const sku = String(resolvedSku || p.sku || '').toUpperCase();
        if (sub === 'quà tặng merchandise' || slug.startsWith('merch-') || sku.startsWith('RC-MERCH-')) return false;
        return (
          sub === 'gift voucher' ||
          sub.includes('voucher') ||
          slug.startsWith('gift-voucher-') ||
          slug.includes('voucher') ||
          sku.startsWith('RC-GIFT-')
        );
      })();
      resolvedItems.push({
        id: Date.now() + Math.floor(Math.random() * 1000),
        product_id: p.id,
        product_slug: String(p.slug || ''),
        sku: resolvedSku,
        product_name_vi: p.name_vi,
        product_name_en: p.name_en,
        product_image_key: resolvedImageKey,
        variant_label: variantLabel,
        quantity: qty,
        unit,
        unit_price_vnd: unitPriceVnd,
        line_total_vnd: lineTotalVnd,
        is_digital_voucher: isDigitalVoucher,
      });
    }
    const isVoucherOnlyOrder = resolvedItems.length > 0 && resolvedItems.every((ri: any) => ri.is_digital_voucher);
    const hasDigitalVouchers = resolvedItems.some((ri: any) => ri.is_digital_voucher);
    const mergedSettings: Record<string, string> = {};
    for (const row of snap?.tables?.site_settings || []) mergedSettings[row.key] = row.value;
    Object.assign(mergedSettings, state.settingsOverlay);
    const shippingCalc = calculateShippingFee(subtotal, mergedSettings);
    let shippingFee = isVoucherOnlyOrder ? 0 : shippingCalc.feeVnd;
    let discountAmount = 0;
    let appliedVoucher = '';
    let redeemedGameClaim: any = null;
    let redeemedPromoObj: any = null;
    const u = resolveTokenUser(headers, state);
    if (body.voucherCode) {
      const code = String(body.voucherCode).trim().toUpperCase();
      const gClaim = (state.gameClaims || []).find(
        (c: any) => String(c.claim_code || '').toUpperCase() === code && c.reward_type === 'product_gift' && c.status === 'active'
      );
      if (gClaim && (!u || gClaim.user_id === u.id)) {
        appliedVoucher = gClaim.claim_code;
        redeemedGameClaim = gClaim;
      } else {
        const promo = [...(state.generatedPromos || []), ...(snap?.tables?.promotions || [])].find(
          (p: any) => String(p.code || '').toUpperCase() === code && p.active && (p.used_count || 0) < (p.usage_limit || 1000)
        );
        if (promo && subtotal >= Number(promo.min_order_value || 0)) {
          appliedVoucher = promo.code;
          redeemedPromoObj = promo;
          if (promo.discount_type === 'percent') {
            discountAmount = Math.round((subtotal * promo.discount_value) / 100);
            if (promo.max_discount > 0) discountAmount = Math.min(discountAmount, promo.max_discount);
          } else if (promo.discount_type === 'fixed') {
            discountAmount = Math.min(subtotal, promo.discount_value);
          } else if (promo.discount_type === 'free_shipping') {
            shippingFee = 0;
          }
        } else {
          const cubeWalletRaw = typeof window !== 'undefined' ? window.localStorage.getItem('roar_cube_vouchers_v2') : null;
          const cubeList = cubeWalletRaw ? JSON.parse(cubeWalletRaw) : [];
          const cv = Array.isArray(cubeList)
            ? cubeList.find(
                (x: any) =>
                  String(x.code || '').toUpperCase() === code &&
                  x.status === 'active' &&
                  new Date(x.expiresAt).getTime() >= Date.now()
              )
            : null;
          if (cv && subtotal >= Number(cv.minOrderVnd || 0)) {
            appliedVoucher = cv.code;
            if (cv.discountType === 'percent') {
              discountAmount = Math.round((subtotal * Number(cv.discountValue || 0)) / 100);
              if (cv.maxDiscountVnd > 0) discountAmount = Math.min(discountAmount, Number(cv.maxDiscountVnd));
            } else if (cv.discountType === 'fixed') {
              discountAmount = Math.min(subtotal, Number(cv.discountValue || 0));
            } else if (cv.discountType === 'free_shipping') {
              shippingFee = 0;
            }
          } else {
            const usedExtRaw = typeof window !== 'undefined' ? window.localStorage.getItem('roar_cube_used_external_v1') : null;
            const usedExt: string[] = usedExtRaw ? JSON.parse(usedExtRaw) : [];
            const extRule = resolveSpecialPromoRule(code);
            if (extRule && (!extRule.oneTimeExternal || !usedExt.includes(code)) && subtotal >= extRule.min) {
              appliedVoucher = code;
              if (extRule.dtype === 'percent') {
                discountAmount = Math.min(extRule.max, Math.round((subtotal * extRule.val) / 100));
              } else if (extRule.dtype === 'fixed') {
                discountAmount = Math.min(subtotal, extRule.val);
              } else if (extRule.dtype === 'free_shipping') {
                shippingFee = 0;
              }
              if (extRule.oneTimeExternal && typeof window !== 'undefined') {
                try {
                  window.localStorage.setItem('roar_cube_used_external_v1', JSON.stringify([...usedExt, code]));
                } catch {
                  // ignore
                }
              }
            }
          }
        }
      }
    }
    const isSubOrder = body.deliveryPlan === 'biweekly' || body.deliveryPlan === 'monthly';
    const subscriptionDiscount = isSubOrder ? Math.round(subtotal * 0.1) : 0;
    discountAmount = Math.min(subtotal, discountAmount + subscriptionDiscount);

    const refPolicy = getReferralPolicy(state);
    let pointsRedeemed = 0;
    let pointsDiscount = 0;
    const paymentMethod = String(body.paymentMethod || 'vietqr');
    const requestedPoints = Math.max(0, Math.floor(Number(body.pointsToRedeem || 0)));
    if (requestedPoints > 0 && u && paymentMethod !== 'points') {
      const vndPerPt = Math.max(1, refPolicy.vndPerPoint || 100);
      const maxRedeemPct = refPolicy.maxPointRedeemOrderPct || 30;
      const remainingSub = Math.max(0, subtotal - discountAmount);
      const maxDiscountVnd = Math.min(Math.floor((subtotal * maxRedeemPct) / 100), remainingSub);
      const maxPts = Math.floor(maxDiscountVnd / vndPerPt);
      pointsRedeemed = Math.min(requestedPoints, u.points ?? 0, maxPts);
      pointsDiscount = pointsRedeemed * vndPerPt;
    }

    const total = Math.max(0, subtotal - discountAmount - pointsDiscount + shippingFee);
    let initialPaymentStatus = total === 0 ? 'paid' : 'awaiting_payment';
    const orderNumber = `RC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    if (paymentMethod === 'wallet') {
      if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập để thanh toán bằng Ví ROAR.' }, 401);
      if (total > 0) {
        if ((u.walletBalance ?? 0) < total) {
          return jsonResponse({ error: `Số dư Ví ROAR (${(u.walletBalance ?? 0).toLocaleString('vi-VN')}₫) không đủ.` }, 400);
        }
        u.walletBalance = (u.walletBalance ?? 0) - total;
        state.walletTransactions.unshift({
          id: Date.now(),
          user_id: u.id,
          tx_type: 'spend',
          type: 'spend',
          amount_vnd: -total,
          amount: total,
          bonus_vnd: 0,
          bonus_amount: 0,
          bonus_pct: 0,
          points_delta: 0,
          balance_after: u.walletBalance,
          reference_code: orderNumber,
          note: `Thanh toán đơn hàng ${orderNumber}`,
          created_at: new Date().toISOString(),
        });
      }
      if (pointsRedeemed > 0) {
        u.points = Math.max(0, (u.points ?? 0) - pointsRedeemed);
      }
      initialPaymentStatus = 'paid';
    } else if (paymentMethod === 'points') {
      if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập để thanh toán bằng Điểm ROAR.' }, 401);
      const vndPerPt = Math.max(1, refPolicy.vndPerPoint || 100);
      const needed = Math.ceil(total / vndPerPt);
      if ((u.points ?? 0) < needed) {
        return jsonResponse({ error: `Bạn cần ${needed.toLocaleString('vi-VN')} điểm để thanh toán đơn này.` }, 400);
      }
      u.points = Math.max(0, (u.points ?? 0) - needed);
      pointsRedeemed = needed;
      pointsDiscount = total;
      initialPaymentStatus = 'paid';
    } else if (pointsRedeemed > 0 && u) {
      u.points = Math.max(0, (u.points ?? 0) - pointsRedeemed);
    }

    const resolvedCustomer = resolveOrCreateStaticCustomer(state, {
      authUser: u,
      customerName: cleanCustomerName,
      customerEmail: cleanCustomerEmail,
      customerPhone: cleanCustomerPhone,
    });
    const buyer = resolvedCustomer.user;

    if (resolvedCustomer.isNewMember && resolvedCustomer.welcomePoints > 0) {
      appendPointsLedger(state, buyer, {
        source: 'welcome_bonus',
        entry_type: 'earn',
        points: resolvedCustomer.welcomePoints,
        order_number: orderNumber,
        description_vi: 'Quà chào mừng tạo tài khoản tự động khi đặt đơn đầu tiên',
        description_en: 'Welcome bonus on automatic first-order membership creation',
      });
    }

    if (pointsRedeemed > 0 && u) {
      appendPointsLedger(state, u, {
        source: 'redeem_order',
        entry_type: 'redeem',
        points: -pointsRedeemed,
        order_number: orderNumber,
        order_amount_vnd: total,
        description_vi: `Quy đổi ${pointsRedeemed.toLocaleString('vi-VN')} điểm giảm ${pointsDiscount.toLocaleString('vi-VN')}₫ cho đơn ${orderNumber}`,
        description_en: `Redeemed ${pointsRedeemed.toLocaleString('en-US')} pts (-${pointsDiscount.toLocaleString('en-US')} VND) on order ${orderNumber}`,
      });
    }

    const orderId = Date.now();
    if (redeemedGameClaim) {
      redeemedGameClaim.status = 'redeemed';
      redeemedGameClaim.redeemed_order_id = orderId;
      redeemedGameClaim.redeemed_at = new Date().toISOString();
    } else if (redeemedPromoObj) {
      redeemedPromoObj.used_count = (redeemedPromoObj.used_count || 0) + 1;
      const matchedClaim = (state.gameClaims || []).find(
        (c: any) => String(c.promo_code || '').toUpperCase() === String(appliedVoucher).toUpperCase() && c.status === 'active'
      );
      if (matchedClaim) {
        matchedClaim.status = 'redeemed';
        matchedClaim.redeemed_order_id = orderId;
        matchedClaim.redeemed_at = new Date().toISOString();
      }
    }
    const issuedDispatches: any[] = [];
    if (hasDigitalVouchers) {
      const dispatchStatus = initialPaymentStatus === 'paid' ? 'active' : 'pending_payment';
      const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
      let seq = 0;
      for (const ri of resolvedItems as any[]) {
        if (!ri.is_digital_voucher) continue;
        const issueQty = Math.min(20, Math.max(1, Math.floor(ri.quantity || 1)));
        for (let q = 0; q < issueQty; q++) {
          seq += 1;
          const seg = () => Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X');
          issuedDispatches.push({
            id: orderId + seq,
            order_id: orderId,
            order_number: orderNumber,
            product_id: ri.product_id,
            product_slug: ri.product_slug || '',
            product_name_vi: ri.product_name_vi,
            product_name_en: ri.product_name_en,
            voucher_code: `ROAR-GIFT-${seg()}-${seg()}`,
            purchase_mode: 'self',
            delivery_channel: 'email',
            sender_name: cleanCustomerName,
            recipient_name: cleanCustomerName,
            recipient_contact: cleanCustomerEmail || buyer.email || cleanCustomerPhone,
            gift_message: String(body.notes || '').trim().slice(0, 240),
            face_value_vnd: ri.unit_price_vnd,
            status: dispatchStatus,
            expires_at: expiresAt,
          });
        }
      }
    }

    const maskedOrderDispatches = issuedDispatches.map((d) =>
      d.status === 'pending_payment'
        ? { ...d, voucher_code: 'ROAR-GIFT-••••-••••', is_code_masked: true }
        : { ...d, is_code_masked: false }
    );

    const newOrder = {
      id: orderId,
      order_number: orderNumber,
      user_id: buyer.id,
      customer_name: cleanCustomerName,
      customer_email: cleanCustomerEmail || buyer.email,
      customer_phone: cleanCustomerPhone,
      shipping_address: cleanShippingAddress,
      currency: body.currency || 'VND',
      subtotal,
      discount_amount: discountAmount,
      points_redeemed: pointsRedeemed,
      points_discount: pointsDiscount,
      shipping_fee: shippingFee,
      total,
      voucher_code: appliedVoucher,
      payment_method: paymentMethod,
      payment_status: initialPaymentStatus,
      order_status: isVoucherOnlyOrder && initialPaymentStatus === 'paid' ? 'Completed' : 'Pending',
      notes: [
        String(body.notes || '').trim(),
        redeemedGameClaim
          ? `[Quà tặng Mini-Game kèm đơn: ${redeemedGameClaim.gift_product_name_vi || redeemedGameClaim.reward_label_vi} · Mã ${redeemedGameClaim.claim_code}]`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      items: resolvedItems,
      gift_dispatches: issuedDispatches,
    };
    state.orders.unshift(newOrder);

    // Membership Cashback Points (1% - 12% by tier)
    const vndPerPt = refPolicy.vndPerPoint || 100;
    const cashbackPct = calculateMembershipCashbackRate(buyer.tier, refPolicy);
    const cashbackPts = total > 0 ? Math.max(1, Math.round(((total * cashbackPct) / 100) / vndPerPt)) : 0;
    if (cashbackPts > 0) {
      buyer.points = (buyer.points ?? 0) + cashbackPts;
      appendPointsLedger(state, buyer, {
        source: 'order_cashback',
        entry_type: 'earn',
        points: cashbackPts,
        order_number: orderNumber,
        commission_rate_pct: cashbackPct,
        order_amount_vnd: total,
        description_vi: `Hoàn điểm ${cashbackPct}% (${buyer.tier}) từ đơn hàng ${orderNumber}`,
        description_en: `${cashbackPct}% membership cashback (${buyer.tier}) on order ${orderNumber}`,
      });
    }

    if (issuedDispatches.length > 0 && initialPaymentStatus === 'paid') {
      pushMemberNotification(state, buyer.id, {
        title_vi: `Đã kích hoạt ${issuedDispatches.length} mã E-Voucher (${orderNumber})`,
        title_en: `Activated ${issuedDispatches.length} E-Voucher code(s) (${orderNumber})`,
        message_vi: `Thanh toán hoàn tất! Mã E-Voucher điện tử của bạn: ${issuedDispatches.map((d) => d.voucher_code).join(', ')}.`,
        message_en: `Payment complete! Active E-Voucher code(s): ${issuedDispatches.map((d) => d.voucher_code).join(', ')}.`,
        category: 'promo',
        link_url: '/account?tab=vouchers',
      });
    } else {
      pushMemberNotification(state, buyer.id, {
        title_vi: `Đã tiếp nhận đơn hàng ${orderNumber}${cashbackPts > 0 ? ` (+${cashbackPts.toLocaleString('vi-VN')} điểm)` : ''}`,
        title_en: `Order ${orderNumber} received${cashbackPts > 0 ? ` (+${cashbackPts.toLocaleString('en-US')} pts)` : ''}`,
        message_vi: `Đơn hàng trị giá ${total.toLocaleString('vi-VN')}₫ đã được ghi nhận.${cashbackPts > 0 ? ` Bạn nhận hoàn điểm ${cashbackPct}% (+${cashbackPts.toLocaleString('vi-VN')} điểm ROAR).` : ''}${pointsRedeemed > 0 ? ` Đã quy đổi ${pointsRedeemed.toLocaleString('vi-VN')} điểm (-${pointsDiscount.toLocaleString('vi-VN')}₫).` : ''}`,
        message_en: `Your order of ${total.toLocaleString('en-US')} VND is confirmed.${cashbackPts > 0 ? ` Earned +${cashbackPts.toLocaleString('en-US')} pts (${cashbackPct}% cashback).` : ''}`,
        category: 'order',
        link_url: issuedDispatches.length > 0 ? '/account?tab=vouchers' : '/account?tab=orders',
      });
    }

    // 2-Tier Referral Commissions (F1 Direct 5%-12% & F2 Indirect 2%-5%)
    if (refPolicy.enabled && total > 0 && buyer.referredByUserId) {
      const f1User = state.users.find((x) => x.id === buyer.referredByUserId);
      if (f1User && f1User.id !== buyer.id) {
        const f1Pct = calculateF1CommissionRate(total, refPolicy);
        const f1Pts = Math.max(1, Math.round(((total * f1Pct) / 100) / vndPerPt));
        f1User.points = (f1User.points ?? 0) + f1Pts;
        appendPointsLedger(state, f1User, {
          source: 'referral_f1',
          entry_type: 'earn',
          points: f1Pts,
          order_number: orderNumber,
          related_member_code: buyer.memberCode,
          related_member_name: buyer.fullName,
          commission_rate_pct: f1Pct,
          order_amount_vnd: total,
          description_vi: `Hoa hồng F1 trực tiếp ${f1Pct}% từ đơn ${orderNumber} của ${buyer.fullName}`,
          description_en: `${f1Pct}% F1 direct commission from ${buyer.fullName}'s order ${orderNumber}`,
        });
        pushMemberNotification(state, f1User.id, {
          title_vi: `+${f1Pts.toLocaleString('vi-VN')} điểm hoa hồng F1 (${f1Pct}%)!`,
          title_en: `+${f1Pts.toLocaleString('en-US')} F1 Commission Points (${f1Pct}%)!`,
          message_vi: `Thành viên F1 ${buyer.fullName} vừa đặt đơn ${orderNumber} (${total.toLocaleString('vi-VN')}₫).`,
          message_en: `Your F1 member ${buyer.fullName} placed order ${orderNumber}.`,
          category: 'loyalty',
          link_url: '/account?tab=rewards',
        });

        // Update or create ReferralLinkRecord
        if (!Array.isArray(state.referrals)) state.referrals = [];
        let refLink = state.referrals.find(
          (r) => r.referrer_user_id === f1User.id && r.referee_user_id === buyer.id
        );
        const f2User =
          f1User.referredByUserId && f1User.referredByUserId !== buyer.id && f1User.referredByUserId !== f1User.id
            ? state.users.find((x) => x.id === f1User.referredByUserId) || null
            : null;
        if (!refLink) {
          refLink = {
            id: Date.now() + 2,
            referrer_user_id: f1User.id,
            referrer_member_code: f1User.memberCode,
            referrer_name: f1User.fullName,
            referrer_email: f1User.email,
            referee_user_id: buyer.id,
            referee_member_code: buyer.memberCode,
            referee_name: buyer.fullName,
            referee_email: buyer.email,
            referral_code: f1User.memberCode,
            parent_f2_user_id: f2User?.id ?? null,
            parent_f2_member_code: f2User?.memberCode ?? null,
            status: 'rewarded',
            orders_count: 0,
            total_spend_vnd: 0,
            f1_commission_points: 0,
            f2_commission_points: 0,
            referrer_reward_vnd: 0,
            created_at: newOrder.created_at,
          };
          state.referrals.unshift(refLink);
        }
        refLink.orders_count += 1;
        refLink.total_spend_vnd += total;
        refLink.f1_commission_points += f1Pts;
        refLink.referrer_reward_vnd += f1Pts * vndPerPt;
        refLink.status = 'rewarded';
        if (!refLink.first_order_at) refLink.first_order_at = newOrder.created_at;

        // F2 Indirect Commission
        if (f2User) {
          const f2ActiveF1Count = (state.referrals || []).filter(
            (r) => r.referrer_user_id === f2User.id && (r.orders_count > 0 || r.status === 'rewarded' || r.status === 'active')
          ).length;
          const f2Calc = calculateF2CommissionRate(f2ActiveF1Count, f2User.tier, refPolicy);
          const f2Pts = Math.max(1, Math.round(((total * f2Calc.pct) / 100) / vndPerPt));
          f2User.points = (f2User.points ?? 0) + f2Pts;
          refLink.f2_commission_points += f2Pts;
          appendPointsLedger(state, f2User, {
            source: 'referral_f2',
            entry_type: 'earn',
            points: f2Pts,
            order_number: orderNumber,
            related_member_code: buyer.memberCode,
            related_member_name: `${buyer.fullName} (qua F1 ${f1User.fullName})`,
            commission_rate_pct: f2Calc.pct,
            order_amount_vnd: total,
            description_vi: `Hoa hồng F2 gián tiếp ${f2Calc.pct}% (${f2Calc.levelVi}) từ đơn ${orderNumber} của ${buyer.fullName}`,
            description_en: `${f2Calc.pct}% F2 indirect commission (${f2Calc.levelEn}) from order ${orderNumber}`,
          });
          pushMemberNotification(state, f2User.id, {
            title_vi: `+${f2Pts.toLocaleString('vi-VN')} điểm hoa hồng F2 (${f2Calc.pct}%)!`,
            title_en: `+${f2Pts.toLocaleString('en-US')} F2 Indirect Points (${f2Calc.pct}%)!`,
            message_vi: `Nhánh F2 (${buyer.fullName} qua F1 ${f1User.fullName}) vừa phát sinh đơn ${orderNumber}.`,
            message_en: `Your F2 network generated order ${orderNumber}.`,
            category: 'loyalty',
            link_url: '/account?tab=rewards',
          });
          syncStaticUserTier(state, f2User);
        }
        syncStaticUserTier(state, f1User);
      }
    }
    syncStaticUserTier(state, buyer);
    writeState(state);
    const cloudSynced = await pushCloudOrder({
      order_number: newOrder.order_number,
      member_code: resolvedCustomer.user.memberCode,
      customer_name: newOrder.customer_name,
      customer_email: newOrder.customer_email,
      customer_phone: newOrder.customer_phone,
      shipping_address: newOrder.shipping_address,
      currency: newOrder.currency,
      subtotal: newOrder.subtotal,
      discount_amount: newOrder.discount_amount,
      shipping_fee: newOrder.shipping_fee,
      total: newOrder.total,
      voucher_code: newOrder.voucher_code,
      payment_method: newOrder.payment_method,
      payment_status: newOrder.payment_status,
      notes: newOrder.notes,
      items: resolvedItems,
    });
    if (resolvedCustomer.user.role !== 'admin' && resolvedCustomer.user.password) {
      void upsertCloudMemberVault({
        identifier: resolvedCustomer.user.email,
        password: resolvedCustomer.user.password,
        memberCode: resolvedCustomer.user.memberCode,
        displayName: resolvedCustomer.user.fullName,
        role: resolvedCustomer.user.role,
        addOrderNumber: newOrder.order_number,
      });
    }
    return jsonResponse({
      ok: true,
      cloudSynced,
      order: {
        orderId: newOrder.id,
        orderNumber,
        total,
        subtotal,
        discountAmount,
        pointsDiscount,
        shippingFee,
        paymentMethod: newOrder.payment_method,
        paymentStatus: newOrder.payment_status,
        orderStatus: newOrder.order_status,
        walletBalanceVnd: buyer.walletBalance ?? 0,
        customerEmail: newOrder.customer_email,
      },
      giftDispatches: maskedOrderDispatches,
      updatedWalletBalanceVnd: buyer.walletBalance ?? 0,
      updatedPoints: {
        available: buyer.points ?? 0,
        pending: 0,
        redeemed: 0,
        expired: 0,
        expiringSoon: 0,
      },
      membership: {
        isNewMember: resolvedCustomer.isNewMember,
        matchedExisting: resolvedCustomer.matchedExisting,
        memberCode: resolvedCustomer.user.memberCode,
        tier: resolvedCustomer.user.tier,
        fullName: resolvedCustomer.user.fullName,
        welcomePoints: resolvedCustomer.welcomePoints,
      },
      ...(!u && resolvedCustomer.isNewMember
        ? { auth: { token: `static-token-${resolvedCustomer.user.id}`, user: toPublicUser(resolvedCustomer.user) } }
        : {}),
    }, 201);
  }

  if (pathname === '/api/orders/shipping-status' && method === 'GET') {
    const orderId = (searchParams.get('orderId') || searchParams.get('orderNumber') || '').trim().toUpperCase();
    const email = (searchParams.get('email') || '').trim().toLowerCase();
    if (!orderId || !email) {
      return jsonResponse({ error: 'Vui lòng nhập đầy đủ Mã đơn hàng (Order ID) và Email đặt hàng.' }, 400);
    }
    const matched = state.orders.find(
      (o) =>
        String(o.order_number || '').trim().toUpperCase() === orderId &&
        String(o.customer_email || '').trim().toLowerCase() === email
    );
    if (!matched) {
      return jsonResponse({ error: 'Không tìm thấy đơn hàng khớp với Mã đơn hàng và Email đã nhập.' }, 404);
    }
    const shipping = buildLiveShippingTracking(matched);
    return jsonResponse({
      ok: true,
      shipping,
      order: { ...matched, shipping_tracking: shipping },
    });
  }

  const orderActionMatch = pathname.match(/^\/api\/orders\/([^/]+)\/request-action$/);
  if (orderActionMatch && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const orderNo = decodeURIComponent(orderActionMatch[1]);
    const order = state.orders.find((o) => o.order_number === orderNo && o.user_id === me.id);
    if (!order) return jsonResponse({ error: 'Order not found' }, 404);
    if (body?.action === 'cancel' && (order.order_status === 'Pending' || order.order_status === 'Confirmed')) {
      order.order_status = 'Cancelled';
      if (order.payment_method === 'wallet' && order.payment_status === 'paid' && Number(order.total || 0) > 0) {
        const refundAmt = Number(order.total || 0);
        me.walletBalance = (me.walletBalance ?? 0) + refundAmt;
        order.payment_status = 'refunded';
        state.walletTransactions.unshift({
          id: Date.now(),
          user_id: me.id,
          tx_type: 'refund',
          type: 'refund',
          amount_vnd: refundAmt,
          amount: refundAmt,
          bonus_vnd: 0,
          bonus_amount: 0,
          bonus_pct: 0,
          points_delta: 0,
          balance_after: me.walletBalance,
          reference_code: `REFUND-${order.order_number}`,
          note: `Hoàn tiền Ví ROAR từ đơn ${order.order_number} (Cancelled)`,
          created_at: new Date().toISOString(),
        });
      }
      if (Number(order.points_redeemed || 0) > 0) {
        me.points = (me.points ?? 0) + Number(order.points_redeemed);
      }
      writeState(state);
      return jsonResponse({ ok: true, status: 'Cancelled' });
    }
    if (body?.action === 'return' && order.order_status === 'Completed') {
      order.notes = `${order.notes || ''} [Return Requested]`.trim();
      writeState(state);
      return jsonResponse({ ok: true, status: 'Return Requested' });
    }
    return jsonResponse({ error: 'Action not allowed for current order status' }, 400);
  }

  // 6b. Gift Voucher Checkout, My Vouchers & Payment Confirmation (Static Fallback)
  if (pathname === '/api/gift-vouchers/checkout' && method === 'POST') {
    const normalizePhoneKey = (raw: string) => {
      const d = String(raw || '').replace(/\D/g, '');
      if (!d) return '';
      return d.startsWith('84') && d.length >= 10 ? `0${d.slice(2)}` : d;
    };
    const maskDispatches = (list: any[]) =>
      list.map((d) =>
        d.status === 'pending_payment'
          ? { ...d, voucher_code: 'ROAR-GIFT-••••-••••', is_code_masked: true }
          : d
      );

    const allProds = [...(snap?.tables?.products || []), ...state.createdProducts];
    const product = allProds.find(
      (p: any) => p.id === Number(body.productId) || (body.productSlug && p.slug === String(body.productSlug))
    );
    if (!product || (product.sub_category !== 'Gift Voucher' && !String(product.slug || '').startsWith('gift-voucher-'))) {
      return jsonResponse({ error: 'Sản phẩm Gift Voucher không tồn tại' }, 404);
    }

    const mode = body.purchaseMode === 'self' ? 'self' : 'gift';
    const channel = body.deliveryChannel === 'email' ? 'email' : 'zalo_sms';
    const authU = resolveTokenUser(headers, state);
    const finalSenderName = String(body.senderName || authU?.fullName || '').trim();
    const finalSenderEmail = String(body.senderEmail || authU?.email || '').trim().toLowerCase();
    const finalSenderPhone = String(body.senderPhone || authU?.phone || '').trim();
    const senderPhoneKey = normalizePhoneKey(finalSenderPhone);

    if (!finalSenderName || (!finalSenderEmail && !finalSenderPhone)) {
      return jsonResponse({ error: 'Vui lòng nhập họ tên và số điện thoại hoặc email của người mua.' }, 400);
    }

    const normalizedRecipients: Array<{ name: string; contact: string }> = [];
    if (mode === 'self') {
      const qty = Math.min(20, Math.max(1, Math.floor(Number(body.selfQuantity || 1))));
      const contact = channel === 'email' ? finalSenderEmail || finalSenderPhone : finalSenderPhone || finalSenderEmail;
      for (let i = 0; i < qty; i++) normalizedRecipients.push({ name: finalSenderName, contact });
    } else {
      const recs = Array.isArray(body.recipients) ? body.recipients : [];
      if (recs.length === 0 || recs.length > 20) {
        return jsonResponse({ error: 'Vui lòng thêm từ 1 đến 20 người nhận Voucher.' }, 400);
      }
      for (const r of recs) {
        if (!String(r?.name || '').trim() || !String(r?.contact || '').trim()) {
          return jsonResponse({ error: 'Mỗi người nhận cần nhập đầy đủ tên và SĐT Zalo hoặc Email.' }, 400);
        }
        normalizedRecipients.push({ name: String(r.name).trim(), contact: String(r.contact).trim() });
      }
    }

    const resolvedCustomer = resolveOrCreateStaticCustomer(state, {
      authUser: authU,
      customerName: finalSenderName,
      customerEmail: finalSenderEmail,
      customerPhone: finalSenderPhone,
    });
    const member = resolvedCustomer.user;
    const isNewMember = resolvedCustomer.isNewMember;
    const matchedExisting = resolvedCustomer.matchedExisting;

    const unitPriceVnd = Number(product.price_vnd || 0);
    const qty = normalizedRecipients.length;
    const subtotal = unitPriceVnd * qty;
    const finalMethod = String(body.paymentMethod || 'vietqr');
    let discountAmount = 0;
    if (body.promoCode) {
      const promo = (snap?.tables?.promotions || []).find(
        (p: any) => String(p.code || '').toUpperCase() === String(body.promoCode).trim().toUpperCase() && p.active
      );
      if (promo && subtotal >= Number(promo.min_order_value || 0)) {
        discountAmount =
          promo.discount_type === 'percent'
            ? Math.min(promo.max_discount || subtotal, Math.round((subtotal * promo.discount_value) / 100))
            : Math.min(subtotal, promo.discount_value || 0);
      }
    }
    let pointsRedeemed = 0;
    let pointsDiscount = 0;
    const requestedPoints = Math.max(0, Math.floor(Number(body.pointsToRedeem || 0)));
    if (requestedPoints > 0 && authU && finalMethod !== 'points') {
      const availPts = Math.max(0, Math.floor(Number(authU.points ?? 0)));
      const maxDiscountVnd = Math.floor((subtotal * 30) / 100);
      const maxPointsByRule = Math.floor(maxDiscountVnd / 100);
      pointsRedeemed = Math.min(requestedPoints, availPts, maxPointsByRule);
      pointsDiscount = pointsRedeemed * 100;
    }

    const total = Math.max(0, subtotal - discountAmount - pointsDiscount);
    const orderNumber = `RC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowSql = new Date().toISOString().slice(0, 19).replace('T', ' ');
    let isPaid = false;

    if (finalMethod === 'wallet') {
      if (!authU) {
        return jsonResponse({ error: 'Vui lòng đăng nhập để thanh toán bằng Ví Thành viên ROAR.' }, 401);
      }
      const currentBal = Number(authU.walletBalance ?? 0);
      if (currentBal < total) {
        return jsonResponse(
          {
            error: `Số dư Ví ROAR (${currentBal.toLocaleString('vi-VN')}₫) không đủ để thanh toán (${total.toLocaleString('vi-VN')}₫).`,
          },
          400
        );
      }
      authU.walletBalance = Math.max(0, currentBal - total);
      state.walletTransactions.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        user_id: authU.id,
        tx_type: 'spend',
        amount_vnd: -total,
        bonus_vnd: 0,
        bonus_pct: 0,
        points_delta: 0,
        note: `Mua / Tặng Gift Voucher ${orderNumber}`,
        reference_code: orderNumber,
        created_at: nowSql,
      });
      isPaid = true;
    } else if (finalMethod === 'points') {
      if (!authU) {
        return jsonResponse({ error: 'Vui lòng đăng nhập để đổi bằng Điểm thưởng ROAR.' }, 401);
      }
      const availPts = Math.max(0, Math.floor(Number(authU.points ?? 0)));
      const pointsNeeded = Math.ceil(total / 100);
      if (availPts < pointsNeeded) {
        return jsonResponse(
          {
            error: `Bạn cần ${pointsNeeded.toLocaleString('vi-VN')} điểm để thanh toán (hiện có ${availPts.toLocaleString('vi-VN')} điểm).`,
          },
          400
        );
      }
      pointsRedeemed += pointsNeeded;
      pointsDiscount += total;
      isPaid = true;
    } else if (total === 0) {
      isPaid = true;
    }

    if (pointsRedeemed > 0 && authU) {
      authU.points = Math.max(0, Number(authU.points ?? 0) - pointsRedeemed);
      state.pointsLedger = state.pointsLedger || [];
      state.pointsLedger.unshift({
        id: Date.now() + Math.floor(Math.random() * 1000),
        user_id: authU.id,
        member_code: authU.memberCode,
        user_name: authU.fullName,
        user_email: authU.email,
        entry_type: 'redeem',
        source: 'redeem_order',
        points: -pointsRedeemed,
        vnd_equivalent: -pointsDiscount,
        order_number: orderNumber,
        description_vi: `Quy đổi ${pointsRedeemed} điểm cho đơn Gift Voucher ${orderNumber}`,
        description_en: `Redeemed ${pointsRedeemed} points on Gift Voucher order ${orderNumber}`,
        created_at: nowSql,
      });
    }

    const dispatchStatus = isPaid ? 'active' : 'pending_payment';
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
    const resolvedOrderEmail = finalSenderEmail || member.email;

    const dispatches = normalizedRecipients.map((r, idx) => ({
      id: Date.now() + idx,
      order_id: Date.now(),
      order_number: orderNumber,
      product_id: product.id,
      product_slug: product.slug,
      voucher_code: `ROAR-GIFT-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      purchase_mode: mode,
      delivery_channel: channel,
      sender_name: finalSenderName,
      recipient_name: r.name,
      recipient_contact: r.contact,
      gift_message: String(body.giftMessage || '').trim().slice(0, 300),
      face_value_vnd: unitPriceVnd,
      status: dispatchStatus,
      expires_at: expiresAt,
    }));

    const newOrder = {
      id: Date.now(),
      order_number: orderNumber,
      user_id: member.id,
      customer_name: finalSenderName,
      customer_email: resolvedOrderEmail,
      customer_phone: finalSenderPhone || resolvedOrderEmail,
      shipping_address: `[E-Voucher Digital Dispatch]`,
      currency: 'VND',
      subtotal,
      discount_amount: discountAmount,
      points_redeemed: pointsRedeemed,
      points_discount: pointsDiscount,
      shipping_fee: 0,
      total,
      payment_method: finalMethod,
      payment_status: isPaid ? 'paid' : 'awaiting_payment',
      order_status: isPaid ? 'Completed' : 'Pending',
      notes: String(body.giftMessage || ''),
      created_at: nowSql,
      items: [
        {
          id: Date.now(),
          product_id: product.id,
          sku: product.sku,
          product_name_vi: product.name_vi,
          product_name_en: product.name_en,
          variant_label: `E-Voucher (${unitPriceVnd.toLocaleString('vi-VN')}₫)`,
          quantity: qty,
          unit_price_vnd: unitPriceVnd,
          line_total_vnd: subtotal,
        },
      ],
      gift_dispatches: dispatches,
    };
    state.orders.unshift(newOrder);
    pushMemberNotification(state, member.id, {
      title_vi: `Đã tạo đơn E-Voucher ${orderNumber}`,
      title_en: `E-Voucher Order ${orderNumber} Created`,
      message_vi: isPaid
        ? `Đơn quà tặng trị giá ${total.toLocaleString('vi-VN')}₫ đã kích hoạt thành công (${qty} mã Voucher).`
        : `Đơn quà tặng trị giá ${total.toLocaleString('vi-VN')}₫ đang chờ xác nhận thanh toán QR để kích hoạt mã.`,
      message_en: isPaid
        ? `Your ${total.toLocaleString('en-US')} VND E-Voucher order (${qty} code(s)) is now active.`
        : `Your ${total.toLocaleString('en-US')} VND E-Voucher order is awaiting QR payment confirmation.`,
      category: 'promo',
      link_url: '/account?tab=vouchers',
    });
    writeState(state);
    const cloudSynced = await pushCloudOrder({
      order_number: newOrder.order_number,
      member_code: member.memberCode,
      customer_name: newOrder.customer_name,
      customer_email: newOrder.customer_email,
      customer_phone: newOrder.customer_phone,
      shipping_address: newOrder.shipping_address,
      currency: newOrder.currency,
      subtotal: newOrder.subtotal,
      discount_amount: newOrder.discount_amount,
      shipping_fee: 0,
      total: newOrder.total,
      payment_method: newOrder.payment_method,
      payment_status: isPaid ? 'paid_wallet' : 'unpaid',
      notes: `[E-Voucher x${qty}] ${newOrder.notes || ''}`.trim(),
      items: newOrder.items,
    });
    if (member.role !== 'admin' && member.password) {
      void upsertCloudMemberVault({
        identifier: member.email,
        password: member.password,
        memberCode: member.memberCode,
        displayName: member.fullName,
        role: member.role,
        addOrderNumber: newOrder.order_number,
      });
    }

    return jsonResponse(
      {
        ok: true,
        cloudSynced,
        order: {
          orderId: newOrder.id,
          orderNumber,
          subtotal,
          discountAmount,
          pointsDiscount,
          shippingFee: 0,
          total,
          walletBalanceVnd: authU?.walletBalance ?? member.walletBalance ?? 0,
          paymentMethod: finalMethod,
          paymentStatus: newOrder.payment_status,
          orderStatus: newOrder.order_status,
          customerEmail: resolvedOrderEmail,
          customerPhone: finalSenderPhone,
        },
        dispatches: maskDispatches(dispatches),
        updatedWalletBalanceVnd: authU?.walletBalance ?? member.walletBalance ?? 0,
        updatedPoints: {
          available: authU?.points ?? member.points ?? 0,
          pending: 0,
          redeemed: 0,
          expired: 0,
          expiringSoon: 0,
        },
        membership: {
          isNewMember,
          matchedExisting,
          memberCode: member.memberCode,
          tier: member.tier,
          fullName: member.fullName,
          email: isNewMember ? member.email : undefined,
          phone: isNewMember ? member.phone : undefined,
          welcomePoints: isNewMember ? 50 : 0,
        },
        ...(!authU && isNewMember ? { auth: { token: `static-token-${member.id}`, user: toPublicUser(member) } } : {}),
      },
      201
    );
  }

  if (pathname === '/api/gift-vouchers/mine' && method === 'GET') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Unauthorized' }, 401);
    const matchingOrders = state.orders.filter(
      (o: any) => o.user_id === me.id || String(o.customer_email || '').toLowerCase() === me.email.toLowerCase()
    );
    // Live-sync orders with pending gift vouchers from authoritative Cloud Firestore so Admin approvals unlock codes immediately
    const ordersWithDispatches = matchingOrders.filter((o: any) => Array.isArray(o.gift_dispatches) && o.gift_dispatches.length > 0);
    let vouchersDirty = false;
    if (ordersWithDispatches.length > 0) {
      const cloudTracked = await lookupCloudOrderTrackingBatch(
        ordersWithDispatches.slice(0, 15).map((o: any) => String(o.order_number || ''))
      );
      for (const o of ordersWithDispatches) {
        const live = cloudTracked.get(String(o.order_number || '').trim().toUpperCase());
        if (live) {
          if (o.order_status !== live.order_status || o.payment_status !== live.payment_status) {
            o.order_status = live.order_status;
            o.payment_status = live.payment_status;
            if (live.tracking_code) o.tracking_code = live.tracking_code;
            o.updated_at = live.updated_at;
            vouchersDirty = true;
          }
        }
        if (syncOrderGiftDispatches(o)) {
          vouchersDirty = true;
        }
      }
    }
    if (vouchersDirty) writeState(state);
    const list = matchingOrders
      .flatMap((o: any) => (Array.isArray(o.gift_dispatches) ? o.gift_dispatches : []))
      .map((d: any) =>
        d.status === 'pending_payment'
          ? { ...d, voucher_code: 'ROAR-GIFT-••••-••••', is_code_masked: true }
          : { ...d, is_code_masked: false }
      );
    return jsonResponse({ dispatches: list });
  }

  if (/^\/api\/orders\/[^/]+\/confirm-payment-reference$/.test(pathname) && method === 'POST') {
    const orderNo = decodeURIComponent(pathname.split('/')[3] || '').toUpperCase();
    const email = String(body.email || '').trim().toLowerCase();
    const target = state.orders.find(
      (o: any) =>
        String(o.order_number || '').toUpperCase() === orderNo &&
        (!email || String(o.customer_email || '').toLowerCase() === email)
    );
    if (!target) return jsonResponse({ error: 'Order not found' }, 404);
    target.payment_status = 'pending_verification';
    const refText = String(body.transferReference || body.reference || '').trim();
    if (refText) {
      target.notes = [target.notes, `[Mã GD khách báo: ${refText}]`].filter(Boolean).join(' ');
    }
    writeState(state);
    const ticketId = await pushCloudPaymentConfirmation({
      orderNumber: target.order_number,
      customerName: target.customer_name || 'Khách ROAR',
      email: target.customer_email || 'guest@roarcoffee.vn',
      phone: target.customer_phone || '00000000',
      amountVnd: Number(target.total || 0),
      transferReference: refText || 'Đã chuyển khoản',
    });
    return jsonResponse({ ok: true, cloudSynced: Boolean(ticketId), paymentStatus: 'pending_verification' });
  }

  if (pathname === '/api/orders/track' && method === 'GET') {
    const orderNumber = (searchParams.get('orderNumber') || '').trim().toUpperCase();
    const phone = (searchParams.get('phone') || '').replace(/\D/g, '').replace(/^84/, '0');
    const email = (searchParams.get('email') || '').trim().toLowerCase();
    const matches = state.orders.filter((o) => {
      if (orderNumber && email) {
        return (
          String(o.order_number || '').trim().toUpperCase() === orderNumber &&
          String(o.customer_email || '').trim().toLowerCase() === email
        );
      }
      if (orderNumber && String(o.order_number || '').trim().toUpperCase() === orderNumber) return true;
      if (email && String(o.customer_email || '').trim().toLowerCase() === email) return true;
      if (phone) {
        const op = String(o.customer_phone || '').replace(/\D/g, '').replace(/^84/, '0');
        if (op === phone) return true;
      }
      return false;
    });
    if (matches.length === 0 && orderNumber) {
      const cloudTrack = await lookupCloudOrderTracking(orderNumber);
      if (cloudTrack) {
        const synthetic = {
          id: 0,
          order_number: cloudTrack.order_number,
          order_status: cloudTrack.order_status,
          payment_status: cloudTrack.payment_status,
          tracking_code: cloudTrack.tracking_code,
          total: cloudTrack.total,
          subtotal: cloudTrack.total,
          shipping_fee: 0,
          discount_amount: 0,
          currency: 'VND',
          created_at: cloudTrack.created_at,
          updated_at: cloudTrack.updated_at,
          items: [],
          gift_dispatches: [],
          shipping_tracking: buildLiveShippingTracking(cloudTrack),
        };
        return jsonResponse({ orders: [synthetic], order: synthetic });
      }
    }
    if (matches.length === 0) return jsonResponse({ error: 'Không tìm thấy đơn hàng phù hợp.' }, 404);
    // Live refresh matched orders from Cloud Firestore tracking authority so Admin updates appear immediately
    const liveCloudMap = await lookupCloudOrderTrackingBatch(
      matches.slice(0, 10).map((o) => String(o.order_number || ''))
    );
    let trackDirty = false;
    for (const o of matches) {
      const live = liveCloudMap.get(String(o.order_number || '').trim().toUpperCase());
      if (live) {
        if (o.order_status !== live.order_status || o.payment_status !== live.payment_status || (live.tracking_code && o.tracking_code !== live.tracking_code)) {
          o.order_status = live.order_status;
          o.payment_status = live.payment_status;
          if (live.tracking_code) o.tracking_code = live.tracking_code;
          o.updated_at = live.updated_at;
          trackDirty = true;
        }
      }
      if (syncOrderGiftDispatches(o)) {
        trackDirty = true;
      }
    }
    if (trackDirty) writeState(state);
    const enriched = matches.map((o) => ({
      ...o,
      shipping_tracking: buildLiveShippingTracking(o),
      gift_dispatches: Array.isArray(o.gift_dispatches)
        ? o.gift_dispatches.map((d: any) =>
            d.status === 'pending_payment'
              ? { ...d, voucher_code: 'ROAR-GIFT-••••-••••', is_code_masked: true }
              : d
          )
        : [],
    }));
    return jsonResponse({ orders: enriched, order: enriched[0] });
  }

  // 7. B2B & Newsletter Public Submissions (Persisted live to Cloud Firestore on Vercel)
  if (pathname === '/api/b2b/inquiries' && method === 'POST') {
    const rec = {
      id: Date.now(),
      inquiry_type: body.inquiryType || 'contact',
      company_name: body.companyName || '',
      contact_name: body.contactName || body.fullName || '',
      email: body.email || '',
      phone: body.phone || '',
      country: body.country || body.countryOrRegion || 'Vietnam',
      business_type: body.businessType || '',
      product_sku: body.productSku || '',
      estimated_volume: body.estimatedVolume || '',
      message: body.message || '',
      status: 'new',
      quoted_price: '',
      admin_notes: '',
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    state.b2bInquiries.unshift(rec);
    writeState(state);
    const cloudId = await pushCloudInquiry({
      inquiryType: rec.inquiry_type,
      companyName: rec.company_name,
      contactName: rec.contact_name,
      email: rec.email,
      phone: rec.phone,
      country: rec.country,
      businessType: rec.business_type,
      productSku: rec.product_sku,
      estimatedVolume: rec.estimated_volume,
      message: rec.message,
    });
    if (cloudId) {
      (rec as any)._cloudId = cloudId;
      writeState(state);
    }
    return jsonResponse({ ok: true, cloudSynced: Boolean(cloudId), id: rec.id, inquiryId: rec.id }, 201);
  }

  if (pathname === '/api/newsletter' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) return jsonResponse({ error: 'Email không hợp lệ.' }, 400);
    const subId = await pushCloudNewsletter(email, body.lang === 'en' ? 'en' : 'vi');
    if (!state.newsletterSubscribers.some((n) => n.email === email)) {
      state.newsletterSubscribers.unshift({
        id: Date.now(),
        _cloudId: subId || undefined,
        email,
        lang: body.lang === 'en' ? 'en' : 'vi',
        created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      });
      writeState(state);
    }
    return jsonResponse({ ok: true, cloudSynced: Boolean(subId) });
  }

  // 8. Admin CMS Static Fallback Endpoints (Live Cloud Firestore Hydrated on Vercel)
  if (pathname.startsWith('/api/admin/')) {
    const u = resolveTokenUser(headers, state);
    if (!u || u.role !== 'admin') return jsonResponse({ error: 'Admin access required' }, 403);

    // Hydrate live Cloud Firestore customer orders, signups, wallet topups, withdrawals, inquiries & newsletter
    if (
      pathname === '/api/admin/overview' ||
      pathname === '/api/admin/orders' ||
      pathname === '/api/admin/customers' ||
      pathname === '/api/admin/b2b' ||
      pathname === '/api/admin/newsletter' ||
      pathname === '/api/admin/wallets' ||
      pathname === '/api/admin/wallet/requests' ||
      pathname === '/api/admin/wallet/withdrawals' ||
      pathname.startsWith('/api/admin/production-vault/')
    ) {
      await hydrateStaticStateFromCloud(state, pathname.startsWith('/api/admin/production-vault/'));
    }

    if (pathname.startsWith('/api/admin/socialflow')) {
      return handleStaticSocialFlowApi({
        pathname,
        method,
        body,
        actorEmail: u.email || 'admin@roarcoffee.vn',
        state,
        snap,
        writeState,
        jsonResponse,
        pushCloudInquiry,
      });
    }

    // Production Data Vault on Vercel (Summary / Export / Non-Destructive Additive Merge)
    if (pathname === '/api/admin/production-vault/summary' && method === 'GET') {
      const reqs = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];
      const hub = loadLocalGameProgressHub();
      const progressEntries = Object.entries(hub.progressByGame || {});
      const staticVaultSum = loadStaticMemberVault();
      return jsonResponse({
        schemaVersion: 20261130,
        storageMode: 'local_workspace',
        exportedAt: new Date().toISOString(),
        counts: {
          users: state.users.length,
          orders: state.orders.length,
          orderItems: state.orders.reduce((s, o) => s + (Array.isArray(o.items) ? o.items.length : 0), 0),
          walletTransactions: state.walletTransactions.length,
          walletTopupRequests: reqs.length,
          pendingTopups: reqs.filter((r) => r.status === 'pending').length,
          totalWalletBalanceVnd: state.users.reduce((s, x) => s + Number(x.walletBalance || 0), 0),
          pointsLedger: state.users.length,
          dailyCheckins: Object.keys(state.checkins || {}).length,
          gameProgressRows: progressEntries.length,
          uniqueGamesTracked: progressEntries.length,
          gamePlays: (state.gamePlays || []).length,
          gameRewardClaims: (state.gameClaims || []).length,
          cubeawayProfiles: 0,
          sagaProfiles: 0,
          promotions: (state.generatedPromos || []).length,
          giftVoucherDispatches: 0,
          coffeeSubscriptions: (state.subscriptions || []).length,
          referrals: 0,
          notifications: (state.userNotifications || []).length,
          b2bInquiries: state.b2bInquiries.length,
          newsletterSubscribers: state.newsletterSubscribers.length,
          savedRecipes: staticVaultSum.recipes.length,
          savedGames: staticVaultSum.games.length,
        },
        migrations: [
          {
            id: 'v2026_11_30_vercel_cloud_firestore_live',
            version: 20261130,
            description: 'Live Vercel + Cloud Firestore Operational Persistence & Production Vault',
            applied_at: new Date().toISOString(),
          },
        ],
      });
    }

    if (pathname === '/api/admin/production-vault/export' && method === 'GET') {
      const reqs = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];
      const hub = loadLocalGameProgressHub();
      const progressRows = Object.entries(hub.progressByGame || {}).map(([game_key, entry]: [string, any]) => ({
        game_key,
        current_level: Number(entry?.current_level || 1),
        max_level: Number(entry?.max_level || 1),
        best_score: Number(entry?.best_score || 0),
        plays_count: Number(entry?.plays_count || 0),
        last_played_at: entry?.last_played_at || Date.now(),
      }));
      const staticVaultExp = loadStaticMemberVault();
      const emailByUid = new Map(state.users.map((u) => [u.id, u.email.toLowerCase()]));
      const counts = {
        users: state.users.length,
        orders: state.orders.length,
        orderItems: state.orders.reduce((s, o) => s + (Array.isArray(o.items) ? o.items.length : 0), 0),
        walletTransactions: state.walletTransactions.length,
        walletTopupRequests: reqs.length,
        pendingTopups: reqs.filter((r) => r.status === 'pending').length,
        totalWalletBalanceVnd: state.users.reduce((s, x) => s + Number(x.walletBalance || 0), 0),
        pointsLedger: 0,
        dailyCheckins: Object.keys(state.checkins || {}).length,
        gameProgressRows: progressRows.length,
        uniqueGamesTracked: progressRows.length,
        gamePlays: (state.gamePlays || []).length,
        gameRewardClaims: (state.gameClaims || []).length,
        cubeawayProfiles: 0,
        sagaProfiles: 0,
        promotions: (state.generatedPromos || []).length,
        giftVoucherDispatches: 0,
        coffeeSubscriptions: (state.subscriptions || []).length,
        referrals: 0,
        notifications: (state.userNotifications || []).length,
        b2bInquiries: state.b2bInquiries.length,
        newsletterSubscribers: state.newsletterSubscribers.length,
        savedRecipes: staticVaultExp.recipes.length,
        savedGames: staticVaultExp.games.length,
      };
      return jsonResponse({
        format: 'roar_production_vault_v1',
        schemaVersion: 20261130,
        exportedAt: new Date().toISOString(),
        counts,
        domains: {
          users: state.users.map((usr) => ({
            id: usr.id,
            email: usr.email,
            full_name: usr.fullName,
            phone: usr.phone,
            role: usr.role,
            member_code: usr.memberCode,
            tier: usr.tier,
            wallet_balance_vnd: usr.walletBalance ?? 0,
            points: usr.points ?? 0,
            created_at: usr.createdAt,
          })),
          orders: state.orders,
          order_items: [],
          wallet_transactions: state.walletTransactions,
          wallet_topup_requests: reqs,
          points_ledger: [],
          daily_checkins: [],
          user_game_progress: progressRows,
          cubeaway_profiles: [],
          saga_profiles: [],
          game_plays: state.gamePlays || [],
          game_reward_claims: state.gameClaims || [],
          promotions: state.generatedPromos || [],
          gift_voucher_dispatches: [],
          coffee_subscriptions: state.subscriptions || [],
          referrals: [],
          user_notifications: state.userNotifications || [],
          b2b_inquiries: state.b2bInquiries,
          newsletter_subscribers: state.newsletterSubscribers,
          user_saved_recipes: staticVaultExp.recipes.map((r) => ({
            ...r,
            _user_email: emailByUid.get(Number(r.user_id)) || '',
          })),
          user_game_saves: staticVaultExp.games.map((g) => ({
            ...g,
            _user_email: emailByUid.get(Number(g.user_id)) || '',
          })),
        },
      });
    }

    if (pathname === '/api/admin/production-vault/merge' && method === 'POST') {
      if (!body || body.format !== 'roar_production_vault_v1' || !body.domains) {
        return jsonResponse({ error: 'Invalid Production Vault payload' }, 400);
      }
      const d = body.domains;
      let usersInserted = 0;
      let usersUpdated = 0;
      let ordersMerged = 0;
      let walletTransactionsMerged = 0;
      let walletTopupRequestsMerged = 0;
      let gameProgressMerged = 0;
      let promotionsMerged = 0;
      let otherRecordsMerged = 0;

      for (const incomingU of Array.isArray(d.users) ? d.users : []) {
        const email = String(incomingU.email || '').trim().toLowerCase();
        if (!email) continue;
        const found = state.users.find((x) => x.email.toLowerCase() === email);
        const incWallet = Number(incomingU.wallet_balance_vnd ?? incomingU.walletBalance ?? 0);
        const incPoints = Number(incomingU.points ?? 0);
        if (!found) {
          const nextId = Math.max(10, ...state.users.map((x) => x.id)) + 1;
          state.users.push({
            id: nextId,
            email,
            password: '',
            fullName: String(incomingU.full_name || incomingU.fullName || email.split('@')[0]),
            phone: String(incomingU.phone || ''),
            role: incomingU.role === 'admin' ? 'admin' : incomingU.role === 'b2b_partner' ? 'b2b_partner' : 'customer',
            memberCode: String(incomingU.member_code || incomingU.memberCode || `RC-MEM-${nextId}`),
            tier: String(incomingU.tier || 'ROAR Member'),
            emailVerified: true,
            walletBalance: Math.max(0, incWallet),
            points: Math.max(0, incPoints),
            createdAt: String(incomingU.created_at || new Date().toISOString().slice(0, 19).replace('T', ' ')),
          });
          usersInserted++;
        } else {
          found.walletBalance = Math.max(found.walletBalance ?? 0, incWallet);
          found.points = Math.max(found.points ?? 0, incPoints);
          usersUpdated++;
        }
      }

      for (const ord of Array.isArray(d.orders) ? d.orders : []) {
        const orderNo = String(ord.order_number || '').trim();
        if (!orderNo) continue;
        if (!state.orders.some((o) => String(o.order_number || '') === orderNo)) {
          state.orders.unshift(ord);
          ordersMerged++;
        }
      }

      for (const tx of Array.isArray(d.wallet_transactions) ? d.wallet_transactions : []) {
        const ref = String(tx.reference_code || tx.id || '');
        if (!state.walletTransactions.some((t) => String(t.reference_code || t.id || '') === ref)) {
          state.walletTransactions.unshift(tx);
          walletTransactionsMerged++;
        }
      }

      const existingReqs = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];
      for (const reqItem of Array.isArray(d.wallet_topup_requests) ? d.wallet_topup_requests : []) {
        const ref = String(reqItem.reference_code || '');
        if (ref && !existingReqs.some((r) => String(r.reference_code || '') === ref)) {
          existingReqs.unshift(reqItem);
          walletTopupRequestsMerged++;
        }
      }
      state.settingsOverlay._wallet_requests = JSON.stringify(existingReqs);

      const hub = loadLocalGameProgressHub();
      const nextProgress = { ...(hub.progressByGame || {}) };
      for (const gp of Array.isArray(d.user_game_progress) ? d.user_game_progress : []) {
        const gk = String(gp.game_key || '').trim();
        if (!gk) continue;
        const prev = nextProgress[gk];
        nextProgress[gk] = {
          current_level: Math.max(1, Number(gp.current_level || prev?.current_level || 1)),
          max_level: Math.max(Number(gp.max_level || 1), Number(prev?.max_level || 1)),
          best_score: Math.max(Number(gp.best_score || 0), Number(prev?.best_score || 0)),
          plays_count: Math.max(Number(gp.plays_count || 0), Number(prev?.plays_count || 0)),
          last_played_at: Math.max(Number(gp.last_played_at || 0), Number(prev?.last_played_at || 0)),
          state_json: gp.state_json ?? prev?.state_json ?? null,
        };
        gameProgressMerged++;
      }
      saveLocalGameProgressHub({ lastPlayedGame: hub.lastPlayedGame, progressByGame: nextProgress });

      for (const promo of Array.isArray(d.promotions) ? d.promotions : []) {
        const code = String(promo.code || '').toUpperCase();
        if (code && !(state.generatedPromos || []).some((p: any) => String(p.code || '').toUpperCase() === code)) {
          state.generatedPromos = [promo, ...(state.generatedPromos || [])];
          promotionsMerged++;
        }
      }

      for (const inq of Array.isArray(d.b2b_inquiries) ? d.b2b_inquiries : []) {
        if (!state.b2bInquiries.some((x) => x.email === inq.email && x.message === inq.message)) {
          state.b2bInquiries.unshift(inq);
          otherRecordsMerged++;
        }
      }
      for (const sub of Array.isArray(d.newsletter_subscribers) ? d.newsletter_subscribers : []) {
        const em = String(sub.email || '').toLowerCase();
        if (em && !state.newsletterSubscribers.some((n) => n.email.toLowerCase() === em)) {
          state.newsletterSubscribers.unshift(sub);
          otherRecordsMerged++;
        }
      }

      // Merge user_saved_recipes & user_game_saves into Static Member Vault
      const memberVault = loadStaticMemberVault();
      let vaultChanged = false;
      const uidByEmail = new Map(state.users.map((u) => [u.email.toLowerCase(), u.id]));
      for (const sr of Array.isArray(d.user_saved_recipes) ? d.user_saved_recipes : []) {
        const uid = uidByEmail.get(String(sr._user_email || '').trim().toLowerCase());
        const sourceId = String(sr.source_entry_id || '').trim();
        if (!uid || !sourceId) continue;
        if (!memberVault.recipes.some((r) => Number(r.user_id) === uid && r.source_entry_id === sourceId)) {
          memberVault.recipes.unshift({
            id: Date.now() + Math.floor(Math.random() * 10000),
            user_id: uid,
            source_entry_id: sourceId,
            title: String(sr.title || 'Công thức ROAR'),
            author_name: String(sr.author_name || ''),
            category: String(sr.category || 'phin'),
            product_slug: String(sr.product_slug || 'robusta-house-blend'),
            ratio: String(sr.ratio || ''),
            ingredients: String(sr.ingredients || ''),
            steps: String(sr.steps || ''),
            is_own_submission: sr.is_own_submission ? 1 : 0,
            notes: String(sr.notes || ''),
            created_at: String(sr.created_at || new Date().toISOString()),
            updated_at: String(sr.updated_at || new Date().toISOString()),
          });
          otherRecordsMerged++;
          vaultChanged = true;
        }
      }
      for (const gs of Array.isArray(d.user_game_saves) ? d.user_game_saves : []) {
        const uid = uidByEmail.get(String(gs._user_email || '').trim().toLowerCase());
        const gk = String(gs.game_key || '').trim();
        if (!uid || !gk) continue;
        const idx = memberVault.games.findIndex((g) => Number(g.user_id) === uid && g.game_key === gk);
        if (idx === -1) {
          memberVault.games.unshift({
            id: Date.now() + Math.floor(Math.random() * 10000),
            user_id: uid,
            game_key: gk,
            game_title: String(gs.game_title || gk),
            category: String(gs.category || 'arcade'),
            current_level: Math.max(1, Number(gs.current_level || 1)),
            max_level: Math.max(1, Number(gs.max_level || 1)),
            high_score: Math.max(0, Number(gs.high_score || 0)),
            last_score: Math.max(0, Number(gs.last_score || 0)),
            play_count: Math.max(0, Number(gs.play_count || 0)),
            resume_path: String(gs.resume_path || '/play'),
            is_bookmarked: Boolean(gs.is_bookmarked),
            last_played_at: String(gs.last_played_at || new Date().toISOString()),
          });
          gameProgressMerged++;
          vaultChanged = true;
        } else {
          const prev = memberVault.games[idx];
          memberVault.games[idx] = {
            ...prev,
            current_level: Math.max(prev.current_level, Number(gs.current_level || 1)),
            max_level: Math.max(prev.max_level, Number(gs.max_level || 1)),
            high_score: Math.max(prev.high_score, Number(gs.high_score || 0)),
            play_count: Math.max(prev.play_count, Number(gs.play_count || 0)),
            is_bookmarked: Boolean(prev.is_bookmarked || gs.is_bookmarked),
          };
          gameProgressMerged++;
          vaultChanged = true;
        }
      }
      if (vaultChanged) {
        saveStaticMemberVault(memberVault);
      }

      writeState(state);
      return jsonResponse({
        ok: true,
        stats: {
          usersInserted,
          usersUpdated,
          ordersMerged,
          walletTransactionsMerged,
          walletTopupRequestsMerged,
          pointsEntriesMerged: 0,
          gameProgressMerged,
          gameClaimsMerged: 0,
          promotionsMerged,
          otherRecordsMerged,
          mergedAt: new Date().toISOString(),
        },
      });
    }

    if (pathname === '/api/admin/overview') {
      syncStaticOrderCustomers(state);
      const products = snap?.tables?.products || [];
      const articles = snap?.tables?.journal_articles || [];
      const mediaAssets = snap?.tables?.media_assets || [];
      const nonCancelled = state.orders.filter((o) => o.order_status !== 'Cancelled');
      const revenue = nonCancelled.reduce((s, o) => s + Number(o.total || 0), 0);
      const totalOrders = state.orders.length;
      const avgOrderValue = nonCancelled.length > 0 ? Math.round(revenue / nonCancelled.length) : 0;
      const completedOrders = state.orders.filter((o) => o.order_status === 'Completed').length;
      const pendingOrders = state.orders.filter((o) =>
        ['Pending', 'Confirmed', 'Processing', 'Shipping'].includes(String(o.order_status || 'Pending'))
      ).length;
      const nonAdminUsers = state.users.filter((x) => x.role !== 'admin');
      const members = nonAdminUsers.length;
      const pointsIssued = state.users.reduce((s, x) => s + Number(x.points || 0), 0);
      const plays = state.gamePlays || [];
      const claims = state.gameClaims || [];

      const nowDate = new Date();
      const dailyTrend: Array<{
        date: string;
        label: string;
        revenue: number;
        orders: number;
        gamePlays: number;
        newMembers: number;
      }> = [];
      for (let i = 29; i >= 0; i--) {
        const dt = new Date(nowDate.getTime() - i * 86400000);
        const iso = dt.toISOString().slice(0, 10);
        const dayOrders = state.orders.filter((o) => String(o.created_at || '').slice(0, 10) === iso);
        const dayRev = dayOrders
          .filter((o) => o.order_status !== 'Cancelled')
          .reduce((s, o) => s + Number(o.total || 0), 0);
        const dayPlays = plays.filter((p) => (p.play_date || String(p.created_at || '').slice(0, 10)) === iso).length;
        const dayMembers = nonAdminUsers.filter((m) => String(m.createdAt || '').slice(0, 10) === iso).length;
        dailyTrend.push({
          date: iso,
          label: `${iso.slice(8, 10)}/${iso.slice(5, 7)}`,
          revenue: dayRev,
          orders: dayOrders.length,
          gamePlays: dayPlays,
          newMembers: dayMembers,
        });
      }

      const statusMap = new Map<string, { status: string; count: number; revenue: number }>();
      const payMap = new Map<string, { method: string; count: number; revenue: number }>();
      const skuMap = new Map<string, { sku: string; product_name_vi: string; product_name_en: string; units_sold: number; revenue: number }>();
      const prodBySku = new Map(products.map((p: any) => [p.sku, p]));
      const catStats = new Map<string, { category: string; productCount: number; unitsSold: number; revenue: number }>();
      for (const p of products) {
        const cat = String(p.category || 'roasted');
        const cur = catStats.get(cat) || { category: cat, productCount: 0, unitsSold: 0, revenue: 0 };
        cur.productCount += 1;
        catStats.set(cat, cur);
      }

      for (const o of state.orders) {
        const st = String(o.order_status || 'Pending');
        const sCur = statusMap.get(st) || { status: st, count: 0, revenue: 0 };
        sCur.count += 1;
        sCur.revenue += Number(o.total || 0);
        statusMap.set(st, sCur);

        const pm = String(o.payment_method || 'bank_transfer');
        const pCur = payMap.get(pm) || { method: pm, count: 0, revenue: 0 };
        pCur.count += 1;
        pCur.revenue += Number(o.total || 0);
        payMap.set(pm, pCur);

        for (const it of o.items || []) {
          const sku = String(it.sku || '');
          const kCur = skuMap.get(sku) || {
            sku,
            product_name_vi: it.product_name_vi || sku,
            product_name_en: it.product_name_en || sku,
            units_sold: 0,
            revenue: 0,
          };
          kCur.units_sold += Number(it.quantity || 0);
          kCur.revenue += Number(it.line_total_vnd || 0);
          skuMap.set(sku, kCur);

          const matchedProd: any = prodBySku.get(sku);
          const cat = String(matchedProd?.category || 'roasted');
          const cCur = catStats.get(cat) || { category: cat, productCount: 0, unitsSold: 0, revenue: 0 };
          cCur.unitsSold += Number(it.quantity || 0);
          cCur.revenue += Number(it.line_total_vnd || 0);
          catStats.set(cat, cCur);
        }
      }

      const tierMap = new Map<string, number>();
      for (const m of nonAdminUsers) {
        const tr = normalizeMembershipTierName(m.tier || 'ROAR Member');
        tierMap.set(tr, (tierMap.get(tr) || 0) + 1);
      }
      const b2bMap = new Map<string, number>();
      for (const b of state.b2bInquiries) {
        const bs = String(b.status || 'new');
        b2bMap.set(bs, (b2bMap.get(bs) || 0) + 1);
      }
      const gameMap = new Map<string, { game_key: string; plays: number; wins: number }>();
      for (const p of plays) {
        const gk = String(p.game_key || 'wheel');
        const gCur = gameMap.get(gk) || { game_key: gk, plays: 0, wins: 0 };
        gCur.plays += 1;
        if (p.reward_id) gCur.wins += 1;
        gameMap.set(gk, gCur);
      }

      return jsonResponse({
        metrics: {
          revenue,
          avgOrderValue,
          totalOrders,
          completedOrders,
          pendingOrders,
          grossRevenueVnd: revenue,
          members,
          customers: members,
          pointsIssued,
          pointsRedeemed: 0,
          products: products.length,
          activeProducts: products.filter((p: any) => p.status !== 'draft').length,
          articles: articles.length,
          mediaAssets: mediaAssets.length,
          b2bInquiries: state.b2bInquiries.length,
          newsletterCount: state.newsletterSubscribers.length,
          totalGamePlays: plays.length,
          gamePlayers: new Set(plays.map((p) => p.user_id)).size,
          gameClaims: claims.length,
        },
        dailyTrend,
        orderStatusBreakdown: Array.from(statusMap.values()).sort((a, b) => b.count - a.count),
        categoryMix: Array.from(catStats.values()),
        paymentBreakdown: Array.from(payMap.values()).sort((a, b) => b.count - a.count),
        memberTiers: Array.from(tierMap.entries()).map(([tier, count]) => ({ tier, count })),
        b2bStatusBreakdown: Array.from(b2bMap.entries()).map(([status, count]) => ({ status, count })),
        topGames: Array.from(gameMap.values()).sort((a, b) => b.plays - a.plays).slice(0, 6),
        productPerformance: Array.from(skuMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8),
        recentOrders: state.orders.slice(0, 6),
        lowStockProducts: products
          .filter((p: any) => p.status === 'active' && Number(p.inventory || 0) <= 15)
          .slice(0, 5),
        auditLogs: [],
      });
    }
    if (pathname === '/api/admin/products' && method === 'GET') {
      const baseList = [...(snap?.tables?.products || []), ...state.createdProducts];
      const existingSlugs = new Set(baseList.map((p: any) => p.slug));
      for (const m of ROAR_MERCHANDISE_FALLBACK_PRODUCTS) {
        if (!existingSlugs.has(m.slug)) baseList.push(m);
      }
      const list = baseList.map((p: any) => {
        const isLegacyGiftOrMerch =
          p.category === 'roasted' &&
          (p.sub_category === 'Gift Voucher' ||
            p.sub_category === 'Quà Tặng Merchandise' ||
            String(p.slug || '').startsWith('gift-voucher-') ||
            String(p.slug || '').startsWith('merch-'));
        const merged = {
          ...p,
          ...(isLegacyGiftOrMerch ? { category: 'gift_voucher' } : {}),
          ...(state.productsOverlay[p.id] || {}),
        };
        return {
          ...merged,
          categories: resolveProductCategories(merged),
          variants: Array.isArray(merged.variants) ? merged.variants : JSON.parse(merged.variants_json || '[]'),
          pricing_tiers: Array.isArray(merged.pricing_tiers) ? merged.pricing_tiers : JSON.parse(merged.pricing_tiers_json || '[]'),
          gallery_images: Array.isArray(merged.gallery_images) ? merged.gallery_images : JSON.parse(merged.gallery_images_json || '[]'),
        };
      });
      return jsonResponse({ products: list });
    }
    if (pathname.startsWith('/api/admin/products/') && method === 'PATCH') {
      const id = Number(pathname.split('/').pop());
      const nextOverlay = {
        ...(state.productsOverlay[id] || {}),
        ...body,
        ...(Array.isArray(body?.categories) ? { categories_json: JSON.stringify(body.categories) } : {}),
      };
      state.productsOverlay[id] = nextOverlay;
      writeState(state);
      return jsonResponse({ ok: true, categories: body?.categories });
    }
    if (pathname === '/api/admin/inventory/overview' && method === 'GET') {
      const baseProducts = [...(snap?.tables?.products || []), ...state.createdProducts];
      const invSlugs = new Set(baseProducts.map((p: any) => p.slug));
      for (const m of ROAR_MERCHANDISE_FALLBACK_PRODUCTS) {
        if (!invSlugs.has(m.slug)) baseProducts.push(m);
      }
      const mergedProducts = baseProducts.map((p: any) => {
        const isLegacyGiftOrMerch =
          p.category === 'roasted' &&
          (p.sub_category === 'Gift Voucher' ||
            p.sub_category === 'Quà Tặng Merchandise' ||
            String(p.slug || '').startsWith('gift-voucher-') ||
            String(p.slug || '').startsWith('merch-'));
        return {
          ...p,
          ...(isLegacyGiftOrMerch ? { category: 'gift_voucher' } : {}),
          ...(state.productsOverlay[p.id] || {}),
        };
      });
      const soldMap = new Map<number, number>();
      for (const o of state.orders) {
        if (o.order_status === 'Cancelled') continue;
        for (const it of o.items || []) {
          const pid = Number(it.product_id || 0);
          if (pid) soldMap.set(pid, (soldMap.get(pid) || 0) + Number(it.quantity || 0));
        }
      }
      let totalUnits = 0;
      let totalStockValueVnd = 0;
      let lowStockCount = 0;
      let outOfStockCount = 0;
      const variantAlerts: any[] = [];
      const items = mergedProducts
        .map((p: any) => {
          const qty = Number(p.inventory || 0);
          const threshold = Number(p.low_stock_threshold || 15);
          const sold30d = soldMap.get(Number(p.id)) || 0;
          const dailyRate = sold30d / 30;
          const daysOfSupply = dailyRate > 0 ? Math.round(qty / dailyRate) : null;
          let parsedVariants: any[] = [];
          try {
            const rawV = Array.isArray(p.variants) ? p.variants : JSON.parse(p.variants_json || '[]');
            parsedVariants = Array.isArray(rawV) ? rawV : [];
          } catch {
            parsedVariants = [];
          }
          const variantsWithState = parsedVariants.map((v: any) => {
            const hasStock = typeof v?.stock === 'number';
            const vStock = hasStock ? Number(v.stock) : null;
            const vThresh = Number(v?.lowStockThreshold ?? Math.max(5, Math.floor(threshold / 2)));
            const vState = vStock === null ? null : vStock <= 0 ? 'out' : vStock <= vThresh ? 'low' : 'healthy';
            if (vState === 'out' || vState === 'low') {
              variantAlerts.push({
                productId: p.id,
                productSku: p.sku,
                variantSku: v.sku || p.sku,
                productNameVi: p.name_vi,
                productNameEn: p.name_en,
                variantLabel: v.label || '',
                category: p.category,
                stock: vStock,
                lowStockThreshold: vThresh,
                priceVnd: Number(v.priceVnd || p.price_vnd || 0),
                stockState: vState,
              });
            }
            return { ...v, stock: vStock, lowStockThreshold: vThresh, stockState: vState };
          });
          totalUnits += qty;
          totalStockValueVnd += qty * Number(p.price_vnd || 0);
          if (qty <= 0) outOfStockCount += 1;
          else if (qty <= threshold) lowStockCount += 1;
          return {
            id: p.id,
            slug: p.slug,
            sku: p.sku,
            name_vi: p.name_vi,
            name_en: p.name_en,
            category: p.category,
            price_vnd: Number(p.price_vnd || 0),
            inventory: qty,
            low_stock_threshold: threshold,
            status: p.status || 'active',
            image_key: p.image_key,
            sold30d,
            daysOfSupply,
            stockState: qty <= 0 ? 'out' : qty <= threshold ? 'low' : 'healthy',
            variants: variantsWithState,
          };
        })
        .sort((a: any, b: any) => a.inventory - b.inventory || a.id - b.id);
      const logs = [...(state.inventoryLogs || []), ...(snap?.tables?.inventory_logs || [])].slice(0, 120);
      return jsonResponse({
        kpis: {
          totalSkus: items.length,
          totalUnits,
          totalStockValueVnd,
          lowStockCount,
          outOfStockCount,
        },
        items,
        variantAlerts,
        logs,
      });
    }
    if (pathname === '/api/admin/inventory/adjust' && method === 'POST') {
      const productId = Number(body.productId);
      const variantSku = typeof body.variantSku === 'string' ? body.variantSku.trim() : '';
      const baseProd = [...(snap?.tables?.products || []), ...state.createdProducts].find((p: any) => Number(p.id) === productId);
      if (!baseProd) return jsonResponse({ error: 'Không tìm thấy sản phẩm.' }, 404);
      const curr = { ...baseProd, ...(state.productsOverlay[productId] || {}) };
      const actor = resolveTokenUser(headers, state);
      if (variantSku) {
        let variants: any[] = [];
        try {
          const rawV = Array.isArray(curr.variants) ? curr.variants : JSON.parse(curr.variants_json || '[]');
          variants = Array.isArray(rawV) ? rawV.map((x: any) => ({ ...x })) : [];
        } catch {
          variants = [];
        }
        const vIdx = variants.findIndex((v) => String(v?.sku || '') === variantSku);
        if (vIdx < 0) return jsonResponse({ error: 'Không tìm thấy biến thể SKU.' }, 404);
        const prevQty = Number(variants[vIdx].stock ?? 0);
        const nextQty =
          body.exactQty !== undefined && body.exactQty !== ''
            ? Math.max(0, Math.round(Number(body.exactQty)))
            : Math.max(0, prevQty + Math.round(Number(body.delta || 0)));
        const actualDelta = nextQty - prevQty;
        const nextThresh =
          body.lowStockThreshold !== undefined && body.lowStockThreshold !== ''
            ? Math.max(1, Math.min(5000, Math.round(Number(body.lowStockThreshold))))
            : Number(variants[vIdx].lowStockThreshold ?? 8);
        variants[vIdx] = { ...variants[vIdx], stock: nextQty, lowStockThreshold: nextThresh };
        const totalInv = variants.reduce((sum, v) => sum + Math.max(0, Number(v?.stock ?? 0)), 0);
        let nextStatus = curr.status || 'active';
        if (totalInv === 0 && nextStatus === 'active') nextStatus = 'out_of_stock';
        else if (totalInv > 0 && nextStatus === 'out_of_stock') nextStatus = 'active';
        state.productsOverlay[productId] = {
          ...(state.productsOverlay[productId] || {}),
          variants_json: JSON.stringify(variants),
          variants,
          inventory: totalInv,
          status: nextStatus,
        };
        if (actualDelta !== 0 || body.note) {
          state.inventoryLogs = [
            {
              id: Date.now(),
              product_id: curr.id,
              sku: variantSku,
              product_name: `${curr.name_vi} (${variants[vIdx].label || variantSku})`,
              delta: actualDelta,
              previous_qty: prevQty,
              new_qty: nextQty,
              reason: String(body.reason || (actualDelta >= 0 ? 'restock' : 'audit_adjust')),
              note: String(body.note || 'Cập nhật tồn kho biến thể').trim(),
              actor_email: actor?.email || 'admin@roarcoffee.vn',
              created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
            },
            ...(state.inventoryLogs || []),
          ].slice(0, 150);
        }
        writeState(state);
        return jsonResponse({ ok: true, inventory: totalInv, variantSku, variantStock: nextQty, low_stock_threshold: nextThresh, status: nextStatus });
      }
      const prevQty = Number(curr.inventory || 0);
      const nextQty =
        body.exactQty !== undefined && body.exactQty !== ''
          ? Math.max(0, Math.round(Number(body.exactQty)))
          : Math.max(0, prevQty + Math.round(Number(body.delta || 0)));
      const actualDelta = nextQty - prevQty;
      const nextThreshold =
        body.lowStockThreshold !== undefined && body.lowStockThreshold !== ''
          ? Math.max(1, Math.min(5000, Math.round(Number(body.lowStockThreshold))))
          : Number(curr.low_stock_threshold || 15);
      let nextStatus = curr.status || 'active';
      if (nextQty === 0 && nextStatus === 'active') nextStatus = 'out_of_stock';
      else if (nextQty > 0 && nextStatus === 'out_of_stock') nextStatus = 'active';
      state.productsOverlay[productId] = {
        ...(state.productsOverlay[productId] || {}),
        inventory: nextQty,
        low_stock_threshold: nextThreshold,
        status: nextStatus,
      };
      if (actualDelta !== 0 || body.note) {
        state.inventoryLogs = [
          {
            id: Date.now(),
            product_id: curr.id,
            sku: curr.sku,
            product_name: curr.name_vi,
            delta: actualDelta,
            previous_qty: prevQty,
            new_qty: nextQty,
            reason: String(body.reason || (actualDelta >= 0 ? 'restock' : 'audit_adjust')),
            note: String(body.note || 'Cập nhật tồn kho từ CMS').trim(),
            actor_email: actor?.email || 'admin@roarcoffee.vn',
            created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
          },
          ...(state.inventoryLogs || []),
        ].slice(0, 150);
      }
      writeState(state);
      return jsonResponse({ ok: true, inventory: nextQty, low_stock_threshold: nextThreshold, status: nextStatus });
    }
    if (pathname === '/api/admin/inventory/bulk-restock' && method === 'POST') {
      const addQty = Math.max(5, Math.min(2000, Math.round(Number(body.addQty || 50))));
      const actor = resolveTokenUser(headers, state);
      const mergedProducts = [...(snap?.tables?.products || []), ...state.createdProducts].map((p: any) => ({
        ...p,
        ...(state.productsOverlay[p.id] || {}),
      }));
      let restockedSkus = 0;
      for (const p of mergedProducts) {
        const prev = Number(p.inventory || 0);
        const threshold = Number(p.low_stock_threshold || 15);
        if ((p.status === 'active' || p.status === 'out_of_stock') && prev <= threshold) {
          const next = prev + addQty;
          state.productsOverlay[p.id] = {
            ...(state.productsOverlay[p.id] || {}),
            inventory: next,
            status: p.status === 'out_of_stock' ? 'active' : p.status,
          };
          state.inventoryLogs = [
            {
              id: Date.now() + restockedSkus,
              product_id: p.id,
              sku: p.sku,
              product_name: p.name_vi,
              delta: addQty,
              previous_qty: prev,
              new_qty: next,
              reason: 'restock',
              note: `Nhập kho hàng loạt (+${addQty}) cho SKU sắp hết`,
              actor_email: actor?.email || 'admin@roarcoffee.vn',
              created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
            },
            ...(state.inventoryLogs || []),
          ].slice(0, 150);
          restockedSkus += 1;
        }
      }
      writeState(state);
      return jsonResponse({ ok: true, restockedSkus, addedPerSku: addQty });
    }
    if (pathname === '/api/admin/ops/analytics' && method === 'GET') {
      const preset = String(searchParams.get('preset') || '30d');
      const granularity = String(searchParams.get('granularity') || 'day');
      const now = new Date();
      const fmtDate = (d: Date) => d.toISOString().slice(0, 10);
      let startDate = new Date(now);
      let endDate = new Date(now);
      if (preset === 'today') {
        startDate = new Date(now);
      } else if (preset === '7d') {
        startDate.setDate(now.getDate() - 6);
      } else if (preset === 'month') {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      } else if (preset === 'quarter') {
        const qMonth = Math.floor(now.getMonth() / 3) * 3;
        startDate = new Date(now.getFullYear(), qMonth, 1);
      } else if (preset === 'custom') {
        const fromStr = searchParams.get('from');
        const toStr = searchParams.get('to');
        if (fromStr) startDate = new Date(`${fromStr}T00:00:00`);
        if (toStr) endDate = new Date(`${toStr}T23:59:59`);
      } else {
        startDate.setDate(now.getDate() - 29);
      }
      const fromKey = fmtDate(startDate);
      const toKey = fmtDate(endDate);
      const todayKey = fmtDate(now);
      const d7 = new Date(now);
      d7.setDate(now.getDate() - 6);
      const d30 = new Date(now);
      d30.setDate(now.getDate() - 29);
      const k7 = fmtDate(d7);
      const k30 = fmtDate(d30);

      const baseProducts = [...(snap?.tables?.products || []), ...state.createdProducts].map((p: any) => ({
        ...p,
        ...(state.productsOverlay[p.id] || {}),
      }));
      const prodById = new Map<number, any>();
      const prodBySku = new Map<string, any>();
      for (const p of baseProducts) {
        prodById.set(Number(p.id), p);
        prodBySku.set(String(p.sku || ''), p);
      }

      const validOrders = (state.orders || []).filter((o: any) => o.order_status !== 'Cancelled' && o.order_status !== 'Returned');
      const periodOrders = validOrders.filter((o: any) => {
        const d = String(o.created_at || '').slice(0, 10);
        return d >= fromKey && d <= toKey;
      });
      const sumRev = (arr: any[]) => arr.reduce((s, o) => s + Number(o.total || 0), 0);
      const todayOrders = validOrders.filter((o: any) => String(o.created_at || '').slice(0, 10) === todayKey);
      const last7dOrders = validOrders.filter((o: any) => String(o.created_at || '').slice(0, 10) >= k7);
      const last30dOrders = validOrders.filter((o: any) => String(o.created_at || '').slice(0, 10) >= k30);

      const periodRevenue = sumRev(periodOrders);
      const periodAov = periodOrders.length > 0 ? Math.round(periodRevenue / periodOrders.length) : 0;

      const bucketMap = new Map<string, { label: string; revenue: number; orders: number }>();
      for (const o of periodOrders) {
        const d = String(o.created_at || todayKey).slice(0, 10);
        const key = granularity === 'month' ? d.slice(0, 7) : d;
        const curr = bucketMap.get(key) || { label: key, revenue: 0, orders: 0 };
        curr.revenue += Number(o.total || 0);
        curr.orders += 1;
        bucketMap.set(key, curr);
      }
      const timeSeries = Array.from(bucketMap.values()).sort((a, b) => a.label.localeCompare(b.label));

      const catTotals = new Map<string, { category: string; revenue: number; units: number; orders: number }>();
      const topMap = new Map<string, { sku: string; nameVi: string; nameEn: string; category: string; units: number; revenue: number }>();
      for (const o of periodOrders) {
        for (const it of o.items || []) {
          const matched = prodById.get(Number(it.product_id || 0)) || prodBySku.get(String(it.sku || ''));
          const cat = matched?.category || 'roasted';
          const lineRev = Number(it.line_total_vnd || Number(it.unit_price_vnd || 0) * Number(it.quantity || 1));
          const qty = Number(it.quantity || 1);
          const cRow = catTotals.get(cat) || { category: cat, revenue: 0, units: 0, orders: 0 };
          cRow.revenue += lineRev;
          cRow.units += qty;
          cRow.orders += 1;
          catTotals.set(cat, cRow);

          const skuKey = String(it.sku || matched?.sku || 'SKU');
          const tRow = topMap.get(skuKey) || {
            sku: skuKey,
            nameVi: String(it.product_name_vi || matched?.name_vi || skuKey),
            nameEn: String(it.product_name_en || matched?.name_en || skuKey),
            category: cat,
            units: 0,
            revenue: 0,
          };
          tRow.units += qty;
          tRow.revenue += lineRev;
          topMap.set(skuKey, tRow);
        }
      }

      const skuStockRows: any[] = [];
      let totalStockUnits = 0;
      let totalStockValueVnd = 0;
      let healthySkus = 0;
      let lowStockSkus = 0;
      let outOfStockSkus = 0;

      for (const p of baseProducts) {
        let variants: any[] = [];
        try {
          const rawV = Array.isArray(p.variants) ? p.variants : JSON.parse(p.variants_json || '[]');
          variants = Array.isArray(rawV) ? rawV : [];
        } catch {
          variants = [];
        }
        const hasVarStock = variants.length > 0 && variants.some((v) => typeof v?.stock === 'number');
        if (hasVarStock) {
          for (const v of variants) {
            const qty = Math.max(0, Number(v?.stock ?? 0));
            const thr = Number(v?.lowStockThreshold ?? 8);
            const price = Number(v?.priceVnd ?? p.price_vnd ?? 0);
            const stateKey = qty <= 0 ? 'out' : qty <= thr ? 'low' : 'healthy';
            totalStockUnits += qty;
            totalStockValueVnd += qty * price;
            if (stateKey === 'out') outOfStockSkus += 1;
            else if (stateKey === 'low') lowStockSkus += 1;
            else healthySkus += 1;
            skuStockRows.push({
              productId: p.id,
              sku: String(v?.sku || p.sku),
              variantSku: String(v?.sku || ''),
              productNameVi: p.name_vi,
              productNameEn: p.name_en,
              variantLabel: String(v?.label || ''),
              category: p.category,
              stock: qty,
              lowStockThreshold: thr,
              unitPriceVnd: price,
              stockValueVnd: qty * price,
              stockState: stateKey,
            });
          }
        } else {
          const qty = Math.max(0, Number(p.inventory ?? 0));
          const thr = Number(p.low_stock_threshold ?? 15);
          const price = Number(p.price_vnd ?? 0);
          const stateKey = qty <= 0 ? 'out' : qty <= thr ? 'low' : 'healthy';
          totalStockUnits += qty;
          totalStockValueVnd += qty * price;
          if (stateKey === 'out') outOfStockSkus += 1;
          else if (stateKey === 'low') lowStockSkus += 1;
          else healthySkus += 1;
          skuStockRows.push({
            productId: p.id,
            sku: String(p.sku),
            variantSku: null,
            productNameVi: p.name_vi,
            productNameEn: p.name_en,
            variantLabel: '',
            category: p.category,
            stock: qty,
            lowStockThreshold: thr,
            unitPriceVnd: price,
            stockValueVnd: qty * price,
            stockState: stateKey,
          });
        }
      }

      const lowStockAlerts = skuStockRows
        .filter((r) => r.stockState === 'out' || r.stockState === 'low')
        .sort((a, b) => a.stock - b.stock);

      return jsonResponse({
        period: { preset, from: fromKey, to: toKey, granularity },
        kpis: {
          periodRevenue,
          periodOrders: periodOrders.length,
          periodAov,
          today: { revenue: sumRev(todayOrders), orders: todayOrders.length },
          last7d: { revenue: sumRev(last7dOrders), orders: last7dOrders.length },
          last30d: { revenue: sumRev(last30dOrders), orders: last30dOrders.length },
          totalStockUnits,
          totalStockValueVnd,
          totalTrackedSkus: skuStockRows.length,
          healthySkus,
          lowStockSkus,
          outOfStockSkus,
        },
        timeSeries,
        categoryBreakdown: Array.from(catTotals.values()).sort((a, b) => b.revenue - a.revenue),
        topProducts: Array.from(topMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 10),
        stockHealth: [
          { key: 'healthy', labelVi: 'An toàn', labelEn: 'Healthy', count: healthySkus },
          { key: 'low', labelVi: 'Sắp hết', labelEn: 'Low Stock', count: lowStockSkus },
          { key: 'out', labelVi: 'Hết hàng', labelEn: 'Out of Stock', count: outOfStockSkus },
        ],
        lowStockAlerts,
        skuStockRows,
        orders: periodOrders.slice(0, 200),
        inventoryLogs: [...(state.inventoryLogs || []), ...(snap?.tables?.inventory_logs || [])].slice(0, 150),
      });
    }
    if (pathname === '/api/admin/orders' && method === 'GET') {
      return jsonResponse({ orders: state.orders });
    }
    if (/^\/api\/admin\/orders\/\d+$/.test(pathname) && method === 'PATCH') {
      const id = Number(pathname.split('/').pop());
      const order = state.orders.find((o) => Number(o.id) === id);
      if (!order) {
        return jsonResponse({ error: 'Không tìm thấy đơn hàng.' }, 404);
      }

      const prevStatus = order.order_status || 'Pending';
      const nextStatus = body.orderStatus || prevStatus;
      const nextPayment = body.paymentStatus || order.payment_status || 'awaiting_payment';
      const nextTracking =
        body.trackingCode !== undefined ? String(body.trackingCode).trim() : order.tracking_code || '';
      const cleanResolution = typeof body.resolutionNote === 'string' ? body.resolutionNote.trim() : '';
      const nextNotes = cleanResolution
        ? `${order.notes ? `${order.notes}\n` : ''}[Xử lý ${new Date().toISOString().slice(0, 16).replace('T', ' ')}] ${cleanResolution}`
        : order.notes || '';

      const resolvedPayment =
        nextStatus === 'Completed' && nextPayment !== 'paid' && nextPayment !== 'paid_wallet'
          ? 'paid'
          : nextPayment;

      order.order_status = nextStatus;
      order.payment_status = resolvedPayment;
      order.tracking_code = nextTracking;
      order.notes = nextNotes;
      order.updated_at = new Date().toISOString().slice(0, 19).replace('T', ' ');

      const hadPendingVouchers = Array.isArray(order.gift_dispatches)
        ? order.gift_dispatches.filter((d: any) => d.status === 'pending_payment')
        : [];
      const dispatchesChanged = syncOrderGiftDispatches(order);
      if (dispatchesChanged && hadPendingVouchers.length > 0 && (resolvedPayment === 'paid' || resolvedPayment === 'paid_wallet' || nextStatus === 'Completed') && nextStatus !== 'Cancelled' && nextStatus !== 'Returned' && order.user_id) {
        pushMemberNotification(state, Number(order.user_id), {
          title_vi: `Đã mở khóa ${hadPendingVouchers.length} mã E-Voucher (${order.order_number})`,
          title_en: `Unlocked ${hadPendingVouchers.length} E-Voucher code(s) (${order.order_number})`,
          message_vi: `Đơn ${order.order_number} đã xác nhận thanh toán. Mã E-Voucher điện tử: ${hadPendingVouchers.map((v: any) => v.voucher_code).join(', ')}.`,
          message_en: `Payment verified for ${order.order_number}. Active E-Voucher code(s): ${hadPendingVouchers.map((v: any) => v.voucher_code).join(', ')}.`,
          category: 'promo',
          link_url: '/account?tab=vouchers',
        });
      }

      if (order.user_id && nextStatus === 'Completed' && !order.points_awarded) {
        const netEligible = Math.max(0, Number(order.subtotal || 0) - Number(order.discount_amount || 0) - Number(order.points_discount || 0));
        const buyer = state.users.find((usr) => usr.id === Number(order.user_id));
        const buyerTier = buyer ? normalizeMembershipTierName(buyer.tier) : 'ROAR Member';
        const tierMult = ROAR_MEMBERSHIP_TIERS.find((t) => t.name === buyerTier)?.multiplier || 1;
        const pts = Math.floor((netEligible / 10000) * tierMult);
        if (buyer) {
          if (pts > 0) buyer.points = (buyer.points ?? 0) + pts;
          syncStaticUserTier(state, buyer);
        }
        order.points_awarded = pts;
      }

      if (order.user_id && (nextStatus === 'Cancelled' || nextStatus === 'Returned') && Number(order.points_awarded || 0) > 0) {
        const buyer = state.users.find((usr) => usr.id === Number(order.user_id));
        if (buyer) buyer.points = Math.max(0, (buyer.points ?? 0) - Number(order.points_awarded || 0));
        order.points_awarded = 0;
      }

      if (order.user_id && (prevStatus !== nextStatus || cleanResolution || nextPayment === 'paid')) {
        pushMemberNotification(state, Number(order.user_id), {
          title_vi: `Cập nhật đơn hàng ${order.order_number}: ${nextStatus}`,
          title_en: `Order ${order.order_number} Updated: ${nextStatus}`,
          message_vi: cleanResolution
            ? `${cleanResolution}${nextTracking ? ` · Mã vận đơn: ${nextTracking}` : ''}`
            : `Trạng thái đơn hàng chuyển sang ${nextStatus} · Thanh toán: ${nextPayment}${nextTracking ? ` · Mã vận đơn: ${nextTracking}` : ''}.`,
          message_en: cleanResolution
            ? `${cleanResolution}${nextTracking ? ` · Tracking: ${nextTracking}` : ''}`
            : `Order status is now ${nextStatus} · Payment: ${nextPayment}.`,
          category: 'order',
          link_url: '/account?tab=orders',
        });
      }

      writeState(state);
      const cloudSynced = await adminUpdateCloudOrderStatus({
        orderNumber: String(order.order_number || ''),
        orderStatus: order.order_status,
        paymentStatus: order.payment_status,
        trackingCode: order.tracking_code,
        notes: order.notes,
      });
      if (order.user_id && (nextStatus === 'Completed' || nextStatus === 'Cancelled' || nextStatus === 'Returned')) {
        const syncedBuyer = state.users.find((usr) => usr.id === Number(order.user_id));
        if (syncedBuyer?.memberCode) {
          await adminSyncCloudWalletBalance({
            memberCode: syncedBuyer.memberCode,
            walletBalanceVnd: syncedBuyer.walletBalance ?? 0,
            points: syncedBuyer.points ?? 0,
            tier: syncedBuyer.tier,
          });
        }
      }
      return jsonResponse({ ok: true, cloudSynced, order });
    }
    if (pathname === '/api/admin/customers' && method === 'GET') {
      syncStaticOrderCustomers(state);
      let anyTierChanged = false;
      for (const usr of state.users) {
        if (syncStaticUserTier(state, usr)) anyTierChanged = true;
      }
      if (anyTierChanged) writeState(state);
      const staticVault = loadStaticMemberVault();
      const sortedUsers = [...state.users].sort((a, b) => b.id - a.id);
      return jsonResponse({
        customers: sortedUsers.map((x) => {
          const xPhoneKey = normalizePhoneKey(x.phone);
          const userOrders = state.orders.filter(
            (o) =>
              o.order_status !== 'Cancelled' &&
              (Number(o.user_id) === x.id ||
                String(o.customer_email || '').trim().toLowerCase() === x.email.toLowerCase() ||
                (xPhoneKey.length >= 8 && normalizePhoneKey(o.customer_phone) === xPhoneKey))
          );
          const totalSpent = userOrders.reduce((s, o) => s + Number(o.total || 0), 0);
          const savedRecipesCount = staticVault.recipes.filter((r) => Number(r.user_id) === x.id).length;
          const savedGamesCount = staticVault.games.filter((g) => Number(g.user_id) === x.id).length;
          return {
            id: x.id,
            email: x.email,
            full_name: x.fullName,
            phone: x.phone || '',
            role: x.role,
            admin_role: x.adminRole || (x.role === 'admin' ? 'super_admin' : 'none'),
            has_password: Boolean(x.password),
            member_code: x.memberCode,
            tier: normalizeMembershipTierName(x.tier),
            company_name: x.companyName || '',
            b2b_verified: Boolean(x.b2bVerified),
            wallet_balance_vnd: x.walletBalance ?? 0,
            orderCount: userOrders.length,
            totalSpent,
            unreadNotifications: 0,
            savedRecipesCount,
            savedGamesCount,
            points: {
              available: x.points ?? 50,
              pending: 0,
              redeemed: 0,
            },
            created_at: x.createdAt,
          };
        }),
        loyaltySettings: (snap?.tables?.loyalty_settings || [])[0] || {
          points_per_10k_vnd: 1,
          vnd_per_point: 1000,
          policy_status: 'proposed_configurable',
        },
      });
    }
    if (/^\/api\/admin\/users\/\d+\/activity$/.test(pathname) && method === 'GET') {
      const targetId = Number(pathname.split('/')[4]);
      const target = state.users.find((x) => x.id === targetId);
      if (!target) return jsonResponse({ error: 'Không tìm thấy thành viên.' }, 404);
      const vault = loadStaticMemberVault();
      const savedRecipes = vault.recipes
        .filter((r) => Number(r.user_id) === targetId)
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
      const savedGames = vault.games
        .filter((g) => Number(g.user_id) === targetId)
        .sort((a, b) => String(b.last_played_at).localeCompare(String(a.last_played_at)));
      return jsonResponse({
        ok: true,
        member: {
          id: target.id,
          full_name: target.fullName,
          email: target.email,
          phone: target.phone || '',
          member_code: target.memberCode,
          role: target.role,
          admin_role: target.adminRole,
          tier: target.tier,
          wallet_balance_vnd: target.walletBalance ?? 0,
          created_at: target.createdAt,
        },
        savedRecipes,
        savedGames,
      });
    }
    if (pathname === '/api/admin/member-hub' && method === 'GET') {
      const vault = loadStaticMemberVault();
      const userMap = new Map(state.users.map((usr) => [usr.id, usr]));
      const recipes = [...vault.recipes]
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
        .map((r) => {
          const usr = userMap.get(Number(r.user_id));
          return {
            ...r,
            member_name: usr?.fullName || 'ROAR Member',
            member_email: usr?.email || '',
            member_code: usr?.memberCode || '',
          };
        });
      const games = [...vault.games]
        .sort((a, b) => String(b.last_played_at).localeCompare(String(a.last_played_at)))
        .map((g) => {
          const usr = userMap.get(Number(g.user_id));
          return {
            ...g,
            member_name: usr?.fullName || 'ROAR Member',
            member_email: usr?.email || '',
            member_code: usr?.memberCode || '',
          };
        });
      return jsonResponse({ ok: true, recipes, games });
    }
    if (/^\/api\/admin\/customers\/\d+$/.test(pathname) && method === 'PATCH') {
      const id = Number(pathname.split('/').pop());
      const target = state.users.find((x) => x.id === id);
      if (!target) return jsonResponse({ error: 'Không tìm thấy thành viên.' }, 404);
      if (body.tier) target.tier = normalizeMembershipTierName(String(body.tier));
      if (Number.isFinite(Number(body.pointsDelta)) && Number(body.pointsDelta) !== 0) {
        target.points = Math.max(0, (target.points ?? 0) + Number(body.pointsDelta));
        if (Number(body.pointsDelta) > 0) {
          syncStaticUserTier(state, target);
        }
      }
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (/^\/api\/admin\/customers\/(\d+|all)\/notify$/.test(pathname) && method === 'POST') {
      const targetParam = pathname.split('/')[4];
      const titleVi = String(body.titleVi || '').trim();
      const messageVi = String(body.messageVi || '').trim();
      if (!titleVi || !messageVi) {
        return jsonResponse({ error: 'Vui lòng nhập tiêu đề và nội dung thông báo.' }, 400);
      }
      const titleEn = String(body.titleEn || titleVi).trim();
      const messageEn = String(body.messageEn || messageVi).trim();
      const category = ['order', 'promo', 'loyalty', 'system'].includes(String(body.category || ''))
        ? String(body.category)
        : 'promo';
      const linkUrl = String(body.linkUrl || '/account');

      let sentCount = 0;
      if (targetParam === 'all') {
        const recipients = state.users.filter((x) => x.role !== 'admin');
        for (const recipient of recipients) {
          pushMemberNotification(state, recipient.id, {
            title_vi: titleVi,
            title_en: titleEn,
            message_vi: messageVi,
            message_en: messageEn,
            category,
            link_url: linkUrl,
          });
          sentCount += 1;
        }
      } else {
        const targetId = Number(targetParam);
        const recipient = state.users.find((x) => x.id === targetId);
        if (!recipient) {
          return jsonResponse({ error: 'Không tìm thấy khách hàng.' }, 404);
        }
        pushMemberNotification(state, recipient.id, {
          title_vi: titleVi,
          title_en: titleEn,
          message_vi: messageVi,
          message_en: messageEn,
          category,
          link_url: linkUrl,
        });
        sentCount = 1;
      }
      writeState(state);
      return jsonResponse({ ok: true, sentCount }, 201);
    }
    if (pathname === '/api/admin/loyalty-settings' && method === 'PATCH') {
      state.settingsOverlay._loyalty_settings = JSON.stringify(body || {});
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (pathname === '/api/admin/b2b' && method === 'GET') {
      return jsonResponse({ inquiries: state.b2bInquiries });
    }
    if (pathname.startsWith('/api/admin/b2b/') && method === 'PATCH') {
      const id = Number(pathname.split('/').pop());
      let updatedCloudId = '';
      let nextStatus = '';
      let nextNotes = '';
      state.b2bInquiries = state.b2bInquiries.map((inq) => {
        if (inq.id !== id) return inq;
        updatedCloudId = String(inq._cloudId || '');
        nextStatus = String(body.status ?? inq.status ?? 'contacted');
        nextNotes = String(body.adminNotes ?? inq.admin_notes ?? '');
        return {
          ...inq,
          status: nextStatus,
          quoted_price: body.quotedPrice ?? inq.quoted_price,
          admin_notes: nextNotes,
        };
      });
      writeState(state);
      const cloudSynced = updatedCloudId
        ? await adminUpdateCloudInquiry({
            inquiryId: updatedCloudId,
            status: nextStatus,
            adminNotes: nextNotes,
          })
        : false;
      return jsonResponse({ ok: true, cloudSynced });
    }
    if (pathname.startsWith('/api/admin/b2b/') && method === 'DELETE') {
      const id = Number(pathname.split('/').pop());
      const targetInq = state.b2bInquiries.find((inq) => inq.id === id);
      state.b2bInquiries = state.b2bInquiries.filter((inq) => inq.id !== id);
      writeState(state);
      const cloudSynced = targetInq?._cloudId ? await adminDeleteCloudInquiry(String(targetInq._cloudId)) : false;
      return jsonResponse({ ok: true, cloudSynced });
    }
    if (pathname === '/api/admin/newsletter' && method === 'GET') {
      return jsonResponse({ subscribers: state.newsletterSubscribers });
    }
    if (pathname.startsWith('/api/admin/newsletter/') && method === 'DELETE') {
      const id = Number(pathname.split('/').pop());
      const targetSub = state.newsletterSubscribers.find((n) => n.id === id);
      state.newsletterSubscribers = state.newsletterSubscribers.filter((n) => n.id !== id);
      writeState(state);
      const cloudSynced = targetSub?._cloudId ? await adminDeleteCloudNewsletter(String(targetSub._cloudId)) : false;
      return jsonResponse({ ok: true, cloudSynced });
    }
    if (pathname === '/api/admin/promotions' && method === 'GET') {
      const base = snap?.tables?.promotions || [];
      const custom = state.settingsOverlay._promotions ? JSON.parse(state.settingsOverlay._promotions) : null;
      return jsonResponse({ promotions: Array.isArray(custom) ? custom : base });
    }
    if (pathname === '/api/admin/promotions' && method === 'POST') {
      const base = snap?.tables?.promotions || [];
      const current = state.settingsOverlay._promotions ? JSON.parse(state.settingsOverlay._promotions) : [...base];
      const newPromo = {
        id: Date.now(),
        code: String(body.code || '').trim().toUpperCase(),
        title_vi: String(body.title_vi || ''),
        title_en: String(body.title_en || body.title_vi || ''),
        description_vi: String(body.title_vi || ''),
        description_en: String(body.title_en || body.title_vi || ''),
        promo_type: 'code',
        discount_type: body.discount_type || 'percent',
        discount_value: Number(body.discount_value || 10),
        max_discount: 0,
        min_order_value: 0,
        eligible_category: 'all',
        start_date: body.start_date || '2026-01-01',
        end_date: body.end_date || '2027-12-31',
        usage_limit: 1000,
        used_count: 0,
        per_customer_limit: 1,
        combinable: 0,
        member_only: 0,
        min_tier: '',
        terms_vi: '',
        terms_en: '',
        active: 1,
      };
      current.unshift(newPromo);
      state.settingsOverlay._promotions = JSON.stringify(current);
      writeState(state);
      return jsonResponse({ ok: true, id: newPromo.id }, 201);
    }
    if (/^\/api\/admin\/promotions\/\d+$/.test(pathname) && method === 'PATCH') {
      const id = Number(pathname.split('/').pop());
      const base = snap?.tables?.promotions || [];
      const current = state.settingsOverlay._promotions ? JSON.parse(state.settingsOverlay._promotions) : [...base];
      const next = current.map((p: any) => (p.id === id ? { ...p, ...body } : p));
      state.settingsOverlay._promotions = JSON.stringify(next);
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (/^\/api\/admin\/promotions\/\d+$/.test(pathname) && method === 'DELETE') {
      const id = Number(pathname.split('/').pop());
      const base = snap?.tables?.promotions || [];
      const current = state.settingsOverlay._promotions ? JSON.parse(state.settingsOverlay._promotions) : [...base];
      state.settingsOverlay._promotions = JSON.stringify(current.filter((p: any) => p.id !== id));
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (pathname === '/api/admin/settings' && method === 'GET') {
      const settings: Record<string, string> = {};
      for (const row of snap?.tables?.site_settings || []) settings[row.key] = row.value;
      return jsonResponse({ settings: { ...settings, ...state.settingsOverlay } });
    }
    if (pathname === '/api/admin/settings' && method === 'PATCH') {
      const payload = (body && typeof body.settings === 'object' ? body.settings : body) || {};
      const urlKeys = new Set(['facebook_url', 'instagram_url', 'tiktok_url', 'youtube_url', 'zalo_url']);
      for (const [k, rawVal] of Object.entries(payload)) {
        const val = String(rawVal ?? '').trim();
        if (urlKeys.has(k) && val && !/^https?:\/\//i.test(val)) {
          return jsonResponse({ error: `Liên kết ${k} phải bắt đầu bằng https:// hoặc http://` }, 400);
        }
        state.settingsOverlay[k] = val;
      }
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (pathname === '/api/admin/pages' && method === 'GET') {
      return jsonResponse({ pages: snap?.tables?.cms_pages || [] });
    }
    if (pathname === '/api/admin/journal' && method === 'GET') {
      return jsonResponse({ articles: snap?.tables?.journal_articles || [] });
    }
    if (pathname === '/api/admin/media' && method === 'GET') {
      const legacyUploaded = Array.isArray(state.uploadedMedia) ? state.uploadedMedia : [];
      const uploaded = await loadUploadedMediaLibrary(legacyUploaded);
      // Migrate legacy localStorage blobs out of STATIC_STATE_KEY so localStorage never overflows
      if (legacyUploaded.length > 0 && uploaded.length > 0) {
        state.uploadedMedia = [];
        writeState(state);
      }
      const baseAssets = Array.isArray(snap?.tables?.media_assets) ? snap.tables.media_assets : [];
      const seenIds = new Set(uploaded.map((a) => Number(a.id)));
      const merged = [...uploaded, ...baseAssets.filter((a: any) => !seenIds.has(Number(a.id)))];
      return jsonResponse({ assets: merged });
    }
    if (pathname === '/api/admin/media' && method === 'POST') {
      const externalUrl = String(body.externalUrl || '').trim();
      const filename = String(body.filename || 'roar-upload.webp').trim();
      const cleanTitle = String(body.title || filename.replace(/\.[^.]+$/, '') || 'ROAR Media').trim();
      const cleanAlt = String(body.altText || cleanTitle).trim();

      if (externalUrl) {
        if (!/^https?:\/\//i.test(externalUrl)) {
          return jsonResponse({ error: 'Đường dẫn ảnh phải bắt đầu bằng https:// hoặc http://' }, 400);
        }
        const saved = await saveUploadedMediaAsset({
          id: Date.now() + Math.floor(Math.random() * 1000),
          filename: filename || 'external-image.jpg',
          url: externalUrl,
          title: cleanTitle,
          alt_text: cleanAlt,
          mime_type: 'image/webp',
          size_bytes: externalUrl.length,
          source_type: 'external_url',
          created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
        });
        return jsonResponse({ ok: true, asset: saved }, 201);
      }

      const dataUrl = String(body.dataUrl || '').trim();
      const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
      if (!match) {
        return jsonResponse({ error: 'Chỉ hỗ trợ định dạng ảnh PNG, JPG, WEBP hoặc GIF.' }, 400);
      }
      const mimeType = match[1].toLowerCase().replace('image/jpg', 'image/jpeg');
      const approxBytes = Math.round((match[2].replace(/\s+/g, '').length * 3) / 4);
      if (approxBytes <= 0 || approxBytes > 10 * 1024 * 1024) {
        return jsonResponse({ error: 'Dung lượng ảnh không hợp lệ (tối đa 10MB).' }, 400);
      }
      const saved = await saveUploadedMediaAsset({
        id: Date.now() + Math.floor(Math.random() * 1000),
        filename,
        url: dataUrl,
        title: cleanTitle,
        alt_text: cleanAlt,
        mime_type: mimeType,
        size_bytes: approxBytes,
        source_type: 'uploaded',
        created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      });
      return jsonResponse({ ok: true, asset: saved }, 201);
    }
    if (/^\/api\/admin\/media\/\d+$/.test(pathname) && method === 'PATCH') {
      const id = Number(pathname.split('/').pop());
      await updateUploadedMediaAsset(id, {
        title: body.title !== undefined ? String(body.title) : undefined,
        alt_text: body.altText !== undefined ? String(body.altText) : undefined,
      });
      return jsonResponse({ ok: true });
    }
    if (/^\/api\/admin\/media\/\d+$/.test(pathname) && method === 'DELETE') {
      const id = Number(pathname.split('/').pop());
      await deleteUploadedMediaAsset(id);
      return jsonResponse({ ok: true });
    }
    if (pathname === '/api/admin/team' && method === 'GET') {
      const admins = state.users
        .filter((x) => x.role === 'admin')
        .map((x) => {
          const roleKey = x.adminRole || 'super_admin';
          const perms =
            roleKey === 'super_admin'
              ? [...ALL_ADMIN_PERMISSIONS]
              : Array.isArray(x.adminPermissions)
                ? x.adminPermissions
                : ['overview'];
          return {
            id: x.id,
            email: x.email,
            fullName: x.fullName,
            phone: x.phone || '',
            role: x.role,
            adminRole: roleKey,
            adminPermissions: perms,
            memberCode: x.memberCode,
            tier: x.tier || 'ROAR Gold',
            createdAt: x.createdAt,
            hasPassword: Boolean(x.password),
          };
        });
      const nonAdmins = state.users
        .filter((x) => x.role !== 'admin')
        .map((x) => ({
          id: x.id,
          email: x.email,
          full_name: x.fullName,
          phone: x.phone || '',
          role: x.role,
          member_code: x.memberCode,
        }));
      return jsonResponse({ admins, nonAdmins, auditLogs: [] });
    }
    if (pathname === '/api/admin/team' && method === 'POST') {
      const email = String(body.email || '').trim().toLowerCase();
      const adminRole = String(body.adminRole || 'content_editor');
      const permissions =
        adminRole === 'super_admin'
          ? [...ALL_ADMIN_PERMISSIONS]
          : Array.isArray(body.permissions)
            ? body.permissions
            : ['overview'];

      const existingById =
        body.mode === 'promote' && body.existingUserId
          ? state.users.find((x) => x.id === Number(body.existingUserId))
          : undefined;
      const existingByEmail = email
        ? state.users.find((x) => x.email.toLowerCase() === email)
        : undefined;
      const existing = existingById || existingByEmail;

      if (existing) {
        const rawPromotePassword =
          body.password !== undefined && body.password !== null ? String(body.password) : '';
        if (rawPromotePassword.length > 0 && rawPromotePassword.length < 8) {
          return jsonResponse({ error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' }, 400);
        }
        existing.role = 'admin';
        existing.adminRole = adminRole;
        existing.adminPermissions = permissions;
        existing.emailVerified = true;
        if (rawPromotePassword.length >= 8) {
          existing.password = rawPromotePassword;
        }
        writeState(state);
        return jsonResponse({ ok: true, id: existing.id, promoted: true });
      }

      const fullName = String(body.fullName || '').trim();
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim();
      if (!email || !fullName || password.length < 6) {
        return jsonResponse({ error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu (≥6 ký tự).' }, 400);
      }
      const nextId = Math.max(10, ...state.users.map((x) => x.id)) + 1;
      const newStaff: StaticUserRecord = {
        id: nextId,
        email,
        password,
        fullName,
        phone,
        role: 'admin',
        adminRole,
        adminPermissions: permissions,
        memberCode: `RC-ADM-${String(nextId).padStart(4, '0')}`,
        tier: 'ROAR Reserve',
        emailVerified: true,
        walletBalance: 0,
        points: 0,
        createdAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      };
      state.users.push(newStaff);
      writeState(state);
      return jsonResponse({ ok: true, id: newStaff.id, promoted: false }, 201);
    }
    if (pathname.startsWith('/api/admin/team/') && method === 'PATCH') {
      const id = Number(pathname.split('/').pop());
      const target = state.users.find((x) => x.id === id);
      if (!target) return jsonResponse({ error: 'Không tìm thấy nhân sự.' }, 404);
      const superAdmins = state.users.filter((x) => x.role === 'admin' && (x.adminRole || 'super_admin') === 'super_admin');
      if (body.revokeAdmin) {
        if (target.id === u.id) {
          return jsonResponse({ error: 'Không thể tự thu hồi quyền quản trị của chính tài khoản đang đăng nhập.' }, 400);
        }
        if ((target.adminRole || 'super_admin') === 'super_admin' && superAdmins.length <= 1) {
          return jsonResponse({ error: 'Phải giữ lại ít nhất 1 Quản trị Tối cao (Super Admin).' }, 400);
        }
        target.role = 'customer';
        target.adminRole = 'none';
        target.adminPermissions = [];
        writeState(state);
        return jsonResponse({ ok: true });
      }
      if (body.fullName && String(body.fullName).trim()) target.fullName = String(body.fullName).trim();
      if (body.adminRole) target.adminRole = String(body.adminRole);
      if (target.adminRole === 'super_admin') {
        target.adminPermissions = [...ALL_ADMIN_PERMISSIONS];
      } else if (Array.isArray(body.permissions)) {
        target.adminPermissions = body.permissions;
      }
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (pathname.startsWith('/api/admin/team/') && method === 'DELETE') {
      const id = Number(pathname.split('/').pop());
      const target = state.users.find((x) => x.id === id);
      if (!target) return jsonResponse({ error: 'Không tìm thấy nhân sự.' }, 404);
      target.role = 'customer';
      target.adminRole = 'none';
      target.adminPermissions = [];
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (/^\/api\/admin\/users\/\d+\/reset-password$/.test(pathname) && method === 'POST') {
      const id = Number(pathname.split('/')[4]);
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 8) {
        return jsonResponse({ error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' }, 400);
      }
      const target = state.users.find((x) => x.id === id);
      if (!target) return jsonResponse({ error: 'Không tìm thấy tài khoản.' }, 404);

      const actorRole = u.adminRole || 'super_admin';
      const isActorSuper = actorRole === 'super_admin';
      const actorPerms = isActorSuper ? [...ALL_ADMIN_PERMISSIONS] : (u.adminPermissions || []);
      if (target.role === 'admin') {
        if (!isActorSuper && !actorPerms.includes('team')) {
          return jsonResponse({ error: 'Bạn cần quyền Phân quyền Thành viên (team) để đặt lại mật khẩu Quản trị viên.' }, 403);
        }
        if ((target.adminRole || 'super_admin') === 'super_admin' && !isActorSuper) {
          return jsonResponse({ error: 'Chỉ Super Admin mới được phép đặt lại mật khẩu của tài khoản Super Admin.' }, 403);
        }
      } else if (!isActorSuper && !actorPerms.includes('customers') && !actorPerms.includes('team')) {
        return jsonResponse({ error: 'Bạn chưa được cấp quyền Khách hàng hoặc Phân quyền Thành viên để đặt lại mật khẩu.' }, 403);
      }

      target.password = newPassword;
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (pathname === '/api/admin/wallets' && method === 'GET') {
      syncStaticOrderCustomers(state);
      let walletTierChanged = false;
      for (const usr of state.users) {
        if (syncStaticUserTier(state, usr)) walletTierChanged = true;
      }
      if (walletTierChanged) writeState(state);
      const members = [...state.users]
        .sort((a, b) => b.id - a.id)
        .map((usr) => ({
          id: usr.id,
          email: usr.email,
          full_name: usr.fullName,
          member_code: usr.memberCode,
          tier: normalizeMembershipTierName(usr.tier),
          wallet_balance_vnd: usr.walletBalance ?? 0,
          wallet_balance: usr.walletBalance ?? 0,
          points: { available: usr.points ?? 50, pending: 0, redeemed: 0 },
        }));
      return jsonResponse({
        members,
        users: members,
        transactions: state.walletTransactions.slice(0, 100),
      });
    }
    if (pathname === '/api/admin/wallets/adjust' && method === 'POST') {
      const targetUserId = Number(body.userId);
      const amountVnd = Math.floor(Number(body.amountVnd ?? body.amountDelta ?? 0));
      const pointsDelta = Math.floor(Number(body.pointsDelta || 0));
      const applyBonus = Boolean(body.applyBonus);
      const note = String(body.note || 'Admin điều chỉnh').trim();
      const target = state.users.find((u) => u.id === targetUserId);
      if (!target) return jsonResponse({ error: 'Không tìm thấy thành viên.' }, 404);
      let bonusPct = 0;
      let bonusVnd = 0;
      let totalCredit = amountVnd;
      let autoPoints = 0;
      if (amountVnd > 0 && applyBonus) {
        bonusPct = amountVnd >= 2000000 ? 30 : amountVnd >= 1000000 ? 20 : amountVnd >= 500000 ? 15 : 10;
        bonusVnd = Math.round((amountVnd * bonusPct) / 100);
        totalCredit = amountVnd + bonusVnd;
        autoPoints = Math.floor(totalCredit / 10000);
      }
      const finalPoints = pointsDelta + autoPoints;
      target.walletBalance = Math.max(0, (target.walletBalance ?? 0) + totalCredit);
      target.points = Math.max(0, (target.points ?? 0) + finalPoints);
      syncStaticUserTier(state, target);
      if (finalPoints !== 0) {
        appendPointsLedger(state, target, {
          source: amountVnd > 0 && applyBonus ? 'wallet_topup' : 'admin_adjust',
          entry_type: finalPoints > 0 ? 'earn' : 'adjust',
          points: finalPoints,
          order_amount_vnd: amountVnd > 0 ? amountVnd : undefined,
          description_vi: note || `Điều chỉnh điểm từ Admin (${finalPoints > 0 ? '+' : ''}${finalPoints} điểm)`,
          description_en: note || `Admin points adjustment (${finalPoints > 0 ? '+' : ''}${finalPoints} pts)`,
        });
      }
      if (totalCredit !== 0) {
        state.walletTransactions.unshift({
          id: Date.now(),
          user_id: target.id,
          full_name: target.fullName,
          tx_type: totalCredit > 0 ? 'topup' : 'spend',
          type: totalCredit > 0 ? 'admin_credit' : 'admin_debit',
          amount_vnd: amountVnd,
          bonus_vnd: bonusVnd,
          amount: Math.abs(amountVnd),
          bonus_amount: bonusVnd,
          points_delta: finalPoints,
          balance_after: target.walletBalance,
          reference_code: `ADM-${Date.now().toString(36).toUpperCase()}`,
          note,
          created_at: new Date().toISOString(),
        });
      }
      if (totalCredit !== 0 || finalPoints !== 0) {
        const partsVi: string[] = [];
        const partsEn: string[] = [];
        if (totalCredit !== 0) {
          partsVi.push(`${totalCredit > 0 ? '+' : ''}${totalCredit.toLocaleString('vi-VN')}₫ Ví ROAR`);
          partsEn.push(`${totalCredit > 0 ? '+' : ''}${totalCredit.toLocaleString('en-US')} VND Wallet`);
        }
        if (finalPoints !== 0) {
          partsVi.push(`${finalPoints > 0 ? '+' : ''}${finalPoints.toLocaleString('vi-VN')} điểm ROAR`);
          partsEn.push(`${finalPoints > 0 ? '+' : ''}${finalPoints.toLocaleString('en-US')} ROAR pts`);
        }
        pushMemberNotification(state, target.id, {
          title_vi: `Cập nhật số dư tài khoản (${partsVi.join(' · ')})`,
          title_en: `Account Balance Updated (${partsEn.join(' · ')})`,
          message_vi: note || `Hệ thống đã điều chỉnh ${partsVi.join(' và ')} cho tài khoản của bạn.`,
          message_en: note || `Your account balance was adjusted by ${partsEn.join(' and ')}.`,
          category: 'loyalty',
          link_url: totalCredit !== 0 ? '/account?tab=wallet' : '/account?tab=rewards',
        });
      }
      writeState(state);
      const cloudSynced = await adminSyncCloudWalletBalance({
        memberCode: target.memberCode,
        walletBalanceVnd: target.walletBalance ?? 0,
        points: target.points ?? 0,
        tier: target.tier,
      });
      return jsonResponse({
        ok: true,
        cloudSynced,
        walletBalance: target.walletBalance,
        walletBalanceVnd: target.walletBalance,
        points: target.points,
      });
    }
    if (pathname === '/api/admin/wallet/requests' && method === 'GET') {
      const approvalMode = state.settingsOverlay.wallet_approval_mode === 'auto' ? 'auto' : 'manual';
      const requests = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];
      return jsonResponse({ approvalMode, requests });
    }
    if (pathname === '/api/admin/wallet/approval-mode' && method === 'PATCH') {
      const mode = body.mode === 'auto' ? 'auto' : 'manual';
      state.settingsOverlay.wallet_approval_mode = mode;
      writeState(state);
      return jsonResponse({ ok: true, approvalMode: mode });
    }
    if (/^\/api\/admin\/wallet\/requests\/\d+\/(approve|reject)$/.test(pathname) && method === 'POST') {
      const parts = pathname.split('/');
      const action = parts.pop();
      const id = Number(parts.pop());
      const requests = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];
      const reqItem = requests.find((r) => r.id === id);
      if (!reqItem) return jsonResponse({ error: 'Không tìm thấy yêu cầu nạp tiền.' }, 404);
      if (reqItem.status !== 'pending') return jsonResponse({ error: 'Yêu cầu đã được xử lý.' }, 400);
      reqItem.status = action === 'approve' ? 'approved' : 'rejected';
      reqItem.reviewed_at = new Date().toISOString();
      if (action === 'approve') {
        const target = state.users.find((u) => u.id === reqItem.user_id);
        if (target) {
          target.walletBalance = (target.walletBalance ?? 0) + Number(reqItem.total_credit_vnd || 0);
          target.points = (target.points ?? 0) + Number(reqItem.points_delta || 0);
          syncStaticUserTier(state, target);
          if (Number(reqItem.points_delta || 0) > 0) {
            appendPointsLedger(state, target, {
              source: 'wallet_topup',
              entry_type: 'earn',
              points: Number(reqItem.points_delta),
              order_number: String(reqItem.reference_code || ''),
              order_amount_vnd: Number(reqItem.amount_vnd || 0),
              description_vi: `Thưởng điểm nạp Ví ROAR ${Number(reqItem.amount_vnd).toLocaleString('vi-VN')}₫ (+${reqItem.bonus_pct}%)`,
              description_en: `Wallet top-up bonus points (${Number(reqItem.amount_vnd).toLocaleString('en-US')} VND, +${reqItem.bonus_pct}%)`,
            });
          }
          state.walletTransactions.unshift({
            id: Date.now(),
            user_id: target.id,
            type: 'topup',
            amount: reqItem.amount_vnd,
            bonus_amount: reqItem.bonus_vnd,
            points_delta: reqItem.points_delta,
            balance_after: target.walletBalance,
            note: `Duyệt nạp ví ${Number(reqItem.amount_vnd).toLocaleString('vi-VN')}₫ (+${reqItem.bonus_pct}%)`,
            created_at: new Date().toISOString(),
          });
          pushMemberNotification(state, target.id, {
            title_vi: `Duyệt nạp Ví ROAR thành công +${Number(reqItem.total_credit_vnd || 0).toLocaleString('vi-VN')}₫!`,
            title_en: `ROAR Wallet Top-Up Approved +${Number(reqItem.total_credit_vnd || 0).toLocaleString('en-US')} VND!`,
            message_vi: `Yêu cầu nạp ${Number(reqItem.amount_vnd || 0).toLocaleString('vi-VN')}₫ (${reqItem.reference_code}) đã được xác nhận kèm +${reqItem.bonus_pct || 0}% thưởng và +${reqItem.points_delta || 0} điểm ROAR.`,
            message_en: `Your top-up request (${reqItem.reference_code}) was approved with +${reqItem.bonus_pct || 0}% bonus and +${reqItem.points_delta || 0} ROAR pts.`,
            category: 'loyalty',
            link_url: '/account?tab=wallet',
          });
        }
      } else {
        pushMemberNotification(state, Number(reqItem.user_id), {
          title_vi: `Yêu cầu nạp Ví ROAR chưa được duyệt (${reqItem.reference_code})`,
          title_en: `ROAR Wallet Top-Up Declined (${reqItem.reference_code})`,
          message_vi: `Yêu cầu nạp ${Number(reqItem.amount_vnd || 0).toLocaleString('vi-VN')}₫ chưa được duyệt. Vui lòng liên hệ Zalo 0904 313 192 để hỗ trợ.`,
          message_en: `Your top-up request (${reqItem.reference_code}) was declined. Please contact ROAR support.`,
          category: 'system',
          link_url: '/account?tab=wallet',
        });
      }
      state.settingsOverlay._wallet_requests = JSON.stringify(requests);
      writeState(state);
      const targetUser = state.users.find((usr) => usr.id === reqItem.user_id || usr.memberCode === reqItem.member_code);
      const cloudSynced = await adminApproveCloudWalletTopup({
        refCode: String(reqItem.reference_code || ''),
        memberCode: String(reqItem.member_code || targetUser?.memberCode || ''),
        status: action === 'approve' ? 'approved' : 'rejected',
        newWalletVnd: targetUser?.walletBalance ?? 0,
        newPoints: targetUser?.points ?? 0,
        tier: targetUser?.tier || 'ROAR Member',
      });
      return jsonResponse({ ok: true, cloudSynced });
    }

    // =========================================================================
    // AUTOMATED CUSTOMER CARE (CRM) ENGINE — Vercel Production + Cloud Firestore
    // =========================================================================
    if (pathname.startsWith('/api/admin/crm')) {
      const nowIsoSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
      const ensureStaticCrmSeeded = (): CrmRuleRecord[] => {
        if (Array.isArray(state.crmRules) && state.crmRules.length > 0) {
          return state.crmRules;
        }
        const snapRules = Array.isArray(snap?.tables?.crm_automation_rules) && snap!.tables.crm_automation_rules!.length > 0
          ? snap!.tables.crm_automation_rules!.map((r: any, idx: number) => ({
              id: Number(r.id) || idx + 1,
              rule_key: String(r.rule_key || `crm_rule_${idx + 1}`),
              name_vi: String(r.name_vi || ''),
              name_en: String(r.name_en || r.name_vi || ''),
              trigger_type: String(r.trigger_type || 'all_members'),
              days_threshold: Number(r.days_threshold ?? 7),
              voucher_code: String(r.voucher_code || ''),
              bonus_points: Number(r.bonus_points ?? 0),
              title_vi: String(r.title_vi || ''),
              title_en: String(r.title_en || r.title_vi || ''),
              message_vi: String(r.message_vi || ''),
              message_en: String(r.message_en || r.message_vi || ''),
              link_url: String(r.link_url || '/promotions'),
              active: r.active ? 1 : 0,
              last_run_at: r.last_run_at || null,
              total_sent: Number(r.total_sent || 0),
            }))
          : getDefaultCrmRules();
        state.crmRules = snapRules;
        if (!Array.isArray(state.crmRuns) || state.crmRuns.length === 0) {
          state.crmRuns = Array.isArray(snap?.tables?.crm_automation_runs)
            ? [...snap!.tables.crm_automation_runs!]
            : [];
        }
        writeState(state);
        return state.crmRules;
      };

      const findStaticEligibleUsers = (rule: CrmRuleRecord): StaticUserRecord[] => {
        syncStaticOrderCustomers(state);
        const days = Math.max(1, Math.round(Number(rule.days_threshold || 21)));
        const cutoffMs = Date.now() - days * 86400000;
        const trigger = String(rule.trigger_type || '');
        const nonAdmins = state.users.filter((usr) => usr.role !== 'admin');

        const ordersOf = (usr: StaticUserRecord) =>
          state.orders.filter(
            (o) =>
              o.user_id === usr.id ||
              String(o.customer_email || '').trim().toLowerCase() === usr.email.trim().toLowerCase()
          );

        const parseTimeMs = (str: string | undefined) => {
          if (!str) return 0;
          const t = Date.parse(String(str).replace(' ', 'T'));
          return Number.isFinite(t) ? t : 0;
        };

        if (trigger === 'welcome_new_member') {
          return nonAdmins.filter((usr) => parseTimeMs(usr.createdAt) >= cutoffMs);
        }
        if (trigger === 'repurchase_reminder_21d') {
          return nonAdmins.filter((usr) => {
            const valid = ordersOf(usr).filter((o) => o.order_status !== 'Cancelled');
            if (valid.length === 0) return false;
            return !valid.some((o) => parseTimeMs(o.created_at) >= cutoffMs);
          });
        }
        if (trigger === 'winback_inactive_30d') {
          return nonAdmins.filter((usr) => !ordersOf(usr).some((o) => parseTimeMs(o.created_at) >= cutoffMs));
        }
        if (trigger === 'post_purchase_thankyou') {
          const postCutoff = Date.now() - Math.max(days, 14) * 86400000;
          return nonAdmins.filter((usr) =>
            ordersOf(usr).some(
              (o) =>
                ['Confirmed', 'Processing', 'Shipping', 'Completed'].includes(String(o.order_status)) &&
                parseTimeMs(o.created_at) >= postCutoff
            )
          );
        }
        if (trigger === 'vip_tier_upgrade') {
          return nonAdmins.filter((usr) =>
            ['ROAR Silver', 'ROAR Gold', 'ROAR Reserve'].includes(normalizeMembershipTierName(usr.tier))
          );
        }
        if (trigger === 'no_order_yet') {
          return nonAdmins.filter((usr) => ordersOf(usr).length === 0);
        }
        if (trigger === 'subscription_active') {
          const activeSubUserIds = new Set(
            (state.subscriptions || []).filter((s: any) => s.status === 'active').map((s: any) => Number(s.user_id))
          );
          return nonAdmins.filter((usr) => activeSubUserIds.has(usr.id));
        }
        if (trigger === 'birthday_club' || trigger === 'all_members') {
          return nonAdmins;
        }
        return [];
      };

      const executeStaticCrmRule = async (rule: CrmRuleRecord, actorEmail: string) => {
        const candidates = findStaticEligibleUsers(rule);
        const sevenDaysAgo = Date.now() - 7 * 86400000;
        const notifs = state.userNotifications || [];
        let sentCount = 0;

        for (const cand of candidates) {
          const dup = notifs.some((n) => {
            if (n.user_id !== cand.id || n.title_vi !== rule.title_vi) return false;
            const ts = Date.parse(String(n.created_at).replace(' ', 'T'));
            return Number.isFinite(ts) && ts >= sevenDaysAgo;
          });
          if (dup) continue;

          notifs.unshift({
            id: Date.now() + Math.floor(Math.random() * 10000),
            user_id: cand.id,
            title_vi: rule.title_vi,
            title_en: rule.title_en,
            message_vi: rule.message_vi,
            message_en: rule.message_en,
            category: rule.voucher_code ? 'promo' : 'loyalty',
            link_url: rule.link_url || '/promotions',
            is_read: 0,
            created_at: nowIsoSql(),
          });
          const pts = Math.max(0, Math.round(Number(rule.bonus_points || 0)));
          if (pts > 0) {
            cand.points = (cand.points ?? 0) + pts;
          }
          sentCount += 1;
        }

        state.userNotifications = notifs.slice(0, 400);
        rule.last_run_at = nowIsoSql();
        rule.total_sent = Number(rule.total_sent || 0) + sentCount;
        rule.updated_at = nowIsoSql();

        const summaryText =
          sentCount > 0
            ? `Đã gửi chăm sóc tới ${sentCount}/${candidates.length} thành viên phù hợp${rule.bonus_points > 0 ? ` (+${rule.bonus_points} điểm)` : ''}${rule.voucher_code ? ` · Mã ${rule.voucher_code}` : ''}.`
            : `Tìm thấy ${candidates.length} thành viên nhưng đều đã nhận chăm sóc trong 7 ngày gần nhất (bỏ qua chống trùng lặp).`;

        const runRec: CrmRunRecord = {
          id: Date.now() + Math.floor(Math.random() * 1000),
          rule_key: rule.rule_key,
          rule_name: rule.name_vi,
          matched_count: candidates.length,
          sent_count: sentCount,
          actor_email: actorEmail,
          summary_text: summaryText,
          created_at: nowIsoSql(),
        };
        state.crmRuns = [runRec, ...(state.crmRuns || [])].slice(0, 60);
        writeState(state);

        await Promise.allSettled([
          upsertCrmRuleToFirestore(rule),
          logCrmRunToFirestore(runRec),
        ]);

        return { matchedCount: candidates.length, sentCount, summaryText, run: runRec };
      };

      if (pathname === '/api/admin/crm/rules' && method === 'GET') {
        let rules = ensureStaticCrmSeeded();
        let runs = state.crmRuns || [];
        let cloudSynced = false;

        try {
          const cloud = await loadCrmFromFirestore();
          if (cloud.synced && cloud.rules.length > 0) {
            cloudSynced = true;
            rules = cloud.rules;
            state.crmRules = cloud.rules;
            if (cloud.runs.length > 0) {
              runs = cloud.runs;
              state.crmRuns = cloud.runs;
            }
            writeState(state);
          }
        } catch {
          // keep local/snapshot rules seamlessly
        }

        const enriched = rules.map((r) => ({
          ...r,
          eligibleCount: findStaticEligibleUsers(r).length,
        }));
        return jsonResponse({ rules: enriched, runs: runs.slice(0, 40), cloudSynced });
      }

      if (pathname === '/api/admin/crm/rules' && method === 'POST') {
        const rules = ensureStaticCrmSeeded();
        const nameVi = String(body.name_vi || '').trim().slice(0, 140);
        const nameEn = String(body.name_en || nameVi).trim().slice(0, 140);
        const titleVi = String(body.title_vi || '').trim().slice(0, 160);
        const titleEn = String(body.title_en || titleVi).trim().slice(0, 160);
        const messageVi = String(body.message_vi || '').trim().slice(0, 800);
        const messageEn = String(body.message_en || messageVi).trim().slice(0, 800);
        if (!nameVi || !titleVi || !messageVi) {
          return jsonResponse({ error: 'Vui lòng nhập đầy đủ tên kịch bản, tiêu đề và nội dung CSKH.' }, 400);
        }
        const triggerType = VALID_CRM_TRIGGERS.has(String(body.trigger_type))
          ? String(body.trigger_type)
          : 'all_members';
        let ruleKey = sanitizeRuleKey(body.rule_key || nameEn || nameVi);
        if (rules.some((r) => r.rule_key === ruleKey)) {
          ruleKey = `${ruleKey.slice(0, 48)}_${Date.now().toString(36).slice(-4)}`;
        }
        const nextId = Math.max(8, ...rules.map((r) => Number(r.id) || 0)) + 1;
        const created: CrmRuleRecord = {
          id: nextId,
          rule_key: ruleKey,
          name_vi: nameVi,
          name_en: nameEn,
          trigger_type: triggerType,
          days_threshold: Math.max(1, Math.min(365, Math.round(Number(body.days_threshold) || 7))),
          voucher_code: String(body.voucher_code || '').trim().toUpperCase().slice(0, 40),
          bonus_points: Math.max(0, Math.min(1000, Math.round(Number(body.bonus_points) || 0))),
          title_vi: titleVi,
          title_en: titleEn,
          message_vi: messageVi,
          message_en: messageEn,
          link_url: String(body.link_url || '/promotions').startsWith('/')
            ? String(body.link_url).slice(0, 160)
            : '/promotions',
          active: body.active === false || body.active === 0 ? 0 : 1,
          last_run_at: null,
          total_sent: 0,
          created_at: nowIsoSql(),
          updated_at: nowIsoSql(),
        };
        state.crmRules = [...rules, created];
        writeState(state);
        const cloudSynced = await upsertCrmRuleToFirestore(created);
        return jsonResponse(
          { ok: true, rule: { ...created, eligibleCount: findStaticEligibleUsers(created).length }, cloudSynced },
          201
        );
      }

      if (pathname === '/api/admin/crm/reset-defaults' && method === 'POST') {
        const existingRules = ensureStaticCrmSeeded();
        const defaults = getDefaultCrmRules();
        const byKey = new Map<string, CrmRuleRecord>();
        for (const r of existingRules) byKey.set(r.rule_key, r);
        for (const d of defaults) {
          const prev = byKey.get(d.rule_key);
          byKey.set(d.rule_key, {
            ...d,
            id: prev?.id || d.id,
            total_sent: prev?.total_sent || 0,
            last_run_at: prev?.last_run_at || null,
            active: 1,
            updated_at: nowIsoSql(),
          });
        }
        const merged = Array.from(byKey.values()).sort((a, b) => a.id - b.id);
        state.crmRules = merged;
        writeState(state);
        await syncAllRulesToFirestore(merged);
        return jsonResponse({
          ok: true,
          rules: merged.map((r) => ({ ...r, eligibleCount: findStaticEligibleUsers(r).length })),
        });
      }

      const crmRuleMatch = pathname.match(/^\/api\/admin\/crm\/rules\/(\d+)$/);
      if (crmRuleMatch && method === 'PATCH') {
        const id = Number(crmRuleMatch[1]);
        const rules = ensureStaticCrmSeeded();
        const idx = rules.findIndex((r) => Number(r.id) === id);
        if (idx === -1) return jsonResponse({ error: 'CRM rule not found' }, 404);
        const cur = rules[idx];
        const nextTrigger =
          body.trigger_type !== undefined && VALID_CRM_TRIGGERS.has(String(body.trigger_type))
            ? String(body.trigger_type)
            : cur.trigger_type;
        const updated: CrmRuleRecord = {
          ...cur,
          name_vi: body.name_vi !== undefined ? String(body.name_vi).trim().slice(0, 140) : cur.name_vi,
          name_en: body.name_en !== undefined ? String(body.name_en).trim().slice(0, 140) : cur.name_en,
          trigger_type: nextTrigger,
          days_threshold:
            body.days_threshold !== undefined
              ? Math.max(1, Math.min(365, Math.round(Number(body.days_threshold))))
              : cur.days_threshold,
          voucher_code:
            body.voucher_code !== undefined
              ? String(body.voucher_code).trim().toUpperCase().slice(0, 40)
              : cur.voucher_code,
          bonus_points:
            body.bonus_points !== undefined
              ? Math.max(0, Math.min(1000, Math.round(Number(body.bonus_points))))
              : cur.bonus_points,
          title_vi: body.title_vi !== undefined ? String(body.title_vi).trim().slice(0, 160) : cur.title_vi,
          title_en: body.title_en !== undefined ? String(body.title_en).trim().slice(0, 160) : cur.title_en,
          message_vi: body.message_vi !== undefined ? String(body.message_vi).trim().slice(0, 800) : cur.message_vi,
          message_en: body.message_en !== undefined ? String(body.message_en).trim().slice(0, 800) : cur.message_en,
          link_url:
            body.link_url !== undefined
              ? String(body.link_url).startsWith('/')
                ? String(body.link_url).slice(0, 160)
                : '/promotions'
              : cur.link_url,
          active: body.active !== undefined ? (body.active ? 1 : 0) : cur.active,
          updated_at: nowIsoSql(),
        };
        rules[idx] = updated;
        state.crmRules = rules;
        writeState(state);
        const cloudSynced = await upsertCrmRuleToFirestore(updated);
        return jsonResponse({ ok: true, rule: updated, cloudSynced });
      }

      if (crmRuleMatch && method === 'DELETE') {
        const id = Number(crmRuleMatch[1]);
        const rules = ensureStaticCrmSeeded();
        const target = rules.find((r) => Number(r.id) === id);
        if (!target) return jsonResponse({ error: 'CRM rule not found' }, 404);
        state.crmRules = rules.filter((r) => Number(r.id) !== id);
        writeState(state);
        await deleteCrmRuleFromFirestore(target.rule_key);
        return jsonResponse({ ok: true, deletedRuleKey: target.rule_key });
      }

      const crmRunMatch = pathname.match(/^\/api\/admin\/crm\/rules\/(\d+)\/run$/);
      if (crmRunMatch && method === 'POST') {
        const id = Number(crmRunMatch[1]);
        const rules = ensureStaticCrmSeeded();
        const rule = rules.find((r) => Number(r.id) === id);
        if (!rule) return jsonResponse({ error: 'CRM rule not found' }, 404);
        const result = await executeStaticCrmRule(rule, u.email);
        return jsonResponse({ ok: true, ...result });
      }

      if (pathname === '/api/admin/crm/run-all' && method === 'POST') {
        const rules = ensureStaticCrmSeeded();
        const activeRules = rules.filter((r) => Number(r.active) === 1);
        let totalMatched = 0;
        let totalSent = 0;
        for (const r of activeRules) {
          const out = await executeStaticCrmRule(r, u.email);
          totalMatched += out.matchedCount;
          totalSent += out.sentCount;
        }
        return jsonResponse({ ok: true, rulesRun: activeRules.length, totalMatched, totalSent });
      }
    }
  }

  // ROAR Wallet (Member — live synced with Cloud Firestore authority)
  if (pathname === '/api/wallet' && method === 'GET') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const cloudSync = await fetchCloudMemberSync(me.memberCode);
    if (cloudSync && applyCloudAuthorityToUser(state, me, cloudSync)) {
      writeState(state);
    }
    const transactions = state.walletTransactions.filter((t) => t.user_id === me.id).slice(0, 50);
    const allTopupReqs = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];
    const allWithdrawReqs = (state.settingsOverlay._wallet_withdrawals ? JSON.parse(state.settingsOverlay._wallet_withdrawals) : []) as any[];
    return jsonResponse({
      walletBalance: me.walletBalance ?? 0,
      walletBalanceVnd: me.walletBalance ?? 0,
      points: { available: me.points ?? 120, pending: 0, redeemed: 0 },
      approvalMode: state.settingsOverlay.wallet_approval_mode === 'auto' ? 'auto' : 'manual',
      transactions,
      topupRequests: allTopupReqs.filter((r) => r.user_id === me.id).slice(0, 20),
      withdrawRequests: allWithdrawReqs.filter((r) => r.user_id === me.id).slice(0, 20),
    });
  }

  if (pathname === '/api/wallet/withdraw' && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const amountVnd = Math.floor(Number(body?.amountVnd || 0));
    const bankName = String(body?.bankName || '').trim().slice(0, 80);
    const bankAccountNumber = String(body?.bankAccountNumber || '').trim().replace(/\s+/g, '').slice(0, 40);
    const bankAccountName = String(body?.bankAccountName || '').trim().toUpperCase().slice(0, 100);
    const note = String(body?.note || '').trim().slice(0, 200);
    if (!Number.isFinite(amountVnd) || amountVnd < 100000) {
      return jsonResponse({ error: 'Số tiền rút tối thiểu là 100.000₫.' }, 400);
    }
    if (!bankName || bankAccountNumber.length < 6 || !bankAccountName) {
      return jsonResponse({ error: 'Vui lòng điền đầy đủ Ngân hàng, Số tài khoản và Tên chủ tài khoản.' }, 400);
    }
    if ((me.walletBalance ?? 0) < amountVnd) {
      return jsonResponse({ error: 'Số dư Ví ROAR không đủ để thực hiện yêu cầu rút tiền này.' }, 400);
    }
    const refCode = `WDR-${Date.now().toString(36).toUpperCase()}`;
    me.walletBalance = Math.max(0, (me.walletBalance ?? 0) - amountVnd);
    const withdrawals = (state.settingsOverlay._wallet_withdrawals ? JSON.parse(state.settingsOverlay._wallet_withdrawals) : []) as any[];
    const wReq = {
      id: Date.now(),
      user_id: me.id,
      full_name: me.fullName,
      email: me.email,
      member_code: me.memberCode,
      amount_vnd: amountVnd,
      bank_name: bankName,
      bank_account_number: bankAccountNumber,
      bank_account_name: bankAccountName,
      note,
      reference_code: refCode,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    withdrawals.unshift(wReq);
    state.settingsOverlay._wallet_withdrawals = JSON.stringify(withdrawals);
    state.walletTransactions.unshift({
      id: Date.now() + 1,
      user_id: me.id,
      tx_type: 'spend',
      amount_vnd: amountVnd,
      bonus_vnd: 0,
      bonus_pct: 0,
      points_delta: 0,
      note: `Yêu cầu rút Ví về ${bankName} (${bankAccountNumber} · ${bankAccountName})`,
      reference_code: refCode,
      created_at: new Date().toISOString(),
    });
    pushMemberNotification(state, me.id, {
      title_vi: `Đã gửi yêu cầu rút ${amountVnd.toLocaleString('vi-VN')}₫ (${refCode})`,
      title_en: `Withdrawal request submitted (${refCode})`,
      message_vi: `Yêu cầu rút về ${bankName} (${bankAccountNumber}) đang chờ kế toán ROAR xử lý.`,
      message_en: `Withdrawal to ${bankName} (${bankAccountNumber}) is pending accounting approval.`,
      category: 'loyalty',
      link_url: '/account?tab=wallet',
    });
    writeState(state);
    const cloudTicketId = await pushCloudWalletWithdrawal({
      referenceCode: refCode,
      memberCode: me.memberCode,
      fullName: me.fullName,
      email: me.email,
      phone: me.phone,
      amountVnd,
      bankName,
      bankAccountNumber,
      bankAccountName,
      note,
    });
    if (cloudTicketId) {
      (wReq as any)._cloudId = cloudTicketId;
      state.settingsOverlay._wallet_withdrawals = JSON.stringify(withdrawals);
      writeState(state);
    }
    return jsonResponse({
      ok: true,
      cloudSynced: Boolean(cloudTicketId),
      status: 'pending',
      requestId: wReq.id,
      referenceCode: refCode,
      amountVnd,
      walletBalanceVnd: me.walletBalance,
    });
  }

  if (pathname === '/api/admin/wallet/withdrawals' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    await hydrateStaticStateFromCloud(state, false);
    const withdrawals = (state.settingsOverlay._wallet_withdrawals ? JSON.parse(state.settingsOverlay._wallet_withdrawals) : []) as any[];
    return jsonResponse({ withdrawals });
  }

  const wdrActionMatch = pathname.match(/^\/api\/admin\/wallet\/withdrawals\/(\d+)\/(approve|reject)$/);
  if (wdrActionMatch && method === 'POST') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const reqId = Number(wdrActionMatch[1]);
    const action = wdrActionMatch[2];
    const withdrawals = (state.settingsOverlay._wallet_withdrawals ? JSON.parse(state.settingsOverlay._wallet_withdrawals) : []) as any[];
    const item = withdrawals.find((w) => Number(w.id) === reqId);
    if (!item) return jsonResponse({ error: 'Không tìm thấy yêu cầu rút tiền.' }, 404);
    if (item.status !== 'pending') return jsonResponse({ error: 'Yêu cầu này đã được xử lý trước đó.' }, 400);
    item.status = action === 'approve' ? 'approved' : 'rejected';
    item.reviewed_at = new Date().toISOString();
    const targetUser = state.users.find((u) => u.id === item.user_id || (item.member_code && u.memberCode === item.member_code));
    if (targetUser) {
      const alreadyLocallyDebited = (state.walletTransactions || []).some(
        (tx) =>
          tx.user_id === targetUser.id &&
          String(tx.reference_code || '') === String(item.reference_code || '') &&
          tx.tx_type === 'spend'
      );
      if (action === 'reject' && alreadyLocallyDebited) {
        targetUser.walletBalance = (targetUser.walletBalance ?? 0) + Number(item.amount_vnd || 0);
        state.walletTransactions.unshift({
          id: Date.now(),
          user_id: targetUser.id,
          tx_type: 'refund',
          amount_vnd: Number(item.amount_vnd || 0),
          bonus_vnd: 0,
          bonus_pct: 0,
          points_delta: 0,
          note: `Hoàn tiền vào Ví do từ chối yêu cầu rút (${item.reference_code})`,
          reference_code: `REFUND-${item.reference_code}`,
          created_at: new Date().toISOString(),
        });
      } else if (action === 'approve' && !alreadyLocallyDebited) {
        targetUser.walletBalance = Math.max(0, (targetUser.walletBalance ?? 0) - Number(item.amount_vnd || 0));
        state.walletTransactions.unshift({
          id: Date.now(),
          user_id: targetUser.id,
          tx_type: 'spend',
          amount_vnd: -Math.abs(Number(item.amount_vnd || 0)),
          bonus_vnd: 0,
          bonus_pct: 0,
          points_delta: 0,
          note: `Đã duyệt rút Ví về ${item.bank_name} (${item.bank_account_number})`,
          reference_code: String(item.reference_code || ''),
          created_at: new Date().toISOString(),
        });
      }
    }
    state.settingsOverlay._wallet_withdrawals = JSON.stringify(withdrawals);
    writeState(state);
    let cloudSynced = false;
    if (item._cloudId) {
      cloudSynced = await adminUpdateCloudInquiry({
        inquiryId: String(item._cloudId),
        status: action === 'approve' ? 'won' : 'closed',
        adminNotes: `Withdrawal ${action} at ${item.reviewed_at}`,
      });
    }
    if (targetUser?.memberCode) {
      const balSynced = await adminSyncCloudWalletBalance({
        memberCode: targetUser.memberCode,
        walletBalanceVnd: targetUser.walletBalance ?? 0,
        points: targetUser.points ?? 0,
        tier: targetUser.tier,
      });
      cloudSynced = cloudSynced || balSynced;
    }
    return jsonResponse({ ok: true, cloudSynced });
  }

  if (pathname === '/api/wallet/convert-points' && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const currentPoints = Math.max(0, Math.floor(Number(me.points ?? 0)));
    const hasExplicitRequest = body?.points !== undefined && body?.points !== null && body?.points !== '';
    const requestedPoints = hasExplicitRequest ? Math.floor(Number(body.points)) : currentPoints;
    if (hasExplicitRequest && (!Number.isFinite(requestedPoints) || requestedPoints < 10)) {
      return jsonResponse({ error: 'Cần tối thiểu 10 Điểm ROAR (1.000₫) để quy đổi vào Ví ROAR.' }, 400);
    }
    if (hasExplicitRequest && requestedPoints > currentPoints) {
      return jsonResponse({ error: `Số Điểm ROAR khả dụng không đủ (hiện có ${currentPoints.toLocaleString('vi-VN')} điểm).` }, 400);
    }
    const pointsToConvert = hasExplicitRequest ? requestedPoints : currentPoints;
    if (pointsToConvert < 10) {
      return jsonResponse({ error: 'Cần tối thiểu 10 Điểm ROAR (1.000₫) để quy đổi vào Ví ROAR.' }, 400);
    }
    const creditVnd = pointsToConvert * 100;
    const refCode = `PTS2WAL-${Date.now().toString(36).toUpperCase()}`;
    me.points = Math.max(0, currentPoints - pointsToConvert);
    me.walletBalance = Number(me.walletBalance ?? 0) + creditVnd;
    state.walletTransactions.unshift({
      id: Date.now(),
      user_id: me.id,
      tx_type: 'topup',
      amount_vnd: creditVnd,
      bonus_vnd: 0,
      bonus_pct: 0,
      points_delta: -pointsToConvert,
      note: `Quy đổi ${pointsToConvert.toLocaleString('vi-VN')} Điểm ROAR → +${creditVnd.toLocaleString('vi-VN')}₫ vào Ví ROAR thống nhất`,
      reference_code: refCode,
      created_at: new Date().toISOString(),
    });
    appendPointsLedger(state, me, {
      entry_type: 'redeem',
      source: 'wallet_topup',
      points: -pointsToConvert,
      description_vi: `Quy đổi ${pointsToConvert.toLocaleString('vi-VN')} điểm vào Ví ROAR (+${creditVnd.toLocaleString('vi-VN')}₫)`,
      description_en: `Converted ${pointsToConvert.toLocaleString('en-US')} pts to ROAR Wallet (+${creditVnd.toLocaleString('en-US')} VND)`,
      order_number: refCode,
    });
    pushMemberNotification(state, me.id, {
      title_vi: `Quy đổi Điểm → Ví ROAR thành công (+${creditVnd.toLocaleString('vi-VN')}₫)`,
      title_en: `Points Converted to ROAR Wallet (+${creditVnd.toLocaleString('en-US')} VND)`,
      message_vi: `Đã hợp nhất ${pointsToConvert.toLocaleString('vi-VN')} Điểm ROAR vào số dư Ví ROAR. Số dư hiện tại: ${me.walletBalance.toLocaleString('vi-VN')}₫.`,
      message_en: `Merged ${pointsToConvert.toLocaleString('en-US')} ROAR Points into your unified ROAR Wallet.`,
      category: 'loyalty',
      link_url: '/account?tab=wallet',
    });
    writeState(state);
    return jsonResponse({
      ok: true,
      convertedPoints: pointsToConvert,
      creditedVnd: creditVnd,
      walletBalanceVnd: me.walletBalance,
      remainingPoints: me.points,
      referenceCode: refCode,
    });
  }

  if (pathname === '/api/wallet/topup' && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const amount = Math.max(0, Number(body.amountVnd || body.amount || 0));
    if (amount < 50000) return jsonResponse({ error: 'Số tiền nạp tối thiểu 50.000đ.' }, 400);
    const bonusPct = amount >= 2000000 ? 30 : amount >= 1000000 ? 20 : amount >= 500000 ? 15 : 10;
    const bonusAmount = Math.round((amount * bonusPct) / 100);
    const totalCredit = amount + bonusAmount;
    const bonusPoints = Math.floor(totalCredit / 10000);
    const refCode =
      String(body?.referenceCode || `TOPUP-${Date.now().toString(36).toUpperCase()}`)
        .trim()
        .replace(/[^A-Za-z0-9_-]/g, '')
        .slice(0, 64) || `TOPUP-${Date.now().toString(36).toUpperCase()}`;
    const approvalMode = state.settingsOverlay.wallet_approval_mode === 'auto' ? 'auto' : 'manual';
    const requests = (state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : []) as any[];

    if (approvalMode === 'manual') {
      const reqObj = {
        id: Date.now(),
        user_id: me.id,
        full_name: me.fullName,
        email: me.email,
        member_code: me.memberCode,
        amount_vnd: amount,
        bonus_pct: bonusPct,
        bonus_vnd: bonusAmount,
        total_credit_vnd: totalCredit,
        points_delta: bonusPoints,
        reference_code: refCode,
        status: 'pending',
        created_at: new Date().toISOString(),
      };
      requests.unshift(reqObj);
      state.settingsOverlay._wallet_requests = JSON.stringify(requests);
      pushMemberNotification(state, me.id, {
        title_vi: `Đã tiếp nhận yêu cầu nạp Ví ROAR (${refCode})`,
        title_en: `ROAR Wallet Top-Up Request Received (${refCode})`,
        message_vi: `Yêu cầu nạp ${amount.toLocaleString('vi-VN')}₫ (+${bonusPct}% thưởng = ${totalCredit.toLocaleString('vi-VN')}₫) đang chờ xác nhận chuyển khoản.`,
        message_en: `Your ${amount.toLocaleString('en-US')} VND top-up (+${bonusPct}% bonus) is awaiting bank confirmation.`,
        category: 'loyalty',
        link_url: '/account?tab=wallet',
      });
      writeState(state);
      await pushCloudWalletTopup(reqObj);
      return jsonResponse({
        ok: true,
        status: 'pending',
        approvalMode: 'manual',
        referenceCode: refCode,
        amountVnd: amount,
        bonusPct,
        bonusVnd: bonusAmount,
        totalCreditVnd: totalCredit,
        pointsDelta: bonusPoints,
        walletBalanceVnd: me.walletBalance ?? 0,
      });
    }

    me.walletBalance = (me.walletBalance ?? 0) + totalCredit;
    me.points = (me.points ?? 0) + bonusPoints;
    syncStaticUserTier(state, me);
    if (bonusPoints > 0) {
      appendPointsLedger(state, me, {
        source: 'wallet_topup',
        entry_type: 'earn',
        points: bonusPoints,
        order_number: refCode,
        order_amount_vnd: amount,
        description_vi: `Thưởng nạp Ví ROAR ${amount.toLocaleString('vi-VN')}₫ (+${bonusPct}% thưởng)`,
        description_en: `ROAR Wallet top-up bonus points (+${bonusPct}%)`,
      });
    }
    const tx = {
      id: Date.now(),
      user_id: me.id,
      tx_type: 'topup',
      type: 'topup',
      amount_vnd: amount,
      amount,
      bonus_vnd: bonusAmount,
      bonus_amount: bonusAmount,
      bonus_pct: bonusPct,
      points_delta: bonusPoints,
      balance_after: me.walletBalance,
      reference_code: refCode,
      note: `Nạp ví ROAR +${bonusPct}% thưởng`,
      created_at: new Date().toISOString(),
    };
    state.walletTransactions.unshift(tx);
    pushMemberNotification(state, me.id, {
      title_vi: `Nạp Ví ROAR thành công +${totalCredit.toLocaleString('vi-VN')}₫!`,
      title_en: `ROAR Wallet Credited +${totalCredit.toLocaleString('en-US')} VND!`,
      message_vi: `Đã cộng ${totalCredit.toLocaleString('vi-VN')}₫ (+${bonusPct}% thưởng) vào Ví ROAR và +${bonusPoints} điểm thưởng (${refCode}).`,
      message_en: `Credited ${totalCredit.toLocaleString('en-US')} VND (+${bonusPct}% bonus) & +${bonusPoints} ROAR points (${refCode}).`,
      category: 'loyalty',
      link_url: '/account?tab=wallet',
    });
    writeState(state);
    return jsonResponse({
      ok: true,
      status: 'approved',
      approvalMode: 'auto',
      referenceCode: refCode,
      amountVnd: amount,
      bonusPct,
      bonusVnd: bonusAmount,
      totalCreditVnd: totalCredit,
      pointsDelta: bonusPoints,
      walletBalanceVnd: me.walletBalance,
      walletBalance: me.walletBalance,
      points: me.points,
      bonusAmount,
      bonusPoints,
      transaction: tx,
    });
  }

  // Daily Check-in 7-day Streak Game (Dynamic Admin Schedule Support)
  const resolveStaticCheckinSchedule = (): CheckinScheduleDay[] => {
    if (Array.isArray(state.checkinSchedule) && state.checkinSchedule.length === 7) {
      return state.checkinSchedule;
    }
    const rawSetting = (snap?.tables?.site_settings || []).find((s) => s.key === 'checkin_schedule_json')?.value;
    if (rawSetting) {
      try {
        const parsed = JSON.parse(rawSetting);
        if (Array.isArray(parsed) && parsed.length === 7) return parsed;
      } catch {
        // ignore
      }
    }
    return DEFAULT_CHECKIN_SCHEDULE;
  };

  const getVnDate = (offsetDays = 0) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(Date.now() + offsetDays * 86400000));

  if (pathname === '/api/checkin/status' && method === 'GET') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const schedule = resolveStaticCheckinSchedule();
    const today = getVnDate(0);
    const yesterday = getVnDate(-1);
    const rec = state.checkins[me.id] || { streak: 0, lastCheckinDate: '', history: [] };
    const checkedInToday = rec.lastCheckinDate === today;
    const effectiveStreak = rec.lastCheckinDate === today || rec.lastCheckinDate === yesterday ? rec.streak : 0;
    const nextCycleDay = (effectiveStreak % 7) + 1;
    return jsonResponse({
      today,
      checkedInToday,
      currentStreak: effectiveStreak,
      nextCycleDay,
      nextDay: checkedInToday ? effectiveStreak : nextCycleDay,
      totalCheckins: rec.history.length,
      schedule,
      history: rec.history.slice(0, 14),
      points: me.points ?? 0,
    });
  }

  if (pathname === '/api/checkin' && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const schedule = resolveStaticCheckinSchedule();
    const today = getVnDate(0);
    const yesterday = getVnDate(-1);
    const rec = state.checkins[me.id] || { streak: 0, lastCheckinDate: '', history: [] };
    if (rec.lastCheckinDate === today) {
      return jsonResponse({ error: 'Bạn đã điểm danh hôm nay rồi!' }, 400);
    }
    const newStreak = rec.lastCheckinDate === yesterday ? rec.streak + 1 : 1;
    const nextDay = ((newStreak - 1) % 7) + 1;
    const reward = schedule[nextDay - 1] || schedule[0];
    rec.streak = newStreak;
    rec.lastCheckinDate = today;
    rec.history.unshift({
      date: today,
      day: nextDay,
      points: reward.points,
      bonus_reward: reward.bonusVi,
    });
    state.checkins[me.id] = rec;
    me.points = (me.points ?? 0) + reward.points;
    appendPointsLedger(state, me, {
      source: 'daily_checkin',
      entry_type: 'earn',
      points: reward.points,
      description_vi: `Điểm danh hằng ngày — Ngày ${nextDay}/7 (${reward.bonusVi || 'Chuỗi ROAR'})`,
      description_en: `Daily Check-in — Day ${nextDay}/7 (${reward.bonusEn || 'ROAR Streak'})`,
    });
    pushMemberNotification(state, me.id, {
      title_vi: `Điểm danh ngày ${nextDay}/7 thành công (+${reward.points} điểm ROAR)!`,
      title_en: `Day ${nextDay}/7 Check-in Complete (+${reward.points} ROAR pts)!`,
      message_vi: `Bạn vừa nhận +${reward.points} điểm ROAR cho chuỗi điểm danh ngày ${nextDay}${reward.bonusVi ? ` · Quà mốc: ${reward.bonusVi}` : ''}.`,
      message_en: `You earned +${reward.points} ROAR points for Day ${nextDay} check-in${reward.bonusEn ? ` · ${reward.bonusEn}` : ''}.`,
      category: 'loyalty',
      link_url: '/account?tab=rewards',
    });
    syncStaticUserTier(state, me);
    writeState(state);
    return jsonResponse({
      ok: true,
      streakDay: nextDay,
      cycleDay: nextDay,
      pointsAwarded: reward.points,
      bonusVi: reward.bonusVi,
      bonusEn: reward.bonusEn,
      currentStreak: rec.streak,
      totalPoints: me.points,
      checkedInToday: true,
      schedule,
    });
  }

  // Interactive Mini-Games & Admin Gift Replacement Engine (Static Parity)
  const ensureStaticGamesSeeded = () => {
    const configs =
      Array.isArray(state.gameConfigs) && state.gameConfigs.length > 0
        ? state.gameConfigs
        : Array.isArray(snap?.tables?.game_configs) && snap.tables.game_configs.length > 0
        ? JSON.parse(JSON.stringify(snap.tables.game_configs))
        : JSON.parse(JSON.stringify(DEFAULT_GAME_CONFIGS));
    for (const defCfg of DEFAULT_GAME_CONFIGS) {
      if (!configs.some((c: any) => c.game_key === defCfg.game_key)) {
        configs.push(JSON.parse(JSON.stringify(defCfg)));
      }
    }
    state.gameConfigs = configs;

    const rewards =
      Array.isArray(state.gameRewards) && state.gameRewards.length > 0
        ? state.gameRewards
        : Array.isArray(snap?.tables?.game_rewards) && snap.tables.game_rewards.length > 0
        ? JSON.parse(JSON.stringify(snap.tables.game_rewards))
        : DEFAULT_GAME_REWARDS.map((r, i) => ({ ...r, id: i + 1 }));
    let maxId = rewards.reduce((m: number, r: any) => Math.max(m, Number(r.id || 0)), 0);
    for (const defCfg of DEFAULT_GAME_CONFIGS) {
      const defKey = defCfg.game_key;
      const existingForKey = rewards.filter((r: any) => r.game_key === defKey);
      const defaultsForKey = DEFAULT_GAME_REWARDS.filter((x) => x.game_key === defKey);
      if (existingForKey.length === 0) {
        for (const rw of defaultsForKey) {
          maxId += 1;
          rewards.push({ ...rw, id: maxId });
        }
      } else if (existingForKey.length < defaultsForKey.length) {
        const existingSlots = new Set(existingForKey.map((r: any) => Number(r.slot_order || 0)));
        for (const rw of defaultsForKey) {
          if (!existingSlots.has(Number(rw.slot_order || 0))) {
            maxId += 1;
            rewards.push({ ...rw, id: maxId });
          }
        }
      }
    }
    state.gameRewards = rewards;
    if (!Array.isArray(state.gamePlays)) state.gamePlays = [];
    if (!Array.isArray(state.gameClaims)) state.gameClaims = [];
    if (!Array.isArray(state.generatedPromos)) state.generatedPromos = [];
  };

  if (pathname === '/api/games' && method === 'GET') {
    ensureStaticGamesSeeded();
    const me = resolveTokenUser(headers, state);
    const today = new Date().toISOString().slice(0, 10);
    const playsTodayByGame: Record<string, number> = {};
    const remainingFreeToday: Record<string, number> = {};
    if (me) {
      for (const p of state.gamePlays || []) {
        if (p.user_id === me.id && p.play_date === today) {
          playsTodayByGame[p.game_key] = (playsTodayByGame[p.game_key] || 0) + 1;
        }
      }
    }
    const shareBonusToday = me ? getStaticDailyShareBonusCount(me.id, today) : 0;
    for (const cfg of state.gameConfigs || []) {
      remainingFreeToday[cfg.game_key] = Math.max(
        0,
        Number(cfg.daily_free_plays || 0) + shareBonusToday - (playsTodayByGame[cfg.game_key] || 0)
      );
    }
    const myClaims = me ? (state.gameClaims || []).filter((c) => c.user_id === me.id) : [];
    const recentWinners = (state.gameClaims || []).slice(0, 10).map((c: any) => ({
      id: c.id,
      game_key: c.game_key,
      display_name: c.user_name ? `${String(c.user_name).split(' ')[0]} ***` : 'ROAR Member',
      reward_type: c.reward_type,
      reward_label_vi: c.reward_label_vi,
      reward_label_en: c.reward_label_en,
      gift_product_name_vi: c.gift_product_name_vi,
      gift_product_name_en: c.gift_product_name_en,
      created_at: c.created_at,
    }));
    return jsonResponse({
      configs: state.gameConfigs,
      rewards: state.gameRewards,
      remainingFreeToday,
      playsTodayByGame,
      shareBonusToday,
      myClaims,
      userPoints: me ? { available: me.points ?? 120, pending: 0, redeemed: 0 } : null,
      recentWinners,
    });
  }

  if (pathname === '/api/games/play' && method === 'POST') {
    ensureStaticGamesSeeded();
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập để tham gia & nhận thưởng.' }, 401);
    const gameKey = String(body.gameKey || '').trim() as GameKey;
    const cfg = (state.gameConfigs || []).find((c) => c.game_key === gameKey);
    if (!cfg || !cfg.active) return jsonResponse({ error: 'Mini-game này hiện đang tạm khóa.' }, 400);

    const today = new Date().toISOString().slice(0, 10);
    const playsToday = (state.gamePlays || []).filter((p) => p.user_id === me.id && p.game_key === gameKey && p.play_date === today).length;
    const shareBonusToday = getStaticDailyShareBonusCount(me.id, today);
    const freeRemaining = Math.max(0, Number(cfg.daily_free_plays || 0) + shareBonusToday - playsToday);
    let usedPoints = 0;

    if (freeRemaining <= 0) {
      if (!body.useExtraPoints) {
        return jsonResponse({ error: 'Bạn đã hết lượt miễn phí hôm nay. Chọn Dùng điểm để chơi thêm!', outOfFreePlays: true }, 400);
      }
      const cost = Math.max(1, Number(cfg.extra_play_cost_points || 20));
      if ((me.points ?? 0) < cost) {
        return jsonResponse({ error: `Bạn cần ${cost} điểm để chơi thêm (hiện có ${me.points ?? 0} điểm).` }, 400);
      }
      me.points = (me.points ?? 0) - cost;
      usedPoints = cost;
      appendPointsLedger(state, me, {
        source: 'game_spend',
        entry_type: 'redeem',
        points: -cost,
        description_vi: `Đổi ${cost} điểm lấy thêm lượt chơi ${cfg.title_vi || gameKey}`,
        description_en: `Spent ${cost} pts for extra play on ${cfg.title_en || gameKey}`,
      });
    }

    const score = Math.max(0, Math.floor(Number(body.score || 0)));
    const minScoreReq = Number(cfg.min_score_to_win || 0);
    if (minScoreReq > 0 && score < minScoreReq) {
      state.gamePlays!.unshift({ id: Date.now(), user_id: me.id, game_key: gameKey, play_date: today, used_points: usedPoints, score });
      writeState(state);
      return jsonResponse({
        ok: true,
        won: false,
        score,
        minScoreRequired: Number(cfg.min_score_to_win || 0),
        remainingFreeToday: Math.max(0, Number(cfg.daily_free_plays || 0) - (playsToday + 1)),
        points: { available: me.points ?? 0, pending: 0, redeemed: 0 },
      });
    }

    const eligible = (state.gameRewards || []).filter(
      (r) => r.game_key === gameKey && r.active && (r.stock_total < 0 || r.stock_remaining > 0)
    );
    if (eligible.length === 0) return jsonResponse({ error: 'Kho quà của trò chơi đang cập nhật thêm.' }, 400);

    const totalWeight = eligible.reduce((sum, r) => sum + Math.max(1, Number(r.weight || 1)), 0);
    let roll = Math.random() * totalWeight;
    let wonReward = eligible[eligible.length - 1];
    for (const r of eligible) {
      roll -= Math.max(1, Number(r.weight || 1));
      if (roll <= 0) {
        wonReward = r;
        break;
      }
    }
    if (wonReward.stock_total >= 0) {
      wonReward.stock_remaining = Math.max(0, Number(wonReward.stock_remaining || 0) - 1);
    }

    const rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
    let promoCode = '';
    let claimCode = `PTS-${rnd}`;
    let status: 'active' | 'fulfilled' = 'active';
    const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 19).replace('T', ' ');
    const endDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

    if (wonReward.reward_type === 'points') {
      const wonPts = Number(wonReward.reward_value || 0);
      me.points = (me.points ?? 0) + wonPts;
      if (wonPts > 0) {
        appendPointsLedger(state, me, {
          source: 'game_reward',
          entry_type: 'earn',
          points: wonPts,
          description_vi: `Trúng thưởng ${wonPts} điểm từ Mini-Game: ${cfg.title_vi || gameKey} (${wonReward.label_vi})`,
          description_en: `Won ${wonPts} pts in Mini-Game: ${cfg.title_en || gameKey} (${wonReward.label_en})`,
        });
      }
      status = 'fulfilled';
    } else if (wonReward.reward_type !== 'product_gift') {
      promoCode = `ROAR-GM-${rnd}`;
      claimCode = promoCode;
      const discountType =
        wonReward.reward_type === 'voucher_percent'
          ? 'percent'
          : wonReward.reward_type === 'voucher_fixed'
            ? 'fixed'
            : 'free_shipping';
      state.generatedPromos!.unshift({
        id: Date.now(),
        code: promoCode,
        title_vi: `[Mini-Game] ${wonReward.label_vi}`,
        title_en: `[Mini-Game] ${wonReward.label_en}`,
        discount_type: discountType,
        discount_value: wonReward.reward_value,
        max_discount: wonReward.max_discount || 0,
        min_order_value: wonReward.min_order_value || 0,
        start_date: today,
        end_date: endDate,
        usage_limit: 1,
        used_count: 0,
        active: 1,
      });
    } else {
      claimCode = `GIFT-ROAR-${rnd}`;
    }

    const claim = {
      id: Date.now() + 1,
      user_id: me.id,
      user_name: me.fullName,
      user_email: me.email,
      member_code: me.memberCode,
      game_key: gameKey,
      reward_id: wonReward.id,
      claim_code: claimCode,
      reward_type: wonReward.reward_type,
      reward_label_vi: wonReward.label_vi,
      reward_label_en: wonReward.label_en,
      reward_value: wonReward.reward_value,
      promo_code: promoCode,
      gift_product_id: wonReward.gift_product_id,
      gift_product_slug: wonReward.gift_product_slug,
      gift_product_name_vi: wonReward.gift_product_name_vi,
      gift_product_name_en: wonReward.gift_product_name_en,
      gift_product_variant: wonReward.gift_product_variant,
      gift_image_key: wonReward.gift_image_key,
      status,
      expires_at: expiresAt,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    state.gameClaims!.unshift(claim);
    state.gamePlays!.unshift({ id: Date.now(), user_id: me.id, game_key: gameKey, play_date: today, used_points: usedPoints, score });
    if (wonReward.reward_type === 'points') {
      const wonPts = Number(wonReward.reward_value || 0);
      pushMemberNotification(state, me.id, {
        title_vi: `Thưởng Mini-Game ${cfg.title_vi || gameKey}: +${wonPts.toLocaleString('vi-VN')} điểm ROAR!`,
        title_en: `${cfg.title_en || gameKey} Reward: +${wonPts.toLocaleString('en-US')} ROAR pts!`,
        message_vi: `Chúc mừng bạn trúng "${wonReward.label_vi}" từ ${cfg.title_vi || gameKey}. Điểm đã được cộng ngay vào tài khoản!`,
        message_en: `You won "${wonReward.label_en}" in ${cfg.title_en || gameKey}. Points credited immediately!`,
        category: 'event',
        link_url: '/account?tab=rewards',
      });
    } else if (wonReward.reward_type === 'product_gift') {
      pushMemberNotification(state, me.id, {
        title_vi: `Trúng Quà Mini-Game: ${wonReward.gift_product_name_vi || wonReward.label_vi}!`,
        title_en: `Mini-Game Gift Won: ${wonReward.gift_product_name_en || wonReward.label_en}!`,
        message_vi: `Mã quà tặng ${claimCode} từ ${cfg.title_vi || gameKey} đã lưu trong tài khoản. Áp dụng tại Thanh toán để nhận quà kèm đơn!`,
        message_en: `Gift code ${claimCode} from ${cfg.title_en || gameKey} saved to your account. Apply at Checkout!`,
        category: 'promo',
        link_url: '/account?tab=vouchers',
      });
    } else {
      pushMemberNotification(state, me.id, {
        title_vi: `Trúng Voucher Mini-Game: ${wonReward.label_vi}!`,
        title_en: `Mini-Game Voucher Won: ${wonReward.label_en}!`,
        message_vi: `Mã ưu đãi ${promoCode} từ ${cfg.title_vi || gameKey} đã được lưu vào Ví Voucher thành viên.`,
        message_en: `Voucher ${promoCode} from ${cfg.title_en || gameKey} has been saved to your Voucher Wallet.`,
        category: 'promo',
        link_url: '/account?tab=vouchers',
      });
    }
    syncStaticUserTier(state, me);
    recordStaticWeeklyTournamentScore(me.id, me.fullName || 'ROAR Member', gameKey, score || 180);
    writeState(state);

    return jsonResponse({
      ok: true,
      won: true,
      score,
      usedPoints,
      reward: wonReward,
      claim,
      promoCode,
      remainingFreeToday: Math.max(0, Number(cfg.daily_free_plays || 0) - (playsToday + 1)),
      points: { available: me.points ?? 0, pending: 0, redeemed: 0 },
    });
  }

  if (pathname.startsWith('/api/admin/games')) {
    ensureStaticGamesSeeded();
    const admin = resolveTokenUser(headers, state);
    if (!admin || admin.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);

    if (pathname === '/api/admin/games/analytics' && method === 'GET') {
      const daysParam = searchParams.get('days') || '14';
      const days = daysParam === 'all' || daysParam === '0' ? 0 : Math.min(90, Math.max(7, Number(daysParam) || 14));
      const sinceDate =
        days > 0 ? new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10) : '1970-01-01';
      const plays = (state.gamePlays || []).filter((p: any) => String(p.play_date || '') >= sinceDate);
      const claims = (state.gameClaims || []).filter((c: any) => String(c.created_at || '').slice(0, 10) >= sinceDate);
      const isConverted = (c: any) =>
        c.status === 'redeemed' || (c.status === 'fulfilled' && c.reward_type !== 'points') || Boolean(c.redeemed_order_id);
      const getOrderTotal = (c: any) => {
        const ord = (state.orders || []).find(
          (o: any) =>
            o.id === c.redeemed_order_id ||
            (c.claim_code && String(o.voucher_code || '').toUpperCase() === String(c.claim_code).toUpperCase())
        );
        return ord && ord.order_status !== 'Cancelled' ? Number(ord.total || 0) : 0;
      };
      const redeemable = claims.filter((c: any) => c.reward_type !== 'points');
      const converted = redeemable.filter(isConverted);
      const totalPlays = plays.length;
      const totalWins = claims.length;
      const totalPointsSpent = plays.reduce((acc: number, p: any) => acc + Number(p.used_points || 0), 0);
      const attributedRevenueVnd = converted.reduce((acc: number, c: any) => acc + getOrderTotal(c), 0);

      const byGame = (state.gameConfigs || []).map((cfg: any) => {
        const gp = plays.filter((p: any) => p.game_key === cfg.game_key);
        const gc = claims.filter((c: any) => c.game_key === cfg.game_key);
        const gRed = gc.filter((c: any) => c.reward_type !== 'points');
        const gConv = gRed.filter(isConverted);
        return {
          game_key: cfg.game_key,
          title_vi: cfg.title_vi,
          title_en: cfg.title_en,
          plays: gp.length,
          uniquePlayers: new Set(gp.map((p: any) => p.user_id)).size,
          wins: gc.length,
          winRatePct: gp.length > 0 ? Math.round((gc.length / gp.length) * 1000) / 10 : 0,
          pointsSpent: gp.reduce((acc: number, p: any) => acc + Number(p.used_points || 0), 0),
          redeemableClaims: gRed.length,
          redeemedOrders: gConv.length,
          conversionRatePct: gRed.length > 0 ? Math.round((gConv.length / gRed.length) * 1000) / 10 : 0,
          attributedRevenueVnd: gConv.reduce((acc: number, c: any) => acc + getOrderTotal(c), 0),
        };
      });

      const winDays = days > 0 ? days : 30;
      const dailyMap = new Map<string, { plays: number; wins: number; conversions: number }>();
      for (let i = winDays - 1; i >= 0; i--) {
        const dStr = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
        dailyMap.set(dStr, { plays: 0, wins: 0, conversions: 0 });
      }
      for (const p of plays) {
        const cur = dailyMap.get(String(p.play_date || '').slice(0, 10));
        if (cur) cur.plays += 1;
      }
      for (const c of claims) {
        const cur = dailyMap.get(String(c.created_at || '').slice(0, 10));
        if (cur) cur.wins += 1;
        if (isConverted(c)) {
          const cCur = dailyMap.get(String(c.redeemed_at || c.created_at || '').slice(0, 10));
          if (cCur) cCur.conversions += 1;
        }
      }
      const dailySeries = Array.from(dailyMap.entries()).map(([date, v]) => ({
        date,
        label: date.slice(5),
        plays: v.plays,
        wins: v.wins,
        conversions: v.conversions,
      }));
      const byRewardType = [
        { type: 'points', label: 'Điểm ROAR' },
        { type: 'voucher_percent', label: 'Voucher %' },
        { type: 'voucher_fixed', label: 'Voucher Tiền' },
        { type: 'free_shipping', label: 'Freeship' },
        { type: 'product_gift', label: 'Quà Sản Phẩm' },
      ].map((rt) => {
        const rows = claims.filter((c: any) => c.reward_type === rt.type);
        const red = rows.filter((c: any) => (rt.type === 'points' ? c.status === 'fulfilled' : isConverted(c))).length;
        return {
          reward_type: rt.type,
          label: rt.label,
          issued: rows.length,
          redeemed: red,
          conversionPct: rows.length > 0 ? Math.round((red / rows.length) * 1000) / 10 : 0,
        };
      });

      return jsonResponse({
        days,
        summary: {
          totalPlays,
          uniquePlayers: new Set(plays.map((p: any) => p.user_id)).size,
          totalWins,
          winRatePct: totalPlays > 0 ? Math.round((totalWins / totalPlays) * 1000) / 10 : 0,
          totalPointsSpent,
          totalRedeemableClaims: redeemable.length,
          totalRedeemedOrders: converted.length,
          conversionRatePct: redeemable.length > 0 ? Math.round((converted.length / redeemable.length) * 1000) / 10 : 0,
          attributedRevenueVnd,
          totalCheckins: Object.values(state.checkins || {}).reduce(
            (acc: number, rec: any) =>
              acc +
              (Array.isArray(rec?.history)
                ? rec.history.filter((h: any) => String(h?.date || h?.checkin_date || '') >= sinceDate).length
                : 0),
            0
          ),
        },
        byGame,
        dailySeries,
        byRewardType,
      });
    }

    if (pathname === '/api/admin/games' && method === 'GET') {
      return jsonResponse({
        configs: state.gameConfigs,
        rewards: state.gameRewards,
        claims: state.gameClaims,
        checkinSchedule: resolveStaticCheckinSchedule(),
      });
    }
    const cfgMatch = pathname.match(/^\/api\/admin\/games\/configs\/([^/]+)$/);
    if (cfgMatch && method === 'PATCH') {
      const gk = cfgMatch[1];
      const idx = (state.gameConfigs || []).findIndex((c) => c.game_key === gk);
      if (idx === -1) return jsonResponse({ error: 'Not found' }, 404);
      state.gameConfigs![idx] = { ...state.gameConfigs![idx], ...body };
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (pathname === '/api/admin/games/rewards' && method === 'POST') {
      const nextId = Math.max(100, ...(state.gameRewards || []).map((r) => Number(r.id || 0))) + 1;
      state.gameRewards!.push({
        ...body,
        id: nextId,
        active: body.active !== undefined ? (body.active ? 1 : 0) : 1,
      });
      writeState(state);
      return jsonResponse({ ok: true, id: nextId }, 201);
    }
    const rwMatch = pathname.match(/^\/api\/admin\/games\/rewards\/(\d+)$/);
    if (rwMatch) {
      const rwId = Number(rwMatch[1]);
      const idx = (state.gameRewards || []).findIndex((r) => r.id === rwId);
      if (idx === -1) return jsonResponse({ error: 'Not found' }, 404);
      if (method === 'PUT') {
        state.gameRewards![idx] = { ...state.gameRewards![idx], ...body, id: rwId };
        writeState(state);
        return jsonResponse({ ok: true });
      }
      if (method === 'DELETE') {
        state.gameRewards!.splice(idx, 1);
        writeState(state);
        return jsonResponse({ ok: true });
      }
    }
    const clMatch = pathname.match(/^\/api\/admin\/games\/claims\/(\d+)$/);
    if (clMatch && method === 'PATCH') {
      const clId = Number(clMatch[1]);
      const idx = (state.gameClaims || []).findIndex((c) => c.id === clId);
      if (idx === -1) return jsonResponse({ error: 'Not found' }, 404);
      state.gameClaims![idx] = { ...state.gameClaims![idx], ...body };
      writeState(state);
      return jsonResponse({ ok: true });
    }
    if (pathname === '/api/admin/games/checkin-schedule' && method === 'PUT') {
      if (Array.isArray(body.schedule) && body.schedule.length === 7) {
        state.checkinSchedule = body.schedule;
        writeState(state);
        return jsonResponse({ ok: true, schedule: state.checkinSchedule });
      }
      return jsonResponse({ error: 'Invalid schedule' }, 400);
    }
  }

  // Product Customer Reviews (Static Vercel Persistence)
  const reviewMatch = pathname.match(/^\/api\/products\/([^/]+)\/reviews$/);
  if (reviewMatch && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập để gửi đánh giá.' }, 401);
    const slug = decodeURIComponent(reviewMatch[1]);
    const r = Number(body.rating);
    const comment = String(body.comment || '').trim();
    if (!Number.isInteger(r) || r < 1 || r > 5 || comment.length < 5) {
      return jsonResponse({ error: 'Vui lòng chọn sao (1–5) và nhập nhận xét tối thiểu 5 ký tự.' }, 400);
    }
    const snap = await loadStaticSnapshot();
    const matchedProduct = (snap?.tables?.products || []).find((p: any) => p.slug === slug);
    const reviewsMap = state.productReviews || {};
    const existingList = Array.isArray(reviewsMap[slug]) ? reviewsMap[slug] : [];
    const hasPurchased = state.orders.some(
      (o) =>
        (o.user_id === me.id || String(o.customer_email || '').toLowerCase() === me.email.toLowerCase()) &&
        o.order_status === 'Completed' &&
        Array.isArray(o.items) &&
        o.items.some(
          (it: any) =>
            (matchedProduct && (it.product_id === matchedProduct.id || it.sku === matchedProduct.sku)) ||
            String(it.product_slug || '').toLowerCase() === slug.toLowerCase()
        )
    );
    const entry = {
      id: Date.now(),
      product_slug: slug,
      user_id: me.id,
      author_name: me.fullName,
      rating: r,
      comment,
      verified_purchase: hasPurchased ? 1 : 0,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    reviewsMap[slug] = [entry, ...existingList];
    state.productReviews = reviewsMap;
    writeState(state);
    return jsonResponse({ ok: true, review: entry }, 201);
  }

  // Smart Combos & Admin Storefront Combo Manager (Full Production Parity)
  const mapStaticCombo = (r: any) => ({
    ...r,
    id: Number(r.id || 0),
    active: r.active === 0 || r.active === false ? 0 : 1,
    is_featured: r.is_featured === 0 || r.is_featured === false ? 0 : 1,
    discount_pct: Number(r.discount_pct ?? 12),
    sort_order: Number(r.sort_order ?? 10),
    productSlugs: Array.isArray(r.productSlugs)
      ? r.productSlugs.map(String)
      : (() => {
          try {
            const parsed = JSON.parse(r.product_slugs_json || '[]');
            return Array.isArray(parsed) ? parsed.map(String) : [];
          } catch {
            return [];
          }
        })(),
  });

  const ensureStaticCombos = () => {
    if (!Array.isArray(state.combos) || state.combos.length === 0) {
      const fromSnap = Array.isArray(snap?.tables?.combos) ? snap.tables.combos : [];
      if (fromSnap.length > 0) {
        state.combos = fromSnap.map(mapStaticCombo);
        writeState(state);
      } else {
        state.combos = [
          {
            id: 1,
            slug: 'combo-morning',
            title_vi: 'Combo Sáng Bản Lĩnh',
            title_en: 'Bold Morning Ritual Duo',
            desc_vi: 'Rang xay Phin đậm đà + Hòa tan Gold tiện lợi cho cả ngày năng lượng.',
            desc_en: 'Traditional Phin roast paired with Gold Freeze-Dried Instant.',
            badge_text: 'ROARCOMBO12 · -12%',
            discount_pct: 12,
            promo_code: 'ROARCOMBO12',
            product_slugs_json: JSON.stringify(['roar-phin-heritage', 'instant-gold-collection']),
            productSlugs: ['roar-phin-heritage', 'instant-gold-collection'],
            season_tag: 'all',
            starts_at: '',
            ends_at: '',
            gift_note_vi: '',
            gift_note_en: '',
            active: 1,
            is_featured: 1,
            sort_order: 1,
            updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
          },
          {
            id: 2,
            slug: 'combo-chill',
            title_vi: 'Combo Chill Cuối Tuần',
            title_en: 'Weekend Slow Chill Set',
            desc_vi: 'Espresso Gold pha máy chuẩn quán kết hợp Arabica Selection cân bằng.',
            desc_en: 'Artisan Espresso Gold paired with aromatic Arabica balance.',
            badge_text: 'ROARCOMBO12 · -12%',
            discount_pct: 12,
            promo_code: 'ROARCOMBO12',
            product_slugs_json: JSON.stringify(['roar-espresso-gold', 'arabica-selection']),
            productSlugs: ['roar-espresso-gold', 'arabica-selection'],
            season_tag: 'all',
            starts_at: '',
            ends_at: '',
            gift_note_vi: '',
            gift_note_en: '',
            active: 1,
            is_featured: 1,
            sort_order: 2,
            updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
          },
          {
            id: 3,
            slug: 'combo-highland',
            title_vi: 'Combo Quà Cao Nguyên',
            title_en: 'Highland Reserve Gift Set',
            desc_vi: 'Bộ đôi Signature Reserve & Tiêu đen Cối xay Tây Nguyên biếu tặng chuẩn sang.',
            desc_en: 'Signature Highland Reserve & Black Pepper Grinder ready for gifting.',
            badge_text: 'ROARCOMBO12 · -12%',
            discount_pct: 12,
            promo_code: 'ROARCOMBO12',
            product_slugs_json: JSON.stringify(['signature-reserve', 'tieu-den-hat-coi-xay-70g']),
            productSlugs: ['signature-reserve', 'tieu-den-hat-coi-xay-70g'],
            season_tag: 'winter_festive',
            starts_at: '',
            ends_at: '',
            gift_note_vi: 'Tặng kèm túi giấy ROAR cao cấp & thiệp lời chúc',
            gift_note_en: 'Includes ROAR gift bag & greeting card',
            active: 1,
            is_featured: 1,
            sort_order: 3,
            updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
          },
        ];
        writeState(state);
      }
    }
    return state.combos.map(mapStaticCombo);
  };

  if (pathname === '/api/combos' && method === 'GET') {
    const combos = ensureStaticCombos()
      .filter((r: any) => r.active === 1)
      .sort((a: any, b: any) => (b.is_featured - a.is_featured) || (a.sort_order - b.sort_order) || (a.id - b.id));
    return jsonResponse({ combos });
  }

  if (pathname === '/api/admin/combos' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const combos = ensureStaticCombos().sort((a: any, b: any) => (a.sort_order - b.sort_order) || (b.id - a.id));
    return jsonResponse({ combos });
  }

  if (pathname === '/api/admin/combos' && method === 'POST') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const list = ensureStaticCombos();
    const titleVi = String(body.title_vi || '').trim();
    const titleEn = String(body.title_en || '').trim();
    const productSlugs = Array.isArray(body.productSlugs) ? body.productSlugs.map(String).filter(Boolean).slice(0, 6) : [];
    if (!titleVi || !titleEn || productSlugs.length === 0) {
      return jsonResponse({ error: 'Vui lòng nhập tên Combo song ngữ và chọn ít nhất 1 sản phẩm.' }, 400);
    }
    const baseSlug = String(body.slug || titleEn || titleVi)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `combo-${Date.now()}`;
    const slug = list.some((c: any) => c.slug === baseSlug) ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;
    const nextId = Math.max(10, ...list.map((c: any) => Number(c.id || 0))) + 1;
    const nowIso = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const created = {
      id: nextId,
      slug,
      title_vi: titleVi,
      title_en: titleEn,
      desc_vi: String(body.desc_vi || '').trim(),
      desc_en: String(body.desc_en || '').trim(),
      badge_text: String(body.badge_text || `${body.promo_code || 'ROARCOMBO12'} · -${body.discount_pct ?? 12}%`).trim(),
      discount_pct: Math.max(0, Math.min(50, Math.round(Number(body.discount_pct ?? 12)))),
      promo_code: String(body.promo_code || 'ROARCOMBO12').trim().toUpperCase(),
      product_slugs_json: JSON.stringify(productSlugs),
      productSlugs,
      season_tag: String(body.season_tag || 'all').trim(),
      starts_at: String(body.starts_at || '').trim(),
      ends_at: String(body.ends_at || '').trim(),
      gift_note_vi: String(body.gift_note_vi || '').trim(),
      gift_note_en: String(body.gift_note_en || '').trim(),
      active: body.active === false || body.active === 0 ? 0 : 1,
      is_featured: body.is_featured === false || body.is_featured === 0 ? 0 : 1,
      sort_order: Math.max(0, Math.round(Number(body.sort_order ?? list.length + 1))),
      created_at: nowIso,
      updated_at: nowIso,
    };
    state.combos = [...list, created];
    writeState(state);
    return jsonResponse({ ok: true, combo: mapStaticCombo(created) }, 201);
  }

  const adminComboIdMatch = pathname.match(/^\/api\/admin\/combos\/(\d+)$/);
  if (adminComboIdMatch && method === 'PATCH') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const id = Number(adminComboIdMatch[1]);
    const list = ensureStaticCombos();
    const idx = list.findIndex((c: any) => Number(c.id) === id);
    if (idx < 0) return jsonResponse({ error: 'Không tìm thấy bộ Combo.' }, 404);
    const prev = list[idx];
    const nextSlugs = Array.isArray(body.productSlugs)
      ? body.productSlugs.map(String).filter(Boolean).slice(0, 6)
      : prev.productSlugs;
    const updated = {
      ...prev,
      slug: body.slug !== undefined ? String(body.slug).trim() || prev.slug : prev.slug,
      title_vi: body.title_vi !== undefined ? String(body.title_vi).trim() : prev.title_vi,
      title_en: body.title_en !== undefined ? String(body.title_en).trim() : prev.title_en,
      desc_vi: body.desc_vi !== undefined ? String(body.desc_vi).trim() : prev.desc_vi,
      desc_en: body.desc_en !== undefined ? String(body.desc_en).trim() : prev.desc_en,
      badge_text: body.badge_text !== undefined ? String(body.badge_text).trim() : prev.badge_text,
      discount_pct: body.discount_pct !== undefined ? Math.max(0, Math.min(50, Math.round(Number(body.discount_pct)))) : prev.discount_pct,
      promo_code: body.promo_code !== undefined ? String(body.promo_code).trim().toUpperCase() : prev.promo_code,
      product_slugs_json: JSON.stringify(nextSlugs),
      productSlugs: nextSlugs,
      season_tag: body.season_tag !== undefined ? String(body.season_tag).trim() : prev.season_tag,
      starts_at: body.starts_at !== undefined ? String(body.starts_at).trim() : prev.starts_at,
      ends_at: body.ends_at !== undefined ? String(body.ends_at).trim() : prev.ends_at,
      gift_note_vi: body.gift_note_vi !== undefined ? String(body.gift_note_vi).trim() : prev.gift_note_vi,
      gift_note_en: body.gift_note_en !== undefined ? String(body.gift_note_en).trim() : prev.gift_note_en,
      active: body.active !== undefined ? (body.active === false || body.active === 0 ? 0 : 1) : prev.active,
      is_featured: body.is_featured !== undefined ? (body.is_featured === false || body.is_featured === 0 ? 0 : 1) : prev.is_featured,
      sort_order: body.sort_order !== undefined ? Math.max(0, Math.round(Number(body.sort_order))) : prev.sort_order,
      updated_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    list[idx] = updated;
    state.combos = list;
    writeState(state);
    return jsonResponse({ ok: true, combo: mapStaticCombo(updated) });
  }

  if (adminComboIdMatch && method === 'DELETE') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const id = Number(adminComboIdMatch[1]);
    const list = ensureStaticCombos();
    state.combos = list.filter((c: any) => Number(c.id) !== id);
    writeState(state);
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/admin/notifications/broadcast' && method === 'POST') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const targets = state.users.filter((u) => u.role !== 'admin');
    const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const list = Array.isArray(state.userNotifications) ? state.userNotifications : [];
    for (const u of targets) {
      list.unshift({
        id: Date.now() + Math.floor(Math.random() * 100000),
        user_id: u.id,
        title_vi: String(body.titleVi || 'Thông báo ưu đãi ROAR COFFEE'),
        title_en: String(body.titleEn || 'ROAR COFFEE Promotion'),
        message_vi: String(body.messageVi || ''),
        message_en: String(body.messageEn || ''),
        category: String(body.category || 'promo'),
        link_url: String(body.linkUrl || '/promotions'),
        is_read: 0,
        created_at: nowStr,
      });
    }
    state.userNotifications = list.slice(0, 300);
    writeState(state);
    return jsonResponse({ ok: true, sentCount: targets.length });
  }

  // Roast Batch Traceability Lookup (Static Snapshot Parity)
  const enrichBatch = (row: any) => {
    if (!row) return null;
    const roastDateMs = new Date(`${row.roast_date}T00:00:00Z`).getTime();
    const ageDays = Number.isFinite(roastDateMs)
      ? Math.max(0, Math.floor((Date.now() - roastDateMs) / 86400000))
      : 5;
    const bestFrom = Number(row.best_from_day || 4);
    const bestTo = Number(row.best_to_day || 45);
    let freshnessStatus: 'degassing' | 'peak' | 'good' | 'aged' = 'peak';
    if (ageDays < bestFrom) freshnessStatus = 'degassing';
    else if (ageDays <= bestTo) freshnessStatus = 'peak';
    else if (ageDays <= bestTo + 30) freshnessStatus = 'good';
    else freshnessStatus = 'aged';
    let roastCurve: any[] = [];
    try {
      roastCurve = JSON.parse(row.roast_curve_json || '[]');
    } catch {
      roastCurve = [];
    }
    return { ...row, ageDays, freshnessStatus, roastCurve };
  };
  if (pathname === '/api/roast-batches' && method === 'GET') {
    const rows = (snap?.tables?.roast_batches || []).filter((r: any) => r.active !== 0);
    return jsonResponse({ batches: rows.map(enrichBatch) });
  }
  const batchByProdMatch = pathname.match(/^\/api\/roast-batches\/by-product\/([^/]+)$/);
  if (batchByProdMatch && method === 'GET') {
    const slug = decodeURIComponent(batchByProdMatch[1]);
    const row = (snap?.tables?.roast_batches || []).find((r: any) => r.product_slug === slug && r.active !== 0);
    return jsonResponse({ batch: enrichBatch(row) });
  }
  const batchCodeMatch = pathname.match(/^\/api\/roast-batches\/([^/]+)$/);
  if (batchCodeMatch && method === 'GET') {
    const q = decodeURIComponent(batchCodeMatch[1]).trim().toUpperCase();
    const row = (snap?.tables?.roast_batches || []).find(
      (r: any) => String(r.batch_code || '').toUpperCase() === q || String(r.product_slug || '').toUpperCase() === q
    );
    if (!row) return jsonResponse({ error: 'Không tìm thấy mã lô rang này trong hệ thống ROAR COFFEE.' }, 404);
    return jsonResponse({ batch: enrichBatch(row) });
  }

  // Coffee Subscriptions (Static localStorage Parity)
  if (pathname === '/api/subscriptions' && method === 'GET') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const list = (state.subscriptions || []).filter((s: any) => s.user_id === u.id);
    return jsonResponse({ subscriptions: list });
  }
  if (pathname === '/api/subscriptions' && method === 'POST') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Vui lòng đăng nhập để đăng ký gói giao định kỳ.' }, 401);
    const prod = (snap?.tables?.products || []).find((p: any) => p.slug === body.productSlug || p.id === Number(body.productId));
    const discountPct = Number(body.frequencyDays) <= 14 ? 15 : Number(body.frequencyDays) <= 30 ? 12 : 10;
    const basePrice = Number(body.unitPriceVnd || prod?.price_vnd || 195000);
    const nextDelivery = new Date(Date.now() + Number(body.frequencyDays || 30) * 86400000).toISOString().slice(0, 10);
    const created = {
      id: Date.now(),
      user_id: u.id,
      product_id: prod?.id || 1,
      product_slug: prod?.slug || String(body.productSlug || 'robusta-house-blend'),
      product_name_vi: prod?.name_vi || String(body.productNameVi || 'ROAR Coffee Subscription'),
      product_name_en: prod?.name_en || String(body.productNameEn || 'ROAR Coffee Subscription'),
      image_key: prod?.image_key || 'product_robusta_house',
      variant_label: String(body.variantLabel || '250g · Whole Bean'),
      grind_preference: String(body.grindPreference || 'Whole Bean'),
      quantity: Math.max(1, Number(body.quantity || 1)),
      frequency_days: Number(body.frequencyDays || 30),
      discount_pct: discountPct,
      unit_price_vnd: Math.round(basePrice * (1 - discountPct / 100)),
      shipping_address: String(body.shippingAddress || ''),
      status: 'active',
      next_delivery_date: nextDelivery,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    state.subscriptions = [created, ...(state.subscriptions || [])];
    u.points = (u.points ?? 50) + 25;
    appendPointsLedger(state, u, {
      source: 'order_cashback',
      entry_type: 'earn',
      points: 25,
      description_vi: `Thưởng +25 điểm kích hoạt Gói Giao Định Kỳ (${created.product_name_vi})`,
      description_en: `+25 pts for activating Coffee Subscription (${created.product_name_en})`,
    });
    pushMemberNotification(state, u.id, {
      title_vi: `Kích hoạt Gói Giao Định Kỳ -${discountPct}% (+25 điểm)!`,
      title_en: `Coffee Subscription (-${discountPct}%) Activated (+25 pts)!`,
      message_vi: `Gói ${created.product_name_vi} (${created.quantity} gói · chu kỳ ${created.frequency_days} ngày) đã sẵn sàng, giao kỳ đầu ${nextDelivery} kèm Freeship & +25 điểm.`,
      message_en: `${created.product_name_en} (${created.quantity}× every ${created.frequency_days} days) active. First delivery ${nextDelivery} with Free Shipping & +25 pts.`,
      category: 'order',
      link_url: '/account?tab=dashboard',
    });
    syncStaticUserTier(state, u);
    writeState(state);
    const subCloudId = await pushCloudSubscription({
      memberCode: u.memberCode,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      productSlug: created.product_slug,
      productName: created.product_name_vi,
      variantLabel: created.variant_label,
      quantity: created.quantity,
      frequencyDays: created.frequency_days,
      unitPriceVnd: created.unit_price_vnd,
      shippingAddress: created.shipping_address,
      nextDeliveryDate: created.next_delivery_date,
    });
    return jsonResponse({ ok: true, cloudSynced: Boolean(subCloudId), subscription: created, bonusPoints: 25 }, 201);
  }
  const subPatchMatch = pathname.match(/^\/api\/subscriptions\/(\d+)$/);
  if (subPatchMatch && method === 'PATCH') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const subId = Number(subPatchMatch[1]);
    const idx = (state.subscriptions || []).findIndex((s: any) => s.id === subId && s.user_id === u.id);
    if (idx === -1) return jsonResponse({ error: 'Not found' }, 404);
    const existing = state.subscriptions![idx];
    const next = { ...existing };
    if (body.status && ['active', 'paused', 'cancelled'].includes(String(body.status))) {
      next.status = String(body.status);
    }
    if (body.grindType) next.grind_type = String(body.grindType);
    if (body.grindPreference) next.grind_type = String(body.grindPreference);
    if (body.quantity) next.quantity = Math.max(1, Math.min(20, Number(body.quantity)));
    if (body.frequencyDays && [14, 30, 45].includes(Number(body.frequencyDays))) {
      next.frequency_days = Number(body.frequencyDays);
      next.discount_pct = next.frequency_days <= 14 ? 15 : next.frequency_days <= 30 ? 12 : 10;
    }
    if (body.productSlug) {
      const prod = (snap?.tables?.products || []).find((p: any) => p.slug === String(body.productSlug));
      if (prod) {
        next.product_id = prod.id;
        next.product_slug = prod.slug;
        next.product_name_vi = prod.name_vi;
        next.product_name_en = prod.name_en;
        next.unit_price_vnd = Number(prod.price_vnd || next.unit_price_vnd);
      }
    }
    if (body.variantLabel) next.variant_label = String(body.variantLabel);
    if (body.nextDeliveryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.nextDeliveryDate))) {
      next.next_delivery_date = String(body.nextDeliveryDate);
    }
    if (body.action === 'skip_cycle' || body.action === 'skip') {
      const base = new Date(next.next_delivery_date || Date.now());
      base.setDate(base.getDate() + Number(next.frequency_days || 30));
      next.next_delivery_date = base.toISOString().slice(0, 10);
    } else if (body.action === 'deliver_now') {
      const d = new Date();
      d.setDate(d.getDate() + Number(next.frequency_days || 30));
      next.next_delivery_date = d.toISOString().slice(0, 10);
      next.total_deliveries = Number(next.total_deliveries || 0) + 1;
    }
    state.subscriptions![idx] = next;
    pushMemberNotification(state, u.id, {
      title_vi: `Cập nhật Gói Giao Định Kỳ: ${next.product_name_vi}`,
      title_en: `Subscription Updated: ${next.product_name_en}`,
      message_vi: `Trạng thái gói định kỳ đã cập nhật (${next.status}).`,
      message_en: `Your coffee subscription status has been updated (${next.status}).`,
      category: 'order',
      link_url: '/account?tab=subscriptions',
    });
    writeState(state);
    return jsonResponse({ ok: true, subscription: next });
  }

  // Referral Hub & Validation (Static Parity)
  const refValMatch = pathname.match(/^\/api\/referrals\/validate\/([^/]+)$/);
  if (refValMatch && method === 'GET') {
    const code = decodeURIComponent(refValMatch[1]).trim().toUpperCase();
    const matched = state.users.find(
      (u) =>
        u.memberCode.toUpperCase() === code ||
        String((u as any).referralCode || '').toUpperCase() === code
    );
    if (!matched) return jsonResponse({ valid: false }, 404);
    return jsonResponse({
      valid: true,
      referralCode: (matched as any).referralCode || matched.memberCode,
      referrerName: matched.fullName,
      discountVnd: 50000,
      voucherCode: 'ROARREF50K',
    });
  }
  if (pathname === '/api/account/referral' && method === 'GET') {
    const u = resolveTokenUser(headers, state);
    if (!u) return jsonResponse({ error: 'Unauthorized' }, 401);
    const code = u.memberCode || `ROAR-${u.id}`;
    const policy = getReferralPolicy(state);
    const allRefs = state.referrals || [];
    const f1Links = allRefs.filter((r) => r.referrer_user_id === u.id);
    const f1UserIds = new Set(f1Links.map((r) => r.referee_user_id));
    const f2Links = allRefs.filter(
      (r) => r.parent_f2_user_id === u.id || f1UserIds.has(r.referrer_user_id)
    );
    const activeF1Count = f1Links.filter((r) => r.orders_count > 0 || r.status === 'rewarded' || r.status === 'active').length;
    const f2Rank = calculateF2CommissionRate(activeF1Count, u.tier, policy);
    const cashbackPct = calculateMembershipCashbackRate(u.tier, policy);

    const totalF1Points = f1Links.reduce((s, r) => s + Number(r.f1_commission_points || 0), 0);
    const totalF2Points = f2Links.reduce((s, r) => s + Number(r.f2_commission_points || 0), 0);
    const totalEarnedVnd = (totalF1Points + totalF2Points) * (policy.vndPerPoint || 100);

    return jsonResponse({
      referralCode: code,
      sharePath: `/account?ref=${encodeURIComponent(code)}`,
      rewardPerOrderVnd: 50000,
      friendDiscountVnd: 50000,
      totalInvited: f1Links.length,
      totalF1Invited: f1Links.length,
      activeF1Count,
      totalF2Invited: f2Links.length,
      rewardedCount: f1Links.filter((r) => r.status === 'rewarded').length,
      totalF1Points,
      totalF2Points,
      totalCommissionPoints: totalF1Points + totalF2Points,
      totalEarnedVnd,
      cashbackPct,
      f2Level: f2Rank,
      policy,
      referrals: f1Links,
      f1Referrals: f1Links,
      f2Referrals: f2Links,
    });
  }

  // Admin 2-Tier Referral Management, Policy & Multi-Source Points Ledger
  if (pathname === '/api/admin/referrals' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const allRefs = state.referrals || [];
    const policy = getReferralPolicy(state);
    const totalF1Points = allRefs.reduce((s, r) => s + Number(r.f1_commission_points || 0), 0);
    const totalF2Points = allRefs.reduce((s, r) => s + Number(r.f2_commission_points || 0), 0);
    const totalReferralGmv = allRefs.reduce((s, r) => s + Number(r.total_spend_vnd || 0), 0);
    const uniqueReferrers = new Set(allRefs.map((r) => r.referrer_user_id)).size;
    return jsonResponse({
      referrals: allRefs,
      policy,
      stats: {
        totalLinks: allRefs.length,
        f2ChainLinks: allRefs.filter((r) => Boolean(r.parent_f2_user_id)).length,
        rewardedLinks: allRefs.filter((r) => r.status === 'rewarded').length,
        flaggedLinks: allRefs.filter((r) => r.status === 'flagged').length,
        uniqueReferrers,
        totalF1Points,
        totalF2Points,
        totalReferralGmv,
      },
    });
  }

  const adminRefIdMatch = pathname.match(/^\/api\/admin\/referrals\/(\d+)$/);
  if (adminRefIdMatch && method === 'PATCH') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const id = Number(adminRefIdMatch[1]);
    const item = (state.referrals || []).find((r) => r.id === id);
    if (!item) return jsonResponse({ error: 'Not found' }, 404);
    if (body.status && ['registered', 'active', 'rewarded', 'flagged'].includes(String(body.status))) {
      item.status = body.status;
    }
    writeState(state);
    return jsonResponse({ ok: true, referral: item });
  }

  if (pathname === '/api/admin/referral-policy' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    return jsonResponse({ policy: getReferralPolicy(state) });
  }

  if (pathname === '/api/admin/referral-policy' && method === 'PATCH') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const cur = getReferralPolicy(state);
    state.referralPolicy = {
      ...cur,
      ...body,
      f1Brackets: { ...cur.f1Brackets, ...(body.f1Brackets || {}) },
      f2Brackets: { ...cur.f2Brackets, ...(body.f2Brackets || {}) },
      membershipCashback: Array.isArray(body.membershipCashback) ? body.membershipCashback : cur.membershipCashback,
    };
    writeState(state);
    return jsonResponse({ ok: true, policy: state.referralPolicy });
  }

  if (pathname === '/api/admin/points-ledger' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const sourceFilter = (searchParams.get('source') || '').trim();
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    let list = [...(state.pointsLedger || [])];
    if (sourceFilter && sourceFilter !== 'all') {
      list = list.filter((l) => l.source === sourceFilter);
    }
    if (q) {
      list = list.filter((l) =>
        `${l.user_name} ${l.user_email} ${l.member_code} ${l.order_number || ''} ${l.description_vi} ${l.related_member_name || ''}`
          .toLowerCase()
          .includes(q)
      );
    }
    const all = state.pointsLedger || [];
    const totalEarned = all.filter((l) => l.points > 0).reduce((s, l) => s + l.points, 0);
    const totalRedeemed = all.filter((l) => l.points < 0).reduce((s, l) => s + Math.abs(l.points), 0);
    const totalF1F2 = all
      .filter((l) => l.source === 'referral_f1' || l.source === 'referral_f2' || l.source === 'referral_signup')
      .reduce((s, l) => s + l.points, 0);
    const totalGamesAndCheckin = all
      .filter((l) => l.source === 'game_reward' || l.source === 'daily_checkin')
      .reduce((s, l) => s + l.points, 0);
    const bySource: Record<string, { count: number; points: number }> = {};
    for (const l of all) {
      if (!bySource[l.source]) bySource[l.source] = { count: 0, points: 0 };
      bySource[l.source].count += 1;
      bySource[l.source].points += l.points;
    }
    return jsonResponse({
      ledger: list.slice(0, 200),
      members: state.users.filter((x) => x.role !== 'admin').map((x) => ({
        id: x.id,
        full_name: x.fullName,
        email: x.email,
        member_code: x.memberCode,
        points: x.points ?? 0,
        tier: x.tier,
      })),
      summary: {
        totalRecords: all.length,
        totalEarned,
        totalRedeemed,
        totalF1F2,
        totalGamesAndCheckin,
        bySource,
      },
    });
  }

  if (pathname === '/api/admin/points-ledger/adjust' && method === 'POST') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const targetUserId = Number(body.userId || 0);
    const pts = Math.round(Number(body.points || 0));
    const source = (String(body.source || 'admin_adjust') as PointsLedgerSource);
    const descVi = String(body.description || 'Điều chỉnh điểm bởi quản trị viên').trim();
    const target = state.users.find((x) => x.id === targetUserId);
    if (!target || !pts) return jsonResponse({ error: 'Vui lòng chọn thành viên và nhập số điểm khác 0.' }, 400);
    target.points = Math.max(0, (target.points ?? 0) + pts);
    const entry = appendPointsLedger(state, target, {
      source,
      entry_type: pts > 0 ? 'earn' : 'adjust',
      points: pts,
      description_vi: descVi,
      description_en: descVi,
    });
    pushMemberNotification(state, target.id, {
      title_vi: `Biến động Điểm ROAR: ${pts > 0 ? '+' : ''}${pts.toLocaleString('vi-VN')} điểm`,
      title_en: `ROAR Points Update: ${pts > 0 ? '+' : ''}${pts.toLocaleString('en-US')} pts`,
      message_vi: `${descVi}. Số dư điểm hiện tại: ${(target.points ?? 0).toLocaleString('vi-VN')} điểm.`,
      message_en: `${descVi}. Current balance: ${(target.points ?? 0).toLocaleString('en-US')} pts.`,
      category: 'loyalty',
      link_url: '/account?tab=rewards',
    });
    syncStaticUserTier(state, target);
    writeState(state);
    return jsonResponse({ ok: true, entry, newBalance: target.points }, 201);
  }

  // Admin Roast Batches, Subscriptions & Gift Unboxings (Production Parity)
  if (pathname === '/api/admin/roast-batches' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const batches = Array.isArray(state.roastBatches)
      ? state.roastBatches
      : (snap?.tables?.roast_batches || []);
    return jsonResponse({ batches });
  }
  if (pathname === '/api/admin/roast-batches' && method === 'POST') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const base = Array.isArray(state.roastBatches) ? state.roastBatches : [...(snap?.tables?.roast_batches || [])];
    const created = {
      id: Date.now(),
      ...body,
      active: 1,
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    state.roastBatches = [created, ...base];
    writeState(state);
    return jsonResponse({ ok: true, batch: created }, 201);
  }
  const adminBatchDel = pathname.match(/^\/api\/admin\/roast-batches\/(\d+)$/);
  if (adminBatchDel && method === 'DELETE') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const id = Number(adminBatchDel[1]);
    const base = Array.isArray(state.roastBatches) ? state.roastBatches : [...(snap?.tables?.roast_batches || [])];
    state.roastBatches = base.filter((b: any) => Number(b.id) !== id);
    writeState(state);
    return jsonResponse({ ok: true });
  }
  if (pathname === '/api/admin/subscriptions' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const list = (state.subscriptions || []).map((s: any) => {
      const owner = state.users.find((x) => x.id === s.user_id);
      return { ...s, customer_name: owner?.fullName || 'ROAR Member', customer_email: owner?.email || '' };
    });
    return jsonResponse({ subscriptions: list });
  }
  const adminSubPatch = pathname.match(/^\/api\/admin\/subscriptions\/(\d+)$/);
  if (adminSubPatch && method === 'PATCH') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const id = Number(adminSubPatch[1]);
    const idx = (state.subscriptions || []).findIndex((s: any) => Number(s.id) === id);
    if (idx === -1) return jsonResponse({ error: 'Not found' }, 404);
    state.subscriptions![idx] = { ...state.subscriptions![idx], ...body };
    writeState(state);
    return jsonResponse({ ok: true, subscription: state.subscriptions![idx] });
  }
  if (pathname === '/api/admin/gifts/unboxings' && method === 'GET') {
    const adminCheck = requireStaticAdmin(state, headers);
    if (!adminCheck.ok) return adminCheck.response;
    const v2Cards = listStaticGiftCardsForAdmin();
    const legacy = [...(state.giftUnboxings || []), ...(((snap?.tables as any)?.gift_unboxings as any[]) || [])];
    const seen = new Set<string>();
    const merged = [...v2Cards, ...legacy]
      .filter((item: any) => {
        const key = String(item.gift_token || item.id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a: any, b: any) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
    return jsonResponse({ gifts: merged });
  }

  // Personalized Picks & Exchange Rate (Static Parity)
  if (pathname === '/api/recommendations/personalized' && method === 'GET') {
    const picks = (snap?.tables?.products || [])
      .filter((p: any) => p.status === 'active' && p.category !== 'green_bean')
      .slice(0, 6)
      .map((p: any) => ({
        ...p,
        variants: Array.isArray(p.variants) ? p.variants : JSON.parse(p.variants_json || '[]'),
        pricing_tiers: Array.isArray(p.pricing_tiers) ? p.pricing_tiers : JSON.parse(p.pricing_tiers_json || '[]'),
      }));
    return jsonResponse({ products: picks, source: 'snapshot' });
  }
  if (pathname === '/api/exchange-rate/vietcombank' && method === 'GET') {
    return jsonResponse({
      ok: true,
      rate: 25450,
      source: 'Vietcombank Reference (Snapshot)',
      updatedAt: snap?.exportedAt || new Date().toISOString(),
    });
  }

  // Wax-Seal Interactive Gift Cards (Static + Firestore Cloud Parity)
  if (pathname === '/api/gifts/unboxing' && method === 'POST') {
    const u = resolveTokenUser(headers, state);
    const created = await createWaxSealGiftCard({
      senderName: String(body.senderName || u?.fullName || 'ROAR COFFEE Friend'),
      recipientName: String(body.recipientName || 'Người bạn trân quý'),
      message: String(body.message || ''),
      cardTheme: body.cardTheme === 'emerald' || body.cardTheme === 'cream' ? body.cardTheme : 'gold',
      voucherCode: String(body.voucherCode || 'ROARCOMBO12'),
      giftSummaryVi: String(body.giftSummaryVi || 'Bộ Quà Tặng Sáp Vàng ROAR COFFEE'),
      giftSummaryEn: String(body.giftSummaryEn || 'ROAR COFFEE Wax-Seal Gift Box'),
      productSlugs: Array.isArray(body.productSlugs) ? body.productSlugs.map(String) : [],
      audioMood: String(body.audioMood || 'cafe'),
    });
    return jsonResponse(
      {
        ok: true,
        giftToken: created.card.giftToken,
        sharePath: created.sharePath,
        syncedToCloud: created.syncedToCloud,
      },
      201
    );
  }

  const giftClaimMatch = pathname.match(/^\/api\/gifts\/unboxing\/([^/]+)\/claim$/);
  if (giftClaimMatch && method === 'POST') {
    const token = decodeURIComponent(giftClaimMatch[1]);
    const card = await loadWaxSealGiftCard(token);
    await markWaxSealGiftClaimed(token);
    return jsonResponse({
      ok: true,
      voucherCode: card?.voucherCode || 'ROARCOMBO12',
    });
  }

  const giftGetMatch = pathname.match(/^\/api\/gifts\/unboxing\/([^/]+)$/);
  if (giftGetMatch && method === 'GET') {
    const token = decodeURIComponent(giftGetMatch[1]);
    const encodedParam = searchParams.get('g');
    const card = await loadWaxSealGiftCard(token, encodedParam);
    if (!card) {
      return jsonResponse({ error: 'Thiệp quà tặng không tồn tại hoặc đã hết hạn.' }, 404);
    }
    const allProds = snap?.tables?.products || [];
    const matchedProducts = (card.productSlugs || [])
      .map((slug) => allProds.find((p: any) => p.slug === slug))
      .filter(Boolean)
      .map((p: any) => ({
        id: p.id,
        slug: p.slug,
        sku: p.sku,
        name_vi: p.name_vi,
        name_en: p.name_en,
        subtitle_vi: p.subtitle_vi || '',
        subtitle_en: p.subtitle_en || '',
        price_vnd: Number(p.price_vnd || 0),
        price_usd: Number(p.price_usd || 0),
        image_key: p.image_key,
        variants: Array.isArray(p.variants) ? p.variants : JSON.parse(p.variants_json || '[]'),
      }));
    return jsonResponse({
      gift: {
        ...card,
        products: matchedProducts,
      },
    });
  }

  // Unified 53+ Game Save & Resume Progress (Vercel + Cloud Firestore Live Sync)
  if (pathname === '/api/games/progress' && method === 'GET') {
    const me = resolveTokenUser(headers, state);
    const hub = loadLocalGameProgressHub();
    if (me?.memberCode) {
      const cloudSync = await fetchCloudMemberSync(me.memberCode);
      if (cloudSync?.gameProgress && Object.keys(cloudSync.gameProgress).length > 0) {
        const merged = { ...(hub.progressByGame || {}) } as Record<string, any>;
        for (const [gKey, cEntry] of Object.entries(cloudSync.gameProgress)) {
          const prev = merged[gKey];
          merged[gKey] = {
            current_level: Math.max(1, Number((cEntry as any).current_level || prev?.current_level || 1)),
            max_level: Math.max(Number((cEntry as any).max_level || 1), Number(prev?.max_level || 1)),
            best_score: Math.max(Number((cEntry as any).best_score || 0), Number(prev?.best_score || 0)),
            plays_count: Math.max(Number((cEntry as any).plays_count || 0), Number(prev?.plays_count || 0)),
            last_played_at: Math.max(Number((cEntry as any).last_played_at || 0), Number(prev?.last_played_at || 0)),
            state_json: prev?.state_json ?? null,
          };
        }
        const mergedHub = {
          lastPlayedGame: cloudSync.lastPlayedGame || hub.lastPlayedGame,
          progressByGame: merged,
        };
        saveLocalGameProgressHub(mergedHub);
        return jsonResponse({
          progress: mergedHub.progressByGame,
          progressByGame: mergedHub.progressByGame,
          lastPlayedGame: mergedHub.lastPlayedGame,
        });
      }
    }
    return jsonResponse({
      progress: hub.progressByGame,
      progressByGame: hub.progressByGame,
      lastPlayedGame: hub.lastPlayedGame,
    });
  }

  if (pathname === '/api/games/progress' && method === 'PUT') {
    const me = resolveTokenUser(headers, state);
    const gameKey = String(body.gameKey || '').trim();
    if (!gameKey) return jsonResponse({ error: 'Missing gameKey' }, 400);
    const hub = loadLocalGameProgressHub();
    const prev = hub.progressByGame[gameKey];
    const nextCurrent = Math.max(1, Number(body.currentLevel || prev?.current_level || 1));
    const nextMax = Math.max(nextCurrent, Number(body.maxLevel || prev?.max_level || 1));
    const nextBest = Math.max(Number(body.bestScore || 0), Number(prev?.best_score || 0));
    const updatedEntry = {
      current_level: nextCurrent,
      max_level: nextMax,
      best_score: nextBest,
      plays_count: Math.max(Number(prev?.plays_count || 0), Number(body.playsCount || 0)) + (body.incrementPlay ? 1 : 0),
      last_played_at: Date.now(),
      state_json: body.stateJson ?? prev?.state_json ?? null,
    };
    const nextHub = {
      lastPlayedGame: gameKey,
      progressByGame: {
        ...hub.progressByGame,
        [gameKey]: updatedEntry,
      },
    };
    saveLocalGameProgressHub(nextHub);
    syncCloudGameProgressHub(nextHub).catch(() => {});
    if (me?.memberCode) {
      syncMemberGameProgressToCloud(
        me.memberCode,
        gameKey,
        nextHub.progressByGame as unknown as Record<string, Record<string, unknown>>
      ).catch(() => {});
    }
    if (me?.id) {
      upsertStaticSavedGame(me.id, {
        gameKey,
        currentLevel: nextCurrent,
        maxLevel: nextMax,
        highScore: nextBest,
        lastScore: nextBest,
        incrementPlay: Boolean(body.incrementPlay),
        resumePath: `/play?game=${encodeURIComponent(gameKey)}`,
      });
    }
    return jsonResponse({
      ok: true,
      progress: updatedEntry,
    });
  }

  // Account Saved Recipes & Saved Games Archive (Static Fallback)
  if (pathname === '/api/account/saved-recipes' && method === 'GET') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const vault = loadStaticMemberVault();
    const recipes = vault.recipes
      .filter((r) => Number(r.user_id) === me.id)
      .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    return jsonResponse({ ok: true, recipes });
  }

  if (pathname === '/api/account/saved-recipes' && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const title = String(body.title || '').trim().slice(0, 140);
    if (title.length < 2) return jsonResponse({ error: 'Tên công thức tối thiểu 2 ký tự.' }, 400);
    const sourceEntryId = String(body.sourceEntryId || body.entryId || `custom-${Date.now()}`).trim().slice(0, 120);
    const vault = loadStaticMemberVault();
    const nowIso = new Date().toISOString();
    const existingIdx = vault.recipes.findIndex(
      (r) => Number(r.user_id) === me.id && r.source_entry_id === sourceEntryId
    );
    const nextRec = {
      id: existingIdx >= 0 ? vault.recipes[existingIdx].id : Date.now(),
      user_id: me.id,
      source_entry_id: sourceEntryId,
      title,
      author_name: String(body.authorName || me.fullName || '').trim().slice(0, 100),
      category: String(body.category || 'phin').trim().slice(0, 40),
      product_slug: String(body.productSlug || 'robusta-house-blend').trim().slice(0, 100),
      ratio: String(body.ratio || '').trim().slice(0, 140),
      ingredients: String(body.ingredients || '').trim().slice(0, 1200),
      steps: String(body.steps || '').trim().slice(0, 2400),
      is_own_submission: body.isOwnSubmission || (existingIdx >= 0 && vault.recipes[existingIdx].is_own_submission) ? 1 : 0,
      notes: String(body.notes || '').trim().slice(0, 500),
      created_at: existingIdx >= 0 ? vault.recipes[existingIdx].created_at : nowIso,
      updated_at: nowIso,
    };
    if (existingIdx >= 0) vault.recipes[existingIdx] = nextRec;
    else vault.recipes.unshift(nextRec);
    saveStaticMemberVault(vault);
    return jsonResponse({ ok: true, recipe: nextRec });
  }

  if (pathname.startsWith('/api/account/saved-recipes/') && method === 'DELETE') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const rawId = decodeURIComponent(pathname.replace('/api/account/saved-recipes/', ''));
    const vault = loadStaticMemberVault();
    const before = vault.recipes.length;
    vault.recipes = vault.recipes.filter(
      (r) => !(Number(r.user_id) === me.id && (String(r.id) === rawId || r.source_entry_id === rawId))
    );
    saveStaticMemberVault(vault);
    return jsonResponse({ ok: true, deleted: vault.recipes.length < before });
  }

  if (pathname === '/api/account/saved-games' && method === 'GET') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const vault = loadStaticMemberVault();
    const games = vault.games
      .filter((g) => Number(g.user_id) === me.id)
      .sort((a, b) => String(b.last_played_at).localeCompare(String(a.last_played_at)));
    return jsonResponse({ ok: true, games });
  }

  if (pathname === '/api/account/saved-games' && method === 'POST') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const gameKey = String(body.gameKey || '').trim();
    if (!gameKey) return jsonResponse({ error: 'Thiếu mã trò chơi (gameKey).' }, 400);
    const saved = upsertStaticSavedGame(me.id, {
      gameKey,
      gameTitle: body.gameTitle ? String(body.gameTitle) : undefined,
      category: body.category ? String(body.category) : undefined,
      currentLevel: body.currentLevel !== undefined ? Number(body.currentLevel) : undefined,
      maxLevel: body.maxLevel !== undefined ? Number(body.maxLevel) : undefined,
      highScore: body.highScore !== undefined ? Number(body.highScore) : undefined,
      lastScore: body.lastScore !== undefined ? Number(body.lastScore) : undefined,
      incrementPlay: Boolean(body.incrementPlay),
      resumePath: body.resumePath ? String(body.resumePath) : undefined,
      isBookmarked: typeof body.isBookmarked === 'boolean' ? body.isBookmarked : undefined,
    });
    return jsonResponse({ ok: true, game: saved });
  }

  if (pathname.startsWith('/api/account/saved-games/') && method === 'DELETE') {
    const me = resolveTokenUser(headers, state);
    if (!me) return jsonResponse({ error: 'Vui lòng đăng nhập.' }, 401);
    const gameKey = decodeURIComponent(pathname.replace('/api/account/saved-games/', ''));
    const vault = loadStaticMemberVault();
    const before = vault.games.length;
    vault.games = vault.games.filter((g) => !(Number(g.user_id) === me.id && g.game_key === gameKey));
    saveStaticMemberVault(vault);
    return jsonResponse({ ok: true, deleted: vault.games.length < before });
  }

  // Viral Engagement Hub & Share-to-Unlock Bonus API
  if (pathname.startsWith('/api/viral/') || pathname === '/api/games/share-bonus') {
    const me = resolveTokenUser(headers, state);
    const viralRes = handleStaticViralRequest({
      pathname,
      method,
      searchParams,
      body,
      me,
      state,
      writeState,
      jsonResponse,
      appendPointsLedger,
      pushMemberNotification,
    });
    if (viralRes) return viralRes;
  }

  // Affiliate Ambassador Mini-Shop static fallback (unified with ROAR Wallet)
  if (pathname.startsWith('/api/affiliate')) {
    const me = resolveTokenUser(headers, state);
    const walletBridge = me
      ? {
          getBalanceVnd: () => Number(me.walletBalance ?? 0),
          creditWalletVnd: (amountVnd: number, note: string, refCode: string) => {
            me.walletBalance = Number(me.walletBalance ?? 0) + amountVnd;
            state.walletTransactions.unshift({
              id: Date.now(),
              user_id: me.id,
              tx_type: 'affiliate_commission',
              amount_vnd: amountVnd,
              bonus_vnd: 0,
              bonus_pct: 0,
              points_delta: 0,
              note,
              reference_code: refCode,
              created_at: new Date().toISOString(),
            });
            pushMemberNotification(state, me.id, {
              title_vi: `Đã cộng +${amountVnd.toLocaleString('vi-VN')}₫ hoa hồng vào Ví ROAR`,
              title_en: `+${amountVnd.toLocaleString('en-US')} VND Ambassador commission credited`,
              message_vi: `${note}. Số dư Ví ROAR hiện tại: ${me.walletBalance.toLocaleString('vi-VN')}₫.`,
              message_en: `${note}. Current ROAR Wallet balance: ${me.walletBalance.toLocaleString('en-US')} VND.`,
              category: 'loyalty',
              link_url: '/account?tab=wallet',
            });
            writeState(state);
            return me.walletBalance;
          },
        }
      : undefined;
    const affRes = await tryHandleStaticAffiliateApi(pathname, method, body, walletBridge);
    if (affRes) return affRes;
  }

  // Enterprise Suite static fallback: Short URLs, E-Sign Proposals, NPS Surveys, Suppliers & POs
  if (
    pathname.startsWith('/api/short-links') ||
    pathname.startsWith('/api/proposals') ||
    pathname === '/api/nps' ||
    pathname === '/api/admin/nps' ||
    pathname.startsWith('/api/admin/suppliers') ||
    pathname.startsWith('/api/admin/purchase-orders')
  ) {
    const me = resolveTokenUser(headers, state);
    const entRes = tryHandleStaticEnterpriseApi({
      pathname,
      method,
      body,
      isAdmin: Boolean(me && me.role === 'admin'),
      userEmail: me?.email,
      userFullName: me?.fullName,
      onReceiveStock: (receivedItems) => {
        const allProds = [...(snap?.tables?.products || []), ...state.createdProducts];
        for (const it of receivedItems) {
          const matched = allProds.find(
            (p: any) => (it.productId && p.id === it.productId) || (it.sku && p.sku === it.sku)
          );
          if (matched) {
            const prevOverlay = state.productsOverlay[matched.id] || {};
            const curStock = Number(prevOverlay.stock ?? matched.stock ?? 0);
            state.productsOverlay[matched.id] = {
              ...prevOverlay,
              stock: curStock + Math.max(0, Number(it.qty || 0)),
            };
          }
        }
        appendLocalAuditLog({
          actorEmail: me?.email || 'admin@roarcoffee.vn',
          category: 'inventory',
          action: 'Xác nhận nhập kho PO',
          target: `${receivedItems.length} SKU`,
          detail: receivedItems.map((it) => `${it.name} (+${it.qty})`).join(', ').slice(0, 450),
        });
        writeState(state);
      },
    });
    if (entRes) return entRes;
  }

  // Pro Suite static fallback: COA Certificates, B2B Credit/VAT, RMA Tickets, Cupping Bookings, Admin Audit Logs
  if (
    pathname.startsWith('/api/coa-certificates') ||
    pathname.startsWith('/api/admin/coa-certificates') ||
    pathname.startsWith('/api/b2b-credit') ||
    pathname.startsWith('/api/admin/b2b-credit') ||
    pathname.startsWith('/api/rma-tickets') ||
    pathname.startsWith('/api/admin/rma-tickets') ||
    pathname.startsWith('/api/cupping-bookings') ||
    pathname.startsWith('/api/admin/cupping-bookings') ||
    pathname.startsWith('/api/admin/audit-logs')
  ) {
    const me = resolveTokenUser(headers, state);
    const proRes = tryHandleStaticProSuiteApi({
      pathname,
      search: searchParams.toString(),
      method,
      body,
      isAdmin: Boolean(me && me.role === 'admin'),
      userEmail: me?.email,
    });
    if (proRes) return proRes;
  }

  // Specialty & B2B Enterprise Suite static fallback
  if (pathname.startsWith('/api/specialty/')) {
    const me = resolveTokenUser(headers, state);
    const specRes = tryHandleStaticSpecialtySuiteApi({
      pathname,
      method,
      body,
      userEmail: me?.email,
    });
    if (specRes) return specRes;
  }

  // Admin Ops Automation & Showroom Mini POS static preview parity
  if (pathname === '/api/admin/ops/automation' && method === 'GET') {
    const admin = resolveTokenUser(headers, state);
    if (!admin || admin.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
    const secret = String(state.settingsOverlay.vietqr_webhook_secret || '');
    const reqs = state.settingsOverlay._wallet_requests ? JSON.parse(state.settingsOverlay._wallet_requests) : [];
    const logs = state.settingsOverlay._ops_reconcile_logs ? JSON.parse(state.settingsOverlay._ops_reconcile_logs) : [];
    const alertLogs = state.settingsOverlay._ops_alert_logs ? JSON.parse(state.settingsOverlay._ops_alert_logs) : [];
    return jsonResponse({
      webhook: {
        endpointUrl: `${typeof window !== 'undefined' ? window.location.origin : ''}/api/webhooks/vietqr`,
        provider: state.settingsOverlay.vietqr_webhook_provider || 'sepay',
        hasSecret: Boolean(secret),
        secretSource: secret ? 'settings' : 'none',
        secretPreview: secret ? `${secret.slice(0, 4)}••••${secret.slice(-4)}` : '',
        autoApproveWallet: state.settingsOverlay.vietqr_auto_approve_wallet !== '0',
        autoApproveOrders: state.settingsOverlay.vietqr_auto_approve_orders !== '0',
      },
      alerts: {
        telegramConfigured: Boolean(state.settingsOverlay.ops_telegram_bot_token && state.settingsOverlay.ops_telegram_chat_id),
        telegramSource: state.settingsOverlay.ops_telegram_bot_token ? 'settings' : 'none',
        telegramChatId: state.settingsOverlay.ops_telegram_chat_id || '',
        customWebhookUrl: state.settingsOverlay.ops_custom_webhook_url || '',
        events: {
          new_order: state.settingsOverlay.ops_alert_new_order !== '0',
          wallet_topup: state.settingsOverlay.ops_alert_wallet_topup !== '0',
          low_stock: state.settingsOverlay.ops_alert_low_stock !== '0',
          cancel_return: state.settingsOverlay.ops_alert_cancel_return !== '0',
        },
      },
      reconcileLogs: logs.slice(0, 25),
      alertLogs: alertLogs.slice(0, 25),
      pendingTopups: reqs
        .filter((r: any) => r.status === 'pending')
        .slice(0, 10)
        .map((r: any) => ({
          id: r.id,
          reference_code: r.reference_code,
          amount_vnd: r.amount_vnd,
          total_credit_vnd: r.total_credit_vnd,
          full_name: r.full_name || r.user_name || '',
          email: r.email || '',
          created_at: r.created_at || '',
        })),
      unpaidOrders: (state.orders || [])
        .filter((o: any) => o.payment_status !== 'paid' && !['Cancelled', 'Returned'].includes(o.order_status))
        .slice(0, 10)
        .map((o: any) => ({
          id: o.id,
          order_number: o.order_number,
          customer_name: o.customer_name,
          total: o.total,
          payment_method: o.payment_method,
          payment_status: o.payment_status,
          created_at: o.created_at,
        })),
    });
  }

  if (pathname === '/api/admin/ops/automation' && method === 'PUT') {
    const admin = resolveTokenUser(headers, state);
    if (!admin || admin.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
    if (body.provider) state.settingsOverlay.vietqr_webhook_provider = String(body.provider);
    if (body.webhookSecret) state.settingsOverlay.vietqr_webhook_secret = String(body.webhookSecret).trim();
    if (typeof body.autoApproveWallet === 'boolean') state.settingsOverlay.vietqr_auto_approve_wallet = body.autoApproveWallet ? '1' : '0';
    if (typeof body.autoApproveOrders === 'boolean') state.settingsOverlay.vietqr_auto_approve_orders = body.autoApproveOrders ? '1' : '0';
    if (body.telegramBotToken) state.settingsOverlay.ops_telegram_bot_token = String(body.telegramBotToken).trim();
    if (typeof body.telegramChatId === 'string') state.settingsOverlay.ops_telegram_chat_id = body.telegramChatId.trim();
    if (typeof body.customWebhookUrl === 'string') {
      const trimmed = body.customWebhookUrl.trim();
      if (trimmed && !/^https:\/\//i.test(trimmed)) {
        return jsonResponse({ error: 'Custom webhook URL must use HTTPS.' }, 400);
      }
      state.settingsOverlay.ops_custom_webhook_url = trimmed;
    }
    writeState(state);
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/admin/ops/webhook-simulate' && method === 'POST') {
    const admin = resolveTokenUser(headers, state);
    if (!admin || admin.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
    const content = String(body.content || '').trim();
    const amountVnd = Math.round(Number(body.amountVnd || 0));
    const logs = state.settingsOverlay._ops_reconcile_logs ? JSON.parse(state.settingsOverlay._ops_reconcile_logs) : [];
    const entry = {
      id: Date.now(),
      provider: String(body.provider || 'sepay'),
      external_tx_id: `SIM-${Date.now()}`,
      raw_content: content,
      matched_ref: content.slice(0, 24),
      match_type: 'simulated',
      amount_vnd: amountVnd,
      status: 'matched',
      note: 'Simulated in static preview mode',
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    };
    state.settingsOverlay._ops_reconcile_logs = JSON.stringify([entry, ...logs].slice(0, 30));
    writeState(state);
    return jsonResponse({ ok: true, result: { status: 'matched', note: entry.note } });
  }

  if (pathname === '/api/admin/ops/alert-test' && method === 'POST') {
    const admin = resolveTokenUser(headers, state);
    if (!admin || admin.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
    const alertLogs = state.settingsOverlay._ops_alert_logs ? JSON.parse(state.settingsOverlay._ops_alert_logs) : [];
    alertLogs.unshift({
      id: Date.now(),
      event_type: 'test_alert',
      channel: 'audit',
      title: 'Kiểm tra kết nối cảnh báo ROAR COFFEE',
      message: `Test alert bởi ${admin.email}`,
      status: 'sent',
      detail: 'Static preview logged',
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    });
    state.settingsOverlay._ops_alert_logs = JSON.stringify(alertLogs.slice(0, 30));
    writeState(state);
    return jsonResponse({ ok: true });
  }

  if (pathname === '/api/admin/pos/member-lookup' && method === 'GET') {
    const admin = resolveTokenUser(headers, state);
    if (!admin || admin.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
    const q = String(searchParams.get('q') || '').trim().toLowerCase();
    const m = state.users.find(
      (u) =>
        u.memberCode.toLowerCase() === q ||
        u.email.toLowerCase() === q ||
        normalizePhoneKey(u.phone) === normalizePhoneKey(q) ||
        u.fullName.toLowerCase().includes(q)
    );
    if (!m) return jsonResponse({ member: null });
    return jsonResponse({
      member: {
        id: m.id,
        fullName: m.fullName,
        email: m.email,
        phone: m.phone,
        memberCode: m.memberCode,
        tier: m.tier,
        walletBalanceVnd: Number(m.walletBalance || 0),
        availablePoints: Number(m.points || 0),
      },
    });
  }

  if (pathname === '/api/admin/pos/checkout' && method === 'POST') {
    const admin = resolveTokenUser(headers, state);
    if (!admin || admin.role !== 'admin') return jsonResponse({ error: 'Forbidden' }, 403);
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) return jsonResponse({ error: 'Giỏ POS trống.' }, 400);
    const catalog = (snap?.tables?.products || []) as any[];
    let subtotal = 0;
    const orderItems = items.map((it: any, idx: number) => {
      const prod = catalog.find((p) => Number(p.id) === Number(it.productId));
      const qty = Math.max(1, Number(it.quantity || 1));
      const unitPrice = Number(prod?.price_vnd || 150000);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      return {
        id: Date.now() + idx,
        sku: prod?.sku || 'POS-SKU',
        product_name_vi: prod?.name_vi || 'ROAR Coffee',
        product_name_en: prod?.name_en || 'ROAR Coffee',
        variant_label: String(it.variantLabel || '250g'),
        quantity: qty,
        unit_price_vnd: unitPrice,
        line_total_vnd: lineTotal,
      };
    });
    const paymentMethod = String(body.paymentMethod || 'cash');
    const member = body.memberId ? state.users.find((u) => u.id === Number(body.memberId)) : null;
    if (paymentMethod === 'wallet') {
      if (!member) return jsonResponse({ error: 'Vui lòng chọn hội viên để trừ Ví ROAR.' }, 400);
      if (Number(member.walletBalance || 0) < subtotal) {
        return jsonResponse({ error: 'Số dư Ví ROAR không đủ.' }, 400);
      }
      member.walletBalance = Number(member.walletBalance || 0) - subtotal;
    }
    const pointsEarned = member ? Math.floor(subtotal / 10000) : 0;
    if (member && pointsEarned > 0) {
      member.points = Number(member.points || 0) + pointsEarned;
    }
    const orderNumber = `POS-${Date.now().toString().slice(-6)}`;
    const newOrder: any = {
      id: Date.now(),
      order_number: orderNumber,
      user_id: member?.id || null,
      customer_name: member?.fullName || String(body.customerName || 'Khách mua tại Showroom'),
      customer_phone: member?.phone || String(body.customerPhone || ''),
      customer_email: member?.email || '',
      shipping_address: 'Showroom Counter (Mini POS)',
      subtotal,
      discount_amount: 0,
      points_discount: 0,
      shipping_fee: 0,
      total: subtotal,
      payment_method: paymentMethod,
      payment_status: 'paid',
      order_status: 'Completed',
      points_awarded: pointsEarned,
      notes: String(body.notes || ''),
      created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      items: orderItems,
    };
    state.orders.unshift(newOrder);
    writeState(state);
    return jsonResponse({ ok: true, order: newOrder, pointsEarned }, 201);
  }

  // Fallback for purely static hosts without serverless functions
  if (pathname === '/api/market-prices' && method === 'GET') {
    try {
      const snapRes = await fetch('/roar-market-snapshot.json', { cache: 'no-store' });
      const ct = snapRes.headers.get('content-type') || '';
      if (snapRes.ok && ct.includes('application/json')) {
        const marketSnap = await snapRes.json();
        if (marketSnap && marketSnap.futures && marketSnap.vietnam) {
          return jsonResponse(marketSnap);
        }
      }
    } catch {
      // ignore snapshot fetch errors
    }
  }

  if (pathname === '/api/exchange-rate/vietcombank' && method === 'GET') {
    try {
      const snapRes = await fetch('/roar-market-snapshot.json', { cache: 'no-store' });
      const ct = snapRes.headers.get('content-type') || '';
      if (snapRes.ok && ct.includes('application/json')) {
        const marketSnap = await snapRes.json();
        const fx = marketSnap?.exchangeRate;
        if (fx && fx.activeRate) {
          return jsonResponse({
            rate: {
              buy: fx.buy || fx.activeRate,
              transfer: fx.transfer || fx.activeRate,
              sell: fx.sell || fx.activeRate,
              rateMode: fx.rateMode || 'sell',
              activeRate: fx.activeRate,
              bankDateTime: fx.dataTimestamp || '',
              fetchedAt: fx.syncedAt || '',
              source: fx.sourceName || 'Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)',
              isLive: false,
            },
          });
        }
      }
    } catch {
      // ignore snapshot fetch errors
    }
  }

  // Community, Member Avatars, Q&A, Events, Daily Quests, Cafe QR Arena & POS/Ops static fallback
  const communityRes = handleStaticCommunityFallback({
    pathname,
    method,
    searchParams,
    body,
    headers,
    state,
    snap,
    resolveTokenUser: () => resolveTokenUser(headers, state),
    writeState: () => writeState(state),
    jsonResponse,
    awardPoints: (u, pts, descVi, descEn, source = 'community') => {
      const target = state.users.find((x) => x.id === u.id);
      if (!target) return;
      target.points = Number(target.points || 0) + Math.round(pts);
      appendPointsLedger(state, target, {
        source,
        entry_type: 'earn',
        points: Math.round(pts),
        description_vi: descVi,
        description_en: descEn,
      });
    },
  });
  if (communityRes) return communityRes;

  // ROAR Gift Ecosystem V2.0 static fallback (Studio, Unseal, PIN, Calendar, Admin Gift Center)
  const giftRes = handleStaticGiftFallback({
    pathname,
    method,
    searchParams,
    body,
    state,
    snap,
    resolveTokenUser: () => resolveTokenUser(headers, state),
    writeState: (nextState: any) => writeState(nextState),
    jsonResponse,
  });
  if (giftRes) return giftRes;

  return null;
}

const STATIC_MEMBER_VAULT_KEY = 'roar_static_member_vault_v1';

interface StaticMemberVaultState {
  recipes: Array<{
    id: number;
    user_id: number;
    source_entry_id: string;
    title: string;
    author_name: string;
    category: string;
    product_slug: string;
    ratio: string;
    ingredients: string;
    steps: string;
    is_own_submission: number;
    notes: string;
    created_at: string;
    updated_at: string;
  }>;
  games: Array<{
    id: number;
    user_id: number;
    game_key: string;
    game_title: string;
    category: string;
    current_level: number;
    max_level: number;
    high_score: number;
    last_score: number;
    play_count: number;
    resume_path: string;
    is_bookmarked: boolean;
    last_played_at: string;
  }>;
}

function loadStaticMemberVault(): StaticMemberVaultState {
  try {
    const raw = localStorage.getItem(STATIC_MEMBER_VAULT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        recipes: Array.isArray(parsed?.recipes) ? parsed.recipes : [],
        games: Array.isArray(parsed?.games) ? parsed.games : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return { recipes: [], games: [] };
}

function saveStaticMemberVault(vault: StaticMemberVaultState): void {
  try {
    localStorage.setItem(STATIC_MEMBER_VAULT_KEY, JSON.stringify(vault));
  } catch {
    // ignore storage quota errors
  }
}

function upsertStaticSavedGame(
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
  }
) {
  const vault = loadStaticMemberVault();
  const cleanKey = String(input.gameKey || '').trim().slice(0, 80);
  const idx = vault.games.findIndex((g) => Number(g.user_id) === userId && g.game_key === cleanKey);
  const existing = idx >= 0 ? vault.games[idx] : null;
  const nowIso = new Date().toISOString();
  const currentLevel = Math.max(1, Math.floor(Number(input.currentLevel ?? existing?.current_level ?? 1) || 1));
  const maxLevel = Math.max(
    currentLevel,
    Math.floor(Number(input.maxLevel ?? existing?.max_level ?? 1) || 1),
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
  const rawResume = String(input.resumePath || existing?.resume_path || `/play?game=${encodeURIComponent(cleanKey)}`).trim();
  const safeResumePath = rawResume.startsWith('/') ? rawResume.slice(0, 220) : `/play?game=${encodeURIComponent(cleanKey)}`;
  const nextItem = {
    id: existing?.id || Date.now(),
    user_id: userId,
    game_key: cleanKey,
    game_title: String(input.gameTitle || existing?.game_title || cleanKey).trim().slice(0, 140),
    category: String(input.category || existing?.category || 'arcade').trim().slice(0, 60),
    current_level: currentLevel,
    max_level: maxLevel,
    high_score: highScore,
    last_score: lastScore,
    play_count: playCount,
    resume_path: safeResumePath,
    is_bookmarked: typeof input.isBookmarked === 'boolean' ? input.isBookmarked : Boolean(existing?.is_bookmarked),
    last_played_at: nowIso,
  };
  if (idx >= 0) vault.games[idx] = nextItem;
  else vault.games.unshift(nextItem);
  saveStaticMemberVault(vault);
  return nextItem;
}

