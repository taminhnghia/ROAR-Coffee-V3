import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSignature,
  FlaskConical,
  GitBranch,
  Loader2,
  Lock,
  PackageCheck,
  Plus,
  Rocket,
  Scale,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import type { ApexAbacSimulationResult, NexoApexState } from '../../types/nexoApex';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import type { ApexApiCaller } from './NexoApexGroup1Tabs';

interface ApexTabProps {
  state: NexoApexState;
  busyKey: string | null;
  onApiCall: ApexApiCaller;
  onStatePatch?: (next: NexoApexState) => void;
}

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

/* ============================================================================
 * TAB 04: B2B COLLABORATIVE SUPPLIER EDI, ASN & AI CONTRACT NEGOTIATION
 * ============================================================================ */
export const ApexEdiContractTab: React.FC<ApexTabProps> = ({ state, busyKey, onApiCall }) => {
  // ASN Form
  const [supplierName, setSupplierName] = useState('Carton Việt Hưng JSC');
  const [poCode, setPoCode] = useState('PO-2612-148');
  const [cartonCount, setCartonCount] = useState('36');
  const [totalUnits, setTotalUnits] = useState('4500');
  const [totalValueVnd, setTotalValueVnd] = useState('92000000');
  const [destinationWarehouse, setDestinationWarehouse] = useState('KHO-HCM-01 · Cửa Dock #1');

  // Contract Negotiation Form
  const [negSupplier, setNegSupplier] = useState('Công ty CP Bao Bì Phương Nam');
  const [negVolume, setNegVolume] = useState('1850000000');
  const [negTerms, setNegTerms] = useState(
    'Thanh toán Net 15 ngày sau giao hàng, chưa có chiết khấu bậc thang theo sản lượng quý, không có điều khoản bồi hoàn khi trễ lịch giao.'
  );

  const busyAsn = busyKey === '/api/nexo-apex/edi/asn';
  const busyNeg = busyKey === '/api/nexo-apex/edi/negotiate';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left 7 cols: Supplier EDI & ASN Inbound Portal */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <Truck className="w-3.5 h-3.5" />
              <span>NEXO SUPPLY · SUPPLIER EDI &amp; ASN PORTAL</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Phiếu Báo Giao Hàng Trước (ASN) &amp; Nhập Kho WMS Không Nhập Tay
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Nhà cung cấp tự gửi mã kiện SSCC trước khi xe về cửa dock — thủ kho bấm xác nhận 1 chạm để nhập thẳng vào WMS.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="Tên Nhà cung cấp"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={poCode}
              onChange={(e) => setPoCode(e.target.value)}
              placeholder="Mã PO tham chiếu"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={destinationWarehouse}
              onChange={(e) => setDestinationWarehouse(e.target.value)}
              placeholder="Kho & cửa dock nhận"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              value={cartonCount}
              onChange={(e) => setCartonCount(e.target.value)}
              placeholder="Số kiện / thùng"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              value={totalUnits}
              onChange={(e) => setTotalUnits(e.target.value)}
              placeholder="Tổng đơn vị"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <button
              type="button"
              disabled={busyAsn || !supplierName.trim()}
              onClick={() =>
                void onApiCall(
                  '/api/nexo-apex/edi/asn',
                  {
                    supplierName,
                    poCode,
                    cartonCount: Number(cartonCount) || 20,
                    totalUnits: Number(totalUnits) || 1000,
                    totalValueVnd: Number(totalValueVnd) || 85_000_000,
                    destinationWarehouse,
                  },
                  'POST',
                  'Đã tiếp nhận phiếu ASN & cấp mã kiện SSCC tự động!'
                )
              }
              className="h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {busyAsn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>Phát hành ASN &amp; SSCC</span>
            </button>
          </div>
          <input
            type="hidden"
            value={totalValueVnd}
            onChange={(e) => setTotalValueVnd(e.target.value)}
          />

          {/* ASN List */}
          <div className="space-y-3 pt-1">
            {state.ediShipments.map((asn) => {
              const isReceived = asn.status === 'received_wms';
              const busyReceive = busyKey === `/api/nexo-apex/edi/asn/${asn.id}/receive`;
              return (
                <div
                  key={asn.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                        <span className="font-extrabold text-indigo-600 dark:text-indigo-400">{asn.asnCode}</span>
                        <span className="text-slate-400">↔ {asn.poCode}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                          {asn.ssccPalletCode}
                        </span>
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-1">
                        {asn.supplierName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {asn.destinationWarehouse} · Xe {asn.carrierPlate} · ETA {asn.etaDate}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-extrabold text-slate-900 dark:text-white">
                        {fmtVnd(asn.totalValueVnd)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {asn.cartonCount} kiện · {asn.totalUnits.toLocaleString('vi-VN')} ĐV
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-bold inline-flex items-center gap-1 ${
                        isReceived ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {isReceived ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Truck className="w-3.5 h-3.5" />}
                      <span>
                        {isReceived
                          ? 'Đã nhận cửa Dock & nhập thẳng sổ tồn WMS'
                          : asn.status === 'in_transit'
                          ? 'Đang vận chuyển về kho'
                          : 'NCC đã xác nhận lịch giao'}
                      </span>
                    </span>
                    {!isReceived && (
                      <button
                        type="button"
                        disabled={busyReceive}
                        onClick={() =>
                          void onApiCall(
                            `/api/nexo-apex/edi/asn/${asn.id}/receive`,
                            {},
                            'POST',
                            `Đã quét nhận mã kiện ${asn.ssccPalletCode} thẳng vào WMS!`
                          )
                        }
                        className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <PackageCheck className="w-3.5 h-3.5" />
                        <span>Quét SSCC Nhập Kho 1 Chạm</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right 5 cols: AI Auto-Contract Negotiation */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <Scale className="w-3.5 h-3.5" />
              <span>AI CONTRACT NEGOTIATION ASSISTANT</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Phân tích &amp; Phản đề xuất Thương thảo Hợp đồng NCC
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={negSupplier}
              onChange={(e) => setNegSupplier(e.target.value)}
              placeholder="Nhà cung cấp"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <input
              type="number"
              value={negVolume}
              onChange={(e) => setNegVolume(e.target.value)}
              placeholder="Doanh số năm (VND)"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <textarea
            rows={3}
            value={negTerms}
            onChange={(e) => setNegTerms(e.target.value)}
            placeholder="Dán tóm tắt điều khoản hiện tại (công nợ, chiết khấu, phạt giao trễ)..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
          <button
            type="button"
            disabled={busyNeg || !negSupplier.trim() || !negTerms.trim()}
            onClick={() =>
              void onApiCall(
                '/api/nexo-apex/edi/negotiate',
                {
                  supplierName: negSupplier,
                  annualVolumeVnd: Number(negVolume) || 1_500_000_000,
                  currentTerms: negTerms,
                },
                'POST',
                'AI đã soạn xong phương án phản đề xuất thương thảo hợp đồng & ước tính tiết kiệm!'
              )
            }
            className="w-full h-10 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:opacity-90 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busyNeg ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSignature className="w-4 h-4" />}
            <span>{busyNeg ? 'AI đang soạn điều khoản tối ưu...' : 'Soạn Phương án Thương thảo AI'}</span>
          </button>
        </div>

        <div className="space-y-3">
          {state.contractNegotiations.map((neg) => (
            <div
              key={neg.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {neg.contractCode}
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">{neg.supplierName}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[10px] text-slate-400">Tiết kiệm mục tiêu</div>
                  <div className="text-xs font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                    +{fmtVnd(neg.targetSavingsVnd)}/năm
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                <span className="font-extrabold">Phản đề xuất AI: </span>
                {neg.aiCounterProposal}
              </div>
              {neg.riskFlags.length > 0 && (
                <div className="space-y-1">
                  {neg.riskFlags.map((flag) => (
                    <div key={flag} className="flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{flag}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * TAB 05: ZERO-TRUST ABAC POLICY ENGINE & 1-CLICK SANDBOX BRANCHING
 * ============================================================================ */
export const ApexAbacSandboxTab: React.FC<ApexTabProps> = ({ state, busyKey, onApiCall, onStatePatch }) => {
  // Zero-Trust Simulator State
  const [simRole, setSimRole] = useState('manager');
  const [simBranch, setSimBranch] = useState('HCM-01');
  const [simChannel, setSimChannel] = useState('B2B');
  const [simAmount, setSimAmount] = useState('85000000');
  const [simHour, setSimHour] = useState('14');
  const [simHasMfa, setSimHasMfa] = useState(false);
  const [simLoading, setSimLoading] = useState(false);
  const [simResult, setSimResult] = useState<ApexAbacSimulationResult | null>(null);

  // New Sandbox Branch State
  const [sbName, setSbName] = useState('sandbox/q1-vip-rebate-test');
  const [sbPurpose, setSbPurpose] = useState('Thử nghiệm tăng giá bán lẻ +3% và tăng quỹ chiết khấu đại lý B2B thêm 60 triệu');
  const [sbPricePct, setSbPricePct] = useState('3');
  const [sbPromoBudget, setSbPromoBudget] = useState('60000000');

  const runAbacSimulator = async () => {
    setSimLoading(true);
    try {
      const res = await memberAuthFetch('/api/nexo-apex/abac/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: simRole,
          branch: simBranch,
          channel: simChannel,
          amountVnd: Number(simAmount) || 0,
          hour: Number(simHour) || 14,
          hasMfa: simHasMfa,
        }),
      });
      const { data } = await safeReadApiJson<{
        ok?: boolean;
        result?: ApexAbacSimulationResult;
        state?: NexoApexState;
      }>(res);
      if (data?.result) setSimResult(data.result);
      if (data?.state && onStatePatch) onStatePatch(data.state);
    } finally {
      setSimLoading(false);
    }
  };

  const busyClone = busyKey === '/api/nexo-apex/sandbox/clone';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left 6 cols: Zero-Trust ABAC Engine & Live Simulator */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
              <Shield className="w-3.5 h-3.5" />
              <span>NEXO SECURITY · ZERO-TRUST ABAC ENGINE</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Phân quyền Động theo Thuộc tính (Vai trò · Chi nhánh · Giá trị · Khung giờ)
            </h3>
          </div>

          {/* Active Policy List */}
          <div className="space-y-2.5">
            {state.abacPolicies.map((pol) => (
              <div
                key={pol.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                    <span className="font-extrabold text-slate-900 dark:text-white">{pol.code}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                        pol.effect === 'deny'
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : pol.effect === 'step_up_2fa'
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {pol.effect}
                    </span>
                    <span className="text-slate-400">
                      {pol.allowedHoursStart}h–{pol.allowedHoursEnd}h · Hits: {pol.hitCount}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{pol.name}</div>
                  <div className="text-[11px] text-slate-500">
                    Vai trò: {pol.roles.join(', ')} · CN: {pol.branchScope} · Kênh: {pol.channelScope}
                    {pol.maxOrderAmountVnd > 0 ? ` · Ngưỡng: ${fmtVnd(pol.maxOrderAmountVnd)}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onApiCall(
                      `/api/nexo-apex/abac/policies/${pol.id}/toggle`,
                      {},
                      'POST',
                      `Đã cập nhật trạng thái quy tắc ${pol.code}.`
                    )
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer ${
                    pol.enabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  {pol.enabled ? 'Đang bật' : 'Đang tắt'}
                </button>
              </div>
            ))}
          </div>

          {/* Interactive Real-Time Policy Simulator */}
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
            <div className="text-xs font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Kiểm thử Quyền Zero-Trust Thời gian thực (Server-Side Evaluator)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <select
                value={simRole}
                onChange={(e) => setSimRole(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              >
                <option value="staff">Vai trò: Staff</option>
                <option value="cashier">Vai trò: Cashier</option>
                <option value="manager">Vai trò: Manager</option>
                <option value="admin">Vai trò: Admin</option>
              </select>
              <select
                value={simBranch}
                onChange={(e) => setSimBranch(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              >
                <option value="HCM-01">CN: HCM-01</option>
                <option value="HN-01">CN: HN-01</option>
                <option value="DN-02">CN: DN-02</option>
              </select>
              <select
                value={simChannel}
                onChange={(e) => setSimChannel(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              >
                <option value="POS">Kênh: POS</option>
                <option value="B2B">Kênh: B2B</option>
                <option value="ERP">Kênh: ERP</option>
              </select>
              <input
                type="number"
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                placeholder="Giá trị đơn (VND)"
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              />
              <input
                type="number"
                min={0}
                max={23}
                value={simHour}
                onChange={(e) => setSimHour(e.target.value)}
                placeholder="Giờ (0-23)"
                className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
              />
              <label className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={simHasMfa}
                  onChange={(e) => setSimHasMfa(e.target.checked)}
                />
                <span>Đã xác thực 2FA</span>
              </label>
            </div>

            <button
              type="button"
              disabled={simLoading}
              onClick={() => void runAbacSimulator()}
              className="w-full h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {simLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
              <span>Chạy Mô phỏng Quyết định Zero-Trust</span>
            </button>

            {simResult && (
              <div
                className={`rounded-xl border p-3 text-xs space-y-1 ${
                  simResult.decision === 'ALLOW'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : simResult.decision === 'STEP_UP_2FA'
                    ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                    : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                }`}
              >
                <div className="font-mono font-extrabold flex items-center gap-1.5">
                  {simResult.decision === 'ALLOW' ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <ShieldAlert className="w-4 h-4" />
                  )}
                  <span>
                    {simResult.decision} · Khớp luật {simResult.matchedPolicyCode}
                  </span>
                </div>
                <p className="leading-relaxed">{simResult.reason}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right 6 cols: 1-Click Sandbox Branching */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              <FlaskConical className="w-3.5 h-3.5" />
              <span>1-CLICK SANDBOX BRANCHING &amp; SAFE ROLLOUT</span>
            </div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
              Nhân bản Môi trường Thử nghiệm 1 Chạm Trước khi Đẩy Ra Toàn Chuỗi
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chạy thử thay đổi bảng giá, ngân sách khuyến mãi và mô phỏng rủi ro thiếu hàng trên nhánh dữ liệu tách biệt hoàn toàn với dữ liệu thật.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={sbName}
              onChange={(e) => setSbName(e.target.value)}
              placeholder="Tên nhánh (VD: sandbox/q1-pricing)"
              className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={sbPricePct}
                onChange={(e) => setSbPricePct(e.target.value)}
                placeholder="% Đổi giá"
                className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs text-slate-900 dark:text-white"
              />
              <input
                type="number"
                value={sbPromoBudget}
                onChange={(e) => setSbPromoBudget(e.target.value)}
                placeholder="Quỹ KM (VND)"
                className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <input
            type="text"
            value={sbPurpose}
            onChange={(e) => setSbPurpose(e.target.value)}
            placeholder="Mục đích thử nghiệm..."
            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-white"
          />

          <button
            type="button"
            disabled={busyClone}
            onClick={() =>
              void onApiCall(
                '/api/nexo-apex/sandbox/clone',
                {
                  branchName: sbName,
                  purpose: sbPurpose,
                  priceChangePct: Number(sbPricePct) || 0,
                  promoBudgetDeltaVnd: Number(sbPromoBudget) || 50_000_000,
                },
                'POST',
                'Đã nhân bản nhánh Sandbox dữ liệu tách biệt & hoàn tất mô phỏng tác động!'
              )
            }
            className="w-full h-10 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {busyClone ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
            <span>Nhân bản Dữ liệu Thật → Tạo Nhánh Sandbox 1 Chạm</span>
          </button>

          {/* Sandbox Branches List */}
          <div className="space-y-3 pt-1">
            {state.sandboxBranches.map((sb) => {
              const busyAct = busyKey === `/api/nexo-apex/sandbox/${sb.id}/action`;
              return (
                <div
                  key={sb.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-extrabold text-violet-600 dark:text-violet-400">
                        {sb.branchName}
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">{sb.purpose}</div>
                      <div className="text-[11px] text-slate-500">
                        Từ ảnh chụp: {sb.sourceSnapshot} · Tạo bởi {sb.createdBy}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                        sb.status === 'promoted_live'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : sb.status === 'discarded'
                          ? 'bg-slate-200 text-slate-500 dark:bg-slate-800'
                          : 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300'
                      }`}
                    >
                      {sb.status === 'promoted_live'
                        ? 'Đã đẩy Live'
                        : sb.status === 'discarded'
                        ? 'Đã hủy'
                        : 'Đang thử nghiệm'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-2">
                      <div className="text-slate-400">Doanh thu dự kiến</div>
                      <div className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                        {sb.projectedRevenueDeltaPct >= 0 ? '+' : ''}
                        {sb.projectedRevenueDeltaPct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-2">
                      <div className="text-slate-400">Biên lãi dự kiến</div>
                      <div className="font-mono font-extrabold text-indigo-600 dark:text-indigo-400">
                        {sb.projectedMarginDeltaPct >= 0 ? '+' : ''}
                        {sb.projectedMarginDeltaPct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-2">
                      <div className="text-slate-400">Rủi ro đứt hàng</div>
                      <div className="font-mono font-extrabold text-amber-600 dark:text-amber-400">
                        {sb.stockoutRiskPct}%
                      </div>
                    </div>
                  </div>

                  {sb.status === 'active_testing' && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={busyAct}
                        onClick={() =>
                          void onApiCall(
                            `/api/nexo-apex/sandbox/${sb.id}/action`,
                            { action: 'discard' },
                            'POST',
                            `Đã hủy nhánh thử nghiệm ${sb.branchName}.`
                          )
                        }
                        className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hủy nhánh</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAct}
                        onClick={() =>
                          void onApiCall(
                            `/api/nexo-apex/sandbox/${sb.id}/action`,
                            { action: 'promote' },
                            'POST',
                            `Đã áp dụng nhánh ${sb.branchName} lên hệ thống Production toàn chuỗi!`
                          )
                        }
                        className="h-8 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        <span>Đẩy lên Production</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
