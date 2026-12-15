export interface LoginStreakReward {
  day: number;
  coins: number;
  beanMultiplier: number;
  hints?: number;
  wands?: number;
  bombs?: number;
  scans?: number;
  isGrand?: boolean;
}

export interface SeasonPassTier {
  tier: number;
  starsRequired: number;
  coins: number;
  hints?: number;
  wands?: number;
  bombs?: number;
  scans?: number;
}

export interface ShopBundleSpec {
  id: 'starter' | 'master' | 'legend';
  priceCoins: number;
  isTopUp?: boolean;
  savePercent: number;
  bestValue?: boolean;
  coinsGrant: number;
  hintsGrant: number;
  wandsGrant: number;
  bombsGrant: number;
  scansGrant: number;
}

export const LOGIN_STREAK_REWARDS: LoginStreakReward[] = [
  { day: 1, coins: 150, beanMultiplier: 1.15 },
  { day: 2, coins: 120, beanMultiplier: 1.25, hints: 1 },
  { day: 3, coins: 220, beanMultiplier: 1.35, scans: 1 },
  { day: 4, coins: 250, beanMultiplier: 1.5, wands: 1 },
  { day: 5, coins: 350, beanMultiplier: 1.65, bombs: 2 },
  { day: 6, coins: 480, beanMultiplier: 1.8, wands: 2 },
  { day: 7, coins: 1000, beanMultiplier: 2.0, wands: 3, hints: 3, isGrand: true },
];

export function getNextStreakDay(loginStreakDay: number): number {
  if (!Number.isFinite(loginStreakDay) || loginStreakDay < 0 || loginStreakDay >= 7) return 1;
  return Math.floor(loginStreakDay) + 1;
}

export function getDailyStreakBeanMultiplier(
  loginStreakDay: number,
  claimedToday: boolean
): number {
  if (!claimedToday) return 1;
  const idx = Math.max(0, Math.min(LOGIN_STREAK_REWARDS.length - 1, Math.floor(loginStreakDay) - 1));
  return LOGIN_STREAK_REWARDS[idx]?.beanMultiplier ?? 1;
}

export function formatBeanMultiplier(mult: number): string {
  const fixed = mult % 1 === 0 ? mult.toFixed(1) : Number(mult.toFixed(2)).toString();
  return `×${fixed}`;
}

export const SEASON_PASS_TIERS: SeasonPassTier[] = [
  { tier: 1, starsRequired: 5, coins: 180, hints: 1 },
  { tier: 2, starsRequired: 12, coins: 260, scans: 1 },
  { tier: 3, starsRequired: 20, coins: 350, wands: 1 },
  { tier: 4, starsRequired: 32, coins: 450, bombs: 2 },
  { tier: 5, starsRequired: 45, coins: 600, wands: 2, hints: 2 },
  { tier: 6, starsRequired: 60, coins: 800, bombs: 2, scans: 2 },
  { tier: 7, starsRequired: 80, coins: 1100, wands: 3, hints: 2 },
  { tier: 8, starsRequired: 100, coins: 2000, wands: 5, hints: 5, bombs: 3 },
];

export const SHOP_BUNDLES: ShopBundleSpec[] = [
  {
    id: 'starter',
    priceCoins: 360,
    savePercent: 35,
    coinsGrant: 0,
    hintsGrant: 4,
    wandsGrant: 3,
    bombsGrant: 2,
    scansGrant: 2,
  },
  {
    id: 'master',
    priceCoins: 720,
    savePercent: 45,
    bestValue: true,
    coinsGrant: 0,
    hintsGrant: 8,
    wandsGrant: 7,
    bombsGrant: 5,
    scansGrant: 5,
  },
  {
    id: 'legend',
    priceCoins: 0,
    isTopUp: true,
    savePercent: 60,
    coinsGrant: 3200,
    hintsGrant: 5,
    wandsGrant: 5,
    bombsGrant: 3,
    scansGrant: 3,
  },
];

export interface DailyIncomeMilestone {
  levelsRequired: number;
  coins: number;
  hints?: number;
  wands?: number;
  label: string;
}

export const DAILY_INCOME_MILESTONES: DailyIncomeMilestone[] = [
  { levelsRequired: 1, coins: 120, label: 'Khởi động ngày mới' },
  { levelsRequired: 3, coins: 260, hints: 1, label: 'Thưởng chăm chỉ' },
  { levelsRequired: 5, coins: 520, wands: 1, label: 'Thu nhập cao thủ' },
];

export interface LuckySpinSlice {
  id: string;
  label: string;
  shortLabel: string;
  color: string;
  weight: number;
  coins?: number;
  hints?: number;
  wands?: number;
  bombs?: number;
  scans?: number;
}

export const LUCKY_SPIN_SLICES: LuckySpinSlice[] = [
  { id: 'c80', label: '+80 Xu', shortLabel: '80 Xu', color: '#0284c7', weight: 22, coins: 80 },
  { id: 'h1', label: '+1 Gợi ý', shortLabel: '1 Gợi ý', color: '#2563eb', weight: 16, hints: 1 },
  { id: 'c180', label: '+180 Xu', shortLabel: '180 Xu', color: '#059669', weight: 18, coins: 180 },
  { id: 'b1', label: '+1 Bom', shortLabel: '1 Bom', color: '#ea580c', weight: 12, bombs: 1 },
  { id: 'c300', label: '+300 Xu', shortLabel: '300 Xu', color: '#7c3aed', weight: 12, coins: 300 },
  { id: 's1', label: '+1 X-Quang', shortLabel: '1 Scan', color: '#0d9488', weight: 10, scans: 1 },
  { id: 'w1', label: '+1 Đũa Phép', shortLabel: '1 Đũa', color: '#c026d3', weight: 7, wands: 1 },
  { id: 'jackpot', label: 'JACKPOT +600 Xu', shortLabel: '600 Xu', color: '#d97706', weight: 3, coins: 600 },
];

export interface DefaultVoucherOffer {
  voucherId: string;
  title: string;
  subtitle: string;
  discountBadge: string;
  costCoins: number;
  validDays: number;
  codePrefix: string;
}

export const DEFAULT_VOUCHER_OFFERS: DefaultVoucherOffer[] = [
  {
    voucherId: 'roar_topping',
    title: 'Tặng 1 Topping bất kỳ',
    subtitle: 'Áp dụng cho mọi ly đồ uống tại quầy & đặt online ROAR Coffee',
    discountBadge: 'FREE TOPPING',
    costCoins: 350,
    validDays: 14,
    codePrefix: 'ROAR-TOP',
  },
  {
    voucherId: 'roar_10pct',
    title: 'Giảm 10% tổng hóa đơn',
    subtitle: 'Ưu đãi thành viên ROAR Cube cho đơn đồ uống từ 45K',
    discountBadge: '-10%',
    costCoins: 450,
    validDays: 14,
    codePrefix: 'ROAR-10P',
  },
  {
    voucherId: 'roar_upsize',
    title: 'Miễn phí Upsize ly Lớn',
    subtitle: 'Nâng cấp miễn phí size M lên size L cho mọi món trà & cà phê',
    discountBadge: 'FREE UPSIZE',
    costCoins: 550,
    validDays: 14,
    codePrefix: 'ROAR-UP',
  },
  {
    voucherId: 'roar_25k',
    title: 'Giảm ngay 25.000đ',
    subtitle: 'Áp dụng cho hóa đơn từ 99.000đ tại hệ thống ROAR Coffee',
    discountBadge: '-25K',
    costCoins: 900,
    validDays: 30,
    codePrefix: 'ROAR-25K',
  },
  {
    voucherId: 'roar_free_brew',
    title: 'Đổi 1 Ly Cold Brew / Espresso',
    subtitle: 'Phần thưởng đặc quyền dành cho cao thủ tích lũy ROAR Beans',
    discountBadge: 'FREE DRINK',
    costCoins: 1800,
    validDays: 30,
    codePrefix: 'ROAR-VIP',
  },
];

export const WEEKLY_TOURNAMENT_PRIZES = [
  { rank: 1, title: 'Top 1', prize: 'Free 1 Ly Signature + 1.000 Xu' },
  { rank: 2, title: 'Top 2', prize: 'Voucher -50% + 500 Xu' },
  { rank: 3, title: 'Top 3', prize: 'Free Upsize + 250 Xu' },
];

export const REFERRAL_REWARD_COINS = 150;
export const REFERRAL_REWARD_WANDS = 2;

/** Returns ISO week key like "2026-W48" (Monday-Sunday) */
export function getCurrentWeekKey(now = new Date()): string {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** Returns remaining time string until Sunday 23:59:59 local time */
export function getWeeklyCountdownText(now = new Date()): string {
  const day = now.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const daysToSunday = day === 0 ? 0 : 7 - day;
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysToSunday,
    23,
    59,
    59,
    999
  );
  const diffMs = Math.max(0, end.getTime() - now.getTime());
  const d = Math.floor(diffMs / 86400000);
  const h = Math.floor((diffMs % 86400000) / 3600000);
  const m = Math.floor((diffMs % 3600000) / 60000);
  if (d > 0) return `${d} ngày ${h} giờ`;
  return `${h} giờ ${m} phút`;
}


