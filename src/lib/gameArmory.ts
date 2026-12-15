// ============================================================================
// ROAR COFFEE® — GAME ARMORY, WEAPONS & ITEM SHOP ENGINE
// Supports equipping weapons, armor, mascot relics, and battle consumables
// purchased via Tiền ROAR (ROAR Coins), Điểm ROAR (Member Points), or Vouchers.
// ============================================================================

export type ArmorySlot = 'weapon' | 'armor' | 'relic' | 'consumable';
export type ArmoryRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';

export interface ArmoryItem {
  id: string;
  slot: ArmorySlot;
  rarity: ArmoryRarity;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  descVi: string;
  descEn: string;
  iconKey:
    | 'cue'
    | 'crossbow'
    | 'blade'
    | 'dragon_cannon'
    | 'cloak'
    | 'panther_armor'
    | 'dragon_aegis'
    | 'tiger_seal'
    | 'eagle_eye'
    | 'sovereign_orb'
    | 'elixir_2x'
    | 'shield_charm'
    | 'coin_magnet'
    | 'mystery_crate';
  accentColor: string;
  priceCoins: number; // Tiền ROAR
  pricePoints: number; // Điểm ROAR (Member Points)
  voucherEligible?: boolean; // Can be unlocked directly with a ROAR Voucher
  power: number;
  scoreBonusPct: number; // e.g., 15 => +15% score across all games
  coinBonusPct: number; // e.g., 10 => +10% Tiền ROAR earned
  luckBonusPct: number; // e.g., 8 => +8% crit / luck flavor
  consumableEffect?: 'score_2x' | 'shield_boost' | 'coin_2x' | 'crate';
}

export interface ArmoryState {
  roarCoins: number; // Tiền ROAR
  guestPoints: number; // Local Điểm ROAR wallet for guests / bonus earned
  pointsSpentLocal: number; // Tracks local member point deductions if offline
  ownedIds: string[];
  equipped: {
    weapon: string;
    armor: string | null;
    relic: string | null;
  };
  consumables: Record<string, number>;
  armedConsumables: string[]; // Consumables activated for next game match
  redeemedVouchers: string[];
  totalBattlesBoosted: number;
  history: Array<{
    id: string;
    at: number;
    labelVi: string;
    labelEn: string;
    deltaText: string;
  }>;
}

export interface ComputedArmoryBuffs {
  totalPower: number;
  scoreBonusPct: number;
  coinBonusPct: number;
  luckBonusPct: number;
  scoreMultiplier: number; // Includes armed 2x elixir
  coinMultiplier: number; // Includes armed 2x coin magnet
  hasShieldArmed: boolean;
  equippedWeapon: ArmoryItem;
  equippedArmor: ArmoryItem | null;
  equippedRelic: ArmoryItem | null;
}

const STORAGE_KEY = 'roar_game_armory_state_v1';

export const ARMORY_CATALOG: ArmoryItem[] = [
  // ==================== WEAPONS (VŨ KHÍ CHỦ LỰC) ====================
  {
    id: 'wpn_ebony_cue',
    slot: 'weapon',
    rarity: 'common',
    nameVi: 'Gậy Cơ Gỗ Mun Tây Nguyên',
    nameEn: 'Highland Ebony Cue',
    subtitleVi: 'Vũ khí khởi đầu · Chuẩn mực & cân bằng',
    subtitleEn: 'Starter Weapon · Precision & Balance',
    descVi: 'Chế tác từ gỗ mun Đắk Lắk và đồng thau, giúp tăng nhẹ điểm chuẩn trong mọi ván đấu.',
    descEn: 'Crafted from Dak Lak ebony and brushed brass for steady bonus points in every match.',
    iconKey: 'cue',
    accentColor: '#94A3B8',
    priceCoins: 0,
    pricePoints: 0,
    power: 120,
    scoreBonusPct: 5,
    coinBonusPct: 5,
    luckBonusPct: 2,
  },
  {
    id: 'wpn_tiger_crossbow',
    slot: 'weapon',
    rarity: 'rare',
    nameVi: 'Nỏ Phá Thành Lôi Hổ',
    nameEn: 'Thunder Tiger Siege Bow',
    subtitleVi: 'Linh khí Bộ Lạc Hổ · Bắn phá cực mạnh',
    subtitleEn: 'Tiger Clan Weapon · Heavy Impact',
    descVi: 'Tăng uy lực công phá cho Rồng Phá Thành, Bida 8 Bi và mọi tựa game hành động, cộng +14% điểm.',
    descEn: 'Supercharges Siege Slingshot, Billiards, and arcade runs with +14% score and +10% ROAR Coins.',
    iconKey: 'crossbow',
    accentColor: '#38BDF8',
    priceCoins: 650,
    pricePoints: 65,
    power: 340,
    scoreBonusPct: 14,
    coinBonusPct: 10,
    luckBonusPct: 5,
  },
  {
    id: 'wpn_lion_blade',
    slot: 'weapon',
    rarity: 'epic',
    nameVi: 'Hoàng Kim Kiếm Sư Tử',
    nameEn: 'Golden Lion Greatsword',
    subtitleVi: 'Bảo kiếm Vương Giả · Bứt phá bảng vàng',
    subtitleEn: 'Royal Crest Blade · Leaderboard Surge',
    descVi: 'Rèn từ ánh lửa rang 215°C, cộng +24% điểm tổng kết và +18% Tiền ROAR sau mỗi lượt chơi.',
    descEn: 'Forged in 215°C roaster fire for +24% final score and +18% ROAR Coins per match.',
    iconKey: 'blade',
    accentColor: '#A855F7',
    priceCoins: 1450,
    pricePoints: 145,
    voucherEligible: true,
    power: 680,
    scoreBonusPct: 24,
    coinBonusPct: 18,
    luckBonusPct: 10,
  },
  {
    id: 'wpn_dragon_cannon',
    slot: 'weapon',
    rarity: 'legendary',
    nameVi: 'Long Hỏa Pháo Rồng Thăng Long',
    nameEn: 'Imperial Dragon Plasma Cannon',
    subtitleVi: 'Thần binh Song Đỉnh · Uy chấn 53 đấu trường',
    subtitleEn: 'Sovereign Superweapon · Dominates All 53 Games',
    descVi: 'Vũ khí tối thượng mang hào khí Rồng Việt: tăng +38% Điểm trận đấu, +30% Tiền ROAR và +18% Vận may.',
    descEn: 'Ultimate Imperial Dragon armament granting +38% Score, +30% ROAR Coins, and +18% Luck.',
    iconKey: 'dragon_cannon',
    accentColor: '#F59E0B',
    priceCoins: 2800,
    pricePoints: 280,
    voucherEligible: true,
    power: 1250,
    scoreBonusPct: 38,
    coinBonusPct: 30,
    luckBonusPct: 18,
  },

  // ==================== ARMOR & SHIELDS (GIÁP & KHIÊN) ====================
  {
    id: 'arm_roast_cloak',
    slot: 'armor',
    rarity: 'rare',
    nameVi: 'Áo Choàng Hạt Rang Mộc',
    nameEn: 'Pure Roast Cloak',
    subtitleVi: 'Phòng hộ nhẹ · Bền bỉ từng màn',
    subtitleEn: 'Light Guard · Steady Endurance',
    descVi: 'Giữ nhịp combo ổn định trong Xếp Gạch, Cờ Vua và Solitaire, cộng +10% điểm & +10% Tiền ROAR.',
    descEn: 'Keeps streaks steady in Tetrix, Chess, and Solitaire with +10% Score & +10% ROAR Coins.',
    iconKey: 'cloak',
    accentColor: '#22C55E',
    priceCoins: 550,
    pricePoints: 55,
    power: 280,
    scoreBonusPct: 10,
    coinBonusPct: 10,
    luckBonusPct: 4,
  },
  {
    id: 'arm_panther_obsidian',
    slot: 'armor',
    rarity: 'epic',
    nameVi: 'Giáp Hắc Báo Obsidian',
    nameEn: 'Black Panther Obsidian Mail',
    subtitleVi: 'Tuyệt tác Báo Đen · Phản xạ siêu tốc',
    subtitleEn: 'Black Panther Edition · Shadow Reflex',
    descVi: 'Lớp giáp đen huyền – vàng champagne cộng +20% Điểm số và +16% Tiền ROAR toàn hệ thống.',
    descEn: 'Obsidian-gold Sovereign mail delivering +20% Score and +16% ROAR Coins across every game.',
    iconKey: 'panther_armor',
    accentColor: '#C6A667',
    priceCoins: 1550,
    pricePoints: 155,
    voucherEligible: true,
    power: 720,
    scoreBonusPct: 20,
    coinBonusPct: 16,
    luckBonusPct: 10,
  },
  {
    id: 'arm_dragon_aegis',
    slot: 'armor',
    rarity: 'legendary',
    nameVi: 'Thánh Giáp Long Lân Kim Cương',
    nameEn: 'Imperial Dragon Scale Aegis',
    subtitleVi: 'Bất bại trước mọi Boss & Cao thủ',
    subtitleEn: 'Invincible Aegis vs Bosses & Grandmasters',
    descVi: 'Vảy rồng ngọc lục bảo nạm vàng ròng, cộng +30% Điểm số, +25% Tiền ROAR và +15% May mắn.',
    descEn: 'Emerald-gold dragon scales boosting Score by +30%, ROAR Coins by +25%, and Luck by +15%.',
    iconKey: 'dragon_aegis',
    accentColor: '#10B981',
    priceCoins: 2600,
    pricePoints: 260,
    voucherEligible: true,
    power: 1120,
    scoreBonusPct: 30,
    coinBonusPct: 25,
    luckBonusPct: 15,
  },

  // ==================== MASCOT RELICS (ẤN LINH VẬT) ====================
  {
    id: 'rel_tiger_seal',
    slot: 'relic',
    rarity: 'rare',
    nameVi: 'Ấn Hổ Đậm Bản Lĩnh',
    nameEn: 'Bold Tiger Crest',
    subtitleVi: 'Bùa hộ mệnh Robusta Cư M’gar',
    subtitleEn: 'Cu M’gar Robusta Talisman',
    descVi: 'Kích hoạt năng lượng bứt tốc, cộng +12% Điểm combo & +12% Tiền ROAR mỗi ván.',
    descEn: 'Unleashes relentless focus with +12% combo score & +12% ROAR Coins.',
    iconKey: 'tiger_seal',
    accentColor: '#F97316',
    priceCoins: 700,
    pricePoints: 70,
    power: 350,
    scoreBonusPct: 12,
    coinBonusPct: 12,
    luckBonusPct: 6,
  },
  {
    id: 'rel_eagle_eye',
    slot: 'relic',
    rarity: 'epic',
    nameVi: 'Thiên Nhãn Đại Bàng Cầu Đất',
    nameEn: 'Cau Dat Eagle Eye Relic',
    subtitleVi: 'Tầm nhìn sắc bén 1.500m · Chuẩn xác tuyệt đối',
    subtitleEn: '1,500m Highland Vision · Pinpoint Precision',
    descVi: 'Cộng +20% Điểm trí tuệ (Cờ Vua, Bida, Solitaire, Xếp Gạch) và +20% Tiền ROAR.',
    descEn: 'Sharpens precision in Chess, Billiards, Solitaire & Tetrix with +20% Score & +20% Coins.',
    iconKey: 'eagle_eye',
    accentColor: '#06B6D4',
    priceCoins: 1400,
    pricePoints: 140,
    voucherEligible: true,
    power: 690,
    scoreBonusPct: 20,
    coinBonusPct: 20,
    luckBonusPct: 12,
  },
  {
    id: 'rel_sovereign_orb',
    slot: 'relic',
    rarity: 'mythic',
    nameVi: 'Ngọc Ấn Song Đỉnh Báo – Rồng',
    nameEn: 'Twin Sovereign Panther–Dragon Orb',
    subtitleVi: 'Thần vật Thần Thoại · Đỉnh cao 8 Linh Vật',
    subtitleEn: 'Mythic Relic · Pinnacle of the 8 Mascots',
    descVi: 'Hợp nhất sức mạnh Báo Đen & Rồng Thăng Long: +45% Điểm trận đấu, +35% Tiền ROAR, +25% Vận may!',
    descEn: 'Unites Black Panther & Imperial Dragon for +45% Score, +35% ROAR Coins, and +25% Luck!',
    iconKey: 'sovereign_orb',
    accentColor: '#F43F5E',
    priceCoins: 3600,
    pricePoints: 360,
    voucherEligible: true,
    power: 1650,
    scoreBonusPct: 45,
    coinBonusPct: 35,
    luckBonusPct: 25,
  },

  // ==================== CONSUMABLES (VẬT PHẨM TIÊU HAO) ====================
  {
    id: 'con_score_2x',
    slot: 'consumable',
    rarity: 'rare',
    nameVi: 'Tinh Chất Espresso ×2 Điểm',
    nameEn: '2× Score Espresso Elixir',
    subtitleVi: 'Dùng cho 1 trận · Nhân đôi điểm tổng kết',
    subtitleEn: '1-Match Buff · Doubles Final Score',
    descVi: 'Kích hoạt trước khi chơi để nhân 2.0× điểm số đạt được, dễ dàng vượt mốc nhận quà lớn!',
    descEn: 'Arm before playing to multiply your match score by 2.0× and smash reward thresholds!',
    iconKey: 'elixir_2x',
    accentColor: '#F59E0B',
    priceCoins: 280,
    pricePoints: 28,
    power: 200,
    scoreBonusPct: 100,
    coinBonusPct: 0,
    luckBonusPct: 5,
    consumableEffect: 'score_2x',
  },
  {
    id: 'con_golden_shield',
    slot: 'consumable',
    rarity: 'rare',
    nameVi: 'Khiên Bảo Hộ Hoàng Kim',
    nameEn: 'Golden Protection Shield',
    subtitleVi: 'Dùng cho 1 trận · +30% Điểm bảo hiểm',
    subtitleEn: '1-Match Buff · +30% Safety Score Boost',
    descVi: 'Tự động cộng thêm +30% điểm bảo hiểm cho lượt chơi kế tiếp giúp không bao giờ hụt mốc quà.',
    descEn: 'Adds a guaranteed +30% safety score buffer on your next play so you never miss a prize.',
    iconKey: 'shield_charm',
    accentColor: '#10B981',
    priceCoins: 240,
    pricePoints: 24,
    power: 160,
    scoreBonusPct: 30,
    coinBonusPct: 10,
    luckBonusPct: 10,
    consumableEffect: 'shield_boost',
  },
  {
    id: 'con_coin_magnet',
    slot: 'consumable',
    rarity: 'epic',
    nameVi: 'Nam Châm ×2 Tiền ROAR',
    nameEn: '2× ROAR Coin Magnet',
    subtitleVi: 'Dùng cho 1 trận · Gấp đôi Tiền ROAR thu hoạch',
    subtitleEn: '1-Match Buff · Doubles ROAR Coins Earned',
    descVi: 'Nhân đôi lượng Tiền ROAR kiếm được sau trận đấu kế tiếp để nhanh chóng mua thần binh.',
    descEn: 'Doubles the ROAR Coins you harvest from your next match to unlock legendary gear faster.',
    iconKey: 'coin_magnet',
    accentColor: '#EAB308',
    priceCoins: 320,
    pricePoints: 32,
    power: 180,
    scoreBonusPct: 0,
    coinBonusPct: 100,
    luckBonusPct: 10,
    consumableEffect: 'coin_2x',
  },
  {
    id: 'con_mystery_crate',
    slot: 'consumable',
    rarity: 'legendary',
    nameVi: 'Rương Vũ Khí Bí Ẩn ROAR',
    nameEn: 'Mystery ROAR Armory Crate',
    subtitleVi: 'Mở ngay · Rơi Vũ Khí/Giáp Sử Thi – Thần Thoại',
    subtitleEn: 'Instant Open · Drops Epic to Mythic Gear',
    descVi: 'Mở rương nhận ngay 1 trang bị hiếm chưa sở hữu (từ Hiếm tới Thần Thoại) hoặc +1.250 Tiền ROAR nếu đã đủ kho!',
    descEn: 'Opens immediately for an unowned Rare–Mythic item, or refunds +1,250 ROAR Coins if maxed!',
    iconKey: 'mystery_crate',
    accentColor: '#EC4899',
    priceCoins: 950,
    pricePoints: 95,
    voucherEligible: true,
    power: 0,
    scoreBonusPct: 0,
    coinBonusPct: 0,
    luckBonusPct: 0,
    consumableEffect: 'crate',
  },
];

export const BUILTIN_ARMORY_VOUCHERS: Record<
  string,
  { coins: number; unlockItemId?: string; bonusConsumableId?: string; labelVi: string; labelEn: string }
> = {
  ROARARMORY: {
    coins: 1200,
    bonusConsumableId: 'con_score_2x',
    labelVi: 'Gói Tân Thủ Kho Vũ Khí (+1.200 Tiền ROAR + 1 Tinh Chất ×2 Điểm)',
    labelEn: 'Armory Starter Pack (+1,200 ROAR Coins + 1× 2× Score Elixir)',
  },
  LONGTHANGLONG: {
    coins: 800,
    unlockItemId: 'wpn_dragon_cannon',
    labelVi: 'Mở khóa Long Hỏa Pháo Rồng Thăng Long + 800 Tiền ROAR',
    labelEn: 'Unlocked Imperial Dragon Plasma Cannon + 800 ROAR Coins',
  },
  BAODEN2026: {
    coins: 800,
    unlockItemId: 'arm_panther_obsidian',
    labelVi: 'Mở khóa Giáp Hắc Báo Obsidian + 800 Tiền ROAR',
    labelEn: 'Unlocked Black Panther Obsidian Mail + 800 ROAR Coins',
  },
  ROARVIP8: {
    coins: 1600,
    bonusConsumableId: 'con_coin_magnet',
    labelVi: 'Quà 8 Linh Vật (+1.600 Tiền ROAR + 1 Nam Châm ×2 Tiền)',
    labelEn: '8-Mascot VIP Drop (+1,600 ROAR Coins + 1× Coin Magnet)',
  },
};

export const DEFAULT_ARMORY_STATE: ArmoryState = {
  roarCoins: 1500,
  guestPoints: 180,
  pointsSpentLocal: 0,
  ownedIds: ['wpn_ebony_cue'],
  equipped: {
    weapon: 'wpn_ebony_cue',
    armor: null,
    relic: null,
  },
  consumables: {
    con_score_2x: 1,
    con_golden_shield: 1,
  },
  armedConsumables: [],
  redeemedVouchers: [],
  totalBattlesBoosted: 0,
  history: [],
};

export function loadArmoryState(): ArmoryState {
  if (typeof window === 'undefined') return { ...DEFAULT_ARMORY_STATE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ARMORY_STATE };
    const parsed = JSON.parse(raw) as Partial<ArmoryState>;
    const owned = Array.isArray(parsed.ownedIds) && parsed.ownedIds.length > 0
      ? Array.from(new Set(['wpn_ebony_cue', ...parsed.ownedIds]))
      : ['wpn_ebony_cue'];
    return {
      roarCoins: typeof parsed.roarCoins === 'number' && Number.isFinite(parsed.roarCoins) ? Math.max(0, parsed.roarCoins) : 1500,
      guestPoints: typeof parsed.guestPoints === 'number' && Number.isFinite(parsed.guestPoints) ? Math.max(0, parsed.guestPoints) : 180,
      pointsSpentLocal: typeof parsed.pointsSpentLocal === 'number' ? Math.max(0, parsed.pointsSpentLocal) : 0,
      ownedIds: owned,
      equipped: {
        weapon: parsed.equipped?.weapon && owned.includes(parsed.equipped.weapon) ? parsed.equipped.weapon : 'wpn_ebony_cue',
        armor: parsed.equipped?.armor && owned.includes(parsed.equipped.armor) ? parsed.equipped.armor : null,
        relic: parsed.equipped?.relic && owned.includes(parsed.equipped.relic) ? parsed.equipped.relic : null,
      },
      consumables: parsed.consumables && typeof parsed.consumables === 'object' ? { ...parsed.consumables } : { con_score_2x: 1 },
      armedConsumables: Array.isArray(parsed.armedConsumables) ? parsed.armedConsumables : [],
      redeemedVouchers: Array.isArray(parsed.redeemedVouchers) ? parsed.redeemedVouchers : [],
      totalBattlesBoosted: typeof parsed.totalBattlesBoosted === 'number' ? parsed.totalBattlesBoosted : 0,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [],
    };
  } catch {
    return { ...DEFAULT_ARMORY_STATE };
  }
}

export function saveArmoryState(state: ArmoryState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota error
  }
}

export function getArmoryItem(id: string | null | undefined): ArmoryItem | undefined {
  if (!id) return undefined;
  return ARMORY_CATALOG.find((item) => item.id === id);
}

export function computeArmoryBuffs(state: ArmoryState): ComputedArmoryBuffs {
  const equippedWeapon = getArmoryItem(state.equipped.weapon) || ARMORY_CATALOG[0];
  const equippedArmor = getArmoryItem(state.equipped.armor) || null;
  const equippedRelic = getArmoryItem(state.equipped.relic) || null;

  const gearList = [equippedWeapon, equippedArmor, equippedRelic].filter((x): x is ArmoryItem => Boolean(x));

  let totalPower = gearList.reduce((sum, g) => sum + g.power, 0);
  let scoreBonusPct = gearList.reduce((sum, g) => sum + g.scoreBonusPct, 0);
  let coinBonusPct = gearList.reduce((sum, g) => sum + g.coinBonusPct, 0);
  let luckBonusPct = gearList.reduce((sum, g) => sum + g.luckBonusPct, 0);

  let scoreMultExtra = 1;
  let coinMultExtra = 1;
  let hasShieldArmed = false;

  for (const cid of state.armedConsumables) {
    if ((state.consumables[cid] || 0) <= 0) continue;
    const cItem = getArmoryItem(cid);
    if (!cItem) continue;
    totalPower += cItem.power;
    if (cItem.consumableEffect === 'score_2x') {
      scoreMultExtra *= 2;
    } else if (cItem.consumableEffect === 'shield_boost') {
      scoreBonusPct += 30;
      coinBonusPct += 10;
      hasShieldArmed = true;
    } else if (cItem.consumableEffect === 'coin_2x') {
      coinMultExtra *= 2;
    }
  }

  return {
    totalPower,
    scoreBonusPct,
    coinBonusPct,
    luckBonusPct,
    scoreMultiplier: Number(((1 + scoreBonusPct / 100) * scoreMultExtra).toFixed(2)),
    coinMultiplier: Number(((1 + coinBonusPct / 100) * coinMultExtra).toFixed(2)),
    hasShieldArmed,
    equippedWeapon,
    equippedArmor,
    equippedRelic,
  };
}

export function getEffectiveRoarPoints(state: ArmoryState, memberApiPoints: number | null): number {
  if (memberApiPoints !== null) {
    return Math.max(0, memberApiPoints - state.pointsSpentLocal);
  }
  return Math.max(0, state.guestPoints);
}

export function rarityMeta(rarity: ArmoryRarity): {
  labelVi: string;
  labelEn: string;
  borderClass: string;
  badgeClass: string;
} {
  switch (rarity) {
    case 'mythic':
      return {
        labelVi: 'Thần Thoại',
        labelEn: 'Mythic',
        borderClass: 'border-rose-400/60',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-400/40',
      };
    case 'legendary':
      return {
        labelVi: 'Huyền Thoại',
        labelEn: 'Legendary',
        borderClass: 'border-amber-400/60',
        badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
      };
    case 'epic':
      return {
        labelVi: 'Sử Thi',
        labelEn: 'Epic',
        borderClass: 'border-purple-400/55',
        badgeClass: 'bg-purple-500/20 text-purple-200 border-purple-400/40',
      };
    case 'rare':
      return {
        labelVi: 'Hiếm',
        labelEn: 'Rare',
        borderClass: 'border-sky-400/50',
        badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
      };
    default:
      return {
        labelVi: 'Khởi Đầu',
        labelEn: 'Starter',
        borderClass: 'border-white/15',
        badgeClass: 'bg-white/10 text-white/80 border-white/15',
      };
  }
}
