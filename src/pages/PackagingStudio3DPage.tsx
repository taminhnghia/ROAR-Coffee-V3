import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Box, Gift, Settings, Sparkles } from 'lucide-react';
import { Product3DShowcaseModal } from '../components/Product3DShowcaseModal';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type Product } from '../context/StoreContext';
import { parsePackaging3DConfig, type ProductPackaging3DConfig } from '../lib/packaging3dConfig';
import { fetchProductsWithFallback } from '../lib/staticFallback';

interface Configured3DProduct {
  product: Product;
  config: ProductPackaging3DConfig;
}

export const PackagingStudio3DPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, formatPrice } = useStore();
  const [items, setItems] = useState<Configured3DProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await fetchProductsWithFallback();
        if (!alive) return;
        const configured: Configured3DProduct[] = [];
        for (const p of list || []) {
          const cfg = parsePackaging3DConfig(p.packaging_3d_json);
          if (cfg) configured.push({ product: p, config: cfg });
        }
        setItems(configured);
        setActiveIdx(0);
      } catch {
        if (alive) setItems([]);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const active = useMemo(() => items[activeIdx] || null, [items, activeIdx]);

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0B120F] text-[#1A1A1A] dark:text-[#F2EFE9] pb-16">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 space-y-6">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-[#1A1A1A]/10 dark:border-white/10">
          <div className="space-y-2 max-w-2xl">
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#00552B] dark:text-[#C6A667] font-semibold">
              {t('ROAR PACKAGING ATELIER · 360° 3D STUDIO', 'ROAR PACKAGING ATELIER · 360° 3D STUDIO')}
            </p>
            <h1 className="font-serif text-2xl sm:text-4xl font-bold tracking-tight text-[#141A17] dark:text-[#F5F2EB]">
              {t('Xoay 360° Bao Bì Hạt Rang & Hộp Quà Doanh Nghiệp', 'Interactive 360° Coffee Pouch & Luxury Gift Box Studio')}
            </h1>
            <p className="text-xs sm:text-sm text-[#1A1A1A]/70 dark:text-[#F2EFE9]/70 leading-relaxed">
              {t(
                'Hiển thị danh sách các sản phẩm đã được cấu hình mô hình bao bì 3D 360° trong hệ thống ROAR COFFEE®.',
                'Browse products configured with interactive 360° 3D packaging models in the ROAR COFFEE® catalog.'
              )}
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {items.map((entry, idx) => (
                <button
                  key={entry.product.id}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeIdx === idx
                      ? 'bg-[#00552B] text-white'
                      : 'bg-white dark:bg-[#15201B] border border-[#1A1A1A]/12 dark:border-white/12 text-[#1A1A1A]/80 dark:text-[#F2EFE9]/80 hover:border-[#00552B]'
                  }`}
                >
                  {entry.config.model === 'gift_box' ? <Gift className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
                  <span className="max-w-[190px] truncate">
                    {lang === 'vi' ? entry.product.name_vi : entry.product.name_en}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="rounded-2xl border border-[#1A1A1A]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-12 text-center text-xs text-[#1A1A1A]/60 dark:text-[#F2EFE9]/60">
            {t('Đang tải danh sách sản phẩm đã cấu hình 3D...', 'Loading configured 3D products...')}
          </div>
        ) : active ? (
          <>
            {/* Interactive 3D Viewport for Active Configured Product */}
            <div className="rounded-2xl overflow-hidden border border-[#1A1A1A]/12 dark:border-white/12 shadow-sm bg-[#0B120F]">
              <Product3DShowcaseModal
                key={`${active.product.id}-${active.config.model}-${active.config.finish}`}
                embedded={true}
                initialModel={active.config.model}
                initialFinish={active.config.finish}
                allowModelSwitch={Boolean(active.config.allowModelSwitch)}
                productName={
                  active.config.displayTitle ||
                  (lang === 'vi' ? active.product.name_vi : active.product.name_en)
                }
                productSubtitle={
                  active.config.displaySubtitle ||
                  (lang === 'vi' ? active.product.subtitle_vi || '' : active.product.subtitle_en || '')
                }
                sku={active.product.sku}
                origin={active.config.originLabel || active.product.origin_region || 'Tây Nguyên · Việt Nam'}
                roastProfile={
                  active.config.roastLabel ||
                  (lang === 'vi'
                    ? active.product.roast_profile_vi || '100% Rang Mộc'
                    : active.product.roast_profile_en || '100% Pure Roast')
                }
                weightLabel={
                  active.config.weightLabel || active.product.variants?.[0]?.label || '500G NET WT'
                }
                customArtworkUrl={active.config.customArtworkUrl}
                allowLogoUpload={true}
              />
            </div>

            {/* Active Product Quick Purchase Bar */}
            <div className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667] uppercase tracking-wider">
                  {active.product.sku}
                </p>
                <h2 className="font-serif text-lg sm:text-xl font-bold text-[#141A17] dark:text-white truncate">
                  {lang === 'vi' ? active.product.name_vi : active.product.name_en}
                </h2>
                {active.product.price_vnd > 0 && (
                  <p className="text-sm font-semibold text-[#00552B] dark:text-[#C6A667]">
                    {formatPrice(active.product.price_vnd, active.product.price_usd)}
                  </p>
                )}
              </div>
              <Link
                to={localePath(`/product/${active.product.slug}`)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <span>{t('Xem chi tiết & Đặt mua sản phẩm', 'View Product & Order')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </>
        ) : (
          /* Clean Empty State when NO products have 3D configured yet */
          <div className="rounded-2xl border border-[#1A1A1A]/10 dark:border-white/10 bg-white dark:bg-[#15201B] p-8 sm:p-12 text-center space-y-4 max-w-2xl mx-auto">
            <div className="w-12 h-12 rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] flex items-center justify-center mx-auto">
              <Box className="w-6 h-6" />
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#141A17] dark:text-white">
              {t('Chưa có sản phẩm nào được bật hiển thị 3D 360°', 'No 3D 360° Products Configured Yet')}
            </h2>
            <p className="text-xs sm:text-sm text-[#1A1A1A]/70 dark:text-[#F2EFE9]/70 leading-relaxed">
              {t(
                'Mô hình bao bì 3D 360° được bật và cấu hình riêng cho từng sản phẩm trong Admin CMS (mục Sản phẩm → Chỉnh sửa → Tab 6. Studio 3D 360°).',
                '360° 3D packaging models are enabled and configured per product inside Admin CMS (Products → Edit → Tab 6. 3D 360° Studio).'
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {user?.role === 'admin' && (
                <Link
                  to={localePath('/admin?section=products')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  <Settings className="w-4 h-4" />
                  <span>{t('Cấu hình 3D trong Admin CMS', 'Configure 3D in Admin CMS')}</span>
                </Link>
              )}
              <Link
                to={localePath('/shop')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#1A1A1A]/15 dark:border-white/15 text-xs sm:text-sm font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
              >
                <span>{t('Xem tất cả sản phẩm', 'Browse Storefront')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}

        {/* Subtle Footer Links */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          <Link
            to={localePath('/qua-tang-doanh-nghiep')}
            className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 flex items-center justify-between gap-3 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
          >
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">B2B Gifting</p>
              <p className="font-serif text-base font-bold mt-0.5">{t('Thiết kế & Báo giá Hộp Quà', 'Corporate Gift Quote')}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          </Link>

          <Link
            to={localePath('/ai-barista-lens')}
            className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 flex items-center justify-between gap-3 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
          >
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                AI Vision
              </p>
              <p className="font-serif text-base font-bold mt-0.5">{t('Soi Hạt & Crema bằng AI', 'AI Barista Lens')}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          </Link>

          <Link
            to={localePath('/shop')}
            className="rounded-xl bg-white dark:bg-[#15201B] border border-[#1A1A1A]/10 dark:border-white/10 p-5 flex items-center justify-between gap-3 hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
          >
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">Storefront</p>
              <p className="font-serif text-base font-bold mt-0.5">{t('Chọn mua Cà phê Rang mộc', 'Shop Pure Roasts')}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
};
