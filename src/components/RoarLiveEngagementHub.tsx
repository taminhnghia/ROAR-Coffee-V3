import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Sliders,
  Swords,
  Timer,
  Users,
} from 'lucide-react';
import { type Product, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';

export type LiveEngagementTab = 'brew_along' | 'battle' | 'taste_fixer';

interface RoarLiveEngagementHubProps {
  defaultTab?: LiveEngagementTab;
}

interface BrewAlongSession {
  id: number;
  display_name: string;
  brew_method: string;
  coffee_note: string;
  cheers_count: number;
  created_at: string;
}

interface BattleDefinition {
  id: 'salt-vs-egg' | 'robusta-vs-arabica' | 'phin-vs-espresso' | 'dirty-vs-nitro';
  titleVi: string;
  titleEn: string;
  sideA: { labelVi: string; labelEn: string; subVi: string; subEn: string; articleSlug: string };
  sideB: { labelVi: string; labelEn: string; subVi: string; subEn: string; articleSlug: string };
}

const BATTLES: BattleDefinition[] = [
  {
    id: 'salt-vs-egg',
    titleVi: 'Signature Việt Nam',
    titleEn: 'Vietnamese Signatures',
    sideA: {
      labelVi: 'Cà Phê Muối Huế',
      labelEn: 'Hue Salt Coffee',
      subVi: 'Mặn nhẹ tôn vị ngọt béo',
      subEn: 'Subtle salt elevating creamy sweetness',
      articleSlug: 'ca-phe-muoi-hue-hoa-hoc-vi-man-lam-diu-vi-dang',
    },
    sideB: {
      labelVi: 'Cà Phê Trứng Hà Nội',
      labelEn: 'Hanoi Egg Coffee',
      subVi: 'Kem trứng bông mịn béo ấm',
      subEn: 'Velvety warm custard crema',
      articleSlug: 'ca-phe-trung-ha-noi-ky-thuat-danh-bong-khong-tanh',
    },
  },
  {
    id: 'robusta-vs-arabica',
    titleVi: 'Bản Sắc Hạt Việt',
    titleEn: 'Vietnamese Bean Clash',
    sideA: {
      labelVi: 'Fine Robusta Tây Nguyên',
      labelEn: 'Central Highlands Fine Robusta',
      subVi: 'Đậm dày, chocolate, tỉnh táo mạnh',
      subEn: 'Bold body, dark chocolate, high kick',
      articleSlug: 'fine-robusta-vs-specialty-arabica-chon-hat-cho-menu-signature',
    },
    sideB: {
      labelVi: 'Arabica Cầu Đất',
      labelEn: 'Cau Dat Specialty Arabica',
      subVi: 'Hương hoa trái, chua thanh sáng',
      subEn: 'Floral fruit notes, crisp bright acidity',
      articleSlug: 'fine-robusta-vs-specialty-arabica-chon-hat-cho-menu-signature',
    },
  },
  {
    id: 'phin-vs-espresso',
    titleVi: 'Phong Cách Pha Chế',
    titleEn: 'Brewing Style Duel',
    sideA: {
      labelVi: 'Phin Việt Nam Chậm Rãi',
      labelEn: 'Slow Vietnamese Phin',
      subVi: 'Từng giọt sánh đậm chiêm nghiệm',
      subEn: 'Slow meditative syrupy drips',
      articleSlug: 'pha-phin-chuan-khoa-hoc',
    },
    sideB: {
      labelVi: 'Espresso 9 Bar Hiện Đại',
      labelEn: 'Modern 9-Bar Espresso',
      subVi: 'Crema dày, chiết xuất chuẩn xác',
      subEn: 'Thick crema, precision extraction',
      articleSlug: 'pre-infusion-va-ap-suat-6-bar-vs-9-bar-trong-espresso',
    },
  },
  {
    id: 'dirty-vs-nitro',
    titleVi: 'Đồ Uống Sáng Tạo Lạnh',
    titleEn: 'Modern Chilled Crafts',
    sideA: {
      labelVi: 'Dirty Espresso Sốc Nhiệt',
      labelEn: 'Thermal-Contrast Dirty Espresso',
      subVi: 'Ristretto nóng trên sữa siêu lạnh',
      subEn: 'Hot Ristretto over super-chilled milk',
      articleSlug: 'dirty-espresso-nghe-thuat-soc-nhiet-sua-lanh-va-ristretto',
    },
    sideB: {
      labelVi: 'Cold Brew Ủ Lạnh Trái Cây',
      labelEn: 'Tropical Fruit Cold Brew',
      subVi: 'Êm dịu ít axit, thanh mát cả ngày',
      subEn: 'Smooth low-acid, refreshing all day',
      articleSlug: 'cold-brew-nitro-va-u-lanh-trai-cay-nhiet-doi',
    },
  },
];

const FALLBACK_SESSIONS: BrewAlongSession[] = [
  { id: 101, display_name: 'Minh Khôi · Quận 1', brew_method: 'Phin Việt Nam', coffee_note: 'ROAR Đậm Bold · 25g bloom 30s sữa đá', cheers_count: 14, created_at: '2026-12-05' },
  { id: 102, display_name: 'Lan Anh · Cầu Giấy', brew_method: 'Pour-Over V60', coffee_note: 'Arabica Cầu Đất 15g → 240ml nhiệt 92°C', cheers_count: 11, created_at: '2026-12-05' },
  { id: 103, display_name: 'Hoàng Nam · Đà Nẵng', brew_method: 'Espresso 9 Bar', coffee_note: 'ROAR Espresso Gold 18g → 36g crema dày', cheers_count: 9, created_at: '2026-12-05' },
];

const BREW_METHODS = [
  { id: 'Phin Việt Nam', labelVi: 'Phin Việt Nam', labelEn: 'Vietnamese Phin' },
  { id: 'Espresso 9 Bar', labelVi: 'Espresso', labelEn: 'Espresso' },
  { id: 'Pour-Over V60', labelVi: 'Pour-Over V60', labelEn: 'Pour-Over V60' },
  { id: 'Moka Pot', labelVi: 'Moka Pot', labelEn: 'Moka Pot' },
  { id: 'French Press', labelVi: 'French Press', labelEn: 'French Press' },
  { id: 'Cold Brew', labelVi: 'Cold Brew', labelEn: 'Cold Brew' },
];

const BATTLE_VOTE_KEY = 'roar_coffee_battle_votes_v1';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const RoarLiveEngagementHub: React.FC<RoarLiveEngagementHubProps> = ({
  defaultTab = 'brew_along',
}) => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, addToCart, formatPrice, showToast, setCartOpen } = useStore();

  const [tab, setTab] = useState<LiveEngagementTab>(defaultTab);

  // Tab 1: Live Brew-Along + Stopwatch
  const [sessions, setSessions] = useState<BrewAlongSession[]>(FALLBACK_SESSIONS);
  const [activeNow, setActiveNow] = useState(11);
  const [brewMethod, setBrewMethod] = useState('Phin Việt Nam');
  const [coffeeNote, setCoffeeNote] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [joining, setJoining] = useState(false);
  const [cheeredIds, setCheeredIds] = useState<number[]>([]);
  const [stopwatchSec, setStopwatchSec] = useState(0);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);

  // Tab 2: 1v1 Coffee Battle Arena
  const [battleCounts, setBattleCounts] = useState<Record<string, { a: number; b: number }>>({
    'salt-vs-egg': { a: 148, b: 132 },
    'robusta-vs-arabica': { a: 174, b: 129 },
    'phin-vs-espresso': { a: 196, b: 164 },
    'dirty-vs-nitro': { a: 118, b: 109 },
  });
  const [votedSides, setVotedSides] = useState<Record<string, 'a' | 'b'>>(() => {
    try {
      return JSON.parse(localStorage.getItem(BATTLE_VOTE_KEY) || '{}');
    } catch {
      return {};
    }
  });

  // Tab 3: 15s Taste Troubleshooter
  const [fixMethod, setFixMethod] = useState('Phin Việt Nam');
  const [acidBitter, setAcidBitter] = useState<number>(-1); // -2 sour, 0 balanced, +2 burnt bitter
  const [bodyLevel, setBodyLevel] = useState<number>(0); // -2 watery, 0 balanced, +2 too heavy
  const [aromaClean, setAromaClean] = useState<number>(0); // -2 flat, 0 clean, +2 astringent/dry
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    let cancelled = false;
    apiFetch('/api/engagement/brew-along')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        if (Array.isArray(d.sessions) && d.sessions.length > 0) setSessions(d.sessions);
        if (typeof d.activeNow === 'number') setActiveNow(d.activeNow);
      })
      .catch(() => {});

    apiFetch('/api/engagement/battles')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.counts) setBattleCounts(d.counts);
      })
      .catch(() => {});

    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => {
        if (!cancelled && Array.isArray(list)) setProducts(list);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [apiFetch]);

  useEffect(() => {
    if (!stopwatchRunning) return;
    const id = window.setInterval(() => setStopwatchSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [stopwatchRunning]);

  const handleJoinBrewAlong = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoining(true);
    try {
      const payload = {
        brewMethod,
        coffeeNote: coffeeNote.trim() || t(`Đang pha ${brewMethod} cùng ROAR`, `Brewing ${brewMethod} with ROAR`),
        displayName: user?.fullName || displayName.trim() || t('Thành viên ROAR', 'ROAR Brewer'),
      };
      const res = await apiFetch('/api/engagement/brew-along', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.session) {
          setSessions((prev) => [data.session, ...prev].slice(0, 10));
          setActiveNow((n) => n + 1);
          setCoffeeNote('');
          showToast(t('Đã check-in phiên Pha Cùng ROAR! Cụng ly nào ☕', 'Checked into Live Brew-Along! Cheers ☕'));
          return;
        }
      }
      // Static fallback
      const localSession: BrewAlongSession = {
        id: Date.now(),
        display_name: payload.displayName,
        brew_method: payload.brewMethod,
        coffee_note: payload.coffeeNote,
        cheers_count: 1,
        created_at: new Date().toISOString().slice(0, 10),
      };
      setSessions((prev) => [localSession, ...prev].slice(0, 10));
      setActiveNow((n) => n + 1);
      setCoffeeNote('');
      showToast(t('Đã check-in phiên Pha Cùng ROAR!', 'Checked into Live Brew-Along!'));
    } finally {
      setJoining(false);
    }
  };

  const handleCheer = async (id: number) => {
    if (cheeredIds.includes(id)) return;
    setCheeredIds((prev) => [...prev, id]);
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, cheers_count: s.cheers_count + 1 } : s))
    );
    try {
      const res = await apiFetch(`/api/engagement/brew-along/${id}/cheer`, { method: 'POST' });
      if (res.ok) {
        const d = await res.json();
        if (typeof d.cheers_count === 'number') {
          setSessions((prev) =>
            prev.map((s) => (s.id === id ? { ...s, cheers_count: d.cheers_count } : s))
          );
        }
      }
    } catch {
      // keep optimistic
    }
  };

  const handleVoteBattle = async (battleId: BattleDefinition['id'], side: 'a' | 'b') => {
    if (votedSides[battleId]) {
      showToast(t('Bạn đã bình chọn cặp đấu này rồi!', 'You already voted in this duel!'));
      return;
    }
    const nextVoted = { ...votedSides, [battleId]: side };
    setVotedSides(nextVoted);
    setBattleCounts((prev) => {
      const cur = prev[battleId] || { a: 100, b: 100 };
      return {
        ...prev,
        [battleId]: { a: cur.a + (side === 'a' ? 1 : 0), b: cur.b + (side === 'b' ? 1 : 0) },
      };
    });
    try {
      localStorage.setItem(BATTLE_VOTE_KEY, JSON.stringify(nextVoted));
    } catch {
      // ignore
    }

    try {
      const res = await apiFetch(`/api/engagement/battles/${battleId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ side }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.tally) {
          setBattleCounts((prev) => ({ ...prev, [battleId]: d.tally }));
        }
      }
    } catch {
      // optimistic count kept
    }
  };

  // Real-time 15-Second Barista Calibration Engine
  const diagnosis = useMemo(() => {
    const isUnder = acidBitter < 0 || bodyLevel < 0;
    const isOver = acidBitter > 0 || aromaClean > 0;
    const isBalanced = acidBitter === 0 && bodyLevel === 0 && aromaClean === 0;

    if (isBalanced) {
      return {
        headlineVi: 'Ly cà phê đang ở vùng Sweet Spot (Chiết xuất cân bằng 19–21% EY)',
        headlineEn: 'Your cup is right in the Sweet Spot (Balanced 19–21% EY)',
        stepsVi: [
          `Giữ nguyên cỡ xay và tỷ lệ hiện tại cho ${fixMethod}.`,
          'Ghi lại nhiệt độ nước và thời gian chiết xuất để lặp lại ổn định mỗi sáng.',
          'Thử chuyển sang dòng hạt Single Origin Cầu Đất để khám phá thêm tầng hương hoa quả.',
        ],
        stepsEn: [
          `Lock in your current grind setting and brew ratio for ${fixMethod}.`,
          'Log water temperature and total drawdown time to repeat consistently every morning.',
          'Try a Cau Dat Single Origin lot next to explore brighter floral-fruit aromatics.',
        ],
        guideSlug: 'tds-extraction-yield-va-khuc-xa-ke-trong-pha-che',
        guideTitleVi: 'B058 · TDS, Extraction Yield & Kiểm soát chiết xuất',
        guideTitleEn: 'B058 · TDS, Extraction Yield & Brew Control',
        productHint: fixMethod === 'Pour-Over V60' ? 'arabica' : 'roar-espresso',
      };
    }

    if (isUnder && !isOver) {
      return {
        headlineVi: 'Thiếu chiết xuất (Under-Extracted): chua gắt, thân mỏng hoặc nhạt hậu vị',
        headlineEn: 'Under-Extracted: sharp sourness, thin body, or short finish',
        stepsVi: [
          `Chỉnh cỡ xay MỊN HƠN 2–3 nấc cho ${fixMethod} để tăng thời gian nước tiếp xúc bột.`,
          'Tăng nhiệt độ nước lên 93–96°C (hoặc kéo dài thời gian ủ bloom đủ 35–45 giây).',
          bodyLevel < 0
            ? 'Tăng nhẹ lượng cà phê thêm +1.5g đến +2g (hoặc giảm 15ml nước pha).'
            : 'Rót nước đều tay theo vòng xoắn ốc để không bỏ sót bột khô ở thành phễu/phin.',
        ],
        stepsEn: [
          `Grind 2–3 clicks FINER for ${fixMethod} to lengthen water-coffee contact time.`,
          'Raise water temperature to 93–96°C and give a full 35–45 second bloom.',
          bodyLevel < 0
            ? 'Increase coffee dose by +1.5g to +2g (or reduce brew water by 15ml).'
            : 'Pour steadily in concentric circles to saturate the entire coffee bed evenly.',
        ],
        guideSlug: fixMethod === 'Espresso 9 Bar'
          ? 'channeling-wdt-rdt-va-ky-thuat-nen-puck-espresso'
          : 'co-xay-va-luoi-xay-flat-burr-vs-conical-burr',
        guideTitleVi:
          fixMethod === 'Espresso 9 Bar'
            ? 'B059 · Chống Channeling, WDT & nén Puck Espresso chuẩn'
            : 'B051 · Cỡ xay & Lưỡi xay Flat Burr vs Conical Burr',
        guideTitleEn:
          fixMethod === 'Espresso 9 Bar'
            ? 'B059 · Channeling, WDT & Precision Espresso Puck Prep'
            : 'B051 · Grind Size & Flat vs Conical Burrs',
        productHint: fixMethod === 'Phin Việt Nam' ? 'roar-dam-bold' : 'roar-espresso',
      };
    }

    return {
      headlineVi: 'Chiết xuất quá mức (Over-Extracted): đắng gắt, khô lưỡi hoặc ám mùi khét',
      headlineEn: 'Over-Extracted: harsh bitterness, dry astringency, or roasty bite',
      stepsVi: [
        `Chỉnh cỡ xay THÔ HƠN 2–3 nấc cho ${fixMethod} để dòng chảy thoát nhanh và sạch vị hơn.`,
        'Hạ nhiệt độ nước xuống 88–91°C (đặc biệt quan trọng với hạt rang Medium-Dark / Robusta).',
        fixMethod === 'Moka Pot'
          ? 'Đổ nước nóng sẵn vào bình dưới và nhấc khỏi bếp ngay trước khi ống phun bọt trắng.'
          : 'Không khuấy quá mạnh cuối giai đoạn rút nước; thử thêm 1 nhúm muối tinh hoặc chút nước lọc bypass.',
      ],
      stepsEn: [
        `Grind 2–3 clicks COARSER for ${fixMethod} for a cleaner, faster drawdown.`,
        'Drop brew water temperature to 88–91°C (crucial for Medium-Dark roasts and Robusta).',
        fixMethod === 'Moka Pot'
          ? 'Start with hot water in the base chamber and remove from heat before sputtering.'
          : 'Avoid heavy agitation late in drawdown; a small hot-water bypass restores clarity.',
      ],
      guideSlug: fixMethod === 'Moka Pot'
        ? 'moka-pot-khoa-hoc-ap-suat-hoi-va-cach-pha-khong-khet'
        : 'nhiet-do-nuoc-pha-ca-phe-cho-light-medium-va-dark-roast',
      guideTitleVi:
        fixMethod === 'Moka Pot'
          ? 'B052 · Moka Pot — Khoa học áp suất hơi & pha không khét'
          : 'B061 · Nhiệt độ nước pha chuẩn cho Light, Medium & Dark Roast',
      guideTitleEn:
        fixMethod === 'Moka Pot'
          ? 'B052 · Moka Pot — Steam Pressure Science & Zero-Scorch Method'
          : 'B061 · Water Temperature Science for Light, Medium & Dark Roasts',
      productHint: 'arabica',
    };
  }, [fixMethod, acidBitter, bodyLevel, aromaClean]);

  const recommendedProduct = useMemo(() => {
    const active = products.filter((p) => p && p.status !== 'draft' && p.price_vnd > 0);
    if (active.length === 0) return null;
    return (
      active.find((p) => `${p.slug} ${p.name_vi}`.toLowerCase().includes(diagnosis.productHint)) ||
      active.find((p) => p.featured === 1) ||
      active[0]
    );
  }, [products, diagnosis.productHint]);

  const handleAddRecommended = () => {
    if (!recommendedProduct) return;
    const v = recommendedProduct.variants?.[0];
    addToCart({
      productId: recommendedProduct.id,
      slug: recommendedProduct.slug,
      sku: v?.sku || recommendedProduct.sku,
      nameVi: recommendedProduct.name_vi,
      nameEn: recommendedProduct.name_en,
      variantLabel: v?.label || 'Standard',
      unitPriceVnd: v?.priceVnd ?? recommendedProduct.price_vnd,
      unitPriceUsd: v?.priceUsd ?? recommendedProduct.price_usd,
      category: recommendedProduct.category,
      quantity: 1,
      imageKey: v?.imageKey || recommendedProduct.image_key,
      pricingTiers: recommendedProduct.pricing_tiers,
    });
    showToast(t('Đã thêm dòng hạt gợi ý vào giỏ hàng!', 'Added recommended coffee to cart!'));
    setCartOpen(true);
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 overflow-hidden">
      {/* Compact 3-Tab Header */}
      <div className="px-4 sm:px-5 py-3.5 bg-[#F8F5EF]/80 dark:bg-[#0E1512] border-b border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'brew_along', labelVi: 'Pha Cùng ROAR', labelEn: 'Live Brew-Along', icon: <Coffee className="w-3.5 h-3.5" /> },
              { id: 'battle', labelVi: 'Đấu Trường 1v1', labelEn: '1v1 Coffee Battle', icon: <Swords className="w-3.5 h-3.5" /> },
              { id: 'taste_fixer', labelVi: 'Chỉnh Vị 15 Giây', labelEn: '15s Taste Fixer', icon: <Sliders className="w-3.5 h-3.5" /> },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00552B] text-white'
                    : 'bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B] dark:hover:border-[#C6A667]'
                }`}
              >
                {item.icon}
                <span>{lang === 'vi' ? item.labelVi : item.labelEn}</span>
              </button>
            );
          })}
        </div>

        <div className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5 tabular-nums">
          <Users className="w-3.5 h-3.5" />
          <span>{t(`${activeNow} người đang pha hôm nay`, `${activeNow} brewing today`)}</span>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {/* TAB 1: LIVE BREW-ALONG + STOPWATCH */}
        {tab === 'brew_along' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Brew Stopwatch */}
              <div className="lg:col-span-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3.5 flex flex-col justify-between gap-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                  <span className="inline-flex items-center gap-1">
                    <Timer className="w-3.5 h-3.5" />
                    {t('Bấm giờ pha trực tiếp', 'Live Brew Timer')}
                  </span>
                  <span className="font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                    {stopwatchSec < 40
                      ? t('Ủ nở Bloom', 'Bloom')
                      : stopwatchSec < 150
                      ? t('Chiết xuất', 'Extraction')
                      : t('Hoàn tất', 'Finish')}
                  </span>
                </div>
                <div className="text-3xl font-mono font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums tracking-tight">
                  {formatTimer(stopwatchSec)}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStopwatchRunning((r) => !r)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                  >
                    {stopwatchRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{stopwatchRunning ? t('Tạm dừng', 'Pause') : t('Bắt đầu', 'Start')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStopwatchRunning(false);
                      setStopwatchSec(0);
                    }}
                    aria-label={t('Đặt lại đồng hồ', 'Reset timer')}
                    className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Check-in Composer */}
              <form
                onSubmit={handleJoinBrewAlong}
                className="lg:col-span-8 rounded-xl bg-[#F8F5EF]/60 dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3.5 flex flex-col justify-between gap-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                    {t('Bạn đang pha ly gì hôm nay? Check-in để mọi người cùng cụng ly!', 'What are you brewing right now? Check in and share cheers!')}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <select
                    value={brewMethod}
                    onChange={(e) => setBrewMethod(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-xs font-semibold text-[#202020] dark:text-[#F1EFEA]"
                  >
                    {BREW_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {lang === 'vi' ? m.labelVi : m.labelEn}
                      </option>
                    ))}
                  </select>
                  {!user && (
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={50}
                      placeholder={t('Tên & Khu vực (VD: Minh · Q.3)', 'Name & City (optional)')}
                      className="px-3 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-xs text-[#202020] dark:text-[#F1EFEA]"
                    />
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={coffeeNote}
                    onChange={(e) => setCoffeeNote(e.target.value)}
                    maxLength={140}
                    placeholder={t('VD: ROAR Espresso 18g → 36g sữa đá không đường...', 'e.g. ROAR Espresso 18g → 36g iced latte...')}
                    className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-xs text-[#202020] dark:text-[#F1EFEA]"
                  />
                  <button
                    type="submit"
                    disabled={joining}
                    className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    {t('Đang pha ☕', 'Check In ☕')}
                  </button>
                </div>
              </form>
            </div>

            {/* Active Brew-Along Feed */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {sessions.slice(0, 6).map((s) => {
                const cheered = cheeredIds.includes(s.id);
                return (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-[#F8F5EF]/50 dark:bg-[#0E1512]/80 border border-[#202020]/8 dark:border-white/8 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-[#202020] dark:text-[#F1EFEA] truncate">{s.display_name}</span>
                        <span className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] shrink-0">
                          {s.brew_method}
                        </span>
                      </div>
                      <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 truncate">{s.coffee_note}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCheer(s.id)}
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        cheered
                          ? 'bg-[#00552B] border-[#00552B] text-white'
                          : 'bg-white dark:bg-[#16221C] border-[#202020]/12 dark:border-white/12 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B]'
                      }`}
                    >
                      <Coffee className="w-3 h-3" />
                      <span>{s.cheers_count}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: 1v1 COFFEE BATTLE ARENA */}
        {tab === 'battle' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {BATTLES.map((battle) => {
              const tally = battleCounts[battle.id] || { a: 100, b: 100 };
              const total = Math.max(1, tally.a + tally.b);
              const pctA = Math.round((tally.a / total) * 100);
              const pctB = 100 - pctA;
              const mySide = votedSides[battle.id];

              return (
                <div
                  key={battle.id}
                  className="p-4 rounded-xl bg-[#F8F5EF]/70 dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-3"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" />
                      {lang === 'vi' ? battle.titleVi : battle.titleEn}
                    </span>
                    <span className="font-mono tabular-nums text-[#202020]/55 dark:text-[#F1EFEA]/55">
                      {total.toLocaleString()} {t('phiếu', 'votes')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { side: 'a' as const, data: battle.sideA, pct: pctA },
                        { side: 'b' as const, data: battle.sideB, pct: pctB },
                      ]
                    ).map(({ side, data, pct }) => {
                      const picked = mySide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => handleVoteBattle(battle.id, side)}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                            picked
                              ? 'bg-[#00552B] border-[#00552B] text-white'
                              : 'bg-white dark:bg-[#16221C] border-[#202020]/12 dark:border-white/12 text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] dark:hover:border-[#C6A667]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold leading-snug">
                              {lang === 'vi' ? data.labelVi : data.labelEn}
                            </span>
                            {picked && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </div>
                          <p className={`text-[11px] leading-snug ${picked ? 'text-white/80' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                            {lang === 'vi' ? data.subVi : data.subEn}
                          </p>
                          {mySide && (
                            <p className={`text-sm font-mono font-bold tabular-nums pt-0.5 ${picked ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                              {pct}%
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Clean horizontal split bar */}
                  <div className="space-y-1.5">
                    <div className="h-2 rounded-full overflow-hidden bg-[#202020]/10 dark:bg-white/10 flex">
                      <div
                        className="h-full bg-[#00552B] transition-all duration-300"
                        style={{ width: `${pctA}%` }}
                      />
                      <div
                        className="h-full bg-[#C6A667] transition-all duration-300"
                        style={{ width: `${pctB}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <Link
                        to={localePath(`/journal/${battle.sideA.articleSlug}`)}
                        className="text-[#00552B] dark:text-[#C6A667] hover:underline font-medium"
                      >
                        {t('Đọc bài khoa học →', 'Read science guide →')}
                      </Link>
                      {!mySide && (
                        <span className="text-[#202020]/50 dark:text-[#F1EFEA]/50">
                          {t('Chạm để chọn gu của bạn', 'Tap a side to vote')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: 15-SECOND VISUAL TASTE TROUBLESHOOTER */}
        {tab === 'taste_fixer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('1. Chọn dụng cụ bạn vừa pha:', '1. Choose your brewing method:')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {BREW_METHODS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFixMethod(m.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                        fixMethod === m.id
                          ? 'bg-[#00552B] border-[#00552B] text-white'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/12 dark:border-white/12 text-[#202020]/80 dark:text-[#F1EFEA]/80'
                      }`}
                    >
                      {lang === 'vi' ? m.labelVi : m.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3.5 pt-1">
                <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('2. Kéo thanh mô tả vị ly cà phê bạn vừa uống:', '2. Slide to describe how your cup tastes:')}
                </p>

                {/* Slider 1 */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                    <span>{t('Chua gắt', 'Sharp Sour')}</span>
                    <span className="text-[#00552B] dark:text-[#C6A667]">{t('Cân bằng', 'Balanced')}</span>
                    <span>{t('Đắng khét', 'Harsh Bitter')}</span>
                  </div>
                  <input
                    type="range"
                    min={-2}
                    max={2}
                    step={1}
                    value={acidBitter}
                    onChange={(e) => setAcidBitter(Number(e.target.value))}
                    className="w-full accent-[#00552B] cursor-pointer"
                  />
                </div>

                {/* Slider 2 */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                    <span>{t('Loãng nhạt', 'Watery / Thin')}</span>
                    <span className="text-[#00552B] dark:text-[#C6A667]">{t('Đậm vừa', 'Rich')}</span>
                    <span>{t('Quá đặc gắt', 'Too Heavy')}</span>
                  </div>
                  <input
                    type="range"
                    min={-2}
                    max={2}
                    step={1}
                    value={bodyLevel}
                    onChange={(e) => setBodyLevel(Number(e.target.value))}
                    className="w-full accent-[#00552B] cursor-pointer"
                  />
                </div>

                {/* Slider 3 */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                    <span>{t('Nhạt hương', 'Flat Aroma')}</span>
                    <span className="text-[#00552B] dark:text-[#C6A667]">{t('Thơm sạch', 'Clean')}</span>
                    <span>{t('Khô chát lưỡi', 'Dry Astringent')}</span>
                  </div>
                  <input
                    type="range"
                    min={-2}
                    max={2}
                    step={1}
                    value={aromaClean}
                    onChange={(e) => setAromaClean(Number(e.target.value))}
                    className="w-full accent-[#00552B] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Instant Barista Calibration Result */}
            <div className="lg:col-span-6 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
                  {t('Chẩn đoán Barista ROAR · 3 bước chỉnh ngay', 'ROAR Barista Diagnosis · 3-Step Fix')}
                </p>
                <h4 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] leading-snug">
                  {lang === 'vi' ? diagnosis.headlineVi : diagnosis.headlineEn}
                </h4>
                <ol className="space-y-2 text-xs sm:text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 list-decimal pl-4 marker:font-mono marker:font-bold marker:text-[#00552B] dark:marker:text-[#C6A667]">
                  {(lang === 'vi' ? diagnosis.stepsVi : diagnosis.stepsEn).map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
                <Link
                  to={localePath(`/journal/${diagnosis.guideSlug}`)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#C6A667] hover:underline pt-1"
                >
                  <span>{lang === 'vi' ? diagnosis.guideTitleVi : diagnosis.guideTitleEn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {recommendedProduct && (
                <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-white dark:bg-[#16221C]">
                      <MediaImage
                        imageKey={recommendedProduct.image_key}
                        alt={lang === 'vi' ? recommendedProduct.name_vi : recommendedProduct.name_en}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] truncate">
                        {lang === 'vi' ? recommendedProduct.name_vi : recommendedProduct.name_en}
                      </p>
                      <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                        {formatPrice(recommendedProduct.price_vnd, recommendedProduct.price_usd)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddRecommended}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{t('Thử hạt này', 'Try Beans')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
