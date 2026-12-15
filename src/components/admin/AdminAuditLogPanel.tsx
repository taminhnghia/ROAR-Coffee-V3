import React, { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import type { AdminAuditLogRecord } from '../../lib/staticProSuiteRuntime';

const CATEGORY_TABS = [
  { id: 'all', vi: 'Tất cả', en: 'All' },
  { id: 'inventory', vi: 'Kho & PO', en: 'Inventory & PO' },
  { id: 'wallet', vi: 'Ví & Điểm', en: 'Wallet & Points' },
  { id: 'b2b_credit', vi: 'Công nợ & VAT', en: 'B2B Credit & VAT' },
  { id: 'coa', vi: 'Chứng thư COA', en: 'COA' },
  { id: 'rma', vi: 'Hỗ trợ RMA', en: 'RMA Support' },
  { id: 'booking', vi: 'Lịch Cupping', en: 'Cupping Tour' },
];

export const AdminAuditLogPanel: React.FC = () => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();
  const [logs, setLogs] = useState<AdminAuditLogRecord[]>([]);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/admin/audit-logs');
      const data = await res.json();
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((l) => {
      if (category !== 'all' && l.category !== category) return false;
      if (!q) return true;
      return (
        l.actor_email.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.detail.toLowerCase().includes(q)
      );
    });
  }, [logs, category, query]);

  const handleExportCsv = () => {
    const header = ['ID', 'Timestamp', 'Actor', 'Category', 'Action', 'Target', 'Detail'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      header.join(','),
      ...filtered.map((l) =>
        [l.id, l.created_at, l.actor_email, l.category, l.action, l.target, l.detail].map(esc).join(',')
      ),
    ].join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ROAR-Audit-Log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('Đã xuất file nhật ký kiểm toán CSV.', 'Exported Audit Log CSV.'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#111111] dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            <span>{t('Nhật Ký Kiểm Toán Hệ Thống (Admin Audit Log)', 'Admin Audit Log & Activity Trail')}</span>
          </h2>
          <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-0.5">
            {t('Ghi nhận tự động mọi thao tác quản trị quan trọng kèm tài khoản thực hiện và dấu thời gian.', 'Chronological record of sensitive administrative operations with actor and timestamp.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t('Làm mới', 'Refresh')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Xuất CSV', 'Export CSV')}</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFEAE0] dark:bg-white/8">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                category === tab.id
                  ? 'bg-white dark:bg-[#17261F] text-[#00552B] dark:text-[#C6A667] shadow-xs'
                  : 'text-[#202020]/70 dark:text-white/70'
              }`}
            >
              {lang === 'en' ? tab.en : tab.vi}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-[#202020]/45 dark:text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('Tìm theo email, mã phiếu, hành động...', 'Search actor, target, action...')}
            className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14201A] text-xs"
          />
        </div>
      </div>

      {/* Audit Table */}
      <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#202020]/10 dark:border-white/10 bg-[#F8F5EF] dark:bg-white/5 text-[#202020]/65 dark:text-white/65">
                <th className="py-2.5 px-4 font-semibold">{t('Thời gian', 'Timestamp')}</th>
                <th className="py-2.5 px-3 font-semibold">{t('Quản trị viên', 'Actor')}</th>
                <th className="py-2.5 px-3 font-semibold">{t('Phân hệ', 'Module')}</th>
                <th className="py-2.5 px-3 font-semibold">{t('Hành động', 'Action')}</th>
                <th className="py-2.5 px-3 font-semibold">{t('Đối tượng', 'Target')}</th>
                <th className="py-2.5 px-4 font-semibold">{t('Chi tiết thay đổi', 'Details')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#202020]/60">
                    {t('Đang tải nhật ký kiểm toán...', 'Loading audit trail...')}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#202020]/60">
                    {t('Không có bản ghi kiểm toán nào khớp bộ lọc.', 'No audit entries match this filter.')}
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8F5EF]/60 dark:hover:bg-white/5">
                    <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap text-[#202020]/70 dark:text-white/70">
                      {row.created_at}
                    </td>
                    <td className="py-2.5 px-3 font-mono whitespace-nowrap">{row.actor_email}</td>
                    <td className="py-2.5 px-3 font-mono uppercase text-[11px] text-[#00552B] dark:text-[#C6A667]">
                      {row.category}
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#111111] dark:text-white whitespace-nowrap">
                      {row.action}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">{row.target || '—'}</td>
                    <td className="py-2.5 px-4 text-[#202020]/75 dark:text-white/75">{row.detail}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
