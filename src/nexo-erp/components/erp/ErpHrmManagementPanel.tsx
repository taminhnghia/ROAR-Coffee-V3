import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  Award,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Network,
  Plus,
  Search,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  ArrowRight,
  BarChart3,
  BookOpen,
} from 'lucide-react';
import type {
  ErpAppraisal,
  ErpEmployeeContract,
  ErpJournalEntry,
  ErpLeaveRequest,
  ErpRecruitmentCandidate,
  ErpSubModuleId,
  ErpSuiteState,
  ErpTimesheetEntry,
} from '../../types/erpTypes';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';

export interface ErpHrmManagementPanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  currentUserName?: string;
}

type HrmTabId = 'directory' | 'attendance' | 'leaves' | 'payroll' | 'recruitment' | 'appraisals';
type DirectoryViewMode = 'kanban' | 'table' | 'org';

const DEPARTMENTS = [
  'Ban Giám đốc',
  'Tài chính & Kế toán',
  'Kinh doanh & DMS',
  'Marketing & E-Com',
  'Xưởng Rang & Sản xuất',
  'Kho vận & Cung ứng',
  'Vận hành Chuỗi F&B',
  'Nhân sự & Hành chính',
  'Hệ thống & IT',
];

const CONTRACT_TYPE_LABEL: Record<ErpEmployeeContract['contractType'], string> = {
  probation: 'Thử việc (2 tháng)',
  '1_year': 'HĐLĐ 1 năm',
  '3_year': 'HĐLĐ 3 năm',
  indefinite: 'HĐ Không thời hạn',
};

const CONTRACT_STATUS_LABEL: Record<ErpEmployeeContract['status'], string> = {
  active: 'Đang làm việc',
  expiring_soon: 'Sắp hết hạn',
  ended: 'Đã nghỉ việc',
};

const LEAVE_TYPE_LABEL: Record<ErpLeaveRequest['leaveType'], string> = {
  annual: 'Phép năm',
  sick: 'Nghỉ ốm / BHXH',
  unpaid: 'Nghỉ không lương',
  business_trip: 'Công tác ngoài',
};

const RECRUIT_STAGES: Array<{ id: ErpRecruitmentCandidate['stage']; label: string; accent: string }> = [
  { id: 'applied', label: 'Ứng tuyển', accent: 'border-t-slate-400' },
  { id: 'screening', label: 'Sàng lọc CV', accent: 'border-t-sky-500' },
  { id: 'interview', label: 'Phỏng vấn', accent: 'border-t-amber-500' },
  { id: 'offer', label: 'Đề nghị Offer', accent: 'border-t-indigo-500' },
  { id: 'hired', label: 'Đã nhận việc', accent: 'border-t-emerald-500' },
];

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

const fmtVndShort = (n: number) => {
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
};

const getInitials = (name: string) => {
  const parts = (name || 'NV').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
};

/** Progressive Vietnam Personal Income Tax (7 brackets, VND/month) */
function calcVietnamPit(taxableIncome: number): number {
  if (taxableIncome <= 0) return 0;
  const brackets: Array<[number, number]> = [
    [5_000_000, 0.05],
    [5_000_000, 0.1],
    [8_000_000, 0.15],
    [14_000_000, 0.2],
    [20_000_000, 0.25],
    [28_000_000, 0.3],
    [Infinity, 0.35],
  ];
  let remain = taxableIncome;
  let tax = 0;
  for (const [cap, rate] of brackets) {
    const chunk = Math.min(remain, cap);
    tax += chunk * rate;
    remain -= chunk;
    if (remain <= 0) break;
  }
  return Math.round(tax);
}

interface PayrollComputedRow {
  emp: ErpEmployeeContract;
  baseSalary: number;
  allowance: number;
  bonus: number;
  grossIncome: number;
  employeeInsurance: number; // 10.5% (BHXH 8% + BHYT 1.5% + BHTN 1%)
  employerInsurance: number; // 21.5% (BHXH 17.5% + BHYT 3% + BHTN 1%)
  taxableIncome: number;
  pitTax: number;
  netPay: number;
  employerTotalCost: number;
}

export const ErpHrmManagementPanel: React.FC<ErpHrmManagementPanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  isManager,
  currentUserName = 'Quản trị viên',
}) => {
  const [activeTab, setActiveTab] = useState<HrmTabId>('directory');
  const [dirView, setDirView] = useState<DirectoryViewMode>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ErpEmployeeContract['status']>('all');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'info'; text: string } | null>(null);

  // Collapsible forms
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [showAddLeave, setShowAddLeave] = useState(false);
  const [showAddCandidate, setShowAddCandidate] = useState(false);
  const [showAddAppraisal, setShowAddAppraisal] = useState(false);
  const [showAddTimesheet, setShowAddTimesheet] = useState(false);

  // Employee form state
  const [empForm, setEmpForm] = useState({
    employeeCode: `ROAR-${String((state.employeeContracts || []).length + 101)}`,
    fullName: '',
    department: 'Kinh doanh & DMS',
    title: '',
    managerName: 'Nguyễn Minh Quân (CEO)',
    contractType: '1_year' as ErpEmployeeContract['contractType'],
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 365 * 86400_000).toISOString().slice(0, 10),
    baseSalaryVnd: 15_000_000,
    annualLeaveQuota: 12,
  });

  // Leave form state
  const [leaveForm, setLeaveForm] = useState({
    employeeName: currentUserName,
    department: 'Kinh doanh & DMS',
    leaveType: 'annual' as ErpLeaveRequest['leaveType'],
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    reason: '',
  });

  // Timesheet / Attendance form state
  const [tsForm, setTsForm] = useState({
    employeeName: currentUserName,
    projectName: 'Vận hành ROAR Coffee',
    taskTitle: 'Ca làm việc tiêu chuẩn (8h)',
    date: new Date().toISOString().slice(0, 10),
    hours: 8,
    billable: true,
  });

  // Candidate form state
  const [candForm, setCandForm] = useState({
    fullName: '',
    phone: '',
    position: 'Barista / Chuyên viên Rang xay',
    department: 'Vận hành Chuỗi F&B',
    expectedSalaryVnd: 12_000_000,
    interviewer: 'Trưởng phòng Nhân sự',
    notes: '',
  });

  // Appraisal form state
  const [apprForm, setApprForm] = useState({
    employeeName: '',
    department: 'Kinh doanh & DMS',
    period: `Q${Math.ceil((new Date().getMonth() + 1) / 3)}/${new Date().getFullYear()}`,
    kpiScore: 88,
    attitudeScore: 92,
    teamworkScore: 90,
    summary: '',
  });

  // Payroll state
  const [payrollMonth, setPayrollMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [defaultAllowanceVnd, setDefaultAllowanceVnd] = useState(1_500_000);
  const [bonusByEmpId, setBonusByEmpId] = useState<Record<string, number>>({});
  const [leaveStatusFilter, setLeaveStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  const flashNotice = (text: string, kind: 'ok' | 'info' = 'ok') => {
    setNotice({ kind, text });
  };

  // 100% live data: prefer state.employeeContracts, else map directly from live state.employeeProfiles
  const contracts: ErpEmployeeContract[] = useMemo(() => {
    if (state.employeeContracts && state.employeeContracts.length > 0) {
      return state.employeeContracts;
    }
    const profiles = state.employeeProfiles || [];
    return profiles.map((p) => ({
      id: p.id,
      employeeCode: p.employeeCode,
      fullName: p.fullName,
      department: p.departmentName || 'Vận hành ROAR',
      title: p.jobTitle || 'Nhân viên',
      managerName: p.managerName || 'Ban Giám đốc',
      contractType:
        p.contractType === 'indefinite'
          ? 'indefinite'
          : p.contractType === 'fixed_36m'
            ? '3_year'
            : p.contractType === 'probation'
              ? 'probation'
              : '1_year',
      startDate: p.hireDate || new Date().toISOString().slice(0, 10),
      endDate: p.contractType === 'indefinite' ? '2099-12-31' : '',
      baseSalaryVnd: Number(p.baseSalaryVnd) || 0,
      annualLeaveQuota: Number(p.annualLeaveDays) || 12,
      annualLeaveUsed: 0,
      status: p.employmentStatus === 'resigned' ? 'ended' : 'active',
    }));
  }, [state.employeeContracts, state.employeeProfiles]);

  const leaves = state.leaveRequests || [];
  const candidates = state.candidates || [];
  const appraisals = state.appraisals || [];
  const timesheets = state.timesheets || [];
  const qrAttendance = state.attendanceRecords || [];

  const activeContracts = useMemo(() => contracts.filter((c) => c.status !== 'ended'), [contracts]);

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return contracts.filter((c) => {
      if (deptFilter !== 'all' && c.department !== deptFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.employeeCode.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q)
      );
    });
  }, [contracts, deptFilter, statusFilter, searchQuery]);

  const deptList = useMemo(() => {
    const set = new Set<string>(DEPARTMENTS);
    contracts.forEach((c) => c.department && set.add(c.department));
    return Array.from(set);
  }, [contracts]);

  // Payroll computation
  const payrollRows: PayrollComputedRow[] = useMemo(() => {
    return activeContracts.map((emp) => {
      const baseSalary = Number(emp.baseSalaryVnd) || 0;
      const allowance = defaultAllowanceVnd;
      const bonus = Number(bonusByEmpId[emp.id]) || 0;
      const grossIncome = baseSalary + allowance + bonus;
      // BHXH cap at 46.8M VND (20x basic salary 2.34M)
      const insBase = Math.min(baseSalary, 46_800_000);
      const employeeInsurance = Math.round(insBase * 0.105);
      const employerInsurance = Math.round(insBase * 0.215);
      // Personal deduction 11M + nontaxable lunch allowance 730k
      const taxableIncome = Math.max(0, grossIncome - employeeInsurance - 11_000_000 - 730_000);
      const pitTax = calcVietnamPit(taxableIncome);
      const netPay = Math.max(0, grossIncome - employeeInsurance - pitTax);
      const employerTotalCost = grossIncome + employerInsurance;
      return {
        emp,
        baseSalary,
        allowance,
        bonus,
        grossIncome,
        employeeInsurance,
        employerInsurance,
        taxableIncome,
        pitTax,
        netPay,
        employerTotalCost,
      };
    });
  }, [activeContracts, defaultAllowanceVnd, bonusByEmpId]);

  const payrollTotals = useMemo(() => {
    return payrollRows.reduce(
      (acc, r) => {
        acc.gross += r.grossIncome;
        acc.empIns += r.employeeInsurance;
        acc.erIns += r.employerInsurance;
        acc.pit += r.pitTax;
        acc.net += r.netPay;
        acc.employerCost += r.employerTotalCost;
        return acc;
      },
      { gross: 0, empIns: 0, erIns: 0, pit: 0, net: 0, employerCost: 0 }
    );
  }, [payrollRows]);

  const pendingLeavesCount = useMemo(() => leaves.filter((l) => l.status === 'pending').length, [leaves]);
  const openCandidatesCount = useMemo(() => candidates.filter((c) => c.stage !== 'hired').length, [candidates]);
  const avgKpiScore = useMemo(() => {
    if (appraisals.length === 0) return 89;
    return Math.round(appraisals.reduce((s, a) => s + (a.overallScore || 0), 0) / appraisals.length);
  }, [appraisals]);

  const orgGroups = useMemo(() => {
    const map = new Map<string, ErpEmployeeContract[]>();
    filteredContracts.forEach((c) => {
      const list = map.get(c.department) || [];
      list.push(c);
      map.set(c.department, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [filteredContracts]);

  // --- Handlers ---
  const handleAddEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empForm.fullName.trim() || !empForm.title.trim()) return;
    const newContract: ErpEmployeeContract = {
      id: `emp-${Date.now()}`,
      employeeCode: empForm.employeeCode.trim() || `ROAR-${contracts.length + 101}`,
      fullName: empForm.fullName.trim(),
      department: empForm.department,
      title: empForm.title.trim(),
      managerName: empForm.managerName.trim() || 'Ban Giám đốc',
      contractType: empForm.contractType,
      startDate: empForm.startDate,
      endDate: empForm.contractType === 'indefinite' ? '2099-12-31' : empForm.endDate,
      baseSalaryVnd: Math.max(0, Number(empForm.baseSalaryVnd) || 0),
      annualLeaveQuota: Math.max(0, Number(empForm.annualLeaveQuota) || 12),
      annualLeaveUsed: 0,
      status: 'active',
    };
    onStateChange({
      ...state,
      employeeContracts: [newContract, ...contracts],
    });
    setEmpForm((prev) => ({
      ...prev,
      employeeCode: `ROAR-${contracts.length + 102}`,
      fullName: '',
      title: '',
    }));
    setShowAddEmp(false);
    flashNotice(`Đã thêm hồ sơ nhân sự ${newContract.fullName} (${newContract.employeeCode}).`);
  };

  const handleToggleEmployeeStatus = (id: string, nextStatus: ErpEmployeeContract['status']) => {
    const nextList = contracts.map((c) => (c.id === id ? { ...c, status: nextStatus } : c));
    onStateChange({ ...state, employeeContracts: nextList });
    flashNotice(`Đã cập nhật trạng thái nhân sự thành "${CONTRACT_STATUS_LABEL[nextStatus]}".`);
  };

  const handleRenewContract = (id: string) => {
    const nextList = contracts.map((c) => {
      if (c.id !== id) return c;
      const baseEnd = c.endDate && c.endDate !== '2099-12-31' ? new Date(c.endDate) : new Date();
      baseEnd.setFullYear(baseEnd.getFullYear() + 1);
      return {
        ...c,
        status: 'active' as const,
        endDate: baseEnd.toISOString().slice(0, 10),
      };
    });
    onStateChange({ ...state, employeeContracts: nextList });
    flashNotice('Đã gia hạn Hợp đồng lao động thêm 12 tháng.');
  };

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveForm.employeeName.trim() || !leaveForm.reason.trim()) return;
    const d1 = new Date(leaveForm.fromDate).getTime();
    const d2 = new Date(leaveForm.toDate).getTime();
    const days = Math.max(1, Math.round((Math.max(d1, d2) - Math.min(d1, d2)) / 86400_000) + 1);
    const matchedEmp = contracts.find(
      (c) => c.fullName.toLowerCase() === leaveForm.employeeName.trim().toLowerCase()
    );
    const remain = matchedEmp
      ? Math.max(0, matchedEmp.annualLeaveQuota - matchedEmp.annualLeaveUsed)
      : 12;

    const newLeave: ErpLeaveRequest = {
      id: `lv-${Date.now()}`,
      employeeName: leaveForm.employeeName.trim(),
      department: matchedEmp?.department || leaveForm.department,
      leaveType: leaveForm.leaveType,
      fromDate: leaveForm.fromDate,
      toDate: leaveForm.toDate,
      days,
      reason: leaveForm.reason.trim(),
      status: 'pending',
      annualBalanceRemaining: remain,
      createdAt: new Date().toISOString(),
    };
    onStateChange({
      ...state,
      leaveRequests: [newLeave, ...leaves],
    });
    setLeaveForm((prev) => ({ ...prev, reason: '' }));
    setShowAddLeave(false);
    flashNotice(`Đã gửi đơn nghỉ phép ${days} ngày cho ${newLeave.employeeName}.`);
  };

  const handleReviewLeave = (leave: ErpLeaveRequest, decision: 'approved' | 'rejected') => {
    const nextLeaves = leaves.map((l) =>
      l.id === leave.id
        ? {
            ...l,
            status: decision,
            reviewedBy: currentUserName,
            annualBalanceRemaining:
              decision === 'approved' && l.leaveType === 'annual'
                ? Math.max(0, l.annualBalanceRemaining - l.days)
                : l.annualBalanceRemaining,
          }
        : l
    );

    const nextContracts =
      decision === 'approved' && leave.leaveType === 'annual'
        ? contracts.map((c) =>
            c.fullName.toLowerCase() === leave.employeeName.toLowerCase()
              ? { ...c, annualLeaveUsed: c.annualLeaveUsed + leave.days }
              : c
          )
        : contracts;

    onStateChange({
      ...state,
      leaveRequests: nextLeaves,
      employeeContracts: nextContracts,
    });
    flashNotice(
      decision === 'approved'
        ? `Đã phê duyệt đơn nghỉ của ${leave.employeeName} (${leave.days} ngày).`
        : `Đã từ chối đơn nghỉ của ${leave.employeeName}.`
    );
  };

  const handleAddTimesheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tsForm.employeeName.trim()) return;
    const entry: ErpTimesheetEntry = {
      id: `ts-${Date.now()}`,
      employeeName: tsForm.employeeName.trim(),
      projectName: tsForm.projectName.trim() || 'Vận hành ROAR Coffee',
      taskTitle: tsForm.taskTitle.trim() || 'Chấm công ngày',
      date: tsForm.date,
      hours: Math.max(0.5, Number(tsForm.hours) || 8),
      hourlyCostVnd: 95_000,
      billableRateVnd: 165_000,
      billable: tsForm.billable,
    };
    onStateChange({
      ...state,
      timesheets: [entry, ...timesheets],
    });
    setShowAddTimesheet(false);
    flashNotice(`Đã ghi nhận ${entry.hours}h công cho ${entry.employeeName}.`);
  };

  const handleAddCandidate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!candForm.fullName.trim() || !candForm.position.trim()) return;
    const cand: ErpRecruitmentCandidate = {
      id: `cand-${Date.now()}`,
      fullName: candForm.fullName.trim(),
      phone: candForm.phone.trim() || '0900 000 000',
      position: candForm.position.trim(),
      department: candForm.department,
      expectedSalaryVnd: Math.max(0, Number(candForm.expectedSalaryVnd) || 12_000_000),
      stage: 'applied',
      interviewer: candForm.interviewer.trim() || 'Phòng Nhân sự',
      notes: candForm.notes.trim(),
      createdAt: new Date().toISOString(),
    };
    onStateChange({
      ...state,
      candidates: [cand, ...candidates],
    });
    setCandForm((prev) => ({ ...prev, fullName: '', phone: '', notes: '' }));
    setShowAddCandidate(false);
    flashNotice(`Đã thêm ứng viên ${cand.fullName} vào phễu tuyển dụng.`);
  };

  const handleAdvanceCandidate = (cand: ErpRecruitmentCandidate) => {
    const order: ErpRecruitmentCandidate['stage'][] = ['applied', 'screening', 'interview', 'offer', 'hired'];
    const idx = order.indexOf(cand.stage);
    if (idx < 0 || idx >= order.length - 1) return;
    const nextStage = order[idx + 1];
    onStateChange({
      ...state,
      candidates: candidates.map((c) => (c.id === cand.id ? { ...c, stage: nextStage } : c)),
    });
    flashNotice(`Đã chuyển ${cand.fullName} sang bước "${RECRUIT_STAGES[idx + 1].label}".`);
  };

  const handleConvertCandidateToEmployee = (cand: ErpRecruitmentCandidate) => {
    const alreadyExists = contracts.some(
      (c) => c.fullName.toLowerCase() === cand.fullName.toLowerCase()
    );
    if (alreadyExists) {
      flashNotice(`${cand.fullName} đã có hồ sơ trong Danh sách Nhân sự.`, 'info');
      return;
    }
    const newEmp: ErpEmployeeContract = {
      id: `emp-onboard-${Date.now()}`,
      employeeCode: `ROAR-${contracts.length + 101}`,
      fullName: cand.fullName,
      department: cand.department,
      title: cand.position,
      managerName: 'Trưởng bộ phận',
      contractType: 'probation',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: new Date(Date.now() + 60 * 86400_000).toISOString().slice(0, 10),
      baseSalaryVnd: cand.expectedSalaryVnd || 12_000_000,
      annualLeaveQuota: 12,
      annualLeaveUsed: 0,
      status: 'active',
    };
    onStateChange({
      ...state,
      employeeContracts: [newEmp, ...contracts],
    });
    flashNotice(`Đã Onboarding ${cand.fullName} thành nhân viên chính thức (${newEmp.employeeCode})!`);
  };

  const handleAddAppraisal = (e: React.FormEvent) => {
    e.preventDefault();
    const empName = apprForm.employeeName.trim() || activeContracts[0]?.fullName || 'Nhân sự ROAR';
    const overall = Math.round(
      apprForm.kpiScore * 0.5 + apprForm.attitudeScore * 0.25 + apprForm.teamworkScore * 0.25
    );
    const appr: ErpAppraisal = {
      id: `appr-${Date.now()}`,
      employeeName: empName,
      department: apprForm.department,
      period: apprForm.period,
      kpiScore: apprForm.kpiScore,
      attitudeScore: apprForm.attitudeScore,
      teamworkScore: apprForm.teamworkScore,
      overallScore: overall,
      reviewer: currentUserName,
      summary: apprForm.summary.trim() || 'Hoàn thành tốt mục tiêu KPI quý.',
      createdAt: new Date().toISOString(),
    };
    onStateChange({
      ...state,
      appraisals: [appr, ...appraisals],
    });
    setApprForm((prev) => ({ ...prev, summary: '' }));
    setShowAddAppraisal(false);
    flashNotice(`Đã lưu đánh giá KPI cho ${empName} (${overall}/100 điểm).`);
  };

  const handlePostPayrollToGl = () => {
    if (payrollRows.length === 0) return;
    const totalInsurance = payrollTotals.empIns + payrollTotals.erIns;
    const je: ErpJournalEntry = {
      id: `je-payroll-${Date.now()}`,
      code: `BL-${payrollMonth.replace('-', '')}`,
      date: new Date().toISOString().slice(0, 10),
      reference: `PAYROLL-${payrollMonth}`,
      source: 'payroll',
      description: `Hạch toán bảng lương tháng ${payrollMonth} (${payrollRows.length} nhân sự) — Nợ 6421 / Có 334, 3383, 3335`,
      lines: [
        {
          accountCode: '6421',
          accountName: 'Chi phí nhân viên quản lý & vận hành',
          debitVnd: payrollTotals.employerCost,
          creditVnd: 0,
          memo: `Tổng quỹ lương + BHXH DN tháng ${payrollMonth}`,
        },
        {
          accountCode: '334',
          accountName: 'Phải trả người lao động (Thực lĩnh)',
          debitVnd: 0,
          creditVnd: payrollTotals.net,
          memo: `Chuyển khoản lương Net tháng ${payrollMonth}`,
        },
        {
          accountCode: '3383',
          accountName: 'Bảo hiểm xã hội, BHYT, BHTN (32%)',
          debitVnd: 0,
          creditVnd: totalInsurance,
          memo: `NLĐ 10.5% + DN 21.5%`,
        },
        {
          accountCode: '3335',
          accountName: 'Thuế thu nhập cá nhân phải nộp',
          debitVnd: 0,
          creditVnd: payrollTotals.pit,
          memo: `Khấu trừ thuế TNCN tháng ${payrollMonth}`,
        },
      ],
      totalVnd: payrollTotals.employerCost,
      createdBy: currentUserName,
      createdAt: new Date().toISOString(),
    };

    onStateChange({
      ...state,
      journalEntries: [je, ...(state.journalEntries || [])],
    });
    flashNotice(
      `Đã hạch toán bút toán ${je.code} (${fmtVnd(je.totalVnd)}) vào Sổ cái Kế toán GL (Nợ 6421 / Có 334, 3383, 3335)!`
    );
  };

  const handleExportPayrollExcel = () => {
    const rows = payrollRows.map((r, i) => ({
      STT: i + 1,
      'Mã NV': r.emp.employeeCode,
      'Họ và tên': r.emp.fullName,
      'Phòng ban': r.emp.department,
      'Chức danh': r.emp.title,
      'Lương cơ bản': r.baseSalary,
      'Phụ cấp': r.allowance,
      'Thưởng KPI': r.bonus,
      'Tổng thu nhập (Gross)': r.grossIncome,
      'BHXH NLĐ (10.5%)': r.employeeInsurance,
      'Thuế TNCN': r.pitTax,
      'Thực lĩnh (Net)': r.netPay,
      'BHXH DN (21.5%)': r.employerInsurance,
      'Tổng CP Doanh nghiệp': r.employerTotalCost,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `BangLuong_${payrollMonth}`);
    XLSX.writeFile(wb, `ROAR_HRM_BangLuong_${payrollMonth}.xlsx`);
    flashNotice(`Đã xuất file Excel Bảng lương tháng ${payrollMonth}.`);
  };

  const filteredLeaves = useMemo(() => {
    if (leaveStatusFilter === 'all') return leaves;
    return leaves.filter((l) => l.status === leaveStatusFilter);
  }, [leaves, leaveStatusFilter]);

  const hrmTabs: Array<{ id: HrmTabId; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'directory', label: 'Hồ sơ & Hợp đồng', icon: Users, badge: activeContracts.length },
    { id: 'attendance', label: 'Chấm công & Giờ làm', icon: Clock, badge: timesheets.length + qrAttendance.length },
    { id: 'leaves', label: 'Nghỉ phép', icon: CalendarDays, badge: pendingLeavesCount },
    { id: 'payroll', label: 'Bảng lương & BHXH', icon: Wallet },
    { id: 'recruitment', label: 'Tuyển dụng', icon: UserPlus, badge: openCandidatesCount },
    { id: 'appraisals', label: 'Đánh giá KPI', icon: Award, badge: appraisals.length },
  ];

  return (
    <div className="space-y-4 text-slate-900 dark:text-slate-100">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-600 text-white">
              <Users className="h-4 w-4" />
            </div>
            <h2 className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white">
              Quản lý Nhân sự Toàn diện (ROAR HRM)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hồ sơ nhân viên, Sơ đồ tổ chức, Hợp đồng lao động, Chấm công, Duyệt phép, Bảng lương BHXH/TNCN & Tuyển dụng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onNavigateModule && (
            <>
              <button
                type="button"
                onClick={() => onNavigateModule('timesheet_budget')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Clock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                Chấm công QR/GPS
              </button>
              <button
                type="button"
                onClick={() => onNavigateModule('reports_hub')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <BarChart3 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Báo cáo Nhân sự Odoo
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setActiveTab('directory');
              setShowAddEmp(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#004422] whitespace-nowrap cursor-pointer dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm Nhân sự
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${
            notice.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300'
          }`}
        >
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 5-Column Flat KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Nhân sự hoạt động (FTE)</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {activeContracts.length}
            </span>
            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
              {orgGroups.length} phòng ban
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tổng Chi phí Lương / tháng</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {fmtVndShort(payrollTotals.employerCost)}
          </div>
          <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
            Net thực lĩnh: {fmtVndShort(payrollTotals.net)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Đơn nghỉ phép chờ duyệt</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {pendingLeavesCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Tổng {leaves.length} đơn
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Phễu Tuyển dụng</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
              {openCandidatesCount}
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 tabular-nums">
              {candidates.filter((c) => c.stage === 'hired').length} đã tuyển
            </span>
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Điểm KPI Trung bình</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {avgKpiScore}/100
            </span>
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
              {avgKpiScore >= 85 ? 'Hạng A' : avgKpiScore >= 70 ? 'Hạng B' : 'Hạng C'}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {hrmTabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              {typeof t.badge === 'number' && t.badge > 0 && (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: EMPLOYEE DIRECTORY, CONTRACTS & ORG CHART                   */}
      {/* ================================================================= */}
      {activeTab === 'directory' && (
        <div className="space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên, mã NV, chức danh..."
                  className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">Tất cả phòng ban ({contracts.length})</option>
                {deptList.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | ErpEmployeeContract['status'])}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="active">Đang làm việc</option>
                <option value="expiring_soon">Sắp hết hạn HĐ</option>
                <option value="ended">Đã nghỉ việc</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
                {(
                  [
                    { id: 'kanban', label: 'Thẻ NV' },
                    { id: 'table', label: 'Bảng HĐ' },
                    { id: 'org', label: 'Sơ đồ PB' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDirView(m.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                      dirView === m.id
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowAddEmp((v) => !v)}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo HĐLĐ
              </button>
            </div>
          </div>

          {/* Add Employee Form */}
          {showAddEmp && (
            <form
              onSubmit={handleAddEmployee}
              className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  Thêm Hồ sơ Nhân viên & Hợp đồng Lao động Mới
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddEmp(false)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Mã nhân viên
                  </label>
                  <input
                    required
                    value={empForm.employeeCode}
                    onChange={(e) => setEmpForm({ ...empForm, employeeCode: e.target.value })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Họ và tên *
                  </label>
                  <input
                    required
                    placeholder="VD: Trần Thị Minh Anh"
                    value={empForm.fullName}
                    onChange={(e) => setEmpForm({ ...empForm, fullName: e.target.value })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Phòng ban
                  </label>
                  <select
                    value={empForm.department}
                    onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {deptList.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Chức danh *
                  </label>
                  <input
                    required
                    placeholder="VD: Chuyên viên Rang xay"
                    value={empForm.title}
                    onChange={(e) => setEmpForm({ ...empForm, title: e.target.value })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Quản lý trực tiếp
                  </label>
                  <input
                    value={empForm.managerName}
                    onChange={(e) => setEmpForm({ ...empForm, managerName: e.target.value })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Loại Hợp đồng
                  </label>
                  <select
                    value={empForm.contractType}
                    onChange={(e) =>
                      setEmpForm({
                        ...empForm,
                        contractType: e.target.value as ErpEmployeeContract['contractType'],
                      })
                    }
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="probation">Thử việc (2 tháng)</option>
                    <option value="1_year">HĐLĐ 1 năm</option>
                    <option value="3_year">HĐLĐ 3 năm</option>
                    <option value="indefinite">HĐ Không thời hạn</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Lương cơ bản (VNĐ/tháng)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500_000}
                    value={empForm.baseSalaryVnd}
                    onChange={(e) => setEmpForm({ ...empForm, baseSalaryVnd: Number(e.target.value) })}
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button
                    type="submit"
                    className="h-8 flex-1 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
                  >
                    Lưu Hồ sơ Nhân sự
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* View 1: Odoo Employee Cards Grid */}
          {dirView === 'kanban' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredContracts.map((emp) => {
                const remainLeave = Math.max(0, emp.annualLeaveQuota - emp.annualLeaveUsed);
                return (
                  <div
                    key={emp.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          openEmployeeProfileModal({
                            employeeCode: emp.employeeCode,
                            name: emp.fullName,
                          })
                        }
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 font-mono text-xs font-bold text-white cursor-pointer hover:bg-[#00552B] dark:bg-slate-700"
                        title="Xem Hồ sơ 360°"
                      >
                        {getInitials(emp.fullName)}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {emp.fullName}
                          </h4>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              emp.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : emp.status === 'expiring_soon'
                                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {CONTRACT_STATUS_LABEL[emp.status]}
                          </span>
                        </div>
                        <div className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                          {emp.title}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <Building2 className="h-3 w-3 shrink-0" />
                          <span className="truncate">{emp.department}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
                      <div>
                        <span className="text-slate-400">Mã NV:</span>{' '}
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                          {emp.employeeCode}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-400">Phép còn:</span>{' '}
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          {remainLeave}/{emp.annualLeaveQuota}N
                        </span>
                      </div>
                      <div className="truncate text-slate-500 dark:text-slate-400">
                        {CONTRACT_TYPE_LABEL[emp.contractType]}
                      </div>
                      <div className="text-right font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                        {isManager ? fmtVndShort(emp.baseSalaryVnd) : '•••'}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() =>
                          openEmployeeProfileModal({
                            employeeCode: emp.employeeCode,
                            name: emp.fullName,
                          })
                        }
                        className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer dark:text-indigo-400"
                      >
                        Hồ sơ 360°
                      </button>
                      <div className="flex items-center gap-1">
                        {emp.status !== 'ended' && (
                          <button
                            type="button"
                            onClick={() => handleRenewContract(emp.id)}
                            className="rounded border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                          >
                            Gia hạn +1N
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleEmployeeStatus(
                              emp.id,
                              emp.status === 'ended' ? 'active' : 'ended'
                            )
                          }
                          className="rounded border border-slate-200 px-2 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                        >
                          {emp.status === 'ended' ? 'Mở lại' : 'Nghỉ việc'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* View 2: Contracts Table */}
          {dirView === 'table' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Mã NV</th>
                    <th className="px-3 py-2.5">Họ và tên</th>
                    <th className="px-3 py-2.5">Phòng ban / Chức danh</th>
                    <th className="px-3 py-2.5">Loại HĐLĐ</th>
                    <th className="px-3 py-2.5">Hiệu lực</th>
                    <th className="px-3 py-2.5 text-right">Lương cơ bản</th>
                    <th className="px-3 py-2.5 text-right">Phép năm</th>
                    <th className="px-3 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredContracts.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                        {emp.employeeCode}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                        {emp.fullName}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{emp.title}</div>
                        <div className="text-[11px] text-slate-500">{emp.department}</div>
                      </td>
                      <td className="px-3 py-2.5">{CONTRACT_TYPE_LABEL[emp.contractType]}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">
                        {emp.startDate} → {emp.endDate === '2099-12-31' ? 'Vô thời hạn' : emp.endDate}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                        {isManager ? fmtVnd(emp.baseSalaryVnd) : '••••••••'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {Math.max(0, emp.annualLeaveQuota - emp.annualLeaveUsed)}/{emp.annualLeaveQuota}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRenewContract(emp.id)}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-200"
                        >
                          Gia hạn
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* View 3: Department Org Chart */}
          {dirView === 'org' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {orgGroups.map(([dept, members]) => {
                const deptCost = members.reduce((s, m) => s + m.baseSalaryVnd, 0);
                return (
                  <div
                    key={dept}
                    className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <Network className="h-4 w-4 text-[#00552B] dark:text-emerald-400" />
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">{dept}</h4>
                      </div>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 tabular-nums">
                        {members.length} NV
                      </span>
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {members.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950/60"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {m.fullName}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">{m.title}</div>
                          </div>
                          <span className="font-mono text-[10px] text-slate-500 shrink-0 ml-2">
                            {m.employeeCode}
                          </span>
                        </div>
                      ))}
                    </div>
                    {isManager && (
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] text-slate-500 dark:border-slate-800">
                        <span>Quỹ lương cơ bản bộ phận:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {fmtVndShort(deptCost)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: ATTENDANCE & TIMESHEETS                                     */}
      {/* ================================================================= */}
      {activeTab === 'attendance' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Nhật ký Chấm công & Bảng giờ làm việc
              </h3>
              <p className="text-xs text-slate-500">
                Tổng giờ ghi nhận:{' '}
                <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                  {timesheets.reduce((s, t) => s + t.hours, 0).toFixed(1)}h
                </strong>{' '}
                · Bản ghi QR/GPS: <strong className="font-mono tabular-nums">{qrAttendance.length}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule('timesheet_budget')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Mở Trạm Chấm công QR/GPS
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddTimesheet((v) => !v)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Ghi nhận Công ngày
              </button>
            </div>
          </div>

          {showAddTimesheet && (
            <form
              onSubmit={handleAddTimesheet}
              className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-emerald-900/60 dark:bg-emerald-950/20"
            >
              <input
                required
                placeholder="Tên nhân sự"
                value={tsForm.employeeName}
                onChange={(e) => setTsForm({ ...tsForm, employeeName: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                placeholder="Dự án / Chi nhánh"
                value={tsForm.projectName}
                onChange={(e) => setTsForm({ ...tsForm, projectName: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                placeholder="Nội dung ca làm"
                value={tsForm.taskTitle}
                onChange={(e) => setTsForm({ ...tsForm, taskTitle: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={tsForm.date}
                onChange={(e) => setTsForm({ ...tsForm, date: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                value={tsForm.hours}
                onChange={(e) => setTsForm({ ...tsForm, hours: Number(e.target.value) })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
              >
                Lưu công
              </button>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Ngày</th>
                  <th className="px-3 py-2.5">Nhân sự</th>
                  <th className="px-3 py-2.5">Dự án / Bộ phận</th>
                  <th className="px-3 py-2.5">Công việc / Ca</th>
                  <th className="px-3 py-2.5 text-right">Số giờ</th>
                  <th className="px-3 py-2.5 text-right">Loại giờ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {timesheets.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Chưa có bản ghi bảng công nào. Nhấn &quot;Ghi nhận Công ngày&quot; để bắt đầu.
                    </td>
                  </tr>
                ) : (
                  timesheets.slice(0, 30).map((ts) => (
                    <tr key={ts.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-500">{ts.date}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                        {ts.employeeName}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300">{ts.projectName}</td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">{ts.taskTitle}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                        {ts.hours}h
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            ts.billable
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {ts.billable ? 'Tính công chuẩn' : 'Nội bộ'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: LEAVE MANAGEMENT & APPROVALS                               */}
      {/* ================================================================= */}
      {activeTab === 'leaves' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `Tất cả (${leaves.length})` },
                  { id: 'pending', label: `Chờ duyệt (${pendingLeavesCount})` },
                  { id: 'approved', label: 'Đã duyệt' },
                  { id: 'rejected', label: 'Từ chối' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLeaveStatusFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    leaveStatusFilter === f.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowAddLeave((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tạo Đơn Nghỉ phép
            </button>
          </div>

          {showAddLeave && (
            <form
              onSubmit={handleSubmitLeave}
              className="grid grid-cols-1 gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-amber-900/60 dark:bg-amber-950/20"
            >
              <input
                required
                placeholder="Nhân viên"
                value={leaveForm.employeeName}
                onChange={(e) => setLeaveForm({ ...leaveForm, employeeName: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <select
                value={leaveForm.leaveType}
                onChange={(e) =>
                  setLeaveForm({ ...leaveForm, leaveType: e.target.value as ErpLeaveRequest['leaveType'] })
                }
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="annual">Phép năm</option>
                <option value="sick">Nghỉ ốm / BHXH</option>
                <option value="unpaid">Không lương</option>
                <option value="business_trip">Công tác</option>
              </select>
              <input
                type="date"
                value={leaveForm.fromDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={leaveForm.toDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                placeholder="Lý do nghỉ..."
                value={leaveForm.reason}
                onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
              >
                Gửi đơn
              </button>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Nhân sự</th>
                  <th className="px-3 py-2.5">Loại phép</th>
                  <th className="px-3 py-2.5">Thời gian</th>
                  <th className="px-3 py-2.5 text-right">Số ngày</th>
                  <th className="px-3 py-2.5">Lý do</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-3 py-2.5 text-right">Phê duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      Không có đơn nghỉ phép nào trong mục này.
                    </td>
                  </tr>
                ) : (
                  filteredLeaves.map((lv) => (
                    <tr key={lv.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{lv.employeeName}</div>
                        <div className="text-[11px] text-slate-500">{lv.department}</div>
                      </td>
                      <td className="px-3 py-2.5">{LEAVE_TYPE_LABEL[lv.leaveType]}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {lv.fromDate} → {lv.toDate}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                        {lv.days} ngày
                      </td>
                      <td className="px-3 py-2.5 max-w-[220px] truncate text-slate-600 dark:text-slate-400">
                        {lv.reason}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            lv.status === 'approved'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : lv.status === 'rejected'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {lv.status === 'approved'
                            ? 'Đã duyệt'
                            : lv.status === 'rejected'
                              ? 'Từ chối'
                              : 'Chờ duyệt'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {lv.status === 'pending' && isManager ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleReviewLeave(lv, 'approved')}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              Duyệt
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewLeave(lv, 'rejected')}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                            >
                              Từ chối
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">{lv.reviewedBy || '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: PAYROLL ENGINE (BHXH 10.5% / 21.5% + PIT + GL POSTING)     */}
      {/* ================================================================= */}
      {activeTab === 'payroll' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Kỳ lương:</span>
                <input
                  type="month"
                  value={payrollMonth}
                  onChange={(e) => setPayrollMonth(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">Phụ cấp chuẩn:</span>
                <input
                  type="number"
                  step={100_000}
                  value={defaultAllowanceVnd}
                  onChange={(e) => setDefaultAllowanceVnd(Math.max(0, Number(e.target.value) || 0))}
                  className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportPayrollExcel}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                Xuất Excel Bảng lương
              </button>
              {isManager && (
                <button
                  type="button"
                  onClick={handlePostPayrollToGl}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] whitespace-nowrap cursor-pointer dark:bg-emerald-600"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Hạch toán Sổ cái (Nợ 6421)
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Nhân sự</th>
                  <th className="px-3 py-2.5 text-right">Lương CB</th>
                  <th className="px-3 py-2.5 text-right">Phụ cấp</th>
                  <th className="px-3 py-2.5 text-right">Thưởng KPI</th>
                  <th className="px-3 py-2.5 text-right">BHXH NLĐ (10.5%)</th>
                  <th className="px-3 py-2.5 text-right">Thuế TNCN</th>
                  <th className="px-3 py-2.5 text-right">Thực lĩnh (Net)</th>
                  <th className="px-3 py-2.5 text-right">CP Doanh nghiệp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payrollRows.map((row) => (
                  <tr key={row.emp.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900 dark:text-white">{row.emp.fullName}</div>
                      <div className="text-[10px] text-slate-500">
                        {row.emp.employeeCode} · {row.emp.department}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">{fmtVnd(row.baseSalary)}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {fmtVnd(row.allowance)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        step={500_000}
                        min={0}
                        value={bonusByEmpId[row.emp.id] || 0}
                        onChange={(e) =>
                          setBonusByEmpId((prev) => ({
                            ...prev,
                            [row.emp.id]: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="h-7 w-24 rounded border border-slate-200 bg-slate-50 px-1.5 text-right font-mono text-[11px] tabular-nums dark:border-slate-700 dark:bg-slate-800"
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                      -{fmtVnd(row.employeeInsurance)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                      -{fmtVnd(row.pitTax)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtVnd(row.netPay)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {fmtVnd(row.employerTotalCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold dark:border-slate-700 dark:bg-slate-950">
                <tr>
                  <td className="px-3 py-2.5 text-xs">TỔNG CỘNG ({payrollRows.length} NV)</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {fmtVnd(payrollRows.reduce((s, r) => s + r.baseSalary, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {fmtVnd(payrollRows.reduce((s, r) => s + r.allowance, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {fmtVnd(payrollRows.reduce((s, r) => s + r.bonus, 0))}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    -{fmtVnd(payrollTotals.empIns)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                    -{fmtVnd(payrollTotals.pit)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {fmtVnd(payrollTotals.net)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                    {fmtVnd(payrollTotals.employerCost)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: RECRUITMENT KANBAN PIPELINE                                */}
      {/* ================================================================= */}
      {activeTab === 'recruitment' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Phễu Tuyển dụng Nhân sự (ATS Pipeline)
              </h3>
              <p className="text-xs text-slate-500">
                Chuyển vòng ứng viên trực tiếp và 1-click Onboarding thành Hợp đồng lao động chính thức
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddCandidate((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Thêm Ứng viên
            </button>
          </div>

          {showAddCandidate && (
            <form
              onSubmit={handleAddCandidate}
              className="grid grid-cols-1 gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-indigo-900/60 dark:bg-indigo-950/20"
            >
              <input
                required
                placeholder="Họ tên ứng viên *"
                value={candForm.fullName}
                onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                placeholder="Số điện thoại"
                value={candForm.phone}
                onChange={(e) => setCandForm({ ...candForm, phone: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                placeholder="Vị trí ứng tuyển *"
                value={candForm.position}
                onChange={(e) => setCandForm({ ...candForm, position: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <select
                value={candForm.department}
                onChange={(e) => setCandForm({ ...candForm, department: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {deptList.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step={500_000}
                placeholder="Lương kỳ vọng"
                value={candForm.expectedSalaryVnd}
                onChange={(e) => setCandForm({ ...candForm, expectedSalaryVnd: Number(e.target.value) })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
              >
                Lưu ứng viên
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {RECRUIT_STAGES.map((stage) => {
              const stageList = candidates.filter((c) => c.stage === stage.id);
              return (
                <div
                  key={stage.id}
                  className={`rounded-xl border border-slate-200 border-t-4 ${stage.accent} bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60`}
                >
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">{stage.label}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600 border border-slate-200 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300">
                      {stageList.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {stageList.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-[11px] text-slate-400 dark:border-slate-800">
                        Trống
                      </div>
                    ) : (
                      stageList.map((cand) => (
                        <div
                          key={cand.id}
                          className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
                        >
                          <div className="text-xs font-bold text-slate-900 dark:text-white">
                            {cand.fullName}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">{cand.position}</div>
                          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                            <span>{cand.department}</span>
                            <span className="font-mono font-semibold tabular-nums">
                              {fmtVndShort(cand.expectedSalaryVnd)}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center justify-end gap-1 border-t border-slate-100 pt-1.5 dark:border-slate-800">
                            {cand.stage !== 'hired' ? (
                              <button
                                type="button"
                                onClick={() => handleAdvanceCandidate(cand)}
                                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white hover:bg-indigo-600 cursor-pointer dark:bg-slate-700"
                              >
                                Vòng sau
                                <ArrowRight className="h-3 w-3" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleConvertCandidateToEmployee(cand)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <UserCheck className="h-3 w-3" />
                                Tạo HĐLĐ
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 6: APPRAISALS & KPI REVIEW                                    */}
      {/* ================================================================= */}
      {activeTab === 'appraisals' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Đánh giá Năng lực & KPI Định kỳ 360°
              </h3>
              <p className="text-xs text-slate-500">
                Điểm tổng hợp = 50% KPI + 25% Thái độ + 25% Phối hợp nhóm · Đồng bộ trực tiếp sang Báo cáo Odoo Nhân sự
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddAppraisal((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Tạo Phiếu Đánh giá
            </button>
          </div>

          {showAddAppraisal && (
            <form
              onSubmit={handleAddAppraisal}
              className="grid grid-cols-1 gap-3 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-emerald-900/60 dark:bg-emerald-950/20"
            >
              <select
                value={apprForm.employeeName}
                onChange={(e) => {
                  const found = contracts.find((c) => c.fullName === e.target.value);
                  setApprForm({
                    ...apprForm,
                    employeeName: e.target.value,
                    department: found?.department || apprForm.department,
                  });
                }}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">Chọn nhân sự...</option>
                {activeContracts.map((c) => (
                  <option key={c.id} value={c.fullName}>
                    {c.fullName} ({c.department})
                  </option>
                ))}
              </select>
              <input
                placeholder="Kỳ đánh giá (Q4/2026)"
                value={apprForm.period}
                onChange={(e) => setApprForm({ ...apprForm, period: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Điểm KPI (0-100)"
                value={apprForm.kpiScore}
                onChange={(e) => setApprForm({ ...apprForm, kpiScore: Number(e.target.value) })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                min={0}
                max={100}
                placeholder="Thái độ (0-100)"
                value={apprForm.attitudeScore}
                onChange={(e) => setApprForm({ ...apprForm, attitudeScore: Number(e.target.value) })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-mono tabular-nums dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                placeholder="Nhận xét tổng hợp..."
                value={apprForm.summary}
                onChange={(e) => setApprForm({ ...apprForm, summary: e.target.value })}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="h-8 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer"
              >
                Lưu Đánh giá
              </button>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Nhân sự</th>
                  <th className="px-3 py-2.5">Kỳ</th>
                  <th className="px-3 py-2.5 text-right">KPI (50%)</th>
                  <th className="px-3 py-2.5 text-right">Thái độ (25%)</th>
                  <th className="px-3 py-2.5 text-right">Teamwork (25%)</th>
                  <th className="px-3 py-2.5 text-right">Tổng điểm</th>
                  <th className="px-3 py-2.5">Xếp loại</th>
                  <th className="px-3 py-2.5">Nhận xét</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {appraisals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      Chưa có phiếu đánh giá KPI nào. Nhấn &quot;Tạo Phiếu Đánh giá&quot; để lưu kỳ đánh giá đầu tiên.
                    </td>
                  </tr>
                ) : (
                  appraisals.map((a) => {
                    const rank =
                      a.overallScore >= 90
                        ? { label: 'Xuất sắc', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' }
                        : a.overallScore >= 80
                          ? { label: 'Tốt', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' }
                          : a.overallScore >= 65
                            ? { label: 'Khá', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300' }
                            : { label: 'Cần cải thiện', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' };
                    return (
                      <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-slate-900 dark:text-white">{a.employeeName}</div>
                          <div className="text-[11px] text-slate-500">{a.department}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">{a.period}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{a.kpiScore}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{a.attitudeScore}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{a.teamworkScore}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {a.overallScore}/100
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`rounded px-2 py-0.5 text-[10px] font-semibold ${rank.cls}`}>
                            {rank.label}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 max-w-[240px] truncate text-slate-600 dark:text-slate-400">
                          {a.summary}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
