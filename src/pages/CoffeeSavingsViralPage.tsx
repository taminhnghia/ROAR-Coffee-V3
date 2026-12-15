import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Coins,
  Download,
  Flame,
  HelpCircle,
  Plane,
  Share2,
  Smartphone,
  Sparkles,
  Ticket,
  TrendingDown,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { exportViralStoryCardPng } from '../lib/viralResultCardExporter';

interface HomeMethodOption {
  id: 'phin' | 'espresso' | 'drip_bag';
  labelVi: string;
  labelEn: string;
  costPerCupVnd: number;
  noteVi: string;
}

const HOME_METHODS: HomeMethodOption[] = [
  {
    id: 'phin',
    labelVi: 'Tự pha Phin ROAR Rang Mộc',
    labelEn: 'Home Phin ROAR Pure Roast',
    costPerCupVnd: 5200,
    noteVi: '22g hạt rang mộc + đá/sữa nhẹ',
  },
  {
    id: 'espresso',
    labelVi: 'Máy pha Espresso / Moka Pot',
    labelEn: 'Home Espresso / Moka Pot',
    costPerCupVnd: 6400,
    noteVi: '18g hạt S18 rang mộc nguyên chất',
  },
  {
    id: 'drip_bag',
    labelVi: 'Phin Giấy ROAR (Túi 30 gói)',
    labelEn: 'ROAR Drip Bag (30-Pack)',
    costPerCupVnd: 7900,
    noteVi: 'Xé rót 2 phút ngay tại bàn làm việc',
  },
];

export const CoffeeSavingsViralPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { formatPrice, showToast, setPendingVoucherCode } = useStore();
  const [cupsPerDay, setCupsPerDay] = useState(2);
  const [cafeCupPrice, setCafeCupPrice] = useState(45000);
  const [daysPerMonth, setDaysPerMonth] = useState(24);
  const [methodId, setMethodId] = useState<'phin' | 'espresso' | 'drip_bag'>('phin');
  const [exporting, setExporting] = useState(false);
  const [voucherUnlocked, setVoucherUnlocked] = useState(false);

  const method = HOME_METHODS.find((m) => m.id === methodId) || HOME_METHODS[0];

  const metrics = useMemo(() => {
    const monthlyCups = cupsPerDay * daysPerMonth;
    const yearlyCups = monthlyCups * 12;
    const cafeYearlyVnd = yearlyCups * cafeCupPrice;
    const roarYearlyVnd = yearlyCups * method.costPerCupVnd;
    const savedYearlyVnd = Math.max(0, cafeYearlyVnd - roarYearlyVnd);
    const savedMonthlyVnd = Math.round(savedYearlyVnd / 12);
    const saved5YearsVnd = savedYearlyVnd * 5;
    const savePercent = cafeYearlyVnd > 0 ? Math.round((savedYearlyVnd / cafeYearlyVnd) * 100) : 0;

    // Fun relatable Vietnamese conversions
    const dalatTrips = Number((savedYearlyVnd / 3500000).toFixed(1));
    const goldTaelTenth = Number((savedYearlyVnd / 8500000).toFixed(1)); // chỉ vàng (~8.5tr)
    const iphonePct = Math.round((savedYearlyVnd / 22000000) * 100);

    return {
      monthlyCups,
      yearlyCups,
      cafeYearlyVnd,
      roarYearlyVnd,
      savedYearlyVnd,
      savedMonthlyVnd,
      saved5YearsVnd,
      savePercent,
      dalatTrips,
      goldTaelTenth,
      iphonePct,
    };
  }, [cupsPerDay, cafeCupPrice, daysPerMonth, method]);

  const formatVndShort = (val: number) => `${Math.round(val).toLocaleString('vi-VN')}₫`;

  const handleExportReceiptStory = async () => {
    setExporting(true);
    try {
      const funEquiv =
        metrics.goldTaelTenth >= 1
          ? `Đủ mua ~${metrics.goldTaelTenth} chỉ vàng hoặc ${metrics.dalatTrips} chuyến Đà Lạt mỗi năm!`
          : `Đủ cho ${metrics.dalatTrips} chuyến du lịch Đà Lạt hoặc ${metrics.iphonePct}% chiếc iPhone mới!`;

      await exportViralStoryCardPng({
        kicker: 'ROAR FINANCE LAB · HÓA ĐƠN TIẾT KIỆM CÀ PHÊ 1 NĂM',
        title: `${cupsPerDay} ly/ngày × ${formatVndShort(cafeCupPrice)} → ${method.labelVi}`,
        heroValue: `${(metrics.savedYearlyVnd / 1_000_000).toFixed(1)}TR`,
        heroUnit: 'vnđ tiết kiệm được mỗi năm',
        verdictBadge: `TIẾT KIỆM ${metrics.savePercent}% CHI PHÍ CÀ PHÊ`,
        verdictTone: 'emerald',
        verdictSummary: `${funEquiv} Trong 5 năm dư hẳn ${(metrics.saved5YearsVnd / 1_000_000).toFixed(0)} triệu đồng mà vẫn uống 100% Rang Mộc sạch.`,
        metrics: [
          {
            label: 'Tiền mua ngoài 1 năm',
            value: formatVndShort(metrics.cafeYearlyVnd),
            accent: 'rose',
          },
          {
            label: `Tự pha ROAR (${formatVndShort(method.costPerCupVnd)}/ly)`,
            value: formatVndShort(metrics.roarYearlyVnd),
            accent: 'emerald',
          },
          {
            label: 'Quy đổi chuyến đi Đà Lạt (3.5tr)',
            value: `${metrics.dalatTrips} chuyến / năm`,
            accent: 'gold',
          },
        ],
        targetUrl: 'https://roarcoffee.vn/mua-ngay?utm_source=story_savings&utm_medium=social_card&ref=ROARSAVE30',
        voucherCode: 'ROARSAVE30',
        voucherSubtitle: 'Giảm ngay 30.000₫ đơn cà phê rang mộc đầu tiên',
        ctaLine: 'Quét QR bắt đầu tự pha ngon chuẩn quán tại roarcoffee.vn/mua-ngay',
        fileSlug: `tiet-kiem-${Math.round(metrics.savedYearlyVnd / 1000000)}tr-nam`,
      });
      setPendingVoucherCode('ROARSAVE30');
      setVoucherUnlocked(true);
      showToast(
        t(
          'Đã tải Hóa Đơn Tiết Kiệm 9:16 & mở khóa mã ROARSAVE30 (-30K)!',
          '9:16 Savings Receipt downloaded & voucher ROARSAVE30 (-30K) unlocked!'
        )
      );
    } catch {
      showToast(t('Không thể xuất ảnh lúc này, vui lòng thử lại.', 'Could not export image right now.'));
    } finally {
      setExporting(false);
    }
  };

  const handleShareSavings = async () => {
    const shareUrl = 'https://roarcoffee.vn/so-sanh-chi-phi-1-ly?utm_source=user_share&utm_medium=viral_savings';
    const text = `Sốc luôn! Mỗi năm mình đang tốn ${formatVndShort(metrics.cafeYearlyVnd)} tiền mua cà phê ngoài (${cupsPerDay} ly/ngày). Đổi sang tự pha ROAR Rang Mộc tiết kiệm hẳn ${formatVndShort(metrics.savedYearlyVnd)}/năm (≈ ${metrics.dalatTrips} chuyến đi Đà Lạt)! Thử tính của bạn xem:`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: 'Bạn Đốt Bao Nhiêu Tiền Cà Phê 1 Năm? — ROAR COFFEE®', text, url: shareUrl });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${shareUrl}`);
      showToast(t('Đã sao chép kết quả — dán gửi bạn bè hoặc đăng Threads ngay!', 'Copied to clipboard!'));
    } catch {
      // dismissed
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 space-y-2.5">
        <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667] font-bold flex items-center gap-1.5">
          <Flame className="w-3.5 h-3.5" />
          ROAR FINANCE & COFFEE LAB · VIRAL COST CHECKER
        </p>
        <h1 className="text-2xl sm:text-4xl font-serif font-bold">
          {t('Bạn Đang “Đốt” Bao Nhiêu Tiền Cà Phê Mỗi Năm?', 'How Much Do You Spend on Coffee Every Year?')}
        </h1>
        <p className="text-xs sm:text-sm text-emerald-100/90 max-w-2xl leading-relaxed">
          {t(
            'So sánh trực quan chi phí gọi cà phê ngoài / app giao hàng so với tự pha cà phê rang mộc ROAR 100% nguyên chất — quy đổi ngay ra chuyến du lịch, chỉ vàng và xuất Hóa Đơn 9:16 khoe Story.',
            'Compare café and delivery coffee spending against home-brewing 100% pure-roasted ROAR coffee, see annual & 5-year savings, and export a 9:16 Story receipt.'
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-[#202020] dark:text-white">
                {t('1. Trung bình bạn uống mấy ly / ngày?', '1. How many cups per day?')}
              </span>
              <span className="font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {cupsPerDay} {t('ly / ngày', 'cups / day')}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={4}
              step={1}
              value={cupsPerDay}
              onChange={(e) => setCupsPerDay(Number(e.target.value))}
              className="w-full accent-[#00552B]"
            />
            <div className="flex justify-between text-[11px] font-mono text-[#202020]/50 dark:text-[#F1EFEA]/50">
              <span>1 ly</span>
              <span>2 ly</span>
              <span>3 ly</span>
              <span>4 ly</span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-[#202020] dark:text-white">
                {t('2. Giá trung bình 1 ly mua ngoài / đặt App', '2. Average Café / Delivery Cup Price')}
              </span>
              <span className="font-mono font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                {formatPrice(cafeCupPrice)}
              </span>
            </div>
            <input
              type="range"
              min={20000}
              max={75000}
              step={5000}
              value={cafeCupPrice}
              onChange={(e) => setCafeCupPrice(Number(e.target.value))}
              className="w-full accent-[#00552B]"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[25000, 35000, 45000, 55000, 65000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setCafeCupPrice(v)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold cursor-pointer border transition-colors ${
                    cafeCupPrice === v
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'border-[#202020]/15 dark:border-white/15 hover:border-[#00552B]'
                  }`}
                >
                  {v / 1000}K
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <span className="font-bold text-[#202020] dark:text-white">
                {t('3. Số ngày uống cà phê mỗi tháng', '3. Coffee drinking days per month')}
              </span>
              <span className="font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                {daysPerMonth} {t('ngày / tháng', 'days / mo')}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={30}
              step={1}
              value={daysPerMonth}
              onChange={(e) => setDaysPerMonth(Number(e.target.value))}
              className="w-full accent-[#00552B]"
            />
          </div>

          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm font-bold text-[#202020] dark:text-white">
              {t('4. Chọn cách tự pha ROAR Rang Mộc muốn so sánh', '4. Compare with Home-Brew Method')}
            </p>
            <div className="space-y-2">
              {HOME_METHODS.map((m) => {
                const active = m.id === methodId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethodId(m.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-[#003D25] text-white border-[#C6A667]'
                        : 'bg-[#F8F5EF] dark:bg-[#0E1512] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
                    }`}
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-bold">{lang === 'en' ? m.labelEn : m.labelVi}</p>
                      <p className={`text-[11px] ${active ? 'text-emerald-100/80' : 'text-[#202020]/60 dark:text-[#F1EFEA]/60'}`}>
                        {m.noteVi}
                      </p>
                    </div>
                    <span className={`font-mono text-xs font-extrabold shrink-0 tabular-nums ${active ? 'text-[#E5C98B]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                      ~{formatVndShort(m.costPerCupVnd)}/ly
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Live Savings Receipt */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#202020]/55 dark:text-[#F1EFEA]/55">
                  {t('SỐ TIỀN BẠN TIẾT KIỆM ĐƯỢC MỖI NĂM', 'ESTIMATED ANNUAL SAVINGS')}
                </p>
                <p className="text-3xl sm:text-5xl font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] mt-1 tabular-nums">
                  {formatPrice(metrics.savedYearlyVnd)}
                </p>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 mt-1 tabular-nums">
                  {t('Tương đương tiết kiệm', 'Equivalent to')}{' '}
                  <strong className="text-[#003D25] dark:text-emerald-300">{formatPrice(metrics.savedMonthlyVnd)}/tháng</strong> ·{' '}
                  {t('5 năm dư hẳn', '5-year savings')}{' '}
                  <strong className="text-[#003D25] dark:text-[#C6A667]">{formatPrice(metrics.saved5YearsVnd)}</strong>
                </p>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-xs font-extrabold shrink-0 tabular-nums inline-flex items-center gap-1">
                <TrendingDown className="w-3.5 h-3.5" /> -{metrics.savePercent}%
              </div>
            </div>

            {/* Visual Bar Comparison */}
            <div className="space-y-3 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-xs tabular-nums">
              <div className="space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>{t('Mua ngoài / App giao hàng (1 năm)', 'Café / Delivery Spending (1 Year)')}</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">
                    {formatPrice(metrics.cafeYearlyVnd)}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-rose-100 dark:bg-rose-950/40 overflow-hidden">
                  <div className="h-full bg-rose-500 rounded-full w-full" />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>{t('Tự pha ROAR Rang Mộc 100% (1 năm)', 'Home-Brewing ROAR Pure Roast (1 Year)')}</span>
                  <span className="font-mono text-[#00552B] dark:text-emerald-400 font-bold">
                    {formatPrice(metrics.roarYearlyVnd)}
                  </span>
                </div>
                <div className="h-3 rounded-full bg-emerald-100 dark:bg-emerald-950/40 overflow-hidden">
                  <div
                    className="h-full bg-[#00552B] dark:bg-[#C6A667] rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(8, 100 - metrics.savePercent)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Relatable Conversions */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 text-center tabular-nums">
              <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1">
                <Plane className="w-4 h-4 mx-auto text-[#00552B] dark:text-[#C6A667]" />
                <p className="text-base font-mono font-extrabold text-[#202020] dark:text-white">{metrics.dalatTrips}</p>
                <p className="text-[10.5px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Chuyến Đà Lạt', 'Da Lat Trips')}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1">
                <Coins className="w-4 h-4 mx-auto text-amber-600 dark:text-[#C6A667]" />
                <p className="text-base font-mono font-extrabold text-[#202020] dark:text-white">{metrics.goldTaelTenth}</p>
                <p className="text-[10.5px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Chỉ vàng / năm', 'Gold Units / Yr')}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1">
                <Smartphone className="w-4 h-4 mx-auto text-sky-600 dark:text-sky-400" />
                <p className="text-base font-mono font-extrabold text-[#202020] dark:text-white">{metrics.iphonePct}%</p>
                <p className="text-[10.5px] text-[#202020]/65 dark:text-[#F1EFEA]/65">{t('Chiếc iPhone mới', 'Of a New iPhone')}</p>
              </div>
            </div>

            {/* 9:16 Viral Export + Unlock ROARSAVE30 */}
            <div className="rounded-2xl bg-[#003D25] text-white p-4 border border-[#C6A667]/35 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10.5px] font-mono uppercase tracking-[0.16em] text-[#C6A667] font-bold">
                    {t('HÓA ĐƠN TIẾT KIỆM 9:16 + MÃ 30.000₫', '9:16 SAVINGS RECEIPT + 30K CODE')}
                  </p>
                  <p className="text-xs text-emerald-100/90 mt-0.5 leading-snug">
                    {t(
                      'Tải ảnh hóa đơn 9:16 khoe lên TikTok/Threads/Story và tự động mở khóa mã ROARSAVE30 (-30K).',
                      'Export your 9:16 savings receipt for Story/Threads and unlock voucher ROARSAVE30 (-30K).'
                    )}
                  </p>
                </div>
                <Ticket className="w-5 h-5 text-[#C6A667] shrink-0" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleExportReceiptStory}
                  disabled={exporting}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exporting ? t('Đang vẽ ảnh...', 'Exporting...') : t('Tải Hóa Đơn 9:16 + Mã 30K', 'Export 9:16 + 30K')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareSavings}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#C6A667]" />
                  <span>{t('Khoe kết quả cho bạn', 'Share Result')}</span>
                </button>
              </div>
              {voucherUnlocked && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15 text-[11px]">
                  <span className="text-emerald-200 font-semibold">
                    ✓ {t('Đã lưu mã', 'Saved')} <strong className="font-mono text-[#E5C98B]">ROARSAVE30</strong>
                  </span>
                  <Link to={localePath('/mua-ngay')} className="inline-flex items-center gap-1 font-bold text-[#C6A667] hover:underline">
                    {t('Chọn Combo Tự Pha Ngay', 'Shop Home Bundles')} <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {t('Muốn giảm thêm 50.000₫ cùng đồng nghiệp?', 'Want an extra 50K off with 2 friends?')}
              </p>
              <p className="text-[11px] text-[#202020]/70 dark:text-[#F1EFEA]/70">
                {t('Rủ 2 người bạn bấm tiếp sức để mở khóa hộp quà & mã 50K cho cả 3.', 'Invite 2 friends to unlock a 50K group voucher for all 3.')}
              </p>
            </div>
            <Link
              to={localePath('/mo-khoa-qua-nhom')}
              className="px-3.5 py-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold shrink-0"
            >
              {t('Mở khóa ngay', 'Unlock Now')}
            </Link>
          </div>
        </div>
      </div>

      {/* SEO FAQ */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-serif font-bold text-[#003D25] dark:text-[#C6A667] flex items-center gap-2">
          <HelpCircle className="w-4 h-4" />
          <span>{t('Câu hỏi thường gặp khi chuyển sang tự pha cà phê tại nhà & văn phòng', 'Home & Office Coffee Savings FAQ')}</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Tự pha 1 ly cà phê rang mộc thật tốn bao nhiêu tiền?', 'How much does 1 home-brewed pure coffee cup cost?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Với 18–22g hạt rang mộc ROAR (giá từ 240.000₫/kg), chi phí nguyên liệu mỗi ly chỉ từ 4.500₫–6.000₫ — rẻ hơn 7 đến 10 lần so với gọi ship ngoài.', 'Using 18–22g of pure-roasted ROAR beans costs roughly 4,500–6,000 VND per cup—7–10× less than café delivery.')}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Không có máy pha Espresso thì tự pha ở văn phòng cách nào nhanh nhất?', 'What is the fastest way to brew at the office without a machine?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Cà phê Phin Giấy ROAR (túi 30 phin) chỉ cần xé gói gài miệng ly và rót nước nóng 90 giây — không cần rửa phin mà vẫn uống 100% cà phê xay thật.', 'ROAR 30-pack Drip Bags brew genuine freshly ground coffee in 90 seconds with hot water and zero cleanup.')}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] space-y-1.5">
            <h3 className="font-bold text-[#202020] dark:text-white">
              {t('Uống cà phê tự pha có kiểm soát được lượng đường & sức khỏe tốt hơn không?', 'Is home-brewed coffee healthier than delivery coffee?')}
            </h3>
            <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75">
              {t('Có. Bạn chủ động 100% nguồn hạt rang mộc không độn đậu nành/bơ và giảm được 60–90% lượng sữa đặc, đường ẩn so với ly pha sẵn ngoài hàng.', 'Yes—you control 100% pure beans and eliminate hidden syrups, butter additives, and excess condensed milk.')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
