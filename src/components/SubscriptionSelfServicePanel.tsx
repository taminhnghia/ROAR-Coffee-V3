import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Coffee,
  FastForward,
  Pause,
  Play,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

export interface CustomerSubscriptionRow {
  id: number;
  product_slug: string;
  product_name_vi: string;
  product_name_en: string;
  variant_label: string;
  grind_type: string;
  quantity: number;
  frequency_days: number;
  unit_price_vnd: number;
  discount_pct: number;
  status: 'active' | 'paused' | 'cancelled';
  shipping_address: string;
  next_delivery_date: string;
  total_deliveries: number;
}

const GRIND_OPTIONS = [
  { id: 'whole_bean', vi: 'Nguyên hạt (Whole Bean)', en: 'Whole Bean' },
  { id: 'phin', vi: 'Xay Pha Phin', en: 'Vietnamese Phin Grind' },
  { id: 'espresso', vi: 'Xay Espresso', en: 'Espresso Fine Grind' },
  { id: 'pourover', vi: 'Xay Pour-Over / V60', en: 'Pour-Over Medium Grind' },
  { id: 'coldbrew', vi: 'Xay Cold Brew (Thô)', en: 'Cold Brew Coarse Grind' },
];

const FREQ_OPTIONS = [
  { days: 14, vi: 'Mỗi 2 tuần (-15%)', en: 'Every 2 weeks (-15%)' },
  { days: 30, vi: 'Mỗi 1 tháng (-12%)', en: 'Every month (-12%)' },
  { days: 45, vi: 'Mỗi 45 ngày (-10%)', en: 'Every 45 days (-10%)' },
];

export const SubscriptionSelfServicePanel: React.FC<{
  onCountChange?: (activeCount: number) => void;
}> = ({ onCountChange }) => {
  const { lang, t, localePath } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [subs, setSubs] = useState<CustomerSubscriptionRow[]>([]);
  const [catalog, setCatalog] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [draftSlug, setDraftSlug] = useState('');
  const [draftGrind, setDraftGrind] = useState('whole_bean');
  const [draftFreq, setDraftFreq] = useState(30);
  const [draftQty, setDraftQty] = useState(1);
  const [draftNextDate, setDraftNextDate] = useState('');

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setCatalog(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const coffeeProducts = useMemo(
    () => catalog.filter((p) => p.category === 'roasted' || p.category === 'roasted_beans' || p.category === 'drip_bag'),
    [catalog]
  );

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/subscriptions');
      if (res.ok) {
        const d = await res.json();
        const rows = (d.subscriptions || []) as CustomerSubscriptionRow[];
        setSubs(rows);
        onCountChange?.(rows.filter((r) => r.status === 'active').length);
      }
    } finally {
      setLoading(false);
    }
  }, [apiFetch, onCountChange]);

  useEffect(() => {
    void loadSubscriptions();
  }, [loadSubscriptions]);

  const patchSub = async (id: number, body: Record<string, unknown>, successMsg: string) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        showToast(successMsg);
        setEditingId(null);
        await loadSubscriptions();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || t('Không thể cập nhật gói định kỳ.', 'Could not update subscription.'));
      }
    } finally {
      setBusyId(null);
    }
  };

  const openEditor = (sub: CustomerSubscriptionRow) => {
    if (editingId === sub.id) {
      setEditingId(null);
      return;
    }
    setEditingId(sub.id);
    setDraftSlug(sub.product_slug);
    setDraftGrind(sub.grind_type || 'whole_bean');
    setDraftFreq(Number(sub.frequency_days || 30));
    setDraftQty(Number(sub.quantity || 1));
    setDraftNextDate(sub.next_delivery_date || '');
  };

  if (loading && subs.length === 0) {
    return (
      <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
        {t('Đang tải danh sách gói Giao Định Kỳ của bạn...', 'Loading your recurring coffee subscriptions...')}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5">
        <div>
          <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Quản Lý Gói Giao Cà Phê Định Kỳ', 'Self-Service Coffee Subscriptions')}
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 mt-0.5">
            {t(
              'Chủ động tạm dừng, bỏ qua kỳ, đổi vị hạt, đổi cỡ xay hoặc hẹn ngày giao kế tiếp bất cứ lúc nào — không ràng buộc.',
              'Pause, skip a cycle, swap beans, change grind size, or reschedule your next roast delivery anytime.'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSubscriptions()}
            className="px-3 py-2 text-xs font-semibold rounded-lg border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('Làm mới', 'Refresh')}
          </button>
          <Link
            to={localePath('/subscriptions')}
            className="px-3.5 py-2 bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {t('Đăng ký gói mới', 'New Subscription')}
          </Link>
        </div>
      </div>

      {subs.length === 0 ? (
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 text-center space-y-3">
          <Coffee className="w-8 h-8 mx-auto text-[#00552B] dark:text-[#C6A667]" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Bạn chưa có gói Giao Định Kỳ nào', 'No active coffee subscriptions yet')}
            </p>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65 max-w-md mx-auto">
              {t(
                'Đặt cà phê định kỳ 2 tuần hoặc 1 tháng để nhận mẻ rang mới nhất, tiết kiệm đến 15% và tặng +25 điểm thưởng ngay khi kích hoạt.',
                'Subscribe for biweekly or monthly fresh-roasted deliveries, save up to 15%, and earn +25 bonus points upon activation.'
              )}
            </p>
          </div>
          <Link
            to={localePath('/subscriptions')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#00552B] text-white text-xs font-semibold rounded-lg"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t('Thiết lập Gói Định Kỳ đầu tiên', 'Create Your First Subscription')}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {subs.map((sub) => {
            const isBusy = busyId === sub.id;
            const isEditing = editingId === sub.id;
            const discountedTotal = Math.round(
              Number(sub.unit_price_vnd || 0) * Number(sub.quantity || 1) * (1 - Number(sub.discount_pct || 0) / 100)
            );
            const grindObj = GRIND_OPTIONS.find((g) => g.id === sub.grind_type) || GRIND_OPTIONS[0];

            return (
              <div
                key={sub.id}
                className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                      <span
                        className={`font-semibold ${
                          sub.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : sub.status === 'paused'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {sub.status === 'active'
                          ? t('Đang hoạt động', 'Active')
                          : sub.status === 'paused'
                            ? t('Đang tạm dừng', 'Paused')
                            : t('Đã hủy', 'Cancelled')}
                      </span>
                      <span>·</span>
                      <span className="font-mono">-{sub.discount_pct}%</span>
                      <span>·</span>
                      <span>{t(`Chu kỳ ${sub.frequency_days} ngày`, `Every ${sub.frequency_days} days`)}</span>
                      <span>·</span>
                      <span>{t(`Đã giao ${sub.total_deliveries} kỳ`, `${sub.total_deliveries} deliveries`)}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                      {lang === 'vi' ? sub.product_name_vi : sub.product_name_en}
                    </h3>
                    <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70">
                      {sub.variant_label} · {t(grindObj.vi, grindObj.en)} · SL:{' '}
                      <strong className="font-mono tabular-nums">{sub.quantity}</strong>
                    </p>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <p className="text-base font-bold text-[#00552B] dark:text-[#C6A667]">
                      {discountedTotal.toLocaleString('vi-VN')}₫
                    </p>
                    <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 inline-flex items-center gap-1 justify-end mt-0.5">
                      <Calendar className="w-3 h-3" />
                      {t('Kỳ tới:', 'Next:')} {sub.next_delivery_date}
                    </p>
                  </div>
                </div>

                {/* Quick 1-Tap Controls */}
                {sub.status !== 'cancelled' && (
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#202020]/8 dark:border-white/10">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditor(sub)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#00552B]/30 dark:border-[#C6A667]/35 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      {isEditing ? t('Đóng tùy chỉnh', 'Close Editor') : t('Đổi hạt / Cỡ xay / Lịch', 'Swap Bean / Grind / Date')}
                    </button>

                    {sub.status === 'active' && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchSub(
                              sub.id,
                              { action: 'deliver_now' },
                              t('Đã yêu cầu rang & giao ngay kỳ này!', 'Immediate roast refill scheduled!')
                            )
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00552B] text-white hover:bg-[#003D25] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Coffee className="w-3.5 h-3.5" />
                          {t('Rang giao ngay', 'Roast & Ship Now')}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchSub(
                              sub.id,
                              { action: 'skip_cycle' },
                              t('Đã bỏ qua kỳ tới và tự động dời lịch!', 'Skipped upcoming delivery!')
                            )
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#202020]/15 dark:border-white/15 text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          {t('Bỏ qua kỳ này', 'Skip Cycle')}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void patchSub(
                              sub.id,
                              { status: 'paused' },
                              t('Đã tạm dừng gói định kỳ.', 'Subscription paused.')
                            )
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5" />
                          {t('Tạm dừng', 'Pause')}
                        </button>
                      </>
                    )}

                    {sub.status === 'paused' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void patchSub(
                            sub.id,
                            { status: 'active' },
                            t('Đã kích hoạt lại gói định kỳ!', 'Subscription resumed!')
                          )
                        }
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#00552B] text-white hover:bg-[#003D25] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        {t('Tiếp tục giao định kỳ', 'Resume Subscription')}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void patchSub(
                          sub.id,
                          { status: 'cancelled' },
                          t('Đã hủy gói giao định kỳ.', 'Subscription cancelled.')
                        )
                      }
                      className="ml-auto px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t('Hủy gói', 'Cancel')}
                    </button>
                  </div>
                )}

                {/* Inline Bean / Grind / Schedule Swapper */}
                {isEditing && (
                  <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block font-semibold mb-1">{t('Đổi loại cà phê / gu hạt', 'Swap Coffee / Bean')}</label>
                        <select
                          value={draftSlug}
                          onChange={(e) => setDraftSlug(e.target.value)}
                          className="w-full border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] rounded-lg px-3 py-2"
                        >
                          {coffeeProducts.map((cp) => (
                            <option key={cp.slug} value={cp.slug}>
                              {lang === 'vi' ? cp.name_vi : cp.name_en} ({Number(cp.price_vnd || 0).toLocaleString('vi-VN')}₫)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">{t('Cỡ xay', 'Grind Size')}</label>
                        <select
                          value={draftGrind}
                          onChange={(e) => setDraftGrind(e.target.value)}
                          className="w-full border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] rounded-lg px-3 py-2"
                        >
                          {GRIND_OPTIONS.map((g) => (
                            <option key={g.id} value={g.id}>
                              {t(g.vi, g.en)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">{t('Chu kỳ giao', 'Frequency')}</label>
                        <select
                          value={draftFreq}
                          onChange={(e) => setDraftFreq(Number(e.target.value))}
                          className="w-full border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] rounded-lg px-3 py-2"
                        >
                          {FREQ_OPTIONS.map((f) => (
                            <option key={f.days} value={f.days}>
                              {t(f.vi, f.en)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">{t('Số lượng túi', 'Quantity')}</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={draftQty}
                          onChange={(e) => setDraftQty(Math.max(1, Number(e.target.value || 1)))}
                          className="w-full border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] rounded-lg px-3 py-2 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold mb-1">{t('Ngày giao kỳ kế tiếp', 'Next Delivery Date')}</label>
                        <input
                          type="date"
                          value={draftNextDate}
                          onChange={(e) => setDraftNextDate(e.target.value)}
                          className="w-full border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] rounded-lg px-3 py-2 font-mono"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold cursor-pointer"
                      >
                        {t('Hủy', 'Cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void patchSub(
                            sub.id,
                            {
                              productSlug: draftSlug,
                              grindType: draftGrind,
                              frequencyDays: draftFreq,
                              quantity: draftQty,
                              nextDeliveryDate: draftNextDate,
                            },
                            t('Đã lưu thay đổi gói Giao Định Kỳ!', 'Subscription preferences saved!')
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {t('Lưu thay đổi gói', 'Save Changes')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
