import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  MousePointerClick,
  QrCode,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';
import type { ShortLinkRecord } from '../lib/staticEnterpriseRuntime';

interface ShortUrlToolProps {
  compact?: boolean;
}

const QUICK_DESTINATIONS = [
  { labelVi: 'Cửa hàng ROAR', labelEn: 'ROAR Shop', url: '/shop', slug: 'shop-roar' },
  { labelVi: 'Quà Doanh Nghiệp', labelEn: 'Corporate Gifts', url: '/partners', slug: 'qua-dn' },
  { labelVi: 'Mua Gift Voucher', labelEn: 'Gift Vouchers', url: '/coffee/gift-vouchers', slug: 'tang-voucher' },
  { labelVi: 'Báo Giá E-Sign', labelEn: 'E-Sign Proposal', url: '/bao-gia-dien-tu', slug: 'bao-gia' },
  { labelVi: 'Phòng Rang Ảo', labelEn: 'Roast Lab', url: '/phong-rang-ao', slug: 'rang-ao' },
];

export const ShortUrlTool: React.FC<ShortUrlToolProps> = ({ compact = false }) => {
  const { t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [links, setLinks] = useState<ShortLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [targetUrl, setTargetUrl] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [qrLink, setQrLink] = useState<ShortLinkRecord | null>(null);

  const loadLinks = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/short-links');
      if (res.ok) {
        const d = await res.json();
        setLinks(Array.isArray(d.links) ? d.links : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLinks();
  }, []);

  const getDisplayShortUrl = (slug: string) => `https://roarcoffee.vn/s/${slug}`;
  const getLiveTestUrl = (slug: string) =>
    typeof window !== 'undefined' ? `${window.location.origin}/s/${slug}` : getDisplayShortUrl(slug);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanedUrl = targetUrl.trim();
    if (!cleanedUrl) {
      setError(t('Vui lòng nhập đường dẫn gốc cần rút gọn.', 'Please enter a destination URL.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/short-links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetUrl: cleanedUrl,
          slug: customSlug.trim(),
          title: title.trim(),
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(d.error || t('Không thể tạo link rút gọn.', 'Unable to create short link.'));
        return;
      }
      if (d.link) {
        setLinks((prev) => [d.link, ...prev]);
        setTargetUrl('');
        setCustomSlug('');
        setTitle('');
        showToast(
          t(
            `Đã tạo link rút gọn roarcoffee.vn/s/${d.link.slug}!`,
            `Created short link roarcoffee.vn/s/${d.link.slug}!`
          )
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    const res = await apiFetch(`/api/short-links/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setLinks((prev) => prev.filter((l) => l.id !== id));
      if (qrLink?.id === id) setQrLink(null);
      showToast(t('Đã xóa link rút gọn.', 'Short link removed.'));
    }
  };

  const handleCopy = async (link: ShortLinkRecord, useLiveOrigin = false) => {
    const text = useLiveOrigin ? getLiveTestUrl(link.slug) : getDisplayShortUrl(link.slug);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(link.id);
      showToast(t(`Đã sao chép: ${text}`, `Copied: ${text}`));
      window.setTimeout(() => setCopiedId((cur) => (cur === link.id ? null : cur)), 2000);
    } catch {
      showToast(text);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      {!compact && (
        <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-3">
              <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
              <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
                ROAR BRANDED SHORTENER
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {t('Rút Gọn Link Thương Hiệu roarcoffee.vn/s/xxx', 'Branded Short URL Studio — roarcoffee.vn/s/xxx')}
            </h1>
            <p className="text-xs sm:text-sm text-[#F8F5EF]/80 leading-relaxed">
              {t(
                'Tùy biến đuôi link theo chiến dịch, đối tác hoặc sản phẩm kiểu bit.ly mang tên miền riêng ROAR COFFEE, tự động đếm lượt click và tạo mã QR in lên bao bì/thiệp.',
                'Create custom branded roarcoffee.vn/s/xxx links for campaigns, partner proposals, and packaging QR codes with real-time click analytics.'
              )}
            </p>
          </div>
          <div className="rounded-xl bg-black/25 border border-white/15 px-4 py-3 text-right shrink-0">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#E6C987]">
              {t('Tổng link hoạt động', 'Active Short Links')}
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-white">{links.length}</p>
            <p className="text-[11px] text-white/70 font-mono">
              {links.reduce((s, l) => s + Number(l.clicks || 0), 0).toLocaleString('vi-VN')} {t('lượt click', 'clicks')}
            </p>
          </div>
        </div>
      )}

      {/* Create Short Link Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Tạo Đường Dẫn Rút Gọn Mới', 'Create Branded Short Link')}</span>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_DESTINATIONS.map((q) => (
              <button
                key={q.slug}
                type="button"
                onClick={() => {
                  setTargetUrl(q.url);
                  setTitle(t(q.labelVi, q.labelEn));
                  setCustomSlug(`${q.slug}-${Math.floor(10 + Math.random() * 89)}`);
                }}
                className="px-2 py-1 rounded-md bg-[#F8F5EF] dark:bg-[#0E1512] hover:bg-[#00552B] hover:text-white border border-[#202020]/10 dark:border-white/10 text-[11px] font-semibold cursor-pointer transition-colors"
              >
                + {t(q.labelVi, q.labelEn)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
          <div className="lg:col-span-5">
            <label className="block font-semibold mb-1">
              {t('URL gốc cần rút gọn *', 'Destination URL *')}
            </label>
            <input
              type="text"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder={t('https://roarcoffee.vn/product/... hoặc /shop', 'https://roarcoffee.vn/product/... or /shop')}
              className="w-full px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>

          <div className="lg:col-span-4">
            <label className="block font-semibold mb-1">
              {t('Tên rút gọn (để trống để tự sinh)', 'Custom Alias (blank = auto)')}
            </label>
            <div className="flex items-center rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] overflow-hidden">
              <span className="px-2.5 py-2.5 bg-[#003D25]/10 dark:bg-white/5 text-[#003D25] dark:text-[#E6C987] font-mono text-[11px] font-bold border-r border-[#202020]/10 dark:border-white/10 shrink-0">
                roarcoffee.vn/s/
              </span>
              <input
                type="text"
                value={customSlug}
                onChange={(e) => setCustomSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))}
                placeholder="tet-2026"
                maxLength={48}
                className="w-full px-2.5 py-2.5 bg-transparent font-mono font-semibold focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="block font-semibold mb-1">
              {t('Ghi chú / Tên chiến dịch', 'Campaign Label')}
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('VD: Sale Quà Tết DN', 'e.g. Corporate Tet Promo')}
              className="w-full px-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]"
            />
          </div>
        </div>

        {error && (
          <p className="text-xs font-semibold text-red-600 dark:text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-lg">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t(
              'Hỗ trợ cả đường dẫn nội bộ (/shop, /de-xuat/...) và liên kết https:// bên ngoài an toàn.',
              'Supports internal paths (/shop, /de-xuat/...) and safe external https:// URLs.'
            )}
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#E6C987]" />
            <span>{submitting ? t('Đang tạo...', 'Creating...') : t('Rút Gọn Link Ngay', 'Shorten URL Now')}</span>
          </button>
        </div>
      </form>

      {/* QR Code Preview Modal Strip */}
      {qrLink && (
        <div className="bg-[#003D25] text-[#F8F5EF] rounded-2xl border border-[#C6A667]/40 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-white p-2.5 rounded-xl shrink-0">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&margin=6&color=003D25&data=${encodeURIComponent(getDisplayShortUrl(qrLink.slug))}`}
                alt={`QR ${qrLink.slug}`}
                className="w-28 h-28 object-contain"
              />
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-mono uppercase text-[#E6C987]">QR CODE · ROAR SHORT LINK</p>
              <p className="text-base font-bold font-mono text-white">roarcoffee.vn/s/{qrLink.slug}</p>
              <p className="text-xs text-white/75 break-all">→ {qrLink.target_url}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setQrLink(null)}
            className="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
          >
            {t('Đóng QR', 'Close QR')}
          </button>
        </div>
      )}

      {/* Existing Short Links List */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-[#202020]/10 dark:border-white/10 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#202020] dark:text-[#F1EFEA]">
            {t(`Danh Sách Link Đã Rút Gọn (${links.length})`, `Shortened Links (${links.length})`)}
          </h3>
          <span className="text-[11px] font-mono text-[#00552B] dark:text-[#C6A667]">
            roarcoffee.vn/s/*
          </span>
        </div>

        {loading ? (
          <div className="p-6 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Đang tải danh sách link...', 'Loading short links...')}
          </div>
        ) : links.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#202020]/60 dark:text-[#F1EFEA]/60">
            {t('Chưa có link rút gọn nào. Hãy tạo link đầu tiên ở khung phía trên!', 'No short links yet. Create your first one above!')}
          </div>
        ) : (
          <div className="divide-y divide-[#202020]/8 dark:divide-white/10">
            {links.map((link) => (
              <div
                key={link.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`/s/${link.slug}`}
                      className="font-mono font-bold text-sm text-[#00552B] dark:text-[#E6C987] hover:underline"
                    >
                      roarcoffee.vn/s/{link.slug}
                    </a>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#003D25] dark:text-[#E6C987] font-mono text-[10px] font-bold">
                      <MousePointerClick className="w-3 h-3" />
                      {Number(link.clicks || 0).toLocaleString('vi-VN')} clicks
                    </span>
                  </div>
                  <p className="font-semibold text-[#202020] dark:text-[#F1EFEA] truncate">{link.title}</p>
                  <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 truncate">
                    → {link.target_url}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(link, false)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === link.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedId === link.id ? t('Đã chép', 'Copied') : t('Chép link', 'Copy')}</span>
                  </button>

                  <a
                    href={`/s/${link.slug}`}
                    className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 font-semibold inline-flex items-center gap-1 hover:border-[#00552B]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t('Mở thử', 'Test')}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setQrLink(link)}
                    className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] cursor-pointer"
                    title={t('Hiện mã QR', 'Show QR Code')}
                  >
                    <QrCode className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(link.id)}
                    className="p-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-[#202020]/50 hover:text-red-600 hover:border-red-300 cursor-pointer"
                    title={t('Xóa link', 'Delete link')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
