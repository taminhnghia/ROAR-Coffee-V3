import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Cake,
  CalendarPlus,
  Check,
  Coffee,
  Copy,
  MessageCircle,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { type Product, useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { subscribeFirebaseAuth } from '../lib/firebaseClient';
import {
  loadCloudPassport,
  loadLocalPassport,
  saveCloudPassport,
  type CoffeePassportState,
} from '../lib/growthCloudService';

const BREW_METHODS = [
  { id: 'phin', vi: 'Phin truyền thống', en: 'Vietnamese Phin', gramsPerCup: 22 },
  { id: 'espresso', vi: 'Espresso pha máy', en: 'Espresso Machine', gramsPerCup: 18 },
  { id: 'pourover', vi: 'Pour-Over / V60', en: 'Pour-Over / V60', gramsPerCup: 15 },
  { id: 'coldbrew', vi: 'Cold Brew ủ lạnh', en: 'Cold Brew', gramsPerCup: 30 },
] as const;

const BAG_WEIGHTS = [250, 500, 1000] as const;

function addDaysToIso(isoDate: string, days: number): Date {
  const base = new Date(`${isoDate}T09:00:00`);
  if (Number.isNaN(base.getTime())) return new Date(Date.now() + days * 86400000);
  return new Date(base.getTime() + days * 86400000);
}

function formatIcsDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}T090000Z`;
}

export const SmartRestockBirthdayHub: React.FC = () => {
  const { lang, t } = useI18n();
  const { addToCart, setCartOpen, formatPrice, setPendingVoucherCode, showToast } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [state, setState] = useState<CoffeePassportState>(() => loadLocalPassport());
  const [bdayDay, setBdayDay] = useState<number>(state.birthdayDay || 15);
  const [bdayMonth, setBdayMonth] = useState<number>(state.birthdayMonth || new Date().getMonth() + 1);
  const [copiedBday, setCopiedBday] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const retail = list.filter(
          (p) => p.status !== 'draft' && p.category !== 'green_bean' && !p.slug.startsWith('gift-voucher-')
        );
        setProducts(retail);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const syncCloud = () => {
      loadCloudPassport()
        .then((cloud) => {
          if (cloud) {
            setState(cloud);
            if (cloud.birthdayDay) setBdayDay(cloud.birthdayDay);
            if (cloud.birthdayMonth) setBdayMonth(cloud.birthdayMonth);
          }
        })
        .catch(() => {});
    };
    syncCloud();
    return subscribeFirebaseAuth((fbUser) => {
      if (fbUser) syncCloud();
    });
  }, []);

  const persistUpdate = (patch: Partial<CoffeePassportState>) => {
    setState((prev) => {
      const next = { ...prev, ...patch };
      saveCloudPassport(next).catch(() => {});
      return next;
    });
  };

  const selectedProduct = useMemo(() => {
    if (products.length === 0) return null;
    return products.find((p) => p.slug === state.restockProductSlug) || products[0];
  }, [products, state.restockProductSlug]);

  const brewInfo = useMemo(
    () => BREW_METHODS.find((b) => b.id === state.restockMethod) || BREW_METHODS[0],
    [state.restockMethod]
  );

  // Calculations
  const dailyGrams = brewInfo.gramsPerCup * Math.max(1, state.restockCupsPerDay);
  const totalDays = Math.max(1, Math.floor(state.restockBagGrams / dailyGrams));
  const startDateMs = new Date(`${state.restockStartDate}T00:00:00`).getTime();
  const elapsedDays = Number.isFinite(startDateMs)
    ? Math.max(0, Math.floor((Date.now() - startDateMs) / 86400000))
    : 0;
  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const remainingGrams = Math.max(0, state.restockBagGrams - elapsedDays * dailyGrams);
  const remainingPct = Math.max(0, Math.min(100, Math.round((remainingGrams / state.restockBagGrams) * 100)));
  const runOutDate = addDaysToIso(state.restockStartDate, totalDays);
  const optimalReorderDate = addDaysToIso(state.restockStartDate, Math.max(1, totalDays - 3));

  const handleDownloadIcs = () => {
    const startStr = formatIcsDate(optimalReorderDate);
    const endDate = new Date(optimalReorderDate.getTime() + 3600000);
    const endStr = formatIcsDate(endDate);
    const prodName = selectedProduct
      ? lang === 'vi'
        ? selectedProduct.name_vi
        : selectedProduct.name_en
      : 'ROAR Coffee';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//ROAR COFFEE//Smart Bean Restock//VI',
      'BEGIN:VEVENT',
      `DTSTART:${startStr}`,
      `DTEND:${endStr}`,
      `SUMMARY:ROAR COFFEE — Sắp hết hạt ${prodName} (${state.restockBagGrams}g)`,
      `DESCRIPTION:Đặt mẻ rang mới để không gián đoạn ly cà phê sáng! Mở nhanh tại ${window.location.origin}/restock`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-Nhac-Het-Hat-${optimalReorderDate.toISOString().slice(0, 10)}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(
      t(
        'Đã tải tệp Lịch Nhắc (.ics)! Mở tệp để thêm ngay vào Apple / Google Calendar.',
        'Downloaded .ics reminder! Open to add directly to Apple or Google Calendar.'
      )
    );
  };

  const handleEnableBrowserNotify = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast(t('Trình duyệt không hỗ trợ thông báo đẩy — bạn có thể dùng file Lịch .ics bên cạnh nhé!', 'Browser notifications unavailable — use the .ics Calendar download!'));
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('ROAR COFFEE · Nhắc Hết Hạt Thông Minh', {
        body: t(
          `Túi ${state.restockBagGrams}g của bạn còn khoảng ${remainingDays} ngày (${remainingGrams}g). Ngày đặt mẻ mới đẹp nhất: ${optimalReorderDate.toLocaleDateString('vi-VN')}.`,
          `Your ${state.restockBagGrams}g bag has ~${remainingDays} days (${remainingGrams}g) left. Ideal reorder: ${optimalReorderDate.toLocaleDateString('en-US')}.`
        ),
      });
      showToast(t('Đã bật nhắc hết hạt qua thông báo trình duyệt!', 'Browser restock notification enabled!'));
    } else {
      showToast(t('Bạn đã tắt quyền thông báo trình duyệt.', 'Browser notification permission declined.'));
    }
  };

  const handleQuickReorder = () => {
    if (!selectedProduct) return;
    const matchedVar =
      selectedProduct.variants?.find((v) => v.label.includes(String(state.restockBagGrams))) ||
      selectedProduct.variants?.[0];
    addToCart({
      productId: selectedProduct.id,
      slug: selectedProduct.slug,
      sku: selectedProduct.sku,
      nameVi: selectedProduct.name_vi,
      nameEn: selectedProduct.name_en,
      variantLabel: matchedVar?.label || `${state.restockBagGrams}g`,
      unitPriceVnd: matchedVar?.priceVnd || selectedProduct.price_vnd,
      unitPriceUsd: matchedVar?.priceUsd || selectedProduct.price_usd,
      quantity: 1,
      imageKey: selectedProduct.image_key,
    });
    setPendingVoucherCode('ROARREFILL5');
    setCartOpen(true);
    showToast(
      t(
        `Đã đặt lại ${selectedProduct.name_vi} đúng gu + tự áp mã khách quen ROARREFILL5 (-5%)!`,
        `Reordered ${selectedProduct.name_en} + auto-applied ROARREFILL5 (-5%)!`
      )
    );
  };

  const handleCopyZaloReminder = async () => {
    const prodName = selectedProduct ? (lang === 'vi' ? selectedProduct.name_vi : selectedProduct.name_en) : 'ROAR Coffee';
    const msg =
      lang === 'vi'
        ? `⏰ Lịch nhắc hết cà phê ROAR: Túi ${prodName} (${state.restockBagGrams}g) dự kiến hết ngày ${runOutDate.toLocaleDateString('vi-VN')}. Đặt mẻ rang mới đẹp nhất ngày ${optimalReorderDate.toLocaleDateString('vi-VN')} (mã khách quen -5%: ROARREFILL5) tại https://roarcoffee.vn/nhac-het-hat`
        : `⏰ ROAR Refill Reminder: ${prodName} (${state.restockBagGrams}g) runs out around ${runOutDate.toLocaleDateString('en-US')}. Reorder fresh roast on ${optimalReorderDate.toLocaleDateString('en-US')} with 5% off code ROARREFILL5 at https://roarcoffee.vn/nhac-het-hat`;
    try {
      await navigator.clipboard?.writeText(msg);
      showToast(
        t(
          'Đã sao chép lịch nhắc! Dán vào Zalo "Cloud của tôi" hoặc nhóm văn phòng nhé.',
          'Copied reminder text! Paste it into Zalo or your team chat.'
        )
      );
    } catch {
      showToast(msg);
    }
  };

  const handleActivateBirthdayClub = () => {
    const mStr = String(bdayMonth).padStart(2, '0');
    const dStr = String(bdayDay).padStart(2, '0');
    const code = `ROAR-BDAY-${mStr}${dStr}`;
    persistUpdate({
      birthdayMonth: bdayMonth,
      birthdayDay: bdayDay,
      birthdayVoucherCode: code,
    });
    setPendingVoucherCode(code);
    showToast(
      t(
        `Chào mừng bạn vào ROAR Birthday Club! Đã kích hoạt mã sinh nhật ${code} (-20%)!`,
        `Welcome to ROAR Birthday Club! Activated ${code} (20% OFF)!`
      )
    );
  };

  const isBirthdayMonth = state.birthdayMonth === new Date().getMonth() + 1;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT: Smart Bean Restock Calculator */}
      <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-6 sm:p-7 space-y-6">
        <div className="space-y-1.5 border-b border-[#202020]/10 dark:border-white/10 pb-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Coffee className="w-3.5 h-3.5" />
            <span>{t('DỰ BÁO HẾT HẠT THÔNG MINH · ĐÚNG NHỊP RANG MỚI', 'SMART BEAN RESTOCK CALCULATOR')}</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Nhắc Hết Hạt Thông Minh & Mua Lại 1 Chạm', 'Smart Bean Run-Out Forecast & 1-Tap Reorder')}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1.5 block sm:col-span-2">
            <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Dòng cà phê bạn đang uống', 'Your Current ROAR Coffee')}
            </span>
            <select
              value={state.restockProductSlug}
              onChange={(e) => persistUpdate({ restockProductSlug: e.target.value })}
              className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3.5 py-2.5 text-sm font-medium"
            >
              {products.slice(0, 12).map((p) => (
                <option key={p.slug} value={p.slug}>
                  {lang === 'vi' ? p.name_vi : p.name_en} — {formatPrice(p.price_vnd, p.price_usd)}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 block">
              {t('Khối lượng túi đang mở', 'Bag Weight')}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {BAG_WEIGHTS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => persistUpdate({ restockBagGrams: w })}
                  className={`py-2 rounded-lg border font-mono font-bold cursor-pointer transition ${
                    state.restockBagGrams === w
                      ? 'bg-[#00552B] text-white border-[#00552B] dark:bg-[#C6A667] dark:text-[#0E1512] dark:border-[#C6A667]'
                      : 'border-[#202020]/15 dark:border-white/15'
                  }`}
                >
                  {w >= 1000 ? '1 kg' : `${w}g`}
                </button>
              ))}
            </div>
          </div>

          <label className="space-y-1.5 block">
            <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Ngày khui túi cà phê', 'Bag Opened Date')}
            </span>
            <input
              type="date"
              value={state.restockStartDate}
              onChange={(e) => persistUpdate({ restockStartDate: e.target.value })}
              className="w-full rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 font-mono"
            />
          </label>

          <div className="space-y-1.5 sm:col-span-2">
            <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 block">
              {t('Phương pháp pha chủ yếu', 'Primary Brew Method')}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BREW_METHODS.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => persistUpdate({ restockMethod: bm.id })}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer transition ${
                    state.restockMethod === bm.id
                      ? 'border-[#00552B] bg-[#00552B]/10 dark:border-[#C6A667] dark:bg-[#C6A667]/15'
                      : 'border-[#202020]/12 dark:border-white/12'
                  }`}
                >
                  <p className="font-bold text-[11px] truncate">{t(bm.vi, bm.en)}</p>
                  <p className="font-mono text-[10px] text-[#00552B] dark:text-[#C6A667]">{bm.gramsPerCup}g / ly</p>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75">
                {t('Số ly thưởng thức mỗi ngày', 'Cups Per Day')}
              </span>
              <span className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {state.restockCupsPerDay} ly/ngày · {dailyGrams}g/ngày
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              value={state.restockCupsPerDay}
              onChange={(e) => persistUpdate({ restockCupsPerDay: Number(e.target.value) })}
              className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
            />
          </div>
        </div>

        {/* Live Bean Jar Gauge */}
        <div className="rounded-xl bg-[#0E1D15] text-[#F8F5EF] border border-[#C6A667]/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
                {t('Mức hạt ước tính còn lại trong hũ', 'Estimated Remaining Beans')}
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums mt-0.5">
                {remainingGrams}g{' '}
                <span className="text-sm font-normal text-white/70">
                  / {state.restockBagGrams}g · {t(`còn ${remainingDays} ngày`, `${remainingDays} days left`)}
                </span>
              </p>
            </div>
            <div className="text-right font-mono text-xs tabular-nums">
              <span className="block text-white/60">{t('Dự kiến hết hạt', 'Est. Run-Out')}</span>
              <span className="font-bold text-[#E6CC93]">
                {runOutDate.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US')}
              </span>
            </div>
          </div>

          <div className="h-3 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                remainingPct <= 20 ? 'bg-amber-400' : 'bg-gradient-to-r from-[#C6A667] to-[#7CE0A8]'
              }`}
              style={{ width: `${remainingPct}%` }}
            />
          </div>

          <p className="text-xs text-white/80">
            {t(
              `Gợi ý đặt mẻ rang mới vào ngày ${optimalReorderDate.toLocaleDateString('vi-VN')} (trước khi hết 3 ngày) để hạt kịp degas và thơm ngon đúng đỉnh!`,
              `Best reorder date: ${optimalReorderDate.toLocaleDateString('en-US')} (3 days early) so your fresh roast arrives at peak flavor!`
            )}
          </p>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleQuickReorder}
              className="px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{t('Mua Lại Đúng Gu Trong 3s (-5%)', '3-Sec 1-Tap Reorder (-5%)')}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadIcs}
              className="px-3.5 py-2.5 rounded-xl border border-[#C6A667]/60 text-[#E6CC93] hover:bg-[#C6A667]/15 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>{t('Lịch Điện Thoại (.ics)', 'Calendar (.ics)')}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyZaloReminder}
              className="px-3.5 py-2.5 rounded-xl border border-emerald-300/40 text-emerald-200 hover:bg-emerald-400/15 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t('Gửi Nhắc Zalo', 'Copy Zalo Reminder')}</span>
            </button>
            <button
              type="button"
              onClick={handleEnableBrowserNotify}
              className="px-3.5 py-2.5 rounded-xl border border-white/20 text-white/85 hover:border-[#C6A667] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              <span>{t('Nhắc Trình Duyệt', 'Browser Alert')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* RIGHT: ROAR Birthday Club */}
      <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-[#0F241A] via-[#0B1611] to-[#1A140B] text-[#F8F5EF] border border-[#C6A667]/50 p-6 sm:p-7 space-y-5 shadow-xl">
        <div className="space-y-1.5 border-b border-white/10 pb-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C6A667] flex items-center gap-1.5">
            <Cake className="w-3.5 h-3.5" />
            <span>ROAR BIRTHDAY CLUB · -20%</span>
          </p>
          <h3 className="text-xl sm:text-2xl font-serif font-bold text-white">
            {t('Đặc Quyền Quà Sinh Nhật Thành Viên', 'Member Birthday Coffee Gift')}
          </h3>
          <p className="text-xs text-white/75 leading-relaxed">
            {t(
              'Đăng ký ngày sinh của bạn để nhận ngay mã đặc quyền giảm 20% (tối đa 120.000₫) + thiệp chúc sinh nhật sáp vàng miễn phí từ ROAR COFFEE.',
              'Register your birthday to unlock an exclusive 20% OFF voucher (up to 120,000 VND) plus a complimentary wax-seal birthday greeting card.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <label className="space-y-1.5 block">
            <span className="text-white/75 font-semibold">{t('Ngày sinh', 'Day')}</span>
            <select
              value={bdayDay}
              onChange={(e) => setBdayDay(Number(e.target.value))}
              className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2.5 text-white font-mono"
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {String(d).padStart(2, '0')}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 block">
            <span className="text-white/75 font-semibold">{t('Tháng sinh', 'Month')}</span>
            <select
              value={bdayMonth}
              onChange={(e) => setBdayMonth(Number(e.target.value))}
              className="w-full rounded-xl bg-black/40 border border-white/15 px-3 py-2.5 text-white font-mono"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {t(`Tháng ${m}`, `Month ${m}`)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
          onClick={handleActivateBirthdayClub}
          className="w-full py-3 rounded-xl bg-[#C6A667] hover:bg-[#b59454] text-[#0E1512] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <Sparkles className="w-4 h-4" />
          <span>
            {state.birthdayVoucherCode
              ? t('Cập Nhật & Áp Dụng Mã Sinh Nhật', 'Update & Apply Birthday Code')
              : t('Mở Khóa Quà Sinh Nhật (-20%)', 'Unlock Birthday Gift (-20%)')}
          </span>
        </button>

        {state.birthdayVoucherCode && (
          <div className="rounded-xl bg-white/6 border border-[#C6A667]/45 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#C6A667]">
                {isBirthdayMonth
                  ? t('CHÚC MỪNG THÁNG SINH NHẬT CỦA BẠN!', 'HAPPY BIRTHDAY MONTH!')
                  : t('MÃ QUÀ SINH NHẬT ĐÃ SẴN SÀNG', 'YOUR BIRTHDAY VOUCHER')}
              </span>
              <span className="text-[11px] font-mono text-white/70">
                {String(state.birthdayDay || bdayDay).padStart(2, '0')}/
                {String(state.birthdayMonth || bdayMonth).padStart(2, '0')}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 bg-black/35 rounded-lg px-3 py-2">
              <span className="font-mono text-base font-bold text-[#E6CC93] tracking-wider">
                {state.birthdayVoucherCode}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(state.birthdayVoucherCode).catch(() => {});
                  setPendingVoucherCode(state.birthdayVoucherCode);
                  setCopiedBday(true);
                  setTimeout(() => setCopiedBday(false), 1800);
                  showToast(t(`Đã áp dụng mã sinh nhật ${state.birthdayVoucherCode}!`, `Applied ${state.birthdayVoucherCode}!`));
                }}
                className="text-xs font-semibold text-[#E6CC93] inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedBday ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedBday ? t('Đã gắn', 'Applied') : t('Dùng ngay', 'Apply')}</span>
              </button>
            </div>
            <p className="text-[11px] text-white/70">
              {t(
                'Giảm 20% tối đa 120.000₫ cho đơn từ 199.000₫. Đồng bộ tự động với tài khoản ROAR của bạn.',
                '20% OFF up to 120,000 VND for orders from 199,000 VND. Synced automatically with your ROAR account.'
              )}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
