import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarPlus,
  Check,
  Coffee,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  MapPin,
  Search,
  Send,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { AdaptiveLogo } from '../AdaptiveLogo';
import { WaxSealBadge } from './WaxSealBadge';
import {
  ROAR_8_PERSONALITIES,
  VIETNAM_HOLIDAY_PRESETS,
  type CoffeeGiftClaimRecord,
  type DigitalGiftCardRecord,
  type GroupGiftBoardRecord,
  type VietnamHolidayPreset,
} from '../../lib/roarGiftCatalog';

const fmtVnd = (n: number) => `${Math.round(Number(n || 0)).toLocaleString('vi-VN')} ₫`;

const CARD_SKINS: Array<{
  id: 'emerald_gold' | 'obsidian_reserve' | 'ivory_heritage';
  nameVi: string;
  nameEn: string;
  bg: string;
  text: string;
}> = [
  {
    id: 'emerald_gold',
    nameVi: 'Ngọc Lục Bảo & Vàng Kim',
    nameEn: 'Emerald & Gold',
    bg: 'bg-gradient-to-br from-[#0F3322] via-[#0B2318] to-[#1A1610]',
    text: 'text-[#F8F5EF]',
  },
  {
    id: 'obsidian_reserve',
    nameVi: 'Hắc Diện Thạch Reserve',
    nameEn: 'Obsidian Reserve',
    bg: 'bg-gradient-to-br from-[#181615] via-[#262018] to-[#0E0D0C]',
    text: 'text-[#F8F5EF]',
  },
  {
    id: 'ivory_heritage',
    nameVi: 'Ngà Di Sản Cao Nguyên',
    nameEn: 'Ivory Heritage',
    bg: 'bg-gradient-to-br from-[#F7F1E4] via-[#EFE4CC] to-[#E2D0AC]',
    text: 'text-[#18281E]',
  },
];

// ============================================================================
// 1. PHASE 3: DIGITAL GIFT CARD LEDGER STUDIO (/gift/cards)
// ============================================================================
export const DigitalGiftCardStudioPanel: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, apiFetch, showToast } = useStore();

  const [amountVnd, setAmountVnd] = useState<number>(500_000);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [skin, setSkin] = useState<'emerald_gold' | 'obsidian_reserve' | 'ivory_heritage'>('emerald_gold');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [buyerName, setBuyerName] = useState(user?.fullName || '');
  const [message, setMessage] = useState('');
  const [createCompanion, setCreateCompanion] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [issuedCard, setIssuedCard] = useState<DigitalGiftCardRecord | null>(null);

  const [myCards, setMyCards] = useState<DigitalGiftCardRecord[]>([]);
  const [lookupCode, setLookupCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookedCard, setLookedCard] = useState<DigitalGiftCardRecord | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    if (user?.fullName && !buyerName) setBuyerName(user.fullName);
  }, [user?.fullName, buyerName]);

  const loadMyCards = async () => {
    if (!user) return;
    try {
      const res = await apiFetch('/api/gift/digital-cards/mine');
      if (res.ok) {
        const d = await res.json();
        setMyCards(Array.isArray(d.cards) ? d.cards : []);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadMyCards();
  }, [user?.id]);

  const effectiveAmount = customAmount ? Math.max(50_000, Math.min(10_000_000, Number(customAmount) || 0)) : amountVnd;
  const activeSkin = CARD_SKINS.find((s) => s.id === skin) || CARD_SKINS[0];

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      showToast(t('Vui lòng nhập tên người nhận thẻ.', 'Please enter recipient name.'));
      return;
    }
    setIssuing(true);
    try {
      const res = await apiFetch('/api/gift/digital-cards/issue', {
        method: 'POST',
        body: JSON.stringify({
          recipientName: recipientName.trim(),
          recipientEmail: recipientEmail.trim(),
          buyerName: buyerName.trim() || user?.fullName || 'ROAR Member',
          amountVnd: effectiveAmount,
          skin,
          message: message.trim(),
          createCompanionCard: createCompanion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Issue failed');
      setIssuedCard(data.card);
      setLookupCode(data.card.card_code);
      showToast(t(`Đã phát hành Thẻ Quà Tặng ${data.card.card_code}!`, `Issued Digital Gift Card ${data.card.card_code}!`));
      loadMyCards();
    } catch (err: any) {
      showToast(err?.message || t('Không thể phát hành thẻ.', 'Could not issue card.'));
    } finally {
      setIssuing(false);
    }
  };

  const handleLookup = async (codeOverride?: string) => {
    const code = (codeOverride || lookupCode).trim().toUpperCase();
    if (!code) return;
    setLookingUp(true);
    try {
      const res = await apiFetch('/api/gift/digital-cards/lookup', {
        method: 'POST',
        body: JSON.stringify({ cardCode: code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Not found');
      setLookedCard(data.card);
    } catch (err: any) {
      setLookedCard(null);
      showToast(err?.message || t('Không tìm thấy mã thẻ.', 'Gift card code not found.'));
    } finally {
      setLookingUp(false);
    }
  };

  const handleRedeem = async () => {
    if (!lookedCard || lookedCard.remaining_balance_vnd <= 0) return;
    setRedeeming(true);
    try {
      const res = await apiFetch('/api/gift/digital-cards/redeem', {
        method: 'POST',
        body: JSON.stringify({
          cardCode: lookedCard.card_code,
          amountVnd: lookedCard.remaining_balance_vnd,
          redeemToWallet: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Redeem failed');
      setLookedCard(data.card);
      showToast(
        t(
          `Đã quy đổi ${fmtVnd(data.redeemedVnd)} từ thẻ ${lookedCard.card_code} vào Ví ROAR!`,
          `Redeemed ${fmtVnd(data.redeemedVnd)} from ${lookedCard.card_code} to your ROAR Wallet!`
        )
      );
      loadMyCards();
    } catch (err: any) {
      showToast(err?.message || t('Không thể quy đổi thẻ.', 'Redemption failed.'));
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Live Issuance Form */}
        <form
          onSubmit={handleIssue}
          className="lg:col-span-7 rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#E6C987]">
                {t('Phase 3 · Phát Hành Thẻ Trả Trước Điện Tử', 'Phase 3 · Instant Prepaid Card Ledger')}
              </p>
              <h2 className="font-serif text-xl font-bold mt-0.5">
                {t('Tạo ROAR Digital Gift Card Ngay Lập Tức', 'Issue a Live ROAR Digital Gift Card')}
              </h2>
            </div>
            <CreditCard className="w-5 h-5 text-[#C6A667] shrink-0" />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold">{t('Chọn mệnh giá (VNĐ)', 'Select Denomination (VND)')}</label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {[100_000, 200_000, 500_000, 1_000_000, 2_000_000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setAmountVnd(val);
                    setCustomAmount('');
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                    !customAmount && amountVnd === val
                      ? 'bg-[#00552B] text-white'
                      : 'border border-[#202020]/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {(val / 1000).toLocaleString('vi-VN')}K
                </button>
              ))}
            </div>
            <input
              type="number"
              min={50000}
              max={10000000}
              step={10000}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              placeholder={t('Hoặc nhập mệnh giá tùy chọn (50.000 - 10.000.000 đ)', 'Or custom amount (50,000 - 10,000,000 VND)')}
              className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs tabular-nums"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold">{t('Giao diện thẻ', 'Card Finish')}</label>
            <div className="flex flex-wrap gap-2">
              {CARD_SKINS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSkin(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    skin === s.id
                      ? 'bg-[#C6A667] text-[#141414] font-bold'
                      : 'border border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  {lang === 'vi' ? s.nameVi : s.nameEn}
                </button>
              ))}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Tên người nhận *', 'Recipient Name *')}</label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={t('VD: Nguyễn Minh Anh', 'e.g. Alex Tran')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Tên người tặng', 'Your Name')}</label>
              <input
                type="text"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder={t('Tên hiển thị trên thẻ', 'Displayed on card')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Email người nhận (tuỳ chọn)', 'Recipient Email (optional)')}</label>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="email@domain.com"
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={createCompanion}
                onChange={(e) => setCreateCompanion(e.target.checked)}
                className="rounded accent-[#00552B]"
              />
              <span>{t('Tự động tạo kèm Thiệp Sáp Vàng', 'Auto-pair a Wax-Seal e-Card')}</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('Lời chúc đính kèm', 'Personal Message')}</label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t('Chúc bạn luôn tỉnh táo, bản lĩnh và tràn đầy cảm hứng!', 'Wishing you bold mornings and inspiring cups!')}
              className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={issuing}
            className="w-full py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-bold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-[#E6C987]" />
            <span>
              {issuing
                ? t('Đang phát hành thẻ...', 'Issuing card...')
                : t(`Phát Hành Thẻ ${fmtVnd(effectiveAmount)}`, `Issue ${fmtVnd(effectiveAmount)} Card`)}
            </span>
          </button>
        </form>

        {/* Right: Live Card Preview + Lookup & Redeem */}
        <div className="lg:col-span-5 space-y-5">
          <div className={`rounded-2xl border border-[#C6A667]/50 ${activeSkin.bg} ${activeSkin.text} p-5 shadow-lg space-y-4`}>
            <div className="flex items-center justify-between">
              <AdaptiveLogo
                variant="horizontal"
                surface={skin === 'ivory_heritage' ? 'light' : 'dark'}
                darkTone="gold"
                size="2xs"
              />
              <span className="text-[10px] font-mono tracking-widest opacity-80">DIGITAL GIFT CARD</span>
            </div>
            <div className="py-2 border-y border-current/15 flex items-end justify-between gap-2">
              <div>
                <p className="text-[11px] opacity-70">{t('Giá trị quy đổi', 'Prepaid Value')}</p>
                <p className="font-serif text-2xl sm:text-3xl font-bold tabular-nums text-[#C6A667]">
                  {fmtVnd(effectiveAmount)}
                </p>
              </div>
              <WaxSealBadge sealCode="roar_logo" finish="gold" size="sm" />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="truncate">
                {t('Gửi:', 'To:')} <strong>{recipientName || t('Tên người nhận', 'Recipient')}</strong>
              </span>
              <span className="font-mono text-[11px] opacity-80">
                {issuedCard?.card_code || 'ROAR-GC-XXXX-XXXX'}
              </span>
            </div>
          </div>

          {issuedCard && (
            <div className="rounded-xl border border-[#00552B]/35 bg-[#00552B]/10 dark:bg-[#00552B]/25 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#00552B] dark:text-[#7CE0A8]">
                {t('Thẻ Quà Tặng đã kích hoạt thành công!', 'Digital Gift Card Activated!')}
              </p>
              <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#0F1B15] rounded-lg px-3 py-2 border border-[#202020]/10 dark:border-white/10">
                <span className="font-mono text-sm font-bold">{issuedCard.card_code}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(issuedCard.card_code);
                    showToast(t('Đã sao chép mã thẻ!', 'Copied gift card code!'));
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#00552B] dark:text-[#E6C987] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" /> {t('Chép mã', 'Copy')}
                </button>
              </div>
              {issuedCard.linked_gift_id && (
                <Link
                  to={`/gift/${issuedCard.linked_gift_id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00552B] dark:text-[#E6C987] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {t('Mở Thiệp Sáp Vàng đính kèm thẻ →', 'Open Companion Wax-Seal Card →')}
                </Link>
              )}
            </div>
          )}

          {/* Lookup & Redeem Box */}
          <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
            <h3 className="font-serif text-base font-bold flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#C6A667]" />
              {t('Tra Cứu Số Dư & Quy Đổi Vào Ví ROAR', 'Check Balance & Redeem to Wallet')}
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                placeholder="ROAR-GC-XXXX-XXXX"
                className="flex-1 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs font-mono uppercase"
              />
              <button
                type="button"
                disabled={lookingUp}
                onClick={() => handleLookup()}
                className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {lookingUp ? '...' : t('Kiểm tra', 'Lookup')}
              </button>
            </div>

            {lookedCard && (
              <div className="rounded-xl border border-[#C6A667]/40 bg-[#C6A667]/10 p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold">{lookedCard.card_code}</span>
                  <span className="font-bold uppercase text-[#00552B] dark:text-[#E6C987]">{lookedCard.status}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span>{t('Số dư khả dụng:', 'Available Balance:')}</span>
                  <strong className="font-mono tabular-nums text-[#00552B] dark:text-[#E6C987]">
                    {fmtVnd(lookedCard.remaining_balance_vnd)} / {fmtVnd(lookedCard.initial_balance_vnd)}
                  </strong>
                </div>
                <p className="text-[11px] opacity-75">
                  {t('Người nhận:', 'Recipient:')} {lookedCard.recipient_name} · {t('HSD:', 'Expires:')} {lookedCard.expires_at || '365d'}
                </p>
                {lookedCard.status === 'active' && lookedCard.remaining_balance_vnd > 0 && (
                  <button
                    type="button"
                    disabled={redeeming}
                    onClick={handleRedeem}
                    className="w-full py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
                  >
                    {redeeming
                      ? t('Đang quy đổi...', 'Redeeming...')
                      : t(`Quy Đổi ${fmtVnd(lookedCard.remaining_balance_vnd)} Vào Ví ROAR`, `Redeem ${fmtVnd(lookedCard.remaining_balance_vnd)} to Wallet`)}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {myCards.length > 0 && (
        <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#16221C] p-5 space-y-3">
          <h3 className="font-serif text-base font-bold">
            {t(`Thẻ Quà Tặng Bạn Đã Phát Hành (${myCards.length})`, `Your Issued Digital Cards (${myCards.length})`)}
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {myCards.slice(0, 6).map((c) => (
              <div key={c.card_code} className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">{c.card_code}</span>
                  <span className="opacity-70">{c.status}</span>
                </div>
                <p className="font-semibold">{c.recipient_name}</p>
                <p className="font-mono tabular-nums font-bold">
                  {fmtVnd(c.remaining_balance_vnd)} <span className="opacity-55 font-normal">/ {fmtVnd(c.initial_balance_vnd)}</span>
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setLookupCode(c.card_code);
                      handleLookup(c.card_code);
                    }}
                    className="text-[#00552B] dark:text-[#E6C987] font-semibold hover:underline cursor-pointer"
                  >
                    {t('Xem chi tiết', 'Inspect')}
                  </button>
                  {c.linked_gift_id && (
                    <Link to={`/gift/${c.linked_gift_id}`} className="opacity-75 hover:underline">
                      {t('Mở thiệp →', 'Open Card →')}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 2. PHASE 3: BUY SOMEONE A COFFEE — SENDER MODAL & RECIPIENT ADDRESS CLAIM
// ============================================================================
export const BuyCoffeeGiftModal: React.FC<{
  product: { slug: string; name: string; variantLabel: string; priceVnd: number } | null;
  onClose: () => void;
}> = ({ product, onClose }) => {
  const { t } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const [recipientName, setRecipientName] = useState('');
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{ claim: CoffeeGiftClaimRecord; sharePath: string } | null>(null);

  if (!product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/gift/coffee-gift', {
        method: 'POST',
        body: JSON.stringify({
          senderName: senderName.trim() || user?.fullName || 'ROAR Friend',
          recipientName: recipientName.trim(),
          productSlug: product.slug,
          productName: product.name,
          variantLabel: product.variantLabel,
          priceVnd: product.priceVnd,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setCreated({ claim: data.claim, sharePath: data.sharePath });
      showToast(t('Đã tạo link tặng cà phê! Gửi link để người nhận tự nhập địa chỉ giao hàng.', 'Coffee gift link ready! Share it so recipient can enter their address.'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể tạo quà tặng cà phê.', 'Could not create coffee gift.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fullShareUrl = created ? `${window.location.origin}${created.sharePath}` : '';

  return (
    <div className="fixed inset-0 z-[140] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#14201A] border border-[#C6A667]/40 p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#E6C987]">
              {t('Phase 3 · Mua Tặng Cà Phê Không Cần Biết Trước Địa Chỉ', 'Phase 3 · Buy Someone a Coffee (Recipient Enters Address)')}
            </p>
            <h3 className="font-serif text-xl font-bold mt-0.5">{product.name}</h3>
            <p className="text-xs opacity-70 tabular-nums">
              {product.variantLabel} · {fmtVnd(product.priceVnd)}
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {created ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#00552B]/30 bg-[#00552B]/10 p-4 space-y-2 text-xs">
              <p className="font-bold text-[#00552B] dark:text-[#7CE0A8]">
                {t('Đã sẵn sàng! Gửi link hoặc mã bên dưới cho người nhận:', 'Ready! Send this link or code to your recipient:')}
              </p>
              <p className="font-mono text-sm font-bold">{created.claim.claim_code}</p>
              <p className="break-all opacity-80">{fullShareUrl}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(fullShareUrl);
                  showToast(t('Đã chép link nhận cà phê!', 'Copied coffee gift link!'));
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> {t('Chép Link Gửi Người Nhận', 'Copy Recipient Link')}
              </button>
              <Link
                to={created.sharePath}
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-[#C6A667]/60 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" /> {t('Xem Thiệp', 'Preview')}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Tên người nhận *', 'Recipient Name *')}</label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={t('VD: Anh Tuấn, Chị Hương...', 'e.g. Minh, Sarah...')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Tên của bạn', 'Your Name')}</label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('Lời nhắn gửi kèm ly cà phê', 'Personal Note')}</label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('Mời bạn một mẻ cà phê đặc sản ROAR — nhập địa chỉ để xưởng rang giao tận nơi nhé!', 'Enjoy a freshly roasted ROAR coffee on me — just enter your shipping address!')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <Coffee className="w-4 h-4 text-[#E6C987]" />
              <span>{submitting ? t('Đang tạo...', 'Creating...') : t('Tạo Link Tặng Cà Phê + Thiệp Sáp Vàng', 'Create Claimable Coffee Gift Link')}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const CoffeeRecipientAddressClaimCard: React.FC<{
  initialClaimCode?: string;
  compact?: boolean;
}> = ({ initialClaimCode = '', compact = false }) => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();
  const [codeInput, setCodeInput] = useState(initialClaimCode);
  const [claim, setClaim] = useState<CoffeeGiftClaimRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [grind, setGrind] = useState<'whole_bean' | 'phin' | 'pour_over' | 'espresso'>('phin');
  const [saving, setSaving] = useState(false);

  const fetchClaim = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/gift/coffee-gift/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Not found');
      setClaim(data.claim);
    } catch (err: any) {
      setClaim(null);
      if (!initialClaimCode) showToast(err?.message || t('Không tìm thấy mã nhận cà phê.', 'Coffee gift code not found.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialClaimCode) fetchClaim(initialClaimCode);
  }, [initialClaimCode]);

  const handleSubmitAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claim) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/gift/coffee-gift/${encodeURIComponent(claim.claim_code)}/claim-address`, {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), address: address.trim(), grindPreference: grind }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setClaim(data.claim);
      showToast(t('Đã xác nhận địa chỉ nhận cà phê! Xưởng rang ROAR sẽ sớm giao tận tay bạn.', 'Shipping address confirmed! ROAR Roastery will dispatch your coffee soon.'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể lưu địa chỉ.', 'Could not save address.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#C6A667]/45 bg-white dark:bg-[#16221C] p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#E6C987]">
            {t('Nhận Cà Phê Được Bạn Bè Mua Tặng · Buy Someone a Coffee', 'Claim a Gifted Coffee · Recipient Shipping Form')}
          </p>
          <h3 className="font-serif text-lg font-bold">
            {claim
              ? t(`${claim.sender_name} mời bạn: ${claim.product_name}`, `${claim.sender_name} gifted you: ${claim.product_name}`)
              : t('Nhập Mã Quà Cà Phê Để Chọn Gu Xay & Địa Chỉ Giao', 'Enter Your Coffee Gift Code to Claim Delivery')}
          </h3>
        </div>
        {!initialClaimCode && (
          <div className="flex gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="ROAR-CAFE-XXXXXX"
              className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-1.5 text-xs font-mono uppercase w-44"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => fetchClaim(codeInput)}
              className="px-3.5 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              {loading ? '...' : t('Mở Quà', 'Claim')}
            </button>
          </div>
        )}
      </div>

      {claim && (
        claim.status === 'address_submitted' || claim.status === 'shipped' ? (
          <div className="rounded-xl bg-[#00552B]/10 border border-[#00552B]/30 p-4 text-xs space-y-1.5">
            <p className="font-bold text-[#00552B] dark:text-[#7CE0A8] flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              {claim.status === 'shipped'
                ? t('Xưởng rang ROAR đã xuất kho gửi cà phê cho bạn!', 'ROAR Roastery has shipped your coffee!')
                : t('Đã tiếp nhận địa chỉ giao hàng & gu xay của bạn!', 'Your shipping address & grind preference are confirmed!')}
            </p>
            <p>
              {t('Sản phẩm:', 'Product:')} <strong>{claim.product_name}</strong> ({claim.variant_label}) · {t('Gu xay:', 'Grind:')} <strong>{claim.grind_preference}</strong>
            </p>
            <p className="opacity-80">
              {t('Giao tới:', 'Ship to:')} {claim.recipient_address} · {claim.recipient_phone}
            </p>
            {claim.tracking_code && (
              <p className="font-mono font-bold text-[#00552B] dark:text-[#E6C987]">
                {t('Mã vận đơn:', 'Tracking:')} {claim.tracking_code}
              </p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitAddress} className={`grid ${compact ? 'grid-cols-1' : 'sm:grid-cols-12'} gap-3`}>
            <div className={compact ? '' : 'sm:col-span-4'}>
              <label className="block text-xs font-semibold mb-1">{t('Số điện thoại nhận hàng *', 'Phone Number *')}</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="09xx xxx xxx"
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
            <div className={compact ? '' : 'sm:col-span-4'}>
              <label className="block text-xs font-semibold mb-1">{t('Chọn kiểu xay phù hợp', 'Grind Preference')}</label>
              <select
                value={grind}
                onChange={(e) => setGrind(e.target.value as any)}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-3 py-2 text-xs"
              >
                <option value="phin">{t('Xay Phin Truyền Thống', 'Vietnamese Phin Grind')}</option>
                <option value="whole_bean">{t('Nguyên Hạt Rang Mới', 'Whole Bean')}</option>
                <option value="pour_over">{t('Xay Pour-over / V60', 'Pour-Over / V60')}</option>
                <option value="espresso">{t('Xay Pha Máy Espresso', 'Espresso Fine')}</option>
              </select>
            </div>
            <div className={compact ? '' : 'sm:col-span-4'}>
              <label className="block text-xs font-semibold mb-1">{t('Địa chỉ giao hàng *', 'Shipping Address *')}</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={t('Số nhà, đường, quận/huyện, tỉnh/TP', 'Street, District, City')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
              />
            </div>
            <div className={compact ? '' : 'sm:col-span-12'}>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#E6C987]" />
                <span>{saving ? t('Đang xác nhận...', 'Submitting...') : t('Xác Nhận Địa Chỉ Nhận Cà Phê Miễn Phí', 'Confirm Free Coffee Delivery Address')}</span>
              </button>
            </div>
          </form>
        )
      )}
    </div>
  );
};

// ============================================================================
// 3. PHASE 4: GIFT CALENDAR AUTO-PILOT PRESETS & .ICS EXPORT
// ============================================================================
export const CalendarPhase4AutoPilotBar: React.FC<{
  events: Array<{
    id: number;
    recipient_name: string;
    occasion_code: string;
    event_title: string;
    event_date: string;
    notes?: string;
  }>;
  onSelectPreset: (preset: VietnamHolidayPreset, nextDateIso: string) => void;
}> = ({ events, onSelectPreset }) => {
  const { lang, t } = useI18n();
  const { showToast } = useStore();

  const computeNextIso = (month: number, day: number) => {
    const now = new Date();
    let year = now.getFullYear();
    const candidate = new Date(year, month - 1, day);
    if (candidate.getTime() < now.getTime() - 86400_000) year += 1;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const handleExportIcs = () => {
    if (events.length === 0) {
      showToast(t('Hãy thêm ít nhất 1 sự kiện trước khi xuất file .ics.', 'Add at least 1 event before exporting .ics.'));
      return;
    }
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//ROAR Coffee//Gift Calendar Auto-Pilot//VI',
    ];
    for (const ev of events) {
      const ymd = String(ev.event_date || '').replace(/-/g, '').slice(0, 8);
      if (ymd.length !== 8) continue;
      lines.push(
        'BEGIN:VEVENT',
        `UID:roar-gift-${ev.id}@roarcoffee.vn`,
        `DTSTART;VALUE=DATE:${ymd}`,
        `SUMMARY:${ev.event_title} — ${ev.recipient_name} (ROAR Gift)`,
        `DESCRIPTION:${(ev.notes || 'Gửi thiệp sáp vàng & cà phê ROAR tại roarcoffee.vn/gift/studio').replace(/\n/g, ' ')}`,
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'roar-gift-calendar.ics';
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('Đã tải file lịch .ics (tương thích Apple Calendar & Google Calendar)!', 'Exported .ics calendar file!'));
  };

  return (
    <div className="rounded-2xl border border-[#C6A667]/35 bg-white dark:bg-[#16221C] p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#E6C987]">
            {t('Phase 4 · Tự Động Hoá Lịch Lễ Việt Nam & Đồng Bộ Lịch Cá Nhân', 'Phase 4 · Vietnam Holiday Presets & Calendar Sync')}
          </p>
          <p className="text-xs opacity-75">
            {t('Chạm 1 nút để điền nhanh ngày lễ lớn vào biểu mẫu nhắc tặng quà hoặc tải file .ics về điện thoại.', 'One tap to pre-fill major gifting holidays or export all reminders to Apple / Google Calendar.')}
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportIcs}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#E6C987] text-xs font-bold cursor-pointer hover:bg-[#00552B]/5 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t('Xuất file .ics (Apple/Google)', 'Export .ics Calendar')}</span>
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {VIETNAM_HOLIDAY_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelectPreset(p, computeNextIso(p.month, p.day))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5F2EA] dark:bg-[#0F1B15] border border-[#202020]/10 dark:border-white/10 hover:border-[#C6A667] text-xs font-semibold cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-[#C6A667]" />
            <span>{lang === 'vi' ? p.title_vi : p.title_en}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 4. PHASE 4: COLLABORATIVE GROUP GIFT SIGNING WALL (THIỆP ĐỒNG KÝ TÊN TẬP THỂ)
// ============================================================================
export const GroupGiftBoardPanel: React.FC<{ initialBoardCode?: string }> = ({ initialBoardCode = '' }) => {
  const { lang, t } = useI18n();
  const { user, apiFetch, showToast } = useStore();

  const [title, setTitle] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [creatorName, setCreatorName] = useState(user?.fullName || '');
  const [firstMessage, setFirstMessage] = useState('');
  const [creating, setCreating] = useState(false);

  const [lookupCode, setLookupCode] = useState(initialBoardCode);
  const [activeBoard, setActiveBoard] = useState<GroupGiftBoardRecord | null>(null);
  const [signerName, setSignerName] = useState(user?.fullName || '');
  const [signerRole, setSignerRole] = useState('');
  const [signerPersonality, setSignerPersonality] = useState('P01');
  const [signerMessage, setSignerMessage] = useState('');
  const [signing, setSigning] = useState(false);
  const [sealing, setSealing] = useState(false);

  const loadBoard = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    try {
      const res = await apiFetch(`/api/gift/group-boards/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Not found');
      setActiveBoard(data.board);
    } catch (err: any) {
      showToast(err?.message || t('Không tìm thấy bảng đồng ký tên.', 'Group board not found.'));
    }
  };

  useEffect(() => {
    if (initialBoardCode) loadBoard(initialBoardCode);
  }, [initialBoardCode]);

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !recipientName.trim()) return;
    setCreating(true);
    try {
      const res = await apiFetch('/api/gift/group-boards', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          recipientName: recipientName.trim(),
          creatorName: creatorName.trim() || user?.fullName || 'ROAR Team',
          firstMessage: firstMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Create failed');
      setActiveBoard(data.board);
      setLookupCode(data.board.board_code);
      showToast(t(`Đã mở Bảng Đồng Ký Tên ${data.board.board_code}! Chia sẻ link để cả nhóm cùng ký.`, `Opened Group Board ${data.board.board_code}!`));
    } catch (err: any) {
      showToast(err?.message || t('Không thể tạo bảng nhóm.', 'Could not create group board.'));
    } finally {
      setCreating(false);
    }
  };

  const handleSign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBoard || !signerName.trim() || !signerMessage.trim()) return;
    setSigning(true);
    try {
      const res = await apiFetch(`/api/gift/group-boards/${encodeURIComponent(activeBoard.board_code)}/sign`, {
        method: 'POST',
        body: JSON.stringify({
          signerName: signerName.trim(),
          signerRole: signerRole.trim() || t('Thành viên nhóm', 'Teammate'),
          personalityId: signerPersonality,
          message: signerMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sign failed');
      setActiveBoard(data.board);
      setSignerMessage('');
      showToast(t('Đã ghi nhận chữ ký lời chúc của bạn!', 'Added your signature to the group card!'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể ký tên.', 'Could not sign.'));
    } finally {
      setSigning(false);
    }
  };

  const handleSeal = async () => {
    if (!activeBoard) return;
    setSealing(true);
    try {
      const res = await apiFetch(`/api/gift/group-boards/${encodeURIComponent(activeBoard.board_code)}/seal`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Seal failed');
      setActiveBoard({ ...activeBoard, status: 'sealed', sealed_gift_id: data.giftId });
      showToast(t('Đã niêm phong Thiệp Tập Thể thành Thiệp Sáp Vàng chính thức!', 'Group card sealed into an official Wax-Seal Gift Card!'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể niêm phong.', 'Seal failed.'));
    } finally {
      setSealing(false);
    }
  };

  const boardInviteUrl = activeBoard ? `${window.location.origin}/gift/business?board=${activeBoard.board_code}` : '';

  return (
    <section className="rounded-2xl border border-[#C6A667]/40 bg-white dark:bg-[#16221C] p-6 sm:p-7 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#E6C987]">
            {t('Phase 4 · Thiệp Đồng Ký Tên Tập Thể (Collaborative Signing Wall)', 'Phase 4 · Collaborative Group Card Wall')}
          </p>
          <h2 className="font-serif text-2xl font-bold mt-0.5 flex items-center gap-2">
            <Users className="w-5 h-5 text-[#C6A667]" />
            {t('Cả Nhóm Cùng Ký Một Thiệp Sáp Vàng Kỷ Niệm', 'Sign Together on One Keepsake Wax-Seal Card')}
          </h2>
          <p className="text-xs opacity-75 mt-1">
            {t(
              'Phù hợp sinh nhật sếp/đồng nghiệp, chia tay, thăng chức hoặc kỷ niệm thành lập. Mọi thành viên ký lời chúc rồi niêm phong thành 1 link thiệp duy nhất.',
              'Ideal for team birthdays, farewells, promotions & milestones. Everyone signs their note, then seal into one Wax-Seal gift card.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={lookupCode}
            onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
            placeholder="ROAR-GRP-XXXXXX"
            className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs font-mono uppercase w-40"
          />
          <button
            type="button"
            onClick={() => loadBoard(lookupCode)}
            className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#E6C987] text-xs font-bold cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" /> {t('Mở Bảng', 'Open Board')}
          </button>
        </div>
      </div>

      {!activeBoard ? (
        <form onSubmit={handleCreateBoard} className="grid sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold mb-1">{t('Tiêu đề thiệp nhóm *', 'Group Card Title *')}</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('VD: Chúc Mừng Sinh Nhật Anh Nam — Team Marketing', 'e.g. Happy Birthday Alex — Marketing Team')}
              className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('Tên người nhận *', 'Recipient Name *')}</label>
            <input
              type="text"
              required
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder={t('VD: Anh Hoàng Nam', 'e.g. Hoang Nam')}
              className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('Người khởi xướng', 'Organizer Name')}</label>
            <input
              type="text"
              value={creatorName}
              onChange={(e) => setCreatorName(e.target.value)}
              placeholder={t('VD: Minh Thư (HR)', 'e.g. Thu (HR)')}
              className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">{t('Lời chúc mở đầu (tuỳ chọn)', 'Opening Note (optional)')}</label>
            <input
              type="text"
              value={firstMessage}
              onChange={(e) => setFirstMessage(e.target.value)}
              placeholder={t('Chúc anh tuổi mới thật nhiều sức khỏe và cảm hứng!', 'Wishing you an extraordinary year ahead!')}
              className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold cursor-pointer"
            >
              <Gift className="w-4 h-4 text-[#E6C987]" />
              <span>{creating ? t('Đang khởi tạo...', 'Creating...') : t('Mở Bảng Đồng Ký Tên Tập Thể', 'Create Collaborative Group Board')}</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#0B2318] text-[#F8F5EF] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#E6C987]">
                <span className="font-mono font-bold">{activeBoard.board_code}</span>
                <span>·</span>
                <span>{t('Gửi:', 'To:')} {activeBoard.recipient_name}</span>
                <span>·</span>
                <span className="tabular-nums">{activeBoard.signatures?.length || 0} {t('chữ ký', 'signatures')}</span>
              </div>
              <h3 className="font-serif text-xl font-bold">{activeBoard.title}</h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(boardInviteUrl);
                  showToast(t('Đã chép link mời đồng nghiệp cùng ký!', 'Copied teammate signing invite link!'));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#C6A667]/50 text-xs font-bold cursor-pointer hover:bg-white/10"
              >
                <Copy className="w-3.5 h-3.5" /> {t('Mời Nhóm Cùng Ký', 'Copy Invite Link')}
              </button>
              {activeBoard.status === 'sealed' && activeBoard.sealed_gift_id ? (
                <Link
                  to={`/gift/${activeBoard.sealed_gift_id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] text-[#141414] text-xs font-bold"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> {t('Mở Thiệp Sáp Vàng Đã Niêm Phong', 'Open Sealed Wax-Seal Card')}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={sealing || !(activeBoard.signatures && activeBoard.signatures.length > 0)}
                  onClick={handleSeal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {sealing ? t('Đang niêm phong...', 'Sealing...') : t('Niêm Phong & Xuất Thiệp Chung', 'Seal Into Final Card')}
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveBoard(null)}
                className="px-2.5 py-2 rounded-lg border border-white/20 text-xs cursor-pointer hover:bg-white/10"
              >
                {t('Tạo bảng khác', 'New Board')}
              </button>
            </div>
          </div>

          <div className="grid md:grid-cols-12 gap-5">
            {activeBoard.status === 'collecting' && (
              <form onSubmit={handleSign} className="md:col-span-5 rounded-xl border border-[#202020]/10 dark:border-white/10 p-4 space-y-3 h-fit">
                <h4 className="font-bold text-sm">{t('Ký tên & gửi lời chúc của bạn', 'Sign Your Wish')}</h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder={t('Tên của bạn *', 'Your Name *')}
                    className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={signerRole}
                    onChange={(e) => setSignerRole(e.target.value)}
                    placeholder={t('Phòng ban / Quan hệ', 'Team / Role')}
                    className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] opacity-70 mb-1">{t('Linh vật đại diện', 'Mascot Badge')}</label>
                  <select
                    value={signerPersonality}
                    onChange={(e) => setSignerPersonality(e.target.value)}
                    className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-3 py-2 text-xs"
                  >
                    {ROAR_8_PERSONALITIES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id} · {lang === 'vi' ? p.name_vi : p.name_en} ({p.title_en})
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  rows={3}
                  required
                  value={signerMessage}
                  onChange={(e) => setSignerMessage(e.target.value)}
                  placeholder={t('Viết lời chúc chân thành gửi đến người nhận...', 'Write your heartfelt note...')}
                  className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={signing}
                  className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{signing ? t('Đang gửi...', 'Signing...') : t('Gửi Chữ Ký Lên Bảng', 'Add Signature')}</span>
                </button>
              </form>
            )}

            <div className={activeBoard.status === 'collecting' ? 'md:col-span-7' : 'md:col-span-12'}>
              <div className="grid sm:grid-cols-2 gap-3">
                {(activeBoard.signatures || []).map((sig) => {
                  const spirit = ROAR_8_PERSONALITIES.find((p) => p.id === sig.personality_id);
                  return (
                    <div
                      key={sig.id}
                      className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF8F2] dark:bg-[#111D17] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <strong className="text-[#00552B] dark:text-[#E6C987]">{sig.signer_name}</strong>
                        <span className="opacity-65 text-[11px]">
                          {sig.signer_role}{spirit ? ` · ${lang === 'vi' ? spirit.name_vi : spirit.name_en}` : ''}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed">“{sig.message}”</p>
                    </div>
                  );
                })}
                {(!activeBoard.signatures || activeBoard.signatures.length === 0) && (
                  <p className="text-xs opacity-60 col-span-full py-4">
                    {t('Chưa có chữ ký nào. Hãy là người đầu tiên ký tên!', 'No signatures yet. Be the first to sign!')}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
