import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Monitor,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { type Product, useStore } from '../../context/StoreContext';
import { formatVndNumber } from '../../lib/currencyFormat';
import { getProductCategoryLabel, resolveProductCategories } from '../../lib/productCategories';
import { SEO_LANDING_HUBS } from '../../lib/seoLandingCatalog';

interface SeoStatusPayload {
  ok: boolean;
  baseUrl: string;
  sitemapUrl: string;
  robotsUrl: string;
  llmsUrl: string;
  merchantFeedXmlUrl: string;
  merchantFeedCsvUrl: string;
  googleHtmlVerificationUrl: string;
  merchantFeedCount: number;
  googleSearchConsoleConfigured: boolean;
  googleMetaVerificationConfigured: boolean;
  totalUrls: number;
  staticPages: number;
  products: number;
  journalArticles: number;
  brewingGuides: number;
  personalities: number;
  games: number;
  lastmod: string;
}

interface AdminSeoTrackingPanelProps {
  settings: Record<string, string>;
  onSaved: (next: Record<string, string>) => void;
  products: Product[];
}

export function AdminSeoTrackingPanel({
  settings,
  onSaved,
  products,
}: AdminSeoTrackingPanelProps) {
  const { lang, t } = useI18n();
  const { refreshBootstrap } = useStore();

  const [ga4Id, setGa4Id] = useState(settings.tracking_ga4_id || '');
  const [metaPixelId, setMetaPixelId] = useState(settings.tracking_meta_pixel_id || '');
  const [tiktokPixelId, setTiktokPixelId] = useState(settings.tracking_tiktok_pixel_id || '');
  const [zaloPixelId, setZaloPixelId] = useState(settings.tracking_zalo_pixel_id || '');
  const [gscMetaCode, setGscMetaCode] = useState(settings.google_site_verification || '');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [seoStatus, setSeoStatus] = useState<SeoStatusPayload | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [serpQuery, setSerpQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>('');
  const [serpDevice, setSerpDevice] = useState<'desktop' | 'mobile'>('desktop');

  useEffect(() => {
    setGa4Id(settings.tracking_ga4_id || '');
    setMetaPixelId(settings.tracking_meta_pixel_id || '');
    setTiktokPixelId(settings.tracking_tiktok_pixel_id || '');
    setZaloPixelId(settings.tracking_zalo_pixel_id || '');
    setGscMetaCode(settings.google_site_verification || '');
  }, [
    settings.tracking_ga4_id,
    settings.tracking_meta_pixel_id,
    settings.tracking_tiktok_pixel_id,
    settings.tracking_zalo_pixel_id,
    settings.google_site_verification,
  ]);

  const fetchSeoStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/seo/status');
      if (res.ok) {
        const data = (await res.json()) as SeoStatusPayload;
        setSeoStatus(data);
      }
    } catch {
      // keep previous state
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchSeoStatus();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = serpQuery.trim().toLowerCase();
    const list = products.filter((p) => p.status !== 'draft');
    if (!q) return list.slice(0, 60);
    return list
      .filter(
        (p) =>
          p.name_vi.toLowerCase().includes(q) ||
          (p.name_en || '').toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [products, serpQuery]);

  const selectedProduct = useMemo(() => {
    if (selectedSlug) {
      const found = products.find((p) => p.slug === selectedSlug);
      if (found) return found;
    }
    return filteredProducts[0] || products[0] || null;
  }, [products, filteredProducts, selectedSlug]);

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const payload = {
      tracking_ga4_id: ga4Id.trim(),
      tracking_meta_pixel_id: metaPixelId.trim(),
      tracking_tiktok_pixel_id: tiktokPixelId.trim(),
      tracking_zalo_pixel_id: zaloPixelId.trim(),
      google_site_verification: gscMetaCode.trim(),
    };
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ settings: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({
          type: 'err',
          text: data.error || t('Không thể lưu cấu hình tracking.', 'Unable to save tracking settings.'),
        });
        return;
      }
      onSaved({ ...settings, ...payload });
      await refreshBootstrap();
      await fetchSeoStatus();
      setNotice({
        type: 'ok',
        text: t(
          'Đã lưu cấu hình Pixel & Google Search Console. Mã đo lường sẽ tự kích hoạt trên toàn bộ cửa hàng.',
          'Saved tracking pixels & Google Search Console settings. Active across the storefront.'
        ),
      });
    } catch {
      setNotice({
        type: 'err',
        text: t('Lỗi kết nối máy chủ.', 'Network error while saving.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore
    }
  };

  const baseUrl = seoStatus?.baseUrl || (typeof window !== 'undefined' ? window.location.origin : 'https://roarcoffee.vn');

  const catalogSeoAudit = useMemo(() => {
    const active = products.filter((p) => p.status !== 'draft');
    const issues: Array<{ id: string; slug: string; name: string; problems: string[] }> = [];
    let passedChecks = 0;
    const totalChecks = active.length * 4;

    for (const p of active) {
      const problems: string[] = [];
      const desc = String(p.subtitle_vi || p.description_vi || '').trim();
      if (desc.length >= 45) passedChecks += 1;
      else problems.push(t('Mô tả SEO ngắn (<45 ký tự)', 'Short SEO description (<45 chars)'));

      if ((p.name_en || '').trim().length >= 4) passedChecks += 1;
      else problems.push(t('Thiếu tên tiếng Anh (hreflang EN)', 'Missing EN title'));

      if ((p.image_key || '').trim()) passedChecks += 1;
      else problems.push(t('Thiếu ảnh sản phẩm / og:image', 'Missing product image'));

      if (Number(p.price_vnd) > 0 && (p.sku || '').trim()) passedChecks += 1;
      else problems.push(t('Thiếu SKU hoặc giá bán VND', 'Missing SKU or VND price'));

      if (problems.length > 0) {
        issues.push({ id: String(p.id), slug: p.slug, name: p.name_vi, problems });
      }
    }

    const score = totalChecks > 0 ? Math.round((passedChecks / totalChecks) * 100) : 100;
    return { activeCount: active.length, score, issues };
  }, [products, t]);

  const priorityGscUrls = useMemo(() => {
    const paths = [
      '/mua-ngay',
      '/giai-phap',
      ...SEO_LANDING_HUBS.map((h) => h.directPath),
      '/tinh-calo-ly-ca-phe',
      '/soi-nhan-ca-phe-sach',
      '/so-sanh-chi-phi-1-ly',
      '/mo-khoa-qua-nhom',
      '/ca-phe-du-lich',
      '/can-pha-che-bluetooth',
      '/cham-diem-mat-bang-quan',
      '/tinh-gia-san-tmdt',
      '/thiet-ke-tem-nhan-ca-phe',
      '/phan-tich-me-rang-ror',
      '/chon-may-pha-ca-phe',
      '/kiem-dinh-nhan-xanh',
      '/eudr-xuat-khau',
    ];
    return paths.map((p) => `https://roarcoffee.vn${p}`);
  }, []);

  const handleDownloadGscUrlTxt = () => {
    const blob = new Blob([priorityGscUrls.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-GSC-Priority-URLs-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const feedRows = [
    {
      key: 'merchant-xml',
      label: t('Google Merchant Center / Google Shopping (XML)', 'Google Merchant Center / Shopping (XML)'),
      note: t('Dán link này vào Google Merchant Center → Products → Feeds → Scheduled Fetch', 'Paste into Google Merchant Center → Products → Feeds → Scheduled Fetch'),
      url: seoStatus?.merchantFeedXmlUrl || `${baseUrl}/merchant-feed.xml`,
    },
    {
      key: 'merchant-csv',
      label: t('Facebook Commerce & TikTok Shop Catalog (CSV)', 'Facebook Commerce & TikTok Catalog (CSV)'),
      note: t('Đồng bộ toàn bộ sản phẩm kèm giá VND, SKU, EAN-13 & đa danh mục sang Meta / TikTok', 'Sync all active SKUs with VND pricing, EAN-13 & multi-category mapping'),
      url: seoStatus?.merchantFeedCsvUrl || `${baseUrl}/merchant-feed.csv`,
    },
    {
      key: 'sitemap',
      label: t('Sitemap XML song ngữ VI/EN', 'Bilingual VI/EN Sitemap XML'),
      note: t('Nộp trực tiếp trong Google Search Console → Sơ đồ trang web', 'Submit inside Google Search Console → Sitemaps'),
      url: seoStatus?.sitemapUrl || `${baseUrl}/sitemap.xml`,
    },
    {
      key: 'gsc-html',
      label: t('Tệp xác minh chủ sở hữu Google Search Console', 'Google Search Console HTML Verification'),
      note: t('Đã triển khai sẵn tệp google6f90501de00f7a70.html tại thư mục gốc', 'Pre-deployed google6f90501de00f7a70.html at root'),
      url: seoStatus?.googleHtmlVerificationUrl || `${baseUrl}/google6f90501de00f7a70.html`,
    },
    {
      key: 'robots',
      label: 'Robots.txt',
      note: t('Mở khóa Googlebot & Googlebot-Image, chặn index các trang quản trị / giỏ hàng', 'Allows Googlebot & Googlebot-Image while blocking private routes'),
      url: seoStatus?.robotsUrl || `${baseUrl}/robots.txt`,
    },
    {
      key: 'llms',
      label: t('AI Search Index (llms.txt)', 'AI Search Index (llms.txt)'),
      note: t('Giúp ChatGPT, Perplexity & Google AI Overviews đọc chính xác danh mục ROAR COFFEE®', 'Helps AI Search engines cite ROAR COFFEE® products accurately'),
      url: seoStatus?.llmsUrl || `${baseUrl}/llms.txt`,
    },
  ];

  const serpTitle = selectedProduct
    ? `${lang === 'en' ? selectedProduct.name_en || selectedProduct.name_vi : selectedProduct.name_vi} | ROAR COFFEE®`
    : 'ROAR COFFEE® — Cà Phê Rang Mộc Tây Nguyên & Xuất Khẩu B2B';

  const serpDescription = selectedProduct
    ? String(
        (lang === 'en'
          ? selectedProduct.subtitle_en || selectedProduct.description_en
          : selectedProduct.subtitle_vi || selectedProduct.description_vi) ||
          'Cà phê rang mộc nguyên chất Tây Nguyên ROAR COFFEE®. Giao nhanh toàn quốc.'
      )
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 158)
    : 'ROAR COFFEE® — Cà phê rang mộc Tây Nguyên nguyên chất: Rang Xay, Hạt Rang S18, Phin Giấy & Nhân Xanh 27 SKU.';

  const serpCategories = selectedProduct
    ? resolveProductCategories(selectedProduct)
        .map((c) => getProductCategoryLabel(c, lang, true))
        .join(' · ')
    : '';

  return (
    <div className="space-y-6 max-w-5xl text-xs">
      {/* Header & Live Index Stats */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100 dark:border-[#24382F]">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
              {t('SEO, Quảng Cáo & Đồng Bộ Catalog', 'SEO, Ads & Catalog Sync')}
            </p>
            <h2 className="mt-1 font-serif text-xl sm:text-2xl text-slate-900 dark:text-slate-50">
              {t('Trung tâm SEO & Tracking Pixels', 'SEO & Tracking Pixel Command Center')}
            </h2>
            <p className="mt-1 text-slate-500 dark:text-slate-400 max-w-2xl">
              {t(
                'Quản lý mã đo lường Google Analytics 4, Meta Pixel, TikTok Pixel, Zalo Pixel, đồng bộ nguồn cấp Google Shopping / Facebook Catalog và kiểm tra hiển thị trên Google Search.',
                'Configure GA4, Meta, TikTok & Zalo Pixels, copy Google Shopping / Meta Catalog feeds, and inspect live Google Search previews.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={fetchSeoStatus}
            disabled={loadingStatus}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] font-medium transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            {t('Làm mới chỉ số', 'Refresh Metrics')}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5">
          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Tổng URL Sitemap (VI + EN)', 'Total Sitemap URLs (VI + EN)')}
            </div>
            <div className="mt-1 text-2xl font-serif text-slate-900 dark:text-slate-50 tabular-nums">
              {seoStatus ? seoStatus.totalUrls.toLocaleString('vi-VN') : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {seoStatus
                ? `${seoStatus.products} SP · ${seoStatus.games} Game · ${seoStatus.journalArticles} Bài viết`
                : t('Đang tải...', 'Loading...')}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('SKU trong Catalog Feed', 'SKUs in Shopping Feed')}
            </div>
            <div className="mt-1 text-2xl font-serif text-slate-900 dark:text-slate-50 tabular-nums">
              {seoStatus ? seoStatus.merchantFeedCount.toLocaleString('vi-VN') : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Google Shopping · Meta · TikTok
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Google Search Console
            </div>
            <div className="mt-1 text-lg font-semibold text-[#005B45] dark:text-[#6EE7B7]">
              {t('Đã xác minh HTML', 'HTML File Ready')}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              google6f90501de00f7a70.html
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-[#101A16] border border-slate-100 dark:border-[#24382F]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('Pixel đang kích hoạt', 'Active Tracking Pixels')}
            </div>
            <div className="mt-1 text-2xl font-serif text-slate-900 dark:text-slate-50 tabular-nums">
              {[ga4Id, metaPixelId, tiktokPixelId, zaloPixelId].filter((v) => v.trim()).length} / 4
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              GA4 · Meta · TikTok · Zalo
            </div>
          </div>
        </div>
      </div>

      {/* Tracking Pixel Form */}
      <form
        onSubmit={handleSaveTracking}
        className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6 space-y-5"
      >
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50">
            {t('Cấu hình Tracking Pixels & Đo lường chuyển đổi', 'Tracking Pixels & Conversion Measurement')}
          </h3>
          <p className="mt-0.5 text-slate-500 dark:text-slate-400">
            {t(
              'Chỉ cần nhập mã ID — hệ thống tự động nhúng chuẩn xác vào trang cửa hàng và bỏ qua trang quản trị /admin để không làm sai lệch số liệu.',
              'Enter your IDs once — automatically injected on storefront routes while excluding /admin.'
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Google Analytics 4 / Google Ads Tag ID
            </label>
            <input
              type="text"
              value={ga4Id}
              onChange={(e) => setGa4Id(e.target.value)}
              placeholder="G-XXXXXXXXXX"
              className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-50 font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('Tự động ghi nhận PageView khi khách chuyển trang trên SPA.', 'Automatically tracks SPA route transitions as page_view.')}
            </p>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Meta / Facebook Pixel ID
            </label>
            <input
              type="text"
              value={metaPixelId}
              onChange={(e) => setMetaPixelId(e.target.value)}
              placeholder="123456789012345"
              className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-50 font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('Phục vụ Remarketing Facebook & Instagram Advantage+ Shopping.', 'Supports Facebook & Instagram Advantage+ Remarketing.')}
            </p>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              TikTok Pixel ID
            </label>
            <input
              type="text"
              value={tiktokPixelId}
              onChange={(e) => setTiktokPixelId(e.target.value)}
              placeholder="CXXXXXXXXXXXXXXXXXXX"
              className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-50 font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('Đo lường lưu lượng & đơn hàng từ quảng cáo TikTok Ads.', 'Measures traffic and conversions from TikTok Ads.')}
            </p>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              Zalo Ads Pixel ID
            </label>
            <input
              type="text"
              value={zaloPixelId}
              onChange={(e) => setZaloPixelId(e.target.value)}
              placeholder="zalo-pixel-id"
              className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-50 font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t('Tối ưu chiến dịch Zalo Ads cho khách lẻ và khách sỉ mở quán.', 'Optimizes Zalo Ads retargeting for retail & café leads.')}
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {t('Google Search Console Meta Verification (Tùy chọn bổ sung)', 'Google Search Console Meta Verification (Optional)')}
            </label>
            <input
              type="text"
              value={gscMetaCode}
              onChange={(e) => setGscMetaCode(e.target.value)}
              placeholder="google-site-verification content token"
              className="w-full border border-slate-200 dark:border-[#2C4238] rounded-lg px-3 py-2 bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-50 font-mono text-xs"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'Hệ thống đã sẵn tệp xác minh HTML google6f90501de00f7a70.html. Bạn có thể dán thêm mã thẻ meta tại đây nếu cần xác minh thêm tên miền phụ.',
                'HTML verification file google6f90501de00f7a70.html is already live. Add an optional meta token here if verifying another property.'
              )}
            </p>
          </div>
        </div>

        {notice && (
          <div
            className={`px-3.5 py-2.5 rounded-lg border text-xs ${
              notice.type === 'ok'
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#005B45] hover:bg-[#004836] text-white font-semibold transition-colors disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving
              ? t('Đang lưu...', 'Saving...')
              : t('Lưu cấu hình Pixel & SEO', 'Save Pixel & SEO Settings')}
          </button>
        </div>
      </form>

      {/* Live Merchant Feeds & Sitemap Links */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <Globe className="w-4 h-4 text-[#005B45] dark:text-[#6EE7B7]" />
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50">
            {t('Liên kết đồng bộ Google Shopping, Meta, TikTok & Google Search', 'Live Google Shopping, Meta, TikTok & Indexing URLs')}
          </h3>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-[#24382F]">
          {feedRows.map((row) => (
            <div
              key={row.key}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="font-semibold text-slate-900 dark:text-slate-100">{row.label}</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{row.note}</div>
                <div className="mt-1 font-mono text-[11px] text-[#005B45] dark:text-[#6EE7B7] break-all">
                  {row.url}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(row.key, row.url)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] font-medium"
                >
                  {copiedKey === row.key ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      {t('Đã chép', 'Copied')}
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      {t('Chép URL', 'Copy URL')}
                    </>
                  )}
                </button>
                <a
                  href={row.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {t('Mở', 'Open')}
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Google SERP Preview */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50">
              {t('Xem trước hiển thị trên Google Search (SERP)', 'Live Google Search (SERP) Preview')}
            </h3>
            <p className="text-slate-500 dark:text-slate-400 mt-0.5">
              {t(
                'Kiểm tra tiêu đề, mô tả và đoạn trích giàu dữ liệu (Rich Snippet giá bán & tình trạng kho) cho từng sản phẩm.',
                'Inspect title length, meta description, and rich product snippet for any SKU.'
              )}
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#2C4238] p-0.5 bg-slate-50 dark:bg-[#101A16]">
            <button
              type="button"
              onClick={() => setSerpDevice('desktop')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                serpDevice === 'desktop'
                  ? 'bg-white dark:bg-[#1C2C25] text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setSerpDevice('mobile')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                serpDevice === 'mobile'
                  ? 'bg-white dark:bg-[#1C2C25] text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              Mobile
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={serpQuery}
              onChange={(e) => setSerpQuery(e.target.value)}
              placeholder={t('Tìm sản phẩm theo tên hoặc SKU...', 'Filter products by name or SKU...')}
              className="w-full pl-8 pr-3 py-2 border border-slate-200 dark:border-[#2C4238] rounded-lg bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={selectedProduct?.slug || ''}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 dark:border-[#2C4238] rounded-lg bg-white dark:bg-[#101A16] text-slate-900 dark:text-slate-100"
          >
            {filteredProducts.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name_vi} ({p.sku || p.slug})
              </option>
            ))}
          </select>
        </div>

        <div
          className={`rounded-xl border border-slate-200 dark:border-[#2C4238] bg-[#FFFFFF] dark:bg-[#121916] p-5 ${
            serpDevice === 'mobile' ? 'max-w-[390px]' : 'max-w-[660px]'
          }`}
        >
          <div className="flex items-center gap-2.5 text-[12px] text-slate-600 dark:text-slate-300">
            <span className="w-6 h-6 rounded-full bg-[#005B45] text-white font-serif font-bold flex items-center justify-center text-[11px]">
              R
            </span>
            <div className="leading-tight min-w-0">
              <div className="font-medium text-slate-800 dark:text-slate-100">ROAR COFFEE®</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {baseUrl} › product › {selectedProduct?.slug || 'roar-espresso'}
              </div>
            </div>
          </div>

          <div className="mt-2 text-[18px] sm:text-[20px] leading-snug text-[#1a0dab] dark:text-[#8ab4f8] font-normal">
            {serpTitle}
          </div>

          <p className="mt-1.5 text-[13px] leading-relaxed text-[#4d5156] dark:text-[#bdc1c6]">
            {serpDescription}
          </p>

          {selectedProduct && (
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#24382F] flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-slate-600 dark:text-slate-400 tabular-nums">
              {selectedProduct.price_vnd > 0 && (
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {formatVndNumber(selectedProduct.price_vnd)} ₫
                </span>
              )}
              <span>
                {selectedProduct.status === 'out_of_stock'
                  ? t('Tạm hết hàng', 'Out of stock')
                  : t('Còn hàng', 'In stock')}
              </span>
              {serpCategories && <span>{serpCategories}</span>}
              {selectedProduct.sku && <span>SKU: {selectedProduct.sku}</span>}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            {t('Độ dài tiêu đề', 'Title length')}:{' '}
            <strong className={serpTitle.length <= 65 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}>
              {serpTitle.length}/65
            </strong>
          </span>
          <span>
            {t('Độ dài mô tả', 'Description length')}:{' '}
            <strong className={serpDescription.length <= 160 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}>
              {serpDescription.length}/160
            </strong>
          </span>
        </div>
      </div>

      {/* Live Catalog SEO Health Auditor & Priority Google Search Console Indexing List */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#005B45] dark:text-[#6EE7B7] font-semibold">
              {t('KIỂM ĐỊNH SỨC KHỎE SEO & NỘP GOOGLE SEARCH CONSOLE', 'LIVE SEO HEALTH AUDIT & GSC SUBMISSION')}
            </p>
            <h3 className="mt-1 text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-50">
              {t('Quét lỗi SEO sản phẩm tự động & Bộ URL ưu tiên lập chỉ mục Google', 'Automated Product SEO Audit & Priority Indexing URLs')}
            </h3>
          </div>
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50">
            <ShieldCheck className="w-4 h-4 text-[#005B45] dark:text-[#6EE7B7]" />
            <span className="font-mono text-sm font-extrabold text-[#005B45] dark:text-[#6EE7B7] tabular-nums">
              {catalogSeoAudit.score}/100
            </span>
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              ({catalogSeoAudit.activeCount} SKU)
            </span>
          </div>
        </div>

        {catalogSeoAudit.issues.length === 0 ? (
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-medium">
            ✓ {t('Tuyệt vời! 100% sản phẩm đang bán đều có đủ mô tả SEO, tên tiếng Anh, ảnh đại diện và giá VND hợp lệ.', 'Excellent! 100% of active products pass SEO metadata, EN title, image, and pricing checks.')}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              {t(
                `Phát hiện ${catalogSeoAudit.issues.length} sản phẩm nên bổ sung dữ liệu SEO để tăng hiển thị Google:`,
                `Found ${catalogSeoAudit.issues.length} products needing SEO enrichment:`
              )}
            </p>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-[#24382F] rounded-xl border border-slate-200 dark:border-[#2C4238]">
              {catalogSeoAudit.issues.slice(0, 15).map((item) => (
                <div key={item.id} className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{item.name}</p>
                    <p className="font-mono text-[10.5px] text-slate-500">/product/{item.slug}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.problems.map((prob, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 text-[10.5px] font-medium"
                      >
                        {prob}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Priority URLs for Google Search Console */}
        <div className="rounded-xl bg-slate-50/90 dark:bg-[#101A16] border border-slate-200 dark:border-[#24382F] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {t(
                  `Danh sách ${priorityGscUrls.length} URL tăng trưởng SEO & Viral mới nhất`,
                  `${priorityGscUrls.length} Priority Growth & SEO URLs for Google Search Console`
                )}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(
                  `Bao gồm trang bán hàng /mua-ngay, ${SEO_LANDING_HUBS.length} trang đích từ khóa Programmatic SEO và toàn bộ công cụ Viral mới.`,
                  `Includes /mua-ngay, ${SEO_LANDING_HUBS.length} Programmatic SEO keyword hubs, and all new viral interactive tools.`
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopy('gsc-urls', priorityGscUrls.join('\n'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#005B45] hover:bg-[#004836] text-white text-xs font-semibold cursor-pointer"
              >
                {copiedKey === 'gsc-urls' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'gsc-urls'
                  ? t('Đã copy danh sách', 'Copied URLs')
                  : t(`Copy ${priorityGscUrls.length} URL`, `Copy ${priorityGscUrls.length} URLs`)}
              </button>
              <button
                type="button"
                onClick={handleDownloadGscUrlTxt}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#1C2C25] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {t('Tải file .TXT', 'Export .TXT')}
              </button>
            </div>
          </div>
          <textarea
            readOnly
            rows={5}
            value={priorityGscUrls.join('\n')}
            className="w-full rounded-lg bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] p-2.5 font-mono text-[11px] text-[#005B45] dark:text-[#6EE7B7]"
          />
        </div>
      </div>
    </div>
  );
}
