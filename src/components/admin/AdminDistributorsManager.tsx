import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';

export interface DistributorInquiryRecord {
  id: number;
  inquiry_type: string;
  company_name?: string;
  contact_name: string;
  email: string;
  phone: string;
  country?: string;
  business_type?: string;
  product_sku?: string;
  packaging_option?: string;
  estimated_volume?: string;
  message?: string;
  status: 'new' | 'reviewing' | 'quoted' | 'closed' | string;
  admin_notes?: string;
  quoted_price?: string;
  created_at?: string;
}

interface AdminDistributorsManagerProps {
  inquiries: DistributorInquiryRecord[];
  onRefresh: () => void | Promise<void>;
}

const DISTRIBUTOR_STATUS_META: Record<
  string,
  { vi: string; en: string; badgeCls: string }
> = {
  new: {
    vi: 'Mới đăng ký',
    en: 'New Application',
    badgeCls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border-amber-300/70 dark:border-amber-700/60',
  },
  reviewing: {
    vi: 'Đang thẩm định',
    en: 'Under Review',
    badgeCls: 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border-sky-300/70 dark:border-sky-700/60',
  },
  quoted: {
    vi: 'Đã gửi chính sách',
    en: 'Policy Sent',
    badgeCls: 'bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-200 border-purple-300/70 dark:border-purple-700/60',
  },
  closed: {
    vi: 'Đại lý chính thức',
    en: 'Approved Partner',
    badgeCls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-300/70 dark:border-emerald-700/60',
  },
};

export function isDistributorInquiry(inq: DistributorInquiryRecord): boolean {
  const type = String(inq.inquiry_type || '').toLowerCase();
  const biz = String(inq.business_type || '').toLowerCase();
  const msg = String(inq.message || '').toLowerCase();
  return (
    type === 'wholesale_partner' ||
    biz.includes('đại lý') ||
    biz.includes('distributor') ||
    msg.includes('đăng ký đại lý phân phối') ||
    msg.includes('đại lý phân phối')
  );
}

interface ParsedDistributorMeta {
  refCode: string;
  tierLabel: string;
  tierKey: 'district' | 'province' | 'regional' | 'other';
  province: string;
  channel: string;
  monthlyKg: number;
  volumeLabel: string;
  notes: string;
}

function parseDistributorMeta(inq: DistributorInquiryRecord): ParsedDistributorMeta {
  const msg = String(inq.message || '');
  const parts = msg.split('|').map((s) => s.trim());
  const pick = (prefix: string) => {
    const found = parts.find((p) => p.toLowerCase().startsWith(prefix.toLowerCase()));
    return found ? found.slice(prefix.length).trim() : '';
  };

  const tierFromMsg = pick('Hạng đăng ký:');
  const rawTier = tierFromMsg || String(inq.business_type || '').replace(/^Đại lý phân phối\s*·?\s*/i, '').trim() || 'Đại lý phân phối';
  const tierLower = rawTier.toLowerCase();
  let tierKey: ParsedDistributorMeta['tierKey'] = 'other';
  if (tierLower.includes('tổng đại lý') || tierLower.includes('vùng') || tierLower.includes('regional')) {
    tierKey = 'regional';
  } else if (tierLower.includes('tỉnh') || tierLower.includes('province')) {
    tierKey = 'province';
  } else if (tierLower.includes('huyện') || tierLower.includes('điểm bán') || tierLower.includes('district')) {
    tierKey = 'district';
  }

  const province =
    pick('Tỉnh/TP:') ||
    (inq.country && inq.country !== 'Vietnam' ? inq.country : '') ||
    inq.country ||
    'Việt Nam';

  const channel = pick('Kênh phân phối:') || 'Bán sỉ & Phân phối';
  const volumeLabel = pick('Sản lượng dự kiến:') || inq.estimated_volume || '—';
  const kgMatch = volumeLabel.match(/(\d+(?:[.,]\d+)?)/);
  const monthlyKg = kgMatch ? Math.round(parseFloat(kgMatch[1].replace(',', '.'))) : 0;
  const notes = pick('Ghi chú:') || (tierFromMsg ? '' : msg);

  return {
    refCode: `DL-${String(inq.id).slice(-6)}`,
    tierLabel: rawTier,
    tierKey,
    province,
    channel,
    monthlyKg,
    volumeLabel,
    notes,
  };
}

export const AdminDistributorsManager: React.FC<AdminDistributorsManagerProps> = ({
  inquiries,
  onRefresh,
}) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // Tracking modal state
  const [selected, setSelected] = useState<DistributorInquiryRecord | null>(null);
  const [editStatus, setEditStatus] = useState<string>('reviewing');
  const [editQuotedPrice, setEditQuotedPrice] = useState<string>('');
  const [editAdminNotes, setEditAdminNotes] = useState<string>('');
  const [savingDetail, setSavingDetail] = useState(false);

  // Quick Add manual distributor modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newProvince, setNewProvince] = useState('');
  const [newTier, setNewTier] = useState('Đại lý Cấp Tỉnh (Chiết khấu 26% – 30%)');
  const [newChannel, setNewChannel] = useState('Nhà phân phối FMCG / Chuỗi quán');
  const [newMonthlyKg, setNewMonthlyKg] = useState('180');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);

  const distributorRows = useMemo(
    () =>
      inquiries
        .filter(isDistributorInquiry)
        .map((inq) => ({ inq, meta: parseDistributorMeta(inq) })),
    [inquiries]
  );

  const stats = useMemo(() => {
    let newCount = 0;
    let inProgressCount = 0;
    let approvedCount = 0;
    let totalMonthlyKg = 0;
    for (const { inq, meta } of distributorRows) {
      if (inq.status === 'new') newCount += 1;
      else if (inq.status === 'reviewing' || inq.status === 'quoted') inProgressCount += 1;
      else if (inq.status === 'closed') approvedCount += 1;
      totalMonthlyKg += meta.monthlyKg;
    }
    return {
      total: distributorRows.length,
      newCount,
      inProgressCount,
      approvedCount,
      totalMonthlyKg,
    };
  }, [distributorRows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return distributorRows.filter(({ inq, meta }) => {
      if (statusFilter !== 'all' && inq.status !== statusFilter) return false;
      if (tierFilter !== 'all' && meta.tierKey !== tierFilter) return false;
      if (q) {
        const hay = [
          meta.refCode,
          inq.contact_name,
          inq.company_name,
          inq.phone,
          inq.email,
          meta.province,
          meta.tierLabel,
          meta.channel,
          inq.quoted_price,
          inq.admin_notes,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [distributorRows, search, statusFilter, tierFilter]);

  const openTrackingModal = (inq: DistributorInquiryRecord) => {
    setSelected(inq);
    setEditStatus(inq.status || 'new');
    setEditQuotedPrice(inq.quoted_price || '');
    setEditAdminNotes(inq.admin_notes || '');
  };

  const handleQuickStatus = async (inq: DistributorInquiryRecord, nextStatus: string) => {
    const res = await apiFetch(`/api/admin/b2b/${inq.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: nextStatus,
        quotedPrice: inq.quoted_price || '',
        adminNotes: inq.admin_notes || '',
      }),
    });
    if (res.ok) {
      showToast(t('Đã cập nhật trạng thái hồ sơ đại lý', 'Distributor status updated'));
      await onRefresh();
    } else {
      showToast(t('Không thể cập nhật trạng thái', 'Failed to update status'));
    }
  };

  const handleSaveTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSavingDetail(true);
    try {
      const res = await apiFetch(`/api/admin/b2b/${selected.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: editStatus,
          quotedPrice: editQuotedPrice.trim(),
          adminNotes: editAdminNotes.trim(),
        }),
      });
      if (res.ok) {
        showToast(t('Đã lưu hồ sơ theo dõi đại lý', 'Saved distributor tracking details'));
        setSelected(null);
        await onRefresh();
      } else {
        showToast(t('Lỗi lưu hồ sơ theo dõi', 'Could not save tracking update'));
      }
    } finally {
      setSavingDetail(false);
    }
  };

  const handleDelete = async (inq: DistributorInquiryRecord) => {
    const res = await apiFetch(`/api/admin/b2b/${inq.id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    if (res.ok) {
      showToast(t('Đã xóa hồ sơ đại lý', 'Deleted distributor record'));
      if (selected?.id === inq.id) setSelected(null);
      await onRefresh();
    }
  };

  const handleCreateManualDistributor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim() || !newProvince.trim()) {
      showToast(t('Vui lòng nhập Họ tên, SĐT và Tỉnh/TP.', 'Please fill name, phone, and province.'));
      return;
    }
    setCreating(true);
    try {
      const msg = [
        '[ĐĂNG KÝ ĐẠI LÝ PHÂN PHỐI]',
        `Hạng đăng ký: ${newTier}`,
        `Tỉnh/TP: ${newProvince.trim()}`,
        `Kênh phân phối: ${newChannel}`,
        `Sản lượng dự kiến: ${Number(newMonthlyKg) || 50} kg/tháng`,
        newNotes.trim() ? `Ghi chú: ${newNotes.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' | ');

      const res = await apiFetch('/api/b2b/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inquiryType: 'wholesale_partner',
          contactName: newName.trim(),
          email: newEmail.trim() || `daily.${newPhone.replace(/\D/g, '')}@roarcoffee.vn`,
          phone: newPhone.trim(),
          companyName: newCompany.trim() || `${newName.trim()} (${newProvince.trim()})`,
          businessType: `Đại lý phân phối · ${newTier.split('(')[0].trim()}`,
          estimatedVolume: `${Number(newMonthlyKg) || 50} kg/tháng`,
          country: newProvince.trim(),
          message: msg,
        }),
      });
      if (res.ok) {
        showToast(t('Đã thêm hồ sơ Đại lý Phân phối mới', 'Added new distributor record'));
        setAddOpen(false);
        setNewName('');
        setNewPhone('');
        setNewEmail('');
        setNewCompany('');
        setNewProvince('');
        setNewNotes('');
        await onRefresh();
      } else {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || t('Không thể thêm hồ sơ đại lý', 'Failed to create distributor record'));
      }
    } finally {
      setCreating(false);
    }
  };

  const handleAppendLog = (snippet: string) => {
    const stamp = new Date().toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    const line = `[${stamp}] ${snippet}`;
    setEditAdminNotes((prev) => (prev.trim() ? `${line}\n${prev.trim()}` : line));
  };

  const handleExportCsv = () => {
    const header = [
      'Mã hồ sơ',
      'Ngày đăng ký',
      'Họ tên đại diện',
      'Đơn vị / Công ty',
      'SĐT',
      'Email',
      'Tỉnh/TP',
      'Hạng đại lý',
      'Kênh phân phối',
      'Sản lượng dự kiến',
      'Trạng thái',
      'Chính sách / Chiết khấu',
      'Nhật ký theo dõi',
    ];
    const csvEscape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredRows.map(({ inq, meta }) => [
      meta.refCode,
      String(inq.created_at || '').slice(0, 16),
      inq.contact_name || '',
      inq.company_name || '',
      inq.phone || '',
      inq.email || '',
      meta.province,
      meta.tierLabel,
      meta.channel,
      meta.volumeLabel,
      DISTRIBUTOR_STATUS_META[inq.status]?.vi || inq.status,
      inq.quoted_price || '',
      (inq.admin_notes || '').replace(/\n+/g, ' ; '),
    ]);
    const csv = `\uFEFF${[header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `roar-dai-ly-phan-phoi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t(`Đã xuất ${filteredRows.length} hồ sơ đại lý ra file CSV`, `Exported ${filteredRows.length} distributors to CSV`));
  };

  const handleRefreshClick = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <Store className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
            <span>{t('Quản lý Đại lý Phân phối & Theo dõi Hồ sơ', 'Distributor Applications & Partner Tracking')}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t(
              'Tiếp nhận đăng ký từ trang /dai-ly, thẩm định khu vực độc quyền, gắn mức chiết khấu và ghi nhật ký chăm sóc đại lý.',
              'Manage applications from /dai-ly, review regional territories, assign wholesale tiers, and log follow-ups.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefreshClick}
            disabled={refreshing}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{t('Làm mới', 'Refresh')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('Xuất CSV', 'Export CSV')}</span>
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('Thêm đại lý', 'Add Distributor')}</span>
          </button>
        </div>
      </div>

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-3.5">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t('Tổng hồ sơ Đại lý', 'Total Applications')}
          </p>
          <p className="text-xl font-bold font-mono text-slate-900 dark:text-slate-50 mt-0.5 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-amber-200/80 dark:border-amber-800/50 p-3.5">
          <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
            {t('Mới đăng ký (Chờ xử lý)', 'New / Pending Review')}
          </p>
          <p className="text-xl font-bold font-mono text-amber-700 dark:text-amber-300 mt-0.5 tabular-nums">
            {stats.newCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-sky-200/80 dark:border-sky-800/50 p-3.5">
          <p className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
            {t('Đang thẩm định & Báo giá', 'Reviewing & Quoted')}
          </p>
          <p className="text-xl font-bold font-mono text-sky-700 dark:text-sky-300 mt-0.5 tabular-nums">
            {stats.inProgressCount}
          </p>
        </div>
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-emerald-200/80 dark:border-emerald-800/50 p-3.5">
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            {t('Đại lý chính thức · Sản lượng', 'Approved · Monthly Volume')}
          </p>
          <p className="text-xl font-bold font-mono text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
            {stats.approvedCount}{' '}
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              · {stats.totalMonthlyKg.toLocaleString('vi-VN')} kg/th
            </span>
          </p>
        </div>
      </div>

      {/* Compact 1-Row Search & Filters */}
      <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-3 flex flex-col md:flex-row md:items-center gap-2.5 text-xs">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Tìm tên đại lý, công ty, SĐT, Tỉnh/TP, mã DL-...', 'Search name, company, phone, province...')}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-slate-900 dark:text-slate-50"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-slate-800 dark:text-slate-100 font-medium"
          >
            <option value="all">{t('Tất cả trạng thái', 'All Statuses')}</option>
            {Object.entries(DISTRIBUTOR_STATUS_META).map(([k, v]) => (
              <option key={k} value={k}>
                {lang === 'en' ? v.en : v.vi}
              </option>
            ))}
          </select>

          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-slate-800 dark:text-slate-100 font-medium"
          >
            <option value="all">{t('Tất cả hạng đại lý', 'All Tiers')}</option>
            <option value="district">{t('Đại lý Cấp Huyện / Điểm bán', 'District / Retail Partner')}</option>
            <option value="province">{t('Đại lý Cấp Tỉnh', 'Provincial Distributor')}</option>
            <option value="regional">{t('Tổng Đại Lý Vùng', 'Regional Master Distributor')}</option>
          </select>
        </div>
      </div>

      {/* Distributor List */}
      {filteredRows.length === 0 ? (
        <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-10 text-center space-y-2">
          <Store className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {distributorRows.length === 0
              ? t('Chưa có hồ sơ đăng ký Đại lý Phân phối nào.', 'No distributor applications yet.')
              : t('Không có hồ sơ đại lý nào khớp bộ lọc hiện tại.', 'No distributor records match your filters.')}
          </p>
          <p className="text-[11px] text-slate-400">
            {t('Hồ sơ gửi từ trang /dai-ly sẽ tự động hiển thị tại đây để bạn duyệt và theo dõi.', 'Submissions from /dai-ly appear here automatically for approval and tracking.')}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Compact Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredRows.map(({ inq, meta }) => {
              const st = DISTRIBUTOR_STATUS_META[inq.status] || DISTRIBUTOR_STATUS_META.new;
              return (
                <div
                  key={inq.id}
                  className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] p-3.5 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] font-bold text-[#00552B] dark:text-[#C6A667]">
                        {meta.refCode} · {String(inq.created_at || '').slice(0, 10)}
                      </p>
                      <p className="font-bold text-slate-900 dark:text-slate-50 truncate">
                        {inq.contact_name || inq.company_name}
                      </p>
                      {inq.company_name && inq.company_name !== inq.contact_name && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{inq.company_name}</p>
                      )}
                    </div>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold shrink-0 ${st.badgeCls}`}>
                      {lang === 'en' ? st.en : st.vi}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" />
                      {meta.province}
                    </span>
                    <span className="font-mono font-semibold">{meta.volumeLabel}</span>
                    <span>{inq.phone}</span>
                  </div>

                  <p className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium truncate">
                    {meta.tierLabel}
                  </p>

                  {inq.quoted_price && (
                    <p className="text-[11px] bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 px-2 py-1 rounded">
                      {t('Chính sách:', 'Policy:')} {inq.quoted_price}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#263A31]">
                    <select
                      value={inq.status}
                      onChange={(e) => handleQuickStatus(inq, e.target.value)}
                      className="border border-slate-200 dark:border-[#2C4238] rounded px-2 py-1 bg-white dark:bg-[#23362E] text-[11px] dark:text-slate-50"
                    >
                      {Object.entries(DISTRIBUTOR_STATUS_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {lang === 'en' ? v.en : v.vi}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => openTrackingModal(inq)}
                      className="px-2.5 py-1 rounded-lg bg-[#00552B] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {t('Theo dõi & Duyệt', 'Track & Edit')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Clean Tracking Table */}
          <div className="hidden md:block bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-[#1D2D26] border-b border-slate-200 dark:border-[#2C4238] text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="p-3 text-left whitespace-nowrap">{t('Mã / Ngày', 'Ref / Date')}</th>
                  <th className="p-3 text-left">{t('Đại lý & Liên hệ', 'Distributor & Contact')}</th>
                  <th className="p-3 text-left">{t('Khu vực & Hạng đăng ký', 'Territory & Tier')}</th>
                  <th className="p-3 text-left whitespace-nowrap">{t('Sản lượng & Kênh', 'Volume & Channel')}</th>
                  <th className="p-3 text-left">{t('Trạng thái & Chính sách', 'Status & Policy')}</th>
                  <th className="p-3 text-right whitespace-nowrap">{t('Theo dõi', 'Actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#263A31]">
                {filteredRows.map(({ inq, meta }) => {
                  const st = DISTRIBUTOR_STATUS_META[inq.status] || DISTRIBUTOR_STATUS_META.new;
                  const cleanPhone = String(inq.phone || '').replace(/\D/g, '');
                  return (
                    <tr key={inq.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1B2B24]/60">
                      <td className="p-3 align-top whitespace-nowrap">
                        <div className="font-mono font-bold text-[#00552B] dark:text-[#C6A667]">{meta.refCode}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {String(inq.created_at || '').slice(0, 16)}
                        </div>
                      </td>
                      <td className="p-3 align-top">
                        <div className="font-bold text-slate-900 dark:text-slate-50">{inq.contact_name || '—'}</div>
                        {inq.company_name && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3 opacity-60 shrink-0" />
                            <span className="truncate max-w-[200px]">{inq.company_name}</span>
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                          <a href={`tel:${cleanPhone}`} className="hover:text-[#00552B] font-mono">
                            {inq.phone}
                          </a>
                          <span>·</span>
                          <span className="truncate max-w-[170px]">{inq.email}</span>
                        </div>
                      </td>
                      <td className="p-3 align-top">
                        <div className="font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                          <span>{meta.province}</span>
                        </div>
                        <div className="text-[11px] text-[#00552B] dark:text-[#C6A667] font-medium mt-0.5 max-w-[220px] truncate" title={meta.tierLabel}>
                          {meta.tierLabel}
                        </div>
                      </td>
                      <td className="p-3 align-top">
                        <div className="font-mono font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap">
                          {meta.volumeLabel}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[170px]" title={meta.channel}>
                          {meta.channel}
                        </div>
                      </td>
                      <td className="p-3 align-top space-y-1.5">
                        <select
                          value={inq.status}
                          onChange={(e) => handleQuickStatus(inq, e.target.value)}
                          className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${st.badgeCls}`}
                        >
                          {Object.entries(DISTRIBUTOR_STATUS_META).map(([k, v]) => (
                            <option key={k} value={k} className="bg-white text-slate-900">
                              {lang === 'en' ? v.en : v.vi}
                            </option>
                          ))}
                        </select>
                        {inq.quoted_price && (
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium truncate max-w-[190px]" title={inq.quoted_price}>
                            {inq.quoted_price}
                          </div>
                        )}
                        {inq.admin_notes && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[190px]" title={inq.admin_notes}>
                            {inq.admin_notes.split('\n')[0]}
                          </div>
                        )}
                      </td>
                      <td className="p-3 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openTrackingModal(inq)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ClipboardList className="w-3.5 h-3.5" />
                            <span>{t('Theo dõi', 'Track')}</span>
                          </button>
                          {confirmDeleteId === inq.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDelete(inq)}
                                className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                {t('Xóa', 'Delete')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-white text-[11px] font-semibold cursor-pointer"
                              >
                                {t('Hủy', 'Cancel')}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(inq.id)}
                              className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer"
                              title={t('Xóa hồ sơ', 'Delete')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* TRACKING & FOLLOW-UP MODAL */}
      {selected && (() => {
        const meta = parseDistributorMeta(selected);
        const cleanPhone = String(selected.phone || '').replace(/\D/g, '');
        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
            <div className="bg-white dark:bg-[#16221D] rounded-2xl border border-slate-200 dark:border-[#2C4238] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#2C4238] flex items-center justify-between gap-3 sticky top-0 bg-white dark:bg-[#16221D] z-10">
                <div className="min-w-0">
                  <p className="text-[11px] font-mono font-bold text-[#00552B] dark:text-[#C6A667]">
                    {meta.refCode} · {String(selected.created_at || '').slice(0, 16)}
                  </p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                    {selected.contact_name} {selected.company_name ? `· ${selected.company_name}` : ''}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveTracking} className="p-5 space-y-4 text-xs">
                {/* Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0F1814] border border-slate-200/80 dark:border-[#263A31]">
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('Khu vực', 'Territory')}</span>
                    <span className="font-bold text-slate-900 dark:text-slate-50">{meta.province}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('Sản lượng dự kiến', 'Est. Volume')}</span>
                    <span className="font-bold font-mono text-[#00552B] dark:text-[#C6A667]">{meta.volumeLabel}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('Kênh bán', 'Channel')}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{meta.channel}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block">{t('Hạng đăng ký', 'Requested Tier')}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{meta.tierLabel}</span>
                  </div>
                </div>

                {/* Direct Contact Shortcuts */}
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`tel:${cleanPhone}`}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-semibold inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>{selected.phone}</span>
                  </a>
                  {cleanPhone && (
                    <a
                      href={`https://zalo.me/${cleanPhone}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 font-semibold inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Zalo</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <a
                    href={`mailto:${selected.email}`}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#22342C] text-slate-700 dark:text-slate-200 font-semibold inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>{selected.email}</span>
                  </a>
                </div>

                {meta.notes && (
                  <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-[#1B2B24] border border-[#C6A667]/30">
                    <p className="text-[10px] font-bold uppercase text-[#00552B] dark:text-[#C6A667] mb-1">
                      {t('Ghi chú từ đại lý đăng ký', 'Applicant Note')}
                    </p>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{meta.notes}</p>
                  </div>
                )}

                {/* Pipeline Status */}
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700 dark:text-slate-200">
                    {t('Trạng thái duyệt & theo dõi', 'Approval & Tracking Stage')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(DISTRIBUTOR_STATUS_META).map(([k, v]) => {
                      const active = editStatus === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setEditStatus(k)}
                          className={`px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#00552B] text-white border-[#00552B]'
                              : 'bg-white dark:bg-[#23362E] border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:border-[#00552B]'
                          }`}
                        >
                          {lang === 'en' ? v.en : v.vi}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Assigned Discount / Policy */}
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700 dark:text-slate-200">
                    {t('Chính sách chiết khấu / Hạn mức áp dụng', 'Assigned Discount Tier / Quota')}
                  </label>
                  <input
                    type="text"
                    value={editQuotedPrice}
                    onChange={(e) => setEditQuotedPrice(e.target.value)}
                    placeholder={t('VD: Chiết khấu 28% · Hạn mức 180kg/tháng · Độc quyền TP. Đà Nẵng', 'e.g. 28% wholesale discount · 180kg/mo')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-slate-900 dark:text-slate-50"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Chiết khấu 22% · Cấp Huyện (≥ 50kg/th)',
                      'Chiết khấu 28% · Cấp Tỉnh (≥ 150kg/th)',
                      'Chiết khấu 35% · Tổng Đại Lý Vùng (≥ 500kg/th)',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setEditQuotedPrice(preset)}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#22342C] hover:bg-[#00552B]/15 text-[10px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Follow-up Log */}
                <div className="space-y-1.5">
                  <label className="block font-bold text-slate-700 dark:text-slate-200">
                    {t('Nhật ký chăm sóc & theo dõi tiến độ', 'Follow-Up & Onboarding Log')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Đã gọi điện tư vấn chính sách đại lý',
                      'Đã gửi bộ mẫu rang thử (Sample Kit)',
                      'Đã gửi bảng giá sỉ & dự thảo hợp đồng',
                      'Đã duyệt đại lý chính thức & mở mã sỉ',
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleAppendLog(chip)}
                        className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/70 text-[10px] font-semibold text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 cursor-pointer"
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={4}
                    value={editAdminNotes}
                    onChange={(e) => setEditAdminNotes(e.target.value)}
                    placeholder={t('Ghi chú cuộc gọi, ngày gửi mẫu, tình trạng hợp đồng, KPI nhập hàng...', 'Log call notes, sample shipment, contract status, monthly KPI...')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-slate-900 dark:text-slate-50 font-mono text-[11px]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#2C4238]">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
                  >
                    {t('Đóng', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={savingDetail}
                    className="px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{savingDetail ? t('Đang lưu...', 'Saving...') : t('Lưu cập nhật theo dõi', 'Save Tracking Update')}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* ADD MANUAL DISTRIBUTOR MODAL */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-[#16221D] rounded-2xl border border-slate-200 dark:border-[#2C4238] w-full max-w-lg shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#2C4238] flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                {t('Thêm Hồ Sơ Đại Lý Phân Phối Mới', 'Add New Distributor Record')}
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateManualDistributor} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t('Họ tên đại diện *', 'Contact Name *')}</label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nguyễn Văn Minh"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('Số điện thoại *', 'Phone *')}</label>
                  <input
                    required
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="0901 234 567"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t('Tỉnh / Thành phố *', 'Province / City *')}</label>
                  <input
                    required
                    value={newProvince}
                    onChange={(e) => setNewProvince(e.target.value)}
                    placeholder="TP. Đà Nẵng"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('Công ty / Cửa hàng', 'Company / Store')}</label>
                  <input
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="NPP Minh Anh Coffee"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t('Hạng đại lý', 'Distributor Tier')}</label>
                  <select
                    value={newTier}
                    onChange={(e) => setNewTier(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                  >
                    <option value="Đại lý Cấp Huyện / Điểm bán (Chiết khấu 20% – 25%)">Đại lý Cấp Huyện / Điểm bán</option>
                    <option value="Đại lý Cấp Tỉnh (Chiết khấu 26% – 30%)">Đại lý Cấp Tỉnh</option>
                    <option value="Tổng Đại Lý Vùng (Chiết khấu 31% – 38%)">Tổng Đại Lý Vùng</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('Sản lượng dự kiến (kg/tháng)', 'Est. Monthly Volume (kg)')}</label>
                  <input
                    type="number"
                    min={10}
                    value={newMonthlyKg}
                    onChange={(e) => setNewMonthlyKg(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="partner@domain.com"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('Kênh phân phối', 'Distribution Channel')}</label>
                  <input
                    value={newChannel}
                    onChange={(e) => setNewChannel(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">{t('Ghi chú ban đầu', 'Initial Notes')}</label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder={t('Nguồn liên hệ (Zalo/Hotline), dòng cà phê quan tâm...', 'Lead source, target coffee lines...')}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-[#2C4238]">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] font-semibold cursor-pointer"
                >
                  {t('Hủy', 'Cancel')}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {creating ? t('Đang tạo...', 'Creating...') : t('Tạo hồ sơ đại lý', 'Create Record')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
