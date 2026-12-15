import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  FileCheck2,
  Flame,
  Headphones,
  Lightbulb,
  Link2,
  ListTree,
  MapPin,
  Pause,
  QrCode,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Sun,
  Tag,
  Ticket,
  Type,
  Users,
  X,
} from 'lucide-react';
import { SeoTopicClusterWidget } from '../components/SeoTopicClusterWidget';
import { ArticleAudioReader } from '../components/ArticleAudioReader';
import { JournalEngagementSuite } from '../components/JournalEngagementSuite';
import { JournalCharts } from '../components/JournalCharts';
import { JournalFlowchart } from '../components/JournalFlowchart';
import { MediaImage } from '../components/MediaImage';
import { roarCafeAudio, type CafeAudioState } from '../components/RoarCafeAudioEngine';
import { ScrollReveal } from '../components/ScrollReveal';
import { EcosystemInterlinkHub } from '../components/EcosystemInterlinkHub';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { localizeBrewingMethod, localizeJournalCategory } from '../lib/i18nHelpers';
import { getArticleEnrichment, type JournalFigure } from '../lib/journalEnrichments';
import {
  FIND_YOUR_COFFEE_NEEDS,
  getNodeByCode,
  getNodeBySlug,
  JOURNAL_CURRICULUM_B001_B050,
  JOURNAL_PILLARS,
  type JournalChartType,
} from '../lib/journalEcosystem';
import { getPromoVoucherImage, resolveMediaUrl } from '../lib/media';
import { updateCustomSeoHead, upsertJsonLd } from '../lib/routeSeo';
import {
  fetchArticleBySlugWithFallback,
  fetchJournalWithFallback,
  fetchProductsWithFallback,
  fetchPromotionsWithFallback,
} from '../lib/staticFallback';
import {
  buildCanonicalShareUrl,
  buildFacebookShareHref,
  canUseNativeShare,
  copyShareText,
} from '../lib/socialShare';

const READ_STORAGE_KEY = 'roar_read_articles_v1';
const SAVED_STORAGE_KEY = 'roar_saved_articles_v1';

function readSlugList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

function writeSlugList(key: string, slugs: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(new Set(slugs)).slice(0, 120)));
  } catch {
    // Ignore storage quota errors
  }
}

function isSafeHref(url: string): boolean {
  const trimmed = String(url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  if (/^(https?:|mailto:)/i.test(trimmed)) return true;
  return false;
}

function isSafeImageSrc(src: string): boolean {
  const trimmed = String(src || '').trim();
  if (!trimmed) return false;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return false;
  return true;
}

function buildVoucherQrMatrix(seed: string, size = 21): boolean[][] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const m: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const finder = (tr: number, tc: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        m[tr + r][tc + c] =
          r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  let state = h >>> 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
      if (inFinder) continue;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      m[r][c] = (state & 3) !== 0 && ((state >>> 5) & 1) === 1;
    }
  }
  return m;
}

export const PromotionsPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { showToast, setPendingVoucherCode } = useStore();
  const navigate = useNavigate();
  const [promotions, setPromotions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [promoCat, setPromoCat] = useState<'all' | 'percent' | 'fixed' | 'free_shipping' | 'member' | 'game'>('all');
  const [promoSearch, setPromoSearch] = useState('');
  const [activeTicket, setActiveTicket] = useState<any | null>(null);
  const [claimedCodes, setClaimedCodes] = useState<string[]>([]);

  useEffect(() => {
    fetchPromotionsWithFallback()
      .then((list) => setPromotions(list))
      .finally(() => setLoading(false));
  }, []);

  const copyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    showToast(t(`Đã sao chép mã ${code}`, `Copied voucher code ${code}`));
  };

  const openVoucherTicket = (promo: any) => {
    setActiveTicket(promo);
    if (promo?.code) {
      setClaimedCodes((prev) => (prev.includes(promo.code) ? prev : [...prev, promo.code]));
    }
  };

  const applyAndShop = (code: string) => {
    setPendingVoucherCode(code);
    try {
      window.sessionStorage.setItem('roar_pending_promo', code);
    } catch {
      // ignore
    }
    setActiveTicket(null);
    showToast(t(`Đã lưu mã ${code} vào giỏ hàng của bạn!`, `Applied voucher ${code} to your checkout!`));
    navigate(localePath('/checkout'));
  };

  const shareVoucher = (promo: any) => {
    const shareUrl = buildCanonicalShareUrl(localePath('/san-voucher'));
    const text = t(
      `Săn ngay ưu đãi ROAR COFFEE®: ${promo.title_vi} — Mã: ${promo.code} tại ${shareUrl}`,
      `Claim ROAR COFFEE® voucher: ${promo.title_en} — Code: ${promo.code} at ${shareUrl}`
    );
    copyShareText(text);
    showToast(t('Đã sao chép nội dung chia sẻ Voucher!', 'Copied voucher share link!'));
  };

  const classifyPromo = (p: any) => {
    const code = String(p.code || '').toUpperCase();
    if (code.includes('-GM-') || code.includes('GAME') || String(p.title_vi || '').includes('Mini-Game')) return 'game';
    if (p.member_only === 1 || code.includes('REF') || code.includes('VIP') || code.includes('BDAY')) return 'member';
    if (p.discount_type === 'free_shipping') return 'free_shipping';
    if (p.discount_type === 'percent') return 'percent';
    return 'fixed';
  };

  const catCounts = {
    all: promotions.length,
    percent: promotions.filter((p) => p.discount_type === 'percent').length,
    fixed: promotions.filter((p) => p.discount_type === 'fixed').length,
    free_shipping: promotions.filter((p) => p.discount_type === 'free_shipping').length,
    member: promotions.filter((p) => p.member_only === 1 || classifyPromo(p) === 'member').length,
    game: promotions.filter((p) => classifyPromo(p) === 'game').length,
  };

  const filteredPromos = promotions.filter((p) => {
    if (promoCat === 'percent' && p.discount_type !== 'percent') return false;
    if (promoCat === 'fixed' && p.discount_type !== 'fixed') return false;
    if (promoCat === 'free_shipping' && p.discount_type !== 'free_shipping') return false;
    if (promoCat === 'member' && !(p.member_only === 1 || classifyPromo(p) === 'member')) return false;
    if (promoCat === 'game' && classifyPromo(p) !== 'game') return false;
    const q = promoSearch.trim().toLowerCase();
    if (q) {
      return `${p.code} ${p.title_vi} ${p.title_en} ${p.description_vi} ${p.description_en}`.toLowerCase().includes(q);
    }
    return true;
  });

  const hotFeatured = useMemo(() => promotions.slice(0, 3), [promotions]);

  const formatBadge = (p: any) => {
    if (p.discount_type === 'free_shipping') return 'FREESHIP';
    if (p.discount_type === 'percent') return `-${Number(p.discount_value || 0)}%`;
    return `-${Math.round(Number(p.discount_value || 0) / 1000)}K`;
  };

  const computeClaimProgress = (p: any) => {
    const seed = String(p.code || p.id || '').split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
    return 58 + (seed % 34);
  };

  const ticketQrMatrix = useMemo(
    () => (activeTicket ? buildVoucherQrMatrix(`ROAR-VOUCHER:${activeTicket.code}:${activeTicket.id}`) : []),
    [activeTicket]
  );

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Highlands-Style Instant Voucher Portal Hero */}
      <ScrollReveal
        variant="header"
        className="rounded-2xl bg-gradient-to-br from-[#062416] via-[#0B3521] to-[#17211B] border border-[#C6A667]/35 p-5 sm:p-6 text-[#F8F5EF] space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C6A667] inline-flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5" />
              <span>{t('TRẠM SĂN VOUCHER TỨC THÌ · LẤY MÃ & QR KHÔNG CẦN ĐỢI', 'INSTANT VOUCHER HUB · 1-TAP CODE & QR')}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white">
              {t('Kho Voucher & Ưu Đãi Độc Quyền ROAR COFFEE®', 'ROAR COFFEE® Instant Voucher Portal')}
            </h1>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/80 max-w-2xl">
              {t(
                'Bấm "Lấy mã & QR" để nhận ngay phiếu ưu đãi chụp màn hình hoặc áp dụng 1 chạm vào giỏ hàng, dùng trực tiếp online và tại quầy ROAR.',
                'Tap "Get Code & QR" for an instant screenshot-ready voucher ticket or 1-tap apply straight to checkout.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to={localePath('/dau-gia')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[#F8F5EF] text-xs font-bold whitespace-nowrap"
            >
              <Flame className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>{t('Đấu Giá Live', 'Live Auction')}</span>
            </Link>
            <Link
              to={localePath('/play')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Chơi Game Săn Thêm Mã →', 'Play Games for More →')}</span>
            </Link>
          </div>
        </div>

        {/* Hot Instant Pick Strip */}
        {hotFeatured.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
            {hotFeatured.map((hp) => (
              <button
                key={hp.id}
                type="button"
                onClick={() => openVoucherTicket(hp)}
                className="text-left rounded-xl bg-black/30 hover:bg-black/45 border border-[#C6A667]/30 p-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-[#C6A667] text-[#111111] font-mono text-[10px] font-extrabold">
                      {formatBadge(hp)}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-[#86EFAC] truncate">{hp.code}</span>
                  </div>
                  <p className="text-xs font-bold text-white truncate mt-1">
                    {lang === 'vi' ? hp.title_vi : hp.title_en}
                  </p>
                </div>
                <span className="px-2.5 py-1.5 rounded-lg bg-[#00552B] text-white text-[11px] font-bold shrink-0 inline-flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span>{t('Lấy mã', 'Claim')}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </ScrollReveal>

      {/* Category Filter Bar + Quick Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all' as const, label: t('Tất cả', 'All'), count: catCounts.all },
            { id: 'percent' as const, label: t('Giảm %', '% Off'), count: catCounts.percent },
            { id: 'fixed' as const, label: t('Giảm tiền', 'Fixed Off'), count: catCounts.fixed },
            { id: 'free_shipping' as const, label: t('Freeship', 'Free Ship'), count: catCounts.free_shipping },
            { id: 'member' as const, label: t('Thành viên', 'Members'), count: catCounts.member },
            { id: 'game' as const, label: t('Mini-Game', 'Mini-Game'), count: catCounts.game },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setPromoCat(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                promoCat === cat.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/45'
              }`}
            >
              <span>{cat.label}</span>
              <span className={`font-mono text-[10.5px] ${promoCat === cat.id ? 'text-[#C6A667]' : 'opacity-60'}`}>
                {cat.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={promoSearch}
            onChange={(e) => setPromoSearch(e.target.value)}
            placeholder={t('Tìm mã ưu đãi, Freeship...', 'Search voucher code, deal...')}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15"
          />
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#202020]/60 dark:text-[#F1EFEA]/60">{t('Đang tải ưu đãi...', 'Loading promotions...')}</p>
      ) : filteredPromos.length === 0 ? (
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
          {t('Chưa có mã khuyến mãi nào trong danh mục này.', 'No active promotions in this category.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredPromos.map((p, idx) => {
            const pctClaimed = computeClaimProgress(p);
            const isClaimed = claimedCodes.includes(p.code);
            return (
              <ScrollReveal key={p.id} variant="card" staggerIndex={idx} columns={4} className="h-full">
                <div className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between hover:border-[#00552B]/55 dark:hover:border-[#C6A667]/55 transition-colors shadow-xs">
                  <div>
                    <div className="relative h-28 bg-[#0B120E] overflow-hidden">
                      <MediaImage
                        imageKey={getPromoVoucherImage(p)}
                        alt={lang === 'vi' ? p.title_vi : p.title_en}
                        className="w-full h-full object-cover opacity-85"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#00552B] text-[#FDE68A] font-mono text-[11px] font-extrabold shadow">
                        {formatBadge(p)}
                      </span>
                      <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-white/90 text-[10px] font-mono tabular-nums inline-flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5 text-[#C6A667]" />
                        {p.end_date}
                      </span>
                    </div>
                    <div className="p-3.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1 truncate">
                          <Tag className="w-3 h-3 shrink-0" />
                          <span className="truncate">{p.code}</span>
                        </span>
                        <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums shrink-0">
                          {p.min_order_value > 0
                            ? t(`Đơn ≥ ${(p.min_order_value / 1000).toLocaleString('vi-VN')}K`, `Min ${(p.min_order_value / 1000).toLocaleString()}K`)
                            : t('Mọi đơn', 'No min')}
                        </span>
                      </div>
                      <h2
                        title={lang === 'vi' ? p.title_vi : p.title_en}
                        className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-1 leading-snug"
                      >
                        {lang === 'vi' ? p.title_vi : p.title_en}
                      </h2>
                      <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-2 leading-snug">
                        {lang === 'vi' ? p.description_vi : p.description_en}
                      </p>
                      {/* Quota progress bar (Highlands style) */}
                      <div className="pt-1 space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                          <span>{t(`Đã nhận ${pctClaimed}% suất ưu đãi`, `${pctClaimed}% claimed`)}</span>
                          <span className="font-semibold text-rose-600 dark:text-amber-300">
                            {t(`Còn ${100 - pctClaimed}%`, `${100 - pctClaimed}% left`)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667]"
                            style={{ width: `${pctClaimed}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 px-3.5 pb-3.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => openVoucherTicket(p)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-bold rounded-lg cursor-pointer transition-colors"
                    >
                      <QrCode className="w-3.5 h-3.5 text-[#C6A667]" />
                      <span>{isClaimed ? t('Xem lại mã QR', 'View QR') : t('Lấy mã & QR ngay', 'Get Code & QR')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => copyCode(p.code)}
                      title={t('Sao chép nhanh mã', 'Copy code')}
                      className="p-2 border border-[#00552B]/30 dark:border-[#C6A667]/35 text-[#00552B] dark:text-[#C6A667] rounded-lg hover:bg-[#00552B]/5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      )}

      {/* Screenshot-Ready Instant Voucher Ticket Modal (Highlands Promo Style) */}
      {activeTicket &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setActiveTicket(null)}
          >
            <div
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#16221C] border-2 border-[#C6A667]/60 shadow-2xl overflow-hidden my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Ticket Header */}
              <div className="bg-gradient-to-r from-[#003D25] via-[#00552B] to-[#0E1F17] p-4 text-[#F8F5EF] flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded bg-[#C6A667] text-[#111111] font-mono text-[11px] font-extrabold">
                    {formatBadge(activeTicket)} · ROAR VOUCHER
                  </span>
                  <h3 className="text-base font-bold text-white mt-1.5 leading-snug">
                    {lang === 'vi' ? activeTicket.title_vi : activeTicket.title_en}
                  </h3>
                  <p className="text-[11px] text-[#F8F5EF]/75 mt-0.5">
                    {t('HSD:', 'Valid until:')} {activeTicket.end_date} ·{' '}
                    {activeTicket.min_order_value > 0
                      ? t(
                          `Đơn từ ${Number(activeTicket.min_order_value).toLocaleString('vi-VN')}₫`,
                          `Min order ${Number(activeTicket.min_order_value).toLocaleString('en-US')}₫`
                        )
                      : t('Áp dụng mọi đơn hàng', 'Valid on all orders')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTicket(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Ticket Perforated Body + QR Code */}
              <div className="p-5 space-y-4 text-center">
                <div className="inline-block p-3 rounded-xl bg-white border border-[#202020]/15 shadow-inner">
                  <svg
                    viewBox={`0 0 ${ticketQrMatrix.length} ${ticketQrMatrix.length}`}
                    className="w-36 h-36 mx-auto"
                    aria-label={activeTicket.code}
                  >
                    <rect width={ticketQrMatrix.length} height={ticketQrMatrix.length} fill="#FFFFFF" />
                    {ticketQrMatrix.map((row, rIdx) =>
                      row.map((on, cIdx) =>
                        on ? <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#003D25" /> : null
                      )
                    )}
                  </svg>
                </div>

                {/* Big Copyable Voucher Code */}
                <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-dashed border-[#00552B]/40 dark:border-[#C6A667]/50 p-3 flex items-center justify-between gap-2">
                  <div className="text-left min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-[#202020]/55 dark:text-[#F1EFEA]/55 font-semibold">
                      {t('MÃ ƯU ĐÃI CỦA BẠN', 'YOUR VOUCHER CODE')}
                    </p>
                    <p className="font-mono text-lg font-extrabold text-[#00552B] dark:text-[#C6A667] tracking-wider truncate">
                      {activeTicket.code}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyCode(activeTicket.code)}
                    className="px-3 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{t('Sao chép', 'Copy')}</span>
                  </button>
                </div>

                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                  {lang === 'vi' ? activeTicket.description_vi : activeTicket.description_en}
                </p>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => applyAndShop(activeTicket.code)}
                    className="flex-1 py-2.5 px-4 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t('Áp dụng ngay vào giỏ & Mua hàng', 'Apply & Go to Checkout')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => shareVoucher(activeTicket)}
                    className="py-2.5 px-3.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:border-[#00552B]"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{t('Chia sẻ', 'Share')}</span>
                  </button>
                </div>

                <p className="text-[10.5px] text-[#202020]/50 dark:text-[#F1EFEA]/50">
                  {t(
                    'Mẹo: Bạn có thể chụp màn hình mã QR này để đưa nhân viên quét trực tiếp tại Showroom ROAR.',
                    'Tip: Screenshot this QR ticket to redeem directly at any ROAR Showroom.'
                  )}
                </p>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export const JournalPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { formatPrice } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [articles, setArticles] = useState<any[]>([]);
  const [allArticles, setAllArticles] = useState<any[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [category, setCategory] = useState(() => searchParams.get('category') || 'all');
  const [search, setSearch] = useState('');
  const [selectedNeedId, setSelectedNeedId] = useState<string>(FIND_YOUR_COFFEE_NEEDS[0].id);
  const [activePillarId, setActivePillarId] = useState<string>('01');
  const [roadmapOpen, setRoadmapOpen] = useState(true);
  const [readSlugs, setReadSlugs] = useState<string[]>(() => readSlugList(READ_STORAGE_KEY));
  const [savedSlugs, setSavedSlugs] = useState<string[]>(() => readSlugList(SAVED_STORAGE_KEY));

  useEffect(() => {
    const qCat = searchParams.get('category');
    setCategory(qCat || 'all');
  }, [searchParams]);

  useEffect(() => {
    fetchJournalWithFallback().then((list) => setAllArticles(list || []));
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setProducts(list || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const q = search.trim().toLowerCase();
    if (category === 'saved') {
      const savedSet = new Set(savedSlugs);
      const filtered = allArticles.filter((a) => {
        if (!savedSet.has(a.slug)) return false;
        if (!q) return true;
        return `${a.title_vi} ${a.title_en} ${a.excerpt_vi} ${a.slug}`.toLowerCase().includes(q);
      });
      setArticles(filtered);
      return;
    }
    if (allArticles.length > 0) {
      const filtered = allArticles.filter((a) => {
        if (category !== 'all' && a.category !== category) return false;
        if (!q) return true;
        const code = getNodeBySlug(a.slug)?.code || '';
        return `${code} ${a.title_vi} ${a.title_en} ${a.excerpt_vi} ${a.excerpt_en} ${a.slug}`.toLowerCase().includes(q);
      });
      setArticles(filtered);
      return;
    }
    const params = new URLSearchParams();
    if (category !== 'all') params.set('category', category);
    if (search.trim()) params.set('search', search.trim());
    fetchJournalWithFallback(params).then((list) => setArticles(list || []));
  }, [category, search, savedSlugs, allArticles]);

  const categories = ['all', 'saved', 'Coffee knowledge', 'Coffee processing', 'Coffee varieties', 'Brewing techniques', 'Coffee origins'];

  const handleSelectCategory = (nextCat: string) => {
    setCategory(nextCat);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextCat === 'all') next.delete('category');
        else next.set('category', nextCat);
        return next;
      },
      { replace: true }
    );
  };

  const toggleSaveSlug = (slug: string) => {
    setSavedSlugs((prev) => {
      const exists = prev.includes(slug);
      const next = exists ? prev.filter((s) => s !== slug) : [...prev, slug];
      writeSlugList(SAVED_STORAGE_KEY, next);
      return next;
    });
  };

  const countForCategory = (c: string) => {
    if (c === 'all') return allArticles.length;
    if (c === 'saved') return allArticles.filter((item) => savedSlugs.includes(item.slug)).length;
    return allArticles.filter((item) => item.category === c).length;
  };

  const readSlugSet = useMemo(() => new Set(readSlugs), [readSlugs]);
  const savedSlugSet = useMemo(() => new Set(savedSlugs), [savedSlugs]);

  const passportStats = useMemo(() => {
    const curriculumTotal = JOURNAL_CURRICULUM_B001_B050.length;
    const completedCurriculum = JOURNAL_CURRICULUM_B001_B050.filter((n) => n.slug && readSlugSet.has(n.slug)).length;
    const nextUnread = JOURNAL_CURRICULUM_B001_B050.find(
      (n) => n.slug && !readSlugSet.has(n.slug) && allArticles.some((a) => a.slug === n.slug)
    );
    const pct = curriculumTotal > 0 ? Math.round((completedCurriculum / curriculumTotal) * 100) : 0;
    const rankVi =
      completedCurriculum >= 40
        ? 'Bậc Thầy Cà Phê ROAR'
        : completedCurriculum >= 20
        ? 'Chuyên Gia Rang & Chiết Xuất'
        : completedCurriculum >= 8
        ? 'Nhà Thám Hiểm Nông Trại'
        : 'Người Khám Phá Mới';
    const rankEn =
      completedCurriculum >= 40
        ? 'ROAR Coffee Grandmaster'
        : completedCurriculum >= 20
        ? 'Roast & Extraction Specialist'
        : completedCurriculum >= 8
        ? 'Origin Explorer'
        : 'Curious Coffee Reader';
    return { curriculumTotal, completedCurriculum, nextUnread, pct, rankVi, rankEn };
  }, [readSlugSet, allArticles]);

  const publishedSlugSet = useMemo(() => new Set(allArticles.map((a) => a.slug)), [allArticles]);

  const featuredArticle = useMemo(() => {
    return (
      allArticles.find((a) => a.slug === 'hanh-trinh-ca-phe-tu-ethiopia-den-viet-nam') ||
      allArticles.find((a) => a.slug === 'arabica-robusta-va-nhung-loai-ca-phe-tren-the-gioi') ||
      allArticles[0] ||
      null
    );
  }, [allArticles]);

  const selectedNeed = useMemo(
    () => FIND_YOUR_COFFEE_NEEDS.find((n) => n.id === selectedNeedId) || FIND_YOUR_COFFEE_NEEDS[0],
    [selectedNeedId]
  );

  const recommendedProductsForNeed = useMemo(() => {
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    return selectedNeed.productSlugs
      .map((s) => bySlug.get(s))
      .filter((p): p is Product => Boolean(p && p.status !== 'draft'));
  }, [products, selectedNeed]);

  const activePillarNodes = useMemo(
    () => JOURNAL_CURRICULUM_B001_B050.filter((n) => n.pillarId === activePillarId),
    [activePillarId]
  );

  // Order articles so B001–B010 foundations appear cleanly first when viewing All
  const sortedArticles = useMemo(() => {
    return [...articles].sort((a, b) => {
      const na = getNodeBySlug(a.slug)?.code || 'Z999';
      const nb = getNodeBySlug(b.slug)?.code || 'Z999';
      return na.localeCompare(nb);
    });
  }, [articles]);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      {/* 1. Editorial Hero */}
      <section className="rounded-2xl bg-[#0B140F] text-[#F8F5EF] p-5 sm:p-7 border border-[#C6A667]/25 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
            <span>ROAR COFFEE JOURNAL · B001–B080</span>
            <span>·</span>
            <span>ROOTS · ORIGINALITY · ARTISTRY · REFINEMENT</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-white">
            {t('Hệ Sinh Thái Kiến Thức Cà Phê Việt Nam & Thế Giới', 'The ROAR Coffee Knowledge & Craft Ecosystem')}
          </h1>
          <p className="text-sm sm:text-base text-[#F8F5EF]/80 leading-relaxed max-w-2xl">
            {t(
              'Từ lịch sử Ethiopia đến thổ nhưỡng Tây Nguyên, từ khoa học sơ chế CBU/Honey đến nghệ thuật chiết xuất Phin & Espresso. Hiểu đúng hạt cà phê để chọn đúng hương vị dành cho bạn.',
              'From Ethiopian origins and Central Highlands basalt to CBU/Honey processing and Phin/Espresso extraction—organized as a structured learning path from bean anatomy to your daily cup.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {featuredArticle && (
              <Link
                to={localePath(`/journal/${featuredArticle.slug}`)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#d7b97b] text-[#111111] text-xs font-bold whitespace-nowrap transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                <span>{t('Bắt đầu từ Bài B001', 'Start With B001 Guide')}</span>
              </Link>
            )}
            <a
              href="#find-your-coffee"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/25 hover:border-[#C6A667] text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Compass className="w-4 h-4 text-[#C6A667]" />
              <span>{t('Chọn cà phê phù hợp', 'Find Your Coffee')}</span>
            </a>
          </div>
        </div>

        {featuredArticle && (
          <Link
            to={localePath(`/journal/${featuredArticle.slug}`)}
            className="lg:col-span-5 group rounded-xl overflow-hidden border border-white/15 bg-[#122019] flex flex-col sm:flex-row lg:flex-col"
          >
            <div className="aspect-[16/9] sm:w-44 lg:w-full overflow-hidden shrink-0">
              <MediaImage
                imageKey={featuredArticle.image_key}
                alt={lang === 'vi' ? featuredArticle.title_vi : featuredArticle.title_en}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </div>
            <div className="p-4 space-y-1.5">
              <span className="text-[11px] font-mono font-bold text-[#C6A667]">
                {getNodeBySlug(featuredArticle.slug)?.code || 'FEATURED'} · {featuredArticle.read_minutes}{' '}
                {t('phút đọc', 'min read')}
              </span>
              <h2 className="text-sm sm:text-base font-bold text-white group-hover:text-[#C6A667] transition-colors leading-snug">
                {lang === 'vi' ? featuredArticle.title_vi : featuredArticle.title_en}
              </h2>
              <p className="text-xs text-[#F8F5EF]/70 line-clamp-2">
                {lang === 'vi' ? featuredArticle.excerpt_vi : featuredArticle.excerpt_en}
              </p>
            </div>
          </Link>
        )}
      </section>

      {/* 1.5 ROAR Coffee Knowledge Passport (B001–B050 Progress & Saved Library) */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <Award className="w-4 h-4" />
              {t('Hộ Chiếu Tri Thức Cà Phê', 'Coffee Knowledge Passport')}
            </span>
            <span className="text-[#202020]/40 dark:text-[#F1EFEA]/40">·</span>
            <span className="font-semibold text-[#202020] dark:text-[#F1EFEA]">
              {t(passportStats.rankVi, passportStats.rankEn)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 rounded-full bg-[#EFECE4] dark:bg-[#0E1512] overflow-hidden">
              <div
                className="h-full bg-[#00552B] dark:bg-[#C6A667] transition-all duration-300"
                style={{ width: `${passportStats.pct}%` }}
              />
            </div>
            <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums shrink-0">
              {passportStats.completedCurriculum}/{passportStats.curriculumTotal} ({passportStats.pct}%)
            </span>
          </div>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
            {t(
              'Hệ thống tự động đóng dấu khi bạn đọc xong mỗi bài trong lộ trình B001–B080 và lưu danh sách bài yêu thích ngay trên máy.',
              'Articles auto-stamp as read while you explore the B001–B080 curriculum, with bookmarks stored locally.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {passportStats.nextUnread?.slug && (
            <Link
              to={localePath(`/journal/${passportStats.nextUnread.slug}`)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {t(`Đọc tiếp ${passportStats.nextUnread.code}`, `Continue ${passportStats.nextUnread.code}`)}
              </span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => handleSelectCategory(category === 'saved' ? 'all' : 'saved')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              category === 'saved'
                ? 'bg-[#C6A667] border-[#C6A667] text-[#111111]'
                : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              {t('Đã lưu', 'Saved')} ({savedSlugs.length})
            </span>
          </button>
        </div>
      </section>

      {/* 2. 14-Pillar B001–B080 Learning Roadmap Explorer */}
      <section className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-7 space-y-5">
        <ScrollReveal variant="header" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
              {t('Lộ trình kiến thức 14 chuyên đề · B001–B080', '14-Pillar Curriculum Architecture · B001–B080')}
            </p>
            <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Bản Đồ Bài Viết Theo Hành Trình Học Tập', 'Structured Learning Path')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setRoadmapOpen((v) => !v)}
            className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline self-start sm:self-auto cursor-pointer"
          >
            {roadmapOpen ? t('Thu gọn lộ trình ↑', 'Collapse Roadmap ↑') : t('Mở lộ trình B001–B080 ↓', 'Expand B001–B080 Roadmap ↓')}
          </button>
        </ScrollReveal>

        {roadmapOpen && (
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {JOURNAL_PILLARS.map((pillar) => {
                const isSelected = activePillarId === pillar.id;
                const pillarNodes = JOURNAL_CURRICULUM_B001_B050.filter((n) => n.pillarId === pillar.id);
                const liveCount = pillarNodes.filter((n) => n.slug && publishedSlugSet.has(n.slug)).length;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setActivePillarId(pillar.id)}
                    className={`shrink-0 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#00552B] border-[#00552B] text-white'
                        : 'bg-[#F8F5EF]/70 dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:border-[#00552B]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono opacity-80">
                      <span>{pillar.codeRange}</span>
                      <span>
                        {liveCount}/{pillarNodes.length}
                      </span>
                    </div>
                    <div className="text-xs font-semibold mt-0.5 whitespace-nowrap">
                      {pillar.id}. {lang === 'vi' ? pillar.nameVi : pillar.nameEn}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activePillarNodes.map((node) => {
                const isPublished = Boolean(node.slug && publishedSlugSet.has(node.slug));
                if (isPublished && node.slug) {
                  return (
                    <Link
                      key={node.code}
                      to={localePath(`/journal/${node.slug}`)}
                      className="rounded-xl p-3.5 bg-[#F8F5EF]/75 dark:bg-[#0E1512] border border-[#00552B]/20 dark:border-[#C6A667]/25 hover:border-[#00552B] dark:hover:border-[#C6A667] flex items-start justify-between gap-3 transition-colors group"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          <span className="font-bold text-[#00552B] dark:text-[#C6A667]">{node.code}</span>
                          <span className="text-[#202020]/50 dark:text-[#F1EFEA]/50">·</span>
                          <span className="text-[#00552B] dark:text-[#C6A667] font-semibold">
                            {t('Đã xuất bản', 'Published')}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] leading-snug">
                          {lang === 'vi' ? node.titleVi : node.titleEn}
                        </p>
                        <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-1">
                          {lang === 'vi' ? node.searchIntentVi : node.searchIntentEn}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-1" />
                    </Link>
                  );
                }
                return (
                  <div
                    key={node.code}
                    className="rounded-xl p-3.5 bg-[#F8F5EF]/40 dark:bg-[#0E1512]/50 border border-dashed border-[#202020]/15 dark:border-white/15 flex items-start justify-between gap-3 opacity-80"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60">
                        <span className="font-bold">{node.code}</span>
                        <span>·</span>
                        <span>{t(`Đợt ${node.batch} (Đang biên tập)`, `Batch ${node.batch} (Scheduled)`)}</span>
                      </div>
                      <p className="text-xs sm:text-sm font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-snug">
                        {lang === 'vi' ? node.titleVi : node.titleEn}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Find Your Coffee by Need (Section VI Recommender) */}
      <section
        id="find-your-coffee"
        className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-7 space-y-5"
      >
        <ScrollReveal variant="header" className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667]">
              {t('Chọn Cà Phê Theo Nhu Cầu Thực Tế', 'Need-Based Coffee Discovery')}
            </p>
            <h2 className="text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Chọn Cà Phê Phù Hợp Gu Của Bạn', 'Find Your Coffee')}
            </h2>
          </div>
          <Link
            to={localePath(selectedNeed.shopCategory ? `/shop?category=${selectedNeed.shopCategory}` : '/shop')}
            className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
          >
            {t('Mở toàn bộ danh mục sản phẩm →', 'Browse Full Catalog →')}
          </Link>
        </ScrollReveal>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {FIND_YOUR_COFFEE_NEEDS.map((need) => (
            <button
              key={need.id}
              type="button"
              onClick={() => setSelectedNeedId(need.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedNeedId === need.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/40'
              }`}
            >
              {lang === 'vi' ? need.labelVi : need.labelEn}
            </button>
          ))}
        </div>

        <div className="rounded-xl bg-[#F8F5EF]/75 dark:bg-[#0E1512] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs sm:text-sm text-[#202020]/80 dark:text-[#F1EFEA]/80">
              {lang === 'vi' ? selectedNeed.descVi : selectedNeed.descEn}
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {selectedNeed.articleCodes.map((code) => {
                const node = getNodeByCode(code);
                if (!node?.slug || !publishedSlugSet.has(node.slug)) return null;
                return (
                  <Link
                    key={code}
                    to={localePath(`/journal/${node.slug}`)}
                    className="text-[11px] font-mono font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                  >
                    {t(`Đọc ${code}`, `Read ${code}`)} →
                  </Link>
                );
              })}
            </div>
          </div>

          {recommendedProductsForNeed.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {recommendedProductsForNeed.map((p) => (
                <Link
                  key={p.id}
                  to={localePath(`/product/${p.slug}`)}
                  className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-3 flex items-center gap-3 hover:border-[#00552B]/50 transition-colors"
                >
                  <div className="w-14 aspect-[4/5] rounded-lg overflow-hidden shrink-0 bg-[#F8F5EF] dark:bg-[#0E1512]">
                    <MediaImage
                      imageKey={p.image_key}
                      alt={lang === 'vi' ? p.name_vi : p.name_en}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="text-[10px] font-mono text-[#00552B] dark:text-[#C6A667] block">{p.sku}</span>
                    <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-1">
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </p>
                    <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 tabular-nums">
                      {p.status === 'active'
                        ? `${formatPrice(p.price_vnd, p.price_usd)}${p.category === 'roasted_beans' || p.category === 'green_bean' ? '/kg' : ''}`
                        : t('Cấu hình theo đơn', 'Configurable')}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Topic Filter + Search + Article Grid */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {categories.map((c) => {
              const count = countForCategory(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleSelectCategory(c)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    category === c
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:border-[#00552B]/50'
                  }`}
                >
                  <span>
                    {c === 'all'
                      ? t('Tất cả chuyên mục', 'All Topics')
                      : c === 'saved'
                      ? t('Bài đã lưu', 'Saved Articles')
                      : localizeJournalCategory(c, lang)}
                  </span>
                  {allArticles.length > 0 && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        category === c ? 'text-[#C6A667]' : 'text-[#202020]/45 dark:text-[#F1EFEA]/45'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#202020]/45 dark:text-[#F1EFEA]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Tìm theo từ khóa hoặc mã bài...', 'Search articles or topics...')}
              className="w-full bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 rounded-lg pl-9 pr-3 py-2 text-xs text-[#202020] dark:text-[#F1EFEA]"
            />
          </div>
        </div>

        {sortedArticles.length === 0 ? (
          <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Không tìm thấy bài viết phù hợp trong chuyên mục này.', 'No articles found matching your filter.')}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                handleSelectCategory('all');
              }}
              className="px-4 py-2 bg-[#00552B] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {t('Xem tất cả bài viết', 'View All Articles')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {sortedArticles.map((a, idx) => {
              const nodeMeta = getNodeBySlug(a.slug);
              const isRead = readSlugSet.has(a.slug);
              const isSaved = savedSlugSet.has(a.slug);
              return (
                <ScrollReveal key={a.id} variant="card" staggerIndex={idx} columns={3} className="h-full">
                <article
                  className="h-full bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col hover:-translate-y-0.5 transition-transform"
                >
                  <div className="aspect-[4/5] bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden relative">
                    <Link to={localePath(`/journal/${a.slug}`)} className="block w-full h-full">
                      <MediaImage
                        imageKey={a.image_key}
                        alt={lang === 'vi' ? a.title_vi : a.title_en}
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    {nodeMeta && (
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#111111]/85 text-[#C6A667] font-mono text-[11px] font-bold">
                        {nodeMeta.code}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleSaveSlug(a.slug)}
                      title={isSaved ? t('Bỏ lưu bài viết', 'Remove bookmark') : t('Lưu bài viết', 'Bookmark article')}
                      className={`absolute top-3 right-3 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        isSaved
                          ? 'bg-[#C6A667] border-[#C6A667] text-[#111111]'
                          : 'bg-[#111111]/70 border-white/20 text-white hover:bg-[#111111]'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                    </button>
                    {isRead && (
                      <span className="absolute bottom-3 left-3 px-2 py-0.5 rounded bg-[#00552B]/90 text-white text-[10px] font-semibold inline-flex items-center gap-1">
                        <Check className="w-3 h-3" /> {t('Đã đọc', 'Read')}
                      </span>
                    )}
                  </div>
                  <div className="p-5 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 flex flex-wrap items-center gap-2">
                        <Link
                          to={localePath(`/journal?category=${encodeURIComponent(a.category)}`)}
                          className="font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                        >
                          {localizeJournalCategory(a.category, lang)}
                        </Link>
                        <span>·</span>
                        <span>
                          {a.read_minutes} {t('phút đọc', 'min read')}
                        </span>
                      </div>
                      <Link to={localePath(`/journal/${a.slug}`)} className="block group">
                        <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] transition-colors leading-snug">
                          {lang === 'vi' ? a.title_vi : a.title_en}
                        </h3>
                      </Link>
                      <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 line-clamp-3">
                        {lang === 'vi' ? a.excerpt_vi : a.excerpt_en}
                      </p>
                    </div>
                    <Link
                      to={localePath(`/journal/${a.slug}`)}
                      className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] pt-2 inline-flex items-center hover:underline"
                    >
                      {t('Đọc chi tiết →', 'Read Guide →')}
                    </Link>
                  </div>
                </article>
                </ScrollReveal>
              );
            })}
          </div>
        )}
      </section>

      <EcosystemInterlinkHub context="explore" currentId="journal" />
    </div>
  );
};

interface ParsedHeading {
  id: string;
  text: string;
}

function renderInlineMarkdown(text: string, localePath: (path: string) => string): React.ReactNode[] {
  const tokens = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((part, idx) => {
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (!isSafeHref(href)) {
        return <React.Fragment key={idx}>{label}</React.Fragment>;
      }
      if (href.startsWith('/')) {
        return (
          <Link
            key={idx}
            to={localePath(href)}
            className="font-semibold text-[#00552B] dark:text-[#C6A667] underline underline-offset-2 decoration-[#00552B]/40 dark:decoration-[#C6A667]/45 hover:decoration-[#00552B] dark:hover:decoration-[#C6A667] transition-colors"
          >
            {label}
          </Link>
        );
      }
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#00552B] dark:text-[#C6A667] underline underline-offset-2"
        >
          {label}
        </a>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#202020] dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseRichArticleBody(
  content: string,
  localePath: (path: string) => string
): { headings: ParsedHeading[]; blocks: React.ReactNode[]; sections: React.ReactNode[][] } {
  const lines = String(content || '').split('\n');
  const headings: ParsedHeading[] = [];
  const blocks: React.ReactNode[] = [];
  const sections: React.ReactNode[][] = [];
  let currentSection: React.ReactNode[] = [];

  const pushBlock = (node: React.ReactNode) => {
    blocks.push(node);
    currentSection.push(node);
  };

  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    if (line.startsWith('## ')) {
      if (currentSection.length > 0) {
        sections.push(currentSection);
        currentSection = [];
      }
      const text = line.replace(/^##\s+/, '').trim();
      const id = `sec-${headings.length + 1}`;
      headings.push({ id, text });
      pushBlock(
        <h2
          key={`h2-${i}`}
          id={id}
          className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA] pt-4 scroll-mt-24"
        >
          {renderInlineMarkdown(text, localePath)}
        </h2>
      );
      i += 1;
      continue;
    }

    if (line.startsWith('### ')) {
      const text = line.replace(/^###\s+/, '').trim();
      pushBlock(
        <h3 key={`h3-${i}`} className="text-base sm:text-lg font-bold text-[#00552B] dark:text-[#C6A667] pt-2">
          {renderInlineMarkdown(text, localePath)}
        </h3>
      );
      i += 1;
      continue;
    }

    // Inline Markdown Image: ![caption](urlOrMediaKey)
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (imgMatch) {
      const [, altRaw, srcRaw] = imgMatch;
      const cleanSrc = srcRaw.trim();
      if (isSafeImageSrc(cleanSrc)) {
        pushBlock(
          <figure
            key={`mdimg-${i}`}
            className="my-4 rounded-xl overflow-hidden border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/60 dark:bg-[#0E1512]"
          >
            <div className="aspect-[16/10] overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512]">
              <MediaImage
                imageKey={cleanSrc}
                alt={altRaw.trim() || 'ROAR Coffee Journal'}
                className="w-full h-full object-cover"
              />
            </div>
            {altRaw.trim() && (
              <figcaption className="px-4 py-2.5 text-xs italic text-[#202020]/70 dark:text-[#F1EFEA]/70 text-center">
                {altRaw.trim()}
              </figcaption>
            )}
          </figure>
        );
      }
      i += 1;
      continue;
    }

    // Callout / Blockquote block (> ...)
    if (line.startsWith('> ') || line === '>') {
      const quoteLines: string[] = [];
      while (i < lines.length && (lines[i].trim().startsWith('> ') || lines[i].trim() === '>')) {
        const cleaned = lines[i].trim().replace(/^>\s?/, '').trim();
        if (cleaned) quoteLines.push(cleaned);
        i += 1;
      }
      if (quoteLines.length > 0) {
        pushBlock(
          <div
            key={`callout-${i}`}
            className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 sm:p-5 my-3 flex items-start gap-3"
          >
            <Lightbulb className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-1" />
            <div className="space-y-1.5 text-sm text-[#202020]/90 dark:text-[#F1EFEA]/90 leading-relaxed min-w-0">
              {quoteLines.map((ql, qi) => (
                <p key={qi}>{renderInlineMarkdown(ql, localePath)}</p>
              ))}
            </div>
          </div>
        );
      }
      continue;
    }

    // Markdown table block
    if (line.startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const rows = tableLines
        .filter((l) => !/^\|[\s:-]+\|$/.test(l.replace(/\|[\s:-]+/g, '|---')))
        .filter((l) => !/^\|(?:\s*:?-+:?\s*\|)+$/.test(l))
        .map((rowLine) =>
          rowLine
            .split('|')
            .slice(1, -1)
            .map((cell) => cell.trim())
        );
      if (rows.length > 0) {
        const [header, ...bodyRows] = rows;
        pushBlock(
          <div key={`tbl-${i}`} className="overflow-x-auto rounded-xl border border-[#202020]/12 dark:border-white/15 my-3">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA]">
                <tr>
                  {header.map((col, ci) => (
                    <th key={ci} className="px-3.5 py-2.5 font-semibold whitespace-nowrap">
                      {renderInlineMarkdown(col, localePath)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/10 dark:divide-white/10">
                {bodyRows.map((row, ri) => (
                  <tr key={ri} className="hover:bg-[#F8F5EF]/50 dark:hover:bg-white/5">
                    {row.map((cell, ci) => (
                      <td key={ci} className="px-3.5 py-2.5 text-[#202020]/85 dark:text-[#F1EFEA]/85 align-top leading-relaxed">
                        {renderInlineMarkdown(cell, localePath)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    // Bullet list block (- or •)
    if (line.startsWith('- ') || line.startsWith('• ')) {
      const items: string[] = [];
      while (i < lines.length && (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('• '))) {
        items.push(lines[i].trim().replace(/^[-•]\s+/, ''));
        i += 1;
      }
      pushBlock(
        <ul key={`ul-${i}`} className="space-y-2 pl-5 list-disc marker:text-[#00552B] dark:marker:text-[#C6A667]">
          {items.map((item, idx) => (
            <li key={idx} className="text-sm sm:text-base text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
              {renderInlineMarkdown(item, localePath)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list block (1. 2. ...)
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      pushBlock(
        <ol key={`ol-${i}`} className="space-y-2 pl-5 list-decimal marker:font-mono marker:font-bold marker:text-[#00552B] dark:marker:text-[#C6A667]">
          {items.map((item, idx) => (
            <li key={idx} className="text-sm sm:text-base text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
              {renderInlineMarkdown(item, localePath)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    pushBlock(
      <p key={`p-${i}`} className="text-sm sm:text-base text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
        {renderInlineMarkdown(line, localePath)}
      </p>
    );
    i += 1;
  }

  if (currentSection.length > 0) {
    sections.push(currentSection);
  }

  return { headings, blocks, sections };
}

export const JournalArticlePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [articleSearchParams] = useSearchParams();
  const { lang, t, localePath } = useI18n();
  const { setCustomBreadcrumb, addToCart, formatPrice, showToast } = useStore();
  const [article, setArticle] = useState<any>(null);
  const [related, setRelated] = useState<any[]>([]);
  const [allArticles, setAllArticles] = useState<any[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [fontScale, setFontScale] = useState<'normal' | 'large' | 'xlarge'>('normal');
  const [warmPaper, setWarmPaper] = useState(false);
  const [audioState, setAudioState] = useState<CafeAudioState>(() => roarCafeAudio.getState());
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isReadStamped, setIsReadStamped] = useState(false);

  useEffect(() => roarCafeAudio.subscribe(setAudioState), []);

  useEffect(() => {
    if (!slug) return;
    setScrollProgress(0);
    setIsBookmarked(readSlugList(SAVED_STORAGE_KEY).includes(slug));
    setIsReadStamped(readSlugList(READ_STORAGE_KEY).includes(slug));
    fetchArticleBySlugWithFallback(slug).then((d) => {
      if (d) {
        setArticle(d.article);
        setRelated(d.related || []);
      }
    });
    fetchJournalWithFallback().then((list) => setAllArticles(list || []));
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setAllProducts(list || []))
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (!article?.slug) return;
    const onScroll = () => {
      const doc = document.documentElement;
      const total = Math.max(1, doc.scrollHeight - window.innerHeight);
      const pct = Math.min(1, Math.max(0, window.scrollY / total));
      setScrollProgress(pct);
      if (pct >= 0.55) {
        const current = readSlugList(READ_STORAGE_KEY);
        if (!current.includes(article.slug)) {
          writeSlugList(READ_STORAGE_KEY, [...current, article.slug]);
          setIsReadStamped(true);
        }
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [article?.slug]);

  const handleToggleBookmark = () => {
    if (!article?.slug) return;
    const current = readSlugList(SAVED_STORAGE_KEY);
    if (current.includes(article.slug)) {
      writeSlugList(
        SAVED_STORAGE_KEY,
        current.filter((s) => s !== article.slug)
      );
      setIsBookmarked(false);
      showToast(t('Đã bỏ lưu bài viết', 'Removed bookmark'));
    } else {
      writeSlugList(SAVED_STORAGE_KEY, [...current, article.slug]);
      setIsBookmarked(true);
      showToast(t('Đã lưu bài viết vào thư viện của bạn', 'Saved article to your library'));
    }
  };

  const handleToggleReadStamp = () => {
    if (!article?.slug) return;
    const current = readSlugList(READ_STORAGE_KEY);
    if (current.includes(article.slug)) {
      writeSlugList(
        READ_STORAGE_KEY,
        current.filter((s) => s !== article.slug)
      );
      setIsReadStamped(false);
    } else {
      writeSlugList(READ_STORAGE_KEY, [...current, article.slug]);
      setIsReadStamped(true);
      showToast(t('Đã đóng dấu hoàn thành bài viết trong Hộ Chiếu!', 'Stamped as read in your Coffee Passport!'));
    }
  };

  const handleToggleChillAudio = () => {
    if (audioState.playing) {
      roarCafeAudio.stop();
    } else {
      roarCafeAudio.start();
    }
  };

  const [linkCopied, setLinkCopied] = useState(false);

  const shareMeta = useMemo(() => {
    if (!article) return null;
    const title = lang === 'vi' ? article.title_vi : article.title_en;
    const excerpt = lang === 'vi' ? article.excerpt_vi : article.excerpt_en;
    const url = buildCanonicalShareUrl(localePath(`/journal/${article.slug}`));
    const fbHref = buildFacebookShareHref({
      url,
      title,
      text: `${title} — ${excerpt}`,
      hashtags: ['ROARCOFFEE', 'CaPheVietNam', 'ROARJournal'],
    });
    const xHref = `https://twitter.com/intent/tweet?${new URLSearchParams({
      text: `${title} — ROAR COFFEE® Journal`,
      url,
      hashtags: 'ROARCOFFEE,VietnameseCoffee',
    }).toString()}`;
    const linkedinHref = `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({
      url,
    }).toString()}`;
    const telegramHref = `https://t.me/share/url?${new URLSearchParams({
      url,
      text: `${title} — ROAR COFFEE®`,
    }).toString()}`;
    return { title, excerpt, url, fbHref, xHref, linkedinHref, telegramHref };
  }, [article, lang, localePath]);

  const handleCopyArticleLink = async (forZalo = false) => {
    if (!shareMeta) return;
    const payload = forZalo ? `${shareMeta.title}\n${shareMeta.url}` : shareMeta.url;
    const ok = await copyShareText(payload);
    if (ok) {
      setLinkCopied(true);
      showToast(
        forZalo
          ? t('Đã sao chép tiêu đề & link — dán ngay lên Zalo để chia sẻ!', 'Copied title & link — paste directly into Zalo!')
          : t('Đã sao chép liên kết bài viết!', 'Article link copied!')
      );
      window.setTimeout(() => setLinkCopied(false), 2200);
    }
  };

  const handleNativeArticleShare = async () => {
    if (!shareMeta) return;
    if (canUseNativeShare()) {
      try {
        await navigator.share({
          title: `${shareMeta.title} | ROAR COFFEE®`,
          text: shareMeta.excerpt,
          url: shareMeta.url,
        });
        return;
      } catch {
        // user dismissed or unsupported -> fall back to copy
      }
    }
    await handleCopyArticleLink(false);
  };

  const nodeMeta = useMemo(() => getNodeBySlug(article?.slug), [article?.slug]);
  const pillarMeta = useMemo(
    () => (nodeMeta ? JOURNAL_PILLARS.find((p) => p.id === nodeMeta.pillarId) : undefined),
    [nodeMeta]
  );

  useEffect(() => {
    if (!article) return;
    const titleText = lang === 'vi' ? article.title_vi : article.title_en;
    const excerptText = lang === 'vi' ? article.excerpt_vi : article.excerpt_en;
    const pathname = window.location.pathname;
    const imgUrl = resolveMediaUrl(article.image_key);
    const fullImg = imgUrl.startsWith('http') ? imgUrl : `${window.location.origin}${imgUrl}`;

    updateCustomSeoHead({
      title: `${nodeMeta ? `${nodeMeta.code}: ` : ''}${titleText} | ROAR COFFEE®`,
      description: excerptText,
      pathname,
      type: 'article',
      imageUrl: fullImg,
    });

    const galleryUrls = Array.isArray(article.gallery)
      ? article.gallery
          .map((g: any) => (g?.imageKey ? resolveMediaUrl(g.imageKey) : ''))
          .filter(Boolean)
          .map((u: string) => (u.startsWith('http') ? u : `${window.location.origin}${u}`))
      : [];

    upsertJsonLd('roar-article-ld', {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: titleText,
      description: excerptText,
      image: Array.from(new Set([fullImg, ...galleryUrls])),
      author: { '@type': 'Organization', name: article.author || 'ROAR COFFEE®' },
      publisher: {
        '@type': 'Organization',
        name: 'ROAR COFFEE®',
        logo: { '@type': 'ImageObject', url: `${window.location.origin}/roar-icon-512.png` },
      },
      datePublished: article.published_at || '2026-01-01',
      dateModified: article.updated_at || article.published_at || '2026-01-01',
      mainEntityOfPage: window.location.href,
    });

    upsertJsonLd('roar-article-faq-ld', {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name:
            lang === 'vi'
              ? `Làm sao chọn đúng dòng cà phê ROAR theo hướng dẫn "${titleText}"?`
              : `How do I choose the right ROAR coffee based on "${titleText}"?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text:
              lang === 'vi'
                ? 'Bạn có thể dùng Trắc Nghiệm Gu Cà Phê 30 giây tại /tim-gu-ca-phe hoặc chọn cỡ xay pha Phin / Espresso trực tiếp khi đặt hàng. Toàn bộ cà phê ROAR rang mộc 100% không tẩm bơ đậu nành, rang mới trong 48h.'
                : 'Take our 30-second Coffee Taste Quiz at /tim-gu-ca-phe or select Phin/Espresso grind directly at checkout. All ROAR coffees are 100% pure-roasted within 48 hours with zero additives.',
          },
        },
        {
          '@type': 'Question',
          name:
            lang === 'vi'
              ? 'Cà phê rang mộc ROAR có hỗ trợ đổi gu và giao nhanh toàn quốc không?'
              : 'Does ROAR offer taste exchange and fast nationwide shipping?',
          acceptedAnswer: {
            '@type': 'Answer',
            text:
              lang === 'vi'
                ? 'Có. ROAR áp dụng bảo hành Đổi Gu Miễn Phí trong 7 ngày, Freeship toàn quốc và giao nhanh 2h–24h tại TP.HCM, 2–3 ngày tại Hà Nội.'
                : 'Yes. ROAR includes a 7-day Free Taste Exchange, nationwide free shipping thresholds, and 2–24h express delivery in HCMC.',
          },
        },
      ],
    });

    setCustomBreadcrumb([
      { labelVi: 'Tạp chí Cà phê', labelEn: 'Coffee Journal', to: '/journal' },
      {
        labelVi: localizeJournalCategory(article.category, 'vi'),
        labelEn: localizeJournalCategory(article.category, 'en'),
        to: `/journal?category=${encodeURIComponent(article.category)}`,
      },
      { labelVi: article.title_vi, labelEn: article.title_en },
    ]);

    return () => {
      setCustomBreadcrumb(null);
      upsertJsonLd('roar-article-ld', null);
      upsertJsonLd('roar-article-faq-ld', null);
    };
  }, [article, lang, nodeMeta, setCustomBreadcrumb]);

  const parsedContent = useMemo(
    () => parseRichArticleBody(article ? (lang === 'vi' ? article.content_vi : article.content_en) : '', localePath),
    [article, lang, localePath]
  );

  const enrichment = useMemo(
    () => (nodeMeta ? getArticleEnrichment(nodeMeta, article?.image_key) : null),
    [nodeMeta, article?.image_key]
  );

  const relatedCoffeeProducts = useMemo(() => {
    if (!nodeMeta?.relatedProductSlugs?.length || !allProducts.length) return [];
    const bySlug = new Map(allProducts.map((p) => [p.slug, p]));
    return nodeMeta.relatedProductSlugs
      .map((s) => bySlug.get(s))
      .filter((p): p is Product => Boolean(p && p.status !== 'draft'));
  }, [nodeMeta, allProducts]);

  const mappedRelatedArticles = useMemo(() => {
    const out: any[] = [];
    const seen = new Set<string>([article?.slug || '']);
    if (nodeMeta?.relatedCodes?.length) {
      for (const code of nodeMeta.relatedCodes) {
        const target = getNodeByCode(code);
        if (!target?.slug || seen.has(target.slug)) continue;
        const found = allArticles.find((a) => a.slug === target.slug);
        if (found) {
          seen.add(found.slug);
          out.push(found);
        }
      }
    }
    for (const r of related) {
      if (!seen.has(r.slug)) {
        seen.add(r.slug);
        out.push(r);
      }
    }
    return out.slice(0, 4);
  }, [nodeMeta, allArticles, related, article?.slug]);

  const pillarSiblingNodes = useMemo(
    () => (nodeMeta ? JOURNAL_CURRICULUM_B001_B050.filter((n) => n.pillarId === nodeMeta.pillarId) : []),
    [nodeMeta]
  );

  const nextArticleNode = useMemo(() => {
    if (!nodeMeta?.nextCode) return null;
    const candidate = getNodeByCode(nodeMeta.nextCode);
    if (!candidate?.slug) return null;
    const found = allArticles.find((a) => a.slug === candidate.slug);
    return found ? { ...candidate, article: found } : null;
  }, [nodeMeta, allArticles]);

  const podcastNextArticle = useMemo(() => {
    if (nextArticleNode?.article) return nextArticleNode.article;
    if (!article?.slug || allArticles.length < 2) return null;
    const idx = allArticles.findIndex((a) => a.slug === article.slug);
    if (idx < 0) return allArticles[0] || null;
    return allArticles[(idx + 1) % allArticles.length] || null;
  }, [nextArticleNode, article?.slug, allArticles]);

  const autoPlayAudio = articleSearchParams.get('autoplayAudio') === '1';

  if (!article) {
    return (
      <div className="max-w-[820px] mx-auto px-6 py-20 text-center text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70">
        {t('Đang tải bài viết...', 'Loading article...')}
      </div>
    );
  }

  const glossaryItems = lang === 'vi' ? nodeMeta?.glossaryVi : nodeMeta?.glossaryEn;

  const effectiveVisualFigures: JournalFigure[] =
    Array.isArray(article.gallery) && article.gallery.length > 0
      ? article.gallery.filter((fig: any) => fig && typeof fig.imageKey === 'string' && isSafeImageSrc(fig.imageKey))
      : enrichment?.visualFigures || [];

  const effectiveChartType: JournalChartType | null =
    article.chart_type === 'none'
      ? null
      : (article.chart_type as JournalChartType) || enrichment?.chartType || null;

  const readingBodySizeClass =
    fontScale === 'xlarge'
      ? '[&_p]:text-lg [&_li]:text-lg [&_p]:leading-8 [&_li]:leading-8'
      : fontScale === 'large'
      ? '[&_p]:text-[17px] [&_li]:text-[17px] [&_p]:leading-[1.8] [&_li]:leading-[1.8]'
      : '';

  return (
    <>
      {/* Top Scroll Reading Progress Hairline */}
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-40 h-[2.5px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-[#00552B] dark:bg-[#C6A667] origin-left transition-transform duration-75"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      <article className="max-w-[920px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={localePath('/journal')} className="inline-flex items-center gap-1.5 text-xs text-[#00552B] dark:text-[#C6A667] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> {t('Quay lại Tạp Chí Cà Phê', 'Back to Coffee Journal')}
        </Link>
        <Link
          to={localePath(`/journal?category=${encodeURIComponent(article.category)}`)}
          className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
        >
          {t('Chuyên mục:', 'Topic:')} {localizeJournalCategory(article.category, lang)} →
        </Link>
      </div>

      {/* Article Header */}
      <header className="space-y-3">
        <div className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60 flex flex-wrap items-center gap-2">
          {nodeMeta && (
            <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#00552B] text-white text-[11px]">
              {nodeMeta.code}
            </span>
          )}
          {pillarMeta && (
            <>
              <span className="font-medium text-[#00552B] dark:text-[#C6A667]">
                {lang === 'vi' ? pillarMeta.nameVi : pillarMeta.nameEn}
              </span>
              <span>·</span>
            </>
          )}
          <span>{article.author}</span>
          <span>·</span>
          <span>
            {article.read_minutes} {t('phút đọc', 'min read')}
          </span>
          {article.published_at && (
            <>
              <span>·</span>
              <span className="font-mono">{String(article.published_at).slice(0, 10)}</span>
            </>
          )}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#202020] dark:text-[#F1EFEA] leading-tight">
          {lang === 'vi' ? article.title_vi : article.title_en}
        </h1>
        <p className="text-base text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
          {lang === 'vi' ? article.excerpt_vi : article.excerpt_en}
        </p>

        {/* Dân Trí-style Editorial Audio Reader Bar with Podcast Auto-Next & Sleep Timer */}
        <ArticleAudioReader
          articleId={article.slug}
          title={lang === 'vi' ? article.title_vi : article.title_en}
          excerpt={lang === 'vi' ? article.excerpt_vi : article.excerpt_en}
          content={lang === 'vi' ? article.content_vi : article.content_en}
          lang={lang}
          readMinutes={article.read_minutes}
          nextArticleTitle={
            podcastNextArticle
              ? lang === 'vi'
                ? podcastNextArticle.title_vi
                : podcastNextArticle.title_en
              : undefined
          }
          onAutoNext={
            podcastNextArticle
              ? () => navigate(localePath(`/journal/${podcastNextArticle.slug}?autoplayAudio=1`))
              : undefined
          }
          autoPlayOnMount={autoPlayAudio}
        />

        {/* Chill Reading Studio Controls */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#202020]/10 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleChillAudio}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                audioState.playing
                  ? 'bg-[#C6A667] text-[#111111]'
                  : 'bg-[#00552B] text-white hover:bg-[#003D25]'
              }`}
            >
              {audioState.playing ? <Pause className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
              <span>
                {audioState.playing
                  ? t('Đang phát nhạc Chill', 'Chill Lo-Fi Playing')
                  : t('Bật nhạc Chill khi đọc', 'Play Reading Lo-Fi')}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setWarmPaper((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                warmPaper
                  ? 'bg-[#F4EAD5] border-[#C6A667] text-[#3B2A1A]'
                  : 'bg-white dark:bg-[#16221C] border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{t('Giấy ấm', 'Warm Paper')}</span>
            </button>

            <div className="inline-flex items-center rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setFontScale((s) => (s === 'xlarge' ? 'large' : 'normal'))}
                disabled={fontScale === 'normal'}
                className="px-2.5 py-1.5 font-mono hover:bg-[#F8F5EF] dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer"
                title={t('Giảm cỡ chữ', 'Decrease font size')}
              >
                A-
              </button>
              <span className="px-1.5 text-[10px] text-[#202020]/50 dark:text-[#F1EFEA]/50 border-x border-[#202020]/10 dark:border-white/10">
                <Type className="w-3 h-3" />
              </span>
              <button
                type="button"
                onClick={() => setFontScale((s) => (s === 'normal' ? 'large' : 'xlarge'))}
                disabled={fontScale === 'xlarge'}
                className="px-2.5 py-1.5 font-mono hover:bg-[#F8F5EF] dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer"
                title={t('Tăng cỡ chữ', 'Increase font size')}
              >
                A+
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleBookmark}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                isBookmarked
                  ? 'bg-[#C6A667]/20 border-[#C6A667] text-[#7A5B1F] dark:text-[#C6A667]'
                  : 'bg-white dark:bg-[#16221C] border-[#202020]/15 dark:border-white/15 text-[#202020]/80 dark:text-[#F1EFEA]/80'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
              <span>{isBookmarked ? t('Đã lưu', 'Saved') : t('Lưu bài', 'Save')}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleReadStamp}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                isReadStamped
                  ? 'bg-[#00552B]/12 border-[#00552B] text-[#00552B] dark:bg-[#00552B]/30 dark:border-[#C6A667] dark:text-[#C6A667]'
                  : 'bg-white dark:bg-[#16221C] border-[#202020]/15 dark:border-white/15 text-[#202020]/75 dark:text-[#F1EFEA]/75'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isReadStamped ? t('Đã đóng dấu đọc', 'Stamped Read') : t('Đánh dấu đã đọc', 'Mark Read')}</span>
            </button>
          </div>
        </div>

        {/* Social Share Bar */}
        {shareMeta && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2.5 border-t border-[#202020]/8 dark:border-white/8">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">
              <Share2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Chia sẻ bài viết:', 'Share article:')}</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <a
                href={shareMeta.fbHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-[#1877F2]/10 hover:bg-[#1877F2] text-[#1877F2] hover:text-white border border-[#1877F2]/25 text-xs font-semibold transition-colors"
              >
                Facebook
              </a>
              <button
                type="button"
                onClick={() => handleCopyArticleLink(true)}
                className="px-2.5 py-1.5 rounded-lg bg-[#0068FF]/10 hover:bg-[#0068FF] text-[#0068FF] hover:text-white border border-[#0068FF]/25 text-xs font-semibold transition-colors cursor-pointer"
              >
                Zalo
              </button>
              <a
                href={shareMeta.xHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-[#202020]/8 dark:bg-white/10 hover:bg-[#202020] dark:hover:bg-white text-[#202020] dark:text-[#F1EFEA] hover:text-white dark:hover:text-[#111111] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold transition-colors"
              >
                X
              </a>
              <a
                href={shareMeta.linkedinHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-[#0A66C2]/10 hover:bg-[#0A66C2] text-[#0A66C2] hover:text-white border border-[#0A66C2]/25 text-xs font-semibold transition-colors"
              >
                LinkedIn
              </a>
              <a
                href={shareMeta.telegramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-[#229ED9]/10 hover:bg-[#229ED9] text-[#229ED9] hover:text-white border border-[#229ED9]/25 text-xs font-semibold transition-colors"
              >
                Telegram
              </a>
              <button
                type="button"
                onClick={() => handleCopyArticleLink(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#16221C] hover:border-[#00552B] dark:hover:border-[#C6A667] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 transition-colors cursor-pointer"
              >
                {linkCopied ? <Check className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{linkCopied ? t('Đã chép link', 'Copied') : t('Sao chép link', 'Copy Link')}</span>
              </button>
              {canUseNativeShare() && (
                <button
                  type="button"
                  onClick={handleNativeArticleShare}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t('Chia sẻ nhanh', 'Share')}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Editorial Visual (Fig. 1) */}
      <figure className="max-w-xl mx-auto space-y-2">
        <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10">
          <MediaImage
            imageKey={article.image_key}
            alt={lang === 'vi' ? article.title_vi : article.title_en}
            className="w-full h-full object-cover"
          />
        </div>
        <figcaption className="text-center text-xs italic text-[#202020]/60 dark:text-[#F1EFEA]/60">
          Fig. 1 — {lang === 'vi' ? article.title_vi : article.title_en} · ROAR Coffee Journal
        </figcaption>
      </figure>

      {/* Interactive Table of Contents + Quick Contextual Links */}
      {parsedContent.headings.length >= 2 && (
        <nav
          aria-label={t('Mục lục bài viết', 'Table of contents')}
          className="rounded-xl bg-[#F8F5EF] dark:bg-[#121D17] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-2.5"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
            <ListTree className="w-4 h-4" />
            <span>{t('Mục lục nội dung', 'Table of Contents')}</span>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
            {parsedContent.headings.map((h) => (
              <li key={h.id}>
                <a
                  href={`#${h.id}`}
                  className="text-[#202020]/80 dark:text-[#F1EFEA]/80 hover:text-[#00552B] dark:hover:text-[#C6A667] hover:underline inline-flex items-center gap-1"
                >
                  <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />
                  <span>{h.text}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {nodeMeta && ((nodeMeta.quickLinks?.length || 0) > 0 || (nodeMeta.relatedCodes?.length || 0) > 0 || relatedCoffeeProducts.length > 0) && (
        <aside
          aria-label={t('Liên kết nhanh và gợi ý trong bài', 'Quick links and suggestions')}
          className="rounded-xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <Link2 className="w-4 h-4" />
              <span>{t('Liên kết nhanh & Gợi ý khám phá', 'Quick Links & Exploration Suggestions')}</span>
            </div>
            {relatedCoffeeProducts.length > 0 && (
              <a
                href="#related-coffee"
                className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
              >
                {t('Xem sản phẩm phù hợp ↓', 'Jump to Matching Lots ↓')}
              </a>
            )}
          </div>

          {nodeMeta.quickLinks && nodeMeta.quickLinks.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {nodeMeta.quickLinks.map((ql) => {
                const QuickIcon =
                  ql.kind === 'origin'
                    ? MapPin
                    : ql.kind === 'personality'
                      ? Users
                      : ql.kind === 'journal'
                        ? BookOpen
                        : ShoppingBag;
                return (
                  <Link
                    key={`${ql.to}-${ql.labelEn}`}
                    to={localePath(ql.to)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/12 dark:border-white/12 hover:border-[#00552B] dark:hover:border-[#C6A667] text-xs font-medium text-[#202020] dark:text-[#F1EFEA] transition-colors"
                  >
                    <QuickIcon className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span>{lang === 'vi' ? ql.labelVi : ql.labelEn}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {nodeMeta.relatedCodes.length > 0 && (
            <div className="pt-2 border-t border-[#202020]/8 dark:border-white/10 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60 font-medium">
                {t('Đọc nối tiếp:', 'Cross-references:')}
              </span>
              {nodeMeta.relatedCodes.map((code) => {
                const target = getNodeByCode(code);
                if (!target) return null;
                return (
                  <Link
                    key={code}
                    to={localePath(`/journal/${target.slug}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#00552B]/8 dark:bg-[#00552B]/25 text-[#00552B] dark:text-[#C6A667] hover:underline font-medium"
                  >
                    <span className="font-mono font-bold">{target.code}</span>
                    <span>·</span>
                    <span className="line-clamp-1 max-w-[240px]">
                      {lang === 'vi' ? target.titleVi : target.titleEn}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </aside>
      )}

      {/* Main Article Body + Interleaved Visual Figures, Interactive Chart & Process Flowchart */}
      <div
        className={`rounded-2xl border p-6 sm:p-10 space-y-6 transition-colors ${readingBodySizeClass} ${
          warmPaper
            ? 'bg-[#FBF5E6] dark:bg-[#1B1811] border-[#C6A667]/40 text-[#2C2014] dark:text-[#F2E9D8]'
            : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
        }`}
      >
        {/* Opening Sections (1-2) */}
        {parsedContent.sections.slice(0, 2).map((sec, sIdx) => (
          <div key={`sec-top-${sIdx}`} className="space-y-5">
            {sec}
          </div>
        ))}

        {/* Curated or CMS-Managed Visual Figures (Fig. 2 - Fig. 3) */}
        {effectiveVisualFigures.slice(0, 2).length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
            {effectiveVisualFigures.slice(0, 2).map((fig, idx) => (
              <figure
                key={`fig-top-${idx}-${fig.imageKey}`}
                className="rounded-xl overflow-hidden border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/50 dark:bg-[#0E1512] flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <MediaImage
                    imageKey={fig.imageKey}
                    alt={lang === 'vi' ? fig.captionVi : fig.captionEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="p-3 text-xs italic text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                  Fig. {idx + 2} — {lang === 'vi' ? fig.captionVi : fig.captionEn}
                </figcaption>
              </figure>
            ))}
          </div>
        )}

        {/* Mid Section (3) */}
        {parsedContent.sections[2] && <div className="space-y-5">{parsedContent.sections[2]}</div>}

        {/* Dedicated Analytical Chart & Step-by-Step Process Flowchart */}
        {(effectiveChartType || (enrichment && nodeMeta)) && (
          <div className="space-y-4">
            {effectiveChartType && <JournalCharts chartType={effectiveChartType} lang={lang} />}
            {enrichment && nodeMeta && (
              <JournalFlowchart flowchart={enrichment.flowchart} articleCode={nodeMeta.code} lang={lang} />
            )}
          </div>
        )}

        {/* Remaining Sections (4+) */}
        {parsedContent.sections.slice(3).map((sec, sIdx) => (
          <div key={`sec-rest-${sIdx}`} className="space-y-5">
            {sec}
          </div>
        ))}

        {/* Supporting Visual Figures Gallery (Fig. 4 - Fig. 6+) */}
        {effectiveVisualFigures.slice(2).length > 0 && (
          <div
            className={`grid grid-cols-1 ${
              effectiveVisualFigures.slice(2).length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            } gap-4 pt-2`}
          >
            {effectiveVisualFigures.slice(2).map((fig, idx) => (
              <figure
                key={`fig-bot-${idx}-${fig.imageKey}`}
                className="rounded-xl overflow-hidden border border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF]/50 dark:bg-[#0E1512] flex flex-col"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512]">
                  <MediaImage
                    imageKey={fig.imageKey}
                    alt={lang === 'vi' ? fig.captionVi : fig.captionEn}
                    className="w-full h-full object-cover"
                  />
                </div>
                <figcaption className="p-3 text-xs italic text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
                  Fig. {idx + 4} — {lang === 'vi' ? fig.captionVi : fig.captionEn}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Engagement Suite: 1-Click Recipe Kit, 3-Question Quiz (+15 pts), Reactions, Quote Card & Comments */}
      <JournalEngagementSuite
        slug={article.slug}
        code={nodeMeta?.code}
        pillarId={nodeMeta?.pillarId}
        titleVi={article.title_vi}
        titleEn={article.title_en}
        excerptVi={article.excerpt_vi}
        excerptEn={article.excerpt_en}
        contentVi={article.content_vi}
        contentEn={article.content_en}
        products={allProducts}
      />

      {/* Bottom Social Share Callout */}
      {shareMeta && (
        <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5" />
              <span>{t('Lan tỏa tri thức cà phê Việt', 'Share Vietnamese Coffee Knowledge')}</span>
            </p>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
              {t(
                'Thấy bài viết hữu ích? Gửi tặng bạn bè và cộng đồng yêu cà phê chỉ với 1 chạm.',
                'Found this guide helpful? Share it with fellow coffee lovers in one tap.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={shareMeta.fbHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg bg-[#1877F2] hover:bg-[#1465CC] text-white text-xs font-semibold transition-colors"
            >
              Facebook
            </a>
            <button
              type="button"
              onClick={() => handleCopyArticleLink(true)}
              className="px-3 py-2 rounded-lg bg-[#0068FF] hover:bg-[#0055CC] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              Zalo
            </button>
            <a
              href={shareMeta.xHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg bg-[#202020] dark:bg-white text-white dark:text-[#111111] hover:opacity-90 text-xs font-semibold transition-opacity"
            >
              X
            </a>
            <a
              href={shareMeta.linkedinHref}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-lg bg-[#0A66C2] hover:bg-[#08539E] text-white text-xs font-semibold transition-colors"
            >
              LinkedIn
            </a>
            <button
              type="button"
              onClick={() => handleCopyArticleLink(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 dark:hover:bg-[#C6A667]/10 text-xs font-semibold cursor-pointer transition-colors"
            >
              {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{linkCopied ? t('Đã sao chép', 'Copied') : t('Copy Link', 'Copy Link')}</span>
            </button>
          </div>
        </section>
      )}

      {/* Verified Scientific & Institutional Evidence */}
      {enrichment && enrichment.evidenceItems.length > 0 && (
        <section className="rounded-2xl bg-[#F8F5EF]/80 dark:bg-[#121D17] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              <FileCheck2 className="w-4 h-4" />
              <span>{t('Dẫn chứng khoa học & Tiêu chuẩn tham chiếu', 'Scientific Evidence & Reference Standards')}</span>
            </div>
            <span className="text-[11px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55 tabular-nums">
              {enrichment.evidenceItems.length} {t('nguồn xác thực', 'verified citations')}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {enrichment.evidenceItems.map((ev, idx) => (
              <div
                key={`${ev.source}-${idx}`}
                className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 space-y-1.5"
              >
                <p className="text-[11px] font-mono font-semibold text-[#00552B] dark:text-[#C6A667]">
                  {ev.source} · {ev.standardOrYear}
                </p>
                <p className="text-xs sm:text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed">
                  {lang === 'vi' ? ev.findingVi : ev.findingEn}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Practical Takeaways & Action Checklist */}
      {nodeMeta && ((lang === 'vi' ? nodeMeta.actionTipsVi : nodeMeta.actionTipsEn)?.length || 0) > 0 && (
        <section className="rounded-2xl bg-[#F8F5EF] dark:bg-[#121D17] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
            <Lightbulb className="w-4 h-4" />
            <span>{t('Gợi ý thực hành & Điểm cốt lõi', 'Key Takeaways & Practical Suggestions')}</span>
          </div>
          <ul className="space-y-2.5">
            {(lang === 'vi' ? nodeMeta.actionTipsVi : nodeMeta.actionTipsEn)?.map((tip, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-sm text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Contextual Product Discovery: "Khám phá cà phê liên quan / Explore Related Coffee" */}
      {relatedCoffeeProducts.length > 0 && (
        <section
          id="related-coffee"
          className="rounded-2xl bg-[#F8F5EF] dark:bg-[#121D17] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 sm:p-7 space-y-4 scroll-mt-24"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('Khám phá cà phê liên quan', 'Explore Related Coffee')}</span>
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Kết Nối Kiến Thức Với Sản Phẩm Thực Tế', 'Discover Matching ROAR Lots')}
              </h2>
              {nodeMeta && (nodeMeta.recommendationReasonVi || nodeMeta.recommendationReasonEn) && (
                <p className="text-xs sm:text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 max-w-2xl">
                  {lang === 'vi' ? nodeMeta.recommendationReasonVi : nodeMeta.recommendationReasonEn}
                </p>
              )}
            </div>
            <Link
              to={localePath('/shop')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
            >
              {t('Chọn cà phê phù hợp →', 'Find Your Coffee →')}
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {relatedCoffeeProducts.map((p) => {
              const firstVariant = p.variants?.[0];
              const isKg = p.category === 'roasted_beans';
              const isGreen = p.category === 'green_bean';
              const canPurchase = p.status === 'active' && !isGreen;
              return (
                <div
                  key={p.id}
                  className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <Link to={localePath(`/product/${p.slug}`)} className="aspect-[4/3] block overflow-hidden bg-[#F8F5EF] dark:bg-[#0E1512]">
                      <MediaImage
                        imageKey={p.image_key}
                        alt={lang === 'vi' ? p.name_vi : p.name_en}
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    <div className="p-4 space-y-1.5">
                      <span className="text-[10px] font-mono font-semibold text-[#00552B] dark:text-[#C6A667]">
                        {p.sku} · {p.processing_method || p.coffee_type}
                      </span>
                      <Link to={localePath(`/product/${p.slug}`)} className="block group">
                        <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] group-hover:text-[#00552B] dark:group-hover:text-[#C6A667] line-clamp-1">
                          {lang === 'vi' ? p.name_vi : p.name_en}
                        </h3>
                      </Link>
                      <p className="text-[11px] text-[#202020]/65 dark:text-[#F1EFEA]/65 line-clamp-2">
                        {lang === 'vi' ? p.subtitle_vi : p.subtitle_en}
                      </p>
                      {p.brewing_methods?.length > 0 && (
                        <p className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">
                          {p.brewing_methods.slice(0, 3).map((m) => localizeBrewingMethod(m, lang)).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="px-4 pb-4 pt-2 border-t border-[#202020]/8 dark:border-white/10 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                      {p.status === 'active'
                        ? `${formatPrice(firstVariant?.priceVnd || p.price_vnd, firstVariant?.priceUsd || p.price_usd)}${isKg || isGreen ? '/kg' : ''}`
                        : t('B2B Báo giá', 'On Request')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Link
                        to={localePath(`/product/${p.slug}`)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[11px] font-semibold text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] whitespace-nowrap"
                      >
                        {t('Chi tiết', 'Details')}
                      </Link>
                      {canPurchase && (
                        <button
                          type="button"
                          onClick={() => {
                            addToCart({
                              productId: p.id,
                              slug: p.slug,
                              sku: p.sku,
                              nameVi: p.name_vi,
                              nameEn: p.name_en,
                              variantLabel: firstVariant?.label || p.packaging_options?.[0] || 'Standard',
                              unitPriceVnd: firstVariant?.priceVnd || p.price_vnd,
                              unitPriceUsd: firstVariant?.priceUsd || p.price_usd,
                              quantity: 1,
                              imageKey: p.image_key,
                              unit: isKg ? 'kg' : 'unit',
                              pricingTiers: isKg ? p.pricing_tiers : undefined,
                            });
                            showToast(t('Đã thêm vào giỏ hàng', 'Added to cart'));
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          <span>{t('Thêm', 'Add')}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Glossary & Verified References */}
      {((glossaryItems && glossaryItems.length > 0) || (nodeMeta?.references && nodeMeta.references.length > 0)) && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {glossaryItems && glossaryItems.length > 0 && (
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Thuật ngữ chuyên ngành', 'Key Coffee Glossary')}
              </h3>
              <dl className="space-y-2 text-xs">
                {glossaryItems.map((g) => (
                  <div key={g.term} className="space-y-0.5">
                    <dt className="font-bold text-[#00552B] dark:text-[#C6A667]">{g.term}</dt>
                    <dd className="text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">{g.def}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {nodeMeta?.references && nodeMeta.references.length > 0 && (
            <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                {t('Nguồn tham khảo khoa học & tổ chức', 'Scientific & Industry References')}
              </h3>
              <ul className="space-y-1.5 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75 list-disc pl-4">
                {nodeMeta.references.map((ref) => (
                  <li key={ref}>{ref}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Next in Learning Path */}
      {nextArticleNode && (
        <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#00552B]/25 border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              {t('Bài tiếp theo trong hành trình', 'Next in Learning Path')} · {nextArticleNode.code}
            </span>
            <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
              {lang === 'vi' ? nextArticleNode.article.title_vi : nextArticleNode.article.title_en}
            </h3>
          </div>
          <Link
            to={localePath(`/journal/${nextArticleNode.article.slug}`)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <span>{t('Đọc bài tiếp theo', 'Read Next Guide')}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* Same-Pillar Syllabus Navigation */}
      {pillarMeta && pillarSiblingNodes.length > 1 && (
        <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
                {t('Chuyên đề', 'Pillar')} {pillarMeta.id} · {pillarMeta.codeRange}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
                {lang === 'vi' ? pillarMeta.nameVi : pillarMeta.nameEn}
              </h2>
            </div>
            <Link
              to={localePath('/journal')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
            >
              {t('Toàn bộ lộ trình B001–B050 →', 'Full B001–B050 Curriculum →')}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {pillarSiblingNodes.map((sib) => {
              const isCurrent = sib.slug === article.slug;
              return (
                <Link
                  key={sib.code}
                  to={localePath(`/journal/${sib.slug}`)}
                  className={`rounded-xl px-3.5 py-2.5 border text-xs flex items-center justify-between gap-2 transition-colors ${
                    isCurrent
                      ? 'bg-[#00552B] border-[#00552B] text-white font-semibold'
                      : 'bg-[#F8F5EF]/70 dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 text-[#202020]/85 dark:text-[#F1EFEA]/85 hover:border-[#00552B]/50 dark:hover:border-[#C6A667]/50'
                  }`}
                >
                  <span className="truncate">
                    <span className={`font-mono font-bold mr-1.5 ${isCurrent ? 'text-[#C6A667]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                      {sib.code}
                    </span>
                    {lang === 'vi' ? sib.titleVi : sib.titleEn}
                  </span>
                  {!isCurrent && <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />}
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Automatic SEO Topic Cluster Internal Linking Hub */}
      <SeoTopicClusterWidget topicHint={`${article.title_vi} ${article.category} ${article.slug}`} />

      {/* Related Articles */}
      {mappedRelatedArticles.length > 0 && (
        <section className="pt-6 border-t border-[#202020]/10 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold dark:text-[#F1EFEA]">{t('Bài viết liên quan', 'Related Articles')}</h2>
            <Link
              to={localePath(`/journal?category=${encodeURIComponent(article.category)}`)}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
            >
              {t('Xem tất cả cùng chuyên mục →', 'All in this topic →')}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {mappedRelatedArticles.map((r) => {
              const rNode = getNodeBySlug(r.slug);
              return (
                <Link
                  key={r.id}
                  to={localePath(`/journal/${r.slug}`)}
                  className="bg-white dark:bg-[#16221C] p-4 rounded-xl border border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]/40 dark:hover:border-[#C6A667]/40 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {rNode && <span className="font-mono">{rNode.code} ·</span>}
                      <span>{localizeJournalCategory(r.category, lang)}</span>
                    </div>
                    <h3 className="text-sm font-bold mt-1.5 dark:text-[#F1EFEA] leading-snug">
                      {lang === 'vi' ? r.title_vi : r.title_en}
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 mt-3">
                    {r.read_minutes} {t('phút đọc', 'min read')}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </article>
    </>
  );
};
