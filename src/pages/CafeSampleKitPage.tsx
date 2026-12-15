import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Download,
  FileText,
  Printer,
  Send,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { Product } from '../context/StoreContext';
import { MediaImage } from '../components/MediaImage';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { formatVndNumber } from '../lib/currencyFormat';
import { productHasCategory } from '../lib/productCategories';
import { trackStorefrontEvent } from '../components/TrackingPixelsManager';

const formatVnd = (n: number) => `${formatVndNumber(Math.round(n || 0))} ₫`;

type CafeModelKey = 'espresso' | 'phin' | 'specialty' | 'office';
type FlavorKey = 'bold' | 'balanced' | 'aromatic';

interface RecommendedSku {
  product: Product;
  kgBasePrice: number;
  kgTierPrice: number;
  costPerCup: number;
  noteVi: string;
  noteEn: string;
}

const CAFE_MODELS: Array<{
  key: CafeModelKey;
  titleVi: string;
  titleEn: string;
  subVi: string;
  subEn: string;
  gramsPerCup: number;
}> = [
  {
    key: 'espresso',
    titleVi: 'Quán Pha Máy Espresso',
    titleEn: 'Espresso Machine Café',
    subVi: '18g / double shot · Ổn định chiết xuất suốt 12 giờ bán hàng',
    subEn: '18g / double shot · Consistent 9-bar extraction all day',
    gramsPerCup: 18,
  },
  {
    key: 'phin',
    titleVi: 'Quán Phin & Cà Phê Sữa Đá',
    titleEn: 'Vietnamese Phin & Milk Coffee',
    subVi: '25g / phin · Dày vị, quyện sữa đặc, không cháy khét',
    subEn: '25g / phin · Rich body tailored for iced milk coffee',
    gramsPerCup: 25,
  },
  {
    key: 'specialty',
    titleVi: 'Specialty · Pour-Over · Cold Brew',
    titleEn: 'Specialty · Pour-Over · Cold Brew',
    subVi: '16g / ly · Hương hoa quả chín Cầu Đất & Honey cao nguyên',
    subEn: '16g / cup · Cau Dat floral aromatics & highland Honey lots',
    gramsPerCup: 16,
  },
  {
    key: 'office',
    titleVi: 'Văn phòng · Nhà hàng · Khách sạn',
    titleEn: 'Office · Restaurant · HORECA',
    subVi: '15g / ly máy tự động · Hương thơm thanh lịch, dễ uống số đông',
    subEn: '15g / super-automatic cup · Smooth crowd-pleasing balance',
    gramsPerCup: 15,
  },
];

const FLAVOR_PROFILES: Array<{
  key: FlavorKey;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
}> = [
  {
    key: 'bold',
    labelVi: 'Đậm vị · Dày Crema',
    labelEn: 'Bold · Heavy Crema',
    descVi: 'Robusta sàng 18 chủ đạo, sô-cô-la đen, hậu ngọt sâu',
    descEn: 'S18 Robusta forward, dark chocolate, lasting sweet finish',
  },
  {
    key: 'balanced',
    labelVi: 'Cân bằng · Hài hòa',
    labelEn: 'Balanced · Versatile',
    descVi: 'Phối trộn Robusta & Arabica, hoàn hảo cho cả đen đá & Latte',
    descEn: 'Signature Robusta-Arabica harmony for black & milk drinks',
  },
  {
    key: 'aromatic',
    labelVi: 'Thơm thanh · Cao cấp',
    labelEn: 'Aromatic · Bright',
    descVi: 'Arabica Cầu Đất 1.500m ưu thế, hương hoa quả & caramel nhẹ',
    descEn: '1,500m Cau Dat Arabica forward, fruit & caramel elegance',
  },
];

const TIER_THRESHOLDS = [
  { minKg: 1, maxKg: 9, label: '1 – 9 kg', discount: 0 },
  { minKg: 10, maxKg: 29, label: '10 – 29 kg', discount: 0.08 },
  { minKg: 30, maxKg: 49, label: '30 – 49 kg', discount: 0.14 },
  { minKg: 50, maxKg: 99, label: '50 – 99 kg', discount: 0.19 },
  { minKg: 100, maxKg: 9999, label: '≥ 100 kg', discount: 0.24 },
];

function computePerKgPrice(product: Product, monthlyKg: number): { baseKg: number; tierKg: number } {
  const tiers = Array.isArray(product.pricing_tiers) ? product.pricing_tiers : [];
  if (tiers.length > 0) {
    const sorted = [...tiers].sort((a, b) => Number(a.minKg || 0) - Number(b.minKg || 0));
    const baseKg = Number(sorted[0]?.priceVnd || product.price_vnd || 280000);
    let matched = baseKg;
    for (const tier of sorted) {
      if (monthlyKg >= Number(tier.minKg || 0)) {
        matched = Number(tier.priceVnd || matched);
      }
    }
    return { baseKg, tierKg: matched };
  }

  // Normalize 250g/500g retail bag price to 1kg wholesale benchmark when pricing_tiers aren't attached
  const nameLower = `${product.name_vi} ${product.slug}`.toLowerCase();
  let multiplier = 1;
  if (nameLower.includes('250g')) multiplier = 3.2;
  else if (nameLower.includes('500g')) multiplier = 1.85;
  else if (product.price_vnd > 0 && product.price_vnd < 160000) multiplier = 2.6;

  const baseKg = Math.round(((product.price_vnd || 260000) * multiplier) / 1000) * 1000;
  const tier =
    TIER_THRESHOLDS.find((t) => monthlyKg >= t.minKg && monthlyKg <= t.maxKg) || TIER_THRESHOLDS[0];
  const tierKg = Math.round((baseKg * (1 - tier.discount)) / 1000) * 1000;
  return { baseKg, tierKg };
}

function scoreProductForProfile(product: Product, model: CafeModelKey, flavor: FlavorKey): number {
  const text = `${product.slug} ${product.name_vi} ${product.name_en || ''} ${product.coffee_type || ''}`.toLowerCase();
  let score = 0;

  if (productHasCategory(product, 'roasted_beans')) score += 25;
  else if (productHasCategory(product, 'roasted')) score += 16;
  else return -100;

  if (model === 'espresso') {
    if (text.includes('espresso')) score += 32;
    if (text.includes('gold')) score += 12;
    if (text.includes('crema') || text.includes('blend')) score += 10;
  } else if (model === 'phin') {
    if (text.includes('phin') || text.includes('gu') || text.includes('truyền thống')) score += 30;
    if (text.includes('robusta') || text.includes('culi')) score += 20;
  } else if (model === 'specialty') {
    if (text.includes('arabica') || text.includes('cầu đất') || text.includes('cau-dat')) score += 32;
    if (text.includes('honey') || text.includes('washed') || text.includes('natural')) score += 16;
  } else if (model === 'office') {
    if (text.includes('espresso') || text.includes('blend') || text.includes('arabica')) score += 22;
  }

  if (flavor === 'bold') {
    if (text.includes('robusta') || text.includes('culi') || text.includes('đậm')) score += 22;
  } else if (flavor === 'balanced') {
    if (text.includes('espresso') || text.includes('gold') || text.includes('blend')) score += 22;
  } else if (flavor === 'aromatic') {
    if (text.includes('arabica') || text.includes('cầu đất') || text.includes('gold')) score += 24;
  }

  if (product.featured) score += 6;
  return score;
}

export function CafeSampleKitPage() {
  const { lang, t, localePath } = useI18n();
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [cafeModel, setCafeModel] = useState<CafeModelKey>('espresso');
  const [flavor, setFlavor] = useState<FlavorKey>('balanced');
  const [cupsPerDay, setCupsPerDay] = useState<number>(120);
  const [excludedSlugs, setExcludedSlugs] = useState<Record<string, boolean>>({});

  // Lead form
  const [cafeName, setCafeName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showQuoteModal, setShowQuoteModal] = useState(false);

  useEffect(() => {
    let active = true;
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => {
        if (active) setProducts((list || []).filter((p) => p.status !== 'draft'));
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const currentModelMeta = useMemo(
    () => CAFE_MODELS.find((m) => m.key === cafeModel) || CAFE_MODELS[0],
    [cafeModel]
  );

  const monthlyKg = useMemo(() => {
    const raw = (cupsPerDay * currentModelMeta.gramsPerCup * 30) / 1000;
    return Math.max(10, Math.round(raw / 5) * 5);
  }, [cupsPerDay, currentModelMeta]);

  const activeTier = useMemo(
    () =>
      TIER_THRESHOLDS.find((tier) => monthlyKg >= tier.minKg && monthlyKg <= tier.maxKg) ||
      TIER_THRESHOLDS[1],
    [monthlyKg]
  );

  const recommendations = useMemo<RecommendedSku[]>(() => {
    const eligible = products
      .map((p) => ({ product: p, score: scoreProductForProfile(p, cafeModel, flavor) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    return eligible.map(({ product }, idx) => {
      const { baseKg, tierKg } = computePerKgPrice(product, monthlyKg);
      const costPerCup = Math.round((tierKg / 1000) * currentModelMeta.gramsPerCup);
      const roleNotes = [
        {
          vi: 'Khuyên dùng làm dòng chủ lực (House Blend) của quán',
          en: 'Recommended primary house blend for daily service',
        },
        {
          vi: 'Phương án tối ưu biên lợi nhuận & độ dày vị sữa',
          en: 'Optimized margin & body for iced milk coffee menu',
        },
        {
          vi: 'Dòng nâng cấp trải nghiệm khách yêu hương thơm thanh',
          en: 'Premium upgrade option for aromatic & specialty drinkers',
        },
      ];
      return {
        product,
        kgBasePrice: baseKg,
        kgTierPrice: tierKg,
        costPerCup,
        noteVi: roleNotes[idx]?.vi || roleNotes[0].vi,
        noteEn: roleNotes[idx]?.en || roleNotes[0].en,
      };
    });
  }, [products, cafeModel, flavor, monthlyKg, currentModelMeta]);

  const selectedRecs = useMemo(
    () => recommendations.filter((r) => !excludedSlugs[r.product.slug]),
    [recommendations, excludedSlugs]
  );

  const toggleSku = (slug: string) => {
    setExcludedSlugs((prev) => ({ ...prev, [slug]: !prev[slug] }));
  };

  const quoteCode = useMemo(() => {
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
      now.getDate()
    ).padStart(2, '0')}`;
    return `ROAR-B2B-${ymd}-${monthlyKg}KG`;
  }, [monthlyKg]);

  const handleSubmitSampleKit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!contactName.trim() || !phone.trim() || !email.trim()) {
      setSubmitError(
        t(
          'Vui lòng nhập đầy đủ Họ tên, Số điện thoại/Zalo và Email nhận báo giá.',
          'Please enter your name, phone/Zalo, and email.'
        )
      );
      return;
    }

    const chosenSkus = (selectedRecs.length > 0 ? selectedRecs : recommendations)
      .map((r) => `${r.product.name_vi} (${r.product.sku || r.product.slug})`)
      .join(', ');

    setSubmitting(true);
    try {
      const res = await fetch('/api/b2b/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryType: 'sample_request',
          companyName: cafeName.trim() || `${contactName.trim()} Café`,
          contactName: contactName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          country: city.trim() || 'Vietnam',
          businessType: `${currentModelMeta.titleVi} · ${flavor}`,
          productSku: chosenSkus,
          packagingOption: 'Bộ 3 Mẫu Thử 200g (Hạt rang / Xay theo yêu cầu)',
          estimatedVolume: `~${monthlyKg} kg/tháng (${cupsPerDay} ly/ngày)`,
          message:
            notes.trim() ||
            `Đăng ký nhận Bộ Mẫu Thử Quán Café (${quoteCode}) cho mô hình ${currentModelMeta.titleVi}, sản lượng ~${monthlyKg} kg/tháng.`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(
          data.error || t('Không thể gửi yêu cầu lúc này. Vui lòng thử lại.', 'Unable to submit request.')
        );
        return;
      }
      setSubmittedRef(quoteCode);
      trackStorefrontEvent('generate_lead', {
        lead_type: 'cafe_sample_kit',
        cafe_model: cafeModel,
        monthly_kg: monthlyKg,
      });
    } catch {
      setSubmitError(t('Lỗi kết nối máy chủ. Vui lòng thử lại.', 'Network error. Please retry.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadHtmlQuote = () => {
    const activeList = selectedRecs.length > 0 ? selectedRecs : recommendations;
    const todayStr = new Date().toLocaleDateString('vi-VN');
    const rowsHtml = activeList
      .map(
        (r, i) => `
        <tr>
          <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;">${i + 1}</td>
          <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;">
            <strong>${r.product.name_vi}</strong><br/>
            <span style="font-size:12px;color:#64748b;">SKU: ${r.product.sku || r.product.slug} · ${r.noteVi}</span>
          </td>
          <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">${r.kgBasePrice.toLocaleString('vi-VN')} ₫/kg</td>
          <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;text-align:right;font-weight:700;color:#005B45;">${r.kgTierPrice.toLocaleString('vi-VN')} ₫/kg</td>
          <td style="padding:12px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">~${r.costPerCup.toLocaleString('vi-VN')} ₫/ly</td>
        </tr>`
      )
      .join('');

    const htmlDoc = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>Báo Giá Cà Phê Sỉ ROAR COFFEE — ${quoteCode}</title>
</head>
<body style="font-family:Georgia,'Times New Roman',serif;color:#111827;max-width:820px;margin:32px auto;padding:24px;line-height:1.6;">
  <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #005B45;padding-bottom:16px;">
    <div>
      <div style="font-size:11px;letter-spacing:0.2em;color:#005B45;text-transform:uppercase;font-family:sans-serif;font-weight:700;">ROAR COFFEE® VIETNAM · B2B ROASTERY</div>
      <h1 style="margin:6px 0 0;font-size:26px;">BẢNG BÁO GIÁ HẠT RANG SỈ &amp; MẪU THỬ</h1>
    </div>
    <div style="text-align:right;font-family:sans-serif;font-size:12px;color:#475569;">
      <div>Mã báo giá: <strong>${quoteCode}</strong></div>
      <div>Ngày lập: ${todayStr}</div>
      <div>Hiệu lực: 14 ngày</div>
    </div>
  </div>
  <div style="margin:20px 0;font-family:sans-serif;font-size:13px;display:grid;grid-template-columns:1fr 1fr;gap:12px;background:#f8fafc;padding:14px;border:1px solid #e2e8f0;">
    <div><strong>Khách hàng / Quán:</strong> ${cafeName || contactName || 'Đối tác Quán Café'}</div>
    <div><strong>Mô hình vận hành:</strong> ${currentModelMeta.titleVi}</div>
    <div><strong>Điện thoại / Zalo:</strong> ${phone || 'Đang cập nhật'}</div>
    <div><strong>Sản lượng dự kiến:</strong> ${cupsPerDay} ly/ngày (~${monthlyKg} kg/tháng · Mốc ${activeTier.label})</div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-family:sans-serif;font-size:13px;margin-top:16px;">
    <thead>
      <tr style="background:#005B45;color:#ffffff;">
        <th style="padding:10px;text-align:left;">#</th>
        <th style="padding:10px;text-align:left;">Dòng Cà Phê Đề Xuất</th>
        <th style="padding:10px;text-align:right;">Giá niêm yết 1kg</th>
        <th style="padding:10px;text-align:right;">Giá sỉ (${activeTier.label})</th>
        <th style="padding:10px;text-align:right;">Giá vốn / ly (${currentModelMeta.gramsPerCup}g)</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="margin-top:24px;font-family:sans-serif;font-size:12px;color:#475569;border-top:1px solid #e2e8f0;padding-top:14px;">
    <p><strong>Chính sách đối tác ROAR COFFEE®:</strong> Tặng bộ 3 mẫu thử 200g rang mới trong 48h · Miễn phí giao hàng đơn sỉ từ 10kg · Xuất hóa đơn VAT đầy đủ · Hỗ trợ chuẩn hóa công thức chiết xuất Barista.</p>
    <p><strong>Liên hệ Xưởng Rang:</strong> Hotline / Zalo 0904 313 192 · Email: hello@roarcoffee.vn · Website: https://www.roarcoffee.vn</p>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${quoteCode}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#0D1512] text-[#17211C] dark:text-[#EEF2EF]">
      {/* 1. Quiet Editorial Hero */}
      <section className="border-b border-[#E5DFD5] dark:border-[#1E2E27]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <div className="max-w-3xl">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
              {t('ROAR B2B · Xưởng Rang Tây Nguyên', 'ROAR B2B · Highland Roastery')}
            </p>
            <h1 className="mt-4 font-serif text-3xl sm:text-5xl leading-[1.12] tracking-tight text-[#121A16] dark:text-[#F5F7F5] [text-wrap:balance]">
              {t(
                'Nhận Bộ Mẫu Thử Quán Café & Báo Giá Sỉ Trong 60 Giây.',
                'Request Your Café Sample Kit & Instant Wholesale Quote.'
              )}
            </h1>
            <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#4C5B54] dark:text-[#A4B3AC] max-w-2xl">
              {t(
                'Chọn mô hình quán và sản lượng mỗi ngày. Hệ thống tự đề xuất 3 dòng hạt S18 rang mộc phù hợp nhất kèm giá vốn trên từng ly và bảng báo giá chính thức có thể in ngay.',
                'Select your café setup and daily cup volume. Receive 3 curated S18 highland roasts with real cost-per-cup math and a ready-to-print wholesale quotation.'
              )}
            </p>
          </div>

          <div className="mt-10 pt-8 border-t border-[#E5DFD5] dark:border-[#1E2E27] grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <div className="font-serif text-2xl sm:text-3xl text-[#121A16] dark:text-[#F5F7F5] tabular-nums">
                3 × 200g
              </div>
              <div className="mt-1 text-xs text-[#5A6A62] dark:text-[#8E9F97]">
                {t('Bộ mẫu thử rang mới trong 48h', 'Freshly roasted 48h sample kit')}
              </div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl text-[#121A16] dark:text-[#F5F7F5] tabular-nums">
                5 {t('mức sỉ', 'tiers')}
              </div>
              <div className="mt-1 text-xs text-[#5A6A62] dark:text-[#8E9F97]">
                {t('Chiết khấu minh bạch từ 10kg–100kg+', 'Transparent volume tiers 10kg–100kg+')}
              </div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl text-[#121A16] dark:text-[#F5F7F5] tabular-nums">
                100%
              </div>
              <div className="mt-1 text-xs text-[#5A6A62] dark:text-[#8E9F97]">
                {t('Rang mộc thuần khiết, chuẩn COA & VAT', 'Pure drum roast, COA & VAT invoice')}
              </div>
            </div>
            <div>
              <div className="font-serif text-2xl sm:text-3xl text-[#121A16] dark:text-[#F5F7F5] tabular-nums">
                60 {t('giây', 'sec')}
              </div>
              <div className="mt-1 text-xs text-[#5A6A62] dark:text-[#8E9F97]">
                {t('Xuất báo giá B2B chính thức ngay lập tức', 'Instant printable B2B quotation')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Two-Column Configurator & Live Wholesale Recommendation */}
      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left: Café Profile */}
          <div className="lg:col-span-5 space-y-9">
            {/* Step 1: Model */}
            <div>
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="font-serif text-xl text-[#121A16] dark:text-[#F5F7F5]">
                  {t('01. Mô hình vận hành quán', '01. Café Service Model')}
                </h2>
              </div>
              <div className="space-y-2.5">
                {CAFE_MODELS.map((m) => {
                  const active = cafeModel === m.key;
                  return (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setCafeModel(m.key)}
                      className={`w-full text-left p-4 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#FFFFFF] dark:bg-[#15221C] border-[#005B45] dark:border-[#6EE7B7]'
                          : 'bg-transparent border-[#E5DFD5] dark:border-[#1E2E27] hover:border-[#B6C5BC] dark:hover:border-[#344F43]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#121A16] dark:text-[#F5F7F5]">
                          {lang === 'en' ? m.titleEn : m.titleVi}
                        </span>
                        <span className="text-xs tabular-nums text-[#005B45] dark:text-[#6EE7B7]">
                          {m.gramsPerCup}g / {t('ly', 'cup')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#5A6A62] dark:text-[#96A69E]">
                        {lang === 'en' ? m.subEn : m.subVi}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Volume */}
            <div className="pt-6 border-t border-[#E5DFD5] dark:border-[#1E2E27]">
              <div className="flex items-baseline justify-between">
                <h2 className="font-serif text-xl text-[#121A16] dark:text-[#F5F7F5]">
                  {t('02. Sản lượng mỗi ngày', '02. Daily Cup Volume')}
                </h2>
                <span className="font-serif text-2xl text-[#005B45] dark:text-[#6EE7B7] tabular-nums">
                  {cupsPerDay} {t('ly/ngày', 'cups/day')}
                </span>
              </div>

              <input
                type="range"
                min={30}
                max={500}
                step={10}
                value={cupsPerDay}
                onChange={(e) => setCupsPerDay(Number(e.target.value))}
                className="w-full mt-4 accent-[#005B45] cursor-pointer"
                aria-label={t('Sản lượng ly mỗi ngày', 'Daily cups volume')}
              />

              <div className="mt-2 flex justify-between text-[11px] text-[#6B7A72] dark:text-[#8E9F97] tabular-nums">
                <span>30 {t('ly', 'cups')}</span>
                <span>150 {t('ly', 'cups')}</span>
                <span>300 {t('ly', 'cups')}</span>
                <span>500 {t('ly', 'cups')}</span>
              </div>

              <div className="mt-4 p-4 rounded-xl bg-[#F3EFE8] dark:bg-[#131E19] border border-[#E5DFD5] dark:border-[#1E2E27] flex items-center justify-between text-xs">
                <div>
                  <div className="text-[#5A6A62] dark:text-[#96A69E]">
                    {t('Nhu cầu ước tính / tháng', 'Estimated Monthly Need')}
                  </div>
                  <div className="mt-0.5 text-base font-semibold text-[#121A16] dark:text-[#F5F7F5] tabular-nums">
                    ~{monthlyKg} kg / {t('tháng', 'month')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[#5A6A62] dark:text-[#96A69E]">
                    {t('Mốc giá sỉ áp dụng', 'Active Wholesale Tier')}
                  </div>
                  <div className="mt-0.5 text-base font-semibold text-[#005B45] dark:text-[#6EE7B7] tabular-nums">
                    {activeTier.label}
                  </div>
                </div>
              </div>
            </div>

            {/* Step 3: Flavor */}
            <div className="pt-6 border-t border-[#E5DFD5] dark:border-[#1E2E27]">
              <h2 className="font-serif text-xl text-[#121A16] dark:text-[#F5F7F5] mb-3">
                {t('03. Gu thưởng thức chủ đạo', '03. Preferred Flavor Profile')}
              </h2>
              <div className="grid grid-cols-1 gap-2.5">
                {FLAVOR_PROFILES.map((f) => {
                  const active = flavor === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFlavor(f.key)}
                      className={`text-left p-4 rounded-xl border transition-colors ${
                        active
                          ? 'bg-[#FFFFFF] dark:bg-[#15221C] border-[#005B45] dark:border-[#6EE7B7]'
                          : 'bg-transparent border-[#E5DFD5] dark:border-[#1E2E27] hover:border-[#B6C5BC] dark:hover:border-[#344F43]'
                      }`}
                    >
                      <div className="font-semibold text-sm text-[#121A16] dark:text-[#F5F7F5]">
                        {lang === 'en' ? f.labelEn : f.labelVi}
                      </div>
                      <p className="mt-1 text-xs text-[#5A6A62] dark:text-[#96A69E]">
                        {lang === 'en' ? f.descEn : f.descVi}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Recommended 3-SKU Tasting Kit + Lead Form */}
          <div className="lg:col-span-7 space-y-8">
            <div className="bg-[#FFFFFF] dark:bg-[#131E19] rounded-2xl border border-[#E5DFD5] dark:border-[#1E2E27] p-6 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-3 pb-5 border-b border-[#ECE7DF] dark:border-[#1E2E27]">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
                    {t('Đề xuất bộ mẫu thử 3 × 200g', 'Curated 3 × 200g Sample Kit')}
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#121A16] dark:text-[#F5F7F5]">
                    {t('3 Dòng Hạt Tối Ưu Cho Quán Của Bạn', '3 Optimal Roasts for Your Café')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#005B45] dark:text-[#6EE7B7] hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {t('Xem bản Báo Giá chính thức', 'Preview Official Quote')}
                </button>
              </div>

              {loadingProducts ? (
                <div className="py-12 text-center text-sm text-[#6B7A72]">
                  {t('Đang tuyển chọn dòng hạt từ xưởng rang...', 'Matching roasts from catalog...')}
                </div>
              ) : (
                <div className="divide-y divide-[#ECE7DF] dark:divide-[#1E2E27]">
                  {recommendations.map((rec) => {
                    const included = !excludedSlugs[rec.product.slug];
                    return (
                      <div
                        key={rec.product.slug}
                        className={`py-5 flex flex-col sm:flex-row gap-4 sm:items-center justify-between transition-opacity ${
                          included ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <div className="flex items-start gap-4 min-w-0">
                          <MediaImage
                            imageKey={rec.product.image_key}
                            alt={lang === 'en' ? rec.product.name_en || rec.product.name_vi : rec.product.name_vi}
                            className="w-16 h-16 rounded-lg object-cover border border-[#E5DFD5] dark:border-[#24382F] shrink-0"
                          />
                          <div className="min-w-0">
                            <Link
                              to={localePath(`/product/${rec.product.slug}`)}
                              className="font-serif text-lg text-[#121A16] dark:text-[#F5F7F5] hover:text-[#005B45] dark:hover:text-[#6EE7B7] transition-colors"
                            >
                              {lang === 'en'
                                ? rec.product.name_en || rec.product.name_vi
                                : rec.product.name_vi}
                            </Link>
                            <p className="mt-0.5 text-xs text-[#5A6A62] dark:text-[#96A69E]">
                              {lang === 'en' ? rec.noteEn : rec.noteVi}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                              <span className="font-semibold text-[#005B45] dark:text-[#6EE7B7]">
                                {formatVnd(rec.kgTierPrice)} / kg
                              </span>
                              <span className="text-[#6B7A72] dark:text-[#8E9F97]">
                                {t('Giá vốn:', 'Cost/cup:')}{' '}
                                <strong className="text-[#121A16] dark:text-[#EEF2EF]">
                                  ~{formatVnd(rec.costPerCup)} / {t('ly', 'cup')}
                                </strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleSku(rec.product.slug)}
                          className={`self-start sm:self-center shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                            included
                              ? 'border-[#005B45] bg-[#005B45]/8 text-[#005B45] dark:border-[#6EE7B7] dark:text-[#6EE7B7]'
                              : 'border-[#D8D1C5] dark:border-[#2A3D34] text-[#6B7A72]'
                          }`}
                        >
                          {included && <Check className="w-3.5 h-3.5" />}
                          {included
                            ? t('Trong bộ mẫu', 'In Kit')
                            : t('Thêm lại', 'Include')}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Lead & Instant PDF Quotation Card */}
            <div className="bg-[#FFFFFF] dark:bg-[#131E19] rounded-2xl border border-[#E5DFD5] dark:border-[#1E2E27] p-6 sm:p-8">
              <h2 className="font-serif text-2xl text-[#121A16] dark:text-[#F5F7F5]">
                {t('Đăng Ký Nhận Mẫu Thử & Báo Giá Chính Thức', 'Request Sample Kit & Formal Quote')}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-[#5A6A62] dark:text-[#96A69E]">
                {t(
                  'Điền thông tin quán để xưởng rang gửi bộ 3 mẫu thử 200g tận nơi, hoặc xuất ngay bảng báo giá có mã xác thực ROAR COFFEE®.',
                  'Share your café details to receive your freshly roasted tasting kit, or generate an official ROAR quotation instantly.'
                )}
              </p>

              {submittedRef ? (
                <div className="mt-6 p-6 rounded-xl bg-[#F3F8F5] dark:bg-[#11241C] border border-[#C6DFD3] dark:border-[#214B3A] space-y-4">
                  <div className="text-xs uppercase tracking-[0.18em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
                    {t('Đã tiếp nhận yêu cầu', 'Request Confirmed')} · {submittedRef}
                  </div>
                  <h3 className="font-serif text-xl text-[#121A16] dark:text-[#F5F7F5]">
                    {t(
                      'Đội ngũ Xưởng Rang ROAR sẽ liên hệ xác nhận trong 2 giờ làm việc.',
                      'Our Roastery B2B team will confirm delivery within 2 business hours.'
                    )}
                  </h3>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowQuoteModal(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#005B45] text-white text-xs font-semibold hover:bg-[#004635] transition-colors"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      {t('Mở & In Báo Giá Chính Thức (PDF)', 'Open & Print Official Quote (PDF)')}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadHtmlQuote}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#005B45]/30 dark:border-[#6EE7B7]/30 text-[#005B45] dark:text-[#6EE7B7] text-xs font-semibold hover:bg-[#005B45]/5 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t('Tải bản Báo Giá (.html)', 'Download Quote (.html)')}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmitSampleKit} className="mt-6 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1">
                        {t('Tên quán / Doanh nghiệp', 'Café / Business Name')}
                      </label>
                      <input
                        type="text"
                        value={cafeName}
                        onChange={(e) => setCafeName(e.target.value)}
                        placeholder={t('VD: Mộc Specialty Coffee', 'e.g. Moc Specialty Coffee')}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1">
                        {t('Họ & tên người liên hệ *', 'Contact Name *')}
                      </label>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder={t('Nguyễn Minh Anh', 'Full name')}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1">
                        {t('Số điện thoại / Zalo *', 'Phone / Zalo *')}
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="090x xxx xxx"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1">
                        {t('Email nhận báo giá *', 'Email for Quotation *')}
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@cafe.vn"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1">
                        {t('Tỉnh / Thành phố giao mẫu', 'Delivery City / Province')}
                      </label>
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#2E3C35] dark:text-[#CBD5D0] mb-1">
                        {t('Yêu cầu xay / Máy pha đang dùng', 'Grind / Machine Notes')}
                      </label>
                      <input
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={t('VD: Để nguyên hạt, máy Nuova Simonelli 2 group', 'e.g. Whole beans, 2-group espresso machine')}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#DDD6CA] dark:border-[#24382F] bg-[#FAF8F4] dark:bg-[#0E1713] text-[#121A16] dark:text-[#F5F7F5]"
                      />
                    </div>
                  </div>

                  {submitError && (
                    <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 text-red-700 dark:text-red-300">
                      {submitError}
                    </div>
                  )}

                  <div className="pt-2 flex flex-col sm:flex-row gap-3">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#005B45] hover:bg-[#004635] text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" />
                      {submitting
                        ? t('Đang gửi yêu cầu...', 'Submitting...')
                        : t('Gửi Yêu Cầu Nhận Bộ Mẫu Thử Miễn Phí', 'Request Free Café Sample Kit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQuoteModal(true)}
                      className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg border border-[#121A16]/20 dark:border-[#EEF2EF]/20 text-[#121A16] dark:text-[#EEF2EF] hover:bg-[#121A16]/5 dark:hover:bg-white/5 text-xs sm:text-sm font-semibold transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                      {t('Xuất Báo Giá PDF Ngay', 'Instant PDF Quote')}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Subtle closing link band */}
      <section className="border-t border-[#E5DFD5] dark:border-[#1E2E27] py-10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm">
          <span className="text-[#5A6A62] dark:text-[#96A69E]">
            {t(
              'Cần tính biên lợi nhuận menu quán hoặc xem toàn bộ 5 mốc giá kg hạt rang?',
              'Need café profit modeling or full 5-tier whole bean pricing?'
            )}
          </span>
          <div className="flex flex-wrap items-center gap-6">
            <Link
              to={localePath('/du-toan-quan-cafe')}
              className="inline-flex items-center gap-1.5 font-semibold text-[#005B45] dark:text-[#6EE7B7] hover:underline"
            >
              {t('Công cụ tính lợi nhuận quán', 'Café Profit Calculator')}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to={localePath('/coffee/roasted-beans')}
              className="inline-flex items-center gap-1.5 font-semibold text-[#121A16] dark:text-[#EEF2EF] hover:underline"
            >
              {t('Xem bảng giá Hạt rang S18', 'View S18 Whole Beans')}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Printable Official Quotation Modal */}
      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-auto">
            {/* Modal Toolbar (hidden when printing) */}
            <div className="print:hidden px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-semibold text-slate-700">
                {t('Bản Xem Trước Báo Giá Chính Thức', 'Official B2B Quotation Preview')} · {quoteCode}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#005B45] text-white text-xs font-semibold hover:bg-[#004635]"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {t('In / Lưu PDF', 'Print / Save PDF')}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadHtmlQuote}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t('Tải tệp (.html)', 'Download (.html)')}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuoteModal(false)}
                  aria-label="Close quotation preview"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Letterhead Document */}
            <div className="p-6 sm:p-8 space-y-6 max-h-[78vh] overflow-y-auto">
              <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b-2 border-[#005B45]">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.22em] text-[#005B45] font-bold">
                    ROAR COFFEE® VIETNAM · B2B ROASTERY
                  </div>
                  <h3 className="mt-1 font-serif text-2xl text-slate-900">
                    {t('BẢNG BÁO GIÁ HẠT RANG SỈ & MẪU THỬ', 'WHOLESALE ROASTED COFFEE QUOTATION')}
                  </h3>
                </div>
                <div className="text-right text-xs text-slate-600 tabular-nums">
                  <div>
                    {t('Mã báo giá:', 'Ref:')} <strong className="text-slate-900">{quoteCode}</strong>
                  </div>
                  <div>
                    {t('Ngày lập:', 'Date:')} {new Date().toLocaleDateString('vi-VN')}
                  </div>
                  <div>{t('Hiệu lực: 14 ngày', 'Valid for: 14 days')}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500">{t('Quán / Doanh nghiệp:', 'Business:')}</span>{' '}
                  <strong className="text-slate-900">
                    {cafeName || contactName || t('Đối tác Quán Café', 'Café Partner')}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{t('Mô hình:', 'Model:')}</span>{' '}
                  <strong className="text-slate-900">
                    {lang === 'en' ? currentModelMeta.titleEn : currentModelMeta.titleVi}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">{t('Liên hệ:', 'Contact:')}</span>{' '}
                  <strong className="text-slate-900">{phone || email || '—'}</strong>
                </div>
                <div className="tabular-nums">
                  <span className="text-slate-500">{t('Sản lượng ước tính:', 'Est. Volume:')}</span>{' '}
                  <strong className="text-[#005B45]">
                    ~{monthlyKg} kg/{t('tháng', 'mo')} ({activeTier.label})
                  </strong>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#005B45] text-white">
                      <th className="py-2.5 px-3 text-left font-semibold">#</th>
                      <th className="py-2.5 px-3 text-left font-semibold">
                        {t('Dòng Cà Phê Đề Xuất', 'Recommended Coffee')}
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold">
                        {t('Giá 1kg', 'Base 1kg')}
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold">
                        {t('Giá sỉ', 'Tier')} ({activeTier.label})
                      </th>
                      <th className="py-2.5 px-3 text-right font-semibold">
                        {t('Giá vốn/ly', 'Cost/cup')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {(selectedRecs.length > 0 ? selectedRecs : recommendations).map((rec, idx) => (
                      <tr key={rec.product.slug}>
                        <td className="py-3 px-3 text-slate-500 tabular-nums">{idx + 1}</td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-slate-900">
                            {lang === 'en'
                              ? rec.product.name_en || rec.product.name_vi
                              : rec.product.name_vi}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            SKU: {rec.product.sku || rec.product.slug} ·{' '}
                            {lang === 'en' ? rec.noteEn : rec.noteVi}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right text-slate-500 tabular-nums">
                          {formatVnd(rec.kgBasePrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-[#005B45] tabular-nums">
                          {formatVnd(rec.kgTierPrice)}
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-800 tabular-nums">
                          ~{formatVnd(rec.costPerCup)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-4 border-t border-slate-200 text-[11px] text-slate-600 space-y-1">
                <p>
                  <strong className="text-slate-800">{t('Cam kết Xưởng Rang:', 'Roastery Guarantee:')}</strong>{' '}
                  {t(
                    'Rang mới trong 48 giờ · Đổi trả nếu lỗi rang xay · Hỗ trợ tài liệu COA, hóa đơn VAT và công thức chiết xuất chuẩn cho nhân viên quán.',
                    'Roasted fresh within 48h · Full COA & VAT invoicing · Dedicated Barista calibration support.'
                  )}
                </p>
                <p>
                  Hotline / Zalo: <strong>0904 313 192</strong> · Email: <strong>hello@roarcoffee.vn</strong> · www.roarcoffee.vn
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
