import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit3,
  Gamepad2,
  Gift,
  Headphones,
  Newspaper,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product } from '../../context/StoreContext';
import { VndInput } from '../VndInput';
import {
  DEFAULT_CHECKIN_SCHEDULE,
  type CheckinScheduleDay,
  type GameConfigRecord,
  type GameKey,
  type GameRewardClaimRecord,
  type GameRewardRecord,
  type GameRewardType,
} from '../../lib/gamesCatalog';
import { MediaImage } from '../MediaImage';
import { AdminGamesAnalytics } from './AdminGamesAnalytics';

const GAME_LABELS: Record<GameKey, string> = {
  wheel: 'Vòng Quay May Mắn',
  latteart: 'ROAR Latte Art Studio · Vẽ Bọt Sữa',
  roaster: 'Master Roaster · Rang Hạt Cư M\'gar',
  phinstack: 'Phin Stack Tower · Xếp Tháp Phin',
  pinball: 'ROAR Pinball Cao Nguyên · Bắn Bi 2D',
  beandash: 'ROAR Bean Dash · Shipper Vượt Phố',
  wordbrew: 'Word Brew · Ô Chữ Cà Phê Mỗi Ngày',
  mergecup: 'ROAR Merge Cup · Hợp Nhất Ly',
  tripletile: 'ROAR Triple Tile · Ghép 3 Tầng',
  layersort: 'Coffee Layer Sort · Rót Tầng',
  baristarush: 'Good Barista Rush · Pha Chế',
  woodbolts: 'Gỡ Thanh Gỗ & Ốc Vít',
  blockblast: 'ROAR Block Blast · Xếp Khối',
  cubeaway: 'ROAR Cube Away 3D · Giải Khối',
  candysaga: 'ROAR Candy Saga · Kẹo Ngọt 8 Hướng',
  fruitninja: 'ROAR Fruit Ninja · Chém Trái Cây',
  shake: 'Lắc Điện Thoại Săn Quà',
  fortune: 'Xin Xăm Cà Phê Đầu Ngày',
  quiz: 'Trắc Nghiệm Gu 8 Cá Tính',
  memory: 'Lật Thẻ Ghép Đôi',
  harvest: 'Hứng Hạt Tây Nguyên',
  mystery: 'Hộp Quà Bí Ẩn',
  roar2048: 'ROAR 2048 · Tiến Hóa Cà Phê',
  coffeeconnect: 'Coffee Connect · Nối Cặp Hương Vị',
  roarfarm: 'ROAR Farm Mini · Nông Trại Tây Nguyên',
  phindrip: 'Phin Drip Master · Canh Nhịp Chiết Xuất',
  plinko: 'ROAR Plinko · Thả Hạt Cao Nguyên',
  clawmachine: 'ROAR Claw Machine · Máy Gắp 8 Linh Vật',
  coffeejam: 'ROAR Coffee Jam · Giải Cứu Xe Giao Cà Phê',
  scratchcard: 'Scratch & Roar · Thẻ Cào Nhũ Vàng R-O-A-R',
  beattap: 'ROAR Beat Tap · Bắt Nhịp Rang Xay',
  bubblepop: 'ROAR Bubble Pop · Bắn Bóng Hương Vị',
  brickbreaker: 'ROAR Brick Breaker · Phá Gạch Espresso',
  flappyeagle: 'ROAR Flappy Eagle · Đại Bàng Vượt Phin',
  slitherbean: 'ROAR Slither Bean · Rắn Săn Hạt Đấu Trường',
  knifehit: 'ROAR Knife Hit · Phóng Dao Thùng Rang',
  cutbean: 'ROAR Cut the Bean · Cắt Dây Hứng Hạt',
  roarzuma: 'ROAR Zuma Temple · Bắn Bi Cổ Tự',
  roarsurvivor: 'ROAR Survivor · Đấu Trường Sinh Tồn',
  roarhelix: 'ROAR Helix Drop · Tháp Xoắn 3D',
  roarminer: 'ROAR Đào Vàng · Mỏ Bazan Tây Nguyên',
  roararcher: 'ROAR Cung Thủ · Bắn Cung Cao Nguyên',
  roarmahjong: 'ROAR Mạt Chược Chill · Mahjong Solitaire',
  roarmotor: 'ROAR Lái Xe Cao Nguyên · Hill Climb Coffee',
  roarchess: 'ROAR Cờ Caro Đấu Trí · Gomoku Arena',
  roarfish: 'ROAR Câu Cá Chill · Hồ Cao Nguyên',
  roartower: 'ROAR Thủ Thành Cà Phê · Highland Defense',
  roarbilliards: 'ROAR Bida 8 Bi Hoàng Gia · Royal 8-Ball',
  roarangry: 'ROAR Ná Cao Su Phá Thành · Highland Slingshot',
  roarsolitaire: 'ROAR Bài Solitaire Hoàng Gia · Grand Coffee Solitaire',
  roarchessmaster: 'ROAR Cờ Vua Đại Kiện Tướng · Grandmaster Chess',
  roartetris: 'ROAR Xếp Gạch Hoàng Kim · Imperial Coffee Tetrix',
  roardragonrun: 'ROAR Rồng Thăng Long Không Chiến · Imperial Sky Raid',
  roartienlen: 'ROAR Tiến Lên Miền Nam · Đấu 3 AI Linh Vật',
  roarxiangqi: 'ROAR Cờ Tướng Hoàng Kim · Imperial Xiangqi',
  roarsudoku: 'ROAR Sudoku Hoàng Gia · 9×9 Tư Duy Đỉnh Cao',
  roarmines: 'ROAR Dò Mìn Cao Nguyên · Highland Minesweeper Pro',
  roarairhockey: 'ROAR Khúc Côn Cầu Bàn Neon · Air Hockey Arena',
  roarstackjump: 'ROAR Nhảy Bậc Đỉnh Cao · Highland Sky Jump',
  roardrift: 'ROAR Cao Tốc Neon 3D · Highland Turbo Drift',
  roargolf: 'ROAR Golf Hoàng Gia · Highland Mini-Golf Pro',
  roarpiano: 'ROAR Piano Hoàng Gia · Magic Tiles Concert',
  roarbowling: 'ROAR Bowling Hoàng Gia 3D · Neon Strike',
  roarmaze: 'ROAR Mê Cung Săn Hạt Neon · Golden Bean Chaser',
  roarbasket: 'ROAR Dunk Rush 3D · Bóng Rổ Arcade Stereo',
  roarcyberbeat: 'ROAR Neon Saber · Chém Khối Nhịp Điệu Stereo',
  roarsmash: 'ROAR Smash Court · Pickleball Đấu Trường',
  roarhex: 'ROAR Hexa Sort 3D · Xếp Chồng Lục Giác',
  roargalaxy: 'ROAR Astro Blaster · Chiến Cơ Thiên Hà',
  roarsuika: 'ROAR Suika Drop · Ghép Hạt Tây Nguyên',
  roarpenalty: 'ROAR Penalty King 3D · Đá Luân Lưu Đỉnh Cao',
  roarnutsort: 'ROAR Nut & Cacao Sort · Rót Tầng Hạt & Cacao',
  roardarts: 'ROAR Dart Master 501 · Phi Tiêu Hoàng Gia',
  roarrhythmchef: 'ROAR Rhythm Chef · Đứng Quầy Cà Phê & Hạt',
  roaroanquan: 'ROAR Ô Ăn Quan Cao Nguyên · Đấu AI 3 Cấp',
  roarludo: 'ROAR Cờ Cá Ngựa Hoàng Gia · Ludo 4 Linh Vật',
  roardripdraw: 'ROAR Drip Draw · Vẽ Đường Dẫn Cốt Phin',
  roarespressopipe: 'ROAR Espresso Pipe · Nối Ống Chiết Xuất',
  roarothello: 'ROAR Cờ Lật Bazan · Othello 8×8',
  roarcaromaster: 'ROAR Cờ Caro Cao Nguyên · Gomoku 13×13 AI',
  roarbaucuatet: 'ROAR Bầu Cua Cao Nguyên · 6 Linh Vật & Bát Gốm',
  roarcuppinglab: 'ROAR Cupping Master · Thử Nếm Đặc Sản Q-Grader',
  roarroastcurve: 'ROAR Nhịp Rang 210°C · Artisan Drum Roaster',
  roarwordsearch: 'ROAR Ô Chữ Cà Phê · Tìm Từ 8×8 Cỡ Chữ Lớn',
  roarroasterytycoon: 'ROAR Empire · Đế Chế Xưởng Rang & Chuỗi Quán (Full 30 Ngày)',
  roarroguedeck: 'ROAR Highlands · Chiến Thần Thẻ Bài Roguelike (Full 6 Tầng)',
  roardungeonrpg: 'ROAR Chronicles · Hầm Ngục Đại Ngàn Action RPG (Full 60fps)',
  roartacticsgrid: 'ROAR Tactics · Chiến Thuật 8 Linh Vật 8×6 (Full 4 Chương)',
  roarmetroidrun: 'ROAR Cyber Express · Hành Động Platformer Đấu Boss (Full)',
  roarcybervolley: 'ROAR Cyber Volley · Bóng Chuyền Plasma 1v1 (HOT)',
  roarholeio: 'ROAR Espresso Vortex · Hố Đen Nuốt Thành Phố 360° (HOT)',
  roargravitydash: 'ROAR Gravity Dash · Đảo Trọng Lực Ánh Sáng 1 Chạm (HOT)',
  roarblockcrush: 'ROAR Plasma Ballz · Phá Gạch Nảy Chuỗi 40+ Bi (HOT)',
  roarrhythmbeat: 'ROAR Cyber Taiko · Trống Hội Tây Nguyên 3 BPM (HOT)',
  roarlasercore: 'ROAR Laser Prism · Quang Học Lăng Kính 6 Màn (HOT)',
  roarblackjack: 'ROAR Xì Dách Hoàng Gia · Coffee House 21 (NEW)',
  roarnonogram: 'ROAR Picross Hạt Vàng · Nonogram 6×6 (NEW)',
  roarpinpoint: 'ROAR Săn Đỉnh Espresso · Áp Suất 9-Bar (NEW)',
  roarflipcard: 'ROAR Đảo Đèn Pha Lê · Highland Lights Out 5×5 (NEW)',
  roarmole: 'ROAR Bảo Vệ Vườn Cà Phê · Farm Guard 40s (NEW)',
  roarvault: 'ROAR Giải Mã Két Rang · Mastermind Roast Code (NEW)',
  roardomino: 'ROAR Cờ Đô-mi-nô Cà Phê · 28 Quân Hạt Rang (NEW)',
  roarcheckers: 'ROAR Cờ Đam Cao Nguyên · Highland Checkers 8×8 (NEW)',
  roarconnect4: 'ROAR Nối 4 Hạt Vàng · Golden Connect Four 7×6 (NEW)',
  roarsimon: 'ROAR Chuỗi Hương Vị · Aroma Simon Memory (NEW)',
  roartyping: 'ROAR Phản Xạ Gọi Món · Barista Order Blitz 45s (NEW)',
  roarmancala: 'ROAR Gieo Hạt Cao Nguyên · Coffee Mancala 48 Hạt (NEW)',
  roarsliding15: 'ROAR Xếp Hình Hạt Rang · Sliding Roast 15 (NEW)',
  roarkingdom: 'ROAR Vua Rang Cà Phê · Roastery Reign 12 Mùa (NEW)',
  roarscale: 'ROAR Cân V60 Chuẩn Vị · Pour-Over Precision (NEW)',
  roartrivia: 'ROAR Đấu Trường Tri Thức · Q-Grader Trivia Duel (NEW)',
  roarbattleship: 'ROAR Hải Chiến Cà Phê · Coffee Fleet 7×7 (NEW)',
  roarwordle: 'ROAR Đoán Từ Cà Phê · Coffee Wordle 5 Chữ (NEW)',
  roaryatzy: 'ROAR Xúc Xắc Hạt Rang · Coffee Yatzy 5 Viên (NEW)',
  roarstroop: 'ROAR Bẫy Sắc Màu Hương Vị · Aroma Stroop 45s (NEW)',
  roarkakuro: 'ROAR Ma Trận Pha Chế · Brew Sum 4×4 (NEW)',
  roardashserve: 'ROAR Dây Chuyền Rang Xay · Bean Conveyor 50s (NEW)',
  roarbrewdef: 'ROAR Thủ Thành Cao Nguyên · Brew Defense 5 Vòng (NEW)',
  roarcafejump: 'ROAR Hạt Nhảy Tầng Mây · Sky Bean Jump 5 Tầng (NEW)',
  roarespressoshot: 'ROAR Pháo Đạn Espresso · Ricochet 5 Màn (NEW)',
  roarmusicbeat: 'ROAR DJ Nhịp Điệu Rang · Beat Rush 5 Sàn (NEW)',
  roarflipsaga: 'ROAR Nổ Chuỗi Hạt Vàng · Bean Chain Pop 5 Màn (NEW)',
  roarsprintcup: 'ROAR Shipper Siêu Tốc · Barista Sprint 5 Chặng (NEW)',
  roarfrogger: 'ROAR Hạt Qua Phố · Highland Crossing 5 Màn (NEW)',
  roarinvaders: 'ROAR Đại Chiến Sâu Hạt · Roast Invaders 5 Đợt (NEW)',
  roarsnakegrid: 'ROAR Rắn Hạt Cổ Điển · Espresso Snake 5 Bản Đồ (NEW)',
  roarbreakmatch: 'ROAR Bóng Bàn Cao Nguyên · Highland Ping-Pong (NEW)',
  roartapbrew: 'ROAR Nén Cà Phê 15kg · Barista Tamp Pro (NEW)',
  roarlattepour: 'ROAR Xếp Tầng Bánh & Trà · Café Tray Catcher (NEW)',
  roarfloodfill: 'ROAR Lan Tỏa Hương Vị · Aroma Flood 10×10 (NEW)',
  roarmatchpair: 'ROAR Xếp Tủ Cà Phê · Café Shelf Sort (NEW)',
  roarwarcard: 'ROAR Đại Chiến Linh Vật · Mascot Card Clash (NEW)',
  roardecoder: 'ROAR Giải Mã Nốt Hương · Coffee Anagram Blitz (NEW)',
};

const REWARD_TYPE_LABELS: Record<GameRewardType, string> = {
  points: 'Điểm thưởng ROAR (Tự động cộng)',
  voucher_percent: 'Mã giảm giá theo % (Single-use)',
  voucher_fixed: 'Mã giảm tiền mặt VNĐ (Single-use)',
  free_shipping: 'Mã Freeship (Miễn phí giao hàng)',
  product_gift: 'Quà tặng Sản phẩm ROAR kèm đơn hàng',
};

interface RewardFormState {
  id?: number;
  game_key: GameKey;
  slot_order: number;
  label_vi: string;
  label_en: string;
  description_vi: string;
  description_en: string;
  reward_type: GameRewardType;
  reward_value: number;
  min_order_value: number;
  max_discount: number;
  gift_product_id: number | null;
  gift_product_slug: string;
  gift_product_name_vi: string;
  gift_product_name_en: string;
  gift_product_variant: string;
  gift_image_key: string;
  weight: number;
  stock_total: number;
  stock_remaining: number;
  color_hex: string;
  badge_vi: string;
  badge_en: string;
  active: number;
}

export const AdminGamesManager: React.FC = () => {
  const { apiFetch, showToast } = useStore();

  const [subTab, setSubTab] = useState<'rewards' | 'analytics' | 'checkin' | 'claims' | 'support_news'>('rewards');
  const [selectedGame, setSelectedGame] = useState<GameKey>('wheel');
  const [gameSearch, setGameSearch] = useState('');
  const [showAllGameGrid, setShowAllGameGrid] = useState(false);
  const [configs, setConfigs] = useState<GameConfigRecord[]>([]);
  const [rewards, setRewards] = useState<GameRewardRecord[]>([]);
  const [confirmDeleteRewardId, setConfirmDeleteRewardId] = useState<number | null>(null);
  const [claims, setClaims] = useState<GameRewardClaimRecord[]>([]);
  const [checkinSchedule, setCheckinSchedule] = useState<CheckinScheduleDay[]>(DEFAULT_CHECKIN_SCHEDULE);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingCheckin, setSavingCheckin] = useState(false);
  const [claimFilter, setClaimFilter] = useState<'all' | 'active' | 'redeemed' | 'fulfilled'>('all');

  const [adminTickets, setAdminTickets] = useState<any[]>([]);
  const [ticketReplyText, setTicketReplyText] = useState<Record<number, string>>({});
  const [newsForm, setNewsForm] = useState({ titleVi: '', titleEn: '', summaryVi: '', summaryEn: '', tag: 'event', pinned: true });
  const [newsItems, setNewsItems] = useState<any[]>([]);

  const [editingCfg, setEditingCfg] = useState<GameConfigRecord | null>(null);
  const [modalReward, setModalReward] = useState<RewardFormState | null>(null);
  const [savingReward, setSavingReward] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [gamesRes, prodsRes, ticketsRes, newsRes] = await Promise.all([
        apiFetch('/api/admin/games'),
        apiFetch('/api/admin/products'),
        apiFetch('/api/support/tickets?scope=all'),
        apiFetch('/api/game-news'),
      ]);
      if (gamesRes.ok) {
        const d = await gamesRes.json();
        setConfigs(d.configs || []);
        setRewards(d.rewards || []);
        setClaims(d.claims || []);
        if (Array.isArray(d.checkinSchedule) && d.checkinSchedule.length === 7) {
          setCheckinSchedule(d.checkinSchedule);
        }
      }
      if (prodsRes.ok) {
        const pd = await prodsRes.json();
        setCatalogProducts(pd.products || []);
      }
      if (ticketsRes.ok) {
        const td = await ticketsRes.json();
        setAdminTickets(td.tickets || []);
      }
      if (newsRes.ok) {
        const nd = await newsRes.json();
        setNewsItems(nd.posts || []);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const match = configs.find((c) => c.game_key === selectedGame);
    if (match) setEditingCfg({ ...match });
  }, [configs, selectedGame]);

  const currentRewards = useMemo(
    () =>
      rewards
        .filter((r) => r.game_key === selectedGame)
        .sort((a, b) => a.slot_order - b.slot_order || a.id - b.id),
    [rewards, selectedGame]
  );

  const totalActiveWeight = useMemo(
    () =>
      currentRewards
        .filter((r) => r.active && (r.stock_total < 0 || r.stock_remaining > 0))
        .reduce((acc, r) => acc + Math.max(1, Number(r.weight || 1)), 0),
    [currentRewards]
  );

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCfg) return;
    setSavingConfig(true);
    try {
      const res = await apiFetch(`/api/admin/games/configs/${editingCfg.game_key}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingCfg),
      });
      if (res.ok) {
        showToast('Đã lưu cấu hình trò chơi thành công');
        await loadAll();
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'Lỗi lưu cấu hình');
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const openCreateRewardModal = () => {
    const maxSlot = currentRewards.reduce((m, r) => Math.max(m, r.slot_order || 0), 0);
    setModalReward({
      game_key: selectedGame,
      slot_order: maxSlot + 1,
      label_vi: 'Tặng Sản Phẩm ROAR',
      label_en: 'Free ROAR Coffee Gift',
      description_vi: 'Quà tặng kèm miễn phí khi đặt đơn hàng ROAR COFFEE.',
      description_en: 'Complimentary coffee gift attached to your next ROAR order.',
      reward_type: 'product_gift',
      reward_value: 185000,
      min_order_value: 0,
      max_discount: 0,
      gift_product_id: catalogProducts[0]?.id ?? null,
      gift_product_slug: catalogProducts[0]?.slug || '',
      gift_product_name_vi: catalogProducts[0]?.name_vi || '',
      gift_product_name_en: catalogProducts[0]?.name_en || '',
      gift_product_variant: catalogProducts[0]?.variants?.[0]?.label || 'Quà tặng Game',
      gift_image_key: catalogProducts[0]?.image_key || 'product_robusta_house',
      weight: 10,
      stock_total: 30,
      stock_remaining: 30,
      color_hex: '#00552B',
      badge_vi: 'QUÀ TẶNG',
      badge_en: 'GIFT',
      active: 1,
    });
  };

  const openEditOrReplaceModal = (rw: GameRewardRecord) => {
    setModalReward({
      id: rw.id,
      game_key: rw.game_key,
      slot_order: rw.slot_order,
      label_vi: rw.label_vi,
      label_en: rw.label_en,
      description_vi: rw.description_vi,
      description_en: rw.description_en,
      reward_type: rw.reward_type,
      reward_value: rw.reward_value,
      min_order_value: rw.min_order_value,
      max_discount: rw.max_discount,
      gift_product_id: rw.gift_product_id,
      gift_product_slug: rw.gift_product_slug,
      gift_product_name_vi: rw.gift_product_name_vi,
      gift_product_name_en: rw.gift_product_name_en,
      gift_product_variant: rw.gift_product_variant,
      gift_image_key: rw.gift_image_key || 'product_robusta_house',
      weight: rw.weight,
      stock_total: rw.stock_total,
      stock_remaining: rw.stock_remaining,
      color_hex: rw.color_hex || '#00552B',
      badge_vi: rw.badge_vi,
      badge_en: rw.badge_en,
      active: rw.active,
    });
  };

  const handleAttachProductToReward = (productIdStr: string) => {
    if (!modalReward) return;
    const prod = catalogProducts.find((p) => String(p.id) === productIdStr);
    if (!prod) return;
    const defaultVariant = prod.variants?.[0]?.label || prod.moq || 'Standard';
    setModalReward({
      ...modalReward,
      reward_type: 'product_gift',
      gift_product_id: prod.id,
      gift_product_slug: prod.slug,
      gift_product_name_vi: prod.name_vi,
      gift_product_name_en: prod.name_en,
      gift_product_variant: `${defaultVariant} (Quà tặng)`,
      gift_image_key: prod.image_key,
      reward_value: prod.price_vnd || modalReward.reward_value,
      label_vi: `Tặng ${prod.name_vi.replace(/^ROAR COFFEE\s*/i, '').slice(0, 26)}`,
      label_en: `Free ${prod.name_en.replace(/^ROAR COFFEE\s*/i, '').slice(0, 26)}`,
      description_vi: `Tặng kèm miễn phí 1 sản phẩm ${prod.name_vi} khi đặt đơn hàng.`,
      description_en: `Complimentary ${prod.name_en} attached to your order.`,
      badge_vi: 'QUÀ TẶNG',
      badge_en: 'GIFT',
    });
  };

  const handleSaveReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalReward) return;
    setSavingReward(true);
    try {
      const isEdit = Boolean(modalReward.id);
      const url = isEdit ? `/api/admin/games/rewards/${modalReward.id}` : '/api/admin/games/rewards';
      const res = await apiFetch(url, {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modalReward),
      });
      if (res.ok) {
        showToast(isEdit ? 'Đã cập nhật / thay thế phần thưởng thành công' : 'Đã thêm phần thưởng mới');
        setModalReward(null);
        await loadAll();
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'Lỗi lưu phần thưởng');
      }
    } finally {
      setSavingReward(false);
    }
  };

  const handleToggleRewardActive = async (rw: GameRewardRecord) => {
    const res = await apiFetch(`/api/admin/games/rewards/${rw.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: rw.active ? 0 : 1 }),
    });
    if (res.ok) {
      showToast(rw.active ? 'Đã ẩn phần thưởng' : 'Đã bật lại phần thưởng');
      await loadAll();
    }
  };

  const handleQuickRestock = async (rw: GameRewardRecord) => {
    const nextTotal = rw.stock_total < 0 ? 30 : rw.stock_total + 20;
    const nextRem = rw.stock_remaining < 0 ? 30 : rw.stock_remaining + 20;
    const res = await apiFetch(`/api/admin/games/rewards/${rw.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stock_total: nextTotal, stock_remaining: nextRem }),
    });
    if (res.ok) {
      showToast(`Đã bổ sung +20 suất cho "${rw.label_vi}"`);
      await loadAll();
    }
  };

  const handleDeleteReward = async (rw: GameRewardRecord) => {
    const res = await apiFetch(`/api/admin/games/rewards/${rw.id}`, { method: 'DELETE' });
    setConfirmDeleteRewardId(null);
    if (res.ok) {
      showToast(`Đã xóa phần thưởng "${rw.label_vi}"`);
      await loadAll();
    }
  };

  const handleSaveCheckinSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCheckin(true);
    try {
      const res = await apiFetch('/api/admin/games/checkin-schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schedule: checkinSchedule }),
      });
      if (res.ok) {
        showToast('Đã cập nhật lịch thưởng Điểm Danh 7 Ngày');
        await loadAll();
      } else {
        showToast('Lỗi lưu lịch điểm danh');
      }
    } finally {
      setSavingCheckin(false);
    }
  };

  const handleUpdateClaimStatus = async (claimId: number, status: string, note?: string) => {
    const res = await apiFetch(`/api/admin/games/claims/${claimId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, ...(note !== undefined ? { admin_note: note } : {}) }),
    });
    if (res.ok) {
      showToast('Đã cập nhật trạng thái trao thưởng');
      await loadAll();
    }
  };

  const filteredClaims = useMemo(() => {
    if (claimFilter === 'all') return claims;
    return claims.filter((c) => c.status === claimFilter);
  }, [claims, claimFilter]);

  const allGameKeys = useMemo(() => Object.keys(GAME_LABELS) as GameKey[], []);
  const filteredGameKeys = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    if (!q) return allGameKeys;
    return allGameKeys.filter(
      (gk) => gk.toLowerCase().includes(q) || GAME_LABELS[gk].toLowerCase().includes(q)
    );
  }, [allGameKeys, gameSearch]);

  const currentGameIdx = allGameKeys.indexOf(selectedGame);
  const stepSelectedGame = (dir: -1 | 1) => {
    const nextIdx = (currentGameIdx + dir + allGameKeys.length) % allGameKeys.length;
    setSelectedGame(allGameKeys[nextIdx]);
  };

  const QUICK_PINNED_GAMES: GameKey[] = ['wheel', 'shake', 'fortune', 'quiz', 'mystery', 'cubeaway'];

  return (
    <div className="space-y-4">
      {/* Compact Header & Sub-Tabs */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-[#202020]/10 dark:border-[#2E443A] p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#111111] dark:text-[#F8F5EF] flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
              <span>Quản lý {allGameKeys.length} Mini-Game & Kho Quà Tặng</span>
            </h2>
            <p className="text-xs text-[#202020]/65 dark:text-slate-300 mt-0.5">
              Chỉnh luật chơi, kho quà tặng sản phẩm, voucher, điểm danh 7 ngày & theo dõi tỷ lệ chuyển đổi.
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              onClick={() => setSubTab('rewards')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'rewards'
                  ? 'bg-[#00552B] text-white'
                  : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2B4137]'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Kho Quà ({allGameKeys.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('analytics')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'analytics'
                  ? 'bg-[#00552B] text-white'
                  : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2B4137]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Thống Kê</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('checkin')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'checkin'
                  ? 'bg-[#00552B] text-white'
                  : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2B4137]'
              }`}
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span>Điểm Danh 7N</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('claims')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'claims'
                  ? 'bg-[#00552B] text-white'
                  : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2B4137]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Trúng Quà ({claims.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('support_news')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'support_news'
                  ? 'bg-[#00552B] text-white'
                  : 'bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-[#2B4137]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>CSKH & Tin ({adminTickets.length})</span>
            </button>
          </div>
        </div>
      </div>

      {subTab === 'analytics' ? (
        <AdminGamesAnalytics />
      ) : loading ? (
        <div className="py-10 text-center text-sm text-[#202020]/60 dark:text-slate-300">Đang tải dữ liệu trò chơi...</div>
      ) : subTab === 'rewards' ? (
        <div className="space-y-4">
          {/* Compact 1-Row Game Selector Bar (Replaces 14-row pill wall) */}
          <div className="bg-white dark:bg-[#16221D] rounded-xl border border-[#202020]/10 dark:border-[#2E443A] p-3 space-y-2.5">
            <div className="flex flex-col md:flex-row md:items-center gap-2">
              {/* Searchable Dropdown + Prev/Next */}
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => stepSelectedGame(-1)}
                  title="Game trước"
                  className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-[#354E43] hover:border-[#00552B] cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={selectedGame}
                  onChange={(e) => setSelectedGame(e.target.value as GameKey)}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-[#C6A667]/60 bg-[#FAF7F0] dark:bg-[#23362E] text-xs font-bold text-[#111111] dark:text-[#F8F5EF] cursor-pointer"
                >
                  {filteredGameKeys.map((gk) => {
                    const idx = allGameKeys.indexOf(gk) + 1;
                    const cnt = rewards.filter((r) => r.game_key === gk).length;
                    return (
                      <option key={gk} value={gk}>
                        {String(idx).padStart(2, '0')}. {GAME_LABELS[gk]} ({cnt} quà)
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => stepSelectedGame(1)}
                  title="Game tiếp theo"
                  className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-[#354E43] hover:border-[#00552B] cursor-pointer shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667] px-2 py-1 rounded bg-[#00552B]/8 dark:bg-[#C6A667]/15 tabular-nums shrink-0">
                  {currentGameIdx + 1}/{allGameKeys.length}
                </span>
              </div>

              {/* Quick Search + Optional Grid Toggle */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="relative flex-1 md:w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={gameSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGameSearch(val);
                      const match = allGameKeys.find(
                        (gk) => gk.toLowerCase().includes(val.trim().toLowerCase()) || GAME_LABELS[gk].toLowerCase().includes(val.trim().toLowerCase())
                      );
                      if (val.trim() && match) setSelectedGame(match);
                    }}
                    placeholder="Lọc nhanh 59 game..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#354E43] bg-white dark:bg-[#23362E] text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllGameGrid((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#354E43] hover:border-[#00552B] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{showAllGameGrid ? 'Thu gọn' : `Xem tất cả (${allGameKeys.length})`}</span>
                  {showAllGameGrid ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Single-Row Flagship Quick Shortcuts */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
                Nổi bật:
              </span>
              {QUICK_PINNED_GAMES.map((gk) => {
                const cnt = rewards.filter((r) => r.game_key === gk).length;
                const active = selectedGame === gk;
                return (
                  <button
                    key={gk}
                    type="button"
                    onClick={() => setSelectedGame(gk)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer border whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                        : 'bg-[#FAF7F0] dark:bg-[#1E2E27] border-[#202020]/10 dark:border-[#2E443A] hover:border-[#C6A667]'
                    }`}
                  >
                    {GAME_LABELS[gk].split('·')[0].trim()} ({cnt})
                  </button>
                );
              })}
            </div>

            {/* Optional Expandable Compact Grid (Hidden by default) */}
            {showAllGameGrid && (
              <div className="pt-2.5 border-t border-[#202020]/10 dark:border-[#2E443A] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {filteredGameKeys.map((gk) => {
                  const cnt = rewards.filter((r) => r.game_key === gk).length;
                  const active = selectedGame === gk;
                  return (
                    <button
                      key={gk}
                      type="button"
                      onClick={() => {
                        setSelectedGame(gk);
                        setShowAllGameGrid(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] font-semibold transition-colors cursor-pointer border truncate ${
                        active
                          ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                          : 'bg-slate-50 dark:bg-[#1C2C25] border-[#202020]/10 dark:border-[#2E443A] hover:border-[#C6A667]'
                      }`}
                      title={`${GAME_LABELS[gk]} (${cnt})`}
                    >
                      {GAME_LABELS[gk]} ({cnt})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Game Config Card */}
          {editingCfg && (
            <form
              onSubmit={handleSaveConfig}
              className="p-5 rounded-2xl bg-white dark:bg-[#16221D] border border-[#202020]/10 dark:border-[#2E443A] space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-bold text-sm text-[#111111] dark:text-[#F8F5EF]">
                  Cấu hình luật chơi: {GAME_LABELS[editingCfg.game_key]}
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingCfg.active)}
                    onChange={(e) => setEditingCfg({ ...editingCfg, active: e.target.checked ? 1 : 0 })}
                    className="w-4 h-4 accent-[#00552B] dark:text-slate-50"
                  />
                  <span>Đang mở trên website (/play)</span>
                </label>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Tên game (VI)
                  </label>
                  <input
                    type="text"
                    value={editingCfg.title_vi}
                    onChange={(e) => setEditingCfg({ ...editingCfg, title_vi: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Tên game (EN)
                  </label>
                  <input
                    type="text"
                    value={editingCfg.title_en}
                    onChange={(e) => setEditingCfg({ ...editingCfg, title_en: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Lượt Free / Ngày
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingCfg.daily_free_plays}
                    onChange={(e) => setEditingCfg({ ...editingCfg, daily_free_plays: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Điểm đổi lượt thêm
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editingCfg.extra_play_cost_points}
                    onChange={(e) => setEditingCfg({ ...editingCfg, extra_play_cost_points: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Điểm tối thiểu thắng
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingCfg.min_score_to_win}
                    onChange={(e) => setEditingCfg({ ...editingCfg, min_score_to_win: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent text-xs tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingConfig ? 'Đang lưu...' : 'Lưu cấu hình Game'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Rewards Pool & Gift Replacement Table */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#16221D] border border-[#202020]/10 dark:border-[#2E443A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-base text-[#111111] dark:text-[#F8F5EF]">
                  Danh sách Phần thưởng & Quà tặng kèm — {GAME_LABELS[selectedGame]}
                </h3>
                <p className="text-xs text-[#202020]/65 dark:text-slate-300">
                  Bấm <strong>Sửa / Thay Quà</strong> ở bất kỳ dòng nào để đổi sang sản phẩm ROAR khác, đổi voucher hoặc chỉnh tỷ lệ trúng.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateRewardModal}
                className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm Quà / Ô Thưởng</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#202020]/10 dark:border-[#2E443A] text-[11px] uppercase text-[#202020]/60 dark:text-slate-300">
                    <th className="py-2.5 pr-3">Ô / Nhãn</th>
                    <th className="py-2.5 px-3">Loại & Quà đính kèm</th>
                    <th className="py-2.5 px-3 text-right">Giá trị / ĐH tối thiểu</th>
                    <th className="py-2.5 px-3 text-right">Trọng số (Tỷ lệ %)</th>
                    <th className="py-2.5 px-3 text-right">Tồn kho quà</th>
                    <th className="py-2.5 px-3 text-center">Trạng thái</th>
                    <th className="py-2.5 pl-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                  {currentRewards.map((rw) => {
                    const isEligible = rw.active && (rw.stock_total < 0 || rw.stock_remaining > 0);
                    const pct =
                      isEligible && totalActiveWeight > 0
                        ? ((Math.max(1, rw.weight) / totalActiveWeight) * 100).toFixed(1)
                        : '0.0';
                    return (
                      <tr key={rw.id} className={!rw.active ? 'opacity-55' : ''}>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                              style={{ backgroundColor: rw.color_hex || '#00552B' }}
                            />
                            <div>
                              <div className="font-bold text-[#111111] dark:text-[#F8F5EF]">
                                #{rw.slot_order} · {rw.label_vi}
                              </div>
                              <div className="text-[11px] text-[#202020]/60 dark:text-slate-300">{rw.label_en}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            {rw.reward_type === 'product_gift' && rw.gift_image_key && (
                              <div className="w-9 h-9 rounded-lg overflow-hidden border border-black/10 shrink-0 bg-white dark:bg-[#16221D]">
                                <MediaImage imageKey={rw.gift_image_key} alt={rw.label_vi} className="w-full h-full object-cover" />
                              </div>
                            )}
                            <div>
                              <span className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                                {REWARD_TYPE_LABELS[rw.reward_type]}
                              </span>
                              {rw.reward_type === 'product_gift' && (
                                <div className="text-[11px] font-bold text-[#111111] dark:text-[#F8F5EF]">
                                  🎁 {rw.gift_product_name_vi || 'Quà tùy chỉnh'}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <div className="font-bold">
                            {rw.reward_type === 'points'
                              ? `+${rw.reward_value} điểm`
                              : rw.reward_type === 'voucher_percent'
                                ? `-${rw.reward_value}%`
                                : `${Number(rw.reward_value || 0).toLocaleString('vi-VN')}₫`}
                          </div>
                          {rw.min_order_value > 0 && (
                            <div className="text-[10px] text-[#202020]/60 dark:text-slate-300">
                              Đơn từ {Number(rw.min_order_value).toLocaleString('vi-VN')}₫
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="font-bold">{rw.weight}</span>{' '}
                          <span className="text-[#00552B] dark:text-[#C6A667] font-bold">({pct}%)</span>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          {rw.stock_total < 0 ? (
                            <span className="text-[#202020]/65 dark:text-slate-300">Vô hạn</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-bold">
                                {rw.stock_remaining}/{rw.stock_total}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleQuickRestock(rw)}
                                title="Cộng thêm +20 suất"
                                className="px-1.5 py-0.5 rounded bg-[#00552B]/10 text-[#00552B] dark:text-[#C6A667] text-[10px] font-bold cursor-pointer hover:bg-[#00552B]/20"
                              >
                                +20
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleRewardActive(rw)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              rw.active
                                ? 'bg-[#00552B]/15 text-[#00552B] dark:text-[#C6A667]'
                                : 'bg-black/10 dark:bg-white/10 text-[#202020]/60 dark:text-white/60'
                            }`}
                          >
                            {rw.active ? 'Đang bật' : 'Đang ẩn'}
                          </button>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditOrReplaceModal(rw)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#C6A667]/20 hover:bg-[#C6A667]/35 text-[#8C6D32] dark:text-[#C6A667] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Sửa / Thay Quà</span>
                            </button>
                            {confirmDeleteRewardId === rw.id ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteReward(rw)}
                                  className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                                >
                                  Xóa
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteRewardId(null)}
                                  className="px-2 py-1 rounded-lg bg-black/10 dark:bg-white/10 text-[#202020] dark:text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRewardId(rw.id)}
                                className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                                aria-label="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : subTab === 'checkin' ? (
        <form
          onSubmit={handleSaveCheckinSchedule}
          className="p-5 rounded-2xl bg-white dark:bg-[#16221D] border border-[#202020]/10 dark:border-[#2E443A] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base text-[#111111] dark:text-[#F8F5EF]">
                Cấu hình Thưởng Điểm Danh Hàng Ngày (Chu kỳ 7 Ngày)
              </h3>
              <p className="text-xs text-[#202020]/65 dark:text-slate-300">
                Thay đổi số điểm thưởng & nhãn quà VIP cho từng ngày trong chuỗi điểm danh liên tục.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingCheckin}
              className="px-4 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingCheckin ? 'Đang lưu...' : 'Lưu Lịch Điểm Danh'}</span>
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {checkinSchedule.map((dayItem, idx) => (
              <div
                key={dayItem.day}
                className="p-3.5 rounded-xl bg-[#F8F5EF]/75 dark:bg-[#1D2D26] border border-[#202020]/10 dark:border-[#2E443A] space-y-2.5"
              >
                <div className="font-bold text-xs text-[#00552B] dark:text-[#C6A667]">Ngày {dayItem.day}</div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Điểm thưởng
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={dayItem.points}
                    onChange={(e) => {
                      const next = [...checkinSchedule];
                      next[idx] = { ...next[idx], points: Number(e.target.value) };
                      setCheckinSchedule(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#16221D] text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Nhãn Bonus (VI)
                  </label>
                  <input
                    type="text"
                    value={dayItem.bonusVi}
                    placeholder="VD: Bonus 3 ngày!"
                    onChange={(e) => {
                      const next = [...checkinSchedule];
                      next[idx] = { ...next[idx], bonusVi: e.target.value };
                      setCheckinSchedule(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#16221D] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#202020]/60 dark:text-slate-300 mb-1">
                    Nhãn Bonus (EN)
                  </label>
                  <input
                    type="text"
                    value={dayItem.bonusEn}
                    placeholder="e.g. 7-Day VIP Gift!"
                    onChange={(e) => {
                      const next = [...checkinSchedule];
                      next[idx] = { ...next[idx], bonusEn: e.target.value };
                      setCheckinSchedule(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#16221D] text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </form>
      ) : (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#16221D] border border-[#202020]/10 dark:border-[#2E443A] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'active', 'redeemed', 'fulfilled'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setClaimFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    claimFilter === st
                      ? 'bg-[#00552B] text-white'
                      : 'bg-[#F8F5EF] dark:bg-[#1D2D26] text-[#202020]/75 dark:text-slate-200'
                  }`}
                >
                  {st === 'all'
                    ? 'Tất cả'
                    : st === 'active'
                      ? 'Chờ dùng / Đổi mã'
                      : st === 'redeemed'
                        ? 'Đã gắn đơn hàng'
                        : 'Đã hoàn tất / Đã giao'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Làm mới</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#202020]/10 dark:border-[#2E443A] text-[11px] uppercase text-[#202020]/60 dark:text-slate-300">
                  <th className="py-2.5 pr-3">Khách hàng</th>
                  <th className="py-2.5 px-3">Trò chơi & Quà trúng</th>
                  <th className="py-2.5 px-3">Mã Claim / Voucher</th>
                  <th className="py-2.5 px-3">Trạng thái</th>
                  <th className="py-2.5 pl-3 text-right">Cập nhật giao quà</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                {filteredClaims.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-[#202020]/60 dark:text-slate-300">
                      Chưa có lượt trúng thưởng nào trong bộ lọc này.
                    </td>
                  </tr>
                ) : (
                  filteredClaims.map((cl) => (
                    <tr key={cl.id}>
                      <td className="py-3 pr-3">
                        <div className="font-bold text-[#111111] dark:text-[#F8F5EF]">{cl.user_name || `User #${cl.user_id}`}</div>
                        <div className="text-[11px] text-[#202020]/60 dark:text-slate-300">
                          {cl.user_email} {cl.member_code ? `· ${cl.member_code}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold">{cl.reward_label_vi}</div>
                        <div className="text-[11px] text-[#202020]/65 dark:text-slate-300">
                          {GAME_LABELS[cl.game_key]}
                          {cl.gift_product_name_vi ? ` · 🎁 ${cl.gift_product_name_vi}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <code className="px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#1D2D26] font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                          {cl.promo_code || cl.claim_code}
                        </code>
                        {cl.redeemed_order_id && (
                          <div className="text-[10px] text-[#202020]/65 dark:text-slate-300 mt-0.5">
                            Đơn ID: #{cl.redeemed_order_id}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-bold uppercase text-[11px]">{cl.status}</td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {cl.status !== 'fulfilled' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateClaimStatus(cl.id, 'fulfilled', 'Admin đã giao / xác nhận')}
                              className="px-2.5 py-1 rounded-lg bg-[#00552B] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Đã giao quà</span>
                            </button>
                          )}
                          {cl.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handleUpdateClaimStatus(cl.id, 'cancelled')}
                              className="px-2 py-1 rounded-lg border border-red-500/30 text-red-600 dark:text-red-400 text-[11px] font-bold cursor-pointer"
                            >
                              Hủy
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'support_news' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Live Support Tickets */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#16221D] border border-[#202020]/10 dark:border-[#2E443A] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Headphones className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>Phiếu Hỗ Trợ Đa Kênh ({adminTickets.length})</span>
              </h3>
              <button type="button" onClick={loadAll} className="px-3 py-1 rounded border text-xs font-bold cursor-pointer">
                Làm mới
              </button>
            </div>
            <div className="space-y-3 max-h-[460px] overflow-y-auto text-xs">
              {adminTickets.map((t) => (
                <div key={t.id} className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#1D2D26] border border-[#202020]/10 dark:border-[#2E443A] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold">
                      [{String(t.channel).toUpperCase()}] #{t.id} · {t.subject}
                    </div>
                    <select
                      value={t.status}
                      onChange={async (e) => {
                        const res = await apiFetch(`/api/support/tickets/${t.id}/status`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        if (res.ok) {
                          showToast('Đã cập nhật trạng thái phiếu');
                          loadAll();
                        }
                      }}
                      className="px-2 py-1 rounded bg-white dark:bg-[#16221D] border text-[11px] font-bold"
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                  <div className="text-[11px] opacity-70">
                    {t.customer_name} ({t.customer_email})
                  </div>
                  <div className="space-y-1 pl-2 border-l-2 border-[#00552B]/40">
                    {(t.messages || []).map((m: any) => (
                      <div key={m.id}>
                        <strong>{m.sender_name}:</strong> {m.message}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={ticketReplyText[t.id] || ''}
                      onChange={(e) => setTicketReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="Nhập phản hồi gửi thẳng khách hàng (Live Push)..."
                      className="flex-1 px-2.5 py-1.5 rounded bg-white dark:bg-[#16221D] border text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const msg = (ticketReplyText[t.id] || '').trim();
                        if (!msg) return;
                        const res = await apiFetch(`/api/support/tickets/${t.id}/reply`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ message: msg }),
                        });
                        if (res.ok) {
                          setTicketReplyText((prev) => ({ ...prev, [t.id]: '' }));
                          showToast('Đã gửi phản hồi trực tiếp!');
                          loadAll();
                        }
                      }}
                      className="px-3 py-1.5 rounded bg-[#00552B] text-white font-bold cursor-pointer"
                    >
                      Trả lời
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Game News Publisher */}
          <div className="p-5 rounded-2xl bg-white dark:bg-[#16221D] border border-[#202020]/10 dark:border-[#2E443A] space-y-4">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>Đăng Bảng Tin Sự Kiện Game</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await apiFetch('/api/game-news', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(newsForm),
                });
                if (res.ok) {
                  setNewsForm({ titleVi: '', titleEn: '', summaryVi: '', summaryEn: '', tag: 'event', pinned: true });
                  showToast('Đã phát hành bản tin sự kiện!');
                  loadAll();
                }
              }}
              className="space-y-2.5 text-xs"
            >
              <input
                type="text"
                required
                value={newsForm.titleVi}
                onChange={(e) => setNewsForm({ ...newsForm, titleVi: e.target.value })}
                placeholder="Tiêu đề bản tin (VI)"
                className="w-full px-3 py-2 rounded-lg border bg-transparent dark:bg-[#23362E] dark:text-slate-50"
              />
              <input
                type="text"
                value={newsForm.titleEn}
                onChange={(e) => setNewsForm({ ...newsForm, titleEn: e.target.value })}
                placeholder="Headline (EN)"
                className="w-full px-3 py-2 rounded-lg border bg-transparent dark:bg-[#23362E] dark:text-slate-50"
              />
              <textarea
                required
                rows={2}
                value={newsForm.summaryVi}
                onChange={(e) => setNewsForm({ ...newsForm, summaryVi: e.target.value })}
                placeholder="Nội dung tóm tắt sự kiện (VI)..."
                className="w-full px-3 py-2 rounded-lg border bg-transparent dark:bg-[#23362E] dark:text-slate-50"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#00552B] text-white font-bold cursor-pointer">
                Đăng Tin Tức Game Ngay
              </button>
            </form>
            <div className="space-y-2 max-h-52 overflow-y-auto text-xs pt-2 border-t border-[#202020]/10 dark:border-[#2E443A]">
              {newsItems.map((n) => (
                <div key={n.id} className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#1D2D26]">
                  <div className="font-bold">{n.pinned ? '📌 ' : ''}{n.title_vi}</div>
                  <div className="opacity-75">{n.summary_vi}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit / Replace Reward & Gift Modal */}
      {modalReward && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveReward}
            className="bg-white dark:bg-[#16221D] border border-[#C6A667]/40 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#202020]/10 dark:border-[#2E443A]">
              <h3 className="font-serif text-xl font-bold text-[#111111] dark:text-[#F8F5EF]">
                {modalReward.id ? 'Chỉnh sửa / Thay thế Quà tặng & Phần thưởng' : 'Thêm Ô Phần thưởng Mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModalReward(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Product Gift Selector (Replace Gift Directly from Catalog) */}
            <div className="p-3.5 rounded-xl bg-[#00552B]/10 dark:bg-[#00552B]/25 border border-[#00552B]/25 space-y-2">
              <label className="block text-xs font-bold text-[#00552B] dark:text-[#C6A667]">
                Thay thế nhanh bằng Sản phẩm Cà phê ROAR (Tự động gắn làm Quà tặng kèm đơn)
              </label>
              <select
                value={modalReward.gift_product_id ? String(modalReward.gift_product_id) : ''}
                onChange={(e) => handleAttachProductToReward(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#00552B]/30 bg-white dark:bg-[#23362E] text-xs font-semibold dark:text-slate-50"
              >
                <option value="">-- Chọn sản phẩm trong kho ROAR để gắn/thay thế quà tặng --</option>
                {catalogProducts.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name_vi} ({p.sku} · {Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Loại phần thưởng</label>
                <select
                  value={modalReward.reward_type}
                  onChange={(e) => setModalReward({ ...modalReward, reward_type: e.target.value as GameRewardType })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-white dark:bg-[#23362E] dark:text-slate-50"
                >
                  {(Object.keys(REWARD_TYPE_LABELS) as GameRewardType[]).map((rt) => (
                    <option key={rt} value={rt}>
                      {REWARD_TYPE_LABELS[rt]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Thứ tự ô hiển thị</label>
                <input
                  type="number"
                  min={1}
                  value={modalReward.slot_order}
                  onChange={(e) => setModalReward({ ...modalReward, slot_order: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Tên hiển thị (Tiếng Việt) *</label>
                <input
                  type="text"
                  required
                  value={modalReward.label_vi}
                  onChange={(e) => setModalReward({ ...modalReward, label_vi: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Tên hiển thị (English) *</label>
                <input
                  type="text"
                  required
                  value={modalReward.label_en}
                  onChange={(e) => setModalReward({ ...modalReward, label_en: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">
                  {modalReward.reward_type === 'points'
                    ? 'Số điểm thưởng'
                    : modalReward.reward_type === 'voucher_percent'
                      ? 'Phần trăm giảm (%)'
                      : 'Giá trị (VNĐ)'}
                </label>
                {modalReward.reward_type === 'points' || modalReward.reward_type === 'voucher_percent' ? (
                  <input
                    type="number"
                    min={0}
                    value={modalReward.reward_value}
                    onChange={(e) => setModalReward({ ...modalReward, reward_value: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                  />
                ) : (
                  <VndInput
                    min={0}
                    suffix="₫"
                    value={modalReward.reward_value}
                    onValueChange={(val) => setModalReward({ ...modalReward, reward_value: Math.max(0, Number(val || 0)) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent font-mono font-semibold tabular-nums"
                  />
                )}
              </div>
              <div>
                <label className="block font-bold mb-1">Đơn hàng tối thiểu (VNĐ)</label>
                <VndInput
                  min={0}
                  suffix="₫"
                  value={modalReward.min_order_value}
                  onValueChange={(val) => setModalReward({ ...modalReward, min_order_value: Math.max(0, Number(val || 0)) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent font-mono font-semibold tabular-nums"
                />
              </div>

              {modalReward.reward_type === 'voucher_percent' && (
                <div>
                  <label className="block font-bold mb-1">Giảm tối đa (VNĐ)</label>
                  <VndInput
                    min={0}
                    suffix="₫"
                    value={modalReward.max_discount}
                    onValueChange={(val) => setModalReward({ ...modalReward, max_discount: Math.max(0, Number(val || 0)) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent font-mono font-semibold tabular-nums"
                  />
                </div>
              )}

              {modalReward.reward_type === 'product_gift' && (
                <>
                  <div>
                    <label className="block font-bold mb-1">Tên quà sản phẩm (VI)</label>
                    <input
                      type="text"
                      value={modalReward.gift_product_name_vi}
                      onChange={(e) => setModalReward({ ...modalReward, gift_product_name_vi: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Quy cách quà tặng kèm</label>
                    <input
                      type="text"
                      value={modalReward.gift_product_variant}
                      onChange={(e) => setModalReward({ ...modalReward, gift_product_variant: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] dark:text-slate-50"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block font-bold mb-1">Trọng số tỷ lệ trúng (Weight ≥ 1)</label>
                <input
                  type="number"
                  min={1}
                  value={modalReward.weight}
                  onChange={(e) => setModalReward({ ...modalReward, weight: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Tổng kho (-1 = vô hạn)</label>
                  <input
                    type="number"
                    min={-1}
                    value={modalReward.stock_total}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setModalReward({
                        ...modalReward,
                        stock_total: val,
                        stock_remaining: val < 0 ? -1 : modalReward.stock_remaining < 0 ? val : modalReward.stock_remaining,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Còn lại</label>
                  <input
                    type="number"
                    min={-1}
                    value={modalReward.stock_remaining}
                    onChange={(e) => setModalReward({ ...modalReward, stock_remaining: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent tabular-nums dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Màu ô Vòng Quay (Hex)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={modalReward.color_hex || '#00552B'}
                    onChange={(e) => setModalReward({ ...modalReward, color_hex: e.target.value })}
                    className="w-10 h-9 rounded border border-black/15 cursor-pointer dark:bg-[#23362E] dark:text-slate-50"
                  />
                  <input
                    type="text"
                    value={modalReward.color_hex}
                    onChange={(e) => setModalReward({ ...modalReward, color_hex: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent font-mono dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Nhãn Badge ngắn (VI / EN)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={modalReward.badge_vi}
                    onChange={(e) => setModalReward({ ...modalReward, badge_vi: e.target.value })}
                    placeholder="QUÀ TẶNG"
                    className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] dark:text-slate-50"
                  />
                  <input
                    type="text"
                    value={modalReward.badge_en}
                    onChange={(e) => setModalReward({ ...modalReward, badge_en: e.target.value })}
                    placeholder="GIFT"
                    className="w-full px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] dark:text-slate-50"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Mô tả chi tiết (VI)</label>
                <input
                  type="text"
                  value={modalReward.description_vi}
                  onChange={(e) => setModalReward({ ...modalReward, description_vi: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-[#3D5B4D] bg-transparent dark:bg-[#23362E] dark:text-slate-50"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#202020]/10 dark:border-[#2E443A]">
              <button
                type="button"
                onClick={() => setModalReward(null)}
                className="px-4 py-2 rounded-xl border border-[#202020]/15 dark:border-[#3D5B4D] text-xs font-bold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingReward}
                className="px-5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{savingReward ? 'Đang lưu...' : 'Lưu & Áp Dụng Ngay'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
