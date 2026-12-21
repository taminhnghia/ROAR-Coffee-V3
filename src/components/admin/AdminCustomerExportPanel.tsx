import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from '../../lib/spreadsheetService';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Download,
  FileSpreadsheet,
  Save,
  Settings2,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useStore } from '../../context/StoreContext';
import { normalizeMembershipTierName } from '../../lib/membershipTiers';

export interface CustomerExportField {
  key: string;
  labelVi: string;
  labelEn: string;
  width: number;
  getValue: (c: any, idx: number, lang: 'vi' | 'en') => string | number;
}

export const CUSTOMER_EXPORT_FIELDS: CustomerExportField[] = [
  {
    key: 'stt',
    labelVi: 'STT',
    labelEn: 'No.',
    width: 6,
    getValue: (_c, idx) => idx + 1,
  },
  {
    key: 'member_code',
    labelVi: 'Mã thành viên',
    labelEn: 'Member Code',
    width: 18,
    getValue: (c) => String(c.member_code || ''),
  },
  {
    key: 'full_name',
    labelVi: 'Họ và tên',
    labelEn: 'Full Name',
    width: 24,
    getValue: (c) => String(c.full_name || ''),
  },
  {
    key: 'email',
    labelVi: 'Email',
    labelEn: 'Email',
    width: 28,
    getValue: (c) => String(c.email || ''),
  },
  {
    key: 'phone',
    labelVi: 'Số điện thoại',
    labelEn: 'Phone',
    width: 16,
    getValue: (c) => String(c.phone || ''),
  },
  {
    key: 'role',
    labelVi: 'Loại tài khoản',
    labelEn: 'Account Role',
    width: 16,
    getValue: (c, _i, lang) => {
      if (c.role === 'admin') return lang === 'en' ? 'Admin' : 'Quản trị';
      if (c.role === 'b2b_partner') return lang === 'en' ? 'B2B Partner' : 'Đối tác B2B';
      return lang === 'en' ? 'Customer' : 'Khách hàng';
    },
  },
  {
    key: 'company_name',
    labelVi: 'Công ty / Quán',
    labelEn: 'Company / Cafe',
    width: 24,
    getValue: (c) => String(c.company_name || ''),
  },
  {
    key: 'tier',
    labelVi: 'Hạng thành viên',
    labelEn: 'Membership Tier',
    width: 18,
    getValue: (c) => normalizeMembershipTierName(c.tier),
  },
  {
    key: 'orderCount',
    labelVi: 'Số đơn hàng',
    labelEn: 'Total Orders',
    width: 13,
    getValue: (c) => Number(c.orderCount || 0),
  },
  {
    key: 'totalSpent',
    labelVi: 'Tổng chi tiêu (VNĐ)',
    labelEn: 'Total Spent (VND)',
    width: 20,
    getValue: (c) => Number(c.totalSpent || 0),
  },
  {
    key: 'wallet_balance_vnd',
    labelVi: 'Số dư Ví ROAR (VNĐ)',
    labelEn: 'ROAR Wallet (VND)',
    width: 20,
    getValue: (c) => Number(c.wallet_balance_vnd || 0),
  },
  {
    key: 'points_available',
    labelVi: 'Điểm thưởng khả dụng',
    labelEn: 'Available Points',
    width: 18,
    getValue: (c) => Number(c.points?.available ?? c.points ?? 0),
  },
  {
    key: 'email_verified',
    labelVi: 'Xác thực Email',
    labelEn: 'Email Verified',
    width: 15,
    getValue: (c, _i, lang) =>
      c.email_verified ? (lang === 'en' ? 'Verified' : 'Đã xác thực') : lang === 'en' ? 'Unverified' : 'Chưa xác thực',
  },
  {
    key: 'created_at',
    labelVi: 'Ngày đăng ký',
    labelEn: 'Registered Date',
    width: 20,
    getValue: (c) => String(c.created_at || ''),
  },
];

type ExportScope = 'filtered' | 'all' | 'members' | 'with_orders' | 'b2b';
type ExportFormat = 'xlsx' | 'csv';
type AutoFrequency = 'daily' | 'weekly' | 'monthly' | 'on_open';

interface AutoExportConfig {
  enabled: boolean;
  frequency: AutoFrequency;
  scope: Exclude<ExportScope, 'filtered'>;
  format: ExportFormat;
  fields: string[];
}

const DEFAULT_SELECTED_FIELDS = CUSTOMER_EXPORT_FIELDS.map((f) => f.key);
const PRESET_MARKETING = ['stt', 'member_code', 'full_name', 'phone', 'email', 'tier', 'totalSpent'];
const PRESET_B2B = ['stt', 'member_code', 'full_name', 'company_name', 'phone', 'email', 'orderCount', 'totalSpent', 'wallet_balance_vnd'];
const LAST_AUTO_EXPORT_STORAGE_KEY = 'roar_admin_customer_last_auto_export_ts';

const DEFAULT_AUTO_CONFIG: AutoExportConfig = {
  enabled: false,
  frequency: 'weekly',
  scope: 'members',
  format: 'xlsx',
  fields: [...DEFAULT_SELECTED_FIELDS],
};

function parseAutoConfig(raw?: string): AutoExportConfig {
  if (!raw) return DEFAULT_AUTO_CONFIG;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_AUTO_CONFIG;
    return {
      enabled: Boolean(parsed.enabled),
      frequency: (['daily', 'weekly', 'monthly', 'on_open'].includes(parsed.frequency)
        ? parsed.frequency
        : 'weekly') as AutoFrequency,
      scope: (['all', 'members', 'with_orders', 'b2b'].includes(parsed.scope)
        ? parsed.scope
        : 'members') as Exclude<ExportScope, 'filtered'>,
      format: parsed.format === 'csv' ? 'csv' : 'xlsx',
      fields:
        Array.isArray(parsed.fields) && parsed.fields.length > 0
          ? parsed.fields.filter((k: unknown) => typeof k === 'string')
          : [...DEFAULT_SELECTED_FIELDS],
    };
  } catch {
    return DEFAULT_AUTO_CONFIG;
  }
}

function getIntervalMs(freq: AutoFrequency): number {
  if (freq === 'daily') return 24 * 60 * 60 * 1000;
  if (freq === 'weekly') return 7 * 24 * 60 * 60 * 1000;
  if (freq === 'monthly') return 30 * 24 * 60 * 60 * 1000;
  return 0;
}

interface AdminCustomerExportPanelProps {
  customers: any[];
  filteredCustomers: any[];
  siteSettings: Record<string, string>;
  onSettingsUpdated?: (next: Record<string, string>) => void;
}

export const AdminCustomerExportPanel: React.FC<AdminCustomerExportPanelProps> = ({
  customers,
  filteredCustomers,
  siteSettings,
  onSettingsUpdated,
}) => {
  const { lang, t } = useI18n();
  const { apiFetch, showToast } = useStore();

  const [panelOpen, setPanelOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'manual' | 'auto'>('manual');

  // Manual export state
  const [selectedFields, setSelectedFields] = useState<string[]>(() => [...DEFAULT_SELECTED_FIELDS]);
  const [scope, setScope] = useState<ExportScope>('filtered');
  const [format, setFormat] = useState<ExportFormat>('xlsx');

  // Auto export state
  const [autoCfg, setAutoCfg] = useState<AutoExportConfig>(() =>
    parseAutoConfig(siteSettings.customer_auto_export_config_json)
  );
  const [savingAuto, setSavingAuto] = useState(false);
  const [lastAutoExportTs, setLastAutoExportTs] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem(LAST_AUTO_EXPORT_STORAGE_KEY);
      return raw ? Number(raw) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const autoTriggeredRef = useRef(false);

  useEffect(() => {
    setAutoCfg(parseAutoConfig(siteSettings.customer_auto_export_config_json));
  }, [siteSettings.customer_auto_export_config_json]);

  const fieldMap = useMemo(
    () => new Map(CUSTOMER_EXPORT_FIELDS.map((f) => [f.key, f])),
    []
  );

  const resolveRecords = (targetScope: ExportScope): any[] => {
    if (targetScope === 'filtered') return filteredCustomers;
    if (targetScope === 'members') return customers.filter((c) => c.role !== 'admin');
    if (targetScope === 'with_orders') return customers.filter((c) => Number(c.orderCount || 0) > 0);
    if (targetScope === 'b2b') return customers.filter((c) => c.role === 'b2b_partner');
    return customers;
  };

  const runExport = (
    fieldKeys: string[],
    targetScope: ExportScope,
    targetFormat: ExportFormat,
    filenamePrefix: string
  ): number => {
    const records = resolveRecords(targetScope);
    const activeFields = fieldKeys
      .map((k) => fieldMap.get(k))
      .filter((f): f is CustomerExportField => Boolean(f));

    if (activeFields.length === 0) {
      showToast(t('Vui lòng chọn ít nhất 1 trường dữ liệu để xuất.', 'Please select at least 1 field to export.'));
      return 0;
    }
    if (records.length === 0) {
      showToast(t('Không có khách hàng nào trong phạm vi đã chọn.', 'No customers found in the selected scope.'));
      return 0;
    }

    const stamp = new Date().toISOString().slice(0, 10);
    const rows = records.map((c, idx) => {
      const row: Record<string, string | number> = {};
      for (const f of activeFields) {
        const header = lang === 'en' ? f.labelEn : f.labelVi;
        row[header] = f.getValue(c, idx, lang);
      }
      return row;
    });

    if (targetFormat === 'csv') {
      const headers = activeFields.map((f) => (lang === 'en' ? f.labelEn : f.labelVi));
      const escapeCsv = (val: string | number) => {
        const s = String(val ?? '');
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const csvLines = [
        headers.map(escapeCsv).join(','),
        ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(',')),
      ];
      const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenamePrefix}_${stamp}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return records.length;
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = activeFields.map((f) => ({ wch: f.width }));
    XLSX.utils.book_append_sheet(wb, ws, lang === 'en' ? 'Customers' : 'Khach_Hang');

    // Add summary sheet for clean executive reporting
    const totalRevenue = records.reduce((s, c) => s + Number(c.totalSpent || 0), 0);
    const totalWallet = records.reduce((s, c) => s + Number(c.wallet_balance_vnd || 0), 0);
    const totalPoints = records.reduce((s, c) => s + Number(c.points?.available ?? c.points ?? 0), 0);
    const summaryRows = [
      {
        [t('Chỉ số báo cáo', 'Report Metric')]: t('Ngày xuất báo cáo', 'Exported At'),
        [t('Giá trị', 'Value')]: new Date().toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN'),
      },
      {
        [t('Chỉ số báo cáo', 'Report Metric')]: t('Tổng số khách hàng xuất', 'Exported Customers'),
        [t('Giá trị', 'Value')]: records.length,
      },
      {
        [t('Chỉ số báo cáo', 'Report Metric')]: t('Tổng chi tiêu tích lũy (VNĐ)', 'Total Cumulative Spend (VND)'),
        [t('Giá trị', 'Value')]: totalRevenue,
      },
      {
        [t('Chỉ số báo cáo', 'Report Metric')]: t('Tổng số dư Ví ROAR (VNĐ)', 'Total ROAR Wallet Balance (VND)'),
        [t('Giá trị', 'Value')]: totalWallet,
      },
      {
        [t('Chỉ số báo cáo', 'Report Metric')]: t('Tổng điểm thưởng khả dụng', 'Total Available Loyalty Points'),
        [t('Giá trị', 'Value')]: totalPoints,
      },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 32 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, lang === 'en' ? 'Summary' : 'Tong_Hop');

    XLSX.writeFile(wb, `${filenamePrefix}_${stamp}.xlsx`);
    return records.length;
  };

  // Automatic scheduled export check when Customers tab opens and data is ready
  useEffect(() => {
    if (!autoCfg.enabled || customers.length === 0 || autoTriggeredRef.current) return;
    const now = Date.now();
    const intervalMs = getIntervalMs(autoCfg.frequency);
    const due =
      autoCfg.frequency === 'on_open'
        ? now - lastAutoExportTs > 60 * 1000
        : !lastAutoExportTs || now - lastAutoExportTs >= intervalMs;

    if (!due) return;
    autoTriggeredRef.current = true;
    const count = runExport(autoCfg.fields, autoCfg.scope, autoCfg.format, 'ROAR_KhachHang_Auto');
    if (count > 0) {
      setLastAutoExportTs(now);
      try {
        window.localStorage.setItem(LAST_AUTO_EXPORT_STORAGE_KEY, String(now));
      } catch {
        // ignore storage errors
      }
      showToast(
        t(
          `Đã tự động xuất Excel (${count} khách hàng) theo lịch định kỳ!`,
          `Auto-exported ${count} customers according to schedule!`
        )
      );
    }
  }, [autoCfg, customers.length]);

  const toggleField = (key: string, target: 'manual' | 'auto') => {
    if (target === 'manual') {
      setSelectedFields((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    } else {
      setAutoCfg((prev) => ({
        ...prev,
        fields: prev.fields.includes(key)
          ? prev.fields.filter((k) => k !== key)
          : [...prev.fields, key],
      }));
    }
  };

  const moveSelectedField = (key: string, dir: -1 | 1) => {
    setSelectedFields((prev) => {
      const idx = prev.indexOf(key);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  const saveAutoConfig = async () => {
    if (autoCfg.fields.length === 0) {
      showToast(t('Vui lòng chọn ít nhất 1 trường dữ liệu cho xuất tự động.', 'Select at least 1 field for auto-export.'));
      return;
    }
    setSavingAuto(true);
    try {
      const payload = {
        customer_auto_export_config_json: JSON.stringify(autoCfg),
      };
      const res = await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        onSettingsUpdated?.({ ...siteSettings, ...payload });
        showToast(
          autoCfg.enabled
            ? t('Đã lưu & bật lịch Xuất Excel Khách hàng tự động!', 'Saved & enabled automatic Customer Excel export!')
            : t('Đã lưu cấu hình xuất tự động (đang tắt).', 'Saved auto-export settings (disabled).')
        );
      } else {
        showToast(t('Không thể lưu cấu hình xuất tự động.', 'Failed to save auto-export settings.'));
      }
    } finally {
      setSavingAuto(false);
    }
  };

  const targetCount = resolveRecords(scope).length;
  const autoTargetCount = resolveRecords(autoCfg.scope).length;

  return (
    <div className="bg-white dark:bg-[#16221D] rounded-xl border border-slate-200 dark:border-[#2C4238] overflow-hidden">
      {/* Compact Always-Visible Action Strip */}
      <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/55 border border-emerald-200 dark:border-emerald-700/60 text-[#00552B] dark:text-[#6EE7A8] flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                {t('Xuất Danh Sách Khách Hàng ra Excel (.xlsx)', 'Export Customer List to Excel (.xlsx)')}
              </h3>
              {autoCfg.enabled && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-[#00552B] dark:text-[#6EE7A8] text-[10px] font-bold">
                  <Clock className="w-3 h-3" />
                  {t('Tự động: Đang bật', 'Auto: Active')}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t(
                'Xuất nhanh 1 chạm, chọn trường thủ công theo cột mong muốn hoặc hẹn lịch tự động xuất Excel định kỳ.',
                'One-click instant export, manual column picker, or scheduled automatic Excel reports.'
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const count = runExport(DEFAULT_SELECTED_FIELDS, 'filtered', 'xlsx', 'ROAR_KhachHang_Full');
              if (count > 0) {
                showToast(t(`Đã xuất nhanh Excel ${count} khách hàng (đủ 14 trường)!`, `Exported ${count} customers to Excel!`));
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t(`Xuất nhanh Excel (${filteredCustomers.length})`, `Quick Excel (${filteredCustomers.length})`)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('manual');
              setPanelOpen((prev) => (activeTab === 'manual' ? !prev : true));
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
              panelOpen && activeTab === 'manual'
                ? 'bg-[#00552B]/10 border-[#00552B] text-[#00552B] dark:text-[#6EE7A8]'
                : 'border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t('Chọn trường thủ công', 'Custom Fields')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('auto');
              setPanelOpen((prev) => (activeTab === 'auto' ? !prev : true));
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
              panelOpen && activeTab === 'auto'
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-900'
                : 'border-slate-200 dark:border-[#2C4238] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1E2E27] dark:bg-[#1D2D26]'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{t('Cài đặt xuất tự động', 'Auto Schedule')}</span>
          </button>
        </div>
      </div>

      {/* Expandable Manual Picker / Auto Schedule Workspace */}
      {panelOpen && (
        <div className="border-t border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#1D2D26]/70 p-4 space-y-4">
          {activeTab === 'manual' ? (
            <div className="space-y-4">
              {/* Presets + Scope + Format */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-5 space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                    {t('Mẫu chọn cột nhanh', 'Quick Field Presets')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedFields([...DEFAULT_SELECTED_FIELDS])}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {t('Tất cả (14 cột)', 'All (14 cols)')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedFields([...PRESET_MARKETING])}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {t('Marketing & Chăm sóc', 'Marketing & CRM')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedFields([...PRESET_B2B])}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] hover:border-[#00552B] text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      {t('B2B & Doanh thu', 'B2B & Revenue')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedFields([])}
                      className="px-2.5 py-1 rounded-md bg-white dark:bg-[#16221D] border border-slate-200 dark:border-[#2C4238] hover:border-red-300 text-[11px] font-medium text-slate-500 dark:text-slate-400 cursor-pointer"
                    >
                      {t('Bỏ chọn tất cả', 'Clear All')}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                    {t('Phạm vi dữ liệu', 'Data Scope')}
                  </label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as ExportScope)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-xs font-medium dark:text-slate-50"
                  >
                    <option value="filtered">
                      {t(`Theo bộ lọc hiện tại (${filteredCustomers.length})`, `Current Filter (${filteredCustomers.length})`)}
                    </option>
                    <option value="all">
                      {t(`Tất cả tài khoản (${customers.length})`, `All Accounts (${customers.length})`)}
                    </option>
                    <option value="members">
                      {t(
                        `Chỉ khách hàng, trừ Admin (${customers.filter((c) => c.role !== 'admin').length})`,
                        `Customers Only (${customers.filter((c) => c.role !== 'admin').length})`
                      )}
                    </option>
                    <option value="with_orders">
                      {t(
                        `Khách đã mua hàng (${customers.filter((c) => Number(c.orderCount || 0) > 0).length})`,
                        `Customers With Orders (${customers.filter((c) => Number(c.orderCount || 0) > 0).length})`
                      )}
                    </option>
                    <option value="b2b">
                      {t(
                        `Chỉ đối tác B2B (${customers.filter((c) => c.role === 'b2b_partner').length})`,
                        `B2B Partners Only (${customers.filter((c) => c.role === 'b2b_partner').length})`
                      )}
                    </option>
                  </select>
                </div>

                <div className="lg:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                    {t('Định dạng tệp', 'File Format')}
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as ExportFormat)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-xs font-medium dark:text-slate-50"
                  >
                    <option value="xlsx">Excel (.xlsx — Chuẩn 2 Sheet)</option>
                    <option value="csv">CSV UTF-8 (.csv)</option>
                  </select>
                </div>
              </div>

              {/* Field checkboxes */}
              <div>
                <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-2">
                  {t(
                    `Chọn các trường cần xuất (${selectedFields.length}/${CUSTOMER_EXPORT_FIELDS.length} trường)`,
                    `Select Export Columns (${selectedFields.length}/${CUSTOMER_EXPORT_FIELDS.length})`
                  )}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {CUSTOMER_EXPORT_FIELDS.map((field) => {
                    const checked = selectedFields.includes(field.key);
                    const orderNum = checked ? selectedFields.indexOf(field.key) + 1 : null;
                    return (
                      <button
                        key={field.key}
                        type="button"
                        onClick={() => toggleField(field.key, 'manual')}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-emerald-50 dark:bg-emerald-950/55/80 border-[#00552B] text-[#00552B] dark:text-[#6EE7A8] font-semibold'
                            : 'bg-white dark:bg-[#16221D] border-slate-200 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:border-[#3E5C4E]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                              checked ? 'bg-[#00552B] border-[#00552B] text-white' : 'border-slate-300 dark:border-[#3E5C4E] bg-white dark:bg-[#16221D]'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <span className="truncate">{lang === 'en' ? field.labelEn : field.labelVi}</span>
                        </span>
                        {orderNum !== null && (
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#00552B]/15 text-[#00552B] dark:text-[#6EE7A8] shrink-0">
                            #{orderNum}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected column order reorder bar */}
              {selectedFields.length > 0 && (
                <div className="bg-white dark:bg-[#16221D] rounded-lg border border-slate-200 dark:border-[#2C4238] p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {t('Thứ tự cột trong file Excel (bấm mũi tên để đổi thứ tự):', 'Excel Column Order (use arrows to reorder):')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedFields.map((key, idx) => {
                      const f = fieldMap.get(key);
                      if (!f) return null;
                      return (
                        <div
                          key={key}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-[#22342C] border border-slate-200 dark:border-[#2C4238] text-[11px] font-medium text-slate-800 dark:text-slate-100"
                        >
                          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{idx + 1}.</span>
                          <span>{lang === 'en' ? f.labelEn : f.labelVi}</span>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveSelectedField(key, -1)}
                            className="p-0.5 hover:bg-slate-200 dark:hover:bg-[#2D453A] dark:bg-[#2A4036] rounded disabled:opacity-30 cursor-pointer"
                            title={t('Sang trái', 'Move left')}
                          >
                            <ArrowUp className="w-3 h-3 -rotate-90" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === selectedFields.length - 1}
                            onClick={() => moveSelectedField(key, 1)}
                            className="p-0.5 hover:bg-slate-200 dark:hover:bg-[#2D453A] dark:bg-[#2A4036] rounded disabled:opacity-30 cursor-pointer"
                            title={t('Sang phải', 'Move right')}
                          >
                            <ArrowDown className="w-3 h-3 -rotate-90" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {t(
                    `Sẵn sàng xuất ${targetCount} khách hàng · ${selectedFields.length} cột · định dạng .${format}`,
                    `Ready to export ${targetCount} customers · ${selectedFields.length} columns · .${format}`
                  )}
                </span>
                <button
                  type="button"
                  disabled={selectedFields.length === 0 || targetCount === 0}
                  onClick={() => {
                    const count = runExport(selectedFields, scope, format, 'ROAR_KhachHang_TuyChon');
                    if (count > 0) {
                      showToast(
                        t(
                          `Đã xuất thành công ${count} khách hàng (${selectedFields.length} cột) ra file .${format}!`,
                          `Exported ${count} customers (${selectedFields.length} columns) to .${format}!`
                        )
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{t(`Xuất file .${format.toUpperCase()} ngay`, `Download .${format.toUpperCase()} Now`)}</span>
                </button>
              </div>
            </div>
          ) : (
            /* AUTO EXPORT SCHEDULE TAB */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#16221D] p-3.5 rounded-lg border border-slate-200 dark:border-[#2C4238]">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-50 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#00552B] dark:text-[#6EE7A8]" />
                    {t('Tự động xuất Excel Danh sách Khách hàng định kỳ', 'Scheduled Automatic Customer Excel Export')}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t(
                      'Khi bật, hệ thống tự động tải xuống tệp Excel mới nhất ngay khi quản trị viên mở mục Khách hàng đến hạn chu kỳ.',
                      'When enabled, automatically downloads a fresh Excel report when opening the Customers section once each interval elapses.'
                    )}
                  </p>
                  {lastAutoExportTs > 0 && (
                    <p className="text-[11px] font-mono text-[#00552B] dark:text-[#6EE7A8] pt-0.5">
                      {t('Lần xuất tự động gần nhất:', 'Last auto-export:')}{' '}
                      {new Date(lastAutoExportTs).toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN')}
                    </p>
                  )}
                </div>
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-slate-50 dark:bg-[#1D2D26] text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoCfg.enabled}
                    onChange={(e) => setAutoCfg((prev) => ({ ...prev, enabled: e.target.checked }))}
                    className="w-4 h-4 accent-[#00552B] dark:text-slate-50"
                  />
                  <span>{autoCfg.enabled ? t('Đang BẬT tự động', 'Auto ON') : t('Đang TẮT', 'Auto OFF')}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                    {t('Tần suất tự động xuất', 'Export Frequency')}
                  </label>
                  <select
                    value={autoCfg.frequency}
                    onChange={(e) => setAutoCfg((prev) => ({ ...prev, frequency: e.target.value as AutoFrequency }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-xs font-medium dark:text-slate-50"
                  >
                    <option value="daily">{t('Hàng ngày (Mỗi 24 giờ)', 'Daily (Every 24h)')}</option>
                    <option value="weekly">{t('Hàng tuần (Mỗi 7 ngày)', 'Weekly (Every 7 days)')}</option>
                    <option value="monthly">{t('Hàng tháng (Mỗi 30 ngày)', 'Monthly (Every 30 days)')}</option>
                    <option value="on_open">{t('Mỗi lần mở tab Khách hàng', 'Every time Customers tab opens')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                    {t('Nhóm khách hàng xuất tự động', 'Auto Export Scope')}
                  </label>
                  <select
                    value={autoCfg.scope}
                    onChange={(e) =>
                      setAutoCfg((prev) => ({ ...prev, scope: e.target.value as Exclude<ExportScope, 'filtered'> }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs font-medium"
                  >
                    <option value="members">{t('Khách hàng thành viên (trừ Admin)', 'Customer Members (excl. Admin)')}</option>
                    <option value="all">{t('Tất cả tài khoản', 'All Accounts')}</option>
                    <option value="with_orders">{t('Chỉ khách đã mua hàng', 'Customers With Orders')}</option>
                    <option value="b2b">{t('Chỉ đối tác B2B', 'B2B Partners Only')}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-1">
                    {t('Định dạng xuất tự động', 'Auto Export Format')}
                  </label>
                  <select
                    value={autoCfg.format}
                    onChange={(e) => setAutoCfg((prev) => ({ ...prev, format: e.target.value as ExportFormat }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#2C4238] bg-white dark:bg-[#23362E] text-xs font-medium dark:text-slate-50"
                  >
                    <option value="xlsx">Excel (.xlsx)</option>
                    <option value="csv">CSV UTF-8 (.csv)</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                    {t(
                      `Các trường tự động đưa vào file Excel (${autoCfg.fields.length}/${CUSTOMER_EXPORT_FIELDS.length})`,
                      `Columns Included in Auto Export (${autoCfg.fields.length}/${CUSTOMER_EXPORT_FIELDS.length})`
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setAutoCfg((prev) => ({ ...prev, fields: [...selectedFields] }))}
                    className="text-[11px] font-semibold text-[#00552B] dark:text-[#6EE7A8] hover:underline cursor-pointer"
                  >
                    {t('Sao chép từ bộ chọn thủ công', 'Copy from manual selection')}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                  {CUSTOMER_EXPORT_FIELDS.map((field) => {
                    const checked = autoCfg.fields.includes(field.key);
                    return (
                      <button
                        key={field.key}
                        type="button"
                        onClick={() => toggleField(field.key, 'auto')}
                        className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-950 font-semibold'
                            : 'bg-white dark:bg-[#16221D] border-slate-200 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:border-[#3E5C4E]'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                            checked ? 'bg-amber-600 border-amber-600 text-white' : 'border-slate-300 dark:border-[#3E5C4E] bg-white dark:bg-[#16221D]'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="truncate">{lang === 'en' ? field.labelEn : field.labelVi}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  disabled={autoCfg.fields.length === 0 || autoTargetCount === 0}
                  onClick={() => {
                    const count = runExport(autoCfg.fields, autoCfg.scope, autoCfg.format, 'ROAR_KhachHang_Auto');
                    if (count > 0) {
                      const now = Date.now();
                      setLastAutoExportTs(now);
                      try {
                        window.localStorage.setItem(LAST_AUTO_EXPORT_STORAGE_KEY, String(now));
                      } catch {
                        // ignore
                      }
                      showToast(
                        t(`Đã chạy xuất tự động ${count} khách hàng ra .${autoCfg.format}!`, `Ran auto-export for ${count} customers!`)
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#00552B]/30 text-[#00552B] dark:text-[#6EE7A8] bg-white dark:bg-[#16221D] hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-xs font-semibold cursor-pointer disabled:opacity-45"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t(`Chạy xuất thử ngay (${autoTargetCount})`, `Test Auto-Export Now (${autoTargetCount})`)}</span>
                </button>

                <button
                  type="button"
                  disabled={savingAuto}
                  onClick={saveAutoConfig}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingAuto ? t('Đang lưu...', 'Saving...') : t('Lưu cấu hình xuất tự động', 'Save Auto-Export Schedule')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
