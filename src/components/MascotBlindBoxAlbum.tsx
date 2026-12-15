import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Camera, Check, Copy, Gift, PackageOpen, ScanBarcode, Share2, Sparkles, Ticket, Trophy } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { copyShareText } from '../lib/socialShare';
import { isRoarGs1Ean13 } from '../lib/pricing';
import type { MascotCardSpec } from '../lib/viralEngagementCatalog';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { gameSound } from './games/RoarGamesSound';

const BARCODE_REDEEMED_KEY = 'roar_blindbox_barcodes_v1';
const LOCAL_BONUS_CARDS_KEY = 'roar_blindbox_bonus_cards_v1';

function loadRedeemedBarcodes(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BARCODE_REDEEMED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadLocalBonusCards(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_BONUS_CARDS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

interface BlindBoxState {
  cards: MascotCardSpec[];
  inventory: Record<string, number>;
  freeOpenAvailable: boolean;
  extraPackCostPts: number;
  userPoints: number;
  completedSets: number;
  outgoingGifts: Array<{ token: string; card_id: string; claimed_by_user_id?: number }>;
  incomingGift: {
    token: string;
    senderName: string;
    cardId: string;
    card: MascotCardSpec | null;
    isSelf: boolean;
  } | null;
}

export const MascotBlindBoxAlbum: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const { apiFetch, user, showToast, refreshUser, setPendingVoucherCode } = useStore();

  const [data, setData] = useState<BlindBoxState | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [pulledCard, setPulledCard] = useState<{ card: MascotCardSpec; isNew: boolean; source?: string } | null>(null);
  const [giftingId, setGiftingId] = useState<string | null>(null);
  const [recentGiftLink, setRecentGiftLink] = useState<{ url: string; cardName: string } | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  // GS1 EAN-13 Pack Barcode Redemption State
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [redeemedBarcodes, setRedeemedBarcodes] = useState<string[]>(() => loadRedeemedBarcodes());
  const [localBonusCards, setLocalBonusCards] = useState<Record<string, number>>(() => loadLocalBonusCards());
  const [halfSetClaimed, setHalfSetClaimed] = useState(false);

  const giftTokenParam = searchParams.get('cardGift') || '';

  const loadAlbum = useCallback(async () => {
    try {
      const qs = giftTokenParam ? `?giftToken=${encodeURIComponent(giftTokenParam)}` : '';
      const res = await apiFetch(`/api/viral/blindbox${qs}`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, [apiFetch, giftTokenParam]);

  useEffect(() => {
    void loadAlbum();
  }, [loadAlbum, user?.id]);

  const handleOpenBox = async (usePoints: boolean) => {
    if (!user) {
      showToast(t('Vui lòng đăng nhập để mở Hộp Mù Linh Vật miễn phí mỗi ngày!', 'Please sign in to open your daily free Blind-Box!'));
      return;
    }
    setOpening(true);
    setPulledCard(null);
    gameSound.tarotShuffle();
    try {
      const res = await apiFetch('/api/viral/blindbox/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usePoints }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể mở hộp mù lúc này.', 'Could not open Blind-Box.'));
        return;
      }
      window.setTimeout(() => {
        setPulledCard({ card: d.card, isNew: Boolean(d.isNewCard) });
        if (d.card?.rarity === 'legendary') gameSound.victoryFanfare();
        else gameSound.playCorrect();
        setOpening(false);
      }, 480);
      await Promise.all([loadAlbum(), refreshUser()]);
    } catch {
      setOpening(false);
    }
  };

  const handleRedeemGs1Barcode = (rawCode?: string) => {
    if (!data) return;
    const cleaned = (rawCode ?? barcodeInput).replace(/\D/g, '');
    if (!isRoarGs1Ean13(cleaned)) {
      showToast(
        t(
          'Mã vạch chưa đúng chuẩn GS1 ROAR (13 số bắt đầu bằng 893531280..., VD: 8935312800012).',
          'Please enter a valid 13-digit ROAR GS1 EAN-13 barcode (starts with 893531280..., e.g. 8935312800012).'
        )
      );
      return;
    }
    if (redeemedBarcodes.includes(cleaned)) {
      showToast(
        t(
          `Mã gói ${cleaned} đã được quét khui hộp trước đó! Hãy thử mã vạch gói ROAR khác nhé.`,
          `Pack barcode ${cleaned} was already redeemed! Scan another ROAR SKU barcode.`
        )
      );
      return;
    }

    setOpening(true);
    setPulledCard(null);
    gameSound.tarotShuffle();

    // Weighted pick with slight boost toward unowned cards from GS1 real pack
    const unowned = data.cards.filter(
      (c) => (data.inventory[c.id] || 0) + (localBonusCards[c.id] || 0) === 0
    );
    const pool = unowned.length > 0 && Math.random() < 0.72 ? unowned : data.cards;
    const picked = pool[Math.floor(Math.random() * pool.length)] || data.cards[0];
    const prevCount = (data.inventory[picked.id] || 0) + (localBonusCards[picked.id] || 0);

    const nextBarcodes = [cleaned, ...redeemedBarcodes].slice(0, 60);
    const nextLocalCards = {
      ...localBonusCards,
      [picked.id]: (localBonusCards[picked.id] || 0) + 1,
    };

    window.setTimeout(() => {
      setRedeemedBarcodes(nextBarcodes);
      setLocalBonusCards(nextLocalCards);
      setBarcodeInput('');
      setPulledCard({
        card: picked,
        isNew: prevCount === 0,
        source: `GS1 ${cleaned}`,
      });
      try {
        window.localStorage.setItem(BARCODE_REDEEMED_KEY, JSON.stringify(nextBarcodes));
        window.localStorage.setItem(LOCAL_BONUS_CARDS_KEY, JSON.stringify(nextLocalCards));
      } catch {
        // ignore storage quota errors
      }
      if (picked.rarity === 'legendary') gameSound.victoryFanfare();
      else gameSound.playCorrect();
      showToast(
        t(
          `Xác thực gói ROAR ${cleaned} thành công! Bạn vừa khui trúng ${picked.nameVi}!`,
          `Verified ROAR pack ${cleaned}! You unboxed ${picked.nameEn}!`
        )
      );
      setOpening(false);
    }, 520);
  };

  const handleClaimHalfSet = () => {
    setPendingVoucherCode('ROARBLIND4');
    setHalfSetClaimed(true);
    gameSound.playCorrect();
    showToast(
      t(
        'Đã lưu mã mốc 4/8 Linh Vật: ROARBLIND4 (-10% đơn hàng) vào giỏ hàng!',
        'Saved 4/8 Half-Set Milestone code ROARBLIND4 (10% OFF) to your cart!'
      )
    );
  };

  const handleGiftDuplicate = async (card: MascotCardSpec) => {
    if (!user) return;
    setGiftingId(card.id);
    try {
      const res = await apiFetch('/api/viral/blindbox/gift', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: card.id }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Không thể tạo link tặng thẻ.', 'Could not create gift link.'));
        return;
      }
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
      const url = `${origin}${localePath('/bo-suu-tap-linh-vat')}?cardGift=${encodeURIComponent(d.token)}`;
      await copyShareText(url);
      setRecentGiftLink({ url, cardName: lang === 'vi' ? card.nameVi : card.nameEn });
      showToast(
        t(
          'Đã sao chép link tặng thẻ! Khi bạn bè nhận thẻ, bạn được thưởng ngay +20 điểm ROAR.',
          'Gift link copied! Earn +20 ROAR pts as soon as your friend claims it.'
        )
      );
      await loadAlbum();
    } finally {
      setGiftingId(null);
    }
  };

  const handleClaimIncomingGift = async () => {
    if (!data?.incomingGift) return;
    if (!user) {
      showToast(t('Đăng nhập tài khoản thành viên để nhận thẻ Linh Vật này vào Album!', 'Sign in to claim this Mascot Card into your album!'));
      return;
    }
    const res = await apiFetch('/api/viral/blindbox/claim-gift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: data.incomingGift.token }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(d.error || t('Không thể nhận thẻ này.', 'Could not claim card.'));
      return;
    }
    gameSound.victoryFanfare();
    showToast(
      t(
        `Đã nhận thẻ ${d.card?.nameVi || ''} từ ${d.senderName} vào Album!`,
        `Claimed ${d.card?.nameEn || ''} from ${d.senderName}!`
      )
    );
    const next = new URLSearchParams(searchParams);
    next.delete('cardGift');
    setSearchParams(next, { replace: true });
    await loadAlbum();
  };

  const handleRedeemFullSet = async () => {
    if (!user) {
      setPendingVoucherCode('ROARFULL8');
      gameSound.victoryFanfare();
      showToast(
        t(
          'Đã lưu mã Full Bộ 8 Linh Vật ROARFULL8 (-150.000₫) vào giỏ hàng! Đăng nhập để đồng bộ thêm +200 điểm.',
          'Saved Full 8-Mascot code ROARFULL8 (-150K VND)! Sign in to also sync +200 ROAR pts.'
        )
      );
      return;
    }
    setRedeeming(true);
    try {
      const res = await apiFetch('/api/viral/blindbox/redeem-set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(d.error || t('Chưa đủ 8 thẻ Linh Vật trên tài khoản.', 'Collect all 8 unique mascots on your account first.'));
        return;
      }
      gameSound.victoryFanfare();
      if (d.voucherCode) setPendingVoucherCode(d.voucherCode);
      showToast(
        t(
          `Chúc mừng! Đã đổi mã ${d.voucherCode} (-150.000₫) + 200 điểm ROAR!`,
          `Redeemed ${d.voucherCode} (-150,000₫) + 200 ROAR pts!`
        )
      );
      await Promise.all([loadAlbum(), refreshUser()]);
    } finally {
      setRedeeming(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#131F19] p-6 text-center text-xs">
        {t('Đang mở Album 8 Linh Vật ROAR...', 'Opening 8 Mascots Blind-Box Album...')}
      </div>
    );
  }
  if (!data) return null;

  const effectiveInventory: Record<string, number> = {};
  data.cards.forEach((c) => {
    effectiveInventory[c.id] = (data.inventory[c.id] || 0) + (localBonusCards[c.id] || 0);
  });
  const uniqueOwned = data.cards.filter((c) => (effectiveInventory[c.id] || 0) >= 1).length;
  const canClaimHalfSet = uniqueOwned >= 4;
  const canRedeemSet = uniqueOwned >= data.cards.length;
  const progressPct = Math.min(100, Math.round((uniqueOwned / Math.max(1, data.cards.length)) * 100));

  return (
    <div className="space-y-5">
      {/* Incoming Friend Gift Card Banner */}
      {data.incomingGift && data.incomingGift.card && (
        <div className="rounded-2xl bg-gradient-to-r from-[#004422] to-[#0B3B28] text-white p-4 sm:p-5 border border-[#E6C987]/50 flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-black/30 border border-[#E6C987]/50 flex items-center justify-center text-2xl shrink-0">
              {data.incomingGift.card.emoji}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
                {t('Quà Tặng Thẻ Linh Vật Từ Bạn Bè', 'Mascot Card Gift From A Friend')}
              </p>
              <h4 className="text-base font-black">
                {data.incomingGift.senderName} {t('gửi tặng bạn thẻ', 'gifted you')}{' '}
                <span className="text-[#FDE047]">
                  {lang === 'vi' ? data.incomingGift.card.nameVi : data.incomingGift.card.nameEn}
                </span>
              </h4>
            </div>
          </div>
          {!data.incomingGift.isSelf && (
            <button
              type="button"
              onClick={handleClaimIncomingGift}
              className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-xs font-black cursor-pointer"
            >
              {t('Nhận Thẻ Vào Album Ngay', 'Claim Card Now')}
            </button>
          )}
        </div>
      )}

      {/* Hero Blind-Box Unboxing Stage */}
      <div className="rounded-2xl border border-[#C6A667]/35 bg-gradient-to-br from-[#0A251A] via-[#0D2E20] to-[#061811] text-white p-5 sm:p-6 space-y-5 shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
              {t('BỘ SƯU TẬP HỘP MÙ · BLIND-BOX 8 LINH VẬT', 'BLIND-BOX COLLECTION · 8 HIGHLAND MASCOTS')}
            </p>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight">
              {t('Sưu Tập Đủ 8 Linh Vật → Đổi Voucher 150.000₫ + 200 Điểm', 'Collect All 8 Mascots → Redeem 150K Voucher + 200 Pts')}
            </h3>
            <p className="text-xs text-white/75 leading-relaxed">
              {t(
                'Mỗi ngày tặng miễn phí 1 Hộp Mù. Có thẻ trùng (x2 trở lên)? Bấm "Tặng bạn qua link" để giúp bạn bè ghép bộ và nhận ngay +20 điểm ROAR!',
                'Open 1 free Blind-Box daily. Have duplicate cards (x2+)? Gift them via link to help friends and earn +20 ROAR pts!'
              )}
            </p>
          </div>

          <div className="rounded-xl bg-black/30 border border-white/15 px-4 py-2.5 text-right shrink-0">
            <p className="text-[11px] text-white/65">{t('Tiến độ Album', 'Album Progress')}</p>
            <p className="text-2xl font-black tabular-nums text-[#FDE047]">
              {uniqueOwned} / {data.cards.length}
            </p>
          </div>
        </div>

        {/* 4/8 & 8/8 Milestone Progress Bar */}
        <div className="rounded-xl bg-black/25 border border-white/10 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-white/85">
              {t('Lộ trình mở khoá quà bộ sưu tập', 'Collection Reward Milestones')}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!canClaimHalfSet}
                onClick={handleClaimHalfSet}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  canClaimHalfSet
                    ? 'bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] cursor-pointer'
                    : 'bg-white/10 text-white/45 cursor-not-allowed'
                }`}
              >
                <Ticket className="w-3.5 h-3.5" />
                <span>
                  {halfSetClaimed
                    ? t('Đã nhận 4/8 (ROARBLIND4)', 'Claimed 4/8 (ROARBLIND4)')
                    : t('Mốc 4/8: Mã -10%', '4/8 Milestone: -10% Code')}
                </span>
              </button>
              <span className="text-[11px] text-[#FDE047] font-mono tabular-nums">
                {progressPct}%
              </span>
            </div>
          </div>
          <div className="relative h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#C6A667] via-[#E8CA86] to-emerald-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
            <span
              className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-white/50"
              title={t('Mốc 4/8 Linh Vật', '4/8 Milestone')}
            />
          </div>
          <div className="flex items-center justify-between text-[10.5px] text-white/60">
            <span>0/8</span>
            <span className={canClaimHalfSet ? 'text-[#FDE047] font-bold' : ''}>
              4/8 · {t('Mã ROARBLIND4 (-10%)', 'Code ROARBLIND4 (-10%)')}
            </span>
            <span className={canRedeemSet ? 'text-emerald-300 font-bold' : ''}>
              8/8 · {t('Voucher 150K + 200đ', '150K Voucher + 200 pts')}
            </span>
          </div>
        </div>

        {/* Interactive Unbox CTA & Reveal */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-xl bg-black/25 border border-white/10 p-4">
          <div className="md:col-span-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={opening}
              onClick={() => handleOpenBox(!data.freeOpenAvailable)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#C6A667] to-[#E8CA86] hover:brightness-105 text-[#071A12] text-sm font-black shadow-lg cursor-pointer disabled:opacity-60 transition"
            >
              <PackageOpen className={`w-5 h-5 ${opening ? 'animate-bounce' : ''}`} />
              <span>
                {opening
                  ? t('Đang khui Hộp Mù...', 'Unboxing...')
                  : data.freeOpenAvailable
                    ? t('Khui Hộp Mù Miễn Phí Hôm Nay', 'Open Daily Free Blind-Box')
                    : t(`Khui Thêm Hộp Mù (${data.extraPackCostPts} điểm ROAR)`, `Open Extra Box (${data.extraPackCostPts} ROAR pts)`)}
              </span>
            </button>

            <button
              type="button"
              disabled={!canRedeemSet || redeeming}
              onClick={handleRedeemFullSet}
              className={`inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
                canRedeemSet
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-[#05140E] shadow-lg'
                  : 'bg-white/10 text-white/55 cursor-not-allowed'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>
                {redeeming
                  ? t('Đang đổi quà...', 'Redeeming...')
                  : t('Đổi Bộ 8 Thẻ (150K + 200đ)', 'Redeem Full Set (150K + 200 pts)')}
              </span>
            </button>
          </div>

          <div className="md:col-span-5">
            {pulledCard ? (
              <div
                className="rounded-xl p-3 border border-[#FDE047]/60 flex items-center gap-3 shadow-lg"
                style={{
                  background: `linear-gradient(135deg, ${pulledCard.card.bgFrom}, ${pulledCard.card.bgTo})`,
                }}
              >
                <div className="w-12 h-12 rounded-xl bg-black/35 flex items-center justify-center text-3xl shrink-0">
                  {pulledCard.card.emoji}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#FDE047]">
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {pulledCard.isNew ? t('THẺ MỚI!', 'NEW CARD!') : t('THẺ TRÙNG (CÓ THỂ TẶNG)', 'DUPLICATE (GIFTABLE)')}
                      {pulledCard.source ? ` · ${pulledCard.source}` : ''}
                    </span>
                  </div>
                  <p className="text-sm font-black text-white truncate">
                    {lang === 'vi' ? pulledCard.card.nameVi : pulledCard.card.nameEn}
                  </p>
                  <p className="text-[11px] text-white/75 truncate">
                    {lang === 'vi' ? pulledCard.card.coffeeVi : pulledCard.card.coffeeEn}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-white/65">
                {t(
                  'Tỷ lệ rớt: Thường (76%) · Hiếm (17%) · Huyền Thoại Rồng/Kim Quy (7%). Mọi thành viên đều có thể trao đổi thẻ trùng qua link!',
                  'Drop odds: Common (76%) · Rare (17%) · Legendary Dragon/Turtle (7%). Trade duplicates freely with friends!'
                )}
              </p>
            )}
          </div>
        </div>

        {/* GS1 EAN-13 Pack Barcode Redemption Strip */}
        <div className="rounded-xl bg-white/6 border border-[#C6A667]/30 p-3.5 sm:p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FDE047]">
              <ScanBarcode className="w-4 h-4 shrink-0" />
              <span>
                {t(
                  'Quét hoặc nhập mã vạch GS1 trên gói ROAR (893531280xxxx) → Khui thêm Hộp Mù Miễn Phí',
                  'Scan or enter your ROAR pack GS1 barcode (893531280xxxx) → Bonus Free Blind-Box'
                )}
              </span>
            </div>
            {redeemedBarcodes.length > 0 && (
              <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                {t(`Đã xác thực ${redeemedBarcodes.length} gói`, `${redeemedBarcodes.length} packs verified`)}
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={13}
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value.replace(/[^\d]/g, ''))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleRedeemGs1Barcode();
                }
              }}
              placeholder={t('Nhập mã EAN-13 trên bao bì (VD: 8935312800012)', 'Enter 13-digit pack barcode (e.g. 8935312800012)')}
              className="flex-1 px-3.5 py-2 rounded-lg bg-black/35 border border-white/15 text-xs sm:text-sm font-mono text-white placeholder:text-white/40 focus:outline-none focus:border-[#C6A667]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={opening || barcodeInput.length < 13}
                onClick={() => handleRedeemGs1Barcode()}
                className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-xs font-black cursor-pointer disabled:opacity-50 whitespace-nowrap transition"
              >
                {t('Khui Từ Mã Gói', 'Redeem Pack')}
              </button>
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition"
              >
                <Camera className="w-3.5 h-3.5 text-[#E8CA86]" />
                <span>{t('Quét Camera', 'Scan Camera')}</span>
              </button>
            </div>
          </div>
          <p className="text-[11px] text-white/55">
            {t(
              'Mỗi mã vạch sản phẩm ROAR COFFEE chuẩn GS1 Việt Nam (đầu số 893531280) được quy đổi 1 lần khui thẻ Linh Vật cộng thêm vào bộ sưu tập.',
              'Each genuine Vietnam GS1 ROAR COFFEE barcode (prefix 893531280) unlocks 1 bonus Blind-Box reveal.'
            )}
          </p>
        </div>

        {recentGiftLink && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-emerald-200 truncate">
              {t(`Link tặng thẻ ${recentGiftLink.cardName}: `, `Gift link for ${recentGiftLink.cardName}: `)}
              <strong className="font-mono text-white">{recentGiftLink.url}</strong>
            </span>
            <button
              type="button"
              onClick={async () => {
                await copyShareText(recentGiftLink.url);
                showToast(t('Đã sao chép lại link tặng thẻ!', 'Copied gift link again!'));
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-400 text-[#05140E] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Copy className="w-3 h-3" />
              {t('Chép link', 'Copy')}
            </button>
          </div>
        )}
      </div>

      {/* 8-Card Collection Binder Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {data.cards.map((card) => {
          const qty = effectiveInventory[card.id] || 0;
          const serverQty = data.inventory[card.id] || 0;
          const owned = qty > 0;
          const rarityLabel =
            card.rarity === 'legendary'
              ? t('Huyền Thoại', 'Legendary')
              : card.rarity === 'rare'
                ? t('Hiếm', 'Rare')
                : t('Thường', 'Common');

          return (
            <div
              key={card.id}
              className={`rounded-2xl p-3.5 border transition-all flex flex-col justify-between gap-2.5 ${
                owned
                  ? 'text-white shadow-md border-[#C6A667]/50'
                  : 'bg-white dark:bg-[#131F19] border-[#202020]/10 dark:border-white/10 text-[#202020]/65 dark:text-white/50'
              }`}
              style={
                owned
                  ? { background: `linear-gradient(155deg, ${card.bgFrom}, ${card.bgTo})` }
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider">
                <span style={owned ? { color: card.accentHex } : undefined}>
                  {card.code} · {rarityLabel}
                </span>
                {owned ? (
                  <span className="px-1.5 py-0.5 rounded bg-black/40 text-[#FDE047] font-mono tabular-nums">
                    ×{qty}
                  </span>
                ) : (
                  <span className="opacity-55">{t('Chưa mở', 'Locked')}</span>
                )}
              </div>

              <div className="py-2 text-center">
                <div
                  className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center text-3xl ${
                    owned ? 'bg-black/30 ring-1 ring-white/20' : 'bg-[#202020]/8 dark:bg-white/5 grayscale opacity-40'
                  }`}
                >
                  {card.emoji}
                </div>
                <h4 className={`mt-2 text-xs sm:text-sm font-black ${owned ? 'text-white' : ''}`}>
                  {lang === 'vi' ? card.nameVi : card.nameEn}
                </h4>
                <p className={`text-[11px] mt-0.5 ${owned ? 'text-white/75' : 'opacity-70'}`}>
                  {lang === 'vi' ? card.coffeeVi : card.coffeeEn}
                </p>
              </div>

              {serverQty >= 2 ? (
                <button
                  type="button"
                  disabled={giftingId === card.id}
                  onClick={() => handleGiftDuplicate(card)}
                  className="w-full py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#D8B978] text-[#071A12] text-[11px] font-black inline-flex items-center justify-center gap-1 cursor-pointer transition"
                >
                  <Share2 className="w-3 h-3" />
                  <span>{giftingId === card.id ? t('Đang tạo...', 'Creating...') : t('Tặng thẻ dư (+20đ)', 'Gift Dup (+20 pts)')}</span>
                </button>
              ) : owned ? (
                <div className="w-full py-1.5 rounded-lg bg-white/10 text-emerald-200 text-[11px] font-bold inline-flex items-center justify-center gap-1">
                  <Check className="w-3 h-3" />
                  {t('Đã sở hữu', 'Collected')}
                </div>
              ) : (
                <div className="w-full py-1.5 rounded-lg bg-[#202020]/5 dark:bg-white/5 text-[11px] font-semibold text-center opacity-70 inline-flex items-center justify-center gap-1">
                  <Gift className="w-3 h-3" />
                  {t('Khui hộp để săn', 'Unbox to find')}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setScannerOpen(false);
          setBarcodeInput(code);
          handleRedeemGs1Barcode(code);
        }}
      />
    </div>
  );
};

export default MascotBlindBoxAlbum;
