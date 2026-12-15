export type CanonicalTierName = 'ROAR Member' | 'ROAR Silver' | 'ROAR Gold' | 'ROAR Reserve';

export interface RoarMembershipTier {
  key: 'member' | 'silver' | 'gold' | 'reserve';
  name: CanonicalTierName;
  shortVi: string;
  shortEn: string;
  labelVi: string;
  labelEn: string;
  minSpendVnd: number;
  minPoints: number;
  multiplier: number;
  multiplierLabel: string;
  benefitsVi: string[];
  benefitsEn: string[];
}

export const ROAR_MEMBERSHIP_TIERS: RoarMembershipTier[] = [
  {
    key: 'member',
    name: 'ROAR Member',
    shortVi: 'Member',
    shortEn: 'Member',
    labelVi: 'Thành viên ROAR (Member)',
    labelEn: 'ROAR Member',
    minSpendVnd: 0,
    minPoints: 0,
    multiplier: 1.0,
    multiplierLabel: '1.0x',
    benefitsVi: [
      'Tích 1.0x điểm cho mọi đơn hàng hợp lệ (1 điểm / 10.000₫)',
      'Nạp Ví ROAR tặng thưởng +10% đến +30%',
      'Nhận mã ưu đãi chào mừng & bản tin mùa vụ',
    ],
    benefitsEn: [
      'Earn 1.0x points on every eligible order (1 pt / 10,000 VND)',
      'ROAR Wallet top-up bonuses from +10% to +30%',
      'Welcome voucher & seasonal harvest dispatches',
    ],
  },
  {
    key: 'silver',
    name: 'ROAR Silver',
    shortVi: 'Silver',
    shortEn: 'Silver',
    labelVi: 'ROAR Bạc (Silver)',
    labelEn: 'ROAR Silver',
    minSpendVnd: 3000000,
    minPoints: 300,
    multiplier: 1.25,
    multiplierLabel: '1.25x',
    benefitsVi: [
      'Nhân 1.25x tốc độ tích điểm thưởng mọi đơn hàng',
      'Ưu đãi sinh nhật giảm 15% toàn giỏ hàng',
      'Freeship cho đơn hàng từ 400.000₫',
    ],
    benefitsEn: [
      '1.25x accelerated reward points multiplier',
      '15% birthday month discount storewide',
      'Complimentary shipping on orders from 400,000 VND',
    ],
  },
  {
    key: 'gold',
    name: 'ROAR Gold',
    shortVi: 'Gold',
    shortEn: 'Gold',
    labelVi: 'ROAR Vàng (Gold)',
    labelEn: 'ROAR Gold',
    minSpendVnd: 10000000,
    minPoints: 1000,
    multiplier: 1.5,
    multiplierLabel: '1.5x',
    benefitsVi: [
      'Nhân 1.5x điểm thưởng mọi giao dịch',
      'Freeship mọi đơn hàng toàn quốc không giới hạn',
      'Quyền mua sớm các mẻ rang giới hạn Cầu Đất',
    ],
    benefitsEn: [
      '1.5x reward points on all purchases',
      'Unlimited complimentary nationwide shipping',
      'Early access to limited Cầu Đất micro-lots',
    ],
  },
  {
    key: 'reserve',
    name: 'ROAR Reserve',
    shortVi: 'Reserve',
    shortEn: 'Reserve',
    labelVi: 'ROAR Thượng Hạng (Reserve)',
    labelEn: 'ROAR Reserve (VIP)',
    minSpendVnd: 25000000,
    minPoints: 2500,
    multiplier: 2.0,
    multiplierLabel: '2.0x',
    benefitsVi: [
      'Nhân 2.0x điểm thưởng cao nhất hệ thống',
      'Đặc quyền Signature Reserve & quà tặng VIP cuối năm',
      'Chuyên viên Barista & Quà tặng doanh nghiệp riêng',
    ],
    benefitsEn: [
      'Maximum 2.0x reward points multiplier',
      'Signature Reserve privileges & annual VIP gift box',
      'Dedicated Barista & executive gifting concierge',
    ],
  },
];

export function normalizeMembershipTierName(raw?: string | null): CanonicalTierName {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return 'ROAR Member';
  if (
    clean.includes('reserve') ||
    clean.includes('thượng hạng') ||
    clean.includes('thuong hang') ||
    clean.includes('platinum') ||
    clean.includes('bạch kim')
  ) {
    return 'ROAR Reserve';
  }
  if (clean.includes('gold') || clean.includes('vàng') || clean.includes('vang')) {
    return 'ROAR Gold';
  }
  if (clean.includes('silver') || clean.includes('bạc') || clean.includes('bac')) {
    return 'ROAR Silver';
  }
  return 'ROAR Member';
}

export function getTierIndexByName(raw?: string | null): number {
  const canonical = normalizeMembershipTierName(raw);
  const idx = ROAR_MEMBERSHIP_TIERS.findIndex((t) => t.name === canonical);
  return idx >= 0 ? idx : 0;
}

export function resolveEarnedTierIndex(params: {
  lifetimeSpendVnd?: number;
  lifetimePoints?: number;
}): number {
  const spend = Math.max(0, Number(params.lifetimeSpendVnd || 0));
  const points = Math.max(0, Number(params.lifetimePoints || 0));
  let idx = 0;
  for (let i = ROAR_MEMBERSHIP_TIERS.length - 1; i >= 0; i--) {
    if (spend >= ROAR_MEMBERSHIP_TIERS[i].minSpendVnd || points >= ROAR_MEMBERSHIP_TIERS[i].minPoints) {
      idx = i;
      break;
    }
  }
  return idx;
}

export function resolveEffectiveMembershipTier(params: {
  currentTierName?: string | null;
  lifetimeSpendVnd?: number;
  lifetimePoints?: number;
}) {
  const explicitIdx = getTierIndexByName(params.currentTierName);
  const earnedIdx = resolveEarnedTierIndex(params);
  const activeIdx = Math.max(explicitIdx, earnedIdx);
  const tier = ROAR_MEMBERSHIP_TIERS[activeIdx] || ROAR_MEMBERSHIP_TIERS[0];
  const nextTier = activeIdx < ROAR_MEMBERSHIP_TIERS.length - 1 ? ROAR_MEMBERSHIP_TIERS[activeIdx + 1] : null;
  return {
    tier,
    activeIdx,
    explicitIdx,
    earnedIdx,
    nextTier,
    isManuallyElevated: explicitIdx > earnedIdx,
  };
}

export function getTierDisplayName(raw?: string | null, lang: 'vi' | 'en' = 'vi'): string {
  const canonical = normalizeMembershipTierName(raw);
  const found = ROAR_MEMBERSHIP_TIERS.find((t) => t.name === canonical) || ROAR_MEMBERSHIP_TIERS[0];
  return lang === 'en' ? found.labelEn : found.labelVi;
}

export interface UnifiedCardCharterItem {
  id: 'roar_club' | 'member_card' | 'neighbor_pass' | 'cafe_stamp';
  codePrefix: string;
  roleVi: string;
  roleEn: string;
  titleVi: string;
  titleEn: string;
  scopeVi: string;
  scopeEn: string;
  keyBenefitsVi: string[];
  keyBenefitsEn: string[];
  syncRuleVi: string;
  syncRuleEn: string;
}

export interface CharterStackingRule {
  id: string;
  type: 'allowed' | 'single_best' | 'retention';
  titleVi: string;
  titleEn: string;
  detailVi: string;
  detailEn: string;
}

export const ROAR_UNIFIED_CHARTER: {
  version: string;
  pointEarnRateVi: string;
  pointEarnRateEn: string;
  pointRedeemRateVi: string;
  pointRedeemRateEn: string;
  activationBonusPoints: number;
  pillars: UnifiedCardCharterItem[];
  stackingRules: CharterStackingRule[];
} = {
  version: '2026.2',
  pointEarnRateVi: '10.000₫ chi tiêu = 1 điểm gốc × Hệ số hạng ROAR Club (1.0x – 2.0x)',
  pointEarnRateEn: '10,000 VND spend = 1 base point × ROAR Club tier multiplier (1.0x – 2.0x)',
  pointRedeemRateVi: '1 điểm ROAR = 100₫ quy đổi trực tiếp vào Ví ROAR hoặc trừ tiền đơn hàng',
  pointRedeemRateEn: '1 ROAR point = 100 VND convertible to ROAR Wallet or checkout discount',
  activationBonusPoints: 25,
  pillars: [
    {
      id: 'roar_club',
      codePrefix: 'ROAR-ID',
      roleVi: 'Hệ sinh thái hạng trung tâm',
      roleEn: 'Core Loyalty Ecosystem',
      titleVi: 'ROAR Club (4 Hạng Tích Lũy)',
      titleEn: 'ROAR Club (4 Cumulative Tiers)',
      scopeVi: 'Toàn bộ Online, Chuỗi Quán ROAR, Mini-Game & Trang Trại ROAR',
      scopeEn: 'Online Store, ROAR Café Chain, Mini-Games & ROAR Farm',
      keyBenefitsVi: [
        '4 bậc thống nhất: Member (1.0x) → Silver (1.25x) → Gold (1.5x) → Reserve (2.0x)',
        '1 tài khoản duy nhất gom chung điểm thưởng, Ví ROAR, lịch sử đơn & hạng',
        'Xét nâng hạng tự động ngay khi đạt mốc chi tiêu hoặc tổng điểm tích lũy',
      ],
      keyBenefitsEn: [
        '4 unified tiers: Member (1.0x) → Silver (1.25x) → Gold (1.5x) → Reserve (2.0x)',
        'One unified account pools points, ROAR Wallet, orders & tier status',
        'Automatic instant tier upgrade once spend or lifetime points threshold is met',
      ],
      syncRuleVi: 'Mọi thẻ con đều liên kết trực tiếp về 1 hồ sơ ROAR Club duy nhất.',
      syncRuleEn: 'All sub-passes automatically sync into one single ROAR Club profile.',
    },
    {
      id: 'member_card',
      codePrefix: 'RC26-XXXX-XXXX',
      roleVi: 'Thẻ định danh gốc (Bắt buộc/Mặc định)',
      roleEn: 'Primary Identity Card (Default)',
      titleVi: 'Thẻ Thành Viên ROAR Club',
      titleEn: 'ROAR Club Membership Card',
      scopeVi: 'Quét QR tại quầy, nhận diện hạng toàn quốc & Trang Trại ROAR',
      scopeEn: 'In-store QR check-in, nationwide tier ID & ROAR Farm access',
      keyBenefitsVi: [
        'Tự động đổi màu & hệ số điểm (1.0x → 2.0x) theo hạng ROAR Club của bạn',
        'Tặng +25 điểm kích hoạt lần đầu & mã chào mừng ROARWELCOME10 (-10%)',
        'Định danh nhận cây cà phê Tây Nguyên & ưu tiên sự kiện mùa vụ',
      ],
      keyBenefitsEn: [
        'Automatically upgrades look & multiplier (1.0x → 2.0x) with your ROAR Club tier',
        '+25 bonus points on first activation & ROARWELCOME10 (-10%) welcome voucher',
        'Identifies your Highland coffee tree adoption & seasonal farm events',
      ],
      syncRuleVi: 'Tự động cấp kèm khi bạn kích hoạt Thẻ Hàng Xóm ROAR (nếu chưa có).',
      syncRuleEn: 'Automatically issued alongside ROAR Neighbor Pass if not yet held.',
    },
    {
      id: 'neighbor_pass',
      codePrefix: 'RN26-XXXX-XXXX',
      roleVi: 'Đặc quyền cộng thêm nội khu (Add-on)',
      roleEn: 'Local Community Add-On Pass',
      titleVi: 'Thẻ Hàng Xóm ROAR',
      titleEn: 'ROAR Neighbor Pass',
      scopeVi: 'Cư dân & khối văn phòng lân cận điểm bán / xưởng rang ROAR',
      scopeEn: 'Residents & offices near ROAR Roastery / Café hubs',
      keyBenefitsVi: [
        'Ưu đãi nội khu -12% (ROARNEIGHBOR12) & giao nóng 0₫ ship trong khu vực',
        'Tặng 01 ly thử mẻ rang mới miễn phí mỗi tháng & ghế ưu tiên Cupping Thứ 7',
        'Tặng +25 điểm kích hoạt lần đầu và giữ nguyên hệ số tích điểm ROAR Club',
      ],
      keyBenefitsEn: [
        '12% local privilege (ROARNEIGHBOR12) & 0 VND local hot delivery',
        '1 complimentary monthly new-roast tasting cup & Saturday Cupping priority',
        '+25 first-time activation points while keeping full ROAR Club tier earning',
      ],
      syncRuleVi: 'Nằm TRONG ROAR Club: 100% đơn dùng Thẻ Hàng Xóm vẫn tích điểm & nâng hạng Silver/Gold/Reserve.',
      syncRuleEn: 'Part of ROAR Club: 100% of Neighbor Pass orders earn tier points and upgrade progress.',
    },
    {
      id: 'cafe_stamp',
      codePrefix: 'STAMP 9+1',
      roleVi: 'Tích tem đồ uống tại quầy',
      roleEn: 'In-Café Drink Stamp Card',
      titleVi: 'Thẻ Tích Tem Chuỗi Quán (9 Tặng 1)',
      titleEn: 'ROAR Café Chain Stamp (Buy 9 Get 1)',
      scopeVi: 'Áp dụng đồng thời tại tất cả quầy thuộc Chuỗi Quán ROAR',
      scopeEn: 'Valid across all participating ROAR Café Chain counters',
      keyBenefitsVi: [
        'Mỗi ly đồ uống tại quầy tích 01 tem điện tử — đủ 9 tem tặng 01 ly miễn phí',
        'Quét chung 1 mã QR của Thẻ Thành Viên (RC26) hoặc Thẻ Hàng Xóm (RN26)',
        'Không cần mang thẻ giấy, tự động lưu lịch sử ngay trong tài khoản',
      ],
      keyBenefitsEn: [
        'Earn 1 digital stamp per handcrafted drink — 9 stamps unlock 1 free drink',
        'Uses the exact same QR from your RC26 Member Card or RN26 Neighbor Pass',
        'Paperless tracking synced automatically to your ROAR Club account',
      ],
      syncRuleVi: 'Tích tem song song với điểm thưởng ROAR Club trên cùng hóa đơn tại quầy.',
      syncRuleEn: 'Earns stamps in parallel with ROAR Club points on the same counter bill.',
    },
  ],
  stackingRules: [
    {
      id: 'stack_points_tier',
      type: 'allowed',
      titleVi: 'Cộng dồn Điểm, Nâng Hạng & Tem 9+1',
      titleEn: 'Points, Tier Spend & 9+1 Stamps Always Stack',
      detailVi:
        'Khi dùng Thẻ Hàng Xóm (RN26) để giảm 12% hoặc 0₫ ship nội khu, đơn hàng vẫn được cộng đủ điểm thưởng theo hệ số hạng ROAR Club (1.0x–2.0x), cộng vào doanh số xét hạng Silver/Gold/Reserve và cộng tem 9+1 tại quầy.',
      detailEn:
        'Using ROAR Neighbor Pass (RN26) for 12% off or free local delivery still earns full ROAR Club tier points (1.0x–2.0x), counts toward Silver/Gold/Reserve upgrades, and adds Café 9+1 stamps.',
    },
    {
      id: 'stack_wallet',
      type: 'allowed',
      titleVi: 'Cộng dồn Ví ROAR & Đổi Điểm Trực Tiếp',
      titleEn: 'ROAR Wallet & Points Redemption Stack Freely',
      detailVi:
        'Số dư Ví ROAR (gồm thưởng nạp ví +10% đến +30%) và Điểm thưởng quy đổi (1 điểm = 100₫) được dùng đồng thời cùng ưu đãi Thẻ Hàng Xóm hoặc mã giảm giá đơn hàng.',
      detailEn:
        'ROAR Wallet balance (including +10% to +30% top-up bonuses) and redeemed points (1 pt = 100 VND) stack with Neighbor Pass perks or promo codes.',
    },
    {
      id: 'single_promo_percent',
      type: 'single_best',
      titleVi: 'Chọn 01 Mã Giảm Giá % Tốt Nhất / Đơn Hàng',
      titleEn: 'Best Single % Promo Code Per Order',
      detailVi:
        'Mỗi đơn hàng áp dụng tối đa 01 mã giảm giá theo % (ví dụ ROARNEIGHBOR12 -12%, ROARWELCOME10 -10%, mã Sinh nhật -15%/-20% hoặc mã Mini-Game) — hệ thống luôn ưu tiên mã mang lại mức giảm tốt nhất cho bạn.',
      detailEn:
        'Each order accepts one percentage discount code (e.g. ROARNEIGHBOR12 -12%, ROARWELCOME10 -10%, Birthday -15%/-20%, or Mini-Game voucher) — always pick your highest savings.',
    },
    {
      id: 'tier_retention',
      type: 'retention',
      titleVi: 'Hiệu Lực Hạng 12 Tháng & Bảo Toàn Thẻ',
      titleEn: '12-Month Tier Protection & Unified ID',
      detailVi:
        'Hạng ROAR Club được giữ nguyên tối thiểu 12 tháng kể từ ngày nâng hạng. Điểm thưởng kích hoạt (+25đ/loại thẻ) áp dụng 01 lần duy nhất cho Thẻ RC26 và 01 lần duy nhất cho Thẻ RN26 trên mỗi tài khoản.',
      detailEn:
        'Your ROAR Club tier stays active for at least 12 months from upgrade. Activation bonuses (+25 pts per card type) apply once for RC26 and once for RN26 per account.',
    },
  ],
};

