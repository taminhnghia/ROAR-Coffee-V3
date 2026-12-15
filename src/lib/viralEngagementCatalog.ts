import type { GameKey } from './gamesCatalog';

export interface WeeklyTournamentMilestone {
  pts: number;
  rewardType: 'points' | 'free_shipping' | 'voucher_fixed';
  rewardValue: number;
  minOrderVnd: number;
  labelVi: string;
  labelEn: string;
}

export interface MascotCardSpec {
  id: string;
  code: string;
  nameVi: string;
  nameEn: string;
  originVi: string;
  originEn: string;
  coffeeVi: string;
  coffeeEn: string;
  rarity: 'common' | 'rare' | 'legendary';
  weight: number;
  accentHex: string;
  bgFrom: string;
  bgTo: string;
  emoji: string;
}

export interface GroupSlashProductSpec {
  slug: string;
  nameVi: string;
  nameEn: string;
  variantVi: string;
  variantEn: string;
  imageKey: string;
  basePriceVnd: number;
  maxDiscountVnd: number;
  minOrderVnd: number;
}

export interface ReferralMilestoneSpec {
  target: number;
  points: number;
  voucherType: 'free_shipping' | 'fixed';
  voucherValue: number;
  minOrderVnd: number;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
}

export const WEEKLY_FEATURED_GAMES: Array<{
  gameKey: GameKey;
  titleVi: string;
  titleEn: string;
  bonusMultiplier: number;
}> = [
  { gameKey: 'roarfrogger', titleVi: 'ROAR Hạt Qua Phố · Highland Crossing', titleEn: 'ROAR Highland Crossing', bonusMultiplier: 3.0 },
  { gameKey: 'roarinvaders', titleVi: 'ROAR Đại Chiến Sâu Hạt · Roast Invaders', titleEn: 'ROAR Roast Invaders', bonusMultiplier: 3.0 },
  { gameKey: 'roarsnakegrid', titleVi: 'ROAR Rắn Hạt Cổ Điển · Espresso Snake', titleEn: 'ROAR Classic Espresso Snake', bonusMultiplier: 3.0 },
  { gameKey: 'roarbreakmatch', titleVi: 'ROAR Bóng Bàn Cao Nguyên · Ping-Pong', titleEn: 'ROAR Highland Ping-Pong', bonusMultiplier: 3.0 },
  { gameKey: 'roartapbrew', titleVi: 'ROAR Nén Cà Phê 15kg · Barista Tamp Pro', titleEn: 'ROAR Barista Tamp Pro', bonusMultiplier: 3.0 },
  { gameKey: 'roarlattepour', titleVi: 'ROAR Xếp Tầng Bánh & Trà · Tray Catcher', titleEn: 'ROAR Café Tray Catcher', bonusMultiplier: 3.0 },
  { gameKey: 'roarfloodfill', titleVi: 'ROAR Lan Tỏa Hương Vị · Aroma Flood 10×10', titleEn: 'ROAR Aroma Flood 10×10', bonusMultiplier: 3.0 },
  { gameKey: 'roarmatchpair', titleVi: 'ROAR Xếp Tủ Cà Phê · Café Shelf Sort', titleEn: 'ROAR Café Shelf Sort', bonusMultiplier: 3.0 },
  { gameKey: 'roarwarcard', titleVi: 'ROAR Đại Chiến Linh Vật · Mascot Clash', titleEn: 'ROAR Mascot Card Clash', bonusMultiplier: 3.0 },
  { gameKey: 'roardecoder', titleVi: 'ROAR Giải Mã Nốt Hương · Coffee Anagram', titleEn: 'ROAR Coffee Anagram Blitz', bonusMultiplier: 3.0 },
  { gameKey: 'roarbrewdef', titleVi: 'ROAR Thủ Thành Cao Nguyên · 5 Vòng', titleEn: 'ROAR Highland Brew Defense', bonusMultiplier: 3.0 },
  { gameKey: 'roarcafejump', titleVi: 'ROAR Hạt Nhảy Tầng Mây · 5 Tầng', titleEn: 'ROAR Highland Sky Jump', bonusMultiplier: 3.0 },
  { gameKey: 'roarespressoshot', titleVi: 'ROAR Pháo Đạn Espresso · Ricochet', titleEn: 'ROAR Espresso Ricochet', bonusMultiplier: 3.0 },
  { gameKey: 'roarmusicbeat', titleVi: 'ROAR DJ Nhịp Điệu Rang · 5 Sàn', titleEn: 'ROAR DJ Beat Rush', bonusMultiplier: 3.0 },
  { gameKey: 'roarflipsaga', titleVi: 'ROAR Nổ Chuỗi Hạt Vàng · 6×6', titleEn: 'ROAR Golden Bean Chain Pop', bonusMultiplier: 3.0 },
  { gameKey: 'roarsprintcup', titleVi: 'ROAR Shipper Siêu Tốc · 5 Chặng', titleEn: 'ROAR Barista Sprint', bonusMultiplier: 3.0 },
  { gameKey: 'roarblackjack', titleVi: 'ROAR Xì Dách Hoàng Gia · 21', titleEn: 'ROAR Royal Blackjack 21', bonusMultiplier: 2.5 },
  { gameKey: 'roarnonogram', titleVi: 'ROAR Picross Hạt Vàng · 6×6', titleEn: 'ROAR Bean Picross 6×6', bonusMultiplier: 2.5 },
  { gameKey: 'roarpinpoint', titleVi: 'ROAR Săn Đỉnh Espresso · 9-Bar', titleEn: 'ROAR 9-Bar Espresso Dial', bonusMultiplier: 2.5 },
  { gameKey: 'roarflipcard', titleVi: 'ROAR Đảo Đèn Pha Lê · 5×5', titleEn: 'ROAR Highland Lights Out', bonusMultiplier: 2.5 },
  { gameKey: 'roarmole', titleVi: 'ROAR Bảo Vệ Vườn Cà Phê · 40s', titleEn: 'ROAR Highland Farm Guard', bonusMultiplier: 2.5 },
  { gameKey: 'roarvault', titleVi: 'ROAR Giải Mã Két Rang · 4 Hạt', titleEn: 'ROAR Mastermind Roast Code', bonusMultiplier: 2.5 },
  { gameKey: 'roarcybervolley', titleVi: 'ROAR Cyber Volley · Bóng Chuyền Plasma', titleEn: 'ROAR Cyber Volley Neon', bonusMultiplier: 2.5 },
  { gameKey: 'roarholeio', titleVi: 'ROAR Espresso Vortex · Hố Đen 360°', titleEn: 'ROAR Espresso Vortex 360°', bonusMultiplier: 2.5 },
  { gameKey: 'roargravitydash', titleVi: 'ROAR Gravity Dash · Đảo Trọng Lực', titleEn: 'ROAR Gravity Dash Neon', bonusMultiplier: 2.5 },
  { gameKey: 'roarblockcrush', titleVi: 'ROAR Plasma Ballz · Phá Gạch Chuỗi', titleEn: 'ROAR Plasma Ballz', bonusMultiplier: 2.5 },
  { gameKey: 'roarrhythmbeat', titleVi: 'ROAR Cyber Taiko · Trống Hội BPM', titleEn: 'ROAR Cyber Taiko Rhythm', bonusMultiplier: 2.5 },
  { gameKey: 'roarlasercore', titleVi: 'ROAR Laser Prism · Quang Học Pha Lê', titleEn: 'ROAR Laser Prism Optics', bonusMultiplier: 2.5 },
  { gameKey: 'roarroasterytycoon', titleVi: 'ROAR Empire · Đế Chế Xưởng Rang (Full)', titleEn: 'ROAR Empire Tycoon (Full)', bonusMultiplier: 2.5 },
  { gameKey: 'roarroguedeck', titleVi: 'ROAR Chiến Thần Thẻ Bài (Full)', titleEn: 'ROAR Roguelike Deckbuilder (Full)', bonusMultiplier: 2.5 },
  { gameKey: 'roardungeonrpg', titleVi: 'ROAR Hầm Ngục Đại Ngàn RPG (Full)', titleEn: 'ROAR Dungeon Action RPG (Full)', bonusMultiplier: 2.5 },
  { gameKey: 'roartacticsgrid', titleVi: 'ROAR Tactics · 8 Linh Vật (Full)', titleEn: 'ROAR Spirits Tactics RPG (Full)', bonusMultiplier: 2.5 },
  { gameKey: 'roarmetroidrun', titleVi: 'ROAR Cyber Express Boss Rush (Full)', titleEn: 'ROAR Cyber Express Platformer (Full)', bonusMultiplier: 2.5 },
  { gameKey: 'roarcaromaster', titleVi: 'ROAR Cờ Caro Cao Nguyên', titleEn: 'ROAR Highland Gomoku', bonusMultiplier: 2.0 },
  { gameKey: 'roarbaucuatet', titleVi: 'ROAR Bầu Cua Cao Nguyên', titleEn: 'ROAR Highland Bau Cua', bonusMultiplier: 2.0 },
  { gameKey: 'roarcuppinglab', titleVi: 'ROAR Cupping Master · Thử Nếm', titleEn: 'ROAR Cupping Lab', bonusMultiplier: 2.0 },
  { gameKey: 'roarroastcurve', titleVi: 'ROAR Nhịp Rang 210°C', titleEn: 'ROAR Roast Curve Pro', bonusMultiplier: 2.0 },
  { gameKey: 'roarwordsearch', titleVi: 'ROAR Ô Chữ Cà Phê', titleEn: 'ROAR Coffee Word Search', bonusMultiplier: 1.8 },
  { gameKey: 'roaroanquan', titleVi: 'ROAR Ô Ăn Quan Cao Nguyên', titleEn: 'ROAR Highland Mancala', bonusMultiplier: 2.0 },
  { gameKey: 'roarludo', titleVi: 'ROAR Cờ Cá Ngựa Hoàng Gia', titleEn: 'ROAR Royal Ludo', bonusMultiplier: 2.0 },
  { gameKey: 'roardripdraw', titleVi: 'ROAR Drip Draw · Vẽ Cốt Phin', titleEn: 'ROAR Drip Draw', bonusMultiplier: 2.0 },
  { gameKey: 'roarespressopipe', titleVi: 'ROAR Espresso Pipe · Nối Ống', titleEn: 'ROAR Espresso Pipe', bonusMultiplier: 2.0 },
  { gameKey: 'roarothello', titleVi: 'ROAR Cờ Lật Bazan 8×8', titleEn: 'ROAR Basalt Othello', bonusMultiplier: 2.0 },
  { gameKey: 'roarsuika', titleVi: 'ROAR Suika Drop · Ghép Hạt', titleEn: 'ROAR Suika Drop', bonusMultiplier: 2.0 },
  { gameKey: 'roarpenalty', titleVi: 'ROAR Penalty King 3D', titleEn: 'ROAR Penalty King 3D', bonusMultiplier: 2.0 },
  { gameKey: 'roarnutsort', titleVi: 'ROAR Nut & Cacao Sort', titleEn: 'ROAR Nut & Cacao Sort', bonusMultiplier: 1.8 },
  { gameKey: 'roardarts', titleVi: 'ROAR Dart Master 501', titleEn: 'ROAR Dart Master 501', bonusMultiplier: 1.8 },
  { gameKey: 'roarrhythmchef', titleVi: 'ROAR Rhythm Chef Barista', titleEn: 'ROAR Rhythm Chef', bonusMultiplier: 2.0 },
  { gameKey: 'roarcyberbeat', titleVi: 'ROAR Neon Saber Stereo', titleEn: 'ROAR Neon Saber', bonusMultiplier: 2.0 },
  { gameKey: 'roarbasket', titleVi: 'ROAR Dunk Rush 3D', titleEn: 'ROAR Dunk Rush 3D', bonusMultiplier: 2.0 },
  { gameKey: 'roarsmash', titleVi: 'ROAR Pickleball Smash', titleEn: 'ROAR Smash Court', bonusMultiplier: 1.8 },
  { gameKey: 'roarhex', titleVi: 'ROAR Hexa Sort 3D', titleEn: 'ROAR Hexa Sort 3D', bonusMultiplier: 1.8 },
  { gameKey: 'roargalaxy', titleVi: 'ROAR Chiến Cơ Thiên Hà', titleEn: 'ROAR Astro Blaster', bonusMultiplier: 2.0 },
  { gameKey: 'roardrift', titleVi: 'ROAR Cao Tốc Neon 3D', titleEn: 'ROAR Neon Drift 3D', bonusMultiplier: 1.6 },
  { gameKey: 'roarpiano', titleVi: 'ROAR Piano Hoàng Gia', titleEn: 'ROAR Royal Piano', bonusMultiplier: 1.6 },
  { gameKey: 'roargolf', titleVi: 'ROAR Golf Hoàng Gia', titleEn: 'ROAR Mini-Golf Pro', bonusMultiplier: 1.5 },
  { gameKey: 'roarbowling', titleVi: 'ROAR Bowling 3D', titleEn: 'ROAR Royal Bowling 3D', bonusMultiplier: 1.5 },
  { gameKey: 'roarmaze', titleVi: 'ROAR Mê Cung Neon', titleEn: 'ROAR Neon Maze', bonusMultiplier: 1.5 },
];

export const WEEKLY_TOURNAMENT_PRIZES = [
  {
    rankLabelVi: 'Top 1 Quán Quân',
    rankLabelEn: 'Rank #1 Champion',
    rewardVi: '+300 điểm ROAR & Voucher 100.000₫',
    rewardEn: '+300 ROAR pts & 100,000₫ Voucher',
  },
  {
    rankLabelVi: 'Top 2 – 3 Á Quân',
    rankLabelEn: 'Rank #2 – #3 Podium',
    rewardVi: '+150 điểm ROAR & Voucher 50.000₫',
    rewardEn: '+150 ROAR pts & 50,000₫ Voucher',
  },
  {
    rankLabelVi: 'Top 4 – 10 Cao Thủ',
    rankLabelEn: 'Rank #4 – #10 Elite',
    rewardVi: '+60 điểm ROAR & Mã Freeship',
    rewardEn: '+60 ROAR pts & Free Shipping Code',
  },
];

export const WEEKLY_TOURNAMENT_MILESTONES: WeeklyTournamentMilestone[] = [
  {
    pts: 500,
    rewardType: 'points',
    rewardValue: 25,
    minOrderVnd: 0,
    labelVi: '+25 Điểm ROAR',
    labelEn: '+25 ROAR Points',
  },
  {
    pts: 1500,
    rewardType: 'free_shipping',
    rewardValue: 35000,
    minOrderVnd: 150000,
    labelVi: 'Mã Freeship Tuần',
    labelEn: 'Weekly Freeship Code',
  },
  {
    pts: 3500,
    rewardType: 'voucher_fixed',
    rewardValue: 50000,
    minOrderVnd: 220000,
    labelVi: 'Voucher Giảm 50.000₫',
    labelEn: '50,000₫ Off Voucher',
  },
];

export const MASCOT_CARDS: MascotCardSpec[] = [
  {
    id: 'tiger_robusta',
    code: 'M01',
    nameVi: 'Hổ Đen Tây Nguyên',
    nameEn: 'Highland Black Tiger',
    originVi: 'Cư M’gar · Đắk Lắk',
    originEn: 'Cu M’gar · Dak Lak',
    coffeeVi: 'Robusta House Blend',
    coffeeEn: 'Robusta House Blend',
    rarity: 'common',
    weight: 20,
    accentHex: '#F59E0B',
    bgFrom: '#1C1917',
    bgTo: '#451A03',
    emoji: '🐯',
  },
  {
    id: 'eagle_arabica',
    code: 'M02',
    nameVi: 'Đại Bàng Cầu Đất',
    nameEn: 'Cau Dat Golden Eagle',
    originVi: 'Cầu Đất · Đà Lạt 1.650m',
    originEn: 'Cau Dat · Da Lat 1,650m',
    coffeeVi: 'Arabica Cầu Đất',
    coffeeEn: 'Cau Dat Arabica',
    rarity: 'common',
    weight: 20,
    accentHex: '#38BDF8',
    bgFrom: '#0C1E2E',
    bgTo: '#164E63',
    emoji: '🦅',
  },
  {
    id: 'fox_honey',
    code: 'M03',
    nameVi: 'Cáo Lửa Mật Ong',
    nameEn: 'Honey Roast Fire Fox',
    originVi: 'Buôn Ma Thuột',
    originEn: 'Buon Ma Thuot',
    coffeeVi: 'Robusta Honey Process',
    coffeeEn: 'Robusta Honey Process',
    rarity: 'common',
    weight: 18,
    accentHex: '#FB923C',
    bgFrom: '#2C1308',
    bgTo: '#7C2D12',
    emoji: '🦊',
  },
  {
    id: 'wolf_culi',
    code: 'M04',
    nameVi: 'Sói Bạc Culi',
    nameEn: 'Silver Peaberry Wolf',
    originVi: 'Đắk Nông · Bazan',
    originEn: 'Dak Nong · Basalt',
    coffeeVi: 'Culi Robusta Đậm Vị',
    coffeeEn: 'Bold Culi Peaberry',
    rarity: 'common',
    weight: 18,
    accentHex: '#94A3B8',
    bgFrom: '#111827',
    bgTo: '#334155',
    emoji: '🐺',
  },
  {
    id: 'phoenix_espresso',
    code: 'M05',
    nameVi: 'Phượng Hoàng Bazan',
    nameEn: 'Basalt Espresso Phoenix',
    originVi: 'Pleiku · Gia Lai',
    originEn: 'Pleiku · Gia Lai',
    coffeeVi: 'Espresso Gold Crema',
    coffeeEn: 'Espresso Gold Crema',
    rarity: 'rare',
    weight: 9,
    accentHex: '#F43F5E',
    bgFrom: '#2B0915',
    bgTo: '#881337',
    emoji: '🔥',
  },
  {
    id: 'qilin_coldbrew',
    code: 'M06',
    nameVi: 'Kỳ Lân Sương Mai',
    nameEn: 'Morning Mist Qilin',
    originVi: 'Lạc Dương · Lâm Đồng',
    originEn: 'Lac Duong · Lam Dong',
    coffeeVi: 'Cold Brew Hương Hoa',
    coffeeEn: 'Floral Cold Brew',
    rarity: 'rare',
    weight: 8,
    accentHex: '#34D399',
    bgFrom: '#04221B',
    bgTo: '#065F46',
    emoji: '🦌',
  },
  {
    id: 'turtle_fine',
    code: 'M07',
    nameVi: 'Kim Quy Cao Nguyên',
    nameEn: 'Highland Golden Turtle',
    originVi: 'Ea H’leo · Fine CBU',
    originEn: 'Ea H’leo · Fine Washed',
    coffeeVi: 'Fine Robusta CBU',
    coffeeEn: 'Fine Robusta CBU',
    rarity: 'legendary',
    weight: 4,
    accentHex: '#EAB308',
    bgFrom: '#1E1A07',
    bgTo: '#713F12',
    emoji: '🐢',
  },
  {
    id: 'dragon_reserve',
    code: 'M08',
    nameVi: 'Rồng Thăng Long',
    nameEn: 'Imperial Thang Long Dragon',
    originVi: 'Signature Reserve Lot',
    originEn: 'Signature Reserve Lot',
    coffeeVi: 'Signature Highland Reserve',
    coffeeEn: 'Signature Highland Reserve',
    rarity: 'legendary',
    weight: 3,
    accentHex: '#FDE047',
    bgFrom: '#052216',
    bgTo: '#14532D',
    emoji: '🐉',
  },
];

export const GROUP_SLASH_PRODUCTS: GroupSlashProductSpec[] = [
  {
    slug: 'robusta-house-blend',
    nameVi: 'Robusta House Blend 500g',
    nameEn: 'Robusta House Blend 500g',
    variantVi: '500g · Rang Mộc Đậm Đà',
    variantEn: '500g · Bold Natural Roast',
    imageKey: 'product_robusta_house',
    basePriceVnd: 350000,
    maxDiscountVnd: 70000,
    minOrderVnd: 220000,
  },
  {
    slug: 'arabica-selection',
    nameVi: 'Arabica Cầu Đất 250g',
    nameEn: 'Cau Dat Arabica 250g',
    variantVi: '250g · Hương Hoa & Hậu Ngọt',
    variantEn: '250g · Floral & Sweet Finish',
    imageKey: 'product_arabica_selection',
    basePriceVnd: 220000,
    maxDiscountVnd: 50000,
    minOrderVnd: 160000,
  },
  {
    slug: 'roar-espresso-gold',
    nameVi: 'ROAR Espresso Gold 500g',
    nameEn: 'ROAR Espresso Gold 500g',
    variantVi: '500g · Crema Dày Cho Máy Pha',
    variantEn: '500g · Rich Crema Espresso',
    imageKey: 'product_dragon_roast',
    basePriceVnd: 380000,
    maxDiscountVnd: 80000,
    minOrderVnd: 250000,
  },
  {
    slug: 'instant-gold-collection',
    nameVi: 'Hòa Tan Gold Sấy Lạnh (Hộp 24 Gói)',
    nameEn: 'Freeze-Dried Instant Gold (24 Sticks)',
    variantVi: '24 gói · Pha Nhanh Văn Phòng',
    variantEn: '24 Sticks · Instant Specialty',
    imageKey: 'product_instant_silver_gold',
    basePriceVnd: 195000,
    maxDiscountVnd: 45000,
    minOrderVnd: 140000,
  },
];

export const REFERRAL_MILESTONE_TIERS: ReferralMilestoneSpec[] = [
  {
    target: 1,
    points: 30,
    voucherType: 'free_shipping',
    voucherValue: 35000,
    minOrderVnd: 120000,
    labelVi: 'Mã Freeship + 30đ',
    labelEn: 'Freeship + 30 pts',
    descVi: 'Mời thành công người bạn F1 đầu tiên',
    descEn: 'Invite your very first F1 friend',
  },
  {
    target: 3,
    points: 80,
    voucherType: 'fixed',
    voucherValue: 50000,
    minOrderVnd: 200000,
    labelVi: 'Voucher 50K + 80đ',
    labelEn: '50K Voucher + 80 pts',
    descVi: 'Đạt 3 thành viên F1 đăng ký qua mã của bạn',
    descEn: 'Reach 3 F1 members via your referral code',
  },
  {
    target: 5,
    points: 200,
    voucherType: 'fixed',
    voucherValue: 150000,
    minOrderVnd: 250000,
    labelVi: 'Voucher 150K (Gói 250g) + 200đ',
    labelEn: '150K (250g Bag) + 200 pts',
    descVi: 'Đạt 5 thành viên F1 — đủ đổi gói Specialty 250g',
    descEn: 'Reach 5 F1 friends — covers a 250g Specialty bag',
  },
  {
    target: 10,
    points: 500,
    voucherType: 'fixed',
    voucherValue: 350000,
    minOrderVnd: 500000,
    labelVi: 'Voucher VIP 350K + 500đ',
    labelEn: 'VIP 350K Voucher + 500 pts',
    descVi: 'Đại sứ ROAR đạt mốc 10 thành viên F1',
    descEn: 'ROAR Ambassador milestone at 10 F1 friends',
  },
];

/** Returns deterministic ISO week key & Sunday 20:00 VN end timestamp */
export function getCurrentVietnamWeekWindow(nowMs = Date.now()): {
  weekKey: string;
  endsAtIso: string;
  remainingMs: number;
} {
  const vnOffsetMs = 7 * 3600 * 1000;
  const vnDate = new Date(nowMs + vnOffsetMs);
  const year = vnDate.getUTCFullYear();
  const dayOfWeek = vnDate.getUTCDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const daysSinceMonday = (dayOfWeek + 6) % 7;

  // Monday 00:00 VN time
  const mondayVnMs =
    Date.UTC(year, vnDate.getUTCMonth(), vnDate.getUTCDate() - daysSinceMonday, 0, 0, 0, 0);
  // Sunday 20:00 VN time (13:00 UTC)
  let sundayEndUtcMs = mondayVnMs + 6 * 86400000 + 20 * 3600000 - vnOffsetMs;
  let effectiveMondayVnMs = mondayVnMs;
  if (nowMs >= sundayEndUtcMs) {
    // Roll into next week's tournament immediately after Sunday 20:00 VN
    effectiveMondayVnMs += 7 * 86400000;
    sundayEndUtcMs += 7 * 86400000;
  }

  const mondayDate = new Date(effectiveMondayVnMs);
  const jan1 = Date.UTC(mondayDate.getUTCFullYear(), 0, 1);
  const weekNum = Math.ceil(((effectiveMondayVnMs - jan1) / 86400000 + 1) / 7);
  const weekKey = `${mondayDate.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;

  return {
    weekKey,
    endsAtIso: new Date(sundayEndUtcMs).toISOString(),
    remainingMs: Math.max(0, sundayEndUtcMs - nowMs),
  };
}

export function pickWeightedMascotCard(): MascotCardSpec {
  const total = MASCOT_CARDS.reduce((sum, c) => sum + c.weight, 0);
  let roll = Math.random() * total;
  for (const card of MASCOT_CARDS) {
    roll -= card.weight;
    if (roll <= 0) return card;
  }
  return MASCOT_CARDS[0];
}
