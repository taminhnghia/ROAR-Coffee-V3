import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Lock,
  Printer,
  RotateCcw,
  Save,
  Search,
  Settings2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState, ErpWarehouseTier } from '../../types/erpTypes';
import type { EffectiveErpRbac } from '../../utils/erpRbacContext';
import {
  buildModuleCorporateReport,
  exportCorporateExcelReport,
  exportCorporatePdfReport,
  fmtNumberReport,
  fmtVndReport,
  getDefaultCompanyLogoDataUri,
  resolveCompanyVariables,
  WAREHOUSE_TIER_LABELS,
} from '../../utils/erpCorporateReportExport';
import { memberAuthFetch } from '../../utils/memberAuth';
import {
  BUSINESS_BRANCH_TYPE_LABELS,
  type MasterSetupTabId,
} from './ErpMasterSetupPanel';
import { ErpEmployeeLink } from './ErpEmployeeLink';

interface ErpModuleSettingsAndReportBarProps {
  moduleId: ErpSubModuleId;
  moduleLabel: string;
  state: ErpSuiteState | null;
  rbac: EffectiveErpRbac;
  onStateUpdated: (next: ErpSuiteState) => void;
  onOpenMasterSetup: (tab?: MasterSetupTabId) => void;
  compact?: boolean;
}

export const ErpModuleSettingsAndReportBar: React.FC<ErpModuleSettingsAndReportBarProps> = ({
  moduleId,
  moduleLabel,
  state,
  rbac,
  onStateUpdated,
  onOpenMasterSetup,
  compact = false,
}) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [landscapePdf, setLandscapePdf] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [reportSearch, setReportSearch] = useState('');
  const reportSheetRef = useRef<HTMLDivElement | null>(null);

  const companyVars = useMemo(() => resolveCompanyVariables(state), [state]);
  const branches = state?.businessBranches || [];
  const warehouses = state?.warehouses || [];
  const employees = state?.employeeProfiles || [];
  const cashAccounts = useMemo(
    () => (state?.cashVaults || []).filter((v) => v.accountCode === '111'),
    [state?.cashVaults]
  );
  const bankAccounts = useMemo(
    () => (state?.cashVaults || []).filter((v) => v.accountCode === '112'),
    [state?.cashVaults]
  );

  const binding = state?.masterSetup?.moduleBindings?.[moduleId];
  const linkedBranch = branches.find((b) => b.id === binding?.defaultBranchId);
  const linkedWh = warehouses.find((w) => w.id === binding?.defaultWarehouseId);
  const linkedSecondaryWh = warehouses.find((w) => w.id === binding?.secondaryWarehouseId);
  const linkedCash = cashAccounts.find((c) => c.id === binding?.defaultCashVaultId);
  const linkedBank = bankAccounts.find((b) => b.id === binding?.defaultBankVaultId);
  const linkedOwner = employees.find((e) => e.employeeCode === binding?.defaultOwnerEmployeeCode);

  const [draft, setDraft] = useState({
    defaultBranchId: '',
    defaultWarehouseId: '',
    secondaryWarehouseId: '',
    defaultCashVaultId: '',
    defaultBankVaultId: '',
    defaultOwnerEmployeeCode: '',
    defaultVatPct: String(companyVars.defaultVatPct ?? 8),
    stockValuationMethod: companyVars.inventoryMethod || 'FEFO',
    autoPostJournal: true,
    autoDeductStock: true,
    requireApprovalAboveVnd: String(companyVars.autoApprovalLimitVnd ?? 20_000_000),
    docPrefix: '',
    notes: '',
  });

  useEffect(() => {
    setDraft({
      defaultBranchId: binding?.defaultBranchId || '',
      defaultWarehouseId: binding?.defaultWarehouseId || '',
      secondaryWarehouseId: binding?.secondaryWarehouseId || '',
      defaultCashVaultId: binding?.defaultCashVaultId || '',
      defaultBankVaultId: binding?.defaultBankVaultId || '',
      defaultOwnerEmployeeCode: binding?.defaultOwnerEmployeeCode || '',
      defaultVatPct: String(binding?.defaultVatPct ?? companyVars.defaultVatPct ?? 8),
      stockValuationMethod: binding?.stockValuationMethod || companyVars.inventoryMethod || 'FEFO',
      autoPostJournal: binding?.autoPostJournal !== false,
      autoDeductStock: binding?.autoDeductStock !== false,
      requireApprovalAboveVnd: String(
        binding?.requireApprovalAboveVnd ?? companyVars.autoApprovalLimitVnd ?? 20_000_000
      ),
      docPrefix: binding?.docPrefix || '',
      notes: binding?.notes || '',
    });
    setSaveMsg(null);
  }, [moduleId, binding, companyVars, settingsOpen]);

  const reportData = useMemo(() => {
    if (!reportOpen) return null;
    return buildModuleCorporateReport(moduleId, moduleLabel, state, rbac, {
      dateFrom,
      dateTo,
      search: reportSearch,
    });
  }, [reportOpen, moduleId, moduleLabel, state, rbac, dateFrom, dateTo, reportSearch]);

  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rbac.canEditSystemConfig) {
      setSaveMsg(`Vai trò "${rbac.roleName}" chỉ có quyền xem cấu hình phân hệ.`);
      return;
    }
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await memberAuthFetch(
        `/api/erp/setup/module-bindings/${encodeURIComponent(moduleId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...draft,
            defaultVatPct: Number(draft.defaultVatPct || 0),
            requireApprovalAboveVnd: Number(draft.requireApprovalAboveVnd || 0),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu cài đặt phân hệ.');
      if (data.state) onStateUpdated(data.state);
      setSaveMsg('Đã đồng bộ cài đặt phân hệ với Master Setup.');
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Lỗi lưu cài đặt.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetBinding = async () => {
    if (!rbac.canDeleteSystemConfig) {
      setSaveMsg(`Vai trò "${rbac.roleName}" không có quyền xóa/khôi phục cấu hình mặc định.`);
      return;
    }
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await memberAuthFetch(
        `/api/erp/setup/module-bindings/${encodeURIComponent(moduleId)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể khôi phục mặc định.');
      if (data.state) onStateUpdated(data.state);
      setConfirmReset(false);
      setSaveMsg('Đã khôi phục cài đặt phân hệ về mặc định ban đầu.');
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : 'Lỗi khôi phục cài đặt.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = () => {
    if (!reportData) return;
    exportCorporateExcelReport(
      reportData,
      companyVars,
      `${rbac.roleName} (${rbac.departmentName})`
    );
  };

  const handleExportPdf = async () => {
    if (!reportData || !reportSheetRef.current) return;
    setExportingPdf(true);
    try {
      await exportCorporatePdfReport(
        reportSheetRef.current,
        reportData.reportCode,
        landscapePdf
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintSheet = () => {
    window.print();
  };

  const logoSrc =
    companyVars.companyLogoUrl || getDefaultCompanyLogoDataUri(companyVars.companyShortName);

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';
  const labelCls = 'block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1';

  const compactSummaryTitle = [
    linkedBranch ? `CN: ${linkedBranch.code}` : null,
    `Kho: ${linkedWh ? linkedWh.code : 'Chưa gắn'}`,
    `111/112: ${linkedCash ? linkedCash.code : '—'}/${linkedBank ? linkedBank.code : '—'}`,
    `VAT ${binding?.defaultVatPct ?? companyVars.defaultVatPct}% · ${binding?.stockValuationMethod || companyVars.inventoryMethod}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      {compact ? (
        <div className="flex items-center gap-1 shrink-0">
          {moduleId !== 'system_setup' && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title={`Cài đặt phân hệ (${compactSummaryTitle})`}
              aria-label="Cài đặt phân hệ"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 text-[11px] font-medium text-slate-600 dark:text-slate-200 hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden 2xl:inline">Cài đặt</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            title={`Xuất Báo cáo Excel / PDF — ${moduleLabel}`}
            aria-label="Xuất Báo cáo Excel / PDF"
            className="inline-flex h-7 items-center gap-1 rounded-md bg-[#00552B] hover:bg-[#003D25] px-2 text-[11px] font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer dark:bg-emerald-700 dark:hover:bg-emerald-600"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden xl:inline">Excel/PDF</span>
          </button>
        </div>
      ) : (
        /* Compact Per-Module Toolbar Strip (Mobile / Standalone) */
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-400 min-w-0">
            <span className="font-semibold text-slate-900 dark:text-white truncate">{moduleLabel}</span>
            {linkedBranch && (
              <>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span>CN: <strong className="text-slate-800 dark:text-slate-200">{linkedBranch.code}</strong></span>
              </>
            )}
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span>Kho: <strong className="text-slate-800 dark:text-slate-200">{linkedWh ? linkedWh.code : 'Chưa gắn'}</strong></span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="tabular-nums">
              VAT {binding?.defaultVatPct ?? companyVars.defaultVatPct}% · {binding?.stockValuationMethod || companyVars.inventoryMethod}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {moduleId !== 'system_setup' && (
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="h-3 w-3" />
                Cài đặt
              </button>
            )}
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#00552B] px-2.5 text-[11px] font-semibold text-white hover:bg-[#003D25] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="h-3 w-3" />
              Excel / PDF
            </button>
          </div>
        </div>
      )}

      {/* ================= SLIDE-OVER PER-MODULE SETTINGS DRAWER ================= */}
      {settingsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
          <div className="relative flex h-full w-full max-w-lg flex-col bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Settings2 className="h-4 w-4 text-emerald-600" />
                  Cài đặt Riêng · {moduleLabel}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kết nối trực tiếp với danh mục Kho 4 cấp, Quỹ 111, Ngân hàng 112 & Nhân sự từ Master Setup
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveSettings}
              className="flex-1 overflow-y-auto px-5 py-4 space-y-4"
            >
              {!rbac.canEditSystemConfig && (
                <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Vai trò <strong>{rbac.roleName}</strong> chỉ có quyền xem cấu hình. Để sửa/xóa cấu hình phân hệ, cần được cấp quyền <strong>Sửa Cấu hình</strong> trong Ma trận RBAC.
                  </span>
                </div>
              )}

              {saveMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{saveMsg}</span>
                </div>
              )}

              <fieldset disabled={!rbac.canEditSystemConfig || saving} className="space-y-3 disabled:opacity-75">
                <div>
                  <div className="flex items-center justify-between">
                    <label className={labelCls}>Chi nhánh / Địa điểm kinh doanh</label>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onOpenMasterSetup('branches');
                      }}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      + Tạo chi nhánh ở Setup
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                  <select
                    value={draft.defaultBranchId}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, defaultBranchId: e.target.value }))
                    }
                    className={inputCls}
                  >
                    <option value="">-- Toàn công ty / Chưa gắn chi nhánh --</option>
                    {branches.map((br) => (
                      <option key={br.id} value={br.id}>
                        [{br.code}] {br.name} ({BUSINESS_BRANCH_TYPE_LABELS[br.branchType]})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className={labelCls}>Kho chính liên kết (4 cấp)</label>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onOpenMasterSetup('warehouses');
                      }}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                    >
                      + Tạo kho ở Setup
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                  <select
                    value={draft.defaultWarehouseId}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, defaultWarehouseId: e.target.value }))
                    }
                    className={inputCls}
                  >
                    <option value="">-- Chưa chọn kho chính --</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        [{w.code}] {w.name} ({WAREHOUSE_TIER_LABELS[(w.tier || 'central_hub') as ErpWarehouseTier]})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Kho phụ / Hub Dropshipping dự phòng</label>
                  <select
                    value={draft.secondaryWarehouseId}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, secondaryWarehouseId: e.target.value }))
                    }
                    className={inputCls}
                  >
                    <option value="">-- Không dùng kho phụ --</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        [{w.code}] {w.name} ({WAREHOUSE_TIER_LABELS[(w.tier || 'central_hub') as ErpWarehouseTier]})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <label className={labelCls}>Quỹ Tiền mặt (TK 111)</label>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          onOpenMasterSetup('cash');
                        }}
                        className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        + Quỹ
                      </button>
                    </div>
                    <select
                      value={draft.defaultCashVaultId}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, defaultCashVaultId: e.target.value }))
                      }
                      className={inputCls}
                    >
                      <option value="">-- Chưa gắn --</option>
                      {cashAccounts.map((c) => (
                        <option key={c.id} value={c.id}>
                          [{c.code}] {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label className={labelCls}>Ngân hàng (TK 112)</label>
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          onOpenMasterSetup('bank');
                        }}
                        className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                      >
                        + NH
                      </button>
                    </div>
                    <select
                      value={draft.defaultBankVaultId}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, defaultBankVaultId: e.target.value }))
                      }
                      className={inputCls}
                    >
                      <option value="">-- Chưa gắn --</option>
                      {bankAccounts.map((b) => (
                        <option key={b.id} value={b.id}>
                          [{b.code}] {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label className={labelCls}>Nhân sự phụ trách phân hệ</label>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onOpenMasterSetup('employees');
                      }}
                      className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      + Nhân sự
                    </button>
                  </div>
                  <select
                    value={draft.defaultOwnerEmployeeCode}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, defaultOwnerEmployeeCode: e.target.value }))
                    }
                    className={inputCls}
                  >
                    <option value="">-- Chưa chỉ định --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.employeeCode}>
                        {emp.employeeCode} · {emp.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className={labelCls}>VAT (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={draft.defaultVatPct}
                      onChange={(e) => setDraft((p) => ({ ...p, defaultVatPct: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Xuất kho</label>
                    <select
                      value={draft.stockValuationMethod}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          stockValuationMethod: e.target.value as 'FEFO' | 'FIFO' | 'AVG',
                        }))
                      }
                      className={inputCls}
                    >
                      <option value="FEFO">FEFO</option>
                      <option value="FIFO">FIFO</option>
                      <option value="AVG">AVG</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Tiền tố mã</label>
                    <input
                      type="text"
                      value={draft.docPrefix}
                      onChange={(e) => setDraft((p) => ({ ...p, docPrefix: e.target.value }))}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Ngưỡng trình duyệt tự động (VND)</label>
                  <input
                    type="number"
                    min={0}
                    step={1000000}
                    value={draft.requireApprovalAboveVnd}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, requireApprovalAboveVnd: e.target.value }))
                    }
                    className={inputCls}
                  />
                </div>

                <div className="space-y-2 pt-1 text-xs text-slate-700 dark:text-slate-300">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.autoPostJournal}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, autoPostJournal: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>Tự động hạch toán sang Sổ cái Kế toán (GL)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={draft.autoDeductStock}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, autoDeductStock: e.target.checked }))
                      }
                      className="rounded border-slate-300 text-emerald-600"
                    />
                    <span>Tự động trừ tồn kho liên kết khi xác nhận phiếu</span>
                  </label>
                </div>

                <div>
                  <label className={labelCls}>Ghi chú cấu hình</label>
                  <textarea
                    rows={2}
                    value={draft.notes}
                    onChange={(e) => setDraft((p) => ({ ...p, notes: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </fieldset>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenMasterSetup('bindings');
                    }}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                  >
                    Mở Setup gốc
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                  {rbac.canDeleteSystemConfig && (
                    confirmReset ? (
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleResetBinding}
                          className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                        >
                          Xác nhận đặt lại
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="text-[11px] font-semibold text-slate-500 hover:underline"
                        >
                          Hủy
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Đặt lại mặc định
                      </button>
                    )
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                  >
                    Đóng
                  </button>
                  {rbac.canEditSystemConfig && (
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? 'Đang lưu...' : 'Lưu Cài đặt'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= CORPORATE REPORT PREVIEW & EXPORT MODAL ================= */}
      {reportOpen && reportData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 backdrop-blur-[1px]">
          <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 shadow-2xl">
            {/* Modal Control Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="h-4 w-4 text-emerald-600" />
                  Báo cáo Form Chuẩn Công ty · {moduleLabel}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Mã biểu mẫu: {reportData.reportCode} · Xuất Excel (.xls) & PDF (A4) có Logo doanh nghiệp
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 mr-1">
                  <input
                    type="checkbox"
                    checked={landscapePdf}
                    onChange={(e) => setLandscapePdf(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  <span>PDF Khổ ngang</span>
                </label>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Xuất Excel (.xls có Logo)
                </button>
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={handleExportPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {exportingPdf ? 'Đang kết xuất PDF...' : 'Xuất PDF (A4 có Logo)'}
                </button>
                <button
                  type="button"
                  onClick={handlePrintSheet}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In A4
                </button>
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Filter Strip */}
            <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-5 py-2.5 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Từ ngày:</span>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Đến ngày:</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Lọc nhanh dòng báo cáo..."
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-2.5 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              {(dateFrom || dateTo || reportSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom('');
                    setDateTo('');
                    setReportSearch('');
                  }}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                >
                  Xóa lọc
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setReportOpen(false);
                  onOpenMasterSetup('variables');
                }}
                className="ml-auto text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-700 whitespace-nowrap"
              >
                Đổi Logo / Thông tin công ty
              </button>
            </div>

            {/* A4 Branded Corporate Report Sheet Preview (captured directly into PDF!) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div
                ref={reportSheetRef}
                className="mx-auto max-w-[960px] rounded-md bg-white text-slate-900 shadow-lg border border-slate-200 p-6 sm:p-8"
              >
                {/* Corporate Letterhead with Logo */}
                <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#00552B]">
                  <div className="flex items-start gap-4">
                    <img
                      src={logoSrc}
                      alt={companyVars.companyShortName}
                      className="h-16 w-16 rounded-lg object-contain border border-slate-200 p-1 bg-white shrink-0"
                    />
                    <div>
                      <div className="text-sm font-extrabold tracking-wide text-[#00552B] uppercase">
                        {companyVars.companyName}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Địa chỉ: {companyVars.address}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        MST: <strong>{companyVars.taxCode}</strong> · Hotline: {companyVars.hotline} · Email:{' '}
                        {companyVars.email}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-bold text-[#00552B] uppercase">
                      Mẫu số: {reportData.reportCode}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Chuẩn kế toán: {companyVars.accountingStandard}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Ngày xuất: {new Date().toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                </div>

                {/* Gold Accent Line & Title Banner */}
                <div className="h-[3px] w-full bg-[#C6A667] mb-5" />

                <div className="text-center mb-5">
                  <h2 className="text-lg font-extrabold tracking-wide text-[#00552B] uppercase">
                    {reportData.reportTitle}
                  </h2>
                  <div className="text-xs text-slate-600 mt-1">{reportData.subtitle}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {dateFrom || dateTo
                      ? `Kỳ báo cáo: ${dateFrom || 'Đầu kỳ'} đến ${dateTo || 'Hiện tại'}`
                      : `Tính đến ngày ${new Date().toLocaleDateString('vi-VN')}`}{' '}
                    · Người lập: {rbac.roleName} ({rbac.departmentName})
                  </div>
                </div>

                {/* 4 KPI Summary Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                  {reportData.kpis.map((kpi, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-[#D6E0DA] bg-[#F8FAF9] px-3.5 py-2.5"
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#5A6B61]">
                        {kpi.label}
                      </div>
                      <div className="mt-1 text-base font-extrabold tabular-nums text-[#00552B]">
                        {kpi.value}
                      </div>
                      {kpi.sub && (
                        <div className="text-[10px] text-slate-500 mt-0.5">{kpi.sub}</div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Corporate Data Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#00552B] text-white">
                        {reportData.columns.map((col) => (
                          <th
                            key={col.key}
                            className={`border border-[#004221] px-2.5 py-2 font-bold ${
                              col.align === 'right'
                                ? 'text-right'
                                : col.align === 'center'
                                  ? 'text-center'
                                  : 'text-left'
                            }`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={reportData.columns.length}
                            className="border border-slate-200 px-4 py-8 text-center text-slate-500 italic"
                          >
                            Chưa có dữ liệu phát sinh trong kỳ báo cáo (Tất cả chỉ số đang ở mức 0).
                          </td>
                        </tr>
                      ) : (
                        reportData.rows.map((row, rIdx) => (
                          <tr key={rIdx} className={rIdx % 2 === 1 ? 'bg-[#F8FAF9]' : 'bg-white'}>
                            {reportData.columns.map((col) => {
                              const raw = row[col.key];
                              const formatted =
                                raw === undefined || raw === null || raw === ''
                                  ? '—'
                                  : col.format === 'vnd'
                                    ? fmtVndReport(raw)
                                    : col.format === 'number'
                                      ? fmtNumberReport(raw)
                                      : String(raw);
                              return (
                                <td
                                  key={col.key}
                                  className={`border border-slate-200 px-2.5 py-2 text-slate-800 ${
                                    col.align === 'right'
                                      ? 'text-right tabular-nums'
                                      : col.align === 'center'
                                        ? 'text-center'
                                        : 'text-left'
                                  }`}
                                >
                                  {formatted}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                    {reportData.totals && (
                      <tfoot>
                        <tr className="bg-[#EEF5F0] font-bold text-[#00552B]">
                          {reportData.columns.map((col, cIdx) => {
                            const raw = reportData.totals?.[col.key];
                            const text =
                              cIdx === 0 && raw === undefined
                                ? 'TỔNG CỘNG'
                                : raw === undefined || raw === null || raw === ''
                                  ? ''
                                  : col.format === 'vnd'
                                    ? fmtVndReport(raw)
                                    : col.format === 'number'
                                      ? fmtNumberReport(raw)
                                      : String(raw);
                            return (
                              <td
                                key={col.key}
                                className={`border border-[#B7D1C2] px-2.5 py-2 ${
                                  col.align === 'right'
                                    ? 'text-right tabular-nums'
                                    : col.align === 'center'
                                      ? 'text-center'
                                      : 'text-left'
                                }`}
                              >
                                {text}
                              </td>
                            );
                          })}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>

                {/* Standard 3-Column Vietnamese Corporate Signature Block */}
                <div className="mt-8 grid grid-cols-3 gap-4 text-center text-xs pt-2">
                  <div>
                    <div className="font-bold uppercase text-slate-900">Người lập biểu</div>
                    <div className="text-[11px] italic text-slate-500 mt-0.5">
                      (Ký, ghi rõ họ tên)
                    </div>
                    <div className="h-14" />
                    <div className="font-semibold text-slate-700">{rbac.roleName}</div>
                  </div>
                  <div>
                    <div className="font-bold uppercase text-slate-900">
                      Kế toán trưởng / Trưởng BP
                    </div>
                    <div className="text-[11px] italic text-slate-500 mt-0.5">
                      (Ký, ghi rõ họ tên)
                    </div>
                    <div className="h-14" />
                    <div className="text-slate-400">........................................</div>
                  </div>
                  <div>
                    <div className="font-bold uppercase text-slate-900">Tổng Giám đốc</div>
                    <div className="text-[11px] italic text-slate-500 mt-0.5">(Ký, đóng dấu)</div>
                    <div className="h-14" />
                    <div className="text-slate-400">........................................</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
