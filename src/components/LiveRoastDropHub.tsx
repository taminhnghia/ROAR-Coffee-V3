import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Clock,
  Flame,
  ScanBarcode,
  Share2,
  ShoppingBag,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { copyShareText } from '../lib/socialShare';
import { MediaImage } from './MediaImage';
import { gameSound } from './games/RoarGamesSound';

const STORAGE_KEY = 'roar_live_roast_drops_v1';

interface RoastDropSpec {
  id: string;
  batchCode: string;
  roastDateLabelVi: string;
  roastDateLabelEn: string;
  titleVi: string;
  titleEn: string;
  originVi: string;
  originEn: string;
  tastingNotesVi: string;
  tastingNotesEn: string;
  matchKeywords: string[];
  totalBags: number;
  baseJoined: number;
  hoursOffset: number;
}

const WEEKLY_ROAST_DROPS: RoastDropSpec[] = [
  {
    id: 'drop-cau-dat-honey',
    batchCode: 'BATCH #RD-26A · 1.500m',
    roastDateLabelVi: 'Rang mới lúc 06:00 sáng Thứ 5 · Đóng van 1 chiều ngay',
    roastDateLabelEn: 'Freshly roasted Thu 06:00 AM · Sealed with one-way valve',
    titleVi: 'Lô Rang Tươi Cầu Đất Arabica Honey Tuyển Chọn',
    titleEn: 'Cau Dat 1,500m Honey Arabica Fresh Micro-Lot',
    originVi: 'Cầu Đất, Đà Lạt · Sơ chế Honey Vàng · Rang Sáng-Vừa',
    originEn: 'Cau Dat, Da Lat · Yellow Honey · Light-Medium Roast',
    tastingNotesVi: 'Hoa nhài trắng · Vỏ cam vàng · Mật ong rừng · Hậu trà ô long',
    tastingNotesEn: 'White Jasmine · Sweet Orange Peel · Wild Honey · Oolong Finish',
    matchKeywords: ['arabica', 'cầu đất', 'cú mèo', 'signature'],
    totalBags: 60,
    baseJoined: 38,
    hoursOffset: 19,
  },
  {
    id: 'drop-daklak-fine-robusta',
    batchCode: 'BATCH #RD-26B · 780m',
    roastDateLabelVi: 'Rang mới sáng Thứ 6 · Giới hạn 50 túi toàn quốc',
    roastDateLabelEn: 'Roasted Friday morning · Limited to 50 bags nationwide',
    titleVi: 'Lô Fine Robusta Honey Cư M’gar Sàng 18 Chín Mọng',
    titleEn: 'Cu M’gar Fine Robusta Honey Screen 18 Micro-Lot',
    originVi: 'Cư M’gar, Đắk Lắk · Hái chín 100% · Rang Đậm Vừa',
    originEn: 'Cu M’gar, Dak Lak · 100% Ripe Cherry · Medium-Dark',
    tastingNotesVi: 'Sô-cô-la đen 75% · Caramel cháy · Hạt dẻ rang · Crema dày mịn',
    tastingNotesEn: '75% Dark Chocolate · Burnt Caramel · Roasted Hazelnut · Dense Crema',
    matchKeywords: ['robusta', 'đậm', 'bold', 'sói'],
    totalBags: 50,
    baseJoined: 24,
    hoursOffset: 31,
  },
  {
    id: 'drop-heritage-dragon',
    batchCode: 'BATCH #RD-26C · FLAGSHIP',
    roastDateLabelVi: 'Mẻ rang thủ công cuối tuần · Tặng kèm thẻ mẻ rang ký tên Roaster',
    roastDateLabelEn: 'Weekend artisan roast · Includes Roaster-signed batch card',
    titleVi: 'Lô Rang Thủ Công Rồng Thăng Long & Espresso Gold',
    titleEn: 'Imperial Dragon & Espresso Gold Artisan Batch',
    originVi: 'Đắk Lắk × Cầu Đất · Phối trộn 3 dòng hạt · Rang Chuẩn Máy & Phin',
    originEn: 'Dak Lak × Cau Dat · 3-Origin Signature · Espresso & Phin',
    tastingNotesVi: 'Cacao nguyên chất · Mật hoa · Quế ấm · Cân bằng tròn vị',
    tastingNotesEn: 'Pure Cacao · Blossom Honey · Warm Cinnamon · Round Balance',
    matchKeywords: ['rồng', 'espresso', 'gold', 'reserve'],
    totalBags: 45,
    baseJoined: 49,
    hoursOffset: 11,
  },
];

const TIERS = [
  { min: 10, discount: 10, code: 'ROARDROP10', labelVi: '10 người · -10%', labelEn: '10 joined · -10%' },
  { min: 25, discount: 18, code: 'ROARDROP18', labelVi: '25 người · -18%', labelEn: '25 joined · -18%' },
  { min: 50, discount: 25, code: 'ROARDROP25', labelVi: '50 người · -25%', labelEn: '50 joined · -25%' },
];

function loadJoinedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function resolveActiveTier(count: number) {
  if (count >= 50) return TIERS[2];
  if (count >= 25) return TIERS[1];
  if (count >= 10) return TIERS[0];
  return null;
}

function formatRemaining(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LiveRoastDropHub: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { addToCart, setCartOpen, setPendingVoucherCode, formatPrice, showToast } = useStore();
  const isVi = lang === 'vi';

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [joinedIds, setJoinedIds] = useState<string[]>(() => loadJoinedIds());
  const [tick, setTick] = useState(0);
  const [copiedDropId, setCopiedDropId] = useState<string | null>(null);

  useEffect(() => {
    fetchProductsWithFallback().then(setCatalog).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setTick((x) => x + 1), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const matchedProducts = useMemo(() => {
    const coffees = catalog.filter((p) => ['roasted', 'roasted_beans'].includes(p.category));
    const map: Record<string, Product | null> = {};
    WEEKLY_ROAST_DROPS.forEach((drop, idx) => {
      const found =
        coffees.find((p) => {
          const hay = `${p.name_vi} ${p.name_en} ${p.slug}`.toLowerCase();
          return drop.matchKeywords.some((kw) => hay.includes(kw.toLowerCase()));
        }) ||
        coffees[idx % Math.max(1, coffees.length)] ||
        null;
      map[drop.id] = found;
    });
    return map;
  }, [catalog]);

  const toggleJoinDrop = (drop: RoastDropSpec) => {
    const already = joinedIds.includes(drop.id);
    const next = already ? joinedIds.filter((id) => id !== drop.id) : [...joinedIds, drop.id];
    setJoinedIds(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }

    const nextCount = drop.baseJoined + (already ? 0 : 1);
    const activeTier = resolveActiveTier(nextCount);

    if (!already) {
      gameSound.playWin();
      if (activeTier) {
        setPendingVoucherCode(activeTier.code);
        showToast(
          t(
            `Đã giữ suất mẻ ${drop.batchCode}! Mở khóa mã ${activeTier.code} (-${activeTier.discount}%) cho giỏ hàng!`,
            `Spot reserved for ${drop.batchCode}! Unlocked ${activeTier.code} (-${activeTier.discount}%)!`
          )
        );
      } else {
        showToast(t(`Đã giữ suất gom lô ${drop.batchCode}!`, `Reserved your spot for ${drop.batchCode}!`));
      }
    } else {
      gameSound.playClick();
      showToast(t('Đã hủy giữ suất gom lô này.', 'Released your reserved spot.'));
    }
  };

  const handleOrderDropNow = (drop: RoastDropSpec, product: Product | null, activeTier: (typeof TIERS)[number] | null) => {
    if (!product) return;
    const firstVar = product.variants?.[0];
    const vnd = Number(firstVar?.priceVnd || product.price_vnd || 0);
    const usd = Number(firstVar?.priceUsd || product.price_usd || 0);
    addToCart({
      productId: product.id,
      slug: product.slug,
      sku: firstVar?.sku || product.sku,
      nameVi: product.name_vi,
      nameEn: product.name_en,
      imageKey: firstVar?.imageKey || product.image_key,
      variantLabel: firstVar?.label || '250g',
      unitPriceVnd: vnd,
      unitPriceUsd: usd,
      quantity: 1,
      category: product.category,
    });
    const code = activeTier?.code || 'ROARDROP10';
    setPendingVoucherCode(code);
    gameSound.victoryFanfare();
    showToast(
      t(
        `Đã thêm ${product.name_vi} kèm mã Gom Mẻ Rang ${code} (-${activeTier?.discount || 10}%)!`,
        `Added ${product.name_en} with Live Roast Drop code ${code} (-${activeTier?.discount || 10}%)!`
      )
    );
    setCartOpen(true);
  };

  const handleShareDrop = async (drop: RoastDropSpec, count: number) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    const remainingTo50 = Math.max(0, 50 - count);
    const text = isVi
      ? `Đang gom mẻ rang tươi ROAR "${drop.titleVi}" (${count}/50 người${remainingTo50 > 0 ? `, chỉ còn thiếu ${remainingTo50} người để chốt giảm sâu -25%` : ' — ĐÃ CHỐT MỐC -25%!'}). Vào giữ suất ngay: ${origin}${localePath('/san-me-rang-moi')}`
      : `Join ROAR Live Roast Drop "${drop.titleEn}" (${count}/50 joined${remainingTo50 > 0 ? `, only ${remainingTo50} more to unlock -25%` : ' — -25% UNLOCKED!'}): ${origin}${localePath('/live-roast-drop')}`;
    await copyShareText(text);
    setCopiedDropId(drop.id);
    showToast(t('Đã sao chép lời rủ gom mẻ rang! Gửi cho bạn bè để mở mốc -25%.', 'Copied drop invite! Share with friends to hit -25%.'));
    window.setTimeout(() => setCopiedDropId(null), 2200);
  };

  return (
    <section className="space-y-6">
      {/* Live Roast Drop Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#140F0A] via-[#1B1F16] to-[#081F15] text-[#F8F5EF] border border-[#C6A667]/40 p-6 sm:p-8 shadow-xl space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FDE047] flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400" />
              <span>{t('LIVE ROAST DROP · SĂN MẺ RANG TƯƠI HÀNG TUẦN', 'LIVE ROAST DROP · WEEKLY FRESH MICRO-LOTS')}</span>
            </p>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-balance">
              {t('Gom Người Chung Mẻ Rang — Càng Đông Giá Càng Giảm Sâu Tới -25%', 'Group Fresh-Roast Drops — More Drinkers, Deeper Savings Up To 25%')}
            </h2>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/75 leading-relaxed">
              {t(
                'Mỗi tuần xưởng ROAR chỉ rang 3 lô Micro-Lot giới hạn 45–60 túi để giữ độ tươi nguyên bản. Bấm "Giữ Suất Gom Lô" để cùng cộng đồng đẩy mốc giảm giá từ -10% → -18% → -25%.',
                'Each week our roastery crafts 3 limited 45–60 bag micro-lots. Reserve your spot to push community tiers from -10% → -18% → -25%.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {TIERS.map((tier) => (
              <div
                key={tier.code}
                className="px-3 py-2 rounded-xl bg-white/8 border border-[#C6A667]/30 text-center"
              >
                <p className="text-[10px] font-mono text-[#E8CA86]">{tier.code}</p>
                <p className="text-xs font-black text-white">{t(tier.labelVi, tier.labelEn)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3 Micro-Lot Drop Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {WEEKLY_ROAST_DROPS.map((drop) => {
          const isJoined = joinedIds.includes(drop.id);
          const currentJoined = drop.baseJoined + (isJoined ? 1 : 0);
          const remainingBags = Math.max(0, drop.totalBags - currentJoined);
          const activeTier = resolveActiveTier(currentJoined);
          const progressPct = Math.min(100, Math.round((currentJoined / 50) * 100));
          const remainingSec = Math.max(0, drop.hoursOffset * 3600 - tick);
          const product = matchedProducts[drop.id];
          const firstVar = product?.variants?.[0];
          const baseVnd = Number(firstVar?.priceVnd || product?.price_vnd || 245000);
          const baseUsd = Number(firstVar?.priceUsd || product?.price_usd || 9.5);
          const discountPct = activeTier?.discount || 0;
          const dropVnd = Math.round(baseVnd * (1 - discountPct / 100));
          const dropUsd = Number((baseUsd * (1 - discountPct / 100)).toFixed(2));
          const barcode = firstVar?.barcode || product?.barcode || '';
          const nextMilestone = currentJoined < 10 ? 10 : currentJoined < 25 ? 25 : currentJoined < 50 ? 50 : null;

          return (
            <article
              key={drop.id}
              className={`rounded-2xl bg-white dark:bg-[#131F19] border overflow-hidden flex flex-col justify-between shadow-sm transition ${
                currentJoined >= 50
                  ? 'border-emerald-500/60 ring-1 ring-emerald-500/30'
                  : 'border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <div>
                {/* Product Hero Image + Live Countdown */}
                <div className="relative h-48 bg-[#0B1D14] overflow-hidden">
                  {product?.image_key && (
                    <MediaImage
                      imageKey={product.image_key}
                      alt={isVi ? drop.titleVi : drop.titleEn}
                      className="w-full h-full object-cover opacity-90"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-black/75 border border-[#C6A667]/40 text-[10.5px] font-mono font-bold text-[#FDE047]">
                      {drop.batchCode}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#00552B]/90 text-white text-[11px] font-mono font-bold inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3 text-[#E8CA86]" />
                      {formatRemaining(remainingSec)}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <p className="text-[10.5px] text-[#E8CA86] font-semibold truncate">
                        {t(drop.roastDateLabelVi, drop.roastDateLabelEn)}
                      </p>
                      <h3 className="text-base font-black leading-snug line-clamp-2">
                        {t(drop.titleVi, drop.titleEn)}
                      </h3>
                    </div>
                    {activeTier && (
                      <span className="px-2 py-1 rounded-lg bg-emerald-400 text-[#071A12] text-xs font-black shrink-0 tabular-nums">
                        -{activeTier.discount}%
                      </span>
                    )}
                  </div>
                </div>

                {/* Drop Details & 3-Tier Group Gauge */}
                <div className="p-4 sm:p-5 space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {t(drop.originVi, drop.originEn)}
                    </p>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                      {t(drop.tastingNotesVi, drop.tastingNotesEn)}
                    </p>
                    {barcode && (
                      <p className="text-[10.5px] font-mono text-[#202020]/50 dark:text-white/45 inline-flex items-center gap-1 pt-0.5">
                        <ScanBarcode className="w-3 h-3" />
                        <span>GS1: {barcode}</span>
                      </p>
                    )}
                  </div>

                  {/* 3-Tier Group Drop Progress Bar */}
                  <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/8 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                        {currentJoined} / 50 {t('người gom', 'joined')}
                      </span>
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                        {t(`Còn ${remainingBags}/${drop.totalBags} túi`, `${remainingBags}/${drop.totalBags} bags left`)}
                      </span>
                    </div>

                    <div className="relative h-2.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#C6A667] via-emerald-500 to-emerald-400 transition-all duration-500"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-1 text-center text-[10px]">
                      {TIERS.map((tier) => {
                        const unlocked = currentJoined >= tier.min;
                        return (
                          <div
                            key={tier.code}
                            className={`py-1 rounded font-bold ${
                              unlocked
                                ? 'bg-[#00552B] text-white'
                                : 'bg-white dark:bg-[#16221C] text-[#202020]/55 dark:text-white/45'
                            }`}
                          >
                            {tier.min}+ · -{tier.discount}%
                          </div>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-[#202020]/65 dark:text-white/60">
                      {nextMilestone
                        ? t(
                            `Chỉ cần thêm ${nextMilestone - currentJoined} người để mở khóa mốc giảm sâu tiếp theo!`,
                            `Only ${nextMilestone - currentJoined} more to unlock the next price tier!`
                          )
                        : t(
                            'Đã đạt mốc tối đa -25%! Bấm đặt giữ giá ngay kẻo hết mẻ.',
                            'Max -25% tier unlocked! Lock in your bag before sellout.'
                          )}
                    </p>
                  </div>

                  {/* Live Drop Pricing */}
                  <div className="flex items-baseline justify-between gap-2">
                    <div>
                      <p className="text-[10.5px] text-[#202020]/55 dark:text-white/55">
                        {activeTier
                          ? t(`Giá gom hiện tại (Mã ${activeTier.code})`, `Live Drop Price (${activeTier.code})`)
                          : t('Giá niêm yết', 'Retail Price')}
                      </p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-black text-[#00552B] dark:text-[#E8CA86] tabular-nums">
                          {formatPrice(dropVnd, dropUsd)}
                        </span>
                        {discountPct > 0 && (
                          <span className="text-xs line-through text-[#202020]/45 dark:text-white/40 tabular-nums">
                            {formatPrice(baseVnd, baseUsd)}
                          </span>
                        )}
                      </div>
                    </div>
                    {product && (
                      <Link
                        to={localePath(`/product/${product.slug}`)}
                        className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                      >
                        {t('Xem hạt →', 'Details →')}
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="p-4 pt-0 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleJoinDrop(drop)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      isJoined
                        ? 'bg-[#C6A667] text-[#081710]'
                        : 'bg-[#F8F5EF] dark:bg-white/8 hover:bg-[#00552B]/12 text-[#202020] dark:text-white border border-[#202020]/12 dark:border-white/15'
                    }`}
                  >
                    {isJoined ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />}
                    <span>{isJoined ? t('Đã Giữ Suất', 'Reserved') : t('Giữ Suất Gom', 'Reserve Spot')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareDrop(drop, currentJoined)}
                    className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#F8F5EF] dark:bg-white/8 hover:border-[#00552B] border border-[#202020]/12 dark:border-white/15 text-[#202020] dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
                  >
                    {copiedDropId === drop.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    )}
                    <span>{copiedDropId === drop.id ? t('Đã chép!', 'Copied!') : t('Rủ Bạn (-25%)', 'Rally (-25%)')}</span>
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!product}
                  onClick={() => handleOrderDropNow(drop, product, activeTier)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-50"
                >
                  <ShoppingBag className="w-4 h-4 text-[#E8CA86]" />
                  <span>
                    {activeTier
                      ? t(`Đặt Giữ Giá Ngay (-${activeTier.discount}%)`, `Lock In Bag Now (-${activeTier.discount}%)`)
                      : t('Đặt Trước Mẻ Rang Ngay', 'Pre-Order Fresh Batch')}
                  </span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Transparency Note */}
      <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#131F19] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
        <span className="inline-flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <span>
            {t(
              'Cam kết ROAR Roastery: Chỉ rang đúng ngày chốt lô — kiểm định độ ẩm & màu rang bằng máy quang phổ trước khi đóng gói chuẩn GS1 893531280.',
              'ROAR Roastery Guarantee: Roasted strictly on drop day — moisture & Agtron checked before sealing with GS1 893531280 barcodes.'
            )}
          </span>
        </span>
      </div>
    </section>
  );
};

export default LiveRoastDropHub;
