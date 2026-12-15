import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  Clock,
  Coffee,
  Copy,
  Download,
  Eye,
  EyeOff,
  Flag,
  Gift,
  Heart,
  Lock,
  Plus,
  Share2,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AdaptiveLogo } from '../components/AdaptiveLogo';
import { MediaImage } from '../components/MediaImage';
import { WaxSealBadge } from '../components/gift/WaxSealBadge';
import { CoffeeRecipientAddressClaimCard } from '../components/gift/RoarGiftPhase34Panels';
import {
  BudgetGiftRecipientClaimCard,
  SubscriptionGiftActivateCard,
} from '../components/gift/RoarGiftPhase5Panels';
import {
  playGiftUnsealChime,
  renderGiftCardImage,
  triggerFileDownload,
} from '../components/gift/giftExportUtils';
import { type Product, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import {
  loadWaxSealGiftCard,
  markWaxSealGiftClaimed,
} from '../lib/growthCloudService';
import { lookupLocalStaticGiftCard, verifyLocalStaticGiftPin } from '../lib/staticGiftRuntime';
import {
  getOccasionByCode,
  getPersonalityById,
  getTemplateByCode,
  type GiftCardV2Record,
} from '../lib/roarGiftCatalog';

interface GiftProductItem {
  id: number;
  slug: string;
  sku: string;
  name_vi: string;
  name_en: string;
  subtitle_vi: string;
  subtitle_en: string;
  price_vnd: number;
  price_usd: number;
  image_key: string;
  stock_qty?: number;
  status?: string;
  variants: Array<{ label?: string; label_vi?: string; priceVnd?: number; price_vnd?: number; priceUsd?: number; price_usd?: number }>;
}

interface HydratedGiftV2 extends GiftCardV2Record {
  revealSenderName?: string;
  products: GiftProductItem[];
}

function getSafeVideoEmbedUrl(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      let id = u.searchParams.get('v') || '';
      if (!id && u.pathname.startsWith('/shorts/')) id = u.pathname.split('/')[2] || '';
      if (!id && u.pathname.startsWith('/embed/')) id = u.pathname.split('/')[2] || '';
      if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const match = u.pathname.match(/\/(\d{5,15})/);
      if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}`;
    }
  } catch {
    return null;
  }
  return null;
}

function toGiftProductItem(p: Product): GiftProductItem {
  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name_vi: p.name_vi,
    name_en: p.name_en,
    subtitle_vi: p.subtitle_vi || '',
    subtitle_en: p.subtitle_en || '',
    price_vnd: p.price_vnd,
    price_usd: p.price_usd,
    image_key: p.image_key,
    stock_qty: p.variants?.[0]?.stock ?? 10,
    status: p.status,
    variants: Array.isArray(p.variants) ? p.variants : [],
  };
}

const ScratchGoldFoilCard: React.FC<{
  voucherCode: string;
  voucherTitle?: string;
  isValid: boolean;
  invalidReason?: string;
  soundEnabled: boolean;
  reducedMotion: boolean;
  onRevealed: () => void;
  onCopy: () => void;
  copied: boolean;
}> = ({
  voucherCode,
  voucherTitle,
  isValid,
  invalidReason,
  soundEnabled,
  reducedMotion,
  onRevealed,
  onCopy,
  copied,
}) => {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef(0);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
    strokesRef.current = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#EBCE8D');
    grad.addColorStop(0.4, '#C6A667');
    grad.addColorStop(0.75, '#AA843B');
    grad.addColorStop(1, '#E5C67E');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    for (let y = 4; y < h; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#1E1608';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t('✦ CÀO NHŨ VÀNG NHẬN BẤT NGỜ ✦', '✦ SCRATCH GOLD FOIL TO REVEAL ✦'), w / 2, h / 2);
  }, [voucherCode, t]);

  const finishReveal = () => {
    if (revealed) return;
    setRevealed(true);
    if (soundEnabled) playGiftUnsealChime('chime_warm');
    onRevealed();
  };

  const scratchAt = (clientX: number, clientY: number) => {
    if (revealed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    strokesRef.current += 1;
    if (strokesRef.current % 8 === 0) {
      try {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let cleared = 0;
        const total = pixels.length / 4;
        for (let i = 3; i < pixels.length; i += 16) {
          if (pixels[i] === 0) cleared += 4;
        }
        if (cleared / total >= 0.4) finishReveal();
      } catch {
        if (strokesRef.current >= 24) finishReveal();
      }
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium opacity-80">
          {revealed
            ? isValid
              ? voucherTitle || t('Mã ưu đãi đã được xác thực phía máy chủ', 'Server-verified reward unlocked')
              : invalidReason === 'expired'
                ? t('Mã ưu đãi trên thiệp này đã hết hạn', 'This voucher has expired')
                : t('Mã ưu đãi không còn khả dụng', 'This voucher is no longer active')
            : t('Cào lớp nhũ vàng hoặc nhấn Mở nhanh để nhận bất ngờ', 'Scratch gold foil or use Quick Reveal')}
        </p>
        {!revealed && (
          <button
            type="button"
            onClick={finishReveal}
            className="text-xs font-semibold underline opacity-85 hover:opacity-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6A667] rounded px-1"
          >
            {t('Mở nhanh (Accessibility)', 'Quick Reveal')}
          </button>
        )}
      </div>

      <div className="relative w-full max-w-[340px] h-[68px] rounded-xl overflow-hidden border border-[#C6A667]/65 bg-black/25 select-none touch-none">
        <div className="absolute inset-0 flex items-center justify-between px-4">
          <span className={`text-lg sm:text-xl font-mono font-bold tracking-wider ${isValid ? 'text-[#E6CC93]' : 'text-white/50 line-through'}`}>
            {voucherCode}
          </span>
          {isValid && (
            <button
              type="button"
              onClick={onCopy}
              className="px-2.5 py-1.5 rounded-lg border border-white/25 hover:border-[#C6A667] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer text-white"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#7CE0A8]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t('Đã chép', 'Copied') : t('Chép', 'Copy')}</span>
            </button>
          )}
        </div>

        {!revealed && !reducedMotion && (
          <canvas
            ref={canvasRef}
            width={340}
            height={68}
            onPointerDown={(e) => {
              drawingRef.current = true;
              (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!drawingRef.current) return;
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              drawingRef.current = false;
            }}
            onPointerCancel={() => {
              drawingRef.current = false;
            }}
            className="absolute inset-0 w-full h-full cursor-crosshair"
          />
        )}

        {!revealed && reducedMotion && (
          <button
            type="button"
            onClick={finishReveal}
            className="absolute inset-0 w-full h-full bg-gradient-to-r from-[#D8B66E] to-[#B68E40] text-[#1D1508] text-xs font-bold tracking-wider uppercase cursor-pointer"
          >
            {t('Nhấn để mở lớp nhũ vàng', 'Tap to Reveal Gold Foil')}
          </button>
        )}
      </div>
    </div>
  );
};

export const GiftUnboxingPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { lang, t, localePath } = useI18n();
  const { apiFetch, addToCart, formatPrice, setPendingVoucherCode, showToast } = useStore();

  const effectiveToken = token || 'roar-reserve-gift-demo';
  const encodedQuery = searchParams.get('g');
  const coffeeClaimCode = searchParams.get('claim') || '';
  const budgetGiftCode = searchParams.get('budget') || '';
  const subGiftCode = searchParams.get('subgift') || '';

  const [gift, setGift] = useState<HydratedGiftV2 | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [stage, setStage] = useState<'sealed' | 'breaking' | 'opened'>('sealed');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const [pinInput, setPinInput] = useState('');
  const [showPinDigits, setShowPinDigits] = useState(false);
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const retailListRef = useRef<Product[]>([]);
  const [secretRevealed, setSecretRevealed] = useState(false);
  const [senderRevealed, setSenderRevealed] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [countdownMs, setCountdownMs] = useState<number>(0);
  const [claimed, setClaimed] = useState(false);
  const [copiedVoucher, setCopiedVoucher] = useState(false);
  const [savingKeepsake, setSavingKeepsake] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('inappropriate');
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [selectedVariantBySlug, setSelectedVariantBySlug] = useState<Record<string, number>>({});

  // Privacy: Always set noindex, nofollow on private gift card pages
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let meta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const prev = meta?.getAttribute('content') || null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');
    return () => {
      if (meta) {
        if (prev) meta.setAttribute('content', prev);
        else meta.remove();
      }
    };
  }, [effectiveToken]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    setStage('sealed');
    setClaimed(false);
    setSecretRevealed(false);
    setSenderRevealed(false);

    const loadAll = async () => {
      const [allProducts, v2Res] = await Promise.all([
        fetchProductsWithFallback().catch(() => [] as Product[]),
        apiFetch(`/api/gift/cards/${encodeURIComponent(effectiveToken)}`).catch(() => null),
      ]);
      if (!active) return;
      const retailList = allProducts.filter(
        (p) => p.status !== 'draft' && p.category !== 'green_bean' && !p.slug.startsWith('gift-voucher-')
      );
      retailListRef.current = retailList;

      if (v2Res && v2Res.status === 410) {
        setErrorMsg(t('Tấm thiệp này đã được người gửi thu hồi quyền truy cập.', 'This card was revoked by its sender.'));
        setGift(null);
        return;
      }

      if (v2Res && v2Res.ok) {
        const data = await v2Res.json().catch(() => null);
        if (data?.gift) {
          const g = data.gift as HydratedGiftV2;
          if ((!g.products || g.products.length === 0) && g.productSlugs?.length && !g.isPinLocked && !g.isTimeLocked) {
            g.products = g.productSlugs
              .map((s) => retailList.find((p) => p.slug === s))
              .filter((x): x is Product => Boolean(x))
              .map(toGiftProductItem);
          }
          setGift(g);
          if (g.claimedAt) setClaimed(true);
          return;
        }
      }

      // Local static V2 store fallback (handles cards created in static/offline fallback or across rapid dev restarts)
      const localV2 = lookupLocalStaticGiftCard(effectiveToken);
      if (localV2) {
        if ((!localV2.products || localV2.products.length === 0) && localV2.productSlugs?.length && !localV2.isPinLocked && !localV2.isTimeLocked) {
          localV2.products = localV2.productSlugs
            .map((s: string) => retailList.find((p) => p.slug === s))
            .filter((x: Product | undefined): x is Product => Boolean(x))
            .map(toGiftProductItem);
        }
        setGift(localV2 as HydratedGiftV2);
        if (localV2.claimedAt) setClaimed(true);
        return;
      }

      // Backwards-compatible fallback to legacy cloud/URL-encoded/?g=/roar-reserve-gift-demo cards
      const legacy = await loadWaxSealGiftCard(effectiveToken, encodedQuery);
      if (!active) return;
      if (legacy) {
        const themeMap: Record<string, string> = { gold: 'black_gold', emerald: 'forest_green', cream: 'natural_cream' };
        const matchedProducts = (legacy.productSlugs || [])
          .map((s) => retailList.find((p) => p.slug === s))
          .filter((x): x is Product => Boolean(x))
          .map(toGiftProductItem);
        setGift({
          giftId: legacy.giftToken,
          isLegacy: true,
          senderName: legacy.senderName,
          senderIdentityMode: 'visible',
          recipientName: legacy.recipientName,
          occasionCode: 'just_because',
          templateCode: themeMap[legacy.cardTheme] || 'black_gold',
          personalityId: null,
          sealCode: 'roar_logo',
          sealFinish: 'gold',
          sealEffect3d: true,
          cardTitle: lang === 'en' ? legacy.giftSummaryEn : legacy.giftSummaryVi,
          message: legacy.message,
          signature: '',
          secretMessage: '',
          hasSecretMessage: false,
          language: lang,
          hasPin: false,
          isPinLocked: false,
          isTimeLocked: false,
          audioMood: legacy.audioMood || 'chime_warm',
          giftMode: legacy.voucherCode ? 'promo_voucher' : matchedProducts.length ? 'coffee_suggestion' : 'card_only',
          voucherCode: legacy.voucherCode || '',
          voucherMeta: legacy.voucherCode
            ? {
                code: legacy.voucherCode,
                titleVi: `Mã ưu đãi quà tặng ${legacy.voucherCode}`,
                titleEn: `Gift Voucher ${legacy.voucherCode}`,
                discountType: 'percent',
                discountValue: 12,
                minOrderValue: 0,
                isValid: true,
              }
            : null,
          productSlugs: legacy.productSlugs || [],
          products: matchedProducts.length ? matchedProducts : retailList.slice(0, 2).map(toGiftProductItem),
          status: 'active',
          openedCount: legacy.openedCount || 1,
          sealBrokenCount: 0,
          scratchCompletedCount: 0,
          claimedAt: legacy.claimedAt || null,
          createdAt: new Date().toISOString(),
        });
        if (legacy.claimedAt) setClaimed(true);
        return;
      }

      setErrorMsg(
        t(
          'Thiệp quà tặng không tồn tại hoặc đã hết hạn. Bạn có thể trải nghiệm thiệp mẫu hoặc tự tạo thiệp mới ngay!',
          'Gift card not found or expired. Open the sample card or create your own!'
        )
      );
      setGift(null);
    };

    loadAll()
      .catch(() => {
        if (active) setErrorMsg(t('Không thể tải thiệp quà tặng.', 'Unable to load gift card.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [effectiveToken, encodedQuery, apiFetch, reloadNonce]);

  // Live countdown ticker for Time-Locked cards; automatically unlocks at 00:00:00
  useEffect(() => {
    if (!gift?.isTimeLocked || !gift.openAt) {
      setCountdownMs(0);
      return;
    }
    const target = new Date(gift.openAt).getTime();
    if (!Number.isFinite(target)) return;
    const tick = () => {
      const rem = target - Date.now();
      if (rem <= 0) {
        setCountdownMs(0);
        setReloadNonce((n) => n + 1);
      } else {
        setCountdownMs(rem);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [gift?.isTimeLocked, gift?.openAt]);

  const countdownParts = useMemo(() => {
    const totalSec = Math.max(0, Math.floor(countdownMs / 1000));
    return {
      days: Math.floor(totalSec / 86400),
      hours: Math.floor((totalSec % 86400) / 3600),
      minutes: Math.floor((totalSec % 3600) / 60),
      seconds: totalSec % 60,
    };
  }, [countdownMs]);

  const videoEmbedUrl = useMemo(() => getSafeVideoEmbedUrl(gift?.attachmentVideoUrl), [gift?.attachmentVideoUrl]);

  const activeTemplate = useMemo(() => getTemplateByCode(gift?.templateCode), [gift?.templateCode]);
  const activePersonality = useMemo(() => getPersonalityById(gift?.personalityId), [gift?.personalityId]);
  const activeOccasion = useMemo(() => getOccasionByCode(gift?.occasionCode), [gift?.occasionCode]);

  const postEvent = (eventName: string, extra: Record<string, unknown> = {}) => {
    if (!gift) return;
    apiFetch(`/api/gift/cards/${encodeURIComponent(gift.giftId)}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName, ...extra }),
    }).catch(() => {});
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gift || !pinInput.trim()) return;
    const cleanPin = pinInput.trim();
    if (!/^[0-9]{4,8}$/.test(cleanPin)) {
      setPinError(t('Mã PIN gồm 4 đến 8 chữ số.', 'PIN must be 4 to 8 digits.'));
      return;
    }
    setVerifyingPin(true);
    setPinError('');
    const hydrateUnlocked = (rawGift: HydratedGiftV2): HydratedGiftV2 => {
      if ((!rawGift.products || rawGift.products.length === 0) && rawGift.productSlugs?.length && retailListRef.current.length) {
        return {
          ...rawGift,
          products: rawGift.productSlugs
            .map((s) => retailListRef.current.find((p) => p.slug === s))
            .filter((x): x is Product => Boolean(x))
            .map(toGiftProductItem),
        };
      }
      return rawGift;
    };
    try {
      const res = await apiFetch(`/api/gift/cards/${encodeURIComponent(gift.giftId)}/verify-pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: cleanPin }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.gift) {
        setGift(hydrateUnlocked(data.gift as HydratedGiftV2));
        setPinInput('');
        setShowPinDigits(false);
        showToast(t('Đã mở khóa thiệp riêng tư!', 'Private card unlocked!'));
        return;
      }
      // If card lives in local static fallback store, verify against it when backend returns 404
      if (res.status === 404) {
        const localCheck = verifyLocalStaticGiftPin(gift.giftId, cleanPin);
        if (localCheck.ok && localCheck.gift) {
          setGift(hydrateUnlocked(localCheck.gift as HydratedGiftV2));
          setPinInput('');
          setShowPinDigits(false);
          showToast(t('Đã mở khóa thiệp riêng tư!', 'Private card unlocked!'));
          return;
        }
        setPinError(localCheck.error || data?.error || t('Mã PIN không chính xác.', 'Incorrect PIN.'));
        return;
      }
      setPinError(data?.error || t('Mã PIN không chính xác.', 'Incorrect PIN.'));
    } catch {
      const localCheck = verifyLocalStaticGiftPin(gift.giftId, cleanPin);
      if (localCheck.ok && localCheck.gift) {
        setGift(hydrateUnlocked(localCheck.gift as HydratedGiftV2));
        setPinInput('');
        setShowPinDigits(false);
        showToast(t('Đã mở khóa thiệp riêng tư!', 'Private card unlocked!'));
        return;
      }
      setPinError(t('Không thể xác thực mã PIN lúc này.', 'Could not verify PIN right now.'));
    } finally {
      setVerifyingPin(false);
    }
  };

  // Scene 02: Break the Golden Wax Seal
  const handleBreakSeal = () => {
    if (stage !== 'sealed' || !gift) return;
    if (soundEnabled) playGiftUnsealChime(gift.audioMood || activeTemplate.audio_mood);
    postEvent('gift_seal_broken');
    if (reducedMotion) {
      setStage('opened');
      postEvent('gift_message_viewed');
      return;
    }
    setStage('breaking');
    window.setTimeout(() => {
      setStage('opened');
      postEvent('gift_message_viewed');
    }, 620);
  };

  const handleClaimVoucher = async () => {
    if (!gift || !gift.voucherCode) return;
    try {
      const res = await apiFetch(`/api/gift/cards/${encodeURIComponent(gift.giftId)}/claim`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => null);
      if (gift.isLegacy) {
        await markWaxSealGiftClaimed(gift.giftId);
      }
      if (!res.ok && data?.error) {
        showToast(data.error);
        return;
      }
      const verifiedCode = data?.voucherCode || gift.voucherCode;
      setPendingVoucherCode(verifiedCode);
      setClaimed(true);
      showToast(t(`Đã áp dụng mã ưu đãi ${verifiedCode} vào giỏ hàng!`, `Voucher ${verifiedCode} applied to checkout!`));
    } catch {
      showToast(t('Không thể xác thực mã ưu đãi lúc này.', 'Could not verify voucher right now.'));
    }
  };

  const handleAddSingleProduct = (p: GiftProductItem) => {
    const varIdx = selectedVariantBySlug[p.slug] || 0;
    const v = p.variants?.[varIdx];
    addToCart({
      productId: p.id,
      slug: p.slug,
      sku: p.sku,
      nameVi: p.name_vi,
      nameEn: p.name_en,
      variantLabel: v?.label_vi || v?.label || '250g',
      unitPriceVnd: Number(v?.priceVnd || v?.price_vnd || p.price_vnd),
      unitPriceUsd: Number(v?.priceUsd || v?.price_usd || p.price_usd),
      quantity: 1,
      imageKey: p.image_key,
    });
    postEvent('gift_add_to_cart', { meta: { slug: p.slug } });
    showToast(t(`Đã thêm ${p.name_vi} vào giỏ hàng!`, `Added ${p.name_en} to cart!`));
  };

  const handleSaveKeepsake = async () => {
    if (!gift) return;
    setSavingKeepsake(true);
    try {
      const displaySender =
        gift.senderIdentityMode === 'reveal_after_open' && gift.revealSenderName
          ? gift.revealSenderName
          : gift.senderName;
      const dataUrl = await renderGiftCardImage({
        mode: 'keepsake',
        ratio: '4:5',
        format: 'png',
        template: activeTemplate,
        occasionCode: gift.occasionCode,
        personalityId: gift.personalityId,
        sealFinish: gift.sealFinish,
        senderName: displaySender,
        recipientName: gift.recipientName,
        cardTitle: gift.cardTitle,
        message: gift.message,
        signature: gift.signature,
        lang,
      });
      if (dataUrl) triggerFileDownload(dataUrl, `roar-keepsake-${gift.giftId}.png`);
    } finally {
      setSavingKeepsake(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gift) return;
    await apiFetch(`/api/gift/cards/${encodeURIComponent(gift.giftId)}/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reportReason }),
    }).catch(() => {});
    setReportSubmitted(true);
  };

  const displaySenderAfterOpen =
    gift?.senderIdentityMode === 'reveal_after_open' && gift?.revealSenderName
      ? gift.revealSenderName
      : gift?.senderName || '';

  return (
    <div className="min-h-screen bg-[#0B120F] text-[#F8F5EF] py-5 sm:py-8 px-4 flex flex-col items-center justify-center relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          background:
            'radial-gradient(circle at 50% 20%, rgba(198,166,103,0.22), transparent 55%), radial-gradient(circle at 80% 82%, rgba(0,85,43,0.34), transparent 52%)',
        }}
      />

      <div className="relative z-10 w-full max-w-xl space-y-4">
        {/* Top Utility Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to={localePath('/gift')} className="inline-flex items-center gap-2 hover:opacity-90">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
              · ROAR GIFT
            </span>
          </Link>
          <div className="flex items-center gap-1.5">
            <Link
              to={localePath('/gift/studio')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold bg-[#C6A667]/15 hover:bg-[#C6A667]/25 text-[#E6CC93] border border-[#C6A667]/40 px-2.5 py-1 rounded-lg transition"
            >
              <Plus className="w-3 h-3" />
              <span>{t('Tạo thiệp', 'Create')}</span>
            </Link>
            <button
              type="button"
              onClick={() => setSoundEnabled((s) => !s)}
              className="inline-flex items-center gap-1 text-xs text-white/75 hover:text-[#C6A667] border border-white/15 px-2 py-1 rounded-lg cursor-pointer"
              aria-label="Toggle chime sound"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setReducedMotion((m) => !m)}
              className="text-[10px] text-white/65 hover:text-[#C6A667] border border-white/15 px-2 py-1 rounded-lg cursor-pointer"
            >
              {reducedMotion ? t('Hiệu ứng: Nhẹ', 'Motion: Low') : t('Hiệu ứng: Bật', 'Motion: Full')}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="bg-white/5 border border-white/10 rounded-xl p-8 text-center text-xs text-white/70">
            {t('Đang chuẩn bị phong thư sáp vàng...', 'Preparing your wax-sealed envelope...')}
          </div>
        ) : errorMsg || !gift ? (
          <div className="bg-white/5 border border-white/10 rounded-xl p-6 text-center space-y-3">
            <Gift className="w-8 h-8 text-[#C6A667] mx-auto" />
            <p className="text-sm font-medium text-white">{errorMsg}</p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <Link
                to={localePath('/gift/roar-reserve-gift-demo')}
                className="px-4 py-2 rounded-lg bg-[#C6A667] text-[#0E1512] text-xs font-semibold"
              >
                {t('Mở thiệp mẫu', 'Open Sample Card')}
              </Link>
              <Link
                to={localePath('/gift/studio')}
                className="px-4 py-2 rounded-lg border border-[#C6A667]/50 text-[#E6CC93] text-xs font-semibold"
              >
                {t('Tạo thiệp mới', 'Create Your Own Card')}
              </Link>
            </div>
          </div>
        ) : gift.isExpired ? (
          /* EXPIRED CARD GATE */
          <div className="rounded-xl border border-[#C6A667]/45 bg-[#0E1D15] p-6 sm:p-8 text-center space-y-3.5">
            <Clock className="w-8 h-8 text-[#C6A667] mx-auto" />
            <h1 className="text-xl font-serif font-bold">
              {t('Tấm thiệp riêng tư này đã hết thời hạn mở', 'This Private Gift Card Has Expired')}
            </h1>
            <p className="text-xs sm:text-sm text-white/75 max-w-md mx-auto">
              {t(
                'Người gửi đã thiết lập thời hạn tự động khóa cho tấm thiệp này để bảo vệ sự riêng tư.',
                'The sender configured an automatic expiry window on this private envelope.'
              )}
            </p>
            <Link to={localePath('/gift/studio')} className="inline-block px-4 py-2 rounded-lg bg-[#C6A667] text-[#0E1512] text-xs font-bold">
              {t('Tạo tấm thiệp mới của bạn', 'Create Your Own Card')}
            </Link>
          </div>
        ) : gift.isMaxViewsReached ? (
          /* MAX VIEWS / BURN-AFTER-READ GATE */
          <div className="rounded-xl border border-[#C6A667]/45 bg-[#0E1D15] p-6 sm:p-8 text-center space-y-3.5">
            <Lock className="w-8 h-8 text-[#C6A667] mx-auto" />
            <h1 className="text-xl font-serif font-bold">
              {t('Tấm thiệp riêng tư đã đạt giới hạn lượt mở', 'View Limit Reached for This Private Card')}
            </h1>
            <p className="text-xs sm:text-sm text-white/75 max-w-md mx-auto">
              {t(
                `Thiệp dành cho ${gift.recipientName} đã đạt giới hạn tối đa ${gift.maxViews || 1} lượt mở do người gửi thiết lập.`,
                `This envelope for ${gift.recipientName} reached the sender's maximum limit of ${gift.maxViews || 1} views.`
              )}
            </p>
            <Link to={localePath('/gift/studio')} className="inline-block px-4 py-2 rounded-lg bg-[#C6A667] text-[#0E1512] text-xs font-bold">
              {t('Tạo tấm thiệp riêng tư khác', 'Craft a New Card')}
            </Link>
          </div>
        ) : gift.isTimeLocked && gift.openAt ? (
          /* TIME-LOCKED GATE WITH LIVE COUNTDOWN */
          <div className="rounded-xl border border-[#C6A667]/45 bg-[#0E1D15] p-6 sm:p-8 text-center space-y-4">
            <Clock className="w-8 h-8 text-[#C6A667] mx-auto" />
            <h1 className="text-xl font-serif font-bold">
              {t('Tấm thiệp hẹn giờ mở đặc biệt', 'A Time-Locked Wax-Seal Card')}
            </h1>
            <p className="text-xs sm:text-sm text-white/75 max-w-md mx-auto">
              {t(
                `Người gửi đã niêm phong tấm thiệp dành riêng cho ${gift.recipientName}. Phong thư sẽ tự động sẵn sàng sau:`,
                `This envelope for ${gift.recipientName} will unlock automatically in:`
              )}
            </p>
            <div className="grid grid-cols-4 gap-2 max-w-sm mx-auto">
              {[
                { val: countdownParts.days, label: t('Ngày', 'Days') },
                { val: countdownParts.hours, label: t('Giờ', 'Hours') },
                { val: countdownParts.minutes, label: t('Phút', 'Min') },
                { val: countdownParts.seconds, label: t('Giây', 'Sec') },
              ].map((u) => (
                <div key={u.label} className="rounded-xl border border-[#C6A667]/35 bg-black/35 py-2.5 px-2">
                  <p className="text-xl sm:text-2xl font-mono font-bold text-[#E6CC93] tabular-nums">
                    {String(u.val).padStart(2, '0')}
                  </p>
                  <p className="text-[10px] text-white/65 mt-0.5">{u.label}</p>
                </div>
              ))}
            </div>
            <p className="text-xs font-mono text-white/70 tabular-nums">
              {t('Thời điểm mở:', 'Unlocks at:')}{' '}
              {new Date(gift.openAt).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
            </p>
            <Link to={localePath('/gift')} className="inline-block text-xs text-[#C6A667] hover:underline pt-1">
              {t('Khám phá hệ sinh thái ROAR Gift →', 'Explore ROAR Gift Ecosystem →')}
            </Link>
          </div>
        ) : gift.isPinLocked ? (
          /* PIN LOCK GATE */
          <div className="rounded-xl border border-[#C6A667]/45 bg-[#0E1D15] p-6 sm:p-8 text-center space-y-3.5">
            <Lock className="w-8 h-8 text-[#C6A667] mx-auto" />
            <h1 className="text-xl font-serif font-bold">
              {t('Thiệp riêng tư bảo vệ bằng mã PIN', 'Private PIN-Protected Card')}
            </h1>
            <p className="text-xs sm:text-sm text-white/75">
              {t(`Nhập mã PIN từ người gửi để mở phong thư dành cho ${gift.recipientName}.`, `Enter the sender's PIN to unseal this card for ${gift.recipientName}.`)}
            </p>
            {gift.pinHint && (
              <p className="text-xs text-[#E6CC93] bg-[#C6A667]/12 border border-[#C6A667]/30 rounded-lg px-3 py-1.5 max-w-xs mx-auto">
                {t('Gợi ý mã PIN:', 'PIN Hint:')} {gift.pinHint}
              </p>
            )}
            <form onSubmit={handleVerifyPin} className="max-w-xs mx-auto space-y-2.5">
              <div className="relative">
                <input
                  type={showPinDigits ? 'text' : 'password'}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  maxLength={8}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 8));
                    if (pinError) setPinError('');
                  }}
                  placeholder={t('Nhập mã PIN (4–8 số)', 'Enter PIN (4–8 digits)')}
                  className="w-full text-center tracking-[0.35em] font-mono text-base pl-4 pr-10 py-2.5 rounded-lg bg-black/40 border border-[#C6A667]/45 text-white focus:border-[#C6A667] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPinDigits((v) => !v)}
                  aria-label={showPinDigits ? t('Ẩn mã PIN', 'Hide PIN') : t('Hiện mã PIN', 'Show PIN')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-[#E6CC93] p-1 cursor-pointer"
                >
                  {showPinDigits ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-white/55">
                {pinInput.length > 0 && pinInput.length < 4
                  ? t(`Đã nhập ${pinInput.length}/4 số tối thiểu`, `${pinInput.length}/4 digits minimum`)
                  : t('Nhập đúng mã PIN gồm 4–8 chữ số từ người gửi', 'Enter the 4–8 digit numeric PIN shared by the sender')}
              </p>
              {pinError && <p className="text-xs text-red-300 font-medium">{pinError}</p>}
              <button
                type="submit"
                disabled={verifyingPin || pinInput.length < 4}
                className="w-full py-2.5 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {verifyingPin ? t('Đang xác thực...', 'Verifying...') : t('Mở khóa phong thư', 'Unlock Envelope')}
              </button>
            </form>
          </div>
        ) : stage !== 'opened' ? (
          /* SCENE 01 & 02: THE ARRIVAL + THE GOLDEN SEAL */
          <div
            className="relative rounded-2xl border p-6 sm:p-8 shadow-2xl text-center overflow-hidden"
            style={{
              background: activeTemplate.envelope_bg_css,
              borderColor: activeTemplate.border_color,
              color: activeTemplate.text_color,
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 600 320"
              className={`absolute inset-0 w-full h-full pointer-events-none transition-opacity duration-500 ${
                stage === 'breaking' ? 'opacity-10' : 'opacity-30'
              }`}
              preserveAspectRatio="none"
            >
              <path d="M0,0 L300,175 L600,0" fill="none" stroke={activeTemplate.accent_color} strokeWidth="1.2" />
              <path d="M0,320 L220,165 M600,320 L380,165" fill="none" stroke={activeTemplate.accent_color} strokeWidth="0.9" strokeOpacity="0.6" />
            </svg>

            {/* Subtle Golden Dust on Breaking */}
            {stage === 'breaking' && !reducedMotion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: 'radial-gradient(circle at 50% 54%, rgba(242,210,133,0.45), transparent 60%)',
                }}
              />
            )}

            <div className="relative z-10 space-y-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.22em]" style={{ color: activeTemplate.accent_color }}>
                  {gift.customOccasion || (lang === 'en' ? activeOccasion.name_en : activeOccasion.name_vi)}
                </p>
                <p className="mt-1.5 text-xs sm:text-sm" style={{ color: activeTemplate.subtext_color }}>
                  {gift.senderIdentityMode === 'anonymous'
                    ? t('Bạn vừa nhận được một tấm thiệp bí mật.', 'A secret message is waiting for you.')
                    : gift.senderIdentityMode === 'reveal_after_open'
                      ? t('Một người quen đã niêm phong lời chúc đặc biệt cho bạn.', 'A special message is waiting for you.')
                      : t('Bạn vừa nhận được một tấm thiệp từ', 'You have received a special card from')}
                </p>
                {gift.senderIdentityMode === 'visible' && (
                  <h1 className="mt-1 text-xl sm:text-2xl font-serif font-bold">{gift.senderName}</h1>
                )}
                {gift.senderIdentityMode !== 'visible' && gift.senderHint && (
                  <p className="mt-1.5 text-xs italic opacity-85" style={{ color: activeTemplate.accent_color }}>
                    {t('Gợi ý người gửi:', 'Sender clue:')} “{gift.senderHint}”
                  </p>
                )}
                <p className="mt-1 text-xs sm:text-sm" style={{ color: activeTemplate.subtext_color }}>
                  {t('Gửi riêng đến', 'Addressed to')}{' '}
                  <strong style={{ color: activeTemplate.accent_color }}>{gift.recipientName}</strong>
                </p>
              </div>

              <div className="py-2 flex justify-center">
                <WaxSealBadge
                  sealCode={gift.sealCode}
                  finish={gift.sealFinish}
                  monogram={gift.sealMonogram}
                  effect3d={gift.sealEffect3d !== false}
                  size="lg"
                  interactive
                  breaking={stage === 'breaking'}
                  label={t('Chạm để mở', 'Tap to Unseal')}
                  onClick={handleBreakSeal}
                />
              </div>

              <p className="text-[11px] max-w-sm mx-auto" style={{ color: activeTemplate.subtext_color }}>
                {t(
                  'Chạm vào con dấu sáp để bóc phong thư và khám phá tâm ý cùng hương vị ROAR Coffee.',
                  'Tap the embossed wax seal to unseal your personal message.'
                )}
              </p>
            </div>
          </div>
        ) : (
          /* SCENES 03 → 06: MESSAGE + GOLDEN SURPRISE + DISCOVER COFFEE + PASS THE WARMTH */
          <div className="space-y-4">
            {/* SCENE 03 – THE PERSONAL MESSAGE */}
            <div
              className={`rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4 ${activeTemplate.font_class}`}
              style={{
                background: activeTemplate.bg_css,
                borderColor: activeTemplate.border_color,
                color: activeTemplate.text_color,
              }}
            >
              <div className="flex items-center justify-between gap-3 border-b border-current/15 pb-3">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-mono uppercase tracking-[0.2em]" style={{ color: activeTemplate.accent_color }}>
                    {gift.customOccasion || (lang === 'en' ? activeOccasion.name_en : activeOccasion.name_vi)}
                  </p>
                  {gift.cardTitle && <h1 className="text-lg sm:text-xl font-bold">{gift.cardTitle}</h1>}
                </div>
                <WaxSealBadge
                  sealCode={gift.sealCode}
                  finish={gift.sealFinish}
                  monogram={gift.sealMonogram}
                  effect3d={gift.sealEffect3d !== false}
                  size="sm"
                />
              </div>

              {/* Chosen ROAR Personality Crest */}
              {activePersonality && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-black/20 border border-current/15">
                  <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-white/15">
                    <MediaImage imageKey={activePersonality.image_key} alt={activePersonality.title_en} className="w-full h-full object-cover scale-110" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[10px] font-mono uppercase tracking-widest" style={{ color: activeTemplate.accent_color }}>
                      {t('Cá tính ROAR dành tặng bạn', 'Chosen ROAR Personality')} · {activePersonality.id}
                    </p>
                    <p className="text-xs sm:text-sm font-bold truncate">
                      {lang === 'en' ? `${activePersonality.title_en} (${activePersonality.name_vi})` : `${activePersonality.name_vi} — ${activePersonality.title_en}`}
                    </p>
                    <p className="text-[11px] opacity-80 line-clamp-2">
                      {lang === 'en' ? activePersonality.spirit_en : activePersonality.spirit_vi}
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <p className="text-xs font-mono uppercase tracking-wider" style={{ color: activeTemplate.subtext_color }}>
                  {t('Thân gửi', 'Dear')} {gift.recipientName},
                </p>
                <blockquote className="text-base sm:text-xl leading-relaxed whitespace-pre-line">
                  “{gift.message}”
                </blockquote>

                {gift.attachmentImageUrl && (
                  <div className="rounded-xl overflow-hidden border border-current/15 max-h-64">
                    <img src={gift.attachmentImageUrl} alt="Gift attachment" className="w-full h-full object-cover" />
                  </div>
                )}

                {gift.attachmentAudioUrl && (
                  <div className="p-2.5 rounded-xl bg-black/20 border border-current/15 space-y-1">
                    <p className="text-xs font-medium" style={{ color: activeTemplate.accent_color }}>
                      {t('Lời chúc ghi âm từ người gửi', 'Voice greeting from sender')}
                    </p>
                    <audio controls src={gift.attachmentAudioUrl} className="w-full h-8" />
                  </div>
                )}

                {gift.attachmentVideoUrl && (
                  videoEmbedUrl ? (
                    <div className="rounded-xl overflow-hidden border border-current/15 bg-black/40 aspect-video">
                      <iframe
                        src={videoEmbedUrl}
                        title={t('Video lời chúc đính kèm', 'Attached video greeting')}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        referrerPolicy="strict-origin-when-cross-origin"
                      />
                    </div>
                  ) : (
                    <a
                      href={gift.attachmentVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-xs font-semibold underline"
                      style={{ color: activeTemplate.accent_color }}
                    >
                      <span>{t('Xem video lời chúc đính kèm →', 'Watch attached video greeting →')}</span>
                    </a>
                  )
                )}

                {/* Secret Sender Reveal (reveal_after_open) or Signature */}
                {gift.senderIdentityMode === 'reveal_after_open' && gift.revealSenderName && !senderRevealed ? (
                  <div className="pt-2 space-y-1.5">
                    {gift.senderHint && (
                      <p className="text-xs italic opacity-75">
                        {t('Gợi ý:', 'Clue:')} “{gift.senderHint}”
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSenderRevealed(true);
                        if (soundEnabled) playGiftUnsealChime('chime_warm');
                        postEvent('gift_sender_revealed');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-current/35 bg-black/20 hover:bg-black/30 text-xs font-semibold cursor-pointer"
                      style={{ color: activeTemplate.accent_color }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('Chạm để tiết lộ danh tính người gửi', 'Tap to Reveal Secret Sender')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="pt-1 space-y-0.5">
                    <p className="text-sm font-semibold" style={{ color: activeTemplate.accent_color }}>
                      {gift.signature ? `${gift.signature} ` : '— '}
                      {displaySenderAfterOpen}
                    </p>
                    {gift.senderIdentityMode === 'anonymous' && gift.senderHint && (
                      <p className="text-[11px] italic opacity-70">
                        {t('Gợi ý người gửi bí mật:', 'Secret sender clue:')} “{gift.senderHint}”
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Secret Message Reveal */}
              {gift.secretMessage && (
                <div className="p-3 rounded-xl bg-black/20 border border-current/20 space-y-1.5">
                  {!secretRevealed ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSecretRevealed(true);
                        if (soundEnabled) playGiftUnsealChime('chime_warm');
                        postEvent('gift_secret_revealed');
                      }}
                      className="text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ color: activeTemplate.accent_color }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{t('Chạm để mở Thông Điệp Bí Mật dành riêng cho bạn', 'Tap to reveal your Secret Message')}</span>
                    </button>
                  ) : (
                    <>
                      <p className="text-[11px] font-mono uppercase tracking-wider" style={{ color: activeTemplate.accent_color }}>
                        {t('Thông điệp bí mật', 'Secret Message')}
                      </p>
                      <p className="text-sm leading-relaxed">{gift.secretMessage}</p>
                    </>
                  )}
                </div>
              )}

              {/* Save Your Message CTA */}
              <div className="pt-2.5 border-t border-current/15 flex flex-wrap items-center justify-between gap-2.5">
                <button
                  type="button"
                  disabled={savingKeepsake}
                  onClick={handleSaveKeepsake}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/25 hover:border-current/60 text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{savingKeepsake ? t('Đang xuất ảnh...', 'Saving...') : t('Lưu lời chúc (PNG)', 'Save Your Message')}</span>
                </button>
                <span className="text-[11px] font-mono opacity-60">
                  ROAR COFFEE® · {t('Khơi bản lĩnh. Đậm chất riêng.', 'Igniting Courage. Defining Character.')}
                </span>
              </div>

              {/* SCENE 04 – THE GOLDEN SURPRISE (Only when card has a real voucher!) */}
              {gift.voucherCode && (
                <div className="pt-3.5 border-t border-current/15 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <ScratchGoldFoilCard
                      voucherCode={gift.voucherCode}
                      voucherTitle={lang === 'en' ? gift.voucherMeta?.titleEn : gift.voucherMeta?.titleVi}
                      isValid={gift.voucherMeta ? gift.voucherMeta.isValid : true}
                      invalidReason={gift.voucherMeta?.reason}
                      soundEnabled={soundEnabled}
                      reducedMotion={reducedMotion}
                      copied={copiedVoucher}
                      onCopy={() => {
                        navigator.clipboard?.writeText(gift.voucherCode || '').catch(() => {});
                        setCopiedVoucher(true);
                        setTimeout(() => setCopiedVoucher(false), 1800);
                      }}
                      onRevealed={() => {
                        postEvent('gift_scratch_completed');
                        postEvent('gift_reward_revealed');
                      }}
                    />
                  </div>
                  {(gift.voucherMeta ? gift.voucherMeta.isValid : true) && (
                    <button
                      type="button"
                      onClick={handleClaimVoucher}
                      className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>{claimed ? t('Đã áp dụng mã ưu đãi', 'Voucher Applied') : t('Áp dụng mã ưu đãi', 'Apply Voucher')}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* SCENE 05 – DISCOVER YOUR COFFEE (Honest CMS Product Recommendations) */}
            {gift.products.length > 0 && (
              <div className="bg-white/5 border border-white/12 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="space-y-0.5">
                  <p className="text-[11px] font-mono uppercase tracking-widest text-[#C6A667]">
                    {t('Gợi ý cà phê từ người gửi · ROAR Product CMS', 'Coffee Recommendations Selected for You')}
                  </p>
                  <p className="text-xs text-white/65">
                    {t(
                      'Các dòng cà phê gợi ý phù hợp với lời chúc này (giá và tồn kho cập nhật trực tiếp từ cửa hàng ROAR).',
                      'Suggested ROAR roasts curated with this note (live storefront pricing & availability).'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {gift.products.map((p) => {
                    const varIdx = selectedVariantBySlug[p.slug] || 0;
                    const activeVar = p.variants?.[varIdx];
                    const priceVnd = Number(activeVar?.priceVnd || activeVar?.price_vnd || p.price_vnd);
                    const priceUsd = Number(activeVar?.priceUsd || activeVar?.price_usd || p.price_usd);
                    return (
                      <div
                        key={p.slug}
                        className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2.5 flex flex-col justify-between"
                      >
                        <Link
                          to={localePath(`/product/${p.slug}`)}
                          onClick={() => postEvent('gift_product_clicked', { meta: { slug: p.slug } })}
                          className="flex items-center gap-2.5 group"
                        >
                          <div className="w-14 h-14 rounded-lg overflow-hidden bg-black/30 shrink-0">
                            <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold text-white group-hover:text-[#C6A667] truncate">
                              {lang === 'en' ? p.name_en : p.name_vi}
                            </p>
                            <p className="text-[11px] text-white/60 truncate mt-0.5">
                              {lang === 'en' ? p.subtitle_en : p.subtitle_vi}
                            </p>
                            <p className="text-xs font-mono font-semibold text-[#C6A667] mt-0.5 tabular-nums">
                              {formatPrice(priceVnd, priceUsd)}
                            </p>
                          </div>
                        </Link>

                        {p.variants && p.variants.length > 1 && (
                          <div className="flex flex-wrap gap-1">
                            {p.variants.slice(0, 3).map((v, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setSelectedVariantBySlug((prev) => ({ ...prev, [p.slug]: idx }))}
                                className={`px-2 py-0.5 rounded text-[10px] cursor-pointer ${
                                  varIdx === idx ? 'bg-[#C6A667] text-[#0E1512] font-semibold' : 'bg-white/10 text-white/75'
                                }`}
                              >
                                {v.label_vi || v.label || `Option ${idx + 1}`}
                              </button>
                            ))}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() => handleAddSingleProduct(p)}
                          className="w-full py-1.5 rounded-lg bg-[#00552B] hover:bg-[#006936] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>{t('Thêm vào giỏ hàng', 'Add to Cart')}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* PHASE 3 & 5: BUY-A-COFFEE, BUDGET-CHOICE & SUBSCRIPTION GIFT RECIPIENT CLAIMS */}
            {coffeeClaimCode && (
              <CoffeeRecipientAddressClaimCard initialClaimCode={coffeeClaimCode} compact />
            )}
            {budgetGiftCode && (
              <BudgetGiftRecipientClaimCard initialCode={budgetGiftCode} />
            )}
            {subGiftCode && (
              <SubscriptionGiftActivateCard initialCode={subGiftCode} />
            )}

            {/* RECIPIENT-TO-CUSTOMER LOOP: 60s Brew Guide + -15% Welcome Voucher + 0₫ Thank-You Morning Card */}
            <div className="rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#0F241A] via-[#0B1913] to-[#0A130F] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#7CE0A8]">
                    {t('ĐẶC QUYỀN NGƯỜI NHẬN QUÀ ROAR', 'EXCLUSIVE RECIPIENT WELCOME PERK')}
                  </p>
                  <h2 className="text-base sm:text-lg font-serif font-bold text-white">
                    {t('Pha ngon trong 60 giây & Quà làm quen -15% cho riêng bạn', '60s Quick Brew Guide + Your Private -15% Gift')}
                  </h2>
                </div>
                <Link
                  to={localePath('/brew-timer')}
                  className="text-xs font-semibold text-[#C6A667] hover:underline shrink-0"
                >
                  {t('Mở Brew Timer →', 'Brew Timer →')}
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-1">
                  <p className="font-semibold text-[#E6CC93]">
                    {t('☕ Phin Truyền Thống (25g · 93°C)', '☕ Vietnamese Phin (25g · 93°C)')}
                  </p>
                  <p className="text-white/75 leading-relaxed">
                    {t('Ủ nở 20ml trong 45s rồi châm thêm 50ml — đậm đà hậu ngọt socola, không gắt cổ.', 'Bloom 20ml for 45s then pour 50ml — rich cocoa sweetness, smooth finish.')}
                  </p>
                </div>
                <div className="rounded-xl bg-black/25 border border-white/10 p-3 space-y-1">
                  <p className="font-semibold text-[#7CE0A8]">
                    {t('⚡ Espresso / Moka (18g · 36ml)', '⚡ Espresso / Moka (18g · 36ml)')}
                  </p>
                  <p className="text-white/75 leading-relaxed">
                    {t('Chiết xuất 28 giây ở 92°C cho lớp crema dày mịn, cực hợp uống đá hoặc sữa tươi.', 'Extract 28s at 92°C for velvety crema — ideal iced or with fresh milk.')}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#C6A667]/12 border border-[#C6A667]/40 p-3 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <p className="text-[11px] text-white/75">
                    {t('Mã đặc quyền -15% cho đơn tự đặt đầu tiên của người nhận:', 'Your exclusive -15% welcome code for your first ROAR order:')}
                  </p>
                  <p className="font-mono text-base font-bold text-[#E6CC93] tracking-wider mt-0.5">ROARGIFT15</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingVoucherCode('ROARGIFT15');
                      navigator.clipboard?.writeText('ROARGIFT15').catch(() => {});
                      showToast(t('Đã áp dụng mã ROARGIFT15 (-15%) vào giỏ hàng!', 'Applied ROARGIFT15 (-15%) to your cart!'));
                      navigate(localePath('/mua-ngay?voucher=ROARGIFT15'));
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] text-xs font-bold cursor-pointer"
                  >
                    {t('Dùng ngay -15%', 'Apply -15% Now')}
                  </button>
                  <Link
                    to={localePath(
                      `/qua-tang?to=${encodeURIComponent(
                        gift.senderIdentityMode === 'anonymous' ? '' : displaySenderAfterOpen
                      )}&from=${encodeURIComponent(gift.recipientName || '')}&preset=thank_you`
                    )}
                    className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Heart className="w-3.5 h-3.5 text-rose-300" />
                    <span>
                      {displaySenderAfterOpen && gift.senderIdentityMode !== 'anonymous'
                        ? t(`Gửi Thiệp Sáng 0₫ cảm ơn ${displaySenderAfterOpen}`, `Send 0₫ Morning Thanks to ${displaySenderAfterOpen}`)
                        : t('Gửi Thiệp Sáng 0₫ cảm ơn', 'Send 0₫ Morning Thanks')}
                    </span>
                  </Link>
                </div>
              </div>
            </div>

            {/* SCENE 06 – PASS THE WARMTH FORWARD (Organic Viral Loop — Never Forced!) */}
            <div className="rounded-2xl border border-[#C6A667]/30 bg-gradient-to-br from-[#0F241A] to-[#0B1410] p-4 sm:p-5 space-y-3">
              <div className="space-y-0.5">
                <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                  CREATE · SEAL · SHARE · SURPRISE
                </p>
                <h2 className="text-base sm:text-lg font-serif font-bold text-white">
                  {t('Một lời chúc đẹp xứng đáng được tiếp nối.', 'A little kindness deserves to be shared.')}
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      localePath(
                        `/gift/studio?thankYouFor=${encodeURIComponent(gift.giftId)}&recipient=${encodeURIComponent(
                          gift.senderIdentityMode === 'anonymous' ? '' : displaySenderAfterOpen
                        )}`
                      )
                    )
                  }
                  className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span>{t('Gửi thiệp cảm ơn', 'Send Your Thanks')}</span>
                </button>
                <Link
                  to={localePath('/gift/studio')}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('Tạo thiệp cho bạn bè', 'Create a Card for Friends')}</span>
                </Link>
                <Link
                  to={localePath('/gift/shop')}
                  className="px-3.5 py-2 rounded-lg border border-white/15 hover:border-[#C6A667] text-white/90 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Coffee className="w-3.5 h-3.5" />
                  <span>{t('Tặng một món cà phê', 'Gift a Coffee')}</span>
                </Link>
                <Link
                  to={localePath('/gift/personality')}
                  className="px-3.5 py-2 rounded-lg border border-white/15 hover:border-[#C6A667] text-white/90 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t('Khám phá 8 cá tính của bạn', 'Discover Your ROAR')}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}${localePath('/gift')}`;
                    if (navigator.share) {
                      navigator.share({ title: 'ROAR Gift Ecosystem', url: shareUrl }).catch(() => {});
                    } else {
                      navigator.clipboard?.writeText(shareUrl).catch(() => {});
                      showToast(t('Đã sao chép link ROAR Gift!', 'ROAR Gift link copied!'));
                    }
                  }}
                  className="px-3 py-2 rounded-lg border border-white/15 hover:border-[#C6A667] text-white/80 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{t('Chia sẻ trải nghiệm', 'Share Experience')}</span>
                </button>
              </div>

              <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
                <Link to={localePath('/gift')} className="hover:text-[#C6A667]">
                  {t('← Về trang chủ ROAR Gift', '← Back to ROAR Gift Home')}
                </Link>
                <button
                  type="button"
                  onClick={() => setReportOpen((v) => !v)}
                  className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
                >
                  <Flag className="w-3 h-3" />
                  <span>{t('Báo cáo nội dung', 'Report Content')}</span>
                </button>
              </div>

              {reportOpen && (
                <form onSubmit={handleSubmitReport} className="pt-2 space-y-2 text-xs">
                  {reportSubmitted ? (
                    <p className="text-[#7CE0A8]">{t('Đã ghi nhận phản hồi. Đội ngũ ROAR sẽ kiểm duyệt sớm.', 'Report submitted. Thank you.')}</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white"
                      >
                        <option value="inappropriate">{t('Nội dung không phù hợp', 'Inappropriate content')}</option>
                        <option value="spam">{t('Tin nhắn rác / Spam', 'Spam or unwanted')}</option>
                        <option value="privacy">{t('Yêu cầu quyền riêng tư', 'Privacy removal request')}</option>
                      </select>
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold cursor-pointer">
                        {t('Gửi báo cáo', 'Submit Report')}
                      </button>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
