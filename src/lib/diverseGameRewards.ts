import type { GameKey, GameRewardRecord } from './gamesCatalog.ts';

type RewardTemplate = Omit<GameRewardRecord, 'id'>;

interface GiftSpec {
  slug: string;
  nameVi: string;
  nameEn: string;
  shortVi: string;
  shortEn: string;
  variant: string;
  imageKey: string;
  valueVnd: number;
  badgeVi: string;
  badgeEn: string;
  stock: number;
  color: string;
}

const ROAR_GIFT_POOL: GiftSpec[] = [
  {
    slug: 'phin-giay-gu-viet',
    nameVi: 'PHIN GIẤY ROAR — GU VIỆT (Hộp 10 Gói)',
    nameEn: 'ROAR DRIP BAG — GU VIET (Box 10)',
    shortVi: 'Hộp Phin Giấy Gu Việt',
    shortEn: 'Gu Viet Drip Bag Box',
    variant: 'Hộp 10 gói · Quà tặng Game',
    imageKey: 'drip_gu_viet_box10',
    valueVnd: 125000,
    badgeVi: 'DRIP BAG',
    badgeEn: 'DRIP BAG',
    stock: 30,
    color: '#B45309',
  },
  {
    slug: 'phin-giay-dam-vi',
    nameVi: 'PHIN GIẤY ROAR — ĐẬM VỊ (Hộp 10 Gói)',
    nameEn: 'ROAR DRIP BAG — BOLD (Box 10)',
    shortVi: 'Hộp Phin Giấy Đậm Vị',
    shortEn: 'Bold Drip Bag Box',
    variant: 'Hộp 10 gói · Quà tặng Game',
    imageKey: 'drip_dam_vi_box10',
    valueVnd: 125000,
    badgeVi: 'PHIN GIẤY',
    badgeEn: 'DRIP GIFT',
    stock: 30,
    color: '#9A3412',
  },
  {
    slug: 'phin-giay-vi-thanh',
    nameVi: 'PHIN GIẤY ROAR — VỊ THANH (Hộp 10 Gói)',
    nameEn: 'ROAR DRIP BAG — BRIGHT (Box 10)',
    shortVi: 'Hộp Phin Giấy Vị Thanh',
    shortEn: 'Bright Drip Bag Box',
    variant: 'Hộp 10 gói · Quà tặng Game',
    imageKey: 'drip_vi_thanh_box10',
    valueVnd: 135000,
    badgeVi: 'ARABICA',
    badgeEn: 'ARABICA',
    stock: 25,
    color: '#047857',
  },
  {
    slug: 'ca-phe-muoi-hop-10-goi',
    nameVi: 'CÀ PHÊ MUỐI HUẾ ROAR (Hộp 10 Gói)',
    nameEn: 'ROAR HUE SALTED COFFEE (Box 10)',
    shortVi: 'Hộp Cà Phê Muối ROAR',
    shortEn: 'Salted Coffee Box',
    variant: 'Hộp 10 gói · Quà tặng Game',
    imageKey: 'instant_salted_coffee_chill',
    valueVnd: 99000,
    badgeVi: 'CÀ PHÊ MUỐI',
    badgeEn: 'SALTED',
    stock: 35,
    color: '#B45309',
  },
  {
    slug: 'instant-gold-collection',
    nameVi: 'ROAR HÒA TAN — BỘ SƯU TẬP GOLD (10 Gói)',
    nameEn: 'ROAR INSTANT — GOLD COLLECTION (10 Sticks)',
    shortVi: 'Hộp Hòa Tan GOLD',
    shortEn: 'Instant Gold Box',
    variant: 'Box 10 Sticks · Quà tặng Game',
    imageKey: 'instant_gold_chill',
    valueVnd: 115000,
    badgeVi: 'GOLD BOX',
    badgeEn: 'GOLD BOX',
    stock: 25,
    color: '#A16207',
  },
  {
    slug: 'ca-phe-hoa-tan-3in1-hop-10-goi',
    nameVi: 'ROAR CÀ PHÊ HÒA TAN 3IN1 (Hộp 10 Gói)',
    nameEn: 'ROAR 3IN1 INSTANT COFFEE (Box 10)',
    shortVi: 'Hộp Cà Phê 3in1 ROAR',
    shortEn: '3in1 Coffee Box',
    variant: 'Hộp 10 gói · Quà tặng Game',
    imageKey: 'instant_3in1_box_chill',
    valueVnd: 85000,
    badgeVi: '3IN1 BOX',
    badgeEn: '3IN1 BOX',
    stock: 40,
    color: '#0F766E',
  },
  {
    slug: 'roar-phin-heritage',
    nameVi: 'ROAR COFFEE PHIN HERITAGE (250g)',
    nameEn: 'ROAR COFFEE PHIN HERITAGE (250g)',
    shortVi: 'Túi ROAR Phin 250g',
    shortEn: 'ROAR Phin 250g',
    variant: '250g · Xay Phin (Quà tặng)',
    imageKey: 'product_robusta_house',
    valueVnd: 165000,
    badgeVi: 'PHIN 250G',
    badgeEn: 'PHIN 250G',
    stock: 22,
    color: '#15803D',
  },
  {
    slug: 'roar-dam-bold',
    nameVi: 'ROAR COFFEE ĐẬM BOLD (250g)',
    nameEn: 'ROAR COFFEE BOLD (250g)',
    shortVi: 'Túi ROAR Đậm 250g',
    shortEn: 'ROAR Bold 250g',
    variant: '250g · Gu Đậm (Quà tặng)',
    imageKey: 'product_wolf_roast',
    valueVnd: 175000,
    badgeVi: 'ĐẬM 250G',
    badgeEn: 'BOLD 250G',
    stock: 22,
    color: '#7C2D12',
  },
  {
    slug: 'roar-espresso',
    nameVi: 'ROAR COFFEE ESPRESSO (250g)',
    nameEn: 'ROAR COFFEE ESPRESSO (250g)',
    shortVi: 'Túi ROAR Espresso 250g',
    shortEn: 'ROAR Espresso 250g',
    variant: '250g · Nguyên hạt (Quà tặng)',
    imageKey: 'product_arabica_selection',
    valueVnd: 195000,
    badgeVi: 'ESPRESSO',
    badgeEn: 'ESPRESSO',
    stock: 20,
    color: '#92400E',
  },
  {
    slug: 'roar-espresso-gold',
    nameVi: 'ROAR COFFEE ESPRESSO GOLD (250g)',
    nameEn: 'ROAR COFFEE ESPRESSO GOLD (250g)',
    shortVi: 'Túi Espresso Gold 250g',
    shortEn: 'Espresso Gold 250g',
    variant: '250g · Reserve (Quà tặng)',
    imageKey: 'product_signature_reserve',
    valueVnd: 245000,
    badgeVi: 'QUÀ VIP',
    badgeEn: 'VIP GIFT',
    stock: 15,
    color: '#B45309',
  },
  {
    slug: 'arabica-selection',
    nameVi: 'ROAR ARABICA SELECTION CẦU ĐẤT (250g)',
    nameEn: 'ROAR CAU DAT ARABICA SELECTION (250g)',
    shortVi: 'Túi Arabica Cầu Đất 250g',
    shortEn: 'Cau Dat Arabica 250g',
    variant: '250g · Nguyên hạt (Quà tặng)',
    imageKey: 'product_owl_roast',
    valueVnd: 265000,
    badgeVi: 'CẦU ĐẤT',
    badgeEn: 'SPECIALTY',
    stock: 15,
    color: '#065F46',
  },
  {
    slug: 'dieu-rang-muoi-vo-lua',
    nameVi: 'HẠT ĐIỀU RANG MUỐI VỎ LỤA BÌNH PHƯỚC',
    nameEn: 'HIGHLAND SALTED SKIN-ON CASHEWS',
    shortVi: 'Hộp Hạt Điều Rang Muối',
    shortEn: 'Salted Cashew Jar',
    variant: '250g · Quà tặng Hạt Cao Nguyên',
    imageKey: 'nut_cashew_salted_skin_on',
    valueVnd: 145000,
    badgeVi: 'HẠT ĐIỀU',
    badgeEn: 'CASHEWS',
    stock: 25,
    color: '#B45309',
  },
  {
    slug: 'mac-ca-nut-vo-size-23-26',
    nameVi: 'HẠT MẮC CA NỨT VỎ ĐẮK LẮK SIZE VIP',
    nameEn: 'DAK LAK CRACKED MACADAMIA NUTS',
    shortVi: 'Túi Mắc Ca Đắk Lắk',
    shortEn: 'Dak Lak Macadamia',
    variant: '250g · Kèm dụng cụ tách vỏ',
    imageKey: 'nut_macadamia_inshell',
    valueVnd: 165000,
    badgeVi: 'MẮC CA',
    badgeEn: 'MACADAMIA',
    stock: 20,
    color: '#854D0E',
  },
  {
    slug: 'hat-hon-hop-5-loai',
    nameVi: 'HẠT DINH DƯỠNG HỖN HỢP 5 LOẠI ROAR',
    nameEn: 'ROAR 5-NUT ARTISAN MIX',
    shortVi: 'Hộp Hạt Mix 5 Loại',
    shortEn: '5-Nut Mix Box',
    variant: '250g · Không dầu muối',
    imageKey: 'nut_five_mix',
    valueVnd: 155000,
    badgeVi: 'MIX 5 HẠT',
    badgeEn: '5-NUT MIX',
    stock: 25,
    color: '#047857',
  },
  {
    slug: 'bot-cacao',
    nameVi: 'BỘT CACAO NGUYÊN CHẤT 100% ROAR',
    nameEn: '100% PURE ROAR CACAO POWDER',
    shortVi: 'Túi Bột Cacao 100%',
    shortEn: '100% Pure Cacao',
    variant: '250g · Nguyên chất không đường',
    imageKey: 'cacao_pure_powder',
    valueVnd: 140000,
    badgeVi: 'CACAO 100%',
    badgeEn: 'PURE CACAO',
    stock: 25,
    color: '#6B2F1A',
  },
  {
    slug: 'merch-ly-su-roar',
    nameVi: 'LY SỨ TRÁNG MEN ROAR COFFEE®',
    nameEn: 'ROAR COFFEE® CERAMIC MUG',
    shortVi: 'Ly Sứ Tráng Men ROAR',
    shortEn: 'ROAR Ceramic Mug',
    variant: '320ml · Phiên bản Giới Hạn',
    imageKey: 'merch_roar_mug',
    valueVnd: 160000,
    badgeVi: 'LY SỨ VIP',
    badgeEn: 'ROAR MUG',
    stock: 18,
    color: '#0F766E',
  },
  {
    slug: 'merch-phin-ca-phe-roar',
    nameVi: 'PHIN PHA CÀ PHÊ NHÔM ANOD ROAR',
    nameEn: 'ROAR ANODIZED ALUMINUM PHIN',
    shortVi: 'Phin Nhôm Cao Cấp ROAR',
    shortEn: 'ROAR Aluminum Phin',
    variant: 'Size chuẩn 25g · Khắc logo',
    imageKey: 'merch_roar_phin',
    valueVnd: 135000,
    badgeVi: 'PHIN ROAR',
    badgeEn: 'ROAR PHIN',
    stock: 20,
    color: '#00552B',
  },
  {
    slug: 'merch-binh-giu-nhiet-roar',
    nameVi: 'BÌNH GIỮ NHIỆT INOX 304 ROAR COFFEE®',
    nameEn: 'ROAR COFFEE® 304 THERMAL TUMBLER',
    shortVi: 'Bình Giữ Nhiệt ROAR',
    shortEn: 'ROAR Thermal Tumbler',
    variant: '500ml · Giữ nóng/lạnh 12h',
    imageKey: 'merch_roar_thermos',
    valueVnd: 320000,
    badgeVi: 'SIÊU QUÀ',
    badgeEn: 'GRAND GIFT',
    stock: 10,
    color: '#7C2D12',
  },
  {
    slug: 'merch-tui-tote-canvas-roar',
    nameVi: 'TÚI TOTE CANVAS HERITAGE ROAR',
    nameEn: 'ROAR HERITAGE CANVAS TOTE',
    shortVi: 'Túi Tote Canvas ROAR',
    shortEn: 'ROAR Canvas Tote',
    variant: 'Canvas dày 14oz · Xanh Heritage',
    imageKey: 'merch_roar_tote',
    valueVnd: 150000,
    badgeVi: 'TOTE ROAR',
    badgeEn: 'ROAR TOTE',
    stock: 20,
    color: '#1E3A5F',
  },
  {
    slug: 'instant-silver-collection',
    nameVi: 'ROAR HÒA TAN — BỘ SƯU TẬP SILVER (10 Gói)',
    nameEn: 'ROAR INSTANT — SILVER COLLECTION (10 Sticks)',
    shortVi: 'Hộp Hòa Tan SILVER',
    shortEn: 'Instant Silver Box',
    variant: 'Box 10 Sticks · Quà tặng Game',
    imageKey: 'instant_silver_chill',
    valueVnd: 95000,
    badgeVi: 'SILVER BOX',
    badgeEn: 'SILVER BOX',
    stock: 30,
    color: '#475569',
  },
];

interface GameFlavorMeta {
  key: GameKey;
  themeVi: string;
  themeEn: string;
  archetype: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  giftPrimaryIdx: number;
  giftSecondaryIdx: number;
}

/**
 * 58 diverse game reward blueprints covering all extended games (`roarzuma` -> `roarlasercore`).
 * Every game has a unique mix of slot count (4–6), points tiers, %/fixed vouchers,
 * shipping perks, and real ROAR Coffee / Highland Nut / Cacao / Merch physical prizes.
 */
const EXTENDED_GAME_REWARD_PROFILES: GameFlavorMeta[] = [
  { key: 'roarzuma', themeVi: 'Ngọc Lục Bảo', themeEn: 'Emerald Zuma', archetype: 0, giftPrimaryIdx: 0, giftSecondaryIdx: 17 },
  { key: 'roarsurvivor', themeVi: 'Sinh Tồn', themeEn: 'Survivor', archetype: 3, giftPrimaryIdx: 7, giftSecondaryIdx: 15 },
  { key: 'roarhelix', themeVi: 'Tháp Xoắn', themeEn: 'Helix Drop', archetype: 1, giftPrimaryIdx: 3, giftSecondaryIdx: 11 },
  { key: 'roarminer', themeVi: 'Đào Vàng', themeEn: 'Gold Miner', archetype: 4, giftPrimaryIdx: 9, giftSecondaryIdx: 17 },
  { key: 'roararcher', themeVi: 'Xạ Thủ', themeEn: 'Archer', archetype: 2, giftPrimaryIdx: 12, giftSecondaryIdx: 6 },
  { key: 'roarmahjong', themeVi: 'Mạt Chược', themeEn: 'Mahjong', archetype: 5, giftPrimaryIdx: 13, giftSecondaryIdx: 16 },
  { key: 'roarmotor', themeVi: 'Đua Moto', themeEn: 'Moto Rush', archetype: 6, giftPrimaryIdx: 8, giftSecondaryIdx: 18 },
  { key: 'roarchess', themeVi: 'Kỳ Vương', themeEn: 'Grand Chess', archetype: 4, giftPrimaryIdx: 10, giftSecondaryIdx: 17 },
  { key: 'roarfish', themeVi: 'Đại Dương', themeEn: 'Ocean Hunter', archetype: 0, giftPrimaryIdx: 4, giftSecondaryIdx: 14 },
  { key: 'roartower', themeVi: 'Thủ Thành', themeEn: 'Tower Defense', archetype: 3, giftPrimaryIdx: 1, giftSecondaryIdx: 9 },
  { key: 'roarbilliards', themeVi: 'Cơ Thủ 8-Ball', themeEn: '8-Ball Pro', archetype: 7, giftPrimaryIdx: 15, giftSecondaryIdx: 8 },
  { key: 'roarangry', themeVi: 'Bắn Súng Cao Su', themeEn: 'Slingshot', archetype: 1, giftPrimaryIdx: 11, giftSecondaryIdx: 5 },
  { key: 'roarsolitaire', themeVi: 'Xếp Bài Cổ Điển', themeEn: 'Solitaire', archetype: 2, giftPrimaryIdx: 2, giftSecondaryIdx: 13 },
  { key: 'roarchessmaster', themeVi: 'Vua Cờ Thế', themeEn: 'Chess Puzzle', archetype: 6, giftPrimaryIdx: 16, giftSecondaryIdx: 10 },
  { key: 'roartetris', themeVi: 'Xếp Gạch Neon', themeEn: 'Neon Blocks', archetype: 3, giftPrimaryIdx: 3, giftSecondaryIdx: 18 },
  { key: 'roardragonrun', themeVi: 'Long Tốc', themeEn: 'Dragon Run', archetype: 4, giftPrimaryIdx: 9, giftSecondaryIdx: 12 },
  { key: 'roartienlen', themeVi: 'Tiến Lên Đỉnh Cao', themeEn: 'Card Clash', archetype: 0, giftPrimaryIdx: 6, giftSecondaryIdx: 15 },
  { key: 'roarxiangqi', themeVi: 'Cờ Tướng Trí Tuệ', themeEn: 'Xiangqi', archetype: 5, giftPrimaryIdx: 14, giftSecondaryIdx: 7 },
  { key: 'roarsudoku', themeVi: 'Sudoku Tinh Anh', themeEn: 'Sudoku Pro', archetype: 2, giftPrimaryIdx: 2, giftSecondaryIdx: 16 },
  { key: 'roarmines', themeVi: 'Dò Mìn Cao Nguyên', themeEn: 'Minesweeper', archetype: 7, giftPrimaryIdx: 4, giftSecondaryIdx: 11 },
  { key: 'roarairhockey', themeVi: 'Khúc Côn Cầu', themeEn: 'Air Hockey', archetype: 1, giftPrimaryIdx: 0, giftSecondaryIdx: 18 },
  { key: 'roarstackjump', themeVi: 'Nhảy Tháp Tầng', themeEn: 'Stack Jump', archetype: 6, giftPrimaryIdx: 5, giftSecondaryIdx: 13 },
  { key: 'roardrift', themeVi: 'Drift Phố Đêm', themeEn: 'Midnight Drift', archetype: 4, giftPrimaryIdx: 8, giftSecondaryIdx: 17 },
  { key: 'roargolf', themeVi: 'Golf Thượng Lưu', themeEn: 'Mini Golf', archetype: 0, giftPrimaryIdx: 10, giftSecondaryIdx: 12 },
  { key: 'roarpiano', themeVi: 'Phím Đàn Giao Hưởng', themeEn: 'Piano Tiles', archetype: 5, giftPrimaryIdx: 14, giftSecondaryIdx: 2 },
  { key: 'roarbowling', themeVi: 'Strike Bowling', themeEn: 'Pro Bowling', archetype: 3, giftPrimaryIdx: 11, giftSecondaryIdx: 15 },
  { key: 'roarmaze', themeVi: 'Mê Cung Hạt Rang', themeEn: 'Roast Maze', archetype: 2, giftPrimaryIdx: 1, giftSecondaryIdx: 16 },
  { key: 'roarbasket', themeVi: 'Úp Rổ 3 Điểm', themeEn: 'Hoops Dunk', archetype: 7, giftPrimaryIdx: 7, giftSecondaryIdx: 18 },
  { key: 'roarcyberbeat', themeVi: 'Nhịp Điệu Cyber', themeEn: 'Cyber Beat', archetype: 6, giftPrimaryIdx: 3, giftSecondaryIdx: 9 },
  { key: 'roarsmash', themeVi: 'Đập Khối Năng Lượng', themeEn: 'Power Smash', archetype: 1, giftPrimaryIdx: 13, giftSecondaryIdx: 6 },
  { key: 'roarhex', themeVi: 'Lục Giác Chiến Thuật', themeEn: 'Hex Logic', archetype: 5, giftPrimaryIdx: 12, giftSecondaryIdx: 0 },
  { key: 'roargalaxy', themeVi: 'Chiến Hạm Ngân Hà', themeEn: 'Galaxy Strike', archetype: 4, giftPrimaryIdx: 17, giftSecondaryIdx: 10 },
  { key: 'roarsuika', themeVi: 'Ghép Hạt Siêu Cấp', themeEn: 'Bean Merge', archetype: 0, giftPrimaryIdx: 14, giftSecondaryIdx: 4 },
  { key: 'roarpenalty', themeVi: 'Sút Luân Lưu', themeEn: 'Penalty Kick', archetype: 3, giftPrimaryIdx: 15, giftSecondaryIdx: 8 },
  { key: 'roarnutsort', themeVi: 'Phân Loại Hạt Cao Nguyên', themeEn: 'Nut Sort', archetype: 5, giftPrimaryIdx: 11, giftSecondaryIdx: 12 },
  { key: 'roardarts', themeVi: 'Phi Tiêu Tâm Đỏ', themeEn: 'Bullseye Darts', archetype: 7, giftPrimaryIdx: 16, giftSecondaryIdx: 1 },
  { key: 'roarrhythmchef', themeVi: 'Đầu Bếp Nhịp Điệu', themeEn: 'Rhythm Chef', archetype: 1, giftPrimaryIdx: 14, giftSecondaryIdx: 3 },
  { key: 'roaroanquan', themeVi: 'Ô Ăn Quan Truyền Thống', themeEn: 'O An Quan', archetype: 2, giftPrimaryIdx: 6, giftSecondaryIdx: 16 },
  { key: 'roarludo', themeVi: 'Cờ Cá Ngựa', themeEn: 'Ludo Arena', archetype: 0, giftPrimaryIdx: 5, giftSecondaryIdx: 18 },
  { key: 'roardripdraw', themeVi: 'Vẽ Dòng Pour-Over', themeEn: 'Drip Draw', archetype: 6, giftPrimaryIdx: 2, giftSecondaryIdx: 10 },
  { key: 'roarespressopipe', themeVi: 'Đường Ống 9 Bar', themeEn: 'Espresso Pipe', archetype: 3, giftPrimaryIdx: 8, giftSecondaryIdx: 15 },
  { key: 'roarothello', themeVi: 'Cờ Lật Othello', themeEn: 'Othello Flip', archetype: 1, giftPrimaryIdx: 13, giftSecondaryIdx: 0 },
  { key: 'roarcaromaster', themeVi: 'Kỳ Thủ Caro', themeEn: 'Caro Master', archetype: 2, giftPrimaryIdx: 19, giftSecondaryIdx: 7 },
  { key: 'roarbaucuatet', themeVi: 'Bầu Cua Tài Lộc', themeEn: 'Lucky Dice', archetype: 4, giftPrimaryIdx: 12, giftSecondaryIdx: 9 },
  { key: 'roarcuppinglab', themeVi: 'Phòng Thử Nếm Q-Grader', themeEn: 'Cupping Lab', archetype: 6, giftPrimaryIdx: 10, giftSecondaryIdx: 2 },
  { key: 'roarroastcurve', themeVi: 'Nghệ Nhân Đường Rang', themeEn: 'Roast Curve', archetype: 3, giftPrimaryIdx: 9, giftSecondaryIdx: 16 },
  { key: 'roarwordsearch', themeVi: 'Ô Chữ Cà Phê', themeEn: 'Word Search', archetype: 7, giftPrimaryIdx: 0, giftSecondaryIdx: 14 },
  { key: 'roarroasterytycoon', themeVi: 'Ông Trùm Xưởng Rang', themeEn: 'Roastery Tycoon', archetype: 4, giftPrimaryIdx: 17, giftSecondaryIdx: 8 },
  { key: 'roarroguedeck', themeVi: 'Chiến Thẻ Bài', themeEn: 'Rogue Deck', archetype: 0, giftPrimaryIdx: 7, giftSecondaryIdx: 12 },
  { key: 'roardungeonrpg', themeVi: 'Hầm Ngục Hạt Vàng', themeEn: 'Dungeon RPG', archetype: 3, giftPrimaryIdx: 9, giftSecondaryIdx: 17 },
  { key: 'roartacticsgrid', themeVi: 'Chiến Thuật Lưới Lửa', themeEn: 'Tactics Grid', archetype: 6, giftPrimaryIdx: 15, giftSecondaryIdx: 11 },
  { key: 'roarmetroidrun', themeVi: 'Đột Kích Cyber', themeEn: 'Metroid Run', archetype: 1, giftPrimaryIdx: 4, giftSecondaryIdx: 18 },
  { key: 'roarcybervolley', themeVi: 'Bóng Chuyền Ánh Sáng', themeEn: 'Cyber Volley', archetype: 7, giftPrimaryIdx: 3, giftSecondaryIdx: 13 },
  { key: 'roarholeio', themeVi: 'Hố Đen Nuốt Hạt', themeEn: 'Bean Hole', archetype: 5, giftPrimaryIdx: 11, giftSecondaryIdx: 19 },
  { key: 'roargravitydash', themeVi: 'Lướt Trọng Lực', themeEn: 'Gravity Dash', archetype: 0, giftPrimaryIdx: 1, giftSecondaryIdx: 15 },
  { key: 'roarblockcrush', themeVi: 'Nổ Khối Pha Lê', themeEn: 'Block Crush', archetype: 2, giftPrimaryIdx: 14, giftSecondaryIdx: 5 },
  { key: 'roarrhythmbeat', themeVi: 'Sân Khấu Âm Thanh', themeEn: 'Rhythm Beat', archetype: 4, giftPrimaryIdx: 18, giftSecondaryIdx: 10 },
  { key: 'roarlasercore', themeVi: 'Tia Laser Phản Xạ', themeEn: 'Laser Core', archetype: 6, giftPrimaryIdx: 17, giftSecondaryIdx: 8 },
  { key: 'roarblackjack', themeVi: 'Xì Dách Hoàng Gia 21', themeEn: 'Royal Blackjack 21', archetype: 0, giftPrimaryIdx: 2, giftSecondaryIdx: 11 },
  { key: 'roarnonogram', themeVi: 'Picross Hạt Vàng', themeEn: 'Golden Nonogram', archetype: 3, giftPrimaryIdx: 6, giftSecondaryIdx: 14 },
  { key: 'roarpinpoint', themeVi: 'Áp Suất Espresso 9-Bar', themeEn: '9-Bar Espresso', archetype: 1, giftPrimaryIdx: 9, giftSecondaryIdx: 4 },
  { key: 'roarflipcard', themeVi: 'Đảo Đèn Pha Lê', themeEn: 'Lights Out Matrix', archetype: 5, giftPrimaryIdx: 12, giftSecondaryIdx: 7 },
  { key: 'roarmole', themeVi: 'Bảo Vệ Vườn Cà Phê', themeEn: 'Highland Farm Guard', archetype: 2, giftPrimaryIdx: 15, giftSecondaryIdx: 3 },
  { key: 'roarvault', themeVi: 'Giải Mã Két Rang', themeEn: 'Roast Vault Code', archetype: 7, giftPrimaryIdx: 18, giftSecondaryIdx: 10 },
  { key: 'roardomino', themeVi: 'Đô-mi-nô Cà Phê', themeEn: 'Coffee Dominoes', archetype: 0, giftPrimaryIdx: 4, giftSecondaryIdx: 12 },
  { key: 'roarcheckers', themeVi: 'Cờ Đam Cao Nguyên', themeEn: 'Highland Checkers', archetype: 3, giftPrimaryIdx: 8, giftSecondaryIdx: 16 },
  { key: 'roarconnect4', themeVi: 'Nối 4 Hạt Vàng', themeEn: 'Golden Connect 4', archetype: 1, giftPrimaryIdx: 1, giftSecondaryIdx: 9 },
  { key: 'roarsimon', themeVi: 'Chuỗi Hương Vị', themeEn: 'Aroma Simon', archetype: 5, giftPrimaryIdx: 6, giftSecondaryIdx: 14 },
  { key: 'roartyping', themeVi: 'Phản Xạ Gọi Món', themeEn: 'Barista Order Blitz', archetype: 6, giftPrimaryIdx: 3, giftSecondaryIdx: 11 },
  { key: 'roarmancala', themeVi: 'Gieo Hạt Cao Nguyên', themeEn: 'Coffee Mancala', archetype: 0, giftPrimaryIdx: 5, giftSecondaryIdx: 13 },
  { key: 'roarsliding15', themeVi: 'Xếp Hình Hạt Rang', themeEn: 'Sliding Roast 15', archetype: 2, giftPrimaryIdx: 7, giftSecondaryIdx: 15 },
  { key: 'roarkingdom', themeVi: 'Vua Rang Cà Phê', themeEn: 'Roastery Reign', archetype: 4, giftPrimaryIdx: 10, giftSecondaryIdx: 18 },
  { key: 'roarscale', themeVi: 'Cân V60 Chuẩn Vị', themeEn: 'V60 Pour-Over Scale', archetype: 1, giftPrimaryIdx: 2, giftSecondaryIdx: 12 },
  { key: 'roartrivia', themeVi: 'Đấu Trường Q-Grader', themeEn: 'Q-Grader Trivia', archetype: 7, giftPrimaryIdx: 9, giftSecondaryIdx: 17 },
  { key: 'roarbattleship', themeVi: 'Hải Chiến Cà Phê', themeEn: 'Coffee Fleet 7×7', archetype: 3, giftPrimaryIdx: 4, giftSecondaryIdx: 14 },
  { key: 'roarwordle', themeVi: 'Đoán Từ Cà Phê', themeEn: 'Coffee Wordle', archetype: 5, giftPrimaryIdx: 8, giftSecondaryIdx: 16 },
  { key: 'roaryatzy', themeVi: 'Xúc Xắc Hạt Rang', themeEn: 'Coffee Yatzy', archetype: 0, giftPrimaryIdx: 1, giftSecondaryIdx: 11 },
  { key: 'roarstroop', themeVi: 'Bẫy Sắc Màu Hương Vị', themeEn: 'Aroma Stroop', archetype: 6, giftPrimaryIdx: 6, giftSecondaryIdx: 15 },
  { key: 'roarkakuro', themeVi: 'Ma Trận Pha Chế', themeEn: 'Brew Sum 4×4', archetype: 2, giftPrimaryIdx: 12, giftSecondaryIdx: 19 },
  { key: 'roardashserve', themeVi: 'Dây Chuyền Rang Xay', themeEn: 'Bean Conveyor 50s', archetype: 4, giftPrimaryIdx: 3, giftSecondaryIdx: 13 },
  { key: 'roarbrewdef', themeVi: 'Thủ Thành Cao Nguyên', themeEn: 'Highland Brew Defense', archetype: 1, giftPrimaryIdx: 5, giftSecondaryIdx: 14 },
  { key: 'roarcafejump', themeVi: 'Hạt Nhảy Tầng Mây', themeEn: 'Highland Sky Jump', archetype: 3, giftPrimaryIdx: 7, giftSecondaryIdx: 16 },
  { key: 'roarespressoshot', themeVi: 'Pháo Đạn Espresso', themeEn: 'Espresso Ricochet', archetype: 5, giftPrimaryIdx: 9, giftSecondaryIdx: 18 },
  { key: 'roarmusicbeat', themeVi: 'DJ Nhịp Điệu Rang', themeEn: 'DJ Beat Rush', archetype: 7, giftPrimaryIdx: 11, giftSecondaryIdx: 2 },
  { key: 'roarflipsaga', themeVi: 'Nổ Chuỗi Hạt Vàng', themeEn: 'Golden Bean Chain', archetype: 0, giftPrimaryIdx: 15, giftSecondaryIdx: 6 },
  { key: 'roarsprintcup', themeVi: 'Shipper Siêu Tốc', themeEn: 'Barista Sprint', archetype: 2, giftPrimaryIdx: 17, giftSecondaryIdx: 8 },
  { key: 'roarfrogger', themeVi: 'Hạt Qua Phố', themeEn: 'Highland Crossing', archetype: 1, giftPrimaryIdx: 0, giftSecondaryIdx: 11 },
  { key: 'roarinvaders', themeVi: 'Đại Chiến Sâu Hạt', themeEn: 'Roast Invaders', archetype: 3, giftPrimaryIdx: 7, giftSecondaryIdx: 17 },
  { key: 'roarsnakegrid', themeVi: 'Rắn Hạt Cổ Điển', themeEn: 'Espresso Snake', archetype: 4, giftPrimaryIdx: 9, giftSecondaryIdx: 15 },
  { key: 'roarbreakmatch', themeVi: 'Bóng Bàn Cao Nguyên', themeEn: 'Highland Ping-Pong', archetype: 6, giftPrimaryIdx: 12, giftSecondaryIdx: 2 },
  { key: 'roartapbrew', themeVi: 'Nén Cà Phê 15kg', themeEn: 'Barista Tamp Pro', archetype: 5, giftPrimaryIdx: 8, giftSecondaryIdx: 16 },
  { key: 'roarlattepour', themeVi: 'Xếp Tầng Bánh & Trà', themeEn: 'Tray Balance', archetype: 0, giftPrimaryIdx: 3, giftSecondaryIdx: 14 },
  { key: 'roarfloodfill', themeVi: 'Lan Tỏa Hương Vị', themeEn: 'Aroma Flood', archetype: 2, giftPrimaryIdx: 10, giftSecondaryIdx: 18 },
  { key: 'roarmatchpair', themeVi: 'Xếp Tủ Cà Phê', themeEn: 'Café Shelf Sort', archetype: 7, giftPrimaryIdx: 13, giftSecondaryIdx: 6 },
  { key: 'roarwarcard', themeVi: 'Đại Chiến Linh Vật', themeEn: 'Mascot Clash', archetype: 3, giftPrimaryIdx: 17, giftSecondaryIdx: 9 },
  { key: 'roardecoder', themeVi: 'Giải Mã Nốt Hương', themeEn: 'Aroma Scramble', archetype: 5, giftPrimaryIdx: 2, giftSecondaryIdx: 15 },
];

function makeGiftSlot(
  gameKey: GameKey,
  slotOrder: number,
  gift: GiftSpec,
  weight: number,
  prefixVi: string,
  prefixEn: string
): RewardTemplate {
  return {
    game_key: gameKey,
    slot_order: slotOrder,
    label_vi: `Tặng ${gift.shortVi}`,
    label_en: `Free ${gift.shortEn}`,
    description_vi: `${prefixVi}: Tặng ${gift.nameVi} kèm đơn hàng.`,
    description_en: `${prefixEn}: Complimentary ${gift.nameEn} with your order.`,
    reward_type: 'product_gift',
    reward_value: gift.valueVnd,
    min_order_value: 0,
    max_discount: 0,
    gift_product_id: null,
    gift_product_slug: gift.slug,
    gift_product_name_vi: gift.nameVi,
    gift_product_name_en: gift.nameEn,
    gift_product_variant: gift.variant,
    gift_image_key: gift.imageKey,
    weight,
    stock_total: gift.stock,
    stock_remaining: gift.stock,
    color_hex: gift.color,
    badge_vi: gift.badgeVi,
    badge_en: gift.badgeEn,
    active: 1,
  };
}

function makePointsSlot(
  gameKey: GameKey,
  slotOrder: number,
  points: number,
  themeVi: string,
  themeEn: string,
  weight: number,
  color = '#00552B'
): RewardTemplate {
  return {
    game_key: gameKey,
    slot_order: slotOrder,
    label_vi: `+${points} Điểm ${themeVi}`,
    label_en: `+${points} ${themeEn} Points`,
    description_vi: `Cộng trực tiếp ${points} điểm đổi quà vào ví thành viên ROAR CLUB.`,
    description_en: `${points} loyalty points credited directly to your ROAR CLUB wallet.`,
    reward_type: 'points',
    reward_value: points,
    min_order_value: 0,
    max_discount: 0,
    gift_product_id: null,
    gift_product_slug: '',
    gift_product_name_vi: '',
    gift_product_name_en: '',
    gift_product_variant: '',
    gift_image_key: 'product_robusta_house',
    weight,
    stock_total: -1,
    stock_remaining: -1,
    color_hex: color,
    badge_vi: `+${points}đ`,
    badge_en: `+${points} PTS`,
    active: 1,
  };
}

function makePercentVoucherSlot(
  gameKey: GameKey,
  slotOrder: number,
  pct: number,
  minOrder: number,
  maxDisc: number,
  themeVi: string,
  themeEn: string,
  weight: number,
  color = '#C6A667'
): RewardTemplate {
  return {
    game_key: gameKey,
    slot_order: slotOrder,
    label_vi: `Voucher ${themeVi} -${pct}%`,
    label_en: `${pct}% OFF ${themeEn} Voucher`,
    description_vi: `Giảm ${pct}% (tối đa ${(maxDisc / 1000).toFixed(0)}k) cho đơn từ ${(minOrder / 1000).toFixed(0)}k.`,
    description_en: `${pct}% OFF (max ${(maxDisc / 1000).toFixed(0)}k VND) on orders from ${(minOrder / 1000).toFixed(0)}k VND.`,
    reward_type: 'voucher_percent',
    reward_value: pct,
    min_order_value: minOrder,
    max_discount: maxDisc,
    gift_product_id: null,
    gift_product_slug: '',
    gift_product_name_vi: '',
    gift_product_name_en: '',
    gift_product_variant: '',
    gift_image_key: 'product_arabica_selection',
    weight,
    stock_total: -1,
    stock_remaining: -1,
    color_hex: color,
    badge_vi: `-${pct}%`,
    badge_en: `-${pct}%`,
    active: 1,
  };
}

function makeFixedVoucherSlot(
  gameKey: GameKey,
  slotOrder: number,
  amountVnd: number,
  minOrder: number,
  themeVi: string,
  themeEn: string,
  weight: number,
  color = '#B45309'
): RewardTemplate {
  const k = Math.round(amountVnd / 1000);
  const minK = Math.round(minOrder / 1000);
  return {
    game_key: gameKey,
    slot_order: slotOrder,
    label_vi: `Mã ${themeVi} -${k}.000₫`,
    label_en: `${k}k VND ${themeEn} Voucher`,
    description_vi: `Trừ thẳng ${k}.000₫ tiền hàng cho đơn ROAR từ ${minK}.000₫.`,
    description_en: `Instant ${k},000 VND off any ROAR order from ${minK},000 VND.`,
    reward_type: 'voucher_fixed',
    reward_value: amountVnd,
    min_order_value: minOrder,
    max_discount: amountVnd,
    gift_product_id: null,
    gift_product_slug: '',
    gift_product_name_vi: '',
    gift_product_name_en: '',
    gift_product_variant: '',
    gift_image_key: 'product_signature_reserve',
    weight,
    stock_total: -1,
    stock_remaining: -1,
    color_hex: color,
    badge_vi: `-${k}K`,
    badge_en: `-${k}K`,
    active: 1,
  };
}

function makeFreeshipSlot(
  gameKey: GameKey,
  slotOrder: number,
  minOrder: number,
  maxShip: number,
  themeVi: string,
  themeEn: string,
  weight: number,
  color = '#0F766E'
): RewardTemplate {
  const shipK = Math.round(maxShip / 1000);
  const minTxtVi = minOrder <= 0 ? 'mọi đơn hàng 0₫' : `đơn từ ${Math.round(minOrder / 1000)}.000₫`;
  const minTxtEn = minOrder <= 0 ? 'any order (0 VND min)' : `orders from ${Math.round(minOrder / 1000)}k VND`;
  return {
    game_key: gameKey,
    slot_order: slotOrder,
    label_vi: minOrder <= 0 ? `Freeship 0₫ ${themeVi}` : `Freeship ${themeVi}`,
    label_en: minOrder <= 0 ? `Zero-Min Freeship` : `${themeEn} Freeship`,
    description_vi: `Miễn phí giao hàng toàn quốc tối đa ${shipK}.000₫ cho ${minTxtVi}.`,
    description_en: `Free nationwide delivery up to ${shipK}k VND on ${minTxtEn}.`,
    reward_type: 'free_shipping',
    reward_value: maxShip,
    min_order_value: minOrder,
    max_discount: maxShip,
    gift_product_id: null,
    gift_product_slug: '',
    gift_product_name_vi: '',
    gift_product_name_en: '',
    gift_product_variant: '',
    gift_image_key: 'product_robusta_house',
    weight,
    stock_total: -1,
    stock_remaining: -1,
    color_hex: color,
    badge_vi: minOrder <= 0 ? 'SHIP 0Đ' : 'FREESHIP',
    badge_en: minOrder <= 0 ? '0Đ SHIP' : 'FREESHIP',
    active: 1,
  };
}

export function buildExtendedDiverseGameRewards(): RewardTemplate[] {
  return EXTENDED_GAME_REWARD_PROFILES.flatMap((meta, idx) => {
    const g1 = ROAR_GIFT_POOL[meta.giftPrimaryIdx % ROAR_GIFT_POOL.length];
    const g2 = ROAR_GIFT_POOL[meta.giftSecondaryIdx % ROAR_GIFT_POOL.length];
    const jitter = (idx % 4) * 5; // subtle variation in points/thresholds

    switch (meta.archetype) {
      case 0: // Jackpot Hunter (6 slots: Points + Fixed + Percent + Freeship + Gift 1 + VIP Gift 2)
        return [
          makePointsSlot(meta.key, 1, 25 + jitter, meta.themeVi, meta.themeEn, 30, '#00552B'),
          makeFixedVoucherSlot(meta.key, 2, 20000 + (idx % 3) * 5000, 150000, meta.themeVi, meta.themeEn, 24, '#D97706'),
          makePercentVoucherSlot(meta.key, 3, 12, 180000, 75000, meta.themeVi, meta.themeEn, 18, '#B45309'),
          makeFreeshipSlot(meta.key, 4, 99000, 35000, meta.themeVi, meta.themeEn, 14, '#0F766E'),
          makeGiftSlot(meta.key, 5, g1, 9, `Giải Vàng ${meta.themeVi}`, `${meta.themeEn} Gold Prize`),
          makeGiftSlot(meta.key, 6, g2, 5, `Siêu Jackpot ${meta.themeVi}`, `${meta.themeEn} Grand Jackpot`),
        ];

      case 1: // Voucher Storm (5 slots: Points + 3 tiered vouchers + Coffee/Nut gift)
        return [
          makePointsSlot(meta.key, 1, 35 + jitter, meta.themeVi, meta.themeEn, 28, '#065F46'),
          makePercentVoucherSlot(meta.key, 2, 10, 120000, 50000, meta.themeVi, meta.themeEn, 26, '#CA8A04'),
          makeFixedVoucherSlot(meta.key, 3, 35000, 220000, meta.themeVi, meta.themeEn, 22, '#C2410C'),
          makeFixedVoucherSlot(meta.key, 4, 65000, 420000, `VIP ${meta.themeVi}`, `VIP ${meta.themeEn}`, 14, '#7C2D12'),
          makeGiftSlot(meta.key, 5, g1, 10, `Quà Chinh Phục ${meta.themeVi}`, `${meta.themeEn} Champion Gift`),
        ];

      case 2: // Points Frenzy (5 slots: 3 escalating point tiers + 0đ Freeship + Gift)
        return [
          makePointsSlot(meta.key, 1, 30, meta.themeVi, meta.themeEn, 32, '#00552B'),
          makePointsSlot(meta.key, 2, 75 + jitter, `Combo ${meta.themeVi}`, `Combo ${meta.themeEn}`, 24, '#047857'),
          makePointsSlot(meta.key, 3, 160, `Siêu Điểm ${meta.themeVi}`, `Mega Points`, 12, '#A16207'),
          makeFreeshipSlot(meta.key, 4, 0, 35000, meta.themeVi, meta.themeEn, 20, '#0D9488'),
          makeGiftSlot(meta.key, 5, g1, 12, `Quà Đổi Điểm ${meta.themeVi}`, `${meta.themeEn} Master Gift`),
        ];

      case 3: // Double Gift Vault (6 slots: Points + Freeship + % + Fixed + 2 Physical Prizes)
        return [
          makePointsSlot(meta.key, 1, 40, meta.themeVi, meta.themeEn, 26, '#15803D'),
          makeFreeshipSlot(meta.key, 2, 150000, 35000, meta.themeVi, meta.themeEn, 20, '#0F766E'),
          makePercentVoucherSlot(meta.key, 3, 14, 200000, 85000, meta.themeVi, meta.themeEn, 20, '#B45309'),
          makeFixedVoucherSlot(meta.key, 4, 45000, 290000, meta.themeVi, meta.themeEn, 16, '#9A3412'),
          makeGiftSlot(meta.key, 5, g1, 11, `Rương Quà #1 ${meta.themeVi}`, `${meta.themeEn} Vault #1`),
          makeGiftSlot(meta.key, 6, g2, 7, `Rương Quà VIP ${meta.themeVi}`, `${meta.themeEn} VIP Vault`),
        ];

      case 4: // High Roller VIP (5 slots: Big points + 18% + 80k fixed + Express Freeship + Luxury Gift)
        return [
          makePointsSlot(meta.key, 1, 55 + jitter, `VIP ${meta.themeVi}`, `VIP ${meta.themeEn}`, 30, '#003D25'),
          makePercentVoucherSlot(meta.key, 2, 18, 280000, 120000, meta.themeVi, meta.themeEn, 24, '#B45309'),
          makeFixedVoucherSlot(meta.key, 3, 80000, 490000, `Thượng Hạng`, `High Roller`, 16, '#7C2D12'),
          makeFreeshipSlot(meta.key, 4, 120000, 40000, `Hỏa Tốc`, `Express`, 18, '#0F766E'),
          makeGiftSlot(meta.key, 5, g1, 12, `Giải Độc Đắc ${meta.themeVi}`, `${meta.themeEn} Grand Prize`),
        ];

      case 5: // Highland Snack & Brew Pairing (5 slots: Points + 25k + 12% + Nut/Cacao Gift + Coffee Gift)
        return [
          makePointsSlot(meta.key, 1, 45, meta.themeVi, meta.themeEn, 30, '#047857'),
          makeFixedVoucherSlot(meta.key, 2, 25000, 160000, `Combo Hạt`, `Pairing`, 24, '#C6A667'),
          makePercentVoucherSlot(meta.key, 3, 12, 150000, 65000, `Cà Phê × Hạt`, `Coffee × Nuts`, 22, '#92400E'),
          makeGiftSlot(meta.key, 4, g1, 14, `Quà Đặc Sản Cao Nguyên`, `Highland Snack Gift`),
          makeGiftSlot(meta.key, 5, g2, 10, `Quà Ghép Cặp ${meta.themeVi}`, `${meta.themeEn} Pairing Gift`),
        ];

      case 6: // Barista Pro (6 slots: Points + Bonus Points + 15% + 50k + Freeship + Specialty Gift)
        return [
          makePointsSlot(meta.key, 1, 30, meta.themeVi, meta.themeEn, 26, '#00552B'),
          makePointsSlot(meta.key, 2, 95, `Barista ${meta.themeVi}`, `Barista Bonus`, 16, '#15803D'),
          makePercentVoucherSlot(meta.key, 3, 15, 220000, 95000, `Quầy Bar`, `Barista`, 22, '#B45309'),
          makeFixedVoucherSlot(meta.key, 4, 50000, 320000, meta.themeVi, meta.themeEn, 16, '#9A3412'),
          makeFreeshipSlot(meta.key, 5, 140000, 35000, meta.themeVi, meta.themeEn, 12, '#0F766E'),
          makeGiftSlot(meta.key, 6, g1, 8, `Cúp Barista ${meta.themeVi}`, `${meta.themeEn} Barista Cup`),
        ];

      case 7: // Flash High-Odds (4 high-value slots: 50đ + -20% + Freeship 0đ + Premium Gift)
      default:
        return [
          makePointsSlot(meta.key, 1, 50 + jitter, meta.themeVi, meta.themeEn, 32, '#00552B'),
          makePercentVoucherSlot(meta.key, 2, 20, 240000, 100000, `Siêu Tốc`, `Flash Deal`, 28, '#B45309'),
          makeFreeshipSlot(meta.key, 3, 0, 35000, `Siêu Tốc`, `Flash`, 24, '#0F766E'),
          makeGiftSlot(meta.key, 4, g1, 16, `Thưởng Nóng ${meta.themeVi}`, `${meta.themeEn} Instant Prize`),
        ];
    }
  });
}

/**
 * Detects whether a game's loaded reward rows still come from the old identical 4-slot boilerplate
 * so both server startup migration and client fallback can seamlessly upgrade them without touching admin edits.
 */
export function isLegacyBoilerplateRewardSet(rows: Array<{ label_vi?: string; reward_type?: string }>): boolean {
  if (rows.length !== 4) return false;
  const labels = rows.map((r) => (r.label_vi || '').trim());
  return (
    labels.includes('+30 Điểm ROAR') &&
    labels.includes('Voucher Giảm 15%') &&
    labels.includes('Mã Miễn Phí Giao Hàng') &&
    labels.includes('Tặng Hòa Tan Silver Box')
  );
}
