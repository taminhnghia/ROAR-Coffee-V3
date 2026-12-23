import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calculator, Check, Copy, Flame, Package, Share2, Table2, Wifi } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { productHasCategory } from '../lib/productCategories';
import { CafeMarginCalculator } from '../components/CafeMarginCalculator';
import { CafeDrinkMenuCostingMatrix } from '../components/CafeDrinkMenuCostingMatrix';
import { VerifiedCafeBadgeStudio } from '../components/VerifiedCafeBadgeStudio';
import { calculateCoffeeShopEconomics } from '../lib/commercialManagement';
import { upsertJsonLd } from '../lib/routeSeo';

export const CafeCalculatorPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { formatPrice, showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedQuote, setCopiedQuote] = useState(false);

  // Transparent break-even planner (D03 — separates ROAR Master Data vs user assumptions)
  const [selectedBeanSlug, setSelectedBeanSlug] = useState<string>('');
  const [manualBeanPrice, setManualBeanPrice] = useState<number>(280000);
  const [useMasterPrice, setUseMasterPrice] = useState<boolean>(true);
  const [doseGramsPerCup, setDoseGramsPerCup] = useState<number>(18);
  const [milkAndAddonsVnd, setMilkAndAddonsVnd] = useState<number>(4500);
  const [packagingCupVnd, setPackagingCupVnd] = useState<number>(1800);
  const [variableOpexPerCupVnd, setVariableOpexPerCupVnd] = useState<number>(1500);
  const [sellingPricePerCupVnd, setSellingPricePerCupVnd] = useState<number>(29000);
  const [dailyCupsEstimate, setDailyCupsEstimate] = useState<number>(120);
  const [monthlyFixedCostVnd, setMonthlyFixedCostVnd] = useState<number>(35000000);

  useEffect(() => {
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => setProducts(Array.isArray(list) ? list : []))
      .finally(() => setLoading(false));
  }, []);

  const wholesaleBeans = useMemo(() => {
    const kgList = products.filter(
      (p) => p.status === 'active' && (productHasCategory(p, 'roasted_beans') || (p.pricing_tiers && p.pricing_tiers.length > 0))
    );
    if (kgList.length > 0) return kgList.slice(0, 8);
    return products.filter((p) => p.status === 'active' && p.category === 'roasted').slice(0, 6);
  }, [products]);

  const activeMasterBean = useMemo(() => {
    if (!wholesaleBeans.length) return null;
    return wholesaleBeans.find((b) => b.slug === selectedBeanSlug) || wholesaleBeans[0];
  }, [wholesaleBeans, selectedBeanSlug]);

  const masterPricePerKg = useMemo(() => {
    if (!activeMasterBean) return null;
    const tiers = activeMasterBean.pricing_tiers || [];
    const tier20 = tiers.find((x) => x.minKg >= 20)?.priceVnd;
    return tier20 || tiers[0]?.priceVnd || activeMasterBean.price_vnd || null;
  }, [activeMasterBean]);

  const economics = useMemo(
    () =>
      calculateCoffeeShopEconomics({
        coffeePricePerKgVnd: useMasterPrice && masterPricePerKg ? masterPricePerKg : manualBeanPrice,
        coffeePriceSource: useMasterPrice && masterPricePerKg ? 'roar_master_data' : 'user_assumption',
        doseGramsPerCup,
        milkAndAddonsVnd,
        packagingCupVnd,
        variableOpexPerCupVnd,
        sellingPricePerCupVnd,
        dailyCupsEstimate,
        monthlyFixedCostVnd,
      }),
    [
      useMasterPrice,
      masterPricePerKg,
      manualBeanPrice,
      doseGramsPerCup,
      milkAndAddonsVnd,
      packagingCupVnd,
      variableOpexPerCupVnd,
      sellingPricePerCupVnd,
      dailyCupsEstimate,
      monthlyFixedCostVnd,
    ]
  );

  useEffect(() => {
    if (wholesaleBeans.length === 0) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn';
    upsertJsonLd('roar-b2b-wholesale-jsonld', {
      '@context': 'https://schema.org',
      '@type': 'OfferCatalog',
      name: t(
        'Bảng Giá Sỉ Cà Phê Hạt Rang Mộc Cho Quán & HORECA — ROAR COFFEE®',
        'ROAR COFFEE® Wholesale Roasted Bean Pricing for Cafés & HORECA'
      ),
      url: `${origin}${localePath('/bao-gia-si')}`,
      itemListElement: wholesaleBeans.map((p) => {
        const tiers = p.pricing_tiers || [];
        const bestPrice = tiers.length > 0 ? tiers[tiers.length - 1].priceVnd : p.price_vnd;
        return {
          '@type': 'Offer',
          name: lang === 'vi' ? p.name_vi : p.name_en,
          sku: p.sku,
          priceCurrency: 'VND',
          price: String(bestPrice || p.price_vnd || 0),
          availability: 'https://schema.org/InStock',
          url: `${origin}${localePath(`/product/${p.slug}`)}`,
        };
      }),
    });
    return () => {
      upsertJsonLd('roar-b2b-wholesale-jsonld', null);
    };
  }, [wholesaleBeans, lang, localePath, t]);

  const handleCopyZaloWholesaleSheet = async () => {
    const lines = [
      '📋 BẢNG BÁO GIÁ SỈ HẠT RANG MỘC CHO QUÁN — ROAR COFFEE®',
      '100% Hạt chín Tây Nguyên · Rang mới hàng tuần · Xuất VAT & COA đầy đủ',
      '---',
      ...wholesaleBeans.map((p) => {
        const tiers = p.pricing_tiers || [];
        const p1 = tiers[0]?.priceVnd || p.price_vnd;
        const p20 = tiers.find((x) => x.minKg >= 20)?.priceVnd;
        const p50 = tiers.find((x) => x.minKg >= 50)?.priceVnd;
        return `• ${p.name_vi}: 1kg ${Math.round(p1).toLocaleString('vi-VN')}₫ | 20kg ${p20 ? `${Math.round(p20).toLocaleString('vi-VN')}₫` : 'Liên hệ báo giá'} | 50kg+ ${p50 ? `${Math.round(p50).toLocaleString('vi-VN')}₫` : 'Liên hệ báo giá'}`;
      }),
      '---',
      '🎁 Đăng ký Bộ 3 Mẫu Thử 200g test trực tiếp trên máy quán: https://roarcoffee.vn/mau-thu-quan-cafe',
      '☎️ Hotline / Zalo HORECA: 0904 313 192',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedQuote(true);
      showToast(
        t(
          'Đã sao chép Bảng Báo Giá Sỉ — dán gửi Zalo đối tác hoặc lưu dự toán ngay!',
          'Wholesale price sheet copied for Zalo!'
        )
      );
      window.setTimeout(() => setCopiedQuote(false), 2200);
    } catch {
      showToast(t('Không thể sao chép tự động lúc này.', 'Could not copy automatically.'));
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 border-b border-[#202020]/10 dark:border-white/10 pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] font-bold flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5" />
            <span>{t('Chủ Quán & HORECA · Bảng Giá Sỉ & Dự Toán Lợi Nhuận', 'Café & HORECA · Wholesale Pricing & Profit Simulator')}</span>
          </p>
          <h1 className="text-xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('Bảng Giá Sỉ Hạt Rang Mộc, Tính Cost Ly & Lợi Nhuận Quán', 'Wholesale Roasted Bean Price List & Café Cup-Cost Simulator')}
          </h1>
          <p className="text-xs sm:text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-2xl">
            {t(
              'Tra cứu trực tiếp giá xưởng theo sản lượng 1kg – ≥100kg, kéo thanh số ly bán/ngày để xem biên lợi nhuận thực tế và tải ngay Huy hiệu Quán Sạch cho quầy bar.',
              'Inspect live 5-tier factory kg pricing (1kg to 100kg+), simulate monthly café net profit, and export a Zalo quotation sheet in 1 click.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyZaloWholesaleSheet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold cursor-pointer transition-colors"
          >
            {copiedQuote ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedQuote ? t('Đã chép Báo Giá!', 'Quote Copied!') : t('Chép Báo Giá Sỉ Zalo', 'Copy Zalo Quote')}</span>
          </button>
          <Link
            to={localePath('/mau-thu-quan-cafe')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold transition-colors"
          >
            <Package className="w-3.5 h-3.5 text-[#E6CB8A]" />
            <span>{t('Nhận Bộ 3 Mẫu Thử', 'Order 3-Lot Sample Kit')}</span>
          </Link>
          <Link
            to={localePath('/dat-nhanh')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5"
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>{t('Đặt sỉ nhanh', 'Quick Order')}</span>
          </Link>
          <Link
            to={localePath('/tao-standee-wifi-quan')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#00552B]/30 dark:border-[#C6A667]/40 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B]/5"
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>{t('Tạo Standee Wi-Fi QR', 'Wi-Fi QR Standee')}</span>
          </Link>
        </div>
      </div>

      {/* Live 5-Tier Wholesale Factory Pricing Matrix */}
      {!loading && wholesaleBeans.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                <span>{t('BẢNG GIÁ XƯỞNG RANG MINH BẠCH · 5 BẬC SẢN LƯỢNG', 'TRANSPARENT ROASTERY 5-TIER KG PRICING')}</span>
              </p>
              <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] mt-0.5">
                {t('Giá Sỉ Hạt Rang Mộc Cho Quán Espresso & Pha Phin (VNĐ/kg)', 'Wholesale Roasted Whole-Bean Tiers (VND/kg)')}
              </h2>
            </div>
            <Link
              to={localePath('/partners')}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1"
            >
              <span>{t('Chính sách đối tác HORECA', 'HORECA Partner Terms')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full min-w-[660px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#202020]/12 dark:border-white/12 text-[#202020]/65 dark:text-[#F1EFEA]/65">
                  <th className="py-2.5 pr-3 font-semibold">{t('Dòng hạt rang mộc', 'Roasted Bean Lot')}</th>
                  <th className="py-2.5 px-2.5 font-mono text-right">1–4 kg</th>
                  <th className="py-2.5 px-2.5 font-mono text-right">5–19 kg</th>
                  <th className="py-2.5 px-2.5 font-mono text-right">20–49 kg</th>
                  <th className="py-2.5 px-2.5 font-mono text-right text-[#00552B] dark:text-[#C6A667]">50–99 kg</th>
                  <th className="py-2.5 pl-2.5 font-mono text-right text-[#00552B] dark:text-[#E6CB8A]">≥ 100 kg</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
                {wholesaleBeans.map((p) => {
                  const tiers = p.pricing_tiers || [];
                  const t1 = tiers[0]?.priceVnd || p.price_vnd;
                  const t5 = tiers.find((x) => x.minKg >= 5)?.priceVnd;
                  const t20 = tiers.find((x) => x.minKg >= 20)?.priceVnd;
                  const t50 = tiers.find((x) => x.minKg >= 50)?.priceVnd;
                  const t100 = tiers.find((x) => x.minKg >= 100)?.priceVnd;
                  const fmtTier = (val?: number) => (val ? formatPrice(val) : t('Liên hệ', 'Quote'));
                  return (
                    <tr key={p.id} className="hover:bg-[#F8F5EF]/70 dark:hover:bg-[#0E1512]/70 transition-colors">
                      <td className="py-2.5 pr-3">
                        <Link
                          to={localePath(`/product/${p.slug}`)}
                          className="font-bold text-[#202020] dark:text-[#F1EFEA] hover:text-[#00552B] dark:hover:text-[#E6CB8A]"
                        >
                          {lang === 'vi' ? p.name_vi : p.name_en}
                        </Link>
                        <p className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{p.sku}</p>
                      </td>
                      <td className="py-2.5 px-2.5 font-mono text-right tabular-nums">{formatPrice(t1)}</td>
                      <td className="py-2.5 px-2.5 font-mono text-right tabular-nums">{fmtTier(t5)}</td>
                      <td className="py-2.5 px-2.5 font-mono text-right tabular-nums font-semibold">{fmtTier(t20)}</td>
                      <td className="py-2.5 px-2.5 font-mono text-right tabular-nums font-bold text-[#00552B] dark:text-[#C6A667]">
                        {fmtTier(t50)}
                      </td>
                      <td className="py-2.5 pl-2.5 font-mono text-right tabular-nums font-extrabold text-[#00552B] dark:text-[#E6CB8A]">
                        {fmtTier(t100)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t(
              'Chỉ hiển thị đơn giá đã có bậc giá phê duyệt trong Master Data; các bậc ghi “Liên hệ” sẽ được báo giá riêng theo hợp đồng & sản lượng cam kết.',
              'Only Master Data approved tiers display numeric rates; “Quote” tiers require an approved contract price list.'
            )}
          </p>
        </section>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
          {t('Đang tải bảng giá hạt rang HORECA...', 'Loading HORECA roasted bean pricing...')}
        </div>
      ) : (
        <CafeMarginCalculator products={products} standalone />
      )}

      {/* Transparent Unit Economics & Break-Even Planner (D03) */}
      <section className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#00552B]/20 dark:border-[#C6A667]/25 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#202020]/10 dark:border-white/10 pb-3">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667]">
              {t('Hoạch định điểm hòa vốn · Tách biệt Master Data & Giả định tự nhập', 'Break-Even Planner · Master Data vs User Assumptions')}
            </p>
            <h2 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA]">
              {t('Công Cụ Tính Cost Ly & Sản Lượng Hạt Tháng Cho Chủ Quán', 'Cup Cost, Monthly Bean Demand & Break-Even Estimator')}
            </h2>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={useMasterPrice}
              onChange={(e) => setUseMasterPrice(e.target.checked)}
              className="accent-[#00552B]"
            />
            <span>{t('Lấy giá hạt từ Master Data', 'Use Master Data Bean Price')}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {useMasterPrice && wholesaleBeans.length > 0 ? (
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">{t('Chọn dòng hạt (ROAR Master Data)', 'Select Bean (ROAR Master Data)')}</span>
                <select
                  value={activeMasterBean?.slug || ''}
                  onChange={(e) => setSelectedBeanSlug(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15"
                >
                  {wholesaleBeans.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.name_vi} — {formatPrice(b.pricing_tiers?.find((x) => x.minKg >= 20)?.priceVnd || b.price_vnd)}/kg
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold">{t('Giá hạt giả định tự nhập (₫/kg)', 'Assumed Bean Price (VND/kg)')}</span>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={manualBeanPrice}
                  onChange={(e) => setManualBeanPrice(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
                />
              </label>
            )}
            <label className="space-y-1">
              <span className="font-semibold">{t('Định lượng cà phê / ly (g)', 'Dose per cup (g)')}</span>
              <input
                type="number"
                min={5}
                max={40}
                value={doseGramsPerCup}
                onChange={(e) => setDoseGramsPerCup(Number(e.target.value) || 18)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">{t('Giá bán / ly (₫)', 'Menu Price / cup (VND)')}</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={sellingPricePerCupVnd}
                onChange={(e) => setSellingPricePerCupVnd(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">{t('Sữa, đá, đường / ly (₫)', 'Milk & add-ons / cup (VND)')}</span>
              <input
                type="number"
                min={0}
                step={500}
                value={milkAndAddonsVnd}
                onChange={(e) => setMilkAndAddonsVnd(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">{t('Ly, nắp, ống hút / ly (₫)', 'Cup & packaging (VND)')}</span>
              <input
                type="number"
                min={0}
                step={500}
                value={packagingCupVnd}
                onChange={(e) => setPackagingCupVnd(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">{t('Sản lượng dự kiến (ly/ngày)', 'Est. cups/day')}</span>
              <input
                type="number"
                min={0}
                value={dailyCupsEstimate}
                onChange={(e) => setDailyCupsEstimate(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold">{t('Chi phí biến đổi khác / ly (₫)', 'Other variable opex / cup (VND)')}</span>
              <input
                type="number"
                min={0}
                step={500}
                value={variableOpexPerCupVnd}
                onChange={(e) => setVariableOpexPerCupVnd(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="font-semibold">{t('Chi phí cố định / tháng (₫)', 'Monthly fixed cost (VND)')}</span>
              <input
                type="number"
                min={0}
                step={1000000}
                value={monthlyFixedCostVnd}
                onChange={(e) => setMonthlyFixedCostVnd(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono"
              />
            </label>
          </div>

          <div className="lg:col-span-5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] p-4 space-y-2.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">{t('Chi phí hạt cà phê / ly', 'Coffee cost / cup')}</span>
              <span className="font-bold">{formatPrice(economics.coffeeCostPerCupVnd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">{t('Giá vốn trực tiếp / ly', 'Direct cost / cup')}</span>
              <span className="font-bold">{formatPrice(economics.totalDirectCostPerCupVnd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">{t('Lợi nhuận gộp / ly', 'Gross profit / cup')}</span>
              <span className="font-bold text-[#00552B] dark:text-[#7CE0AD]">
                {formatPrice(economics.grossProfitPerCupVnd)} ({economics.grossMarginPct}%)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">{t('Lãi trên biến phí / ly (Contribution Margin)', 'Contribution margin / cup')}</span>
              <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                {formatPrice(economics.contributionMarginPerCupVnd)} ({economics.contributionMarginPct}%)
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#202020]/10 dark:border-white/10">
              <span className="text-[#202020]/70 dark:text-white/70">{t('Lãi ròng vận hành ước tính / tháng', 'Est. net operating profit / mo')}</span>
              <span className={`font-bold ${economics.estimatedNetOperatingProfitVnd < 0 ? 'text-red-600 dark:text-red-400' : 'text-[#00552B] dark:text-[#7CE0AD]'}`}>
                {formatPrice(economics.estimatedNetOperatingProfitVnd)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">{t('Nhu cầu hạt dự kiến / tháng', 'Monthly bean demand')}</span>
              <span className="font-bold">{economics.monthlyCoffeeKgDemand} kg</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">{t('Điểm hòa vốn', 'Break-even volume')}</span>
              <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                {economics.breakEvenCupsPerDay !== null
                  ? `${economics.breakEvenCupsPerDay} ly/ngày (${economics.breakEvenCupsPerMonth} ly/tháng)`
                  : '—'}
              </span>
            </div>
            {economics.validationWarnings.length > 0 && (
              <div className="rounded-lg bg-red-50/80 dark:bg-red-950/30 border border-red-400/30 p-2.5 space-y-1 text-[11px] text-red-700 dark:text-red-300">
                {economics.validationWarnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}
            <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300 bg-amber-50/70 dark:bg-amber-950/30 rounded-lg p-2.5 mt-2">
              {economics.disclaimerVi}
            </p>
          </div>
        </div>
      </section>

      {/* Drink-by-Drink Menu Costing & Daily Break-Even Matrix */}
      <CafeDrinkMenuCostingMatrix />

      {/* B2B Social Proof Badge Generator */}
      <VerifiedCafeBadgeStudio />

      <div className="rounded-xl bg-[#F8F5EF] dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#202020]/75 dark:text-[#F1EFEA]/75">
          <Share2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          <span>
            {t(
              'Mọi thông số bạn nhập đều được mã hóa trên đường link chia sẻ — đối tác mở link sẽ thấy đúng bài toán lãi lỗ của quán ngay lập tức.',
              'Every input encodes directly into the share link — partners opening your URL see your exact P&L scenario instantly.'
            )}
          </span>
        </div>
      </div>
    </div>
  );
};
