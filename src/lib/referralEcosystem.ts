export type PointsLedgerSource =
  | 'welcome_bonus'
  | 'order_cashback'
  | 'referral_signup'
  | 'referral_f1'
  | 'referral_f2'
  | 'game_reward'
  | 'game_spend'
  | 'daily_checkin'
  | 'wallet_topup'
  | 'redeem_order'
  | 'admin_adjust';

export interface PointsLedgerRecord {
  id: number;
  user_id: number;
  member_code: string;
  user_name: string;
  user_email: string;
  source: PointsLedgerSource;
  entry_type: 'earn' | 'redeem' | 'adjust' | 'expire';
  points: number; // positive for earn, negative for redeem/spend
  vnd_equivalent: number;
  order_number?: string;
  related_member_code?: string;
  related_member_name?: string;
  commission_rate_pct?: number;
  order_amount_vnd?: number;
  description_vi: string;
  description_en: string;
  expires_at?: string;
  created_at: string;
}

export interface ReferralLinkRecord {
  id: number;
  referrer_user_id: number;
  referrer_member_code: string;
  referrer_name: string;
  referrer_email: string;
  referee_user_id: number;
  referee_member_code: string;
  referee_name: string;
  referee_email: string;
  referral_code: string;
  parent_f2_user_id?: number | null;
  parent_f2_member_code?: string | null;
  status: 'registered' | 'active' | 'rewarded' | 'flagged';
  orders_count: number;
  total_spend_vnd: number;
  f1_commission_points: number;
  f2_commission_points: number;
  referrer_reward_vnd: number;
  created_at: string;
  first_order_at?: string;
}

export interface RoarReferralPolicyConfig {
  enabled: boolean;
  vndPerPoint: number; // default 100 VND = 1 ROAR point
  maxPromoCapPct: number; // default 15%
  maxPointRedeemOrderPct: number; // default 50% (50%-70% configurable)
  pointExpiryDays: number; // default 90 days (30-90 days)
  noCashoutEnforced: boolean;
  antiFraudEnabled: boolean;
  signupBonusReferrerPts: number; // +50 pts
  signupBonusRefereePts: number; // +50 pts
  f1Brackets: {
    under500kPct: number; // 5%
    from500kTo2mPct: number; // 6%
    from2mTo5mPct: number; // 8%
    over5mPct: number; // 12%
  };
  f2Brackets: {
    basicPct: number; // 2%
    activePct: number; // 3% (>= 2 active F1 or Gold/Platinum)
    leaderPct: number; // 5% (>= 5 active F1 or Diamond/Elite)
    activeMinF1: number;
    leaderMinF1: number;
  };
  membershipCashback: Array<{
    tierKey: string;
    labelVi: string;
    labelEn: string;
    minMonthlySpendVnd: number;
    cashbackPct: number;
    monthlyReview: boolean;
  }>;
}

export const ROAR_REFERRAL_POLICY_DEFAULT: RoarReferralPolicyConfig = {
  enabled: true,
  vndPerPoint: 100,
  maxPromoCapPct: 15,
  maxPointRedeemOrderPct: 50,
  pointExpiryDays: 90,
  noCashoutEnforced: true,
  antiFraudEnabled: true,
  signupBonusReferrerPts: 50,
  signupBonusRefereePts: 50,
  f1Brackets: {
    under500kPct: 5,
    from500kTo2mPct: 6,
    from2mTo5mPct: 8,
    over5mPct: 12,
  },
  f2Brackets: {
    basicPct: 2,
    activePct: 3,
    leaderPct: 5,
    activeMinF1: 2,
    leaderMinF1: 5,
  },
  membershipCashback: [
    { tierKey: 'ROAR Member', labelVi: 'Member', labelEn: 'Member', minMonthlySpendVnd: 0, cashbackPct: 1, monthlyReview: false },
    { tierKey: 'ROAR Silver', labelVi: 'Silver', labelEn: 'Silver', minMonthlySpendVnd: 500000, cashbackPct: 2, monthlyReview: false },
    { tierKey: 'ROAR Gold', labelVi: 'Gold', labelEn: 'Gold', minMonthlySpendVnd: 2000000, cashbackPct: 3, monthlyReview: false },
    { tierKey: 'ROAR Platinum', labelVi: 'Platinum', labelEn: 'Platinum', minMonthlySpendVnd: 5000000, cashbackPct: 5, monthlyReview: true },
    { tierKey: 'ROAR Diamond', labelVi: 'Diamond', labelEn: 'Diamond', minMonthlySpendVnd: 15000000, cashbackPct: 8, monthlyReview: true },
    { tierKey: 'ROAR Elite', labelVi: 'Elite', labelEn: 'Elite', minMonthlySpendVnd: 30000000, cashbackPct: 12, monthlyReview: true },
  ],
};

export function calculateF1CommissionRate(
  orderTotalVnd: number,
  policy: RoarReferralPolicyConfig = ROAR_REFERRAL_POLICY_DEFAULT
): number {
  const amt = Math.max(0, Number(orderTotalVnd || 0));
  if (amt > 5000000) return policy.f1Brackets.over5mPct;
  if (amt >= 2000000) return policy.f1Brackets.from2mTo5mPct;
  if (amt >= 500000) return policy.f1Brackets.from500kTo2mPct;
  return policy.f1Brackets.under500kPct;
}

export function calculateF2CommissionRate(
  activeF1Count: number,
  tierName: string,
  policy: RoarReferralPolicyConfig = ROAR_REFERRAL_POLICY_DEFAULT
): { pct: number; levelVi: string; levelEn: string } {
  const lower = String(tierName || '').toLowerCase();
  if (
    activeF1Count >= policy.f2Brackets.leaderMinF1 ||
    lower.includes('diamond') ||
    lower.includes('elite') ||
    lower.includes('reserve')
  ) {
    return { pct: policy.f2Brackets.leaderPct, levelVi: 'Leader', levelEn: 'Leader' };
  }
  if (
    activeF1Count >= policy.f2Brackets.activeMinF1 ||
    lower.includes('gold') ||
    lower.includes('platinum')
  ) {
    return { pct: policy.f2Brackets.activePct, levelVi: 'Active', levelEn: 'Active' };
  }
  return { pct: policy.f2Brackets.basicPct, levelVi: 'Cơ bản', levelEn: 'Basic' };
}

export function calculateMembershipCashbackRate(
  tierName: string,
  policy: RoarReferralPolicyConfig = ROAR_REFERRAL_POLICY_DEFAULT
): number {
  const lower = String(tierName || '').toLowerCase();
  if (lower.includes('elite')) return policy.membershipCashback[5]?.cashbackPct ?? 12;
  if (lower.includes('diamond')) return policy.membershipCashback[4]?.cashbackPct ?? 8;
  if (lower.includes('platinum') || lower.includes('reserve')) return policy.membershipCashback[3]?.cashbackPct ?? 5;
  if (lower.includes('gold')) return policy.membershipCashback[2]?.cashbackPct ?? 3;
  if (lower.includes('silver')) return policy.membershipCashback[1]?.cashbackPct ?? 2;
  return policy.membershipCashback[0]?.cashbackPct ?? 1;
}

export const POINTS_SOURCE_LABELS: Record<
  PointsLedgerSource,
  { vi: string; en: string; shortVi: string; shortEn: string; badgeClass: string }
> = {
  welcome_bonus: {
    vi: 'Quà đăng ký mới',
    en: 'Welcome Bonus',
    shortVi: 'Đăng ký mới',
    shortEn: 'Welcome',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  order_cashback: {
    vi: 'Hoàn điểm mua hàng',
    en: 'Order Cashback',
    shortVi: 'Mua hàng',
    shortEn: 'Orders',
    badgeClass: 'bg-[#00552B]/15 text-[#00552B] dark:text-[#7CE0A8]',
  },
  referral_signup: {
    vi: 'Thưởng mời bạn mới',
    en: 'Referral Signup',
    shortVi: 'Mời bạn',
    shortEn: 'Ref Signup',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  },
  referral_f1: {
    vi: 'Hoa hồng F1 (Trực tiếp)',
    en: 'F1 Direct Commission',
    shortVi: 'Hoa hồng F1',
    shortEn: 'F1 Direct',
    badgeClass: 'bg-amber-500/20 text-amber-800 dark:text-amber-300',
  },
  referral_f2: {
    vi: 'Hoa hồng F2 (Gián tiếp)',
    en: 'F2 Indirect Commission',
    shortVi: 'Hoa hồng F2',
    shortEn: 'F2 Indirect',
    badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  },
  game_reward: {
    vi: 'Thưởng Mini-Game',
    en: 'Mini-Game Reward',
    shortVi: 'Mini-Game',
    shortEn: 'Games',
    badgeClass: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
  },
  game_spend: {
    vi: 'Đổi lượt chơi Game',
    en: 'Extra Game Play',
    shortVi: 'Chơi Game',
    shortEn: 'Game Spend',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
  },
  daily_checkin: {
    vi: 'Điểm danh hằng ngày',
    en: 'Daily Check-In',
    shortVi: 'Điểm danh',
    shortEn: 'Check-In',
    badgeClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
  },
  wallet_topup: {
    vi: 'Thưởng nạp Ví ROAR',
    en: 'Wallet Top-Up Bonus',
    shortVi: 'Nạp Ví',
    shortEn: 'Wallet',
    badgeClass: 'bg-yellow-500/20 text-yellow-800 dark:text-yellow-300',
  },
  redeem_order: {
    vi: 'Quy đổi trừ đơn hàng',
    en: 'Redeemed at Checkout',
    shortVi: 'Đổi điểm',
    shortEn: 'Redeemed',
    badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300',
  },
  admin_adjust: {
    vi: 'Điều chỉnh từ Admin',
    en: 'Admin Adjustment',
    shortVi: 'Admin',
    shortEn: 'Admin',
    badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  },
};

export function resolveSpecialPromoRule(codeRaw: string): {
  dtype: 'percent' | 'fixed' | 'free_shipping';
  val: number;
  min: number;
  max: number;
  vi: string;
  en: string;
  oneTimeExternal?: boolean;
} | null {
  const code = String(codeRaw || '').trim().toUpperCase();
  if (!code) return null;
  if (/^ROAR-TOP-[A-Z0-9]{4,8}$/.test(code)) {
    return { dtype: 'fixed', val: 15000, min: 99000, max: 15000, vi: 'Arrow Cube 3D · Free Topping (-15.000₫)', en: 'Arrow Cube 3D · Free Topping', oneTimeExternal: true };
  }
  if (/^ROAR-10P-[A-Z0-9]{4,8}$/.test(code)) {
    return { dtype: 'percent', val: 10, min: 199000, max: 60000, vi: 'Arrow Cube 3D · Giảm 10%', en: 'Arrow Cube 3D · 10% OFF', oneTimeExternal: true };
  }
  if (/^ROAR-UP-[A-Z0-9]{4,8}$/.test(code)) {
    return { dtype: 'free_shipping', val: 35000, min: 150000, max: 35000, vi: 'Arrow Cube 3D · Free Upsize / Freeship', en: 'Arrow Cube 3D · Free Shipping', oneTimeExternal: true };
  }
  if (/^ROAR-25K-[A-Z0-9]{4,8}$/.test(code)) {
    return { dtype: 'fixed', val: 25000, min: 220000, max: 25000, vi: 'Arrow Cube 3D · Giảm 25.000₫', en: 'Arrow Cube 3D · 25,000 VND OFF', oneTimeExternal: true };
  }
  if (/^ROAR-VIP-[A-Z0-9]{4,8}$/.test(code)) {
    return { dtype: 'fixed', val: 60000, min: 450000, max: 60000, vi: 'Arrow Cube 3D · VIP (-60.000₫)', en: 'Arrow Cube 3D · VIP (-60,000 VND)', oneTimeExternal: true };
  }
  if (/^ROAR-BDAY-[A-Z0-9]{4,10}$/.test(code)) {
    return { dtype: 'percent', val: 20, min: 199000, max: 120000, vi: 'Ưu Đãi Sinh Nhật ROAR Club · Giảm 20%', en: 'ROAR Birthday Club · 20% OFF' };
  }
  const map: Record<string, { dtype: 'percent' | 'fixed' | 'free_shipping'; val: number; min: number; max: number; vi: string; en: string }> = {
    ROARREF50K: { dtype: 'fixed', val: 50000, min: 200000, max: 50000, vi: 'Ưu Đãi Bạn Mới Giới Thiệu · Giảm 50.000₫', en: 'Referral Welcome · 50,000 VND OFF' },
    ROARREF100: { dtype: 'fixed', val: 30000, min: 150000, max: 30000, vi: 'Mốc Mời Bạn (1/10) · Giảm 30.000₫', en: 'Referral Milestone (1/10) · 30,000 VND OFF' },
    ROARFREESHIP30: { dtype: 'free_shipping', val: 35000, min: 100000, max: 35000, vi: 'Mốc Mời Bạn (5/10) · Miễn Phí Vận Chuyển', en: 'Referral Milestone (5/10) · Free Shipping' },
    ROARFREE250: { dtype: 'fixed', val: 120000, min: 250000, max: 120000, vi: 'Mốc Mời Bạn (10/10) · Quà 250g Specialty (-120.000₫)', en: 'Referral Milestone (10/10) · Free 250g Gift' },
    ROARFRIEND30K: { dtype: 'fixed', val: 30000, min: 149000, max: 30000, vi: 'Tiếp Sức Rương Quà Bạn Bè · Giảm 30.000₫', en: 'Friend Chest Boost · 30,000 VND OFF' },
    ROARBOOST100: { dtype: 'fixed', val: 100000, min: 350000, max: 100000, vi: 'Mở Khóa Rương Quà 3/3 · Giảm 100.000₫', en: 'Co-op Chest 3/3 · 100,000 VND OFF' },
    ROARGROUP10: { dtype: 'percent', val: 10, min: 300000, max: 250000, vi: 'Đặt Đơn Nhóm / Mua Chung · Giảm 10%', en: 'Office Group Order · 10% OFF' },
    ROARGROUP15: { dtype: 'percent', val: 15, min: 600000, max: 450000, vi: 'Đặt Đơn Nhóm / Mua Chung · Giảm 15%', en: 'Office Group Order · 15% OFF' },
    ROARCOMBO10: { dtype: 'percent', val: 10, min: 180000, max: 120000, vi: 'Combo Ghép Cặp Cà Phê × Hạt · Giảm 10%', en: 'Coffee × Nuts Pairing Combo · 10% OFF' },
    ROARCOMBO12: { dtype: 'percent', val: 12, min: 250000, max: 180000, vi: 'Ưu Đãi Bộ Combo ROAR · Giảm 12%', en: 'ROAR Curated Combo · 12% OFF' },
    ROARDROP10: { dtype: 'percent', val: 10, min: 150000, max: 120000, vi: 'Live Roast Drop Mốc 10 Người · Giảm 10%', en: 'Live Roast Drop Tier 1 · 10% OFF' },
    ROARDROP18: { dtype: 'percent', val: 18, min: 180000, max: 220000, vi: 'Live Roast Drop Mốc 25 Người · Giảm 18%', en: 'Live Roast Drop Tier 2 · 18% OFF' },
    ROARDROP25: { dtype: 'percent', val: 25, min: 200000, max: 300000, vi: 'Live Roast Drop Mốc 50 Người · Giảm 25%', en: 'Live Roast Drop Max Tier · 25% OFF' },
    ROARBLIND4: { dtype: 'percent', val: 10, min: 150000, max: 100000, vi: 'Mốc 4/8 Linh Vật Blind-Box · Giảm 10%', en: '4/8 Mascot Blind-Box Milestone · 10% OFF' },
    ROARFULL8: { dtype: 'fixed', val: 150000, min: 350000, max: 150000, vi: 'Full Bộ 8 Linh Vật Blind-Box · Giảm 150.000₫', en: 'Full 8/8 Mascot Set · 150,000 VND OFF' },
    ROARTAROT15: { dtype: 'percent', val: 15, min: 149000, max: 80000, vi: 'Quẻ Cà Phê Hôm Nay · Giảm 15%', en: 'Daily Coffee Tarot · 15% OFF' },
    ROARPASS10: { dtype: 'percent', val: 10, min: 149000, max: 60000, vi: 'Hộ Chiếu Cà Phê (3/8) · Giảm 10%', en: 'Coffee Passport (3/8) · 10% OFF' },
    ROARPASS50K: { dtype: 'fixed', val: 50000, min: 299000, max: 50000, vi: 'Hộ Chiếu Cà Phê (6/8) · Giảm 50.000₫', en: 'Coffee Passport (6/8) · 50,000 VND OFF' },
    ROARPASSVIP: { dtype: 'fixed', val: 150000, min: 350000, max: 150000, vi: 'Hộ Chiếu Cà Phê (8/8) · Đặc Quyền Master (-150.000₫)', en: 'Coffee Passport Master · 150,000 VND OFF' },
    ROARLOC50K: { dtype: 'fixed', val: 50000, min: 350000, max: 50000, vi: 'Bao Lì Xì Chia Lộc · Giảm 50.000₫', en: 'ROAR Lucky Envelope · 50,000 VND OFF' },
    ROARLOC25K: { dtype: 'fixed', val: 25000, min: 199000, max: 25000, vi: 'Bao Lì Xì Chia Lộc · Giảm 25.000₫', en: 'ROAR Lucky Envelope · 25,000 VND OFF' },
    ROARLOC10: { dtype: 'percent', val: 10, min: 149000, max: 60000, vi: 'Bao Lì Xì Chia Lộc · Giảm 10%', en: 'ROAR Lucky Envelope · 10% OFF' },
    ROARLOCSHIP: { dtype: 'free_shipping', val: 35000, min: 120000, max: 35000, vi: 'Bao Lì Xì Chia Lộc · Freeship Toàn Quốc', en: 'ROAR Lucky Envelope · Free Shipping' },
    ROARRECIPE15: { dtype: 'percent', val: 15, min: 199000, max: 75000, vi: 'Cuộc Thi Công Thức Pha Chế · Giảm 15%', en: 'Brew Recipe Contest · 15% OFF' },
    ROARMAP10: { dtype: 'percent', val: 10, min: 150000, max: 100000, vi: 'Check-in Bản Đồ Việt Nam ROAR · Giảm 10%', en: 'Vietnam Coffee Map Check-in · 10% OFF' },
  };
  return map[code] || null;
}
