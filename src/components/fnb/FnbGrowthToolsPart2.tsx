import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calculator,
  CheckCircle2,
  Coffee,
  Copy,
  CreditCard,
  Download,
  Percent,
  Plus,
  Printer,
  QrCode,
  Sparkles,
  Tag,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { generateGiftQrDataUrl } from '../gift/giftExportUtils';
import { PoweredByRoarFooter } from './FnbOpsToolsPart1';
import { VndNumberInput } from './fnbPrintUtils';

// ============================================================================
// TOOL 4: DELIVERY APP PRICING CALCULATOR (GrabFood / ShopeeFood / BeFood)
// ============================================================================
interface AppMenuItem {
  id: string;
  name: string;
  inStorePrice: number;
  cogs: number;
  packagingFee: number;
}

const DEFAULT_APP_ITEMS: AppMenuItem[] = [
  { id: 'a1', name: 'Cà Phê Sữa Đá Sài Gòn', inStorePrice: 35000, cogs: 11500, packagingFee: 3500 },
  { id: 'a2', name: 'Bạc Xỉu Kem Sữa Dừa', inStorePrice: 39000, cogs: 13500, packagingFee: 3500 },
  { id: 'a3', name: 'Latte Nghệ Nhân ROAR', inStorePrice: 49000, cogs: 16500, packagingFee: 4000 },
  { id: 'a4', name: 'Cà Phê Muối Kem Mặn', inStorePrice: 49000, cogs: 15500, packagingFee: 4000 },
  { id: 'a5', name: 'Cold Brew Cam Sả', inStorePrice: 55000, cogs: 17000, packagingFee: 4500 },
];

const PLATFORM_PRESETS = [
  { id: 'grab', label: 'GrabFood (25% + 2% VAT)', commissionPct: 27, voucherPct: 6, adPct: 3 },
  { id: 'shopee', label: 'ShopeeFood (22–25%)', commissionPct: 25, voucherPct: 8, adPct: 2 },
  { id: 'be', label: 'BeFood (20–23%)', commissionPct: 22, voucherPct: 5, adPct: 2 },
  { id: 'custom', label: 'Tùy chỉnh khác', commissionPct: 25, voucherPct: 5, adPct: 0 },
] as const;

export const DeliveryAppPricingTool: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();

  const [platform, setPlatform] = useState<'grab' | 'shopee' | 'be' | 'custom'>('grab');
  const [commissionPct, setCommissionPct] = useState(27);
  const [voucherPct, setVoucherPct] = useState(6);
  const [adPct, setAdPct] = useState(3);
  const [items, setItems] = useState<AppMenuItem[]>(DEFAULT_APP_ITEMS);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('45000');
  const [newCogs, setNewCogs] = useState('14000');
  const [newPack, setNewPack] = useState('3500');

  const selectPlatform = (id: 'grab' | 'shopee' | 'be' | 'custom') => {
    setPlatform(id);
    const p = PLATFORM_PRESETS.find((x) => x.id === id);
    if (p) {
      setCommissionPct(p.commissionPct);
      setVoucherPct(p.voucherPct);
      setAdPct(p.adPct);
    }
  };

  const totalFeePct = Math.min(75, Math.max(0, commissionPct + voucherPct + adPct));
  const netKeepRatio = Math.max(0.25, 1 - totalFeePct / 100);

  const computed = useMemo(
    () =>
      items.map((it) => {
        const targetProfitInStore = it.inStorePrice - it.cogs;
        // Profit if keeping in-store price on delivery app
        const oldPriceNetRevenue = it.inStorePrice * netKeepRatio;
        const oldPriceProfit = Math.round(oldPriceNetRevenue - it.cogs - it.packagingFee);
        // Recommended App Price to preserve 100% of in-store VND profit:
        // AppPrice * netKeepRatio - cogs - pack = targetProfitInStore
        const rawRec = (targetProfitInStore + it.cogs + it.packagingFee) / netKeepRatio;
        const recommendedAppPrice = Math.ceil(rawRec / 1000) * 1000;
        const newProfit = Math.round(recommendedAppPrice * netKeepRatio - it.cogs - it.packagingFee);
        const markupPct = it.inStorePrice > 0 ? Math.round(((recommendedAppPrice - it.inStorePrice) / it.inStorePrice) * 100) : 0;
        return {
          ...it,
          targetProfitInStore,
          oldPriceProfit,
          recommendedAppPrice,
          newProfit,
          markupPct,
        };
      }),
    [items, netKeepRatio]
  );

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setItems((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        name: newName.trim(),
        inStorePrice: Math.max(10000, Number(newPrice) || 40000),
        cogs: Math.max(2000, Number(newCogs) || 14000),
        packagingFee: Math.max(0, Number(newPack) || 3500),
      },
    ]);
    setNewName('');
    showToast(t('Đã thêm món vào bảng tính giá App!', 'Added drink to delivery pricing table!'));
  };

  const handleExportCsv = () => {
    const rows = [
      ['Tên món', 'Giá tại quán', 'Giá vốn (COGS)', 'Bao bì giao hàng', 'Lãi nếu giữ giá cũ', 'Giá đề xuất lên App', 'Lãi sau khi tăng giá'],
      ...computed.map((c) => [
        c.name,
        c.inStorePrice,
        c.cogs,
        c.packagingFee,
        c.oldPriceProfit,
        c.recommendedAppPrice,
        c.newProfit,
      ]),
    ];
    const csv = rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-Gia-Ban-App-${platform}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t('Đã xuất bảng giá lên App ra CSV!', 'Exported App Pricing CSV!'));
  };

  return (
    <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
            {t('Bộ Tính Giá Bán GrabFood / ShopeeFood / BeFood (Chống Lỗ Chiết Khấu)', 'Delivery App Menu Pricing Calculator')}
          </h3>
          <p className="text-xs opacity-70 mt-0.5">
            {t(
              'Tự động cộng bù chiết khấu sàn, đồng tài trợ voucher, quảng cáo và bao bì mang đi để giữ nguyên tiền lãi/ly như bán tại quán.',
              'Automatically covers platform commission, promo co-funding, ad spend, and takeaway packaging so every app order preserves your exact in-store profit.'
            )}
          </p>
        </div>
        <div className="print:hidden flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> {t('In Bảng Giá', 'Print Sheet')}
          </button>
        </div>
      </div>

      {/* Platform Presets & Fee Sliders */}
      <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-4 space-y-3 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {PLATFORM_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPlatform(p.id)}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                platform === p.id
                  ? 'bg-[#00552B] text-white'
                  : 'bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">{t('Chiết khấu sàn + VAT (%)', 'Commission + VAT (%)')}</label>
            <input
              type="number"
              min={0}
              max={50}
              value={commissionPct}
              onChange={(e) => setCommissionPct(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono font-bold text-right"
            />
          </div>
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">{t('Quán hỗ trợ Voucher (%)', 'Merchant Promo (%)')}</label>
            <input
              type="number"
              min={0}
              max={30}
              value={voucherPct}
              onChange={(e) => setVoucherPct(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono font-bold text-right"
            />
          </div>
          <div>
            <label className="block text-[10px] opacity-70 mb-0.5">{t('Quảng cáo / Flash Sale (%)', 'Ads / Boost (%)')}</label>
            <input
              type="number"
              min={0}
              max={25}
              value={adPct}
              onChange={(e) => setAdPct(Math.max(0, Number(e.target.value) || 0))}
              className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono font-bold text-right"
            />
          </div>
          <div className="rounded-lg bg-[#00552B]/10 dark:bg-[#C6A667]/15 px-3 py-1.5 flex flex-col justify-center">
            <span className="text-[10px] opacity-75">{t('Tổng phí sàn trừ:', 'Total App Cut:')}</span>
            <span className="font-mono text-base font-extrabold text-[#00552B] dark:text-[#E6C987]">
              -{totalFeePct}% <span className="text-[10px] font-normal">({t('Quán nhận', 'Net')} {100 - totalFeePct}%)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Pricing Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F5EF] dark:bg-[#0E1512] text-[11px]">
            <tr>
              <th className="px-3 py-2.5">{t('Tên món', 'Drink')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('Giá tại quán', 'In-Store')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('Giá vốn + Bao bì', 'COGS + Pack')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('Lãi nếu giữ giá cũ', 'Profit @ Old Price')}</th>
              <th className="px-3 py-2.5 text-right text-[#00552B] dark:text-[#E6C987]">{t('Giá Đề Xuất Lên App', 'Recommended App Price')}</th>
              <th className="px-2.5 py-2.5 text-right">{t('Lãi bảo toàn', 'Protected Profit')}</th>
              <th className="px-2 py-2.5 print:hidden"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {computed.map((c) => (
              <tr key={c.id}>
                <td className="px-3 py-2.5 font-bold">{c.name}</td>
                <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">{c.inStorePrice.toLocaleString('vi-VN')}₫</td>
                <td className="px-2.5 py-2.5 text-right font-mono tabular-nums opacity-75">
                  {(c.cogs + c.packagingFee).toLocaleString('vi-VN')}₫
                </td>
                <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                  <span
                    className={`px-2 py-0.5 rounded font-bold ${
                      c.oldPriceProfit <= 5000
                        ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {c.oldPriceProfit.toLocaleString('vi-VN')}₫
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-extrabold text-sm tabular-nums text-[#00552B] dark:text-[#E6C987]">
                  {c.recommendedAppPrice.toLocaleString('vi-VN')}₫
                  <span className="block text-[10px] font-semibold opacity-70">+{c.markupPct}%</span>
                </td>
                <td className="px-2.5 py-2.5 text-right font-mono font-bold tabular-nums text-[#00552B] dark:text-[#7CE0A6]">
                  +{c.newProfit.toLocaleString('vi-VN')}₫
                </td>
                <td className="px-2 py-2.5 print:hidden">
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((x) => x.id !== c.id))}
                    className="p-1 opacity-45 hover:opacity-100 hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Dish Row */}
      <form onSubmit={handleAddItem} className="print:hidden flex flex-wrap gap-2 pt-2 border-t border-[#202020]/10 dark:border-white/10 text-xs">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t('Tên món thêm vào bảng...', 'Add drink name...')}
          className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
        />
        <VndNumberInput value={Number(newPrice) || 0} onChangeValue={(v) => setNewPrice(String(v))} placeholder="Giá quán" className="w-28 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right tabular-nums" />
        <VndNumberInput value={Number(newCogs) || 0} onChangeValue={(v) => setNewCogs(String(v))} placeholder="Giá vốn" className="w-28 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right tabular-nums" />
        <VndNumberInput value={Number(newPack) || 0} onChangeValue={(v) => setNewPack(String(v))} placeholder="Bao bì" className="w-24 px-2.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono text-right tabular-nums" />
        <button type="submit" className="px-4 py-2 rounded-lg bg-[#00552B] text-white font-bold inline-flex items-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> {t('Thêm món', 'Add')}
        </button>
      </form>

      <PoweredByRoarFooter />
    </div>
  );
};

// ============================================================================
// TOOL 5: LOYALTY STAMP CARD & IN-STORE PROMO VOUCHER BUILDER (/tao-the-tich-diem)
// ============================================================================
export const LoyaltyStampVoucherBuilder: React.FC = () => {
  const { t } = useI18n();
  const [cardMode, setCardMode] = useState<'stamp' | 'promo'>('stamp');
  const [cafeName, setCafeName] = useState('ROAR Partner Coffee House');
  const [address, setAddress] = useState('128 Nguyễn Huệ, Q.1 · Hotline: 0900 888 999');
  const [stampCount, setStampCount] = useState<6 | 8 | 10>(10);
  const [rewardHeadline, setRewardHeadline] = useState('MUA 9 LY — TẶNG NGAY 1 LY BẤT KỲ');
  const [promoHeadline, setPromoHeadline] = useState('GIỜ VÀNG BUỔI SÁNG · GIẢM 20%');
  const [promoSub, setPromoSub] = useState('Áp dụng khung giờ 06:30 – 09:30 Thứ 2 đến Thứ 6 cho toàn bộ Cà Phê Phin & Espresso');
  const [promoCode, setPromoCode] = useState('MORNING20');
  const [promoExpiry, setPromoExpiry] = useState('HSD: 31/12/2026');
  const [qrUrl, setQrUrl] = useState('https://roarcoffee.vn');
  const [theme, setTheme] = useState<'forest' | 'espresso' | 'cream'>('forest');
  const [qrImg, setQrImg] = useState('');

  useEffect(() => {
    let active = true;
    generateGiftQrDataUrl(qrUrl.trim() || 'https://roarcoffee.vn', 200)
      .then((u) => active && setQrImg(u))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrUrl]);

  const sheetClass =
    theme === 'forest'
      ? 'bg-[#003D25] text-[#F8F5EF] border-[#C6A667]/65'
      : theme === 'espresso'
        ? 'bg-[#1D1510] text-[#F8F5EF] border-[#C6A667]/55'
        : 'bg-[#FCFBF8] text-[#1D1B18] border-[#003D25]/30';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Controls */}
      <div className="lg:col-span-5 print:hidden bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3 text-xs">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Award className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
          {t('Thiết Kế Thẻ Tích Điểm & Standee Khuyến Mãi', 'Loyalty Stamp Card & Promo Standee Designer')}
        </h3>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setCardMode('stamp')}
            className={`py-2 rounded-xl font-bold cursor-pointer ${
              cardMode === 'stamp' ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-[#0E1512]'
            }`}
          >
            <Coffee className="w-3.5 h-3.5 inline mr-1" /> {t('Thẻ Tích Điểm', 'Stamp Card')}
          </button>
          <button
            type="button"
            onClick={() => setCardMode('promo')}
            className={`py-2 rounded-xl font-bold cursor-pointer ${
              cardMode === 'promo' ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-[#0E1512]'
            }`}
          >
            <Tag className="w-3.5 h-3.5 inline mr-1" /> {t('Voucher / Standee', 'Promo Standee')}
          </button>
        </div>

        <input type="text" value={cafeName} onChange={(e) => setCafeName(e.target.value)} placeholder={t('Tên quán', 'Cafe name')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold" />
        <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t('Địa chỉ / Hotline', 'Address / Hotline')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />

        {cardMode === 'stamp' ? (
          <>
            <div className="flex items-center gap-2">
              <span className="font-semibold">{t('Số ô đóng dấu:', 'Stamps:')}</span>
              {([6, 8, 10] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStampCount(n)}
                  className={`px-3 py-1 rounded-lg font-mono font-bold cursor-pointer ${
                    stampCount === n ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-[#0E1512]'
                  }`}
                >
                  {n} ô
                </button>
              ))}
            </div>
            <input type="text" value={rewardHeadline} onChange={(e) => setRewardHeadline(e.target.value)} placeholder={t('Ưu đãi khi tích đủ dấu', 'Reward headline')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-semibold" />
          </>
        ) : (
          <>
            <input type="text" value={promoHeadline} onChange={(e) => setPromoHeadline(e.target.value)} placeholder={t('Tiêu đề khuyến mãi lớn', 'Promo headline')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold" />
            <textarea rows={2} value={promoSub} onChange={(e) => setPromoSub(e.target.value)} placeholder={t('Điều kiện áp dụng', 'Promo terms')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase())} placeholder="MÃ VOUCHER" className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono font-bold" />
              <input type="text" value={promoExpiry} onChange={(e) => setPromoExpiry(e.target.value)} placeholder="HSD" className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            </div>
          </>
        )}

        <input type="url" value={qrUrl} onChange={(e) => setQrUrl(e.target.value)} placeholder={t('Link QR (Fanpage / Zalo OA / Google Maps)', 'QR link')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />

        <div className="flex flex-wrap gap-1.5">
          {([
            ['forest', 'Xanh ROAR'],
            ['espresso', 'Nâu Espresso'],
            ['cream', 'Kem Sáng'],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTheme(k)}
              className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                theme === k ? 'bg-[#00552B] text-white border-[#00552B]' : 'border-[#202020]/15 dark:border-white/15'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="w-full py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Printer className="w-4 h-4" /> {t('In Thẻ / Standee PDF Ngay', 'Print Card / Standee PDF')}
        </button>
      </div>

      {/* Printable Preview */}
      <div className="lg:col-span-7 flex justify-center">
        <div className={`w-full max-w-[520px] rounded-2xl border-2 p-6 sm:p-7 shadow-xl space-y-5 ${sheetClass}`}>
          <div className="flex items-start justify-between gap-3 border-b border-current/15 pb-4">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C6A667] font-bold">
                {cardMode === 'stamp' ? 'MEMBER LOYALTY CARD' : 'IN-STORE SPECIAL OFFER'}
              </p>
              <h3 className="text-xl sm:text-2xl font-extrabold mt-0.5">{cafeName}</h3>
              <p className="text-[11px] opacity-75 mt-0.5">{address}</p>
            </div>
            {qrImg && (
              <div className="bg-white p-1.5 rounded-lg shrink-0">
                <img src={qrImg} alt="QR" className="w-16 h-16 block" />
              </div>
            )}
          </div>

          {cardMode === 'stamp' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#C6A667]/45 bg-[#C6A667]/12 px-4 py-2.5 text-center">
                <p className="text-xs sm:text-sm font-extrabold tracking-wide text-[#C6A667]">{rewardHeadline}</p>
              </div>
              <div className={`grid ${stampCount === 6 ? 'grid-cols-3' : stampCount === 8 ? 'grid-cols-4' : 'grid-cols-5'} gap-3`}>
                {Array.from({ length: stampCount }).map((_, idx) => {
                  const isGift = idx === stampCount - 1;
                  return (
                    <div
                      key={idx}
                      className={`aspect-square rounded-full border-2 border-dashed flex flex-col items-center justify-center text-center p-1 ${
                        isGift ? 'border-[#C6A667] bg-[#C6A667]/20 text-[#C6A667]' : 'border-current/35 opacity-80'
                      }`}
                    >
                      {isGift ? (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span className="text-[9px] font-extrabold uppercase mt-0.5">FREE</span>
                        </>
                      ) : (
                        <>
                          <Coffee className="w-3.5 h-3.5 opacity-60" />
                          <span className="text-[10px] font-mono font-bold mt-0.5">#{idx + 1}</span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-center opacity-75">
                {t('Khách hàng mang theo thẻ khi mua đồ uống tại quầy để nhân viên đóng dấu xác nhận.', 'Present this card at the counter for every beverage purchase.')}
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-center py-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C6A667]/20 text-[#C6A667] text-[11px] font-bold">
                <Percent className="w-3.5 h-3.5" /> {t('ƯU ĐÃI ĐẶC QUYỀN TẠI QUÁN', 'EXCLUSIVE IN-STORE PROMO')}
              </div>
              <h4 className="font-serif text-2xl sm:text-3xl font-extrabold leading-tight">{promoHeadline}</h4>
              <p className="text-xs sm:text-sm opacity-85 max-w-md mx-auto leading-relaxed">{promoSub}</p>
              <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-xl border-2 border-dashed border-[#C6A667] bg-[#C6A667]/12">
                <span className="text-[10px] uppercase opacity-75">{t('MÃ ÁP DỤNG:', 'CODE:')}</span>
                <span className="font-mono text-lg font-extrabold tracking-widest text-[#C6A667]">{promoCode}</span>
              </div>
              <p className="text-[11px] opacity-70">{promoExpiry}</p>
            </div>
          )}

          {/* Powered by ROAR Coffee with Logo Icon */}
          <PoweredByRoarFooter
            dark={theme !== 'cream'}
            light={theme === 'cream'}
            compact
            subtitle="F&B Partner"
          />
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TOOL 6: 2-IN-1 TABLE WI-FI AUTO-CONNECT QR & VIETQR STANDEE (/tao-bien-qr-wifi-vietqr)
// ============================================================================
const VN_BANKS = [
  { code: 'VCB', name: 'Vietcombank (VCB)' },
  { code: 'TCB', name: 'Techcombank (TCB)' },
  { code: 'MB', name: 'MB Bank (MB)' },
  { code: 'ACB', name: 'ACB' },
  { code: 'VPB', name: 'VPBank' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'ICB', name: 'VietinBank' },
  { code: 'TPB', name: 'TPBank' },
  { code: 'STB', name: 'Sacombank' },
  { code: 'VIB', name: 'VIB' },
  { code: 'HDB', name: 'HDBank' },
  { code: 'OCB', name: 'OCB' },
];

export const WifiVietQrStandeeBuilder: React.FC = () => {
  const { t } = useI18n();
  const { showToast } = useStore();

  const [cafeName, setCafeName] = useState('ROAR Partner Coffee House');
  const [tableLabel, setTableLabel] = useState('QUẦY THU NGÂN · BÀN 01');
  const [layoutMode, setLayoutMode] = useState<'both' | 'wifi' | 'vietqr'>('both');
  const [theme, setTheme] = useState<'forest' | 'espresso' | 'cream'>('forest');

  // Wi-Fi settings
  const [wifiSsid, setWifiSsid] = useState('ROAR_CAFE_5G');
  const [wifiPass, setWifiPass] = useState('88888888');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'nopass'>('WPA');
  const [wifiQrDataUrl, setWifiQrDataUrl] = useState('');

  // VietQR Bank settings
  const [bankCode, setBankCode] = useState('MB');
  const [accountNo, setAccountNo] = useState('0900888999');
  const [accountName, setAccountName] = useState('ROAR PARTNER COFFEE');
  const [transferNote, setTransferNote] = useState('Thanh toan cafe');

  const wifiPayload = useMemo(() => {
    const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1');
    return `WIFI:T:${wifiEnc};S:${esc(wifiSsid.trim() || 'CAFE_WIFI')};P:${wifiEnc === 'WPA' ? esc(wifiPass) : ''};;`;
  }, [wifiEnc, wifiPass, wifiSsid]);

  useEffect(() => {
    let active = true;
    generateGiftQrDataUrl(wifiPayload, 240)
      .then((u) => active && setWifiQrDataUrl(u))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [wifiPayload]);

  const vietQrUrl = useMemo(() => {
    const acct = accountNo.replace(/[^0-9A-Za-z]/g, '');
    if (!acct) return '';
    const params = new URLSearchParams();
    if (accountName.trim()) params.set('accountName', accountName.trim().toUpperCase());
    if (transferNote.trim()) params.set('addInfo', transferNote.trim());
    return `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(acct)}-compact2.png?${params.toString()}`;
  }, [accountName, accountNo, bankCode, transferNote]);

  const sheetClass =
    theme === 'forest'
      ? 'bg-[#003D25] text-[#F8F5EF] border-[#C6A667]/65'
      : theme === 'espresso'
        ? 'bg-[#1D1510] text-[#F8F5EF] border-[#C6A667]/55'
        : 'bg-[#FCFBF8] text-[#1D1B18] border-[#003D25]/30';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Controls */}
      <div className="lg:col-span-5 print:hidden bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 space-y-3.5 text-xs">
        <h3 className="text-sm font-bold flex items-center gap-1.5">
          <Wifi className="w-4 h-4 text-[#00552B] dark:text-[#E6C987]" />
          {t('Biển QR Wi-Fi Tự Kết Nối & VietQR Chuyển Khoản', 'Table Wi-Fi Auto-Connect & VietQR Standee')}
        </h3>

        <div className="grid grid-cols-3 gap-1.5">
          {([
            ['both', t('2-trong-1', '2-in-1')],
            ['wifi', 'Chỉ Wi-Fi'],
            ['vietqr', 'Chỉ VietQR'],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setLayoutMode(k)}
              className={`py-2 rounded-lg font-bold cursor-pointer ${
                layoutMode === k ? 'bg-[#00552B] text-white' : 'bg-[#F8F5EF] dark:bg-[#0E1512]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input type="text" value={cafeName} onChange={(e) => setCafeName(e.target.value)} placeholder={t('Tên quán', 'Cafe Name')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-bold" />
        <input type="text" value={tableLabel} onChange={(e) => setTableLabel(e.target.value)} placeholder={t('Vị trí (Quầy thu ngân / Bàn 05)', 'Location label')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />

        {layoutMode !== 'vietqr' && (
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 space-y-2 border border-[#202020]/10 dark:border-white/10">
            <p className="font-bold text-[#00552B] dark:text-[#E6C987] flex items-center gap-1">
              <Wifi className="w-3.5 h-3.5" /> {t('Cấu hình QR Tự Nối Wi-Fi', 'Auto-Connect Wi-Fi QR')}
            </p>
            <input type="text" value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} placeholder="Tên Wi-Fi (SSID)" className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} placeholder="Mật khẩu Wi-Fi" className="px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono" />
              <select value={wifiEnc} onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'nopass')} className="px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]">
                <option value="WPA">WPA/WPA2 (Có pass)</option>
                <option value="nopass">Mở (Không pass)</option>
              </select>
            </div>
          </div>
        )}

        {layoutMode !== 'wifi' && (
          <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-3 space-y-2 border border-[#202020]/10 dark:border-white/10">
            <p className="font-bold text-[#00552B] dark:text-[#E6C987] flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5" /> {t('Tài Khoản Ngân Hàng VietQR', 'VietQR Bank Transfer')}
            </p>
            <select value={bankCode} onChange={(e) => setBankCode(e.target.value)} className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-semibold">
              {VN_BANKS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.name}
                </option>
              ))}
            </select>
            <input type="text" value={accountNo} onChange={(e) => setAccountNo(e.target.value)} placeholder="Số tài khoản ngân hàng" className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] font-mono font-bold" />
            <input type="text" value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Tên chủ tài khoản (Không dấu)" className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] uppercase" />
            <input type="text" value={transferNote} onChange={(e) => setTransferNote(e.target.value)} placeholder="Nội dung chuyển khoản mặc định" className="w-full px-2.5 py-1.5 rounded border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C]" />
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {([
            ['forest', 'Xanh ROAR'],
            ['espresso', 'Nâu Espresso'],
            ['cream', 'Kem Sáng'],
          ] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTheme(k)}
              className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer ${
                theme === k ? 'bg-[#00552B] text-white border-[#00552B]' : 'border-[#202020]/15 dark:border-white/15'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(`Wi-Fi: ${wifiSsid} | Pass: ${wifiPass} | ${bankCode} ${accountNo}`).catch(() => {});
              showToast(t('Đã chép thông tin Wi-Fi & STK!', 'Copied Wi-Fi & Bank details!'));
            }}
            className="flex-1 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" /> {t('Chép text', 'Copy')}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d6b778] text-[#141414] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> {t('In Biển Standee A5', 'Print A5 Standee')}
          </button>
        </div>
      </div>

      {/* Printable Table Standee */}
      <div className="lg:col-span-7 flex justify-center">
        <div className={`w-full max-w-[540px] rounded-2xl border-2 p-6 sm:p-7 shadow-xl space-y-5 ${sheetClass}`}>
          <div className="text-center space-y-1 border-b border-current/15 pb-4">
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C6A667] font-bold">{tableLabel}</p>
            <h3 className="text-2xl font-extrabold tracking-tight">{cafeName}</h3>
            <p className="text-xs opacity-75">
              {layoutMode === 'both'
                ? t('Quét Camera để Tự Kết Nối Wi-Fi & Thanh Toán Nhanh VietQR', 'Scan Camera for Instant Wi-Fi & Fast VietQR Transfer')
                : layoutMode === 'wifi'
                  ? t('Mở Camera điện thoại quét mã để tự động kết nối Wi-Fi miễn phí', 'Scan with Phone Camera to Auto-Join Free Wi-Fi')
                  : t('Quét mã bằng App Ngân Hàng để thanh toán nhanh không cần nhập STK', 'Scan with any Banking App for instant VietQR checkout')}
            </p>
          </div>

          <div className={`grid ${layoutMode === 'both' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'} gap-4 items-stretch`}>
            {layoutMode !== 'vietqr' && (
              <div className="rounded-2xl border border-[#C6A667]/40 bg-white/8 p-4 flex flex-col items-center justify-between text-center space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#C6A667] flex items-center gap-1.5">
                  <Wifi className="w-4 h-4" /> FREE WI-FI AUTO-JOIN
                </p>
                <div className="bg-white p-2 rounded-xl shadow-xs">
                  {wifiQrDataUrl ? (
                    <img src={wifiQrDataUrl} alt="Wi-Fi QR" className="w-40 h-40 object-contain block" />
                  ) : (
                    <div className="w-40 h-40 flex items-center justify-center text-[#003D25] text-xs font-mono">QR</div>
                  )}
                </div>
                <div className="space-y-0.5 text-xs">
                  <p className="font-mono font-bold">{wifiSsid}</p>
                  <p className="font-mono opacity-80">
                    {wifiEnc === 'WPA' ? `Pass: ${wifiPass}` : t('Mạng mở không cần mật khẩu', 'Open Network')}
                  </p>
                </div>
              </div>
            )}

            {layoutMode !== 'wifi' && (
              <div className="rounded-2xl border border-[#C6A667]/40 bg-white/8 p-4 flex flex-col items-center justify-between text-center space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#C6A667] flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" /> VIETQR THANH TOÁN
                </p>
                <div className="bg-white p-1.5 rounded-xl shadow-xs">
                  {vietQrUrl ? (
                    <img src={vietQrUrl} alt="VietQR" className="w-40 h-44 object-contain block" />
                  ) : (
                    <div className="w-40 h-40 flex items-center justify-center text-[#003D25] text-xs font-mono">VietQR</div>
                  )}
                </div>
                <div className="space-y-0.5 text-xs">
                  <p className="font-mono font-bold">
                    {bankCode} · {accountNo}
                  </p>
                  <p className="text-[11px] opacity-80 uppercase">{accountName}</p>
                </div>
              </div>
            )}
          </div>

          {/* Powered by ROAR Coffee with Official Logo Icon */}
          <PoweredByRoarFooter
            dark={theme !== 'cream'}
            light={theme === 'cream'}
            compact
            subtitle="F&B Partner"
          />
        </div>
      </div>
    </div>
  );
};
