import React, { useEffect, useMemo, useState } from 'react';
import { Gavel, Plus, RotateCcw, Save, Scissors, Search, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { type Product, useStore } from '../../context/StoreContext';
import {
  GROUP_SLASH_PRODUCTS,
  type GroupSlashProductSpec,
} from '../../lib/viralEngagementCatalog';
import { MediaImage } from '../MediaImage';

export interface LiveAuctionItemConfig {
  slug: string;
  nameVi: string;
  nameEn: string;
  subtitleVi: string;
  subtitleEn: string;
  imageKey: string;
  retailPriceVnd: number;
  startPriceVnd: number;
  bidStepVnd: number;
  buyNowPriceVnd: number;
  durationSec: number;
}

export const DEFAULT_LIVE_AUCTION_ITEMS: LiveAuctionItemConfig[] = [
  {
    slug: 'signature-reserve',
    nameVi: 'ROAR Signature Reserve 500g · Lô Rang Đặc Biệt',
    nameEn: 'ROAR Signature Reserve 500g · Micro-Lot',
    subtitleVi: 'Hộp quà cao cấp · Rang mới 24h · Độc quyền phiên Live',
    subtitleEn: 'Reserve gift edition · Roasted <24h · Live exclusive',
    imageKey: 'product_signature_reserve',
    retailPriceVnd: 450000,
    startPriceVnd: 199000,
    bidStepVnd: 10000,
    buyNowPriceVnd: 369000,
    durationSec: 90,
  },
  {
    slug: 'robusta-house-blend',
    nameVi: 'Combo 2 Túi Robusta House Blend 1kg · Gu Đậm Đà',
    nameEn: '2-Bag Robusta House Blend 1kg · Bold Roast',
    subtitleVi: 'Rang mộc 100% Tây Nguyên · Chuẩn Phin & Espresso',
    subtitleEn: '100% pure Central Highlands roast · Phin & Espresso',
    imageKey: 'product_robusta_house',
    retailPriceVnd: 350000,
    startPriceVnd: 149000,
    bidStepVnd: 10000,
    buyNowPriceVnd: 279000,
    durationSec: 90,
  },
  {
    slug: 'arabica-selection',
    nameVi: 'Arabica Cầu Đất 1.500m · Sơ Chế Honey 500g',
    nameEn: 'Cau Dat 1,500m Arabica · Honey Process 500g',
    subtitleVi: 'Hương hoa cam, caramel & hậu vị ngọt thanh kéo dài',
    subtitleEn: 'Orange blossom, caramel & lingering sweet finish',
    imageKey: 'product_arabica_selection',
    retailPriceVnd: 390000,
    startPriceVnd: 169000,
    bidStepVnd: 10000,
    buyNowPriceVnd: 319000,
    durationSec: 90,
  },
  {
    slug: 'roar-espresso-gold',
    nameVi: 'ROAR Espresso Gold 1kg · Crema Dày Chuẩn Barista',
    nameEn: 'ROAR Espresso Gold 1kg · Rich Barista Crema',
    subtitleVi: 'Dành riêng cho máy pha Espresso gia đình & quán nhỏ',
    subtitleEn: 'Crafted for home & cafe espresso machines',
    imageKey: 'product_dragon_roast',
    retailPriceVnd: 420000,
    startPriceVnd: 189000,
    bidStepVnd: 15000,
    buyNowPriceVnd: 349000,
    durationSec: 90,
  },
];

export function parseConfiguredSlashProducts(
  rawJson?: string,
  catalogProducts: Product[] = []
): GroupSlashProductSpec[] {
  const catalogBySlug = new Map(catalogProducts.map((p) => [p.slug, p]));
  try {
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any) => {
          const matched = catalogBySlug.get(String(item.slug || ''));
          return {
            slug: String(item.slug || matched?.slug || 'robusta-house-blend'),
            nameVi: String(item.nameVi || matched?.name_vi || 'Cà phê ROAR'),
            nameEn: String(item.nameEn || matched?.name_en || item.nameVi || 'ROAR Coffee'),
            variantVi: String(item.variantVi || 'Rang Mộc Chuẩn Vị ROAR'),
            variantEn: String(item.variantEn || 'ROAR Artisan Roast'),
            imageKey: String(item.imageKey || matched?.image_key || 'product_robusta_house'),
            basePriceVnd: Math.max(50000, Number(item.basePriceVnd || matched?.price_vnd || 250000)),
            maxDiscountVnd: Math.max(10000, Number(item.maxDiscountVnd || 50000)),
            minOrderVnd: Math.max(0, Number(item.minOrderVnd || 150000)),
          };
        });
      }
    }
  } catch {
    // fallback below
  }
  return GROUP_SLASH_PRODUCTS.map((spec) => {
    const matched = catalogBySlug.get(spec.slug);
    return matched ? { ...spec, imageKey: matched.image_key || spec.imageKey } : spec;
  });
}

export function parseConfiguredAuctionItems(
  rawJson?: string,
  catalogProducts: Product[] = []
): LiveAuctionItemConfig[] {
  const catalogBySlug = new Map(catalogProducts.map((p) => [p.slug, p]));
  try {
    if (rawJson) {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any) => {
          const matched = catalogBySlug.get(String(item.slug || ''));
          const retail = Math.max(80000, Number(item.retailPriceVnd || matched?.price_vnd || 350000));
          return {
            slug: String(item.slug || matched?.slug || 'signature-reserve'),
            nameVi: String(item.nameVi || matched?.name_vi || 'ROAR Coffee Lot'),
            nameEn: String(item.nameEn || matched?.name_en || item.nameVi || 'ROAR Coffee Lot'),
            subtitleVi: String(item.subtitleVi || 'Rang mới trong 24h · Phiên Đấu Giá Live'),
            subtitleEn: String(item.subtitleEn || 'Freshly roasted · Live Auction Lot'),
            imageKey: String(item.imageKey || matched?.image_key || 'product_signature_reserve'),
            retailPriceVnd: retail,
            startPriceVnd: Math.max(30000, Number(item.startPriceVnd || Math.round(retail * 0.45))),
            bidStepVnd: Math.max(5000, Number(item.bidStepVnd || 10000)),
            buyNowPriceVnd: Math.max(50000, Number(item.buyNowPriceVnd || Math.round(retail * 0.85))),
            durationSec: Math.max(30, Math.min(600, Number(item.durationSec || 90))),
          };
        });
      }
    }
  } catch {
    // fallback below
  }
  return DEFAULT_LIVE_AUCTION_ITEMS.map((item) => {
    const matched = catalogBySlug.get(item.slug);
    return matched ? { ...item, imageKey: matched.image_key || item.imageKey } : item;
  });
}

interface AdminSlashAuctionManagerProps {
  products: Product[];
}

export const AdminSlashAuctionManager: React.FC<AdminSlashAuctionManagerProps> = ({ products }) => {
  const { t } = useI18n();
  const { settings, apiFetch, refreshBootstrap, showToast } = useStore();
  const [subTab, setSubTab] = useState<'slash' | 'auction'>('slash');
  const [searchTerm, setSearchTerm] = useState('');
  const [saving, setSaving] = useState(false);

  const [slashList, setSlashList] = useState<GroupSlashProductSpec[]>(() =>
    parseConfiguredSlashProducts(settings.slash_deal_products_json, products)
  );
  const [auctionList, setAuctionList] = useState<LiveAuctionItemConfig[]>(() =>
    parseConfiguredAuctionItems(settings.live_auction_items_json, products)
  );

  useEffect(() => {
    setSlashList(parseConfiguredSlashProducts(settings.slash_deal_products_json, products));
  }, [settings.slash_deal_products_json, products]);

  useEffect(() => {
    setAuctionList(parseConfiguredAuctionItems(settings.live_auction_items_json, products));
  }, [settings.live_auction_items_json, products]);

  const selectableProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products
      .filter((p) => p.status !== 'draft' && p.category !== 'green_bean')
      .filter((p) => !q || `${p.name_vi} ${p.name_en} ${p.sku} ${p.slug}`.toLowerCase().includes(q))
      .slice(0, 18);
  }, [products, searchTerm]);

  const addProductToSlash = (p: Product) => {
    if (slashList.some((x) => x.slug === p.slug)) {
      showToast(t('Sản phẩm này đã có trong danh sách Chém Giá.', 'This product is already in Group Slash.'));
      return;
    }
    const base = Math.max(80000, Number(p.price_vnd || 250000));
    setSlashList((prev) => [
      ...prev,
      {
        slug: p.slug,
        nameVi: p.name_vi,
        nameEn: p.name_en || p.name_vi,
        variantVi: p.variants?.[0]?.label || 'Rang Mộc Chuẩn ROAR',
        variantEn: p.variants?.[0]?.label || 'ROAR Artisan Roast',
        imageKey: p.image_key || 'product_robusta_house',
        basePriceVnd: base,
        maxDiscountVnd: Math.min(Math.round(base * 0.25 / 5000) * 5000, 100000) || 40000,
        minOrderVnd: Math.round(base * 0.7 / 10000) * 10000,
      },
    ]);
  };

  const addProductToAuction = (p: Product) => {
    if (auctionList.some((x) => x.slug === p.slug)) {
      showToast(t('Sản phẩm này đã có trong phòng Đấu Giá Live.', 'This product is already in Live Auction.'));
      return;
    }
    const retail = Math.max(100000, Number(p.price_vnd || 320000));
    setAuctionList((prev) => [
      ...prev,
      {
        slug: p.slug,
        nameVi: p.name_vi,
        nameEn: p.name_en || p.name_vi,
        subtitleVi: 'Lô rang mới 24h · Ưu đãi độc quyền phiên Đấu Giá',
        subtitleEn: 'Fresh 24h roast · Live Auction exclusive',
        imageKey: p.image_key || 'product_signature_reserve',
        retailPriceVnd: retail,
        startPriceVnd: Math.round((retail * 0.45) / 10000) * 10000,
        bidStepVnd: 10000,
        buyNowPriceVnd: Math.round((retail * 0.85) / 10000) * 10000,
        durationSec: 90,
      },
    ]);
  };

  const saveConfig = async () => {
    setSaving(true);
    try {
      const payload =
        subTab === 'slash'
          ? { slash_deal_products_json: JSON.stringify(slashList) }
          : { live_auction_items_json: JSON.stringify(auctionList) };
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || t('Không thể lưu cấu hình.', 'Could not save settings.'));
        return;
      }
      await refreshBootstrap();
      showToast(
        subTab === 'slash'
          ? t('Đã lưu danh sách sản phẩm Chém Giá Tập Thể!', 'Saved Group Slash product configuration!')
          : t('Đã lưu danh sách sản phẩm Đấu Giá Live!', 'Saved Live Auction lots configuration!')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-[#2C4238] pb-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-[#F1EFEA] flex items-center gap-2">
            {subTab === 'slash' ? (
              <Scissors className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            ) : (
              <Gavel className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            )}
            <span>
              {t(
                'Cấu Hình Sản Phẩm Chém Giá Tập Thể & Đấu Giá Live',
                'Configure Group Slash & Live Auction Products'
              )}
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#F1EFEA]/65 mt-0.5">
            {t(
              'Chọn trực tiếp sản phẩm từ kho ROAR để hiển thị tại trang Chém Giá (/chem-gia-tap-the) và Đấu Giá Live (/dau-gia).',
              'Pick catalog products and customize discounts or starting bids for Group Slash and Live Auction.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0E1612] p-0.5 border border-slate-200 dark:border-[#2C4238]">
            <button
              type="button"
              onClick={() => setSubTab('slash')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                subTab === 'slash'
                  ? 'bg-[#00552B] text-white'
                  : 'text-slate-600 dark:text-[#F1EFEA]/75 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{t(`Chém Giá (${slashList.length})`, `Group Slash (${slashList.length})`)}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('auction')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors ${
                subTab === 'auction'
                  ? 'bg-[#00552B] text-white'
                  : 'text-slate-600 dark:text-[#F1EFEA]/75 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>{t(`Đấu Giá Live (${auctionList.length})`, `Live Auction (${auctionList.length})`)}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              subTab === 'slash'
                ? setSlashList(parseConfiguredSlashProducts(undefined, products))
                : setAuctionList(parseConfiguredAuctionItems(undefined, products))
            }
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#2C4238] text-xs font-medium text-slate-700 dark:text-[#F1EFEA]/80 hover:bg-slate-50 dark:hover:bg-white/5 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Mặc định', 'Reset')}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={saveConfig}
            className="px-3.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? t('Đang lưu...', 'Saving...') : t('Lưu cấu hình', 'Save Changes')}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Configured Items List */}
        <div className="lg:col-span-7 space-y-2.5">
          <p className="text-xs font-bold text-slate-700 dark:text-[#C6A667]">
            {subTab === 'slash'
              ? t('Sản phẩm đang mở Chém Giá Tập Thể', 'Active Group Slash Products')
              : t('Sản phẩm trong Phòng Đấu Giá Live', 'Active Live Auction Lots')}
          </p>

          {subTab === 'slash' ? (
            <div className="space-y-2.5">
              {slashList.map((item, idx) => (
                <div
                  key={`${item.slug}-${idx}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#0E1612] space-y-2.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-white border border-slate-200 dark:border-white/10">
                      <MediaImage imageKey={item.imageKey} alt={item.nameVi} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <input
                        type="text"
                        value={item.nameVi}
                        onChange={(e) =>
                          setSlashList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, nameVi: e.target.value } : row))
                          )
                        }
                        className="w-full text-xs font-bold bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-900 dark:text-[#F1EFEA]"
                      />
                      <input
                        type="text"
                        value={item.variantVi}
                        onChange={(e) =>
                          setSlashList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, variantVi: e.target.value } : row))
                          )
                        }
                        placeholder="Mô tả ngắn quy cách..."
                        className="w-full mt-1 text-[11px] bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-600 dark:text-[#F1EFEA]/75"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSlashList((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 cursor-pointer"
                      title={t('Xóa khỏi Chém Giá', 'Remove')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <label className="space-y-0.5">
                      <span className="text-slate-500 dark:text-[#F1EFEA]/60 block">{t('Giá gốc (₫)', 'Base Price')}</span>
                      <input
                        type="number"
                        step={5000}
                        value={item.basePriceVnd}
                        onChange={(e) =>
                          setSlashList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, basePriceVnd: Number(e.target.value) || 0 } : row))
                          )
                        }
                        className="w-full font-mono bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-900 dark:text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-slate-500 dark:text-[#F1EFEA]/60 block">{t('Chém tối đa (₫)', 'Max Slash')}</span>
                      <input
                        type="number"
                        step={5000}
                        value={item.maxDiscountVnd}
                        onChange={(e) =>
                          setSlashList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, maxDiscountVnd: Number(e.target.value) || 0 } : row))
                          )
                        }
                        className="w-full font-mono bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-[#00552B] dark:text-[#C6A667] font-bold"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-slate-500 dark:text-[#F1EFEA]/60 block">{t('Đơn tối thiểu (₫)', 'Min Order')}</span>
                      <input
                        type="number"
                        step={10000}
                        value={item.minOrderVnd}
                        onChange={(e) =>
                          setSlashList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, minOrderVnd: Number(e.target.value) || 0 } : row))
                          )
                        }
                        className="w-full font-mono bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-900 dark:text-[#F1EFEA]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {auctionList.map((item, idx) => (
                <div
                  key={`${item.slug}-${idx}`}
                  className="p-3 rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#0E1612] space-y-2.5"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-white border border-slate-200 dark:border-white/10">
                      <MediaImage imageKey={item.imageKey} alt={item.nameVi} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <input
                        type="text"
                        value={item.nameVi}
                        onChange={(e) =>
                          setAuctionList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, nameVi: e.target.value } : row))
                          )
                        }
                        className="w-full text-xs font-bold bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-900 dark:text-[#F1EFEA]"
                      />
                      <input
                        type="text"
                        value={item.subtitleVi}
                        onChange={(e) =>
                          setAuctionList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, subtitleVi: e.target.value } : row))
                          )
                        }
                        className="w-full mt-1 text-[11px] bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-600 dark:text-[#F1EFEA]/75"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setAuctionList((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <label className="space-y-0.5">
                      <span className="text-slate-500 dark:text-[#F1EFEA]/60 block">{t('Khởi điểm (₫)', 'Start Bid')}</span>
                      <input
                        type="number"
                        step={10000}
                        value={item.startPriceVnd}
                        onChange={(e) =>
                          setAuctionList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, startPriceVnd: Number(e.target.value) || 0 } : row))
                          )
                        }
                        className="w-full font-mono bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-[#00552B] dark:text-[#C6A667] font-bold"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-slate-500 dark:text-[#F1EFEA]/60 block">{t('Bước giá (₫)', 'Step')}</span>
                      <input
                        type="number"
                        step={5000}
                        value={item.bidStepVnd}
                        onChange={(e) =>
                          setAuctionList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, bidStepVnd: Number(e.target.value) || 5000 } : row))
                          )
                        }
                        className="w-full font-mono bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-900 dark:text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-slate-500 dark:text-[#F1EFEA]/60 block">{t('Mua ngay (₫)', 'Buy Now')}</span>
                      <input
                        type="number"
                        step={10000}
                        value={item.buyNowPriceVnd}
                        onChange={(e) =>
                          setAuctionList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, buyNowPriceVnd: Number(e.target.value) || 0 } : row))
                          )
                        }
                        className="w-full font-mono bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-900 dark:text-[#F1EFEA]"
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className="text-slate-500 dark:text-[#F1EFEA]/60 block">{t('Thời lượng (s)', 'Duration (s)')}</span>
                      <input
                        type="number"
                        step={15}
                        min={30}
                        value={item.durationSec}
                        onChange={(e) =>
                          setAuctionList((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, durationSec: Number(e.target.value) || 90 } : row))
                          )
                        }
                        className="w-full font-mono bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 text-slate-900 dark:text-[#F1EFEA]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Picker from Store Catalog */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#2C4238] bg-slate-50/70 dark:bg-[#0E1612] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-[#F1EFEA]">
              {t('Thêm sản phẩm từ Kho ROAR', 'Add from Store Catalog')}
            </span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('Tìm tên sản phẩm, SKU...', 'Search product name, SKU...')}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] text-slate-900 dark:text-[#F1EFEA]"
            />
          </div>
          <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
            {selectableProducts.map((p) => {
              const alreadyAdded =
                subTab === 'slash'
                  ? slashList.some((x) => x.slug === p.slug)
                  : auctionList.some((x) => x.slug === p.slug);
              return (
                <div
                  key={p.id}
                  className="flex items-center gap-2.5 p-2 rounded-lg bg-white dark:bg-[#16221D] border border-slate-200/80 dark:border-[#2C4238]"
                >
                  <div className="w-9 h-9 rounded overflow-hidden shrink-0 bg-slate-100">
                    <MediaImage imageKey={p.image_key} alt={p.name_vi} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#F1EFEA] truncate">{p.name_vi}</p>
                    <p className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
                      {Number(p.price_vnd || 0).toLocaleString('vi-VN')}₫
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => (subTab === 'slash' ? addProductToSlash(p) : addProductToAuction(p))}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                      alreadyAdded
                        ? 'bg-slate-100 dark:bg-white/10 text-slate-400 cursor-not-allowed'
                        : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                    }`}
                  >
                    <Plus className="w-3 h-3" />
                    <span>{alreadyAdded ? t('Đã chọn', 'Added') : t('Thêm', 'Add')}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
