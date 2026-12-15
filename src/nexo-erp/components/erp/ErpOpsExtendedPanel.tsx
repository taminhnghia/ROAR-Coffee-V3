import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Gift,
  Plus,
  Send,
  UserPlus,
  Wrench,
} from 'lucide-react';
import type {
  ErpMaintenanceRequest,
  ErpReferralRecord,
  ErpShiftPlan,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { CompactTabBar } from '../ui/CompactTabBar';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpOpsExtendedPanelProps {
  activeSubModule: Extract<ErpSubModuleId, 'maintenance' | 'planning_referrals'>;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const SHIFT_LABELS: Record<ErpShiftPlan['shiftType'], string> = {
  morning: 'Ca sáng (08:00–12:00)',
  afternoon: 'Ca chiều (13:30–17:30)',
  evening: 'Ca tối (17:30–21:30)',
  full_day: 'Hành chính cả ngày',
  onsite: 'Đi tuyến / Công tác ngoài',
};

const REFERRAL_STAGE_LABELS: Record<ErpReferralRecord['stage'], string> = {
  submitted: 'Đã tiếp nhận (100đ)',
  interviewing: 'Đang phỏng vấn (300đ)',
  hired: 'Đã tuyển dụng (1.000đ)',
  not_fit: 'Chưa phù hợp (50đ)',
};

function formatVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
}

export const ErpOpsExtendedPanel: React.FC<ErpOpsExtendedPanelProps> = ({
  activeSubModule,
  state,
  onStateChange,
  isManager,
  onOpenDetail,
}) => {
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // --- D14: Maintenance ---
  const [eqName, setEqName] = useState('');
  const [eqCode, setEqCode] = useState('');
  const [eqCat, setEqCat] = useState('Máy sản xuất');
  const [eqLoc, setEqLoc] = useState('Xưởng / Kho');
  const [eqSerial, setEqSerial] = useState('');

  const equipmentList = state.maintenanceEquipment || [];
  const maintenanceReqs = state.maintenanceRequests || [];

  const [mrEqId, setMrEqId] = useState(equipmentList[0]?.id || '');
  const [mrType, setMrType] = useState<ErpMaintenanceRequest['type']>('corrective');
  const [mrPriority, setMrPriority] = useState<ErpMaintenanceRequest['priority']>('normal');
  const [mrIssue, setMrIssue] = useState('');
  const [mrTech, setMrTech] = useState('');
  const [mrDate, setMrDate] = useState(new Date().toISOString().slice(0, 10));
  const [mrCost, setMrCost] = useState<string>('500000');

  // --- D15: Planning & Referrals ---
  const [prTab, setPrTab] = useState<'shifts' | 'referrals'>('shifts');
  const [shEmp, setShEmp] = useState('');
  const [shDept, setShDept] = useState('Kinh doanh');
  const [shDate, setShDate] = useState(new Date().toISOString().slice(0, 10));
  const [shType, setShType] = useState<ErpShiftPlan['shiftType']>('full_day');
  const [shHours, setShHours] = useState<number>(8);
  const [shNote, setShNote] = useState('');

  const [refCandName, setRefCandName] = useState('');
  const [refCandPhone, setRefCandPhone] = useState('');
  const [refPosition, setRefPosition] = useState('Chuyên viên Kinh doanh B2B');

  const runMutation = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ): Promise<boolean> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Thao tác không thành công.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: successMsg });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Không thể kết nối máy chủ ERP. Vui lòng kiểm tra mạng và thử lại.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const renderNotice = () =>
    notice ? (
      <div
        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
          notice.type === 'ok'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
            : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
        }`}
      >
        <span>{notice.text}</span>
        <button
          type="button"
          onClick={() => setNotice(null)}
          className="ml-3 text-[11px] underline opacity-75 hover:opacity-100"
        >
          Đóng
        </button>
      </div>
    ) : null;

  const shiftHoursByEmployee = useMemo(() => {
    const map = new Map<string, { dept: string; shifts: number; hours: number }>();
    for (const s of state.shiftPlans || []) {
      const cur = map.get(s.employeeName) || { dept: s.department, shifts: 0, hours: 0 };
      cur.shifts += 1;
      cur.hours += s.hours;
      map.set(s.employeeName, cur);
    }
    return Array.from(map.entries()).map(([name, val]) => ({ name, ...val }));
  }, [state.shiftPlans]);

  // =========================================================================
  // D14: Equipment Maintenance & Preventive Schedule
  // =========================================================================
  if (activeSubModule === 'maintenance') {
    const operationalCount = equipmentList.filter((e) => e.status === 'operational').length;
    const repairCount = equipmentList.filter((e) => e.status === 'under_repair').length;
    const openReqs = maintenanceReqs.filter((r) => r.stage !== 'done').length;
    const totalEstCost = maintenanceReqs.reduce((sum, r) => sum + r.estimatedCostVnd, 0);

    const stages: Array<{ key: ErpMaintenanceRequest['stage']; title: string }> = [
      { key: 'new', title: 'Yêu cầu mới' },
      { key: 'in_progress', title: 'Đang sửa chữa / Bảo dưỡng' },
      { key: 'done', title: 'Đã hoàn tất' },
    ];

    return (
      <div className="space-y-5">
        {renderNotice()}

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Thiết bị vận hành tốt</div>
            <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {operationalCount}/{equipmentList.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Đang bảo trì / Sửa chữa</div>
            <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {repairCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Phiếu bảo dưỡng đang mở</div>
            <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {openReqs}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-[11px] font-medium text-slate-500">Dự toán chi phí bảo dưỡng</div>
            <div className="mt-1 font-mono-num text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {formatVnd(totalEstCost)}
            </div>
          </div>
        </div>

        {/* Maintenance Kanban */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {stages.map((col) => {
            const colItems = maintenanceReqs.filter((r) => r.stage === col.key);
            return (
              <div
                key={col.key}
                className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-xs font-semibold text-slate-800 dark:border-slate-800 dark:text-slate-200">
                  <span>{col.title}</span>
                  <span className="font-mono-num text-slate-500">{colItems.length}</span>
                </div>
                <div className="mt-3 space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="py-6 text-center text-xs text-slate-400">Không có phiếu</div>
                  ) : (
                    colItems.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => onOpenDetail?.({ type: 'maintenance', id: req.id })}
                            className="inline-flex items-center gap-1 font-mono-num font-semibold text-slate-700 hover:underline cursor-pointer dark:text-slate-300"
                          >
                            {req.code}
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </button>
                          <span
                            className={`font-semibold ${
                              req.priority === 'urgent'
                                ? 'text-rose-600 dark:text-rose-400'
                                : req.type === 'preventive'
                                  ? 'text-sky-600 dark:text-sky-400'
                                  : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {req.priority === 'urgent'
                              ? 'Khẩn cấp'
                              : req.type === 'preventive'
                                ? 'Bảo dưỡng định kỳ'
                                : 'Sửa chữa sự cố'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenDetail?.({ type: 'maintenance', id: req.id })}
                          className="mt-1 text-left font-semibold text-slate-900 hover:underline cursor-pointer dark:text-slate-100"
                        >
                          {req.equipmentName}
                        </button>
                        <p className="mt-1 text-slate-600 dark:text-slate-400">{req.issueSummary}</p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500">
                          <span>KTV: {req.technician}</span>
                          <span className="font-mono-num">
                            {req.scheduledDate} · {formatVnd(req.estimatedCostVnd)}
                          </span>
                        </div>

                        {req.journalCode && (
                          <div className="mt-1 font-mono-num text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Đã tự hạch toán chi phí: {req.journalCode}
                          </div>
                        )}

                        {req.approvalCode ? (
                          <div className="mt-1.5 font-mono-num text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                            Đã liên kết Phê duyệt: {req.approvalCode}
                          </div>
                        ) : req.estimatedCostVnd > 0 ? (
                          <div className="mt-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runMutation(
                                  `/api/erp/maintenance/requests/${req.id}/request-approval`,
                                  'POST',
                                  {},
                                  `Đã tạo phiếu trình duyệt chi phí từ ${req.code} sang phân hệ Phê duyệt.`
                                )
                              }
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            >
                              Trình duyệt chi phí
                            </button>
                          </div>
                        ) : null}

                        {req.stage !== 'done' && (
                          <div className="mt-2.5 flex gap-1.5 border-t border-slate-200 pt-2 dark:border-slate-800">
                            {req.stage === 'new' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  runMutation(
                                    `/api/erp/maintenance/requests/${req.id}`,
                                    'PATCH',
                                    { stage: 'in_progress' },
                                    `Đã tiếp nhận xử lý phiếu ${req.code}.`
                                  )
                                }
                                className="flex-1 rounded border border-slate-300 bg-white py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900"
                              >
                                Bắt đầu xử lý
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runMutation(
                                  `/api/erp/maintenance/requests/${req.id}`,
                                  'PATCH',
                                  { stage: 'done' },
                                  `Đã hoàn tất phiếu ${req.code} và chuyển thiết bị sang trạng thái vận hành tốt.`
                                )
                              }
                              className="flex-1 rounded bg-emerald-600 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                            >
                              Hoàn tất & Nghiệm thu
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Forms + Equipment Registry */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Tạo Phiếu Báo hỏng / Lịch Bảo dưỡng
              </div>
              <div className="mt-3 space-y-2.5 text-xs">
                <select
                  value={mrEqId || equipmentList[0]?.id || ''}
                  onChange={(e) => setMrEqId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {equipmentList.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.code} — {e.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={mrType}
                    onChange={(e) => setMrType(e.target.value as ErpMaintenanceRequest['type'])}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="corrective">Sửa chữa sự cố</option>
                    <option value="preventive">Bảo dưỡng định kỳ</option>
                  </select>
                  <select
                    value={mrPriority}
                    onChange={(e) =>
                      setMrPriority(e.target.value as ErpMaintenanceRequest['priority'])
                    }
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="normal">Ưu tiên thường</option>
                    <option value="urgent">Khẩn cấp</option>
                    <option value="low">Thấp</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={mrIssue}
                  onChange={(e) => setMrIssue(e.target.value)}
                  placeholder="Mô tả tình trạng máy hoặc hạng mục bảo dưỡng..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={mrTech}
                    onChange={(e) => setMrTech(e.target.value)}
                    placeholder="Kỹ thuật viên"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="date"
                    value={mrDate}
                    onChange={(e) => setMrDate(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    value={mrCost}
                    onChange={(e) => setMrCost(e.target.value)}
                    placeholder="Chi phí dự kiến"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const targetEqId = mrEqId || equipmentList[0]?.id;
                    if (!targetEqId) return;
                    const ok = await runMutation(
                      '/api/erp/maintenance/requests',
                      'POST',
                      {
                        equipmentId: targetEqId,
                        type: mrType,
                        priority: mrPriority,
                        issueSummary: mrIssue,
                        technician: mrTech,
                        scheduledDate: mrDate,
                        estimatedCostVnd: Number(mrCost) || 0,
                      },
                      'Đã tạo phiếu bảo dưỡng thiết bị mới.'
                    );
                    if (ok) setMrIssue('');
                  }}
                  className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  Tạo Phiếu Bảo dưỡng
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Wrench className="h-4 w-4 text-slate-500" />
                Đăng ký Máy móc / Thiết bị mới
              </div>
              <div className="mt-3 space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={eqCode}
                    onChange={(e) => setEqCode(e.target.value)}
                    placeholder="Mã TB (VD: TB-KHO-03)"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={eqSerial}
                    onChange={(e) => setEqSerial(e.target.value)}
                    placeholder="Số Serial"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <input
                  type="text"
                  value={eqName}
                  onChange={(e) => setEqName(e.target.value)}
                  placeholder="Tên thiết bị / dây chuyền"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={eqCat}
                    onChange={(e) => setEqCat(e.target.value)}
                    placeholder="Nhóm thiết bị"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    value={eqLoc}
                    onChange={(e) => setEqLoc(e.target.value)}
                    placeholder="Vị trí lắp đặt"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/maintenance/equipment',
                      'POST',
                      {
                        code: eqCode,
                        name: eqName,
                        category: eqCat,
                        location: eqLoc,
                        serialNumber: eqSerial,
                      },
                      'Đã bổ sung thiết bị vào danh mục tài sản.'
                    );
                    if (ok) {
                      setEqName('');
                      setEqCode('');
                      setEqSerial('');
                    }
                  }}
                  className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm Thiết bị
                </button>
              </div>
            </div>
          </div>

          {/* Equipment Table */}
          <div className="lg:col-span-7 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Danh sách Máy móc & Thiết bị quản lý ({equipmentList.length})
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3 font-medium">Mã / Thiết bị</th>
                    <th className="py-2 pr-3 font-medium">Vị trí / Serial</th>
                    <th className="py-2 pr-3 font-medium">Kỳ bảo dưỡng tới</th>
                    <th className="py-2 font-medium text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {equipmentList.map((eq) => (
                    <tr key={eq.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {eq.name}
                        </div>
                        <div className="font-mono-num text-[11px] text-slate-500">
                          {eq.code} · {eq.category}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">
                        <div>{eq.location}</div>
                        <div className="font-mono-num text-[11px] text-slate-400">
                          SN: {eq.serialNumber}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-num text-slate-600 dark:text-slate-400">
                        {eq.nextPreventiveDate}
                      </td>
                      <td className="py-2.5 text-right font-semibold">
                        {eq.status === 'operational' ? (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Vận hành tốt
                          </span>
                        ) : eq.status === 'under_repair' ? (
                          <span className="text-amber-600 dark:text-amber-400">Đang sửa chữa</span>
                        ) : (
                          <span className="text-slate-400">Ngưng dùng</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // D15: Shift Planning & Employee Referrals
  // =========================================================================
  const shifts = state.shiftPlans || [];
  const referrals = state.referrals || [];
  const unpublishedShifts = shifts.filter((s) => !s.published).length;

  return (
    <div className="space-y-5">
      {renderNotice()}

      <CompactTabBar
        variant="underline"
        activeId={prTab}
        onChange={setPrTab}
        items={[
          {
            id: 'shifts',
            label: 'Kế hoạch Ca làm việc',
            shortLabel: 'Ca làm việc',
            count: shifts.length,
            icon: CalendarClock,
          },
          {
            id: 'referrals',
            label: 'Giới thiệu Tuyển dụng & Điểm thưởng',
            shortLabel: 'Giới thiệu & Thưởng',
            count: referrals.length,
            icon: Gift,
          },
        ]}
      />

      {prTab === 'shifts' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-sm font-semibold">Xếp Ca làm việc mới (Chống trùng ca)</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                <input
                  type="text"
                  value={shEmp}
                  onChange={(e) => setShEmp(e.target.value)}
                  placeholder="Họ tên nhân sự"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={shDept}
                    onChange={(e) => setShDept(e.target.value)}
                    placeholder="Phòng ban"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="date"
                    value={shDate}
                    onChange={(e) => setShDate(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={shType}
                    onChange={(e) => setShType(e.target.value as ErpShiftPlan['shiftType'])}
                    className="col-span-2 h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {(Object.keys(SHIFT_LABELS) as ErpShiftPlan['shiftType'][]).map((k) => (
                      <option key={k} value={k}>
                        {SHIFT_LABELS[k]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={shHours}
                    onChange={(e) => setShHours(Number(e.target.value) || 8)}
                    placeholder="Giờ"
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <input
                  type="text"
                  value={shNote}
                  onChange={(e) => setShNote(e.target.value)}
                  placeholder="Nhiệm vụ chính trong ca..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runMutation(
                      '/api/erp/planning/shifts',
                      'POST',
                      {
                        employeeName: shEmp,
                        department: shDept,
                        date: shDate,
                        shiftType: shType,
                        hours: shHours,
                        roleNote: shNote,
                      },
                      'Đã xếp lịch ca làm việc thành công.'
                    );
                    if (ok) {
                      setShEmp('');
                      setShNote('');
                    }
                  }}
                  className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm Lịch Ca
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Tổng hợp giờ phân ca theo nhân sự
              </div>
              <div className="mt-2.5 divide-y divide-slate-200 text-xs dark:divide-slate-800">
                {shiftHoursByEmployee.map((row) => (
                  <div key={row.name} className="flex items-center justify-between py-2">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {row.name}
                      </div>
                      <div className="text-[11px] text-slate-500">{row.dept}</div>
                    </div>
                    <div className="font-mono-num text-right">
                      <span className="font-semibold">{row.hours} giờ</span>
                      <span className="ml-1.5 text-[11px] text-slate-500">({row.shifts} ca)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Bảng Lịch Ca Làm Việc ({shifts.length} ca)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Còn {unpublishedShifts} ca ở trạng thái nháp chờ xuất bản tới nhân viên.
                </p>
              </div>
              {isManager && unpublishedShifts > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runMutation(
                      '/api/erp/planning/shifts/publish-all',
                      'POST',
                      {},
                      'Đã xuất bản toàn bộ lịch ca làm việc cho nhân viên.'
                    )
                  }
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Send className="h-3.5 w-3.5" />
                  Xuất bản tất cả ca ({unpublishedShifts})
                </button>
              )}
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3 font-medium">Ngày</th>
                    <th className="py-2 pr-3 font-medium">Nhân sự / Phòng ban</th>
                    <th className="py-2 pr-3 font-medium">Ca làm & Nhiệm vụ</th>
                    <th className="py-2 pr-3 font-medium text-right">Số giờ</th>
                    <th className="py-2 font-medium text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {shifts.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-3 font-mono-num text-slate-700 dark:text-slate-300">
                        {s.date}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {s.employeeName}
                        </div>
                        <div className="text-[11px] text-slate-500">{s.department}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {SHIFT_LABELS[s.shiftType]}
                        </div>
                        {s.roleNote && (
                          <div className="text-[11px] text-slate-500">{s.roleNote}</div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-semibold">
                        {s.hours}h
                      </td>
                      <td className="py-2.5 text-right text-[11px] font-semibold">
                        {s.published ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã xuất bản
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">Bản nháp</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <UserPlus className="h-4 w-4 text-slate-500" />
              Giới thiệu Ứng viên Tiềm năng
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Hồ sơ tự động đồng bộ vào Tuyển dụng HRM. Nhận 100 điểm khi nộp, 300 điểm khi phỏng vấn
              và 1.000 điểm khi tuyển dụng thành công.
            </p>
            <div className="mt-3 space-y-2.5 text-xs">
              <input
                type="text"
                value={refCandName}
                onChange={(e) => setRefCandName(e.target.value)}
                placeholder="Họ tên ứng viên"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={refCandPhone}
                onChange={(e) => setRefCandPhone(e.target.value)}
                placeholder="Số điện thoại ứng viên"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="text"
                value={refPosition}
                onChange={(e) => setRefPosition(e.target.value)}
                placeholder="Vị trí ứng tuyển"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const ok = await runMutation(
                    '/api/erp/referrals',
                    'POST',
                    {
                      candidateName: refCandName,
                      candidatePhone: refCandPhone,
                      position: refPosition,
                    },
                    'Đã gửi hồ sơ giới thiệu ứng viên (+100 điểm thưởng) & đồng bộ vào HRM.'
                  );
                  if (ok) {
                    setRefCandName('');
                    setRefCandPhone('');
                  }
                }}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 text-xs font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
              >
                <Gift className="h-3.5 w-3.5" />
                Gửi Giới thiệu & Nhận 100 điểm
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 space-y-3">
            {referrals.map((ref) => (
              <div
                key={ref.id}
                className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-slate-500">
                      Người giới thiệu: <span className="font-semibold">{ref.referrerName}</span> ·
                      Vị trí: {ref.position}
                    </div>
                    <h4 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {ref.candidateName}{' '}
                      <span className="font-mono-num text-xs font-normal text-slate-500">
                        · {ref.candidatePhone}
                      </span>
                    </h4>
                  </div>

                  <div className="text-right">
                    <div className="inline-flex items-center gap-1 font-mono-num text-sm font-bold text-amber-600 dark:text-amber-400">
                      <Award className="h-4 w-4" />
                      {ref.pointsEarned} điểm
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {REFERRAL_STAGE_LABELS[ref.stage]} ·{' '}
                      {ref.rewardStatus === 'redeemed' ? 'Đã đổi thưởng' : 'Đang tích lũy'}
                    </div>
                  </div>
                </div>

                {isManager && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
                    <button
                      type="button"
                      disabled={busy || ref.stage === 'interviewing'}
                      onClick={() =>
                        runMutation(
                          `/api/erp/referrals/${ref.id}`,
                          'PATCH',
                          { stage: 'interviewing' },
                          'Đã cập nhật vòng Phỏng vấn (300 điểm).'
                        )
                      }
                      className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      Chuyển Phỏng vấn (300đ)
                    </button>
                    <button
                      type="button"
                      disabled={busy || ref.stage === 'hired'}
                      onClick={() =>
                        runMutation(
                          `/api/erp/referrals/${ref.id}`,
                          'PATCH',
                          { stage: 'hired' },
                          'Đã xác nhận Tuyển dụng thành công (1.000 điểm).'
                        )
                      }
                      className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-45"
                    >
                      Đã tuyển (1.000đ)
                    </button>
                    {ref.rewardStatus !== 'redeemed' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runMutation(
                            `/api/erp/referrals/${ref.id}`,
                            'PATCH',
                            { stage: ref.stage, redeem: true },
                            'Đã ghi nhận chi trả / đổi thưởng giới thiệu.'
                          )
                        }
                        className="rounded border border-amber-300 px-2.5 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400"
                      >
                        Đánh dấu Đã đổi thưởng
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ErpOpsExtendedPanel;
