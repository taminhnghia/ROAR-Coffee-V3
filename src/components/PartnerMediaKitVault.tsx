import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Copy, Download, ExternalLink, FileText, FolderOpen, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';

interface MediaKitAsset {
  id: number;
  asset_code: string;
  title: string;
  category: string;
  format_label: string;
  summary: string;
  file_url: string;
  script_body: string;
  updated_label: string;
  downloads: number;
}

const CATEGORIES = [
  { id: 'all', labelVi: 'Tất cả tài liệu', labelEn: 'All Assets' },
  { id: 'spec_sheet', labelVi: 'Spec Sheet Hạt', labelEn: 'Bean Spec Sheets' },
  { id: 'posm', labelVi: 'Standee & POSM', labelEn: 'POSM & Standees' },
  { id: 'sales_script', labelVi: 'Kịch Bản Bán Hàng', labelEn: 'Sales Playbooks' },
  { id: 'brew_guide', labelVi: 'Hướng Dẫn Chiết Xuất', labelEn: 'Brewing Guides' },
];

export const PartnerMediaKitVault: React.FC<{ adminMode?: boolean }> = ({ adminMode = false }) => {
  const { t, localePath } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [assets, setAssets] = useState<MediaKitAsset[]>([]);
  const [catFilter, setCatFilter] = useState('all');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('spec_sheet');
  const [formatLabel, setFormatLabel] = useState('PDF · A4');
  const [summary, setSummary] = useState('');
  const [fileUrl, setFileUrl] = useState('/chung-thu-coa');
  const [scriptBody, setScriptBody] = useState('');

  const loadAssets = async () => {
    const res = await apiFetch('/api/specialty/media-kit');
    if (res.ok) {
      const d = await res.json();
      setAssets(Array.isArray(d.assets) ? d.assets : []);
    }
  };

  useEffect(() => {
    void loadAssets();
  }, []);

  const filtered = assets.filter((a) => (catFilter === 'all' ? true : a.category === catFilter));

  const handleTrackDownload = async (asset: MediaKitAsset) => {
    await apiFetch(`/api/specialty/media-kit/${asset.id}/download`, { method: 'POST' }).catch(() => {});
    setAssets((prev) => prev.map((a) => (a.id === asset.id ? { ...a, downloads: (a.downloads || 0) + 1 } : a)));
  };

  const handleCopyScript = (asset: MediaKitAsset) => {
    navigator.clipboard?.writeText(asset.script_body || asset.summary).catch(() => {});
    void handleTrackDownload(asset);
    showToast(t(`Đã sao chép nội dung từ ${asset.asset_code}!`, `Copied script from ${asset.asset_code}!`));
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const res = await apiFetch('/api/specialty/media-kit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim(),
        category,
        format_label: formatLabel.trim(),
        summary: summary.trim(),
        file_url: fileUrl.trim(),
        script_body: scriptBody.trim(),
      }),
    });
    if (res.ok) {
      setTitle('');
      setSummary('');
      setScriptBody('');
      showToast(t('Đã đăng tài liệu mới lên Kho Đối Tác!', 'Published new asset to Partner Vault!'));
      void loadAssets();
    } else {
      const d = await res.json().catch(() => ({}));
      showToast(d.error || t('Không thể lưu tài liệu.', 'Failed to save asset.'));
    }
  };

  const handleDelete = async (id: number) => {
    const res = await apiFetch(`/api/specialty/media-kit/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setAssets((prev) => prev.filter((a) => a.id !== id));
      showToast(t('Đã xóa tài liệu khỏi kho.', 'Asset removed.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/35 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <AdaptiveLogo variant="horizontal" surface="dark" darkTone="gold" size="2xs" />
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6C987] font-bold">
              PARTNER MEDIA KIT & SALES ENABLEMENT VAULT
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold">
            {t('Kho Tài Liệu Bán Hàng, Spec Sheet & POSM Dành Cho Đại Lý / Quán', 'Partner Media Kit, Spec Sheets & Sales Enablement Vault')}
          </h2>
          <p className="text-xs text-[#F8F5EF]/80 max-w-2xl">
            {t(
              'Bộ công cụ chuẩn hóa thương hiệu giúp Đại lý, CTV và Chủ quán đối tác triển khai bán hàng chuyên nghiệp: thông số kỹ thuật hạt, mẫu standee đặt quầy, kịch bản chốt khách và SOP pha chế.',
              'Centralized brand & sales assets for distributors and cafes: technical bean specs, counter POSM templates, B2B sales scripts, and barista brew guides.'
            )}
          </p>
        </div>
        <div className="rounded-xl bg-black/25 border border-white/15 px-4 py-3 text-right shrink-0">
          <p className="text-[10px] font-mono uppercase text-[#E6C987]">{t('TỔNG TÀI NGUYÊN', 'ACTIVE ASSETS')}</p>
          <p className="text-2xl font-bold font-mono">{assets.length}</p>
        </div>
      </div>

      {adminMode && (
        <form onSubmit={handleCreateAsset} className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 space-y-3 text-xs">
          <p className="text-sm font-bold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Đăng Tài Liệu / Kịch Bản Mới Cho Đối Tác', 'Upload New Partner Resource')}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('Tiêu đề tài liệu *', 'Resource Title *')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]">
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>{t(c.labelVi, c.labelEn)}</option>
              ))}
            </select>
            <input type="text" value={formatLabel} onChange={(e) => setFormatLabel(e.target.value)} placeholder="PDF · A4 / Playbook" className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input type="text" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder={t('Mô tả tóm tắt nội dung...', 'Summary...')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
            <input type="text" value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} placeholder={t('Đường dẫn mở (/chung-thu-coa hoặc https://...)', 'Target path or https:// URL')} className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512] font-mono" />
          </div>
          <textarea rows={2} value={scriptBody} onChange={(e) => setScriptBody(e.target.value)} placeholder={t('Kịch bản tư vấn / Ghi chú sao chép nhanh...', 'Copyable sales script / technical note...')} className="w-full px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-[#F8F5EF] dark:bg-[#0E1512]" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#00552B] text-white font-bold cursor-pointer">
            {t('Xuất Bản Tài Liệu', 'Publish Resource')}
          </button>
        </form>
      )}

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5 text-xs">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCatFilter(c.id)}
            className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${
              catFilter === c.id
                ? 'bg-[#00552B] text-white'
                : 'bg-white dark:bg-[#16221C] border border-[#202020]/12 dark:border-white/12'
            }`}
          >
            {t(c.labelVi, c.labelEn)}
          </button>
        ))}
      </div>

      {/* Assets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((a) => (
          <div key={a.id} className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/12 dark:border-white/12 p-5 flex flex-col justify-between gap-4 text-xs">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/20 text-[#003D25] dark:text-[#E6C987]">
                    {a.asset_code}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#0E1512]">
                    {a.format_label}
                  </span>
                  <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55">Cập nhật {a.updated_label}</span>
                </div>
                {adminMode && (
                  <button type="button" onClick={() => void handleDelete(a.id)} className="p-1 text-red-500 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <h3 className="text-base font-bold flex items-center gap-1.5">
                {a.category === 'sales_script' ? <Sparkles className="w-4 h-4 text-[#C6A667] shrink-0" /> : a.category === 'brew_guide' ? <BookOpen className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" /> : <FileText className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />}
                <span>{a.title}</span>
              </h3>
              <p className="text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">{a.summary}</p>
              {a.script_body && (
                <div className="p-3 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 text-[11px] leading-relaxed">
                  {a.script_body}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#202020]/10 dark:border-white/10">
              <span className="font-mono text-[11px] text-[#202020]/55 dark:text-[#F1EFEA]/55 inline-flex items-center gap-1">
                <Download className="w-3.5 h-3.5" /> {a.downloads} {t('lượt dùng', 'uses')}
              </span>
              <div className="flex items-center gap-2">
                {a.script_body && (
                  <button
                    type="button"
                    onClick={() => handleCopyScript(a)}
                    className="px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 font-semibold inline-flex items-center gap-1 cursor-pointer hover:bg-black/5"
                  >
                    <Copy className="w-3 h-3" /> {t('Chép nội dung', 'Copy Text')}
                  </button>
                )}
                {(() => {
                  const rawUrl = (a.file_url || '').trim();
                  const resolvedUrl =
                    rawUrl === '/tinh-loi-nhuan-quan'
                      ? '/du-toan-quan-cafe'
                      : rawUrl === '/b2b-wholesale'
                        ? '/partners'
                        : rawUrl;
                  if (resolvedUrl.startsWith('/')) {
                    return (
                      <Link
                        to={localePath(resolvedUrl)}
                        onClick={() => void handleTrackDownload(a)}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <FolderOpen className="w-3.5 h-3.5" /> {t('Mở bộ công cụ', 'Open Tool')}
                      </Link>
                    );
                  }
                  if (resolvedUrl.startsWith('https://') || resolvedUrl.startsWith('http://')) {
                    return (
                      <a
                        href={resolvedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => void handleTrackDownload(a)}
                        className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-bold inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> {t('Tải tài liệu', 'Download')}
                      </a>
                    );
                  }
                  return null;
                })()}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
