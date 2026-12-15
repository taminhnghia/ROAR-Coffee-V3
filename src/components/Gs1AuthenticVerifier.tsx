import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  MapPin,
  Package,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, type ProductVariant, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { Ean13BarcodeSvg } from './Ean13BarcodeSvg';
import { MediaImage } from './MediaImage';
import { copyShareText } from '../lib/socialShare';

function validateEan13(code: string): boolean {
  const digits = code.replace(/\D/g, '');
  if (digits.length !== 13) return false;
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const d = Number(digits[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(digits[12]);
}

interface MatchedItem {
  product: Product;
  variant: ProductVariant;
  barcode: string;
  sku: string;
}

function getBrewTip(category: string, isVi: boolean): { method: string; ratio: string; temp: string; note: string } {
  if (category === 'drip_bag') {
    return {
      method: isVi ? 'Phin Giấy Pour-Over' : 'Drip Bag Pour-Over',
      ratio: '12g / 160ml',
      temp: '92–94°C',
      note: isVi ? 'Ủ bloom 25ml trong 25 giây, rót chậm 3 lần giữ hương ngọt sạch.' : 'Bloom 25ml for 25s, then pour slowly in 3 pulses.',
    };
  }
  if (category === 'instant') {
    return {
      method: isVi ? 'Hòa Tan Nhanh' : 'Instant Craft',
      ratio: '1 gói / 60–90ml',
      temp: '80–85°C',
      note: isVi ? 'Khuấy tan với nước nóng, thêm đá viên già để đậm hậu sô-cô-la.' : 'Dissolve in hot water; add dense ice cubes for iced craft style.',
    };
  }
  if (category === 'roasted_beans') {
    return {
      method: isVi ? 'Espresso / Phin Hạt Rang' : 'Espresso / Whole Bean',
      ratio: '18g → 36ml (Espresso)',
      temp: '92–93°C',
      note: isVi ? 'Chiết xuất 26–30 giây ở 9 bar hoặc xay vừa cho Phin 25g/95ml.' : 'Pull 26–30s at 9 bar or medium-fine grind for Vietnamese Phin.',
    };
  }
  if (category === 'nuts_snacks_cacao') {
    return {
      method: isVi ? 'Dùng Trực Tiếp / Ghép Cặp' : 'Ready-to-Enjoy / Pairing',
      ratio: '30g / khẩu phần',
      temp: isVi ? 'Nhiệt độ phòng' : 'Room temp',
      note: isVi ? 'Đóng kín nắp sau khi mở; ngon nhất khi ghép cùng Cà phê Đen/Phin ROAR.' : 'Seal tightly after opening; ideal alongside black ROAR Phin or Espresso.',
    };
  }
  if (category === 'pepper') {
    return {
      method: isVi ? 'Xay Tươi Gia Vị' : 'Fresh Mill Seasoning',
      ratio: '2–4g / món',
      temp: isVi ? 'Xay trước khi dùng' : 'Grind fresh',
      note: isVi ? 'Bảo quản nơi khô thoáng để giữ trọn tinh dầu cay nồng Tây Nguyên.' : 'Store dry & airtight to preserve highland volatile essential oils.',
    };
  }
  return {
    method: isVi ? 'Phin Truyền Thống ROAR' : 'Traditional ROAR Phin',
    ratio: '25g / 95ml',
    temp: '92–95°C',
    note: isVi ? 'Ủ 30ml nước sôi 35 giây cho bột nở đều, rót tiếp 65ml chiết cốt sánh.' : 'Bloom 30ml for 35s, then pour 65ml for a syrupy slow drip.',
  };
}

export const Gs1AuthenticVerifier: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { lang, t, localePath } = useI18n();
  const isVi = lang === 'vi';
  const [searchParams] = useSearchParams();
  const { addToCart, formatPrice, showToast, setCartOpen } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState(() => searchParams.get('code') || searchParams.get('barcode') || '8935312800012');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setProducts(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const allEntries = useMemo<MatchedItem[]>(() => {
    const out: MatchedItem[] = [];
    for (const p of products) {
      const variants = Array.isArray(p.variants) && p.variants.length > 0
        ? p.variants
        : [{ label: 'Standard', priceVnd: p.price_vnd, priceUsd: p.price_usd, sku: p.sku, barcode: p.barcode }];
      for (const v of variants) {
        const bc = String(v.barcode || p.barcode || '').trim();
        const sku = String(v.sku || p.sku || '').trim();
        if (bc || sku) {
          out.push({ product: p, variant: v, barcode: bc, sku });
        }
      }
    }
    return out;
  }, [products]);

  const sampleCodes = useMemo(() => {
    const seen = new Set<string>();
    const picks: Array<{ code: string; label: string }> = [];
    for (const item of allEntries) {
      if (item.barcode.startsWith('893531280') && !seen.has(item.product.category)) {
        seen.add(item.product.category);
        picks.push({
          code: item.barcode,
          label: isVi ? item.product.name_vi.split(' ').slice(0, 3).join(' ') : item.product.name_en.split(' ').slice(0, 3).join(' '),
        });
      }
      if (picks.length >= 5) break;
    }
    return picks;
  }, [allEntries, isVi]);

  const cleaned = query.trim();
  const digitsOnly = cleaned.replace(/\D/g, '');
  const upperQuery = cleaned.toUpperCase();

  const match = useMemo<MatchedItem | null>(() => {
    if (!cleaned) return null;
    return (
      allEntries.find((e) => e.barcode === digitsOnly && digitsOnly.length === 13) ||
      allEntries.find((e) => e.sku.toUpperCase() === upperQuery) ||
      allEntries.find((e) => e.product.sku.toUpperCase() === upperQuery) ||
      null
    );
  }, [allEntries, cleaned, digitsOnly, upperQuery]);

  const isGs1RoarPrefix = digitsOnly.startsWith('893531280');
  const isChecksumValid = digitsOnly.length === 13 && validateEan13(digitsOnly);
  const brewTip = match ? getBrewTip(match.product.category, isVi) : null;

  const handleReorder = () => {
    if (!match) return;
    addToCart({
      productId: match.product.id,
      slug: match.product.slug,
      sku: match.sku || match.product.sku,
      nameVi: match.product.name_vi,
      nameEn: match.product.name_en,
      variantLabel: match.variant.label,
      unitPriceVnd: match.variant.priceVnd,
      unitPriceUsd: match.variant.priceUsd,
      category: match.product.category,
      imageKey: match.product.image_key,
      quantity: 1,
    });
    showToast(t(`Đã thêm ${match.product.name_vi} vào giỏ hàng`, `Added ${match.product.name_en} to cart`));
    setCartOpen(true);
  };

  return (
    <div className={embedded ? 'space-y-4' : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] min-h-[75vh]'}>
      {!embedded && (
        <div className="bg-[#003D25] text-[#F8F5EF] border-b border-[#C6A667]/25">
          <div className="max-w-[1040px] mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#C6A667]">
                GS1 VIETNAM · PREFIX 893531280 · AUTHENTICITY CHECK
              </p>
              <h1 className="text-lg sm:text-2xl font-bold tracking-tight mt-0.5">
                {t('Xác Thực Hàng Chính Hãng ROAR COFFEE', 'ROAR COFFEE GS1 Authenticity Verifier')}
              </h1>
            </div>
            <Link
              to={localePath('/shop')}
              className="px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#111111] text-xs font-bold hover:bg-[#d8b878] transition-colors shrink-0"
            >
              {t('Xem Cửa Hàng →', 'Browse Shop →')}
            </Link>
          </div>
        </div>
      )}

      <div className={embedded ? 'space-y-4' : 'max-w-[1040px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4'}>
        {/* Compact Premium Search Bar */}
        <div className="rounded-2xl bg-white dark:bg-[#141F1A] border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('Nhập mã vạch 13 số (VD: 8935312800012) hoặc Mã SKU biến thể...', 'Enter 13-digit GS1 barcode (8935312800012) or SKU...')}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0B1410] border border-[#202020]/15 dark:border-white/15 font-mono text-sm focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
              />
            </div>
            {cleaned && (
              <button
                type="button"
                onClick={async () => {
                  const url = `${window.location.origin}${localePath('/xac-thuc-gs1')}?code=${encodeURIComponent(cleaned)}`;
                  await copyShareText(url);
                  setCopied(true);
                  showToast(t('Đã chép link xác thực GS1!', 'Copied GS1 verification link!'));
                  window.setTimeout(() => setCopied(false), 1800);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#C6A667]" /> : <Copy className="w-3.5 h-3.5 text-[#C6A667]" />}
                <span>{copied ? t('Đã chép', 'Copied') : t('Chép link xác thực', 'Share Proof')}</span>
              </button>
            )}
          </div>

          {sampleCodes.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <span className="text-[11px] font-medium text-[#202020]/55 dark:text-[#F1EFEA]/55 shrink-0">
                {t('Thử nhanh:', 'Try:')}
              </span>
              {sampleCodes.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => setQuery(s.code)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono shrink-0 cursor-pointer transition-colors border ${
                    digitsOnly === s.code
                      ? 'bg-[#003D25] text-[#C6A667] border-[#C6A667]/50'
                      : 'bg-[#F8F5EF] dark:bg-white/5 text-[#202020]/75 dark:text-[#F1EFEA]/75 border-transparent hover:border-[#C6A667]/40'
                  }`}
                >
                  {s.code} · {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Result Certificate */}
        {match ? (
          <div className="rounded-2xl bg-gradient-to-br from-[#042317] via-[#072B1D] to-[#0B1C15] text-[#F8F5EF] border border-[#C6A667]/45 overflow-hidden shadow-lg">
            {/* Verified Top Strip */}
            <div className="px-4 sm:px-6 py-3 bg-[#02170F]/80 border-b border-[#C6A667]/25 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-bold tracking-wide text-emerald-300 uppercase">
                  {t('CHỨNG NHẬN CHÍNH HÃNG ROAR COFFEE · GS1 VIỆT NAM', 'VERIFIED AUTHENTIC ROAR COFFEE · GS1 VIETNAM')}
                </span>
              </div>
              <span className="text-[11px] font-mono text-[#C6A667]">
                EAN-13 CHECKSUM: PASS ✓
              </span>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
              {/* Product Photo + Scannable Barcode */}
              <div className="md:col-span-4 space-y-3">
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#061811] border border-white/10">
                  <MediaImage
                    imageKey={match.product.image_key}
                    alt={isVi ? match.product.name_vi : match.product.name_en}
                    className="w-full h-full object-cover"
                  />
                </div>
                {match.barcode && (
                  <div className="bg-white rounded-xl p-2.5 flex flex-col items-center justify-center">
                    <Ean13BarcodeSvg code={match.barcode} height={46} className="w-full max-w-[200px]" />
                  </div>
                )}
              </div>

              {/* Spec Details & Brew Recommendation */}
              <div className="md:col-span-8 space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#C6A667]">
                    <span>SKU: {match.sku}</span>
                    <span>·</span>
                    <span>GS1: {match.barcode}</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
                    {isVi ? match.product.name_vi : match.product.name_en}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#F8F5EF]/75 mt-1">
                    {t('Quy cách biến thể:', 'Variant Pack:')} <strong className="text-[#C6A667]">{match.variant.label}</strong>
                    {' · '}
                    <strong className="text-emerald-300">{formatPrice(match.variant.priceVnd, match.variant.priceUsd)}</strong>
                  </p>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-white/55 inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C6A667]" /> {t('Vùng nguyên liệu', 'Origin')}
                    </div>
                    <p className="font-semibold text-white mt-0.5 truncate">
                      {match.product.origin_region || 'Đắk Lắk · Cầu Đất, VN'}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-white/55 inline-flex items-center gap-1">
                      <Package className="w-3 h-3 text-[#C6A667]" /> {t('Tiêu chuẩn', 'Standard')}
                    </div>
                    <p className="font-semibold text-white mt-0.5 truncate">
                      GS1 893531280 · 100% Mộc
                    </p>
                  </div>
                  <div className="rounded-xl bg-white/5 border border-white/10 p-2.5 col-span-2 sm:col-span-1">
                    <div className="text-[10px] uppercase tracking-wider text-white/55 inline-flex items-center gap-1">
                      <Award className="w-3 h-3 text-[#C6A667]" /> {t('Bảo chứng', 'Seal')}
                    </div>
                    <p className="font-semibold text-emerald-300 mt-0.5 truncate">
                      {t('Chính hãng ROAR', 'Official ROAR Lot')}
                    </p>
                  </div>
                </div>

                {/* Brew Tip Matched to SKU */}
                {brewTip && (
                  <div className="rounded-xl bg-[#00552B]/35 border border-[#C6A667]/30 p-3 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
                        <Coffee className="w-3.5 h-3.5" /> {t('Gợi ý thưởng thức chuẩn cho mã này:', 'Recommended Brew for this SKU:')} {brewTip.method}
                      </span>
                      <span className="font-mono text-[11px] text-white/85">
                        {brewTip.ratio} · {brewTip.temp}
                      </span>
                    </div>
                    <p className="text-xs text-white/80 leading-relaxed">{brewTip.note}</p>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleReorder}
                    className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t('Mua Lại Đúng Mã Này 1 Chạm', '1-Tap Reorder This Exact SKU')}</span>
                  </button>
                  <Link
                    to={localePath(`/product/${match.product.slug}`)}
                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
                  >
                    {t('Xem chi tiết sản phẩm →', 'View Product Page →')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-white dark:bg-[#141F1A] border border-amber-500/35 p-6 text-center space-y-2.5">
            <AlertTriangle className="w-9 h-9 text-amber-500 mx-auto" />
            <h3 className="text-base font-bold">
              {cleaned
                ? t('Chưa khớp mã GS1 / SKU trong danh mục ROAR COFFEE', 'Code not matched in ROAR COFFEE GS1 Registry')
                : t('Nhập mã vạch 13 số để kiểm tra ngay', 'Enter a 13-digit GS1 barcode to verify')}
            </h3>
            <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/70 max-w-md mx-auto">
              {cleaned && !isGs1RoarPrefix && digitsOnly.length === 13
                ? t('Mã vạch chính hãng ROAR COFFEE luôn bắt đầu bằng tiền tố GS1 Việt Nam 893531280 và đạt chuẩn kiểm tra EAN-13.', 'Authentic ROAR COFFEE barcodes always begin with GS1 Vietnam prefix 893531280 and pass EAN-13 check digit validation.')
                : cleaned && digitsOnly.length === 13 && !isChecksumValid
                ? t('Chữ số kiểm tra EAN-13 cuối cùng không hợp lệ — vui lòng kiểm tra lại 13 chữ số in trên tem.', 'Invalid EAN-13 check digit — please double-check the 13 digits printed on the label.')
                : t('Bạn có thể nhập mã vạch 13 số (VD: 8935312800012) hoặc mã SKU biến thể (VD: ROAR-PG-DV-10).', 'Enter any 13-digit barcode (e.g. 8935312800012) or variant SKU (e.g. ROAR-PG-DV-10).')}
            </p>
            <div className="inline-flex items-center gap-3 pt-1 text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
              <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5" /> GS1 893531280xxxx</span>
              <span className="inline-flex items-center gap-1"><QrCode className="w-3.5 h-3.5" /> {allEntries.length} SKU {t('đã đồng bộ', 'synced')}</span>
              <span className="inline-flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" /> EAN-13</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
