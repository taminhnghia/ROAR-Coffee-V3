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
import { upsertJsonLd } from '../lib/routeSeo';

export const CafeCalculatorPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { formatPrice, showToast } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedQuote, setCopiedQuote] = useState(false);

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
        const p20 = tiers.find((x) => x.minKg >= 20)?.priceVnd || Math.round(p1 * 0.88);
        const p50 = tiers.find((x) => x.minKg >= 50)?.priceVnd || Math.round(p1 * 0.82);
        return `• ${p.name_vi}: 1kg ${Math.round(p1).toLocaleString('vi-VN')}₫ | 20kg ${Math.round(p20).toLocaleString('vi-VN')}₫ | 50kg+ ${Math.round(p50).toLocaleString('vi-VN')}₫`;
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
                  const t5 = tiers.find((x) => x.minKg >= 5)?.priceVnd || Math.round(t1 * 0.94);
                  const t20 = tiers.find((x) => x.minKg >= 20)?.priceVnd || Math.round(t1 * 0.88);
                  const t50 = tiers.find((x) => x.minKg >= 50)?.priceVnd || Math.round(t1 * 0.83);
                  const t100 = tiers.find((x) => x.minKg >= 100)?.priceVnd || Math.round(t1 * 0.78);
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
                      <td className="py-2.5 px-2.5 font-mono text-right tabular-nums">{formatPrice(t5)}</td>
                      <td className="py-2.5 px-2.5 font-mono text-right tabular-nums font-semibold">{formatPrice(t20)}</td>
                      <td className="py-2.5 px-2.5 font-mono text-right tabular-nums font-bold text-[#00552B] dark:text-[#C6A667]">
                        {formatPrice(t50)}
                      </td>
                      <td className="py-2.5 pl-2.5 font-mono text-right tabular-nums font-extrabold text-[#00552B] dark:text-[#E6CB8A]">
                        {formatPrice(t100)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {loading ? (
        <div className="bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
          {t('Đang tải bảng giá hạt rang HORECA...', 'Loading HORECA roasted bean pricing...')}
        </div>
      ) : (
        <CafeMarginCalculator products={products} standalone />
      )}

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
