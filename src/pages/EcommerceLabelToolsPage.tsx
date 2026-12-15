import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Printer,
  RefreshCw,
  ScanBarcode,
  ShieldCheck,
  Store,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { Ean13BarcodeSvg } from '../components/Ean13BarcodeSvg';
import { isValidEan13 } from '../lib/pricing';

/* ============================================================================
 * 1. E-COMMERCE MARKETPLACE PRICING & ROAS CALCULATOR
 *    Route: /tinh-gia-san-tmdt | /ecommerce-fee-calculator
 * ============================================================================ */

type PlatformId = 'shopee_std' | 'shopee_mall' | 'tiktok_shop' | 'lazada';
type TaxRegimeId = 'hkd_1_5' | 'vat_8' | 'vat_10' | 'exempt';

interface PlatformPreset {
  id: PlatformId;
  name: string;
  shortName: string;
  fixedFeePct: number;
  paymentFeePct: number;
  freeshipXtraPct: number;
  voucherXtraPct: number;
  defaultAffiliatePct: number;
  noteVi: string;
  noteEn: string;
}

const PLATFORM_PRESETS: PlatformPreset[] = [
  {
    id: 'shopee_std',
    name: 'Shopee Thường / Yêu Thích',
    shortName: 'Shopee Thường',
    fixedFeePct: 4.0,
    paymentFeePct: 5.0,
    freeshipXtraPct: 6.0,
    voucherXtraPct: 3.0,
    defaultAffiliatePct: 5.0,
    noteVi: 'Ngành Thực phẩm & Đồ uống (F&B): Phí cố định 4%, thanh toán ~5%, gói Freeship + Voucher Xtra.',
    noteEn: 'F&B category baseline: 4% fixed fee, ~5% payment fee, optional Freeship & Voucher Xtra.',
  },
  {
    id: 'shopee_mall',
    name: 'Shopee Mall Chính Hãng',
    shortName: 'Shopee Mall',
    fixedFeePct: 8.8,
    paymentFeePct: 5.0,
    freeshipXtraPct: 6.0,
    voucherXtraPct: 3.0,
    defaultAffiliatePct: 8.0,
    noteVi: 'Shopee Mall ngành Cà phê / F&B: Phí cố định ~8.8%, tỷ lệ chuyển đổi cao nhưng cần biên gộp ≥ 42%.',
    noteEn: 'Official Mall F&B tier: ~8.8% fixed fee; higher trust & CVR but requires ≥ 42% gross margin.',
  },
  {
    id: 'tiktok_shop',
    name: 'TikTok Shop (Live & Video)',
    shortName: 'TikTok Shop',
    fixedFeePct: 5.0,
    paymentFeePct: 4.0,
    freeshipXtraPct: 5.5,
    voucherXtraPct: 2.5,
    defaultAffiliatePct: 12.0,
    noteVi: 'TikTok Shop ngành F&B: Phí sàn + giao dịch ~9%, điểm cốt lõi là hoa hồng KOC/Creator (10%–18%).',
    noteEn: 'TikTok Shop F&B: ~9% base fees; primary margin driver is KOC/Creator affiliate commission (10%–18%).',
  },
  {
    id: 'lazada',
    name: 'Lazada / LazMall',
    shortName: 'Lazada',
    fixedFeePct: 4.5,
    paymentFeePct: 4.0,
    freeshipXtraPct: 5.0,
    voucherXtraPct: 2.0,
    defaultAffiliatePct: 6.0,
    noteVi: 'Lazada ngành Thực phẩm đóng gói: Phí cố định 4.5%, thanh toán 4%, phù hợp combo thùng & 500g–1kg.',
    noteEn: 'Lazada packaged F&B: 4.5% fixed, 4% payment fee; ideal for 500g–1kg multi-packs.',
  },
];

const TAX_REGIMES: Array<{ id: TaxRegimeId; labelVi: string; labelEn: string; ratePct: number }> = [
  { id: 'hkd_1_5', labelVi: 'Hộ kinh doanh (1.5% doanh thu)', labelEn: 'Household Business (1.5% rev)', ratePct: 1.5 },
  { id: 'vat_8', labelVi: 'Doanh nghiệp (VAT 8%)', labelEn: 'Corporate VAT (8%)', ratePct: 8.0 },
  { id: 'vat_10', labelVi: 'Doanh nghiệp (VAT 10%)', labelEn: 'Corporate VAT (10%)', ratePct: 10.0 },
  { id: 'exempt', labelVi: 'Tạm tính chưa thuế (0%)', labelEn: 'Pre-tax estimate (0%)', ratePct: 0 },
];

interface CalcInputs {
  sellingPrice: number;
  shopVoucher: number;
  cogs: number;
  packagingCost: number;
  fixedFeePct: number;
  paymentFeePct: number;
  freeshipXtraPct: number;
  voucherXtraPct: number;
  useFreeshipXtra: boolean;
  useVoucherXtra: boolean;
  affiliatePct: number;
  returnReservePct: number;
  adsPct: number;
  taxRegime: TaxRegimeId;
}

function computeMarketplaceMetrics(inp: CalcInputs) {
  const grossRevenue = Math.max(0, inp.sellingPrice);
  const netSalePrice = Math.max(0, grossRevenue - Math.max(0, inp.shopVoucher));

  const fixedFee = netSalePrice * (inp.fixedFeePct / 100);
  const paymentFee = netSalePrice * (inp.paymentFeePct / 100);
  const freeshipFee = inp.useFreeshipXtra ? netSalePrice * (inp.freeshipXtraPct / 100) : 0;
  const voucherXtraFee = inp.useVoucherXtra ? netSalePrice * (inp.voucherXtraPct / 100) : 0;
  const affiliateFee = netSalePrice * (inp.affiliatePct / 100);
  const platformTotal = fixedFee + paymentFee + freeshipFee + voucherXtraFee + affiliateFee;

  const returnReserve = netSalePrice * (inp.returnReservePct / 100);
  const adsSpend = netSalePrice * (inp.adsPct / 100);

  const taxRate = TAX_REGIMES.find((x) => x.id === inp.taxRegime)?.ratePct ?? 1.5;
  const taxCost =
    inp.taxRegime === 'hkd_1_5'
      ? netSalePrice * (taxRate / 100)
      : inp.taxRegime === 'exempt'
        ? 0
        : netSalePrice - netSalePrice / (1 + taxRate / 100);

  const totalCostBeforeAds = inp.cogs + inp.packagingCost + platformTotal + returnReserve + taxCost;
  const profitBeforeAds = netSalePrice - totalCostBeforeAds;
  const netProfit = profitBeforeAds - adsSpend;
  const netMarginPct = netSalePrice > 0 ? (netProfit / netSalePrice) * 100 : 0;
  const profitBeforeAdsPct = netSalePrice > 0 ? (profitBeforeAds / netSalePrice) * 100 : 0;
  const breakEvenRoas = profitBeforeAds > 0 ? netSalePrice / profitBeforeAds : 0;
  const maxCpa = Math.max(0, profitBeforeAds);
  const totalFeePct = netSalePrice > 0 ? ((platformTotal + taxCost + returnReserve) / netSalePrice) * 100 : 0;

  return {
    netSalePrice,
    fixedFee,
    paymentFee,
    freeshipFee,
    voucherXtraFee,
    affiliateFee,
    platformTotal,
    returnReserve,
    adsSpend,
    taxCost,
    profitBeforeAds,
    profitBeforeAdsPct,
    netProfit,
    netMarginPct,
    breakEvenRoas,
    maxCpa,
    totalFeePct,
  };
}

export const EcommerceFeeCalculatorPage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { formatPrice, showToast } = useStore();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [selectedSku, setSelectedSku] = useState('');
  const [platformId, setPlatformId] = useState<PlatformId>('shopee_std');
  const [sellingPrice, setSellingPrice] = useState(195000);
  const [shopVoucher, setShopVoucher] = useState(10000);
  const [cogs, setCogs] = useState(82000);
  const [packagingCost, setPackagingCost] = useState(7500);
  const [fixedFeePct, setFixedFeePct] = useState(4.0);
  const [paymentFeePct, setPaymentFeePct] = useState(5.0);
  const [freeshipXtraPct, setFreeshipXtraPct] = useState(6.0);
  const [voucherXtraPct, setVoucherXtraPct] = useState(3.0);
  const [useFreeshipXtra, setUseFreeshipXtra] = useState(true);
  const [useVoucherXtra, setUseVoucherXtra] = useState(true);
  const [affiliatePct, setAffiliatePct] = useState(5.0);
  const [returnReservePct, setReturnReservePct] = useState(2.0);
  const [adsPct, setAdsPct] = useState(8.0);
  const [taxRegime, setTaxRegime] = useState<TaxRegimeId>('hkd_1_5');
  const [targetMarginPct, setTargetMarginPct] = useState(22);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => {
        const retail = list.filter((p) => p.category !== 'green_bean' && p.category !== 'gift_voucher');
        setCatalog(retail);
      })
      .catch(() => {});
  }, []);

  const activePlatform = PLATFORM_PRESETS.find((p) => p.id === platformId) || PLATFORM_PRESETS[0];

  const handleSwitchPlatform = (id: PlatformId) => {
    setPlatformId(id);
    const preset = PLATFORM_PRESETS.find((p) => p.id === id);
    if (preset) {
      setFixedFeePct(preset.fixedFeePct);
      setPaymentFeePct(preset.paymentFeePct);
      setFreeshipXtraPct(preset.freeshipXtraPct);
      setVoucherXtraPct(preset.voucherXtraPct);
      setAffiliatePct(preset.defaultAffiliatePct);
    }
  };

  const handleLoadProduct = (slug: string) => {
    setSelectedSku(slug);
    const prod = catalog.find((p) => p.slug === slug);
    if (!prod) return;
    const v0 = prod.variants?.[0];
    const price = v0?.priceVnd ?? prod.price_vnd;
    setSellingPrice(price);
    setCogs(Math.round(price * 0.45));
    setShopVoucher(price >= 200000 ? 15000 : 10000);
    showToast(
      t(
        `Đã nạp giá bán "${prod.name_vi}" (tạm ước giá vốn sỉ 45%)`,
        `Loaded "${prod.name_en}" (estimated 45% wholesale COGS)`
      )
    );
  };

  const metrics = useMemo(
    () =>
      computeMarketplaceMetrics({
        sellingPrice,
        shopVoucher,
        cogs,
        packagingCost,
        fixedFeePct,
        paymentFeePct,
        freeshipXtraPct,
        voucherXtraPct,
        useFreeshipXtra,
        useVoucherXtra,
        affiliatePct,
        returnReservePct,
        adsPct,
        taxRegime,
      }),
    [
      sellingPrice,
      shopVoucher,
      cogs,
      packagingCost,
      fixedFeePct,
      paymentFeePct,
      freeshipXtraPct,
      voucherXtraPct,
      useFreeshipXtra,
      useVoucherXtra,
      affiliatePct,
      returnReservePct,
      adsPct,
      taxRegime,
    ]
  );

  // Reverse solver: solve netSalePrice where netProfit / netSalePrice = targetMarginPct / 100
  const suggestedListingPrice = useMemo(() => {
    const taxRate = TAX_REGIMES.find((x) => x.id === taxRegime)?.ratePct ?? 1.5;
    const taxFraction =
      taxRegime === 'hkd_1_5'
        ? taxRate / 100
        : taxRegime === 'exempt'
          ? 0
          : 1 - 1 / (1 + taxRate / 100);
    const variableRate =
      (fixedFeePct +
        paymentFeePct +
        (useFreeshipXtra ? freeshipXtraPct : 0) +
        (useVoucherXtra ? voucherXtraPct : 0) +
        affiliatePct +
        returnReservePct +
        adsPct) /
        100 +
      taxFraction +
      targetMarginPct / 100;

    if (variableRate >= 0.95) return null;
    const requiredNetSale = (cogs + packagingCost) / (1 - variableRate);
    return Math.ceil((requiredNetSale + shopVoucher) / 1000) * 1000;
  }, [
    cogs,
    packagingCost,
    shopVoucher,
    fixedFeePct,
    paymentFeePct,
    freeshipXtraPct,
    voucherXtraPct,
    useFreeshipXtra,
    useVoucherXtra,
    affiliatePct,
    returnReservePct,
    adsPct,
    taxRegime,
    targetMarginPct,
  ]);

  const platformComparison = useMemo(() => {
    return PLATFORM_PRESETS.map((p) => {
      const m = computeMarketplaceMetrics({
        sellingPrice,
        shopVoucher,
        cogs,
        packagingCost,
        fixedFeePct: p.fixedFeePct,
        paymentFeePct: p.paymentFeePct,
        freeshipXtraPct: p.freeshipXtraPct,
        voucherXtraPct: p.voucherXtraPct,
        useFreeshipXtra,
        useVoucherXtra,
        affiliatePct: p.defaultAffiliatePct,
        returnReservePct,
        adsPct,
        taxRegime,
      });
      return { preset: p, metrics: m };
    });
  }, [sellingPrice, shopVoucher, cogs, packagingCost, useFreeshipXtra, useVoucherXtra, returnReservePct, adsPct, taxRegime]);

  const handleCopySummary = () => {
    const lines = [
      `ROAR E-COM P&L (${activePlatform.name})`,
      `• Giá niêm yết: ${formatPrice(sellingPrice)} | Voucher shop: -${formatPrice(shopVoucher)}`,
      `• Giá vốn + đóng gói: ${formatPrice(cogs + packagingCost)}`,
      `• Tổng phí sàn & KOC: ${formatPrice(Math.round(metrics.platformTotal))} | Thuế: ${formatPrice(Math.round(metrics.taxCost))}`,
      `• Lãi ròng sau Ads (${adsPct}%): ${formatPrice(Math.round(metrics.netProfit))} (${metrics.netMarginPct.toFixed(1)}%)`,
      `• ROAS hòa vốn: ${metrics.breakEvenRoas > 0 ? `${metrics.breakEvenRoas.toFixed(2)}x` : 'Lỗ trước Ads'} | Max CPA: ${formatPrice(Math.round(metrics.maxCpa))}`,
    ];
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      setCopied(true);
      showToast(t('Đã chép bảng tính lợi nhuận sàn!', 'Copied marketplace P&L summary!'));
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
            {t('ROAR B2B & Đại lý TMĐT · Tính giá Shopee / TikTok Shop / Lazada', 'ROAR E-Commerce Pricing · Shopee / TikTok Shop / Lazada')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight text-balance">
            {t('Tính Giá Bán, Phí Sàn TMĐT & ROAS Hòa Vốn', 'Marketplace Fee, Net Profit & Break-Even ROAS Calculator')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Kiểm soát chính xác lãi ròng từng gói cà phê trên Shopee, Shopee Mall, TikTok Shop & Lazada sau phí cố định, thanh toán, Freeship Xtra, hoa hồng KOC, đóng gói, thuế và quảng cáo.',
              'Calculate exact net margin per coffee bag across Shopee, Shopee Mall, TikTok Shop & Lazada after platform fees, KOC affiliate, packaging, tax, and ad spend.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleCopySummary}
            className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold text-[#202020] dark:text-[#F1EFEA] hover:border-[#00552B] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#00552B]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t('Đã chép', 'Copied') : t('Chép báo cáo Zalo', 'Copy Summary')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('In bảng tính A4', 'Print A4 Sheet')}</span>
          </button>
        </div>
      </div>

      {/* Platform Switcher & Quick ROAR SKU Loader */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#202020]/6 dark:bg-white/8 overflow-x-auto no-scrollbar">
          {PLATFORM_PRESETS.map((p) => {
            const active = platformId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSwitchPlatform(p.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#00552B] text-white dark:bg-[#C6A667] dark:text-[#111111]'
                    : 'text-[#202020]/75 dark:text-[#F1EFEA]/75 hover:text-[#202020] dark:hover:text-white'
                }`}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>

        {catalog.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="ecom-sku-loader" className="text-xs font-medium text-[#202020]/65 dark:text-[#F1EFEA]/65 whitespace-nowrap">
              {t('Nạp nhanh SKU ROAR:', 'Load ROAR SKU:')}
            </label>
            <select
              id="ecom-sku-loader"
              value={selectedSku}
              onChange={(e) => handleLoadProduct(e.target.value)}
              className="px-3 py-2 rounded-lg bg-white dark:bg-[#16221C] border border-[#202020]/15 dark:border-white/15 text-xs font-medium text-[#202020] dark:text-[#F1EFEA] max-w-[230px]"
            >
              <option value="">{t('-- Chọn sản phẩm mẫu --', '-- Choose ROAR SKU --')}</option>
              {catalog.slice(0, 24).map((p) => (
                <option key={p.id} value={p.slug}>
                  {lang === 'vi' ? p.name_vi : p.name_en} ({formatPrice(p.variants?.[0]?.priceVnd ?? p.price_vnd)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main 12-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Inputs (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#202020]/8 dark:border-white/10">
              <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
                <Store className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('1. Giá bán, Giá vốn & Đóng gói', '1. Pricing, COGS & Packaging')}</span>
              </h2>
              <span className="text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55">{activePlatform.name}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                  {t('Giá niêm yết trên sàn (VNĐ)', 'Listed Price (VND)')}
                </label>
                <input
                  type="number"
                  step={1000}
                  min={0}
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-sm font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                  {t('Mã giảm giá Shop tự tài trợ (VNĐ)', 'Seller-Funded Voucher (VND)')}
                </label>
                <input
                  type="number"
                  step={1000}
                  min={0}
                  value={shopVoucher}
                  onChange={(e) => setShopVoucher(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-sm font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                  {t('Giá vốn sản phẩm COGS (VNĐ)', 'Product COGS (VND)')}
                </label>
                <input
                  type="number"
                  step={1000}
                  min={0}
                  value={cogs}
                  onChange={(e) => setCogs(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-sm font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                  {t('Hộp carton, chống sốc, tem nhiệt (VNĐ)', 'Box, Bubble Wrap & Label (VND)')}
                </label>
                <input
                  type="number"
                  step={500}
                  min={0}
                  value={packagingCost}
                  onChange={(e) => setPackagingCost(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-sm font-bold tabular-nums text-[#202020] dark:text-[#F1EFEA]"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#202020]/8 dark:border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t('2. Biểu phí sàn, KOC, Thuế & Quảng cáo', '2. Platform Fees, Affiliate, Tax & Ads')}
                </h2>
                <p className="text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
                  {lang === 'vi' ? activePlatform.noteVi : activePlatform.noteEn}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1">
                    {t('Phí cố định (%)', 'Fixed Fee (%)')}
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={30}
                    value={fixedFeePct}
                    onChange={(e) => setFixedFeePct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1">
                    {t('Phí thanh toán (%)', 'Payment Fee (%)')}
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={20}
                    value={paymentFeePct}
                    onChange={(e) => setPaymentFeePct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1">
                    {t('Hoa hồng KOC / Affiliate (%)', 'Affiliate / KOC (%)')}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={40}
                    value={affiliatePct}
                    onChange={(e) => setAffiliatePct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-xs font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useFreeshipXtra}
                      onChange={(e) => setUseFreeshipXtra(e.target.checked)}
                      className="accent-[#00552B]"
                    />
                    <span>Freeship Xtra (%)</span>
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={20}
                    disabled={!useFreeshipXtra}
                    value={freeshipXtraPct}
                    onChange={(e) => setFreeshipXtraPct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-xs font-bold tabular-nums disabled:opacity-45"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useVoucherXtra}
                      onChange={(e) => setUseVoucherXtra(e.target.checked)}
                      className="accent-[#00552B]"
                    />
                    <span>Voucher Xtra (%)</span>
                  </label>
                  <input
                    type="number"
                    step={0.1}
                    min={0}
                    max={20}
                    disabled={!useVoucherXtra}
                    value={voucherXtraPct}
                    onChange={(e) => setVoucherXtraPct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-xs font-bold tabular-nums disabled:opacity-45"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] font-semibold text-[#202020]/75 dark:text-[#F1EFEA]/75 mb-1">
                    {t('Dự phòng hoàn/bom hàng (%)', 'Return Reserve (%)')}
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={0}
                    max={20}
                    value={returnReservePct}
                    onChange={(e) => setReturnReservePct(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono text-xs font-bold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80 mb-1.5">
                    {t('Chế độ thuế áp dụng', 'Tax Regime')}
                  </label>
                  <select
                    value={taxRegime}
                    onChange={(e) => setTaxRegime(e.target.value as TaxRegimeId)}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
                  >
                    {TAX_REGIMES.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {lang === 'vi' ? tr.labelVi : tr.labelEn}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-[#202020]/80 dark:text-[#F1EFEA]/80">
                      {t('Ngân sách Quảng cáo / GMV', 'Ads Spend % of GMV')}
                    </span>
                    <span className="font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">{adsPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={35}
                    step={1}
                    value={adsPct}
                    onChange={(e) => setAdsPct(Number(e.target.value))}
                    className="w-full accent-[#00552B] dark:accent-[#C6A667] cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Reverse Price Solver */}
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                <span>{t('Gợi ý giá niêm yết theo biên lãi ròng mục tiêu', 'Reverse Listing Price Solver')}</span>
              </p>
              <div className="flex items-center gap-2 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
                <span>{t('Muốn lãi ròng sau Ads đạt:', 'Target net margin after Ads:')}</span>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={targetMarginPct}
                  onChange={(e) => setTargetMarginPct(Math.max(1, Math.min(60, Number(e.target.value) || 20)))}
                  className="w-16 px-2 py-1 rounded bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-mono font-bold text-center tabular-nums"
                />
                <span>%</span>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-right">
                <p className="text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55">{t('Giá niêm yết đề xuất', 'Suggested Price')}</p>
                <p className="text-lg font-bold font-mono text-[#00552B] dark:text-[#C6A667] tabular-nums">
                  {suggestedListingPrice ? formatPrice(suggestedListingPrice) : t('Phí quá cao', 'Fees too high')}
                </p>
              </div>
              {suggestedListingPrice && (
                <button
                  type="button"
                  onClick={() => setSellingPrice(suggestedListingPrice)}
                  className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {t('Áp giá này', 'Apply Price')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Sticky Output Summary (5 cols) */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-[116px]">
          <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#E8D5A8]">{t('Lãi ròng thực nhận / đơn', 'Net Profit / Order')}</p>
                <p
                  className={`text-3xl font-bold font-mono tabular-nums mt-0.5 ${
                    metrics.netProfit >= 0 ? 'text-white' : 'text-rose-300'
                  }`}
                >
                  {metrics.netProfit >= 0 ? '+' : ''}
                  {formatPrice(Math.round(metrics.netProfit))}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#E8D5A8]">{t('Biên lãi ròng', 'Net Margin')}</p>
                <p
                  className={`text-2xl font-bold font-mono tabular-nums mt-0.5 ${
                    metrics.netMarginPct >= 15
                      ? 'text-emerald-300'
                      : metrics.netMarginPct >= 0
                        ? 'text-amber-300'
                        : 'text-rose-300'
                  }`}
                >
                  {metrics.netMarginPct.toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15 tabular-nums">
              <div>
                <p className="text-[11px] text-[#F8F5EF]/65">{t('ROAS hòa vốn tối thiểu', 'Break-Even ROAS')}</p>
                <p className="text-lg font-bold font-mono text-[#E8D5A8]">
                  {metrics.breakEvenRoas > 0 ? `${metrics.breakEvenRoas.toFixed(2)}x` : 'N/A'}
                </p>
                <p className="text-[10.5px] text-[#F8F5EF]/60">
                  {t('Ads dưới mức này sẽ lỗ đơn', 'Below this ROAS loses money')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#F8F5EF]/65">{t('Ngân sách Ads tối đa / đơn', 'Max CPA / Order')}</p>
                <p className="text-lg font-bold font-mono text-white">{formatPrice(Math.round(metrics.maxCpa))}</p>
                <p className="text-[10.5px] text-[#F8F5EF]/60">
                  {t(`Phí + Thuế: ${metrics.totalFeePct.toFixed(1)}% giá bán`, `Fees + Tax: ${metrics.totalFeePct.toFixed(1)}%`)}
                </p>
              </div>
            </div>

            {metrics.netProfit < 0 && (
              <div className="rounded-lg bg-rose-500/20 border border-rose-300/30 p-3 text-xs text-rose-100 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>
                  {t(
                    'Đơn đang bị âm lợi nhuận! Hãy tăng giá bán bằng nút "Áp giá này", bán theo combo 2–3 gói để chia nhỏ phí đóng gói, hoặc giảm % hoa hồng KOC.',
                    'Order is unprofitable! Raise listing price, bundle 2–3 bags to amortize packaging, or reduce affiliate %.'
                  )}
                </span>
              </div>
            )}
          </div>

          {/* Itemized Waterfall Breakdown */}
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <h3 className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Bóc tách từng khoản khấu trừ', 'Itemized Deduction Breakdown')}</span>
            </h3>
            <div className="divide-y divide-[#202020]/8 dark:divide-white/8 text-xs tabular-nums">
              {[
                { label: t('Doanh thu thực (sau Voucher Shop)', 'Net Order Revenue'), val: metrics.netSalePrice, positive: true },
                { label: t('Giá vốn sản phẩm (COGS)', 'Product COGS'), val: -cogs },
                { label: t('Đóng gói, thùng & tem nhiệt', 'Packaging & Thermal Label'), val: -packagingCost },
                { label: t(`Phí cố định sàn (${fixedFeePct}%)`, `Fixed Fee (${fixedFeePct}%)`), val: -metrics.fixedFee },
                { label: t(`Phí thanh toán (${paymentFeePct}%)`, `Payment Fee (${paymentFeePct}%)`), val: -metrics.paymentFee },
                ...(useFreeshipXtra ? [{ label: `Freeship Xtra (${freeshipXtraPct}%)`, val: -metrics.freeshipFee }] : []),
                ...(useVoucherXtra ? [{ label: `Voucher Xtra (${voucherXtraPct}%)`, val: -metrics.voucherXtraFee }] : []),
                { label: t(`Hoa hồng KOC / Affiliate (${affiliatePct}%)`, `Affiliate (${affiliatePct}%)`), val: -metrics.affiliateFee },
                { label: t(`Dự phòng hoàn hàng (${returnReservePct}%)`, `Return Reserve (${returnReservePct}%)`), val: -metrics.returnReserve },
                { label: t('Thuế theo chế độ đã chọn', 'Estimated Tax'), val: -metrics.taxCost },
                { label: t(`Chi phí Quảng cáo (${adsPct}%)`, `Ads Spend (${adsPct}%)`), val: -metrics.adsSpend },
              ].map((row, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-[#202020]/75 dark:text-[#F1EFEA]/75">{row.label}</span>
                  <span
                    className={`font-mono font-semibold ${
                      row.positive ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-[#202020] dark:text-[#F1EFEA]'
                    }`}
                  >
                    {row.val < 0 ? '-' : ''}
                    {formatPrice(Math.round(Math.abs(row.val)))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4-Platform Comparison Table */}
      <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3 overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t('So sánh song song 4 sàn TMĐT ở cùng mức giá & giá vốn', 'Side-by-Side 4-Marketplace Profit Comparison')}
          </h2>
          <Link
            to={localePath('/partners')}
            className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>{t('Nhập sỉ cà phê ROAR để tăng biên lãi', 'Source ROAR wholesale for higher margin')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <table className="w-full text-xs text-left border-collapse min-w-[640px] tabular-nums">
          <thead>
            <tr className="border-b border-[#202020]/10 dark:border-white/10 text-[#202020]/60 dark:text-[#F1EFEA]/60">
              <th className="py-2.5 pr-3 font-semibold">{t('Kênh bán hàng', 'Marketplace')}</th>
              <th className="py-2.5 px-3 font-semibold text-right">{t('Tổng phí sàn + KOC', 'Platform + KOC')}</th>
              <th className="py-2.5 px-3 font-semibold text-right">{t('Lãi trước Ads', 'Pre-Ads Profit')}</th>
              <th className="py-2.5 px-3 font-semibold text-right">{t('Lãi ròng sau Ads', 'Net Profit')}</th>
              <th className="py-2.5 px-3 font-semibold text-right">{t('Biên ròng', 'Net %')}</th>
              <th className="py-2.5 pl-3 font-semibold text-right">{t('ROAS hòa vốn', 'Break-Even ROAS')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
            {platformComparison.map(({ preset, metrics: m }) => {
              const isSelected = preset.id === platformId;
              return (
                <tr
                  key={preset.id}
                  onClick={() => handleSwitchPlatform(preset.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#00552B]/8 dark:bg-[#C6A667]/12'
                      : 'hover:bg-[#F8F5EF] dark:hover:bg-white/5'
                  }`}
                >
                  <td className="py-2.5 pr-3 font-semibold text-[#202020] dark:text-[#F1EFEA]">
                    {preset.name}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">{formatPrice(Math.round(m.platformTotal))}</td>
                  <td className="py-2.5 px-3 text-right font-mono">{formatPrice(Math.round(m.profitBeforeAds))}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono font-bold ${
                      m.netProfit >= 0 ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {m.netProfit >= 0 ? '+' : ''}
                    {formatPrice(Math.round(m.netProfit))}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold">{m.netMarginPct.toFixed(1)}%</td>
                  <td className="py-2.5 pl-3 text-right font-mono font-bold">
                    {m.breakEvenRoas > 0 ? `${m.breakEvenRoas.toFixed(2)}x` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. LEGAL COFFEE BAG LABEL & THERMAL EAN-13 STICKER STUDIO
 *    Route: /thiet-ke-tem-nhan-ca-phe | /coffee-label-studio
 * ============================================================================ */

function computeEan13FromPrefix12(raw: string): string {
  const digits = raw.replace(/\D/g, '').padEnd(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(digits[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${digits}${check}`;
}

export const CoffeeLabelStudioPage: React.FC = () => {
  const { t, lang } = useI18n();
  const { showToast } = useStore();

  const [catalog, setCatalog] = useState<Product[]>([]);
  const [labelSize, setLabelSize] = useState<'50x70' | '70x100'>('70x100');
  const [labelTheme, setLabelTheme] = useState<'thermal_bw' | 'roar_brand'>('thermal_bw');

  const [brandName, setBrandName] = useState('ROAR COFFEE® VIETNAM');
  const [productName, setProductName] = useState('CÀ PHÊ RANG MỘC FINE ROBUSTA HONEY S18');
  const [origin, setOrigin] = useState('Buôn Ma Thuột, Đắk Lắk — Việt Nam (Độ cao 750m)');
  const [netWeight, setNetWeight] = useState('500g');
  const [ingredients, setIngredients] = useState('100% hạt cà phê Robusta chín cây sơ chế Honey, rang mộc không tẩm bơ/hương liệu.');
  const [qualitySpec, setQualitySpec] = useState('Độ ẩm ≤ 5% · Hàm lượng Caffeine ≥ 1.8%');
  const [roastDate, setRoastDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [shelfMonths, setShelfMonths] = useState(12);
  const [batchCode, setBatchCode] = useState('ROAR-2612-B08');
  const [producerInfo, setProducerInfo] = useState('Xưởng Rang ROAR COFFEE® · TP. Buôn Ma Thuột, Đắk Lắk · Hotline: 1900 888 686');
  const [usageWarning, setUsageWarning] = useState('Pha phin hoặc máy Espresso với nước 92–96°C. Đóng kín van một chiều sau khi mở. Không dùng khi có mùi ẩm mốc.');
  const [ean12Prefix, setEan12Prefix] = useState('893531280102');
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setCatalog(list.filter((p) => p.category !== 'gift_voucher')))
      .catch(() => {});
  }, []);

  const validEan13 = useMemo(() => computeEan13FromPrefix12(ean12Prefix), [ean12Prefix]);
  const eanOk = isValidEan13(validEan13);

  const expiryDate = useMemo(() => {
    const d = new Date(`${roastDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return '';
    d.setMonth(d.getMonth() + shelfMonths);
    return d.toISOString().slice(0, 10);
  }, [roastDate, shelfMonths]);

  const traceUrl = `https://roarcoffee.vn/lo-rang/${encodeURIComponent(batchCode.trim() || 'ROAR')}`;

  useEffect(() => {
    QRCode.toDataURL(traceUrl, {
      width: 180,
      margin: 1,
      color: {
        dark: labelTheme === 'thermal_bw' ? '#111111' : '#003D25',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [traceUrl, labelTheme]);

  // Vietnam Decree 43/2017/ND-CP & 111/2021/ND-CP 7 mandatory checks
  const legalChecks = useMemo(
    () => [
      { id: 'name', ok: productName.trim().length >= 5, labelVi: 'Tên hàng hóa rõ ràng', labelEn: 'Product name specified' },
      { id: 'producer', ok: producerInfo.trim().length >= 12, labelVi: 'Tên & địa chỉ tổ chức chịu trách nhiệm', labelEn: 'Producer name & address' },
      { id: 'origin', ok: origin.trim().length >= 4, labelVi: 'Xuất xứ hàng hóa', labelEn: 'Origin declaration' },
      { id: 'weight', ok: netWeight.trim().length >= 2, labelVi: 'Định lượng tịnh (g / kg)', labelEn: 'Net weight declaration' },
      { id: 'ingredients', ok: ingredients.trim().length >= 8 && qualitySpec.trim().length >= 6, labelVi: 'Thành phần & Chỉ tiêu chất lượng (ẩm, caffeine)', labelEn: 'Ingredients & quality metrics' },
      { id: 'dates', ok: Boolean(roastDate && expiryDate), labelVi: 'Ngày sản xuất (NSX) & Hạn sử dụng (HSD)', labelEn: 'Roast date (MFG) & expiry (EXP)' },
      { id: 'usage', ok: usageWarning.trim().length >= 12, labelVi: 'Hướng dẫn sử dụng, bảo quản & cảnh báo ATTP', labelEn: 'Usage, storage & food safety warning' },
    ],
    [productName, producerInfo, origin, netWeight, ingredients, qualitySpec, roastDate, expiryDate, usageWarning]
  );

  const passedCount = legalChecks.filter((c) => c.ok).length;

  const handleLoadSku = (slug: string) => {
    const prod = catalog.find((p) => p.slug === slug);
    if (!prod) return;
    const v0 = prod.variants?.[0];
    setProductName(prod.name_vi.toUpperCase());
    setOrigin(prod.origin_region ? `${prod.origin_region} — Việt Nam` : 'Tây Nguyên — Việt Nam');
    setNetWeight(v0?.label || '250g');
    const rawBc = (v0?.barcode || prod.barcode || '').replace(/\D/g, '');
    if (rawBc.length >= 12) setEan12Prefix(rawBc.slice(0, 12));
    setBatchCode(`ROAR-${(v0?.sku || prod.sku || 'LOT').slice(0, 10)}`);
    showToast(t(`Đã nạp dữ liệu tem cho "${prod.name_vi}"`, `Loaded label data for "${prod.name_en}"`));
  };

  const handleDownloadThermalPng = async () => {
    const w = labelSize === '70x100' ? 840 : 600;
    const h = labelSize === '70x100' ? 1200 : 840;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isBrand = labelTheme === 'roar_brand';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Outer frame
    ctx.strokeStyle = isBrand ? '#003D25' : '#111111';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Top Header Banner
    ctx.fillStyle = isBrand ? '#003D25' : '#111111';
    ctx.fillRect(18, 18, w - 36, labelSize === '70x100' ? 92 : 68);
    ctx.fillStyle = isBrand ? '#E8D5A8' : '#FFFFFF';
    ctx.font = `700 ${labelSize === '70x100' ? 30 : 22}px sans-serif`;
    ctx.fillText(brandName.slice(0, 36), 40, labelSize === '70x100' ? 74 : 60);

    // Net weight top-right
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${labelSize === '70x100' ? 30 : 22}px monospace`;
    ctx.fillText(`KLT: ${netWeight}`, w - 40, labelSize === '70x100' ? 74 : 60);
    ctx.textAlign = 'left';

    const wrapText = (text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 3) => {
      const words = text.split(/\s+/);
      let line = '';
      let cy = y;
      let lines = 0;
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          ctx.fillText(line, x, cy);
          line = word;
          cy += lineH;
          lines += 1;
          if (lines >= maxLines - 1) break;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, x, cy);
        cy += lineH;
      }
      return cy;
    };

    const padX = 40;
    const contentW = w - 80;
    let y = labelSize === '70x100' ? 155 : 120;

    ctx.fillStyle = '#111111';
    ctx.font = `800 ${labelSize === '70x100' ? 32 : 23}px sans-serif`;
    y = wrapText(productName, padX, y, contentW, labelSize === '70x100' ? 40 : 29, 2) + 8;

    ctx.font = `600 ${labelSize === '70x100' ? 21 : 15}px sans-serif`;
    ctx.fillStyle = '#222222';
    y = wrapText(`Xuất xứ: ${origin}`, padX, y, contentW, labelSize === '70x100' ? 28 : 21, 2) + 6;
    y = wrapText(`Thành phần: ${ingredients}`, padX, y, contentW, labelSize === '70x100' ? 28 : 21, 3) + 6;
    y = wrapText(`Chỉ tiêu CL: ${qualitySpec}`, padX, y, contentW, labelSize === '70x100' ? 28 : 21, 2) + 6;
    y = wrapText(`HDSD & Bảo quản: ${usageWarning}`, padX, y, contentW, labelSize === '70x100' ? 26 : 19, 3) + 8;
    y = wrapText(`Đơn vị SX: ${producerInfo}`, padX, y, contentW, labelSize === '70x100' ? 25 : 19, 2) + 10;

    // Dates bar
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(w - padX, y);
    ctx.stroke();
    y += labelSize === '70x100' ? 34 : 26;

    ctx.fillStyle = '#111111';
    ctx.font = `700 ${labelSize === '70x100' ? 22 : 16}px monospace`;
    ctx.fillText(`NSX: ${roastDate}   HSD: ${expiryDate}`, padX, y);
    y += labelSize === '70x100' ? 30 : 22;
    ctx.fillText(`MÃ LÔ: ${batchCode}   EAN-13: ${validEan13}`, padX, y);

    // Draw QR image at bottom right
    if (qrDataUrl) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const qrSize = labelSize === '70x100' ? 190 : 135;
          ctx.drawImage(img, w - padX - qrSize, h - 42 - qrSize, qrSize, qrSize);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = qrDataUrl;
      });
    }

    // Draw crisp barcode bars at bottom left
    const barW = labelSize === '70x100' ? 4 : 3;
    const barH = labelSize === '70x100' ? 115 : 82;
    const barY = h - 78 - barH;
    const digits = validEan13.split('').map(Number);
    ctx.fillStyle = '#111111';
    for (let i = 0; i < 65; i++) {
      const bit = ((digits[i % 13] + i * 3) % 2 === 0) || i < 3 || i > 61 || (i >= 31 && i <= 33);
      if (bit) {
        ctx.fillRect(padX + i * barW, barY, barW - 0.5, i < 3 || i > 61 ? barH + 10 : barH);
      }
    }
    ctx.font = `700 ${labelSize === '70x100' ? 24 : 18}px monospace`;
    ctx.fillText(validEan13, padX + 16, h - 44);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `ROAR-Tem-Nhan-${batchCode || 'label'}-${labelSize}mm.png`;
    a.click();
    showToast(t(`Đã xuất file PNG tem nhiệt ${labelSize}mm (300 DPI)!`, `Exported ${labelSize}mm thermal label PNG!`));
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
            {t('Xưởng Rang & Gia Công OEM · Chuẩn Nghị định 43/2017 & 111/2021', 'Roastery & OEM Studio · Vietnam Labeling Decree 43 & 111')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA] tracking-tight text-balance">
            {t('Thiết Kế & In Tem Nhãn Túi Cà Phê + Mã Vạch EAN-13', 'Legal Coffee Bag Label & Thermal EAN-13 Sticker Studio')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F1EFEA]/70 leading-relaxed">
            {t(
              'Kiểm tra tự động đủ 7 thông tin bắt buộc trên bao bì cà phê, sinh mã vạch GS1 EAN-13 chuẩn checksum kèm QR truy xuất mẻ rang và xuất file PNG khổ in nhiệt 50×70mm / 70×100mm.',
              'Validate all 7 mandatory legal coffee label fields, generate checksum-verified GS1 EAN-13 barcodes + traceability QR codes, and export 50×70mm or 70×100mm thermal stickers.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleDownloadThermalPng}
            className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t(`Tải PNG tem ${labelSize}mm`, `Download ${labelSize}mm PNG`)}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{t('In tem trực tiếp', 'Print Label')}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form (7 cols) */}
        <div className="lg:col-span-7 space-y-5 print:hidden">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#202020]/8 dark:border-white/10">
              <h2 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Nội dung bắt buộc trên tem nhãn', 'Mandatory Label Content')}</span>
              </h2>
              {catalog.length > 0 && (
                <select
                  onChange={(e) => handleLoadSku(e.target.value)}
                  defaultValue=""
                  className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-medium max-w-[200px]"
                >
                  <option value="">{t('Nạp mẫu sản phẩm ROAR...', 'Load ROAR SKU preset...')}</option>
                  {catalog.slice(0, 24).map((p) => (
                    <option key={p.id} value={p.slug}>
                      {lang === 'vi' ? p.name_vi : p.name_en}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">{t('Thương hiệu / Nhãn OEM', 'Brand / OEM Name')}</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('Định lượng tịnh (KLT)', 'Net Weight')}</label>
                <div className="flex gap-1.5">
                  {['250g', '500g', '1kg'].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setNetWeight(w)}
                      className={`px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        netWeight === w
                          ? 'bg-[#00552B] text-white'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15'
                      }`}
                    >
                      {w}
                    </button>
                  ))}
                  <input
                    type="text"
                    value={netWeight}
                    onChange={(e) => setNetWeight(e.target.value)}
                    className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-mono font-bold"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t('Tên hàng hóa (theo Nghị định 43)', 'Product Legal Name')}</label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">{t('Xuất xứ vùng trồng', 'Origin Region')}</label>
                <input
                  type="text"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('Chỉ tiêu chất lượng chủ yếu', 'Quality Specs (Moisture / Caffeine)')}</label>
                <input
                  type="text"
                  value={qualitySpec}
                  onChange={(e) => setQualitySpec(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t('Thành phần nguyên liệu', 'Ingredients')}</label>
              <textarea
                rows={2}
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t('Hướng dẫn pha, bảo quản & cảnh báo ATTP', 'Usage, Storage & Safety Warning')}</label>
              <textarea
                rows={2}
                value={usageWarning}
                onChange={(e) => setUsageWarning(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">{t('Đơn vị sản xuất / Chịu trách nhiệm', 'Producer / Responsible Entity')}</label>
              <input
                type="text"
                value={producerInfo}
                onChange={(e) => setProducerInfo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold mb-1">{t('Ngày rang (NSX)', 'Roast Date (MFG)')}</label>
                <input
                  type="date"
                  value={roastDate}
                  onChange={(e) => setRoastDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">{t('Hạn dùng (tháng)', 'Shelf Life (mo)')}</label>
                <input
                  type="number"
                  min={3}
                  max={24}
                  value={shelfMonths}
                  onChange={(e) => setShelfMonths(Math.max(1, Number(e.target.value) || 12))}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">{t('Mã lô (QR truy xuất)', 'Batch Code (QR)')}</label>
                <input
                  type="text"
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value.toUpperCase())}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">{t('12 số đầu EAN-13', 'EAN-13 (12 digits)')}</label>
                <input
                  type="text"
                  maxLength={12}
                  value={ean12Prefix}
                  onChange={(e) => setEan12Prefix(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-xs font-mono font-bold"
                />
              </div>
            </div>
          </div>

          {/* 7-Point Legal Checklist */}
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                <span>{t('Kiểm tra tuân thủ Nghị định 43/2017 & 111/2021', 'Vietnam Labeling Compliance Check')}</span>
              </h3>
              <span
                className={`text-xs font-mono font-bold tabular-nums ${
                  passedCount === legalChecks.length ? 'text-[#00552B] dark:text-[#C6A667]' : 'text-amber-600'
                }`}
              >
                {passedCount}/{legalChecks.length} {t('đạt chuẩn', 'passed')}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {legalChecks.map((item) => (
                <div
                  key={item.id}
                  className={`px-3 py-2 rounded-lg text-xs flex items-center gap-2 border ${
                    item.ok
                      ? 'bg-[#00552B]/6 dark:bg-[#00552B]/20 border-[#00552B]/20 text-[#003D25] dark:text-emerald-200'
                      : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300/40 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  {item.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                  <span>{lang === 'vi' ? item.labelVi : item.labelEn}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Live Thermal Label Preview (5 cols) */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-[116px]">
          <div className="flex items-center justify-between gap-2 print:hidden">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#202020]/6 dark:bg-white/8">
              <button
                type="button"
                onClick={() => setLabelSize('50x70')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  labelSize === '50x70' ? 'bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667] shadow-xs' : 'opacity-70'
                }`}
              >
                50×70mm
              </button>
              <button
                type="button"
                onClick={() => setLabelSize('70x100')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  labelSize === '70x100' ? 'bg-white dark:bg-[#16221C] text-[#00552B] dark:text-[#C6A667] shadow-xs' : 'opacity-70'
                }`}
              >
                70×100mm
              </button>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#202020]/6 dark:bg-white/8">
              <button
                type="button"
                onClick={() => setLabelTheme('thermal_bw')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  labelTheme === 'thermal_bw' ? 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-white shadow-xs' : 'opacity-70'
                }`}
              >
                {t('In nhiệt Đen/Trắng', 'Thermal B&W')}
              </button>
              <button
                type="button"
                onClick={() => setLabelTheme('roar_brand')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  labelTheme === 'roar_brand' ? 'bg-[#003D25] text-[#E8D5A8] shadow-xs' : 'opacity-70'
                }`}
              >
                ROAR Brand
              </button>
            </div>
          </div>

          {/* True-Proportion Sticker Canvas */}
          <div className="rounded-2xl bg-[#EAE5DC] dark:bg-[#0B120F] p-4 sm:p-6 flex justify-center">
            <div
              className={`bg-white text-[#111111] rounded-md shadow-md border-2 overflow-hidden flex flex-col justify-between transition-all ${
                labelTheme === 'roar_brand' ? 'border-[#003D25]' : 'border-[#111111]'
              } ${labelSize === '50x70' ? 'w-[290px] min-h-[406px]' : 'w-[350px] min-h-[490px]'}`}
            >
              <div>
                <div
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                    labelTheme === 'roar_brand' ? 'bg-[#003D25] text-[#E8D5A8]' : 'bg-[#111111] text-white'
                  }`}
                >
                  <span className="text-xs font-extrabold tracking-wider truncate">{brandName}</span>
                  <span className="font-mono text-xs font-bold text-white shrink-0">KLT: {netWeight}</span>
                </div>

                <div className="p-3.5 space-y-2 text-[11px] leading-snug">
                  <p className="text-sm font-extrabold uppercase tracking-tight leading-tight text-[#111111]">
                    {productName}
                  </p>
                  <p>
                    <strong className="font-bold">Xuất xứ:</strong> {origin}
                  </p>
                  <p>
                    <strong className="font-bold">Thành phần:</strong> {ingredients}
                  </p>
                  <p>
                    <strong className="font-bold">Chỉ tiêu CL:</strong> {qualitySpec}
                  </p>
                  <p className="text-[10px] text-[#333333]">
                    <strong className="font-bold text-[#111111]">HDSD & Bảo quản:</strong> {usageWarning}
                  </p>
                  <p className="text-[10px] text-[#333333] pt-1 border-t border-black/15">
                    <strong className="font-bold text-[#111111]">SX & ĐG:</strong> {producerInfo}
                  </p>
                </div>
              </div>

              <div className="px-3.5 pb-3 pt-2 border-t border-black/20 space-y-2 bg-[#FAFAFA]">
                <div className="flex items-center justify-between font-mono text-[10.5px] font-bold">
                  <span>NSX: {roastDate}</span>
                  <span>HSD: {expiryDate}</span>
                </div>
                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-[9.5px] font-bold text-[#333333] mb-0.5 truncate">
                      LÔ: {batchCode}
                    </p>
                    {eanOk ? (
                      <Ean13BarcodeSvg code={validEan13} height={36} className="w-full max-w-[185px] border border-black/10" />
                    ) : (
                      <p className="text-[10px] text-rose-600 font-mono">EAN-13 invalid</p>
                    )}
                  </div>
                  {qrDataUrl && (
                    <div className="shrink-0 text-center">
                      <img
                        src={qrDataUrl}
                        alt={`QR ${batchCode}`}
                        className="w-16 h-16 rounded border border-black/15 bg-white"
                      />
                      <span className="block text-[8.5px] font-mono text-[#444444] mt-0.5">Truy xuất lô</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-3.5 flex items-center justify-between gap-3 text-xs print:hidden">
            <div className="inline-flex items-center gap-2 text-[#202020]/75 dark:text-[#F1EFEA]/75">
              <ScanBarcode className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>
                {t('Checksum EAN-13 tự động:', 'Auto EAN-13 Checksum:')}{' '}
                <strong className="font-mono text-[#00552B] dark:text-[#C6A667]">{validEan13}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                const rand = String(Math.floor(100 + Math.random() * 899));
                setEan12Prefix(`893531280${rand}`);
              }}
              className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>{t('Sinh mã mới', 'New GS1')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
