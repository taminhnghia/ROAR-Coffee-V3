import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Cake,
  Calendar,
  CheckCircle2,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore, type Product } from '../../context/StoreContext';
import { fetchProductsWithFallback } from '../../lib/staticFallback';
import {
  CORPORATE_BOX_TIERS,
  getCorporateVolumeDiscountPct,
  type BudgetGiftRecord,
  type BudgetGiftSelectedItem,
  type CorporateGiftOrderRecord,
  type GiftAutoDispatchRecord,
  type SubscriptionGiftRecord,
} from '../../lib/roarGiftCatalog';

const BUDGET_PRESETS = [250_000, 500_000, 1_000_000, 2_000_000];

const ROAST_STYLE_OPTIONS = [
  { id: 'spirits_discovery' as const, vi: 'Khám Phá 8 Linh Vật (Mỗi tháng 1 vị)', en: '8 Spirits Discovery Rotation' },
  { id: 'robusta_bold' as const, vi: 'Robusta Cao Nguyên Đậm Đà', en: 'Bold Highland Robusta' },
  { id: 'arabica_floral' as const, vi: 'Arabica Cầu Đất Hương Hoa', en: 'Floral Cau Dat Arabica' },
  { id: 'balanced_blend' as const, vi: 'Signature Blend Cân Bằng', en: 'Balanced Signature Blend' },
];

const GRIND_OPTIONS = [
  { id: 'phin' as const, vi: 'Xay Pha Phin', en: 'Phin Filter Grind' },
  { id: 'whole_bean' as const, vi: 'Nguyên Hạt', en: 'Whole Bean' },
  { id: 'pour_over' as const, vi: 'Xay Pour-Over / V60', en: 'Pour-Over Grind' },
  { id: 'espresso' as const, vi: 'Xay Máy Espresso', en: 'Espresso Fine' },
];

// ============================================================================
// 1. BUDGET-CHOICE GIFT STUDIO (Sender Creates ROAR-BDG-XXXXXX)
// ============================================================================
export const BudgetChoiceGiftStudioPanel: React.FC = () => {
  const { t } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [recipientName, setRecipientName] = useState('');
  const [budgetVnd, setBudgetVnd] = useState<number>(500_000);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{ budgetGift: BudgetGiftRecord; sharePath: string } | null>(null);

  useEffect(() => {
    if (user?.fullName && !senderName) setSenderName(user.fullName);
  }, [user?.fullName, senderName]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      showToast(t('Vui lòng nhập tên người nhận.', 'Please enter recipient name.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/gift/budget-gifts/create', {
        method: 'POST',
        body: JSON.stringify({ senderName, recipientName, budgetVnd, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setCreated({ budgetGift: data.budgetGift, sharePath: data.sharePath });
      showToast(t(`Đã tạo Quà Tặng Theo Ngân Sách ${data.budgetGift.budget_code}!`, `Created Budget Gift ${data.budgetGift.budget_code}!`));
    } catch (err: any) {
      showToast(err?.message || t('Không thể tạo quà tặng theo ngân sách.', 'Could not create budget gift.'));
    } finally {
      setSubmitting(false);
    }
  };

  const shareUrl = created ? `${window.location.origin}${created.sharePath}` : '';

  return (
    <section className="rounded-2xl border border-[#C6A667]/40 bg-white dark:bg-[#16221C] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#E6C987]">
            {t('Phase 5 · Tặng Theo Ngân Sách (Budget-Choice Gift)', 'Phase 5 · Budget-Choice Gifting')}
          </p>
          <h3 className="font-serif text-lg sm:text-xl font-bold mt-0.5">
            {t('Tặng Ngân Sách Cà Phê — Người Nhận Tự Chọn Món Đúng Gu', 'Gift a Coffee Budget — Recipient Picks Their Favorites')}
          </h3>
          <p className="text-xs opacity-75 mt-1">
            {t(
              'Bạn chọn hạn mức ngân sách, gửi Thiệp Sáp Vàng. Người nhận mở thiệp sẽ tự chọn các gói cà phê/hạt yêu thích trong hạn mức và nhập địa chỉ nhận hàng.',
              'Pick a budget tier and send a Wax-Seal card. Your recipient chooses any ROAR coffee products within budget and enters their delivery address.'
            )}
          </p>
        </div>
      </div>

      {created ? (
        <div className="rounded-xl border border-[#00552B]/35 bg-[#00552B]/10 p-4 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-[#00552B] dark:text-[#7CE0A8] font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {t('Đã tạo thành công mã ngân sách', 'Created budget gift code')}: <strong className="font-mono">{created.budgetGift.budget_code}</strong> ({created.budgetGift.budget_vnd.toLocaleString('vi-VN')} ₫)
            </span>
          </div>
          <div className="rounded-lg bg-black/5 dark:bg-black/30 px-3 py-2 font-mono text-[11px] break-all">{shareUrl}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                showToast(t('Đã sao chép link quà tặng theo ngân sách!', 'Copied budget gift link!'));
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] text-white font-bold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> {t('Chép Link Gửi Bạn', 'Copy Gift Link')}
            </button>
            <Link
              to={created.sharePath}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C6A667] text-[#00552B] dark:text-[#E6C987] font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5" /> {t('Xem Thiệp & Trang Tự Chọn', 'Open Unboxing View')}
            </Link>
            <button
              type="button"
              onClick={() => { setCreated(null); setRecipientName(''); setNote(''); }}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold cursor-pointer"
            >
              {t('Tạo thêm quà mới', 'Create Another')}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreate} className="grid md:grid-cols-12 gap-3 text-xs">
          <div className="md:col-span-6 space-y-2">
            <label className="block font-semibold">{t('Chọn hạn mức ngân sách', 'Select Budget Tier')}</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BUDGET_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setBudgetVnd(amt)}
                  className={`py-2 rounded-lg border font-mono font-bold cursor-pointer ${
                    budgetVnd === amt
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'border-[#202020]/15 dark:border-white/15 hover:bg-black/5'
                  }`}
                >
                  {(amt / 1000).toLocaleString('vi-VN')}K
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t('Tên người tặng', 'Your name')}
                className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={t('Tên người nhận *', 'Recipient name *')}
                className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2"
              />
            </div>
          </div>
          <div className="md:col-span-6 space-y-2 flex flex-col justify-between">
            <div>
              <label className="block font-semibold mb-1">{t('Lời nhắn gửi kèm Thiệp Sáp Vàng', 'Personal Note')}</label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('VD: Tặng bạn ngân sách chọn đúng dòng cà phê bạn yêu thích nhất nhé!', 'e.g. Pick your favorite ROAR roasts on me!')}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Gift className="w-4 h-4 text-[#E6C987]" />
              {submitting
                ? t('Đang phát hành...', 'Creating...')
                : t(`Tạo Quà Ngân Sách ${budgetVnd.toLocaleString('vi-VN')}₫`, `Create ${budgetVnd.toLocaleString('vi-VN')}₫ Budget Gift`)}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

// ============================================================================
// 2. BUDGET GIFT RECIPIENT SELF-PICKER (Used on Unboxing Page & Shop Lookup)
// ============================================================================
export const BudgetGiftRecipientClaimCard: React.FC<{ initialCode?: string }> = ({ initialCode = '' }) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();
  const [codeInput, setCodeInput] = useState(initialCode);
  const [gift, setGift] = useState<BudgetGiftRecord | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [picked, setPicked] = useState<Record<string, BudgetGiftSelectedItem>>({});
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [grind, setGrind] = useState<'whole_bean' | 'phin' | 'pour_over' | 'espresso'>('phin');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadBudgetGift = useCallback(
    async (rawCode: string) => {
      const clean = rawCode.trim().toUpperCase();
      if (!clean) return;
      setLoading(true);
      try {
        const res = await apiFetch(`/api/gift/budget-gifts/${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Not found');
        setGift(data.budgetGift);
      } catch (err: any) {
        setGift(null);
        if (!initialCode) showToast(err?.message || t('Không tìm thấy mã ngân sách.', 'Budget gift code not found.'));
      } finally {
        setLoading(false);
      }
    },
    [apiFetch, initialCode, showToast, t]
  );

  useEffect(() => {
    if (initialCode) loadBudgetGift(initialCode);
    fetchProductsWithFallback()
      .then((list) => setProducts((list || []).filter((p) => p.category !== 'green_bean' && p.category !== 'gift_voucher').slice(0, 12)))
      .catch(() => {});
  }, [initialCode, loadBudgetGift]);

  const pickedList = useMemo(() => Object.values(picked).filter((it) => it.qty > 0), [picked]);
  const totalPickedVnd = useMemo(() => pickedList.reduce((s, it) => s + it.priceVnd * it.qty, 0), [pickedList]);
  const remainingVnd = gift ? Math.max(0, gift.budget_vnd - totalPickedVnd) : 0;

  const adjustItem = (prod: Product, delta: number) => {
    if (!gift) return;
    const firstVar = prod.variants?.[0];
    const priceVnd = Number(firstVar?.priceVnd || prod.price_vnd || 150_000);
    const current = picked[prod.slug]?.qty || 0;
    const nextQty = Math.max(0, current + delta);
    if (delta > 0 && totalPickedVnd + priceVnd > gift.budget_vnd) {
      showToast(t('Sản phẩm này vượt quá hạn mức ngân sách còn lại.', 'Exceeds remaining gifted budget.'));
      return;
    }
    setPicked((prev) => {
      const next = { ...prev };
      if (nextQty <= 0) {
        delete next[prod.slug];
      } else {
        next[prod.slug] = {
          slug: prod.slug,
          name: lang === 'vi' ? prod.name_vi : prod.name_en,
          variantLabel: firstVar?.label || '250g',
          priceVnd,
          qty: nextQty,
        };
      }
      return next;
    });
  };

  const handleSubmitChoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gift || pickedList.length === 0) {
      showToast(t('Vui lòng chọn ít nhất 1 sản phẩm cà phê.', 'Please pick at least 1 coffee item.'));
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch(`/api/gift/budget-gifts/${encodeURIComponent(gift.budget_code)}/redeem`, {
        method: 'POST',
        body: JSON.stringify({
          items: pickedList,
          recipientPhone: phone,
          recipientAddress: address,
          grindPreference: grind,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setGift(data.budgetGift);
      showToast(t('Đã xác nhận giỏ quà tự chọn! Xưởng rang ROAR sẽ giao sớm nhất.', 'Gift selection confirmed! ROAR Roastery will dispatch soon.'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể lưu lựa chọn.', 'Could not save selection.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#C6A667]/45 bg-[#0F241A] text-[#F8F5EF] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
            {t('Phase 5 · Tự Chọn Cà Phê Theo Ngân Sách Quà Tặng', 'Phase 5 · Recipient Budget Coffee Picker')}
          </p>
          <h3 className="font-serif text-lg font-bold">
            {gift
              ? t(`Ngân sách ${gift.budget_vnd.toLocaleString('vi-VN')}₫ từ ${gift.sender_name}`, `${gift.budget_vnd.toLocaleString('vi-VN')}₫ Gift Budget from ${gift.sender_name}`)
              : t('Nhập Mã Ngân Sách Quà Tặng (ROAR-BDG-...)', 'Enter Budget Gift Code (ROAR-BDG-...)')}
          </h3>
        </div>
        {!initialCode && (
          <div className="flex gap-1.5">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="ROAR-BDG-XXXXXX"
              className="rounded-lg bg-black/35 border border-white/20 px-3 py-1.5 text-xs font-mono uppercase w-44 text-white"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => loadBudgetGift(codeInput)}
              className="px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#141414] text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Search className="w-3.5 h-3.5" /> {t('Mở', 'Load')}
            </button>
          </div>
        )}
      </div>

      {gift && (
        gift.status === 'selected' || gift.status === 'shipped' ? (
          <div className="rounded-xl border border-[#7CE0A8]/35 bg-[#7CE0A8]/10 p-4 space-y-2 text-xs">
            <p className="font-bold text-[#7CE0A8] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {gift.status === 'shipped'
                ? t(`Đơn quà tự chọn đã xuất kho! Mã vận đơn: ${gift.tracking_code || 'ROAR-EXP'}`, `Shipped! Tracking: ${gift.tracking_code || 'ROAR-EXP'}`)
                : t('Đã xác nhận giỏ quà tự chọn & địa chỉ giao hàng!', 'Gift selection & shipping address confirmed!')}
            </p>
            <ul className="space-y-1 opacity-90">
              {(gift.selected_items || []).map((it) => (
                <li key={it.slug}>
                  • {it.qty} × <strong>{it.name}</strong> ({it.variantLabel}) — {(it.priceVnd * it.qty).toLocaleString('vi-VN')}₫
                </li>
              ))}
            </ul>
            <p className="opacity-80">
              {t('Giao tới:', 'Ship to:')} <strong>{gift.recipient_address}</strong> ({gift.recipient_phone}) · {gift.grind_preference}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmitChoice} className="space-y-4 text-xs">
            <div className="rounded-xl bg-black/30 border border-white/15 p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span>{t('Đã chọn:', 'Selected:')} <strong className="font-mono text-[#E6C987]">{totalPickedVnd.toLocaleString('vi-VN')}₫</strong></span>
                <span>{t('Còn lại:', 'Remaining:')} <strong className="font-mono text-[#7CE0A8]">{remainingVnd.toLocaleString('vi-VN')}₫</strong></span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#C6A667] transition-all"
                  style={{ width: `${Math.min(100, Math.round((totalPickedVnd / Math.max(1, gift.budget_vnd)) * 100))}%` }}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5 max-h-64 overflow-auto pr-1">
              {products.map((prod) => {
                const firstVar = prod.variants?.[0];
                const priceVnd = Number(firstVar?.priceVnd || prod.price_vnd || 150_000);
                const qty = picked[prod.slug]?.qty || 0;
                return (
                  <div key={prod.slug} className="rounded-xl bg-white/5 border border-white/12 p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{lang === 'vi' ? prod.name_vi : prod.name_en}</p>
                      <p className="text-[11px] text-[#E6C987] font-mono">{priceVnd.toLocaleString('vi-VN')}₫ · {firstVar?.label || '250g'}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustItem(prod, -1)}
                        className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-5 text-center font-mono font-bold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => adjustItem(prod, 1)}
                        className="w-7 h-7 rounded-lg bg-[#C6A667] text-[#141414] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <select
                value={grind}
                onChange={(e) => setGrind(e.target.value as any)}
                className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
              >
                {GRIND_OPTIONS.map((g) => (
                  <option key={g.id} value={g.id} className="text-black">
                    {lang === 'vi' ? g.vi : g.en}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('Số điện thoại nhận hàng *', 'Recipient phone *')}
                className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
              />
            </div>
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('Địa chỉ giao hàng đầy đủ (Số nhà, Phường/Xã, Quận/Huyện, Tỉnh/TP) *', 'Full shipping address *')}
              className="w-full rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
            />
            <button
              type="submit"
              disabled={saving || pickedList.length === 0}
              className="w-full py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ShoppingBag className="w-4 h-4" />
              {saving ? t('Đang gửi đơn...', 'Submitting...') : t(`Xác Nhận Nhận ${pickedList.length} Món Quà Miễn Phí`, `Confirm ${pickedList.length} Free Gift Items`)}
            </button>
          </form>
        )
      )}
    </div>
  );
};

// ============================================================================
// 3. COFFEE SUBSCRIPTION GIFT STUDIO (Sender Gifts 3 / 6 / 12 Months)
// ============================================================================
export const SubscriptionGiftStudioPanel: React.FC = () => {
  const { lang, t } = useI18n();
  const { user, apiFetch, showToast } = useStore();
  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [recipientName, setRecipientName] = useState('');
  const [durationMonths, setDurationMonths] = useState<3 | 6 | 12>(3);
  const [bagSizeG, setBagSizeG] = useState<250 | 500>(250);
  const [roastStyle, setRoastStyle] = useState<'robusta_bold' | 'arabica_floral' | 'balanced_blend' | 'spirits_discovery'>('spirits_discovery');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<{ subscriptionGift: SubscriptionGiftRecord; sharePath: string } | null>(null);

  const unitPerMonth = bagSizeG === 500 ? 390_000 : 220_000;
  const discountPct = durationMonths === 12 ? 15 : durationMonths === 6 ? 10 : 5;
  const estTotalVnd = Math.round(unitPerMonth * durationMonths * (1 - discountPct / 100));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      showToast(t('Vui lòng nhập tên người nhận.', 'Please enter recipient name.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/gift/subscription-gifts/create', {
        method: 'POST',
        body: JSON.stringify({ senderName, recipientName, durationMonths, bagSizeG, roastStyle, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setCreated({ subscriptionGift: data.subscriptionGift, sharePath: data.sharePath });
      showToast(t(`Đã phát hành Quà Tặng Cà Phê Định Kỳ ${data.subscriptionGift.sub_code}!`, `Issued Coffee Subscription Gift ${data.subscriptionGift.sub_code}!`));
    } catch (err: any) {
      showToast(err?.message || t('Không thể tạo quà tặng định kỳ.', 'Could not create subscription gift.'));
    } finally {
      setSubmitting(false);
    }
  };

  const shareUrl = created ? `${window.location.origin}${created.sharePath}` : '';

  return (
    <section className="rounded-2xl border border-[#00552B]/30 bg-gradient-to-br from-[#0B2318] to-[#132C20] text-[#F8F5EF] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
            {t('Phase 5 · Tặng Gói Cà Phê Rang Mới Định Kỳ (3 · 6 · 12 Tháng)', 'Phase 5 · Prepaid Coffee Subscription Gift')}
          </p>
          <h3 className="font-serif text-lg sm:text-xl font-bold mt-0.5">
            {t('Tặng Niềm Vui Cà Phê Rang Mới Mỗi Tháng — Tự Động Giao Tận Nhà', 'Gift Freshly Roasted Coffee Every Month')}
          </h3>
          <p className="text-xs text-[#F8F5EF]/75 mt-1">
            {t(
              'Món quà bền bỉ nhắc nhớ tâm ý của bạn suốt cả năm. Người nhận mở Thiệp Sáp Vàng để tự chọn gu rang, độ xay và ngày giao mỗi tháng.',
              'A lasting gift that arrives fresh every month. Recipients customize roast style, grind, and monthly delivery day on their Wax-Seal card.'
            )}
          </p>
        </div>
        <div className="rounded-xl bg-black/30 border border-[#C6A667]/40 px-4 py-2 text-right">
          <p className="text-[10px] uppercase tracking-wider text-[#E6C987]">{t(`Tiết kiệm ${discountPct}%`, `Save ${discountPct}%`)}</p>
          <p className="font-mono text-lg font-bold text-white tabular-nums">{estTotalVnd.toLocaleString('vi-VN')} ₫</p>
        </div>
      </div>

      {created ? (
        <div className="rounded-xl border border-[#7CE0A8]/40 bg-[#7CE0A8]/10 p-4 space-y-3 text-xs">
          <p className="font-bold text-[#7CE0A8] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {t('Mã kích hoạt gói định kỳ:', 'Subscription Gift Code:')} <strong className="font-mono">{created.subscriptionGift.sub_code}</strong> ({created.subscriptionGift.duration_months} {t('tháng', 'months')})
          </p>
          <div className="rounded-lg bg-black/35 px-3 py-2 font-mono text-[11px] break-all">{shareUrl}</div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(shareUrl).catch(() => {});
                showToast(t('Đã sao chép link gói cà phê định kỳ!', 'Copied subscription gift link!'));
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#141414] font-bold cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> {t('Chép Link Gửi Tặng', 'Copy Gift Link')}
            </button>
            <Link
              to={created.sharePath}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/25 text-white font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5" /> {t('Mở Thiệp Kích Hoạt', 'Open Activation Card')}
            </Link>
            <button
              type="button"
              onClick={() => { setCreated(null); setRecipientName(''); setNote(''); }}
              className="px-3 py-2 rounded-lg border border-white/15 text-white/80 cursor-pointer"
            >
              {t('Tạo gói khác', 'New Gift')}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreate} className="grid md:grid-cols-12 gap-3 text-xs">
          <div className="md:col-span-6 space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              {([3, 6, 12] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDurationMonths(m)}
                  className={`py-2 rounded-lg border font-bold cursor-pointer ${
                    durationMonths === m
                      ? 'bg-[#C6A667] text-[#141414] border-[#C6A667]'
                      : 'border-white/20 text-white hover:bg-white/10'
                  }`}
                >
                  {m} {t('Tháng', 'Mo')}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([250, 500] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setBagSizeG(g)}
                  className={`py-2 rounded-lg border font-semibold cursor-pointer ${
                    bagSizeG === g
                      ? 'bg-[#00552B] text-white border-[#7CE0A8]'
                      : 'border-white/20 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {g}g / {t('tháng', 'month')}
                </button>
              ))}
            </div>
            <select
              value={roastStyle}
              onChange={(e) => setRoastStyle(e.target.value as any)}
              className="w-full rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
            >
              {ROAST_STYLE_OPTIONS.map((r) => (
                <option key={r.id} value={r.id} className="text-black">
                  {lang === 'vi' ? r.vi : r.en}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-6 space-y-2.5 flex flex-col justify-between">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder={t('Tên người tặng', 'Your name')}
                className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={t('Tên người nhận *', 'Recipient name *')}
                className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
              />
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('Lời chúc đính kèm thiệp định kỳ...', 'Note on the Wax-Seal card...')}
              className="w-full rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-4 h-4" />
              {submitting ? t('Đang tạo...', 'Creating...') : t(`Tặng Gói ${durationMonths} Tháng · ${estTotalVnd.toLocaleString('vi-VN')}₫`, `Gift ${durationMonths}-Month Plan · ${estTotalVnd.toLocaleString('vi-VN')}₫`)}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

// ============================================================================
// 4. SUBSCRIPTION GIFT RECIPIENT ACTIVATION CARD
// ============================================================================
export const SubscriptionGiftActivateCard: React.FC<{ initialCode?: string }> = ({ initialCode = '' }) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();
  const [sub, setSub] = useState<SubscriptionGiftRecord | null>(null);
  const [roastStyle, setRoastStyle] = useState<'robusta_bold' | 'arabica_floral' | 'balanced_blend' | 'spirits_discovery'>('spirits_discovery');
  const [grind, setGrind] = useState<'whole_bean' | 'phin' | 'pour_over' | 'espresso'>('phin');
  const [deliveryDay, setDeliveryDay] = useState<number>(10);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initialCode) return;
    apiFetch(`/api/gift/subscription-gifts/${encodeURIComponent(initialCode.trim().toUpperCase())}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.subscriptionGift) {
          setSub(d.subscriptionGift);
          setRoastStyle(d.subscriptionGift.roast_style || 'spirits_discovery');
        }
      })
      .catch(() => {});
  }, [apiFetch, initialCode]);

  if (!sub) return null;

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch(`/api/gift/subscription-gifts/${encodeURIComponent(sub.sub_code)}/activate`, {
        method: 'POST',
        body: JSON.stringify({
          roastStyle,
          grindPreference: grind,
          deliveryDay,
          recipientPhone: phone,
          recipientAddress: address,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setSub(data.subscriptionGift);
      showToast(t('Đã kích hoạt gói Cà Phê Định Kỳ của bạn! Mẻ rang đầu tiên sẽ sớm được gửi đi.', 'Subscription Gift activated! Your first fresh roast is on the way.'));
    } catch (err: any) {
      showToast(err?.message || t('Không thể kích hoạt.', 'Activation failed.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#C6A667]/45 bg-[#0F241A] text-[#F8F5EF] p-5 space-y-3 text-xs">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C987]">
          {t('Quà Tặng Cà Phê Định Kỳ ROAR', 'ROAR Prepaid Coffee Subscription')} · {sub.sub_code}
        </p>
        <h3 className="font-serif text-lg font-bold">
          {t(`${sub.duration_months} Tháng Cà Phê Rang Mới (${sub.bag_size_g}g/tháng) từ ${sub.sender_name}`, `${sub.duration_months} Months Fresh Roast (${sub.bag_size_g}g/mo) from ${sub.sender_name}`)}
        </h3>
      </div>

      {sub.status === 'active' || sub.status === 'completed' ? (
        <div className="rounded-xl border border-[#7CE0A8]/40 bg-[#7CE0A8]/10 p-3.5 space-y-1">
          <p className="font-bold text-[#7CE0A8] flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {t(`Đang hoạt động · Đã giao ${sub.cycles_delivered}/${sub.duration_months} kỳ`, `Active · Delivered ${sub.cycles_delivered}/${sub.duration_months} cycles`)}
          </p>
          <p className="opacity-85">
            {t('Lịch giao kế tiếp:', 'Next roast dispatch:')} <strong>{sub.next_delivery_date || t('Trong 3 ngày tới', 'Within 3 days')}</strong> · {t('Ngày giao hàng tháng:', 'Monthly day:')} {sub.delivery_day}
          </p>
          <p className="opacity-75">
            {sub.recipient_address} ({sub.recipient_phone}) · {sub.grind_preference}
          </p>
        </div>
      ) : (
        <form onSubmit={handleActivate} className="space-y-2.5">
          <div className="grid sm:grid-cols-3 gap-2">
            <select value={roastStyle} onChange={(e) => setRoastStyle(e.target.value as any)} className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white">
              {ROAST_STYLE_OPTIONS.map((r) => (
                <option key={r.id} value={r.id} className="text-black">{lang === 'vi' ? r.vi : r.en}</option>
              ))}
            </select>
            <select value={grind} onChange={(e) => setGrind(e.target.value as any)} className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white">
              {GRIND_OPTIONS.map((g) => (
                <option key={g.id} value={g.id} className="text-black">{lang === 'vi' ? g.vi : g.en}</option>
              ))}
            </select>
            <select value={deliveryDay} onChange={(e) => setDeliveryDay(Number(e.target.value))} className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white">
              {[1, 10, 15, 20, 25].map((d) => (
                <option key={d} value={d} className="text-black">{t(`Giao ngày ${d} hàng tháng`, `Deliver on day ${d} monthly`)}</option>
              ))}
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t('Số điện thoại nhận hàng *', 'Phone number *')}
              className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
            />
            <input
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={t('Địa chỉ giao định kỳ *', 'Monthly delivery address *')}
              className="rounded-lg bg-black/35 border border-white/20 px-3 py-2 text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Truck className="w-4 h-4" />
            {saving ? t('Đang kích hoạt...', 'Activating...') : t('Kích Hoạt Gói Cà Phê Định Kỳ Miễn Phí', 'Activate Free Coffee Subscription')}
          </button>
        </form>
      )}
    </div>
  );
};

// ============================================================================
// 5. PHASE 5 CORPORATE B2B ORDER & INSTANT VAT 8% PROPOSAL GENERATOR
// ============================================================================
export const CorporateB2BOrderQuotePanel: React.FC = () => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();
  const [companyName, setCompanyName] = useState('');
  const [taxCode, setTaxCode] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [boxTier, setBoxTier] = useState<'signature_box' | 'imperial_dragon_box' | 'digital_ecard_suite'>('signature_box');
  const [quantity, setQuantity] = useState<number>(50);
  const [deliveryMode, setDeliveryMode] = useState<'single_office' | 'multi_address'>('single_office');
  const [sealMonogram, setSealMonogram] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<CorporateGiftOrderRecord | null>(null);

  const tierSpec = CORPORATE_BOX_TIERS.find((x) => x.id === boxTier) || CORPORATE_BOX_TIERS[0];
  const discountPct = getCorporateVolumeDiscountPct(quantity);
  const subtotalVnd = Math.round(tierSpec.unitPriceVnd * quantity * (1 - discountPct / 100));
  const vatVnd = Math.round(subtotalVnd * 0.08);
  const totalVnd = subtotalVnd + vatVnd;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/gift/corporate/orders', {
        method: 'POST',
        body: JSON.stringify({
          companyName,
          taxCode,
          contactName,
          contactEmail,
          contactPhone,
          boxTier,
          quantity,
          deliveryMode,
          sealMonogram,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setSubmittedOrder(data.order);
      showToast(t(`Đã ghi nhận đơn đặt hàng B2B ${data.order.order_code}!`, `Submitted Corporate Order ${data.order.order_code}!`));
    } catch (err: any) {
      showToast(err?.message || t('Không thể gửi yêu cầu B2B.', 'Could not submit B2B order.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadVatQuote = () => {
    const orderCode = submittedOrder?.order_code || `QUOTE-${Date.now().toString(36).toUpperCase()}`;
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Báo Giá Quà Tặng B2B ROAR - ${orderCode}</title>
<style>body{font-family:Georgia,serif;color:#1a1a1a;max-width:780px;margin:32px auto;padding:24px;border:2px solid #C6A667}
h1{color:#00552B;margin:0}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{border:1px solid #ddd;padding:10px;text-align:left;font-family:sans-serif;font-size:13px}
th{background:#0B2318;color:#F8F5EF}.right{text-align:right}.tot{font-size:16px;font-weight:bold;color:#00552B}</style></head>
<body>
<h1>ROAR COFFEE® · BÁO GIÁ QUÀ TẶNG DOANH NGHIỆP (VAT 8%)</h1>
<p><strong>Mã báo giá:</strong> ${orderCode} | <strong>Ngày lập:</strong> ${new Date().toLocaleDateString('vi-VN')}</p>
<p><strong>Khách hàng doanh nghiệp:</strong> ${companyName || 'Quý Doanh Nghiệp'} ${taxCode ? `(MST: ${taxCode})` : ''}<br/>
<strong>Người liên hệ:</strong> ${contactName} · ${contactPhone} · ${contactEmail}</p>
<table><thead><tr><th>Hạng mục</th><th class="right">SL</th><th class="right">Đơn giá</th><th class="right">Chiết khấu</th><th class="right">Thành tiền</th></tr></thead>
<tbody><tr><td>${tierSpec.name_vi}${sealMonogram ? ` (Khắc dấu sáp: ${sealMonogram})` : ''}</td><td class="right">${quantity}</td><td class="right">${tierSpec.unitPriceVnd.toLocaleString('vi-VN')}₫</td><td class="right">-${discountPct}%</td><td class="right">${subtotalVnd.toLocaleString('vi-VN')}₫</td></tr>
<tr><td colspan="4" class="right">Thuế GTGT (VAT 8%)</td><td class="right">${vatVnd.toLocaleString('vi-VN')}₫</td></tr>
<tr><td colspan="4" class="right tot">TỔNG CỘNG THANH TOÁN</td><td class="right tot">${totalVnd.toLocaleString('vi-VN')}₫</td></tr></tbody></table>
<p style="font-family:sans-serif;font-size:12px">Hình thức giao: ${deliveryMode === 'multi_address' ? 'Giao đa địa chỉ toàn quốc (Kèm Thiệp Sáp Vàng QR từng người nhận)' : 'Giao tập trung về văn phòng công ty'}.<br/>
ROAR COFFEE® · roarcoffee.vn · Khơi bản lĩnh. Đậm chất riêng.</p>
</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-BaoGia-B2B-${orderCode}.html`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('Đã tải Báo Giá VAT 8% chuẩn doanh nghiệp!', 'Downloaded Corporate VAT 8% Proposal!'));
  };

  return (
    <section className="rounded-2xl border border-[#C6A667]/40 bg-white dark:bg-[#16221C] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#E6C987]">
            {t('Phase 5 · Đặt Hàng Doanh Nghiệp & Xuất Báo Giá VAT 8% Tức Thì', 'Phase 5 · Enterprise Order & Instant VAT Quote')}
          </p>
          <h2 className="font-serif text-2xl font-bold mt-0.5">
            {t('Tính Chiết Khấu Số Lượng & Chốt Lệnh Sản Xuất Hộp Quà Đồng Thương Hiệu', 'Volume Tier Calculator & Co-Branded Order Portal')}
          </h2>
        </div>
        <button
          type="button"
          onClick={handleDownloadVatQuote}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> {t('Tải Báo Giá VAT 8%', 'Download VAT Quote')}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-5 text-xs">
        <div className="lg:col-span-7 space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <input type="text" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder={t('Tên công ty / Tập đoàn *', 'Company name *')} className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2" />
            <input type="text" value={taxCode} onChange={(e) => setTaxCode(e.target.value)} placeholder={t('Mã số thuế (xuất hóa đơn VAT)', 'Tax ID (for VAT invoice)')} className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2" />
            <input type="text" required value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder={t('Người phụ trách *', 'Contact person *')} className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2" />
            <input type="tel" required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder={t('Số điện thoại *', 'Phone number *')} className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2" />
            <input type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="Email" className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2" />
            <input type="text" maxLength={12} value={sealMonogram} onChange={(e) => setSealMonogram(e.target.value.toUpperCase())} placeholder={t('Khắc chữ dấu sáp (VD: ACME)', 'Wax-seal monogram (e.g. ACME)')} className="rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 font-mono uppercase" />
          </div>

          <div className="grid sm:grid-cols-3 gap-2">
            {CORPORATE_BOX_TIERS.map((tier) => (
              <button
                key={tier.id}
                type="button"
                onClick={() => setBoxTier(tier.id)}
                className={`p-3 rounded-xl border text-left cursor-pointer space-y-1 ${
                  boxTier === tier.id
                    ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/15'
                    : 'border-[#202020]/15 dark:border-white/15'
                }`}
              >
                <p className="font-bold line-clamp-2">{lang === 'vi' ? tier.name_vi : tier.name_en}</p>
                <p className="font-mono text-[#00552B] dark:text-[#E6C987] font-bold">{tier.unitPriceVnd.toLocaleString('vi-VN')}₫</p>
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{t('Số lượng bộ quà (chiết khấu tới 20%)', 'Quantity (up to 20% off)')}</label>
              <input
                type="number"
                min={10}
                max={5000}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(10, Number(e.target.value) || 10))}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{t('Phương thức giao vận', 'Fulfillment Mode')}</label>
              <select
                value={deliveryMode}
                onChange={(e) => setDeliveryMode(e.target.value as any)}
                className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] px-3 py-2"
              >
                <option value="single_office">{t('Giao tập trung 1 địa chỉ văn phòng', 'Single Office Delivery')}</option>
                <option value="multi_address">{t('Giao đa địa chỉ toàn quốc (từng người nhận)', 'Multi-Address Nationwide Dispatch')}</option>
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('Ghi chú ngày cần nhận, yêu cầu in thiệp logo hoặc xuất hóa đơn...', 'Target delivery date, custom logo notes...')}
            className="w-full rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent px-3 py-2"
          />
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#0B2318] text-[#F8F5EF] p-5 border border-[#C6A667]/35 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#E6C987]">{t('Bảng Tính B2B Trực Tiếp', 'Live B2B Estimate')}</span>
              <span className="px-2 py-0.5 rounded bg-[#C6A667] text-[#141414] font-bold text-[10px]">
                {discountPct > 0 ? `-${discountPct}% VOLUME` : 'STANDARD'}
              </span>
            </div>
            <p className="font-serif text-base font-bold">{lang === 'vi' ? tierSpec.name_vi : tierSpec.name_en}</p>
            <div className="space-y-1.5 pt-2 border-t border-white/10 text-xs">
              <div className="flex justify-between"><span className="opacity-75">{t('Số lượng', 'Quantity')}</span><span className="font-mono font-bold">{quantity.toLocaleString('vi-VN')}</span></div>
              <div className="flex justify-between"><span className="opacity-75">{t('Tạm tính sau chiết khấu', 'Discounted Subtotal')}</span><span className="font-mono">{subtotalVnd.toLocaleString('vi-VN')}₫</span></div>
              <div className="flex justify-between"><span className="opacity-75">{t('Thuế VAT (8%)', 'VAT (8%)')}</span><span className="font-mono">{vatVnd.toLocaleString('vi-VN')}₫</span></div>
              <div className="flex justify-between pt-2 border-t border-white/15 text-base font-bold text-[#E6C987]">
                <span>{t('Tổng thanh toán', 'Total (incl. VAT)')}</span>
                <span className="font-mono">{totalVnd.toLocaleString('vi-VN')}₫</span>
              </div>
            </div>
            <p className="text-[11px] text-[#F8F5EF]/65">
              {t('Bậc chiết khấu: 20+ (-5%) · 50+ (-10%) · 100+ (-15%) · 300+ (-20%).', 'Volume tiers: 20+ (-5%) · 50+ (-10%) · 100+ (-15%) · 300+ (-20%).')}
            </p>
          </div>

          {submittedOrder ? (
            <div className="rounded-xl bg-[#7CE0A8]/15 border border-[#7CE0A8]/40 p-3 space-y-1 text-xs">
              <p className="font-bold text-[#7CE0A8] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {t('Đã tạo mã đơn B2B:', 'Created B2B Order:')} <span className="font-mono">{submittedOrder.order_code}</span>
              </p>
              <p className="opacity-85">{t('Đội ngũ ROAR B2B đã tiếp nhận trong Trung Tâm Quản Trị và sẽ liên hệ xác nhận mẫu in.', 'Received in ROAR Admin Center. Our B2B team will confirm proof shortly.')}</p>
            </div>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Briefcase className="w-4 h-4" />
              {submitting ? t('Đang gửi đơn B2B...', 'Submitting...') : t('Gửi Lệnh Đặt Quà Doanh Nghiệp', 'Submit Corporate Gift Order')}
            </button>
          )}
        </div>
      </form>
    </section>
  );
};

// ============================================================================
// 6. MEMBER BIRTHDAY PROFILE + AUTO-RECEIVED BIRTHDAY & HOLIDAY CARDS BANNER
// ============================================================================
export const MemberBirthdayAutoGiftCard: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { t } = useI18n();
  const { user, apiFetch, refreshUser, showToast } = useStore();
  const [birthdayInput, setBirthdayInput] = useState(user?.birthday || '');
  const [saving, setSaving] = useState(false);
  const [received, setReceived] = useState<GiftAutoDispatchRecord[]>([]);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    setBirthdayInput(user?.birthday || '');
  }, [user?.birthday]);

  const checkAutoGifts = useCallback(async () => {
    if (!user) return;
    setChecking(true);
    try {
      const res = await apiFetch('/api/gift/auto/check-me', { method: 'POST', body: JSON.stringify({}) });
      if (res.ok) {
        const data = await res.json();
        setReceived(Array.isArray(data.received) ? data.received : []);
        if (Number(data.newlySent || 0) > 0) {
          showToast(t('🎂 ROAR vừa gửi tặng bạn một tấm Thiệp Sáp Vàng tự động!', '🎂 ROAR just delivered an automatic Wax-Seal card to you!'));
          refreshUser().catch(() => {});
        }
      }
    } catch {
      // ignore
    } finally {
      setChecking(false);
    }
  }, [apiFetch, refreshUser, showToast, t, user]);

  useEffect(() => {
    if (user) checkAutoGifts();
  }, [user?.id, checkAutoGifts]);

  if (!user) return null;

  const handleSaveBirthday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!birthdayInput) return;
    setSaving(true);
    try {
      const res = await apiFetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ birthday: birthdayInput }),
      });
      if (!res.ok) throw new Error('Save failed');
      await refreshUser();
      showToast(t('Đã lưu ngày sinh nhật! Hệ thống sẽ tự động gửi Thiệp Sáp Vàng & Ưu đãi vào đúng sinh nhật bạn.', 'Birthday saved! ROAR will automatically send you a Wax-Seal card & reward on your birthday.'));
      await checkAutoGifts();
    } catch {
      showToast(t('Không thể lưu ngày sinh nhật lúc này.', 'Could not save birthday.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`rounded-2xl border border-[#C6A667]/45 bg-gradient-to-br from-[#0F241A] to-[#162C21] text-[#F8F5EF] ${compact ? 'p-4' : 'p-5 sm:p-6'} space-y-4`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E6C987] flex items-center gap-1.5">
            <Cake className="w-3.5 h-3.5" />
            {t('Tự Động Gửi Thiệp Sinh Nhật & Ngày Lễ Lớn', 'Automatic Birthday & Holiday Wax-Seal Gifting')}
          </p>
          <h3 className="font-serif text-lg font-bold">
            {user.birthday
              ? t(`Sinh nhật của bạn: ${user.birthday.split('-').reverse().join('/')}`, `Your Birthday: ${user.birthday}`)
              : t('Cập nhật Ngày Sinh Nhật để nhận Thiệp Sáp Vàng tự động mỗi năm', 'Add Your Birthday for Automatic Yearly Wax-Seal Cards')}
          </h3>
          <p className="text-xs text-[#F8F5EF]/75">
            {t(
              'Đến đúng sinh nhật và các dịp lễ lớn (Tết, 8/3, 20/10, 10/12, Giáng Sinh...), hệ thống ROAR Gift tự động gửi Thiệp Sáp Vàng cá nhân hóa kèm ưu đãi trực tiếp vào tài khoản của bạn.',
              'On your birthday and major holidays, ROAR Gift automatically crafts and delivers a personalized Wax-Seal card and reward straight to your account.'
            )}
          </p>
        </div>

        <form onSubmit={handleSaveBirthday} className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="date"
            value={birthdayInput}
            onChange={(e) => setBirthdayInput(e.target.value)}
            className="rounded-lg bg-black/35 border border-[#C6A667]/45 px-3 py-2 text-xs text-white"
            required
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {saving ? t('Đang lưu...', 'Saving...') : t('Lưu Sinh Nhật', 'Save Birthday')}
          </button>
        </form>
      </div>

      {received.length > 0 && (
        <div className="pt-3 border-t border-white/10 space-y-2">
          <p className="text-xs font-bold text-[#E6C987] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {t(`Thiệp Chúc Mừng Tự Động ROAR Gửi Riêng Bạn (${received.length})`, `Personal Auto-Delivered Cards from ROAR (${received.length})`)}
          </p>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {received.slice(0, 6).map((item) => (
              <div key={item.id} className="rounded-xl bg-black/30 border border-[#C6A667]/30 p-3 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold truncate">{item.title_vi}</p>
                  <p className="text-[11px] text-[#F8F5EF]/65">{item.event_type === 'birthday' ? t('Thiệp Sinh Nhật', 'Birthday Card') : t('Thiệp Dịp Lễ', 'Holiday Card')} · {item.trigger_year}</p>
                </div>
                <Link
                  to={`/gift/${item.gift_id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C6A667] text-[#141414] font-bold shrink-0"
                >
                  <Gift className="w-3.5 h-3.5" /> {t('Mở Thiệp', 'Open')}
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {checking && <p className="text-[11px] opacity-60">{t('Đang kiểm tra thiệp chúc mừng hôm nay...', 'Checking today’s automated cards...')}</p>}
    </div>
  );
};
