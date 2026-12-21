import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  CheckCircle2,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  Play,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { ErpSuiteState } from '../../types/erpTypes';
import {
  COMPANY_DEMO_ACCOUNTS,
  COMPANY_DEPARTMENTS,
  DEMO_DEFAULT_PASSWORD_DISPLAY,
  type CompanyDepartmentId,
} from '../../data/erpCompanyOrgMatrix';
import {
  getActiveDemoRoleId,
  setActiveDemoRoleId,
  subscribeDemoRoleChange,
} from '../../utils/erpRbacContext';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { printCompanyRbacDemoSpec } from '../../utils/erpPrintDocuments';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';

interface ErpCompanyRbacDemoPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
}

const fmtLimit = (vnd: number) => {
  if (vnd <= 0) return 'Chỉ lập / đề xuất';
  if (vnd >= 1_000_000_000_000) return 'Không giới hạn';
  if (vnd >= 1_000_000_000) return `${(vnd / 1_000_000_000).toFixed(1)} Tỷ`;
  return `${Math.round(vnd / 1_000_000)} Tr`;
};

export const ErpCompanyRbacDemoPanel: React.FC<ErpCompanyRbacDemoPanelProps> = ({
  state,
  onStateChange,
}) => {
  const [deptFilter, setDeptFilter] = useState<'all' | CompanyDepartmentId>('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [provisionedMap, setProvisionedMap] = useState<Record<string, boolean>>({});
  const [provisionedCount, setProvisionedCount] = useState(0);
  const [activeDemoRoleId, setLocalDemoRoleId] = useState<string | null>(() => getActiveDemoRoleId());
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const unsub = subscribeDemoRoleChange(() => setLocalDemoRoleId(getActiveDemoRoleId()));
    return unsub;
  }, []);

  const loadAccountStatus = async () => {
    try {
      const res = await memberAuthFetch('/api/erp/enterprise/rbac/company-accounts');
      const { data } = await safeReadApiJson<{
        ok?: boolean;
        provisionedCount?: number;
        accounts?: Array<{ roleId: string; provisioned?: boolean }>;
      }>(res);
      if (res.ok && data?.accounts) {
        const map: Record<string, boolean> = {};
        for (const a of data.accounts) map[a.roleId] = Boolean(a.provisioned);
        setProvisionedMap(map);
        setProvisionedCount(data.provisionedCount || 0);
      }
    } catch {
      // ignore initial status error
    }
  };

  useEffect(() => {
    void loadAccountStatus();
  }, []);

  const roleMatrixById = useMemo(() => {
    const m = new Map<string, (typeof state.rolePermissions extends Array<infer T> | undefined ? T : never)>();
    for (const r of state.rolePermissions || []) m.set(r.roleId, r);
    return m;
  }, [state.rolePermissions]);

  const filteredAccounts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COMPANY_DEMO_ACCOUNTS.filter((acc) => {
      if (deptFilter !== 'all' && acc.departmentId !== deptFilter) return false;
      if (!q) return true;
      return (
        acc.fullName.toLowerCase().includes(q) ||
        acc.titleVi.toLowerCase().includes(q) ||
        acc.titleEn.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q) ||
        acc.employeeCode.toLowerCase().includes(q) ||
        acc.departmentName.toLowerCase().includes(q)
      );
    });
  }, [deptFilter, search]);

  const handleSeedAll34 = async (resetDefaults = false) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/enterprise/rbac/seed-company-org', {
        method: 'POST',
        body: JSON.stringify({ resetDefaults }),
      });
      const { data, errorText } = await safeReadApiJson<{
        ok?: boolean;
        createdCount?: number;
        updatedCount?: number;
        totalCompanyAccounts?: number;
        totalRolesCount?: number;
        state?: ErpSuiteState;
        error?: string;
      }>(res);
      if (!res.ok || !data?.state) {
        throw new Error(data?.error || errorText || 'Chỉ Quản trị viên (Manager) mới có quyền khởi tạo 34 tài khoản ROAR ERP.');
      }
      onStateChange(data.state);
      await loadAccountStatus();
      setNotice({
        type: 'ok',
        text: `Đã khởi tạo & đồng bộ đủ ${data.totalCompanyAccounts} tài khoản Công ty (tạo mới ${data.createdCount}, cập nhật ${data.updatedCount}) cùng ${data.totalRolesCount} vai trò RBAC. Chính sách mật khẩu: ${DEMO_DEFAULT_PASSWORD_DISPLAY}`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi khởi tạo tài khoản.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportDemoKitExcel = () => {
    const accountsSheet = COMPANY_DEMO_ACCOUNTS.map((acc) => ({
      'Mã NV': acc.employeeCode,
      'Khối / Phòng ban': acc.departmentName,
      'Chức danh (VI)': acc.titleVi,
      'Chức danh (EN)': acc.titleEn,
      'Họ tên nhân sự Demo': acc.fullName,
      'Email Đăng nhập': acc.email,
      'Username': acc.username,
      'Chính sách mật khẩu': DEMO_DEFAULT_PASSWORD_DISPLAY,
      'Cấp tài khoản': acc.memberRole === 'manager' ? 'Quản lý (Manager)' : 'Nhân viên (Member)',
      'Báo cáo trực tiếp cho': acc.reportsTo,
      'Phạm vi Chi nhánh': acc.allowedBranchScope,
      'Hạn mức Phê duyệt (VNĐ)': acc.approvalLimitVnd,
    }));

    const matrixSheet = COMPANY_DEMO_ACCOUNTS.map((acc) => {
      const live = roleMatrixById.get(acc.roleId);
      return {
        'Mã Vai trò': acc.roleId,
        'Chức danh': acc.titleVi,
        'Phòng ban': acc.departmentName,
        'Xem Giá vốn & Lãi gộp': (live?.canViewCostAndMargin ?? acc.canViewCostAndMargin) ? 'CÓ' : 'ẨN',
        'Duyệt Đơn / PO / Chi': (live?.canApproveOrders ?? acc.canApproveOrders) ? 'CÓ' : 'KHÔNG',
        'Khóa / Mở sổ Kế toán': (live?.canClosePeriod ?? acc.canClosePeriod) ? 'CÓ' : 'KHÔNG',
        'Xuất Excel': (live?.canExportExcel ?? acc.canExportExcel) ? 'CÓ' : 'KHÔNG',
        'Quản lý Bảng giá': (live?.canManagePricing ?? acc.canManagePricing) ? 'CÓ' : 'KHÔNG',
        'Khóa & Thu hồi Lô': (live?.canRecallLots ?? acc.canRecallLots) ? 'CÓ' : 'KHÔNG',
        'Vượt rào Rủi ro': (live?.canOverrideGuardrail ?? acc.canOverrideGuardrail) ? 'CÓ' : 'KHÔNG',
        'Xuất HĐ VAT NĐ123': (live?.canIssueVatInvoice ?? acc.canIssueVatInvoice) ? 'CÓ' : 'KHÔNG',
        'Phân hệ được mở': acc.allowedModules[0] === 'ALL' ? 'Toàn bộ NEXO ERP' : acc.allowedModules.join(', '),
      };
    });

    const scenariosSheet = COMPANY_DEMO_ACCOUNTS.map((acc, i) => ({
      'STT': i + 1,
      'Khối / Phòng ban': acc.departmentName,
      'Chức danh': acc.titleVi,
      'Email Demo': acc.email,
      'Mô tả Trách nhiệm': acc.description,
      'Kịch bản Demo Thực tế': acc.demoScenario,
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(accountsSheet), '1_TaiKhoan_34_ViTri');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(matrixSheet), '2_MaTran_PhanQuyen_RBAC');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scenariosSheet), '3_KichBan_Demo_PhongBan');
    XLSX.writeFile(wb, `ROAR_Coffee_Bo_CauHinh_PhanQuyen_Demo_34_ViTri_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Bộ 34 Tài khoản Tổ chức Công ty & Ma trận Phân quyền Demo (8 Khối Phòng ban)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Bấm trực tiếp vào <strong className="text-indigo-700 dark:text-indigo-400">Họ tên nhân sự</strong> bất kỳ để mở Hồ sơ Nhân sự chi tiết &amp; Sơ đồ Tổ chức cấp trên / cấp dưới · Mật khẩu:{' '}
            <code className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
              {DEMO_DEFAULT_PASSWORD_DISPLAY}
            </code>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSeedAll34(false)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            Khởi tạo & Đồng bộ 34 Tài khoản ({provisionedCount}/34)
          </button>
          <button
            type="button"
            onClick={handleExportDemoKitExcel}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Xuất Bộ Demo Excel (3 Sheet)
          </button>
          <button
            type="button"
            onClick={() => printCompanyRbacDemoSpec(COMPANY_DEMO_ACCOUNTS, state.rolePermissions || [])}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            In / PDF Quy chế Phân quyền (A4)
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/70">
          <button
            type="button"
            onClick={() => setDeptFilter('all')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
              deptFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Tất cả (34)
          </button>
          {COMPANY_DEPARTMENTS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDeptFilter(d.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 ${
                deptFilter === d.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {d.shortName}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm chức danh, RSM, Kế toán..."
            className="h-8 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>

      {/* 34 Accounts Table */}
      <div className="max-h-[520px] overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-slate-50 dark:bg-slate-900">
            <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
              <th className="py-2.5 pl-3 font-medium">Mã / Chức danh</th>
              <th className="py-2.5 px-2 font-medium">Họ tên & Email đăng nhập</th>
              <th className="py-2.5 px-2 font-medium">Phạm vi & Hạn mức</th>
              <th className="py-2.5 px-2 font-medium">Quyền trọng yếu (Live RBAC)</th>
              <th className="py-2.5 px-2 font-medium">Kịch bản Demo</th>
              <th className="py-2.5 pr-3 text-right font-medium">Vào vai Demo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {filteredAccounts.map((acc) => {
              const live = roleMatrixById.get(acc.roleId);
              const isSimulating = activeDemoRoleId === acc.roleId;
              const isProv = provisionedMap[acc.roleId];
              const flags = [
                (live?.canViewCostAndMargin ?? acc.canViewCostAndMargin) ? 'Giá vốn' : null,
                (live?.canApproveOrders ?? acc.canApproveOrders) ? 'Duyệt đơn' : null,
                (live?.canClosePeriod ?? acc.canClosePeriod) ? 'Khóa sổ' : null,
                (live?.canManagePricing ?? acc.canManagePricing) ? 'Bảng giá' : null,
                (live?.canRecallLots ?? acc.canRecallLots) ? 'Thu hồi lô' : null,
                (live?.canIssueVatInvoice ?? acc.canIssueVatInvoice) ? 'HĐ VAT' : null,
              ].filter(Boolean);

              return (
                <tr
                  key={acc.roleId}
                  className={
                    isSimulating
                      ? 'bg-indigo-50/70 dark:bg-indigo-950/30'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                  }
                >
                  <td className="py-2.5 pl-3 align-top">
                    <div className="font-semibold text-slate-900 dark:text-white">{acc.titleVi}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {acc.employeeCode} · {acc.departmentName}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 align-top">
                    <button
                      type="button"
                      onClick={() =>
                        openEmployeeProfileModal({
                          employeeCode: acc.employeeCode,
                          name: acc.fullName,
                          email: acc.email,
                          username: acc.username,
                          roleId: acc.roleId,
                        })
                      }
                      title="Bấm để xem Hồ sơ Nhân sự chi tiết & Sơ đồ Tổ chức"
                      className="text-left font-semibold text-indigo-700 hover:text-indigo-900 hover:underline dark:text-indigo-400 dark:hover:text-indigo-300 cursor-pointer"
                    >
                      {acc.fullName}
                    </button>
                    <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {acc.email}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {isProv ? 'Đã kích hoạt trên máy chủ' : 'Chưa khởi tạo'} · Báo cáo:{' '}
                      <button
                        type="button"
                        onClick={() => openEmployeeProfileModal({ name: acc.reportsTo })}
                        className="font-medium text-slate-700 hover:text-indigo-700 hover:underline dark:text-slate-300 dark:hover:text-indigo-400 cursor-pointer"
                      >
                        {acc.reportsTo}
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 align-top font-mono text-[11px] tabular-nums">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {fmtLimit(acc.approvalLimitVnd)}
                    </div>
                    <div className="text-slate-500">{acc.allowedBranchScope}</div>
                  </td>
                  <td className="py-2.5 px-2 align-top text-[11px] text-slate-600 dark:text-slate-300">
                    {flags.length > 0 ? flags.join(' · ') : 'Chỉ tác nghiệp / Ẩn giá vốn'}
                  </td>
                  <td className="py-2.5 px-2 align-top text-[11px] text-slate-500 dark:text-slate-400 max-w-[220px]">
                    {acc.demoScenario}
                  </td>
                  <td className="py-2.5 pr-3 align-top text-right">
                    {isSimulating ? (
                      <button
                        type="button"
                        onClick={() => setActiveDemoRoleId(null)}
                        className="inline-flex h-7 items-center gap-1 rounded bg-rose-600 px-2.5 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                      >
                        <LogOut className="h-3 w-3" />
                        Thoát Demo
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveDemoRoleId(acc.roleId)}
                        className="inline-flex h-7 items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-3 w-3" />
                        Vào vai
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
