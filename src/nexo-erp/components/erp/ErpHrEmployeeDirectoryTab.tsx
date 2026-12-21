import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  Award,
  Briefcase,
  Building2,
  Car,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  GraduationCap,
  Heart,
  IdCard,
  MapPin,
  Network,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ErpEmployeeProfile, ErpSuiteState } from '../../types/erpTypes';
import { COMPANY_DEPARTMENTS } from '../../data/erpCompanyOrgMatrix';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { printEmployeeHrProfileDossier } from '../../utils/erpPrintDocuments';
import { resolveEmployeeProfile } from '../../utils/erpEmployeeOrgChart';
import { ErpEmployeeOrgChartCard } from './ErpEmployeeOrgChartCard';

interface ErpHrEmployeeDirectoryTabProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager?: boolean;
}

type DetailTab = 'work' | 'org_chart' | 'private_id' | 'edu_license' | 'bank_benefits';

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const MARITAL_LABELS: Record<ErpEmployeeProfile['maritalStatus'], string> = {
  single: 'Độc thân',
  married: 'Đã kết hôn',
  divorced: 'Đã ly hôn',
  widowed: 'Góa',
};

const EDU_LABELS: Record<ErpEmployeeProfile['educationLevel'], string> = {
  high_school: 'THPT',
  vocational: 'Trung cấp nghề',
  college: 'Cao đẳng',
  bachelor: 'Đại học (Cử nhân / Kỹ sư)',
  master: 'Thạc sĩ (MBA / MSc)',
  phd: 'Tiến sĩ (PhD)',
};

const CONTRACT_LABELS: Record<ErpEmployeeProfile['contractType'], string> = {
  indefinite: 'HĐLĐ Không xác định thời hạn',
  fixed_36m: 'HĐLĐ Có thời hạn 36 tháng',
  fixed_12m: 'HĐLĐ Có thời hạn 12 tháng',
  probation: 'Hợp đồng Thử việc (2 tháng)',
  collaborator: 'Hợp đồng Cộng tác viên / Dịch vụ',
};

const STATUS_LABELS: Record<ErpEmployeeProfile['employmentStatus'], { label: string; cls: string }> = {
  active: { label: 'Đang làm việc', cls: 'text-emerald-700 dark:text-emerald-400' },
  probation: { label: 'Đang thử việc', cls: 'text-amber-700 dark:text-amber-400' },
  on_leave: { label: 'Nghỉ phép / Thai sản', cls: 'text-sky-700 dark:text-sky-400' },
  resigned: { label: 'Đã nghỉ việc', cls: 'text-rose-700 dark:text-rose-400' },
};

export const ErpHrEmployeeDirectoryTab: React.FC<ErpHrEmployeeDirectoryTabProps> = ({
  state,
  onStateChange,
}) => {
  const profiles = state.employeeProfiles || [];
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(profiles[0]?.id || '');
  const [detailTab, setDetailTab] = useState<DetailTab>('work');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Edit buffer for the currently selected employee profile
  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedId) || profiles[0] || null,
    [profiles, selectedId]
  );

  const [editDraft, setEditDraft] = useState<Partial<ErpEmployeeProfile>>({});

  const activeVal = <K extends keyof ErpEmployeeProfile>(key: K): ErpEmployeeProfile[K] => {
    if (editDraft[key] !== undefined) return editDraft[key] as ErpEmployeeProfile[K];
    return selectedProfile![key];
  };

  const setField = <K extends keyof ErpEmployeeProfile>(key: K, value: ErpEmployeeProfile[K]) => {
    setEditDraft((prev) => ({ ...prev, [key]: value }));
  };

  // New employee creation form fields
  const [newName, setNewName] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDeptId, setNewDeptId] = useState('sales');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCccd, setNewCccd] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profiles.filter((p) => {
      if (deptFilter !== 'all' && p.departmentId !== deptFilter) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.employeeCode.toLowerCase().includes(q) ||
        p.jobTitle.toLowerCase().includes(q) ||
        p.nationalId.toLowerCase().includes(q) ||
        p.workEmail.toLowerCase().includes(q) ||
        p.hometown.toLowerCase().includes(q)
      );
    });
  }, [profiles, deptFilter, search]);

  const kpis = useMemo(() => {
    const activeCount = profiles.filter((p) => p.employmentStatus === 'active').length;
    const syncedMemberCount = profiles.filter((p) => Boolean(p.linkedMemberId || p.linkedUsername)).length;
    const withDriverLicense = profiles.filter((p) => p.driverLicenseClass !== 'none').length;
    const totalMonthlyGross = profiles.reduce(
      (s, p) =>
        s +
        (p.baseSalaryVnd || 0) +
        (p.positionAllowanceVnd || 0) +
        (p.mealAllowanceVnd || 0) +
        (p.transportPhoneAllowanceVnd || 0),
      0
    );
    return { activeCount, syncedMemberCount, withDriverLicense, totalMonthlyGross };
  }, [profiles]);

  const handleSyncMembers = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/hr/profiles/sync-members', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      const { data, errorText } = await safeReadApiJson<{
        ok?: boolean;
        totalProfiles?: number;
        syncedExisting?: number;
        addedFromMembers?: number;
        state?: ErpSuiteState;
        error?: string;
      }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không thể đồng bộ hồ sơ thành viên.');
      onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã đồng bộ hoàn tất ${data.totalProfiles} hồ sơ nhân sự từ Tài khoản Thành viên & Cơ cấu Công ty (cập nhật ${data.syncedExisting}, thêm mới ${data.addedFromMembers}).`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi đồng bộ nhân sự.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSelected = async () => {
    if (!selectedProfile || Object.keys(editDraft).length === 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(`/api/erp/hr/profiles/${selectedProfile.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editDraft),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không thể lưu hồ sơ nhân sự.');
      onStateChange(data.state);
      setEditDraft({});
      setNotice({ type: 'ok', text: `Đã cập nhật hồ sơ nhân sự cho ${selectedProfile.fullName}.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi lưu hồ sơ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const dept = COMPANY_DEPARTMENTS.find((d) => d.id === newDeptId);
      const res = await memberAuthFetch('/api/erp/hr/profiles', {
        method: 'POST',
        body: JSON.stringify({
          fullName: newName.trim(),
          jobTitle: newTitle.trim() || 'Chuyên viên',
          departmentId: newDeptId,
          departmentName: dept?.name || 'Khối Kinh doanh',
          workEmail: newEmail.trim(),
          workPhone: newPhone.trim(),
          nationalId: newCccd.trim(),
        }),
      });
      const { data, errorText } = await safeReadApiJson<{
        ok?: boolean;
        profile?: ErpEmployeeProfile;
        state?: ErpSuiteState;
        error?: string;
      }>(res);
      if (!res.ok || !data?.state) throw new Error(data?.error || errorText || 'Không thể tạo hồ sơ nhân sự.');
      onStateChange(data.state);
      if (data.profile) {
        setSelectedId(data.profile.id);
        setEditDraft({});
      }
      setShowCreateForm(false);
      setNewName('');
      setNewTitle('');
      setNewEmail('');
      setNewPhone('');
      setNewCccd('');
      setNotice({ type: 'ok', text: `Đã tạo hồ sơ nhân sự mới: ${data.profile?.employeeCode} — ${data.profile?.fullName}.` });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi tạo hồ sơ.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportHrExcel = () => {
    const rows = profiles.map((p) => ({
      'Mã NV': p.employeeCode,
      'Họ và tên': p.fullName,
      'Tài khoản ERP': p.linkedUsername || '',
      'Chức danh': p.jobTitle,
      'Phòng ban': p.departmentName,
      'Quản lý trực tiếp': p.managerName,
      'Email công ty': p.workEmail,
      'SĐT': p.workPhone,
      'Số CCCD': p.nationalId,
      'Ngày cấp CCCD': p.nationalIdIssueDate,
      'Nơi cấp CCCD': p.nationalIdIssuePlace,
      'MST Cá nhân': p.personalTaxCode,
      'Số sổ BHXH': p.socialInsuranceNo,
      'Số thẻ BHYT': p.healthInsuranceNo,
      'Ngày sinh': p.dateOfBirth,
      'Tình trạng hôn nhân': MARITAL_LABELS[p.maritalStatus],
      'Người phụ thuộc': p.dependentsCount,
      'Quê quán': p.hometown,
      'Địa chỉ thường trú': p.permanentAddress,
      'Chỗ ở hiện tại': p.currentAddress,
      'Trình độ': EDU_LABELS[p.educationLevel],
      'Chuyên ngành': p.major,
      'Trường đào tạo': p.university,
      'Bằng lái xe': p.driverLicenseClass,
      'Số GPLX': p.driverLicenseNo || '',
      'Ngân hàng': p.bankName,
      'Số tài khoản': p.bankAccountNo,
      'Lương cơ bản (VNĐ)': p.baseSalaryVnd,
      'Tổng phụ cấp (VNĐ)': p.positionAllowanceVnd + p.mealAllowanceVnd + p.transportPhoneAllowanceVnd,
      'Phúc lợi': (p.benefits || []).join('; '),
      'Liên hệ khẩn cấp': `${p.emergencyContactName} (${p.emergencyContactPhone})`,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'HoSo_NhanSu_NEXO');
    XLSX.writeFile(wb, `ROAR_Coffee_HoSo_NhanSu_ChiTiet_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const hasUnsaved = Object.keys(editDraft).length > 0;

  return (
    <div className="space-y-4">
      {/* KPI Header Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng hồ sơ nhân sự toàn công ty</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {profiles.length} hồ sơ
          </div>
          <div className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
            {kpis.activeCount} nhân sự đang làm việc
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Liên kết Tài khoản Thành viên</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-indigo-700 dark:text-indigo-400">
            {kpis.syncedMemberCount}/{profiles.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Đồng bộ 2 chiều Thành viên & RBAC
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Nhân sự có Bằng lái xe (GPLX)</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {kpis.withDriverLicense} người
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Bao gồm hạng C, B2, A1 liên kết đội xe
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng quỹ lương & phụ cấp / tháng</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtVnd(kpis.totalMonthlyGross)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            Đủ CCCD, MST, BHXH & STK Ngân hàng
          </div>
        </div>
      </div>

      {/* Primary Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, mã NV, CCCD, quê quán..."
              className="h-8 w-56 rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">Tất cả Phòng ban ({profiles.length})</option>
            {COMPANY_DEPARTMENTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.shortName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSyncMembers}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            Đồng bộ từ Thành viên & 34 Nhân sự
          </button>
          <button
            type="button"
            onClick={() => setShowCreateForm((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm Hồ sơ NV
          </button>
          <button
            type="button"
            onClick={handleExportHrExcel}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Xuất Excel Nhân sự
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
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

      {showCreateForm && (
        <form
          onSubmit={handleCreateProfile}
          className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/60"
        >
          <div className="sm:col-span-12 text-xs font-semibold text-slate-900 dark:text-white">
            Tạo nhanh Hồ sơ Nhân sự mới (sau đó có thể bổ sung đầy đủ CCCD, Bằng cấp, Ngân hàng bên dưới)
          </div>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Họ và tên *"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-3 dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Chức danh (VD: Kế toán thuế)"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          />
          <select
            value={newDeptId}
            onChange={(e) => setNewDeptId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          >
            {COMPANY_DEPARTMENTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.shortName}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newCccd}
            onChange={(e) => setNewCccd(e.target.value)}
            placeholder="Số CCCD 12 số"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="Số điện thoại"
            className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 sm:col-span-1 cursor-pointer"
          >
            Tạo
          </button>
        </form>
      )}

      {/* Split-View: Master Directory Left + Full Odoo 4-Tab Employee Dossier Right */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left Directory List */}
        <div className="max-h-[680px] overflow-y-auto rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:divide-slate-800/70 xl:col-span-4">
          {filtered.map((p) => {
            const isSelected = selectedProfile?.id === p.id;
            const st = STATUS_LABELS[p.employmentStatus] || STATUS_LABELS.active;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedId(p.id);
                  setEditDraft({});
                }}
                className={`w-full px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {p.fullName}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">{p.employeeCode}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  {p.jobTitle} · {p.departmentName}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-500">
                  <span className="font-mono">CCCD: {p.nationalId || 'Chưa cập nhật'}</span>
                  <span className={`font-medium ${st.cls}`}>{st.label}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Detailed Odoo Employee Form */}
        {selectedProfile && (
          <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 xl:col-span-8">
            {/* Employee Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedProfile.fullName}
                  </h3>
                  <span className="font-mono text-xs text-slate-500">
                    {selectedProfile.employeeCode}
                  </span>
                  <span className="text-xs text-slate-400">·</span>
                  <span className={`text-xs font-semibold ${STATUS_LABELS[selectedProfile.employmentStatus].cls}`}>
                    {STATUS_LABELS[selectedProfile.employmentStatus].label}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <span>{selectedProfile.jobTitle}</span>
                  <span>·</span>
                  <span>{selectedProfile.departmentName}</span>
                  <span>·</span>
                  <span>Quản lý:</span>
                  <button
                    type="button"
                    onClick={() => {
                      const mgr = resolveEmployeeProfile(profiles, { name: selectedProfile.managerName });
                      if (mgr && mgr.id !== selectedProfile.id) {
                        setSelectedId(mgr.id);
                        setEditDraft({});
                      }
                    }}
                    className="font-semibold text-indigo-700 hover:underline dark:text-indigo-400 cursor-pointer"
                    title="Bấm để mở hồ sơ Quản lý trực tiếp"
                  >
                    {selectedProfile.managerName}
                  </button>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                  <span>{selectedProfile.workEmail}</span>
                  <span>·</span>
                  <span>{selectedProfile.workPhone}</span>
                  {selectedProfile.linkedUsername && (
                    <>
                      <span>·</span>
                      <span className="text-indigo-700 dark:text-indigo-400">
                        User ERP: @{selectedProfile.linkedUsername}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => printEmployeeHrProfileDossier(selectedProfile)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Printer className="h-3.5 w-3.5" />
                  In Sơ yếu lý lịch (A4)
                </button>
                <button
                  type="button"
                  disabled={!hasUnsaved || busy}
                  onClick={handleSaveSelected}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                    hasUnsaved
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-700 dark:bg-slate-800'
                  }`}
                >
                  <Save className="h-3.5 w-3.5" />
                  Lưu thay đổi
                </button>
              </div>
            </div>

            {/* 5 Odoo Profile Tabs (including Interactive Org Chart) */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/70">
              {(
                [
                  { id: 'work', label: 'Công việc & Sơ đồ', icon: Briefcase },
                  { id: 'org_chart', label: 'Sơ đồ Tổ chức', icon: Network },
                  { id: 'private_id', label: 'CCCD, Quê quán & Hôn nhân', icon: IdCard },
                  { id: 'edu_license', label: 'Bằng cấp & Bằng lái', icon: GraduationCap },
                  { id: 'bank_benefits', label: 'Ngân hàng, Lương & Phúc lợi', icon: CreditCard },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDetailTab(t.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      detailTab === t.id
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* TAB 1: WORK INFO + ODOO MINI ORG CHART SIDE-BY-SIDE */}
            {detailTab === 'work' && (
              <div className="grid grid-cols-1 gap-4 2xl:grid-cols-12">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:col-span-7">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Chức danh công việc</label>
                  <input
                    type="text"
                    value={activeVal('jobTitle')}
                    onChange={(e) => setField('jobTitle', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Phòng ban / Khối</label>
                  <input
                    type="text"
                    value={activeVal('departmentName')}
                    onChange={(e) => setField('departmentName', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Quản lý trực tiếp</label>
                  <input
                    type="text"
                    value={activeVal('managerName')}
                    onChange={(e) => setField('managerName', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Địa điểm / Chi nhánh làm việc</label>
                  <input
                    type="text"
                    value={activeVal('workLocation')}
                    onChange={(e) => setField('workLocation', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Loại hợp đồng lao động</label>
                  <select
                    value={activeVal('contractType')}
                    onChange={(e) => setField('contractType', e.target.value as ErpEmployeeProfile['contractType'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {Object.entries(CONTRACT_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Ngày vào làm</label>
                    <input
                      type="date"
                      value={activeVal('hireDate')}
                      onChange={(e) => setField('hireDate', e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-500">Trạng thái làm việc</label>
                    <select
                      value={activeVal('employmentStatus')}
                      onChange={(e) =>
                        setField('employmentStatus', e.target.value as ErpEmployeeProfile['employmentStatus'])
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                    >
                      {Object.entries(STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-500">Tài sản công ty cấp phát (Laptop, Xe, Thiết bị)</label>
                  <input
                    type="text"
                    value={activeVal('assignedAssets') || ''}
                    onChange={(e) => setField('assignedAssets', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 2xl:col-span-5 dark:border-slate-800 dark:bg-slate-950/40">
                <ErpEmployeeOrgChartCard
                  key={`work-org-${selectedProfile.id}`}
                  profiles={profiles}
                  activeEmployee={selectedProfile}
                  onSelectEmployee={(emp) => {
                    setSelectedId(emp.id);
                    setEditDraft({});
                  }}
                  compact
                />
              </div>
              </div>
            )}

            {/* DEDICATED FULL ODOO ORG CHART TAB */}
            {detailTab === 'org_chart' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <ErpEmployeeOrgChartCard
                  key={`full-org-${selectedProfile.id}`}
                  profiles={profiles}
                  activeEmployee={selectedProfile}
                  onSelectEmployee={(emp) => {
                    setSelectedId(emp.id);
                    setEditDraft({});
                  }}
                />
              </div>
            )}

            {/* TAB 2: PRIVATE INFO, CCCD, ADDRESS, HOMETOWN, MARITAL STATUS */}
            {detailTab === 'private_id' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Số CCCD / CMND (12 số)</label>
                  <input
                    type="text"
                    value={activeVal('nationalId')}
                    onChange={(e) => setField('nationalId', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Ngày cấp CCCD</label>
                  <input
                    type="date"
                    value={activeVal('nationalIdIssueDate')}
                    onChange={(e) => setField('nationalIdIssueDate', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Nơi cấp CCCD</label>
                  <input
                    type="text"
                    value={activeVal('nationalIdIssuePlace')}
                    onChange={(e) => setField('nationalIdIssuePlace', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Mã số thuế cá nhân (MST)</label>
                  <input
                    type="text"
                    value={activeVal('personalTaxCode')}
                    onChange={(e) => setField('personalTaxCode', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Số sổ BHXH</label>
                  <input
                    type="text"
                    value={activeVal('socialInsuranceNo')}
                    onChange={(e) => setField('socialInsuranceNo', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Số thẻ BHYT</label>
                  <input
                    type="text"
                    value={activeVal('healthInsuranceNo')}
                    onChange={(e) => setField('healthInsuranceNo', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Ngày sinh</label>
                  <input
                    type="date"
                    value={activeVal('dateOfBirth')}
                    onChange={(e) => setField('dateOfBirth', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Tình trạng hôn nhân</label>
                  <select
                    value={activeVal('maritalStatus')}
                    onChange={(e) =>
                      setField('maritalStatus', e.target.value as ErpEmployeeProfile['maritalStatus'])
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {Object.entries(MARITAL_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Người phụ thuộc (Giảm trừ TNCN)</label>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={activeVal('dependentsCount')}
                    onChange={(e) => setField('dependentsCount', Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] text-slate-500">Quê quán / Nguyên quán</label>
                  <input
                    type="text"
                    value={activeVal('hometown')}
                    onChange={(e) => setField('hometown', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] text-slate-500">Địa chỉ Thường trú (theo hộ khẩu / VNeID)</label>
                  <input
                    type="text"
                    value={activeVal('permanentAddress')}
                    onChange={(e) => setField('permanentAddress', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-[11px] text-slate-500">Địa chỉ Tạm trú / Chỗ ở hiện tại</label>
                  <input
                    type="text"
                    value={activeVal('currentAddress')}
                    onChange={(e) => setField('currentAddress', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Liên hệ khẩn cấp (Họ tên)</label>
                  <input
                    type="text"
                    value={activeVal('emergencyContactName')}
                    onChange={(e) => setField('emergencyContactName', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">SĐT Khẩn cấp</label>
                  <input
                    type="text"
                    value={activeVal('emergencyContactPhone')}
                    onChange={(e) => setField('emergencyContactPhone', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Mối quan hệ</label>
                  <input
                    type="text"
                    value={activeVal('emergencyContactRelation')}
                    onChange={(e) => setField('emergencyContactRelation', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
            )}

            {/* TAB 3: EDUCATION, CERTIFICATIONS & DRIVER'S LICENSE */}
            {detailTab === 'edu_license' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Trình độ Học vấn cao nhất</label>
                  <select
                    value={activeVal('educationLevel')}
                    onChange={(e) =>
                      setField('educationLevel', e.target.value as ErpEmployeeProfile['educationLevel'])
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {Object.entries(EDU_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Chuyên ngành đào tạo</label>
                  <input
                    type="text"
                    value={activeVal('major')}
                    onChange={(e) => setField('major', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Trường Đại học / Cao đẳng</label>
                  <input
                    type="text"
                    value={activeVal('university')}
                    onChange={(e) => setField('university', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Năm tốt nghiệp</label>
                  <input
                    type="text"
                    value={activeVal('graduationYear')}
                    onChange={(e) => setField('graduationYear', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-500">
                    Chứng chỉ chuyên môn / Ngoại ngữ (ngăn cách bằng dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={(activeVal('certifications') || []).join(', ')}
                    onChange={(e) =>
                      setField(
                        'certifications',
                        e.target.value.split(',').map((x) => x.trim()).filter(Boolean)
                      )
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2 border-t border-slate-100 pt-3 dark:border-slate-800 text-xs font-semibold text-slate-900 dark:text-white">
                  Giấy phép Lái xe (Bằng lái — Liên kết Đội xe & Giao nhận)
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Hạng Bằng lái xe</label>
                  <select
                    value={activeVal('driverLicenseClass')}
                    onChange={(e) =>
                      setField('driverLicenseClass', e.target.value as ErpEmployeeProfile['driverLicenseClass'])
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {['none', 'A1', 'A2', 'B1', 'B2', 'C', 'D', 'E', 'FC'].map((c) => (
                      <option key={c} value={c}>
                        {c === 'none' ? 'Chưa có GPLX' : `Hạng ${c}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Số Giấy phép Lái xe (GPLX)</label>
                  <input
                    type="text"
                    value={activeVal('driverLicenseNo') || ''}
                    onChange={(e) => setField('driverLicenseNo', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Ngày cấp GPLX</label>
                  <input
                    type="date"
                    value={activeVal('driverLicenseIssueDate') || ''}
                    onChange={(e) => setField('driverLicenseIssueDate', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Ngày hết hạn GPLX</label>
                  <input
                    type="text"
                    value={activeVal('driverLicenseExpiryDate') || ''}
                    onChange={(e) => setField('driverLicenseExpiryDate', e.target.value)}
                    placeholder="YYYY-MM-DD hoặc Không thời hạn"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
            )}

            {/* TAB 4: BANK ACCOUNT, PAYROLL & BENEFITS */}
            {detailTab === 'bank_benefits' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Tên Ngân hàng nhận lương</label>
                  <input
                    type="text"
                    value={activeVal('bankName')}
                    onChange={(e) => setField('bankName', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Số Tài khoản Ngân hàng</label>
                  <input
                    type="text"
                    value={activeVal('bankAccountNo')}
                    onChange={(e) => setField('bankAccountNo', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Tên Chủ tài khoản</label>
                  <input
                    type="text"
                    value={activeVal('bankAccountHolder')}
                    onChange={(e) => setField('bankAccountHolder', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs uppercase dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Chi nhánh Ngân hàng</label>
                  <input
                    type="text"
                    value={activeVal('bankBranch')}
                    onChange={(e) => setField('bankBranch', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Lương cơ bản (VNĐ/tháng)</label>
                  <input
                    type="number"
                    value={activeVal('baseSalaryVnd')}
                    onChange={(e) => setField('baseSalaryVnd', Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Lương đóng BHXH (VNĐ)</label>
                  <input
                    type="number"
                    value={activeVal('insuranceSalaryVnd')}
                    onChange={(e) => setField('insuranceSalaryVnd', Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Phụ cấp chức vụ / trách nhiệm</label>
                  <input
                    type="number"
                    value={activeVal('positionAllowanceVnd')}
                    onChange={(e) => setField('positionAllowanceVnd', Number(e.target.value) || 0)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Phụ cấp ăn trưa + Xăng xe/ĐT</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      value={activeVal('mealAllowanceVnd')}
                      onChange={(e) => setField('mealAllowanceVnd', Number(e.target.value) || 0)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                    <input
                      type="number"
                      value={activeVal('transportPhoneAllowanceVnd')}
                      onChange={(e) => setField('transportPhoneAllowanceVnd', Number(e.target.value) || 0)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-500">
                    Chế độ Phúc lợi & Đãi ngộ (ngăn cách dấu phẩy) · Phép năm: {activeVal('annualLeaveDays')} ngày/năm
                  </label>
                  <textarea
                    rows={2}
                    value={(activeVal('benefits') || []).join(', ')}
                    onChange={(e) =>
                      setField(
                        'benefits',
                        e.target.value.split(',').map((x) => x.trim()).filter(Boolean)
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
