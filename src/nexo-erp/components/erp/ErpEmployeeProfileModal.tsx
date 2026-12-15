import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Clock,
  CreditCard,
  ExternalLink,
  GraduationCap,
  IdCard,
  Mail,
  MapPin,
  Phone,
  Printer,
  ShieldCheck,
  ShoppingCart,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  ErpEmployeeProfile,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { findCompanyAccountByRoleId } from '../../data/erpCompanyOrgMatrix';
import {
  buildEffectiveEmployeeProfiles,
  ERP_OPEN_EMPLOYEE_PROFILE_EVENT,
  getInitials,
  resolveEmployeeOrgRelations,
  resolveEmployeeProfile,
  type OpenEmployeeProfileQuery,
} from '../../utils/erpEmployeeOrgChart';
import { printEmployeeHrProfileDossier } from '../../utils/erpPrintDocuments';
import { ErpEmployeeOrgChartCard } from './ErpEmployeeOrgChartCard';

interface ErpEmployeeProfileModalProps {
  profiles: ErpEmployeeProfile[];
  state?: ErpSuiteState | null;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
}

type ModalTab = 'work' | 'sales' | 'finance' | 'attendance' | 'private' | 'edu' | 'bank';

const fmtVnd = (n?: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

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

const STATUS_META: Record<ErpEmployeeProfile['employmentStatus'], { label: string; cls: string }> = {
  active: { label: 'Đang làm việc', cls: 'text-emerald-700 dark:text-emerald-400' },
  probation: { label: 'Đang thử việc', cls: 'text-amber-700 dark:text-amber-400' },
  on_leave: { label: 'Nghỉ phép / Thai sản', cls: 'text-sky-700 dark:text-sky-400' },
  resigned: { label: 'Đã nghỉ việc', cls: 'text-rose-700 dark:text-rose-400' },
};

const normStr = (s?: string) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

const FieldRow: React.FC<{ label: string; value?: string | number | null; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="space-y-0.5">
    <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
    <div
      className={`text-xs font-medium text-slate-900 dark:text-slate-100 ${
        mono ? 'font-mono tabular-nums' : ''
      }`}
    >
      {value !== undefined && value !== null && String(value).trim() !== '' ? value : '—'}
    </div>
  </div>
);

export const ErpEmployeeProfileModal: React.FC<ErpEmployeeProfileModalProps> = ({
  profiles,
  state,
  onNavigateModule,
}) => {
  const effectiveProfiles = useMemo(
    () => buildEffectiveEmployeeProfiles(profiles),
    [profiles]
  );

  const [selected, setSelected] = useState<ErpEmployeeProfile | null>(null);
  const [tab, setTab] = useState<ModalTab>('work');
  const [orgMode, setOrgMode] = useState<'focused' | 'by_position' | 'full_tree'>('focused');
  // Scope toggle for managers: inspect personal OR entire direct+indirect reporting line OR filtered by subordinate position
  const [scopeMode, setScopeMode] = useState<'self' | 'team'>('self');
  const [positionFilter, setPositionFilter] = useState<string>('ALL');

  useEffect(() => {
    const handler = (ev: Event) => {
      const q = (ev as CustomEvent<OpenEmployeeProfileQuery>).detail;
      if (!q) return;
      const found =
        resolveEmployeeProfile(effectiveProfiles, q) || effectiveProfiles[0] || null;
      if (found) {
        setSelected(found);
        setTab('work');
        setScopeMode('self');
        setPositionFilter('ALL');
        setOrgMode(q.focusOrgChart ? 'full_tree' : 'focused');
      }
    };
    window.addEventListener(ERP_OPEN_EMPLOYEE_PROFILE_EVENT, handler as EventListener);
    return () =>
      window.removeEventListener(ERP_OPEN_EMPLOYEE_PROFILE_EVENT, handler as EventListener);
  }, [effectiveProfiles]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const relations = useMemo(() => {
    if (!selected) return null;
    return resolveEmployeeOrgRelations(effectiveProfiles, selected);
  }, [effectiveProfiles, selected]);

  // Target people included in 360° Sales / Debt / Advances / Attendance roll-up
  const scopedPeople = useMemo<ErpEmployeeProfile[]>(() => {
    if (!selected) return [];
    if (scopeMode === 'self' || !relations || relations.allSubordinates.length === 0) {
      return [selected];
    }
    if (positionFilter !== 'ALL') {
      const matched = relations.allSubordinates.filter((p) => p.jobTitle === positionFilter);
      return matched.length > 0 ? matched : [selected];
    }
    return [selected, ...relations.allSubordinates];
  }, [selected, scopeMode, relations, positionFilter]);

  const scopedMatchers = useMemo(() => {
    const names = new Set<string>();
    const codes = new Set<string>();
    const usernames = new Set<string>();
    for (const p of scopedPeople) {
      if (p.fullName) names.add(normStr(p.fullName));
      if (p.employeeCode) codes.add(p.employeeCode.toLowerCase());
      if (p.linkedUsername) usernames.add(p.linkedUsername.toLowerCase());
    }
    const matchesPerson = (rawName?: string, rawCode?: string) => {
      if (rawCode && codes.has(rawCode.toLowerCase())) return true;
      const n = normStr(rawName);
      if (!n) return false;
      if (names.has(n) || usernames.has(n)) return true;
      for (const targetName of names) {
        if (targetName.length >= 4 && (n.includes(targetName) || targetName.includes(n))) {
          return true;
        }
      }
      return false;
    };
    return { matchesPerson };
  }, [scopedPeople]);

  // 360° Aggregated Operational Metrics (Sales, Debt/COD, Advances/Cash, Attendance/Leaves)
  const metrics360 = useMemo(() => {
    const orders = (state?.salesOrders || []).filter((so) =>
      scopedMatchers.matchesPerson(so.salesRep)
    );
    const orderCodes = new Set(orders.map((o) => o.code));
    const totalSalesVnd = orders.reduce((s, o) => s + (o.totalVnd || 0), 0);

    const debts = (state?.debtEntries || []).filter(
      (d) =>
        orderCodes.has(d.sourceDocCode) ||
        scopedMatchers.matchesPerson(d.partnerName)
    );
    const totalDebtRemainingVnd = debts.reduce((s, d) => s + (d.remainingAmountVnd || 0), 0);

    const advances = (state?.employeeAdvances || []).filter((a) =>
      scopedMatchers.matchesPerson(a.employeeName)
    );
    const totalAdvanceOutstandingVnd = advances.reduce(
      (s, a) =>
        s +
        (a.status === 'settled'
          ? 0
          : Math.max(0, (a.advanceAmountVnd || 0) - (a.actualSpentVnd || 0))),
      0
    );

    const cashTxs = (state?.cashTransactions || []).filter(
      (tx) =>
        scopedMatchers.matchesPerson(tx.actorName) ||
        scopedMatchers.matchesPerson(tx.counterpartyName)
    );

    const codRemittances = (state?.adminCodRemittances || []).filter(
      (c) =>
        scopedMatchers.matchesPerson(c.submittedBy) ||
        scopedMatchers.matchesPerson(c.confirmedBy) ||
        scopedMatchers.matchesPerson(c.sourceName)
    );

    const attendance = (state?.attendanceRecords || []).filter((a) =>
      scopedMatchers.matchesPerson(a.employeeName, a.employeeCode)
    );
    const totalWorkedHours = attendance.reduce((s, a) => s + (a.workedHours || 0), 0);
    const lateDays = attendance.filter((a) => a.lateMinutes > 0).length;

    const leaves = (state?.leaveRequests || []).filter((l) =>
      scopedMatchers.matchesPerson(l.employeeName)
    );

    return {
      orders,
      totalSalesVnd,
      debts,
      totalDebtRemainingVnd,
      advances,
      totalAdvanceOutstandingVnd,
      cashTxs,
      codRemittances,
      attendance,
      totalWorkedHours,
      lateDays,
      leaves,
    };
  }, [state, scopedMatchers]);

  if (!selected) return null;

  const statusMeta = STATUS_META[selected.employmentStatus] || STATUS_META.active;
  const roleSpec = findCompanyAccountByRoleId(selected.rbacRoleId);
  const totalMonthlyIncome =
    (selected.baseSalaryVnd || 0) +
    (selected.positionAllowanceVnd || 0) +
    (selected.mealAllowanceVnd || 0) +
    (selected.transportPhoneAllowanceVnd || 0);

  const hasSubordinates = (relations?.allSubordinates.length || 0) > 0;
  const indirectCount =
    (relations?.totalSubordinates || 0) - (relations?.directReports.length || 0);

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-[2px]"
      onClick={() => setSelected(null)}
    >
      <div
        className="flex max-h-[93dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/80">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">
              {getInitials(selected.fullName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                  {selected.fullName}
                </h3>
                <span className="font-mono text-xs text-slate-500">{selected.employeeCode}</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className={`text-xs font-semibold ${statusMeta.cls}`}>
                  {statusMeta.label}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                <span className="font-medium">{selected.jobTitle}</span>
                <span>·</span>
                <span>{selected.departmentName}</span>
                {selected.linkedUsername && (
                  <>
                    <span>·</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                      @{selected.linkedUsername}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => printEmployeeHrProfileDossier(selected)}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              In Sơ yếu lý lịch
            </button>
            {onNavigateModule && (
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  onNavigateModule('hrm_suite');
                }}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Mở HRM
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelected(null)}
              aria-label="Đóng hồ sơ nhân sự"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Manager Reporting-Line Scope Bar (Inspect Personal OR Direct + Indirect Subordinates OR by Subordinate Position) */}
        {hasSubordinates && relations && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 bg-emerald-50/70 px-5 py-2 text-xs dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-bold text-emerald-900 dark:text-emerald-300">
                <Users className="h-3.5 w-3.5" />
                Phạm vi xem Cấp trên:
              </span>
              <div className="inline-flex rounded-lg border border-emerald-200 bg-white p-0.5 dark:border-emerald-800 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => {
                    setScopeMode('self');
                    setPositionFilter('ALL');
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    scopeMode === 'self'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Chỉ cá nhân
                </button>
                <button
                  type="button"
                  onClick={() => setScopeMode('team')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                    scopeMode === 'team'
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Toàn tuyến ({relations.directReports.length} trực tiếp + {indirectCount} gián tiếp)
                </button>
              </div>
            </div>

            {scopeMode === 'team' && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Lọc theo chức vụ cấp dưới:
                </span>
                <select
                  value={positionFilter}
                  onChange={(e) => setPositionFilter(e.target.value)}
                  className="h-7 rounded-md border border-emerald-300 bg-white px-2 text-[11px] font-semibold text-slate-800 dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="ALL">
                    Tất cả chức vụ ({relations.totalSubordinates + 1} người)
                  </option>
                  {relations.subordinatesByPosition.map((pos) => (
                    <option key={pos.jobTitle} value={pos.jobTitle}>
                      {pos.jobTitle} ({pos.count} NS)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {/* 360° KPI Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-200 border-b border-slate-200 bg-white text-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('sales')}
            className="px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
          >
            <div className="text-[10.5px] text-slate-500">Bán hàng ({metrics360.orders.length} đơn SO)</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {fmtVnd(metrics360.totalSalesVnd)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('finance')}
            className="px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
          >
            <div className="text-[10.5px] text-slate-500">Công nợ liên quan ({metrics360.debts.length})</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {fmtVnd(metrics360.totalDebtRemainingVnd)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('finance')}
            className="px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
          >
            <div className="text-[10.5px] text-slate-500">Tạm ứng chưa hoàn ({metrics360.advances.length})</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
              {fmtVnd(metrics360.totalAdvanceOutstandingVnd)}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setTab('attendance')}
            className="px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
          >
            <div className="text-[10.5px] text-slate-500">Chấm công QR/GPS ({metrics360.attendance.length} lượt)</div>
            <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {metrics360.totalWorkedHours.toFixed(1)}h · {metrics360.lateDays} muộn
            </div>
          </button>
        </div>

        {/* Split Body: Left 360° Dossier Tabs + Right Multi-Tier Org Chart */}
        <div className="grid flex-1 min-h-0 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          {/* Left 7 Cols */}
          <div className="space-y-4 border-b border-slate-200 p-5 lg:col-span-7 lg:border-b-0 lg:border-r dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-100 pb-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                {selected.workEmail}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono">
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                {selected.workPhone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                {selected.workLocation}
              </span>
            </div>

            {/* 360° Tabs */}
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/70">
              {(
                [
                  { id: 'work', label: 'Hồ sơ & Quyền', icon: Briefcase },
                  { id: 'sales', label: `Bán hàng (${metrics360.orders.length})`, icon: ShoppingCart },
                  { id: 'finance', label: `Công nợ & Tạm ứng`, icon: Wallet },
                  { id: 'attendance', label: `Chấm công (${metrics360.attendance.length})`, icon: Clock },
                  { id: 'private', label: 'CCCD & Cá nhân', icon: IdCard },
                  { id: 'edu', label: 'Bằng cấp', icon: GraduationCap },
                  { id: 'bank', label: 'Lương & NH', icon: CreditCard },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      tab === t.id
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

            {/* TAB 1: WORK & RBAC PERMISSIONS */}
            {tab === 'work' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <FieldRow label="Chức danh công việc" value={selected.jobTitle} />
                  <FieldRow label="Phòng ban / Khối" value={selected.departmentName} />
                  <div className="space-y-0.5">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Quản lý trực tiếp</div>
                    <button
                      type="button"
                      onClick={() => {
                        const mgr = resolveEmployeeProfile(effectiveProfiles, {
                          name: selected.managerName,
                        });
                        if (mgr && mgr.id !== selected.id) setSelected(mgr);
                      }}
                      className="text-left text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
                    >
                      {selected.managerName || '—'}
                    </button>
                  </div>
                  <FieldRow label="Địa điểm / Phạm vi" value={selected.workLocation} />
                  <FieldRow
                    label="Loại Hợp đồng"
                    value={CONTRACT_LABELS[selected.contractType] || selected.contractType}
                  />
                  <FieldRow label="Ngày vào làm" value={selected.hireDate} mono />
                </div>

                {roleSpec && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        Phân quyền Cá nhân (RBAC · {roleSpec.roleId})
                      </span>
                      <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        Hạn mức duyệt: {fmtVnd(roleSpec.approvalLimitVnd)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {roleSpec.description}
                    </p>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                      <span>Xem giá vốn: <strong>{roleSpec.canViewCostAndMargin ? 'Có' : 'Không'}</strong></span>
                      <span>·</span>
                      <span>Duyệt đơn: <strong>{roleSpec.canApproveOrders ? 'Có' : 'Không'}</strong></span>
                      <span>·</span>
                      <span>Quản lý giá: <strong>{roleSpec.canManagePricing ? 'Có' : 'Không'}</strong></span>
                      <span>·</span>
                      <span>Thu hồi lô: <strong>{roleSpec.canRecallLots ? 'Có' : 'Không'}</strong></span>
                      <span>·</span>
                      <span>Xuất Excel: <strong>{roleSpec.canExportExcel ? 'Có' : 'Không'}</strong></span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: SALES ORDERS */}
            {tab === 'sales' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Đơn hàng Bán ra ({metrics360.orders.length})
                  </span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    Tổng: {fmtVnd(metrics360.totalSalesVnd)}
                  </span>
                </div>
                {metrics360.orders.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-8 text-center text-xs text-slate-500">
                    Chưa có đơn bán hàng SO nào trong phạm vi đang chọn (0).
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {metrics360.orders.map((so) => (
                      <div key={so.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            <span className="font-mono text-emerald-700 dark:text-emerald-400 mr-1.5">
                              {so.code}
                            </span>
                            {so.customerName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            NVKD: {so.salesRep} · Hạn TT: {so.dueDate} · TT: {so.paymentStatus}
                          </div>
                        </div>
                        <div className="font-mono font-bold tabular-nums">{fmtVnd(so.totalVnd)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: DEBT, COD & ADVANCES */}
            {tab === 'finance' && (
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Tạm ứng Nhân viên (TK 141 · {metrics360.advances.length})
                    </span>
                    <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                      Còn nợ: {fmtVnd(metrics360.totalAdvanceOutstandingVnd)}
                    </span>
                  </div>
                  {metrics360.advances.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-5 text-center text-xs text-slate-500">
                      Không có khoản tạm ứng nào (0).
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {metrics360.advances.map((adv) => (
                        <div key={adv.id} className="flex items-center justify-between px-3 py-2 text-xs">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {adv.code} · {adv.purpose}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {adv.employeeName} · {adv.date} · Trạng thái: {adv.status}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="font-bold">{fmtVnd(adv.advanceAmountVnd)}</div>
                            <div className="text-[10px] text-slate-500">
                              Thực chi: {fmtVnd(adv.actualSpentVnd || 0)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Công nợ Khách hàng / Đối tác theo tuyến ({metrics360.debts.length})
                    </span>
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                      Còn phải thu: {fmtVnd(metrics360.totalDebtRemainingVnd)}
                    </span>
                  </div>
                  {metrics360.debts.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-5 text-center text-xs text-slate-500">
                      Chưa phát sinh công nợ phải thu/phải trả liên quan (0).
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {metrics360.debts.map((d) => (
                        <div key={d.id} className="flex items-center justify-between px-3 py-2 text-xs">
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {d.code} · {d.partnerName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Chứng từ: {d.sourceDocCode} · Hạn: {d.dueDate}
                            </div>
                          </div>
                          <div className="font-mono font-bold text-amber-700 dark:text-amber-400">
                            {fmtVnd(d.remainingAmountVnd)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: QR/GPS ATTENDANCE & LEAVES */}
            {tab === 'attendance' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Lịch sử Chấm công QR/GPS ({metrics360.attendance.length})
                  </span>
                  <span className="font-mono text-slate-600 dark:text-slate-300">
                    Tổng: {metrics360.totalWorkedHours.toFixed(2)}h · Nghỉ phép: {metrics360.leaves.length}
                  </span>
                </div>
                {metrics360.attendance.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-8 text-center text-xs text-slate-500">
                    Chưa có lượt chấm công QR/GPS nào trong phạm vi đang chọn (0).
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {metrics360.attendance.slice(0, 15).map((a) => (
                      <div key={a.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {a.date} · {a.employeeName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {a.locationName} · {a.method.toUpperCase()}
                            {a.lateMinutes > 0 ? ` · Muộn ${a.lateMinutes}p` : ' · Đúng giờ'}
                          </div>
                        </div>
                        <div className="font-mono font-bold">{a.workedHours.toFixed(2)}h</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: PRIVATE INFO */}
            {tab === 'private' && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldRow label="Số CCCD / CMND" value={selected.nationalId} mono />
                <FieldRow label="Mã số thuế cá nhân" value={selected.personalTaxCode} mono />
                <FieldRow label="Ngày sinh" value={selected.dateOfBirth} mono />
                <FieldRow label="Tình trạng hôn nhân" value={MARITAL_LABELS[selected.maritalStatus]} />
                <FieldRow label="Số sổ BHXH" value={selected.socialInsuranceNo} mono />
                <FieldRow label="Số thẻ BHYT" value={selected.healthInsuranceNo} mono />
                <FieldRow label="Quê quán" value={selected.hometown} />
                <FieldRow label="Địa chỉ hiện tại" value={selected.currentAddress} />
                <FieldRow label="Liên hệ khẩn cấp" value={selected.emergencyContactName} />
                <FieldRow label="SĐT khẩn cấp" value={selected.emergencyContactPhone} mono />
              </div>
            )}

            {/* TAB 6: EDUCATION */}
            {tab === 'edu' && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldRow label="Trình độ học vấn" value={EDU_LABELS[selected.educationLevel]} />
                <FieldRow label="Chuyên ngành" value={selected.major} />
                <FieldRow label="Trường đào tạo" value={selected.university} />
                <FieldRow label="Năm tốt nghiệp" value={selected.graduationYear} mono />
                <FieldRow label="Hạng bằng lái xe" value={selected.driverLicenseClass} mono />
                <FieldRow label="Chứng chỉ" value={selected.certifications.join(', ')} />
              </div>
            )}

            {/* TAB 7: BANK & SALARY */}
            {tab === 'bank' && (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldRow label="Ngân hàng nhận lương" value={selected.bankName} />
                <FieldRow label="Số tài khoản" value={selected.bankAccountNo} mono />
                <FieldRow label="Chủ tài khoản" value={selected.bankAccountHolder} />
                <FieldRow label="Chi nhánh NH" value={selected.bankBranch} />
                <FieldRow label="Lương cơ bản" value={fmtVnd(selected.baseSalaryVnd)} mono />
                <FieldRow label="Tổng thu nhập gộp/tháng" value={fmtVnd(totalMonthlyIncome)} mono />
              </div>
            )}
          </div>

          {/* Right 5 Cols: Multi-Tier Direct & Indirect Org Tree + By-Position Explorer */}
          <div className="bg-slate-50/60 p-5 lg:col-span-5 dark:bg-slate-950/50">
            <ErpEmployeeOrgChartCard
              profiles={effectiveProfiles}
              activeEmployee={selected}
              defaultMode={orgMode}
              onSelectEmployee={(emp) => {
                setSelected(emp);
                setScopeMode('self');
                setPositionFilter('ALL');
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
