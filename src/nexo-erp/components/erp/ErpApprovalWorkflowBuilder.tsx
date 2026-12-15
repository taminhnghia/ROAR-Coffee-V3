import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  GitBranch,
  Pencil,
  Plus,
  RefreshCcw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import type {
  ErpApprovalRecord,
  ErpApprovalWorkflowRule,
  ErpApprovalWorkflowStep,
} from '../../types/erpTypes';

const CATEGORY_LABELS: Record<ErpApprovalWorkflowRule['category'], string> = {
  all: 'Tất cả loại đề xuất (Mặc định)',
  expense: 'Chi phí vận hành',
  purchase: 'Đề xuất mua sắm',
  payment: 'Đề nghị thanh toán',
  travel: 'Tạm ứng công tác',
  hr_promotion: 'Đề bạt / Nhân sự',
  contract: 'Phê duyệt hợp đồng',
  asset_borrow: 'Mượn thiết bị / Tài sản',
};

function fmtVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
}

interface ErpApprovalWorkflowBuilderProps {
  mode: 'workflows' | 'guide';
  workflows: ErpApprovalWorkflowRule[];
  isManager: boolean;
  busy: boolean;
  onRunMutation: (
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body: Record<string, unknown>,
    successMsg: string
  ) => Promise<boolean>;
}

const DEFAULT_NEW_STEPS: ErpApprovalWorkflowStep[] = [
  {
    level: 1,
    stepName: 'Xác nhận Bộ phận',
    approverRole: 'Trưởng bộ phận',
    slaHours: 8,
    conditionMinVnd: 0,
    canRequestRevision: true,
  },
  {
    level: 2,
    stepName: 'Kiểm soát Ngân sách',
    approverRole: 'Kế toán trưởng',
    slaHours: 16,
    conditionMinVnd: 5_000_000,
    canRequestRevision: true,
  },
];

export const ErpApprovalWorkflowBuilder: React.FC<ErpApprovalWorkflowBuilderProps> = ({
  mode,
  workflows,
  isManager,
  busy,
  onRunMutation,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ErpApprovalWorkflowRule['category']>('all');
  const [minAmount, setMinAmount] = useState('0');
  const [maxAmount, setMaxAmount] = useState('');
  const [description, setDescription] = useState('');
  const [autoPostJournal, setAutoPostJournal] = useState(false);
  const [allowRequesterEdit, setAllowRequesterEdit] = useState(true);
  const [steps, setSteps] = useState<ErpApprovalWorkflowStep[]>(DEFAULT_NEW_STEPS);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setCategory('all');
    setMinAmount('0');
    setMaxAmount('');
    setDescription('');
    setAutoPostJournal(false);
    setAllowRequesterEdit(true);
    setSteps(DEFAULT_NEW_STEPS.map((s) => ({ ...s })));
  };

  const loadIntoEditor = (wf: ErpApprovalWorkflowRule) => {
    setEditingId(wf.id);
    setCode(wf.code);
    setName(wf.name);
    setCategory(wf.category);
    setMinAmount(String(wf.minAmountVnd || 0));
    setMaxAmount(wf.maxAmountVnd !== undefined ? String(wf.maxAmountVnd) : '');
    setDescription(wf.description || '');
    setAutoPostJournal(Boolean(wf.autoPostJournal));
    setAllowRequesterEdit(wf.allowRequesterEdit !== false);
    setSteps(wf.steps.map((s) => ({ ...s })));
  };

  const updateStep = (index: number, patch: Partial<ErpApprovalWorkflowStep>) => {
    setSteps((prev) =>
      prev.map((s, idx) => (idx === index ? { ...s, ...patch, level: idx + 1 } : s))
    );
  };

  const addStep = () => {
    if (steps.length >= 3) return;
    const nextLevel = steps.length + 1;
    setSteps((prev) => [
      ...prev,
      {
        level: nextLevel,
        stepName: nextLevel === 2 ? 'Kiểm soát Tài chính' : 'Phê duyệt Ban Giám đốc',
        approverRole: nextLevel === 2 ? 'Kế toán trưởng' : 'Ban Giám đốc',
        slaHours: nextLevel === 2 ? 16 : 24,
        conditionMinVnd: nextLevel === 2 ? 5_000_000 : 15_000_000,
        canRequestRevision: true,
      },
    ]);
  };

  const removeStep = (index: number) => {
    if (steps.length <= 1) return;
    setSteps((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((s, idx) => ({ ...s, level: idx + 1, conditionMinVnd: idx === 0 ? 0 : s.conditionMinVnd }))
    );
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    const payload = {
      code: code.trim() || undefined,
      name: name.trim(),
      category,
      minAmountVnd: Number(minAmount) || 0,
      maxAmountVnd: maxAmount.trim() !== '' ? Number(maxAmount) || 0 : '',
      description: description.trim(),
      autoPostJournal,
      allowRequesterEdit,
      steps: steps.map((s, idx) => ({
        level: idx + 1,
        stepName: s.stepName.trim() || `Cấp duyệt ${idx + 1}`,
        approverRole: s.approverRole.trim() || 'Quản lý',
        slaHours: Math.max(1, Number(s.slaHours) || 12),
        conditionMinVnd: idx === 0 ? 0 : Math.max(0, Number(s.conditionMinVnd) || 0),
        canRequestRevision: s.canRequestRevision !== false,
      })),
    };
    const ok = editingId
      ? await onRunMutation(
          `/api/erp/approval-workflows/${editingId}`,
          'PATCH',
          payload,
          `Đã lưu điều chỉnh quy trình "${name.trim()}".`
        )
      : await onRunMutation(
          '/api/erp/approval-workflows',
          'POST',
          payload,
          `Đã tạo mới quy trình phê duyệt "${name.trim()}".`
        );
    if (ok) resetForm();
  };

  // =========================================================================
  // TAB: VISUAL FLOWCHART & THRESHOLD MATRIX GUIDE
  // =========================================================================
  if (mode === 'guide') {
    const activeRules = workflows.filter((w) => w.active);
    return (
      <div className="space-y-5">
        {/* Visual Lifecycle Flowchart */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <GitBranch className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Lưu đồ Vòng đời Phê duyệt & Điều chỉnh Chuẩn
          </div>
          <p className="text-xs text-slate-500">
            Mỗi phiếu đề xuất tự động định tuyến theo hạn mức giá trị và hỗ trợ vòng lặp yêu cầu chỉnh sửa ngay tại từng cấp duyệt.
          </p>

          <div className="overflow-x-auto pb-1">
            <div className="flex min-w-[760px] items-stretch gap-2 text-xs">
              {[
                {
                  step: 'BƯỚC 1',
                  title: 'Khởi tạo & Định tuyến',
                  desc: 'Chọn loại đề xuất + giá trị → Hệ thống tự khớp quy trình 1–3 cấp.',
                  cls: 'border-blue-300 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/40',
                },
                {
                  step: 'BƯỚC 2',
                  title: 'Duyệt Cấp 1 (Bộ phận)',
                  desc: 'Trưởng bộ phận thẩm định nhu cầu trong hạn SLA (8–12h).',
                  cls: 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/40',
                },
                {
                  step: 'NHÁNH ↺',
                  title: 'Yêu cầu Điều chỉnh',
                  desc: 'Trả về người đề xuất chỉnh sửa số tiền/diễn giải & gửi duyệt lại.',
                  cls: 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/40',
                },
                {
                  step: 'BƯỚC 3',
                  title: 'Duyệt Cấp 2 & Cấp 3',
                  desc: 'Kế toán trưởng / Ban Giám đốc duyệt vượt hạn mức ngân sách.',
                  cls: 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-800 dark:bg-indigo-950/40',
                },
                {
                  step: 'BƯỚC 4',
                  title: 'Hoàn tất & Ghi Sổ cái',
                  desc: 'Tự động tạo bút toán kép Nợ/Có TT200 nếu quy trình bật Auto-GL.',
                  cls: 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40',
                },
              ].map((item, idx, arr) => (
                <React.Fragment key={item.step}>
                  <div className={`flex-1 rounded-lg border p-3 ${item.cls}`}>
                    <div className="font-mono-num text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {item.step}
                    </div>
                    <div className="mt-1 font-bold text-slate-900 dark:text-slate-100">{item.title}</div>
                    <div className="mt-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                      {item.desc}
                    </div>
                  </div>
                  {idx < arr.length - 1 && (
                    <div className="flex items-center text-slate-400">
                      <ArrowRight className="h-4 w-4 shrink-0" />
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
            <RefreshCcw className="h-3.5 w-3.5 mt-0.5 shrink-0" />
            <span>
              Mọi lần điều chỉnh phiếu đều tự động tăng số phiên bản chỉnh sửa, ghi vết lịch sử kiểm toán và khóa chỉnh sửa hoàn toàn sau khi phiếu đã phê duyệt hoặc đã hạch toán Sổ cái.
            </span>
          </div>
        </div>

        {/* Active Workflow Matrix Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              Ma trận Hạn mức Phê duyệt Đang áp dụng ({activeRules.length} quy trình)
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">Mã QT</th>
                  <th className="py-2 pr-3">Tên Quy trình & Nhóm áp dụng</th>
                  <th className="py-2 pr-3">Luồng Cấp duyệt & Ngưỡng VNĐ</th>
                  <th className="py-2 pr-3 text-right">Tổng SLA</th>
                  <th className="py-2 text-right">Tự hạch toán GL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {activeRules.map((wf) => {
                  const totalSla = wf.steps.reduce((s, st) => s + (st.slaHours || 0), 0);
                  return (
                    <tr key={wf.id}>
                      <td className="py-2.5 pr-3 font-mono-num font-bold text-indigo-700 dark:text-indigo-400">
                        {wf.code}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{wf.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {CATEGORY_LABELS[wf.category]} · Từ {fmtVnd(wf.minAmountVnd)}
                          {wf.maxAmountVnd !== undefined ? ` đến ${fmtVnd(wf.maxAmountVnd)}` : ' trở lên'}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          {wf.steps.map((st, idx) => (
                            <React.Fragment key={st.level}>
                              <span className="font-medium text-slate-800 dark:text-slate-200">
                                C{st.level}: {st.approverRole}
                                {(st.conditionMinVnd ?? 0) > 0
                                  ? ` (≥${fmtVnd(st.conditionMinVnd ?? 0)})`
                                  : ''}
                              </span>
                              {idx < wf.steps.length - 1 && <ArrowRight className="h-3 w-3 text-slate-400" />}
                            </React.Fragment>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono-num font-semibold text-slate-700 dark:text-slate-300">
                        {totalSla} giờ
                      </td>
                      <td className="py-2.5 text-right text-[11px] font-semibold">
                        {wf.autoPostJournal ? (
                          <span className="text-emerald-700 dark:text-emerald-400">Tự động ghi sổ</span>
                        ) : (
                          <span className="text-slate-500">Ghi sổ thủ công</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // TAB: WORKFLOW CONFIGURATOR & CUSTOMIZATION BUILDER
  // =========================================================================
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Create / Edit Workflow Form */}
      <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Sliders className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            {editingId ? 'Điều chỉnh Quy trình Phê duyệt' : 'Tạo Quy trình Phê duyệt mới'}
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer dark:hover:text-slate-200"
            >
              Hủy sửa / Tạo mới
            </button>
          )}
        </div>

        {!isManager && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
            Chỉ tài khoản Quản lý / Ban Giám đốc mới có quyền tạo mới hoặc điều chỉnh quy trình phê duyệt.
          </div>
        )}

        <div className="space-y-2.5 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Mã QT</label>
              <input
                type="text"
                disabled={!isManager}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="QT-05"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Tên quy trình</label>
              <input
                type="text"
                disabled={!isManager}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Quy trình Duyệt Marketing > 10tr"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-500">Áp dụng cho loại đề xuất</label>
            <select
              disabled={!isManager}
              value={category}
              onChange={(e) => setCategory(e.target.value as ErpApprovalWorkflowRule['category'])}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            >
              {(Object.keys(CATEGORY_LABELS) as ErpApprovalWorkflowRule['category'][]).map((k) => (
                <option key={k} value={k}>
                  {CATEGORY_LABELS[k]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Giá trị tối thiểu (VNĐ)</label>
              <input
                type="number"
                min={0}
                step={500000}
                disabled={!isManager}
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Trần giá trị (trống = không giới hạn)</label>
              <input
                type="number"
                min={0}
                step={1000000}
                disabled={!isManager}
                value={maxAmount}
                onChange={(e) => setMaxAmount(e.target.value)}
                placeholder="Không giới hạn"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <textarea
            rows={2}
            disabled={!isManager}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Mô tả điều kiện áp dụng, chứng từ cần đính kèm..."
            className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
          />

          {/* Dynamic 1-3 Level Steps Editor */}
          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Cấu hình các Cấp duyệt ({steps.length}/3 cấp)
              </span>
              {isManager && steps.length < 3 && (
                <button
                  type="button"
                  onClick={addStep}
                  className="inline-flex items-center gap-1 rounded-md border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300"
                >
                  <Plus className="h-3 w-3" />
                  Thêm Cấp {steps.length + 1}
                </button>
              )}
            </div>

            {steps.map((st, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-[11px] font-bold text-indigo-700 dark:text-indigo-400">
                    Cấp duyệt {idx + 1}
                  </span>
                  {isManager && steps.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeStep(idx)}
                      className="text-[11px] text-rose-600 hover:underline cursor-pointer dark:text-rose-400"
                    >
                      Xóa bước
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    disabled={!isManager}
                    value={st.stepName}
                    onChange={(e) => updateStep(idx, { stepName: e.target.value })}
                    placeholder="Tên bước (VD: Kiểm soát Ngân sách)"
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="text"
                    disabled={!isManager}
                    value={st.approverRole}
                    onChange={(e) => updateStep(idx, { approverRole: e.target.value })}
                    placeholder="Chức danh duyệt"
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[10px] text-slate-500">Hạn SLA (giờ)</label>
                    <input
                      type="number"
                      min={1}
                      max={720}
                      disabled={!isManager}
                      value={st.slaHours}
                      onChange={(e) => updateStep(idx, { slaHours: Number(e.target.value) || 8 })}
                      className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 font-mono-num text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[10px] text-slate-500">
                      {idx === 0 ? 'Áp dụng từ (VNĐ)' : 'Kích hoạt khi phiếu ≥ (VNĐ)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500000}
                      disabled={!isManager || idx === 0}
                      value={idx === 0 ? 0 : st.conditionMinVnd}
                      onChange={(e) =>
                        updateStep(idx, { conditionMinVnd: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 font-mono-num text-xs disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isManager}
                checked={autoPostJournal}
                onChange={(e) => setAutoPostJournal(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              <span>Tự động hạch toán Bút toán Kép vào Sổ cái TT200 ngay khi duyệt xong cấp cuối</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={!isManager}
                checked={allowRequesterEdit}
                onChange={(e) => setAllowRequesterEdit(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              <span>Cho phép người đề xuất điều chỉnh phiếu & gửi duyệt lại khi chờ duyệt / bị trả về</span>
            </label>
          </div>

          {isManager && (
            <button
              type="button"
              disabled={busy || !name.trim()}
              onClick={handleSave}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {editingId ? 'Lưu Điều chỉnh Quy trình' : 'Tạo Quy trình Phê duyệt'}
            </button>
          )}
        </div>
      </div>

      {/* Right: Existing Workflows List with Visual Step Preview */}
      <div className="lg:col-span-7 space-y-3">
        {workflows.map((wf) => (
          <div
            key={wf.id}
            className={`rounded-xl border bg-white p-4 dark:bg-slate-900 space-y-3 ${
              editingId === wf.id
                ? 'border-indigo-500'
                : wf.active
                  ? 'border-slate-200 dark:border-slate-800'
                  : 'border-slate-200 opacity-65 dark:border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-mono-num font-bold text-indigo-700 dark:text-indigo-400">
                    {wf.code}
                  </span>
                  <span className="text-slate-500">· {CATEGORY_LABELS[wf.category]}</span>
                  <span
                    className={`font-semibold ${
                      wf.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    · {wf.active ? 'Đang áp dụng' : 'Tạm dừng'}
                  </span>
                  {wf.autoPostJournal && (
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      · Tự hạch toán Sổ cái
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {wf.name}
                </div>
                {wf.description && (
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{wf.description}</p>
                )}
              </div>

              {isManager && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => loadIntoEditor(wf)}
                    className="inline-flex h-7.5 items-center gap-1 rounded-md border border-indigo-300 bg-indigo-50/70 px-2.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                  >
                    <Pencil className="h-3 w-3" />
                    Điều chỉnh
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onRunMutation(
                        `/api/erp/approval-workflows/${wf.id}`,
                        'PATCH',
                        { active: !wf.active },
                        wf.active ? `Đã tạm dừng quy trình ${wf.code}.` : `Đã bật lại quy trình ${wf.code}.`
                      )
                    }
                    className="inline-flex h-7.5 items-center rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  >
                    {wf.active ? 'Tạm tắt' : 'Kích hoạt'}
                  </button>
                  {workflows.length > 1 && (
                    <button
                      type="button"
                      disabled={busy}
                      title="Xóa quy trình"
                      onClick={() =>
                        onRunMutation(
                          `/api/erp/approval-workflows/${wf.id}`,
                          'DELETE',
                          {},
                          `Đã xóa quy trình ${wf.code}.`
                        )
                      }
                      className="inline-flex h-7.5 w-7.5 items-center justify-center rounded-md border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer dark:border-rose-900 dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Horizontal Visual Step Flow */}
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-[500px] items-center gap-2 text-[11px]">
                <div className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300">
                  Người đề xuất
                </div>
                {wf.steps.map((st) => (
                  <React.Fragment key={st.level}>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <div className="rounded-md border border-indigo-200 bg-indigo-50/50 px-2.5 py-1.5 dark:border-indigo-900 dark:bg-indigo-950/40">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        C{st.level}: {st.stepName}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
                        <span>{st.approverRole}</span>
                        <span className="inline-flex items-center gap-0.5 font-mono-num">
                          <Clock className="h-2.5 w-2.5" />
                          {st.slaHours}h
                        </span>
                        {(st.conditionMinVnd ?? 0) > 0 && (
                          <span className="font-mono-num font-semibold text-indigo-700 dark:text-indigo-300">
                            ≥{fmtVnd(st.conditionMinVnd ?? 0)}
                          </span>
                        )}
                      </div>
                    </div>
                  </React.Fragment>
                ))}
                {wf.autoPostJournal && (
                  <>
                    <ArrowRight className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <div className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50/70 px-2.5 py-1.5 font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Auto Sổ cái
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
