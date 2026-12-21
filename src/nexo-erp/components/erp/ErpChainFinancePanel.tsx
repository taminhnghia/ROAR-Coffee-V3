import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  Activity,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  Download,
  Landmark,
  Play,
  Plus,
  Printer,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type {
  ErpAutomationRule,
  ErpBankReconLine,
  ErpFixedAsset,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  printBranchPnlDocument,
  type BranchPnlPrintRow,
} from '../../utils/erpPrintDocuments';
import { CompactTabBar } from '../ui/CompactTabBar';

interface ErpChainFinancePanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  currentUserName?: string;
}

type ChainFinanceTab = 'branch_pnl' | 'reorder' | 'fixed_assets' | 'recon_auto';

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const CHANNEL_LABEL: Record<ErpBankReconLine['sourceChannel'], string> = {
  bank_vcb: 'Sao kê Vietcombank',
  bank_tcb: 'Sao kê Techcombank',
  grabfood: 'Đối soát GrabFood',
  shopeefood: 'Đối soát ShopeeFood',
  vietqr: 'Chuyển khoản VietQR',
};

const ASSET_CAT_LABEL: Record<ErpFixedAsset['category'], string> = {
  kitchen_equipment: 'Thiết bị Bếp / Pha chế',
  pos_hardware: 'Hệ thống POS / Quầy',
  refrigeration: 'Kho lạnh / Tủ mát',
  interior_fixture: 'Nội thất & Cải tạo mặt bằng',
  vehicle: 'Phương tiện vận chuyển',
};

export const ErpChainFinancePanel: React.FC<ErpChainFinancePanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  isManager,
}) => {
  const [activeTab, setActiveTab] = useState<ChainFinanceTab>('branch_pnl');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // New Reorder Rule form
  const [showNewReorder, setShowNewReorder] = useState(false);
  const [rrSku, setRrSku] = useState('NEXO-ARA-500');
  const [rrWh, setRrWh] = useState('wh_store_q1');
  const [rrMin, setRrMin] = useState('25');
  const [rrMax, setRrMax] = useState('80');
  const [rrAction, setRrAction] = useState<'po_supplier' | 'transfer_dc'>('transfer_dc');

  // New Fixed Asset form
  const [showNewAsset, setShowNewAsset] = useState(false);
  const [faName, setFaName] = useState('');
  const [faBranch, setFaBranch] = useState('wh_fnb_td');
  const [faCat, setFaCat] = useState<ErpFixedAsset['category']>('kitchen_equipment');
  const [faCost, setFaCost] = useState('48000000');
  const [faMonths, setFaMonths] = useState('36');

  // New Bank/Delivery Recon Line
  const [showNewRecon, setShowNewRecon] = useState(false);
  const [recChannel, setRecChannel] = useState<ErpBankReconLine['sourceChannel']>('grabfood');
  const [recBranch, setRecBranch] = useState('wh_fnb_td');
  const [recRef, setRecRef] = useState('');
  const [recGross, setRecGross] = useState('5000000');
  const [recFee, setRecFee] = useState('1000000');

  // New Automation Rule
  const [showNewAuto, setShowNewAuto] = useState(false);
  const [autoName, setAutoName] = useState('');
  const [autoTrigger, setAutoTrigger] = useState<ErpAutomationRule['triggerType']>('cash_over_float');
  const [autoThreshold, setAutoThreshold] = useState('12000000');
  const [autoAction, setAutoAction] = useState<ErpAutomationRule['actionType']>('notify_remit');

  const warehouses = state.warehouses || [];
  const stockLots = state.stockLots || [];
  const reorderRules = state.reorderRules || [];
  const fixedAssets = state.fixedAssets || [];
  const reconciliations = state.bankReconciliations || [];
  const automations = state.automationRules || [];
  const activityLogs = state.activityLogs || [];

  // Unique SKU list for dropdowns
  const skuCatalog = useMemo(() => {
    const map = new Map<string, { sku: string; productName: string; unit: string; unitCostVnd: number }>();
    for (const l of stockLots) {
      if (!map.has(l.sku)) {
        map.set(l.sku, { sku: l.sku, productName: l.productName, unit: l.unit, unitCostVnd: l.unitCostVnd });
      }
    }
    return Array.from(map.values());
  }, [stockLots]);

  // Real-time Multi-Branch P&L Aggregation across all ERP modules
  const branchPnlRows = useMemo<BranchPnlPrintRow[]>(() => {
    const branches = warehouses.filter((w) => w.type !== 'cold_storage');
    const salesOrders = state.salesOrders || [];
    const retailReceipts = (state.retailReceipts || []).filter((r) => r.status === 'completed');
    const kdsTickets = (state.kdsTickets || []).filter((k) => k.paymentStatus === 'paid');
    const wastage = state.wastageRecords || [];
    const vaults = state.cashVaults || [];

    return branches.map((wh) => {
      const soRev = salesOrders
        .filter((s) => s.warehouseId === wh.id && s.status !== 'cancelled')
        .reduce((sum, s) => sum + s.totalVnd, 0);
      const retailRev = retailReceipts
        .filter((r) => r.warehouseId === wh.id)
        .reduce((sum, r) => sum + r.totalVnd, 0);
      const fnbRev = kdsTickets
        .filter((k) => k.branchId === wh.id)
        .reduce((sum, k) => sum + k.totalVnd, 0);
      const reconRev = reconciliations
        .filter((rc) => rc.branchId === wh.id && rc.sourceChannel !== 'bank_vcb' && rc.sourceChannel !== 'bank_tcb')
        .reduce((sum, rc) => sum + rc.grossAmountVnd, 0);

      const revenueVnd = soRev + retailRev + fnbRev + reconRev;

      const retailCogs = retailReceipts
        .filter((r) => r.warehouseId === wh.id)
        .reduce((sum, r) => sum + r.totalCogsVnd, 0);
      const estimatedSoAndFnbCogs = Math.round(soRev * 0.62 + (fnbRev + reconRev) * 0.34);
      const cogsVnd = retailCogs + estimatedSoAndFnbCogs;

      const wastageVnd = wastage
        .filter((w) => w.warehouseId === wh.id)
        .reduce((sum, w) => sum + w.totalLossVnd, 0);

      const deprVnd = fixedAssets
        .filter((a) => a.branchId === wh.id && a.status === 'active')
        .reduce((sum, a) => sum + a.monthlyDeprVnd, 0);

      const platformFeeVnd = reconciliations
        .filter((rc) => rc.branchId === wh.id)
        .reduce((sum, rc) => sum + rc.platformFeeVnd, 0);

      const netProfitVnd = revenueVnd - cogsVnd - wastageVnd - deprVnd - platformFeeVnd;
      const marginPct = revenueVnd > 0 ? (netProfitVnd / revenueVnd) * 100 : 0;

      const cashBalanceVnd = vaults
        .filter(
          (v) =>
            v.warehouseId === wh.id ||
            (wh.id === 'wh_store_q1' && v.id === 'vault_retail_q1') ||
            (wh.id === 'wh_fnb_td' && v.id === 'vault_fnb_td') ||
            (wh.id === 'wh_dc_hcm' && v.id === 'vault_hq')
        )
        .reduce((sum, v) => sum + v.currentBalanceVnd, 0);

      return {
        branchName: wh.name,
        revenueVnd,
        cogsVnd,
        wastageVnd,
        deprVnd,
        platformFeeVnd,
        netProfitVnd,
        marginPct,
        cashBalanceVnd,
      };
    });
  }, [warehouses, state.salesOrders, state.retailReceipts, state.kdsTickets, state.wastageRecords, state.cashVaults, fixedAssets, reconciliations]);

  const pnlTotals = useMemo(
    () =>
      branchPnlRows.reduce(
        (acc, r) => ({
          rev: acc.rev + r.revenueVnd,
          net: acc.net + r.netProfitVnd,
          depr: acc.depr + r.deprVnd,
        }),
        { rev: 0, net: 0, depr: 0 }
      ),
    [branchPnlRows]
  );

  // Reorder live evaluation
  const reorderEvaluated = useMemo(() => {
    return reorderRules.map((rr) => {
      const onHand = stockLots
        .filter((l) => l.sku === rr.sku && l.warehouseId === rr.warehouseId)
        .reduce((s, l) => s + l.qtyOnHand, 0);
      const belowMin = onHand < rr.minQty;
      const suggestedOrderQty = Math.max(0, Math.round(rr.maxQty - onHand));
      return { ...rr, onHand, belowMin, suggestedOrderQty };
    });
  }, [reorderRules, stockLots]);

  const lowStockCount = reorderEvaluated.filter((r) => r.belowMin).length;
  const unmatchedReconCount = reconciliations.filter((r) => r.status === 'unmatched').length;

  const callApi = async (url: string, method: string, payload: unknown, okMsg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string; findings?: string[] }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể thực hiện thao tác.' });
        return false;
      }
      onStateChange(data.state);
      const extra =
        Array.isArray(data.findings) && data.findings.length > 0
          ? ` — Phát hiện: ${data.findings.join(' | ')}`
          : '';
      setFeedback({ kind: 'ok', text: `${okMsg}${extra}` });
      return true;
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleExportPnlExcel = () => {
    const rows = branchPnlRows.map((r) => ({
      'Chi nhánh / Điểm bán': r.branchName,
      'Doanh thu (VNĐ)': r.revenueVnd,
      'Giá vốn / Food Cost (VNĐ)': r.cogsVnd,
      'Hủy hàng / Hao hụt (VNĐ)': r.wastageVnd,
      'Khấu hao TSCĐ (VNĐ)': r.deprVnd,
      'Hoa hồng sàn (VNĐ)': r.platformFeeVnd,
      'Lợi nhuận ròng (VNĐ)': r.netProfitVnd,
      'Biên lợi nhuận (%)': Number(r.marginPct.toFixed(1)),
      'Tồn két chi nhánh (VNĐ)': r.cashBalanceVnd,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'PnL_Chi_Nhanh');
    XLSX.writeFile(wb, `ROAR_Coffee_PnL_Chuoi_${new Date().toISOString().slice(0, 7)}.xlsx`);
  };

  const handleCreateReorder = async (e: React.FormEvent) => {
    e.preventDefault();
    const meta = skuCatalog.find((s) => s.sku === rrSku);
    const ok = await callApi(
      '/api/erp/finance-chain/reorder-rules',
      'POST',
      {
        sku: rrSku,
        productName: meta?.productName || rrSku,
        unit: meta?.unit || 'đv',
        warehouseId: rrWh,
        minQty: Number(rrMin) || 20,
        maxQty: Number(rrMax) || 80,
        preferredAction: rrAction,
        estimatedUnitCostVnd: meta?.unitCostVnd || 50_000,
      },
      'Đã lưu quy tắc Tái đặt hàng tự động Min/Max.'
    );
    if (ok) setShowNewReorder(false);
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/finance-chain/fixed-assets',
      'POST',
      {
        name: faName,
        branchId: faBranch,
        category: faCat,
        originalCostVnd: Number(faCost) || 20_000_000,
        usefulLifeMonths: Number(faMonths) || 36,
      },
      `Đã ghi tăng Tài sản Cố định "${faName}" (TK 211).`
    );
    if (ok) {
      setShowNewAsset(false);
      setFaName('');
    }
  };

  const handleCreateRecon = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/finance-chain/reconciliations',
      'POST',
      {
        sourceChannel: recChannel,
        branchId: recBranch,
        referenceText: recRef,
        grossAmountVnd: Number(recGross) || 1_000_000,
        platformFeeVnd: Number(recFee) || 0,
      },
      'Đã nhập dòng sao kê / đối soát sàn vào danh sách chờ khớp.'
    );
    if (ok) {
      setShowNewRecon(false);
      setRecRef('');
    }
  };

  const handleCreateAuto = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/finance-chain/automations',
      'POST',
      {
        name: autoName,
        triggerType: autoTrigger,
        thresholdValue: Number(autoThreshold) || 10_000_000,
        actionType: autoAction,
      },
      `Đã tạo quy tắc tự động hóa "${autoName}".`
    );
    if (ok) {
      setShowNewAuto(false);
      setAutoName('');
    }
  };

  const curPeriod = new Date().toISOString().slice(0, 7);

  return (
    <div className="space-y-4">
      {/* Top 4 Executive KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng Doanh thu Toàn chuỗi</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {fmtVnd(pnlTotals.rev)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Gom SO + POS Bán lẻ + POS F&B + Sàn giao đồ ăn
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Lợi nhuận ròng Toàn chuỗi</div>
          <div
            className={`mt-1 text-xl font-bold tabular-nums ${
              pnlTotals.net >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {fmtVnd(pnlTotals.net)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Biên LN ròng:{' '}
            {pnlTotals.rev > 0 ? ((pnlTotals.net / pnlTotals.rev) * 100).toFixed(1) : '0.0'}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">SKU chạm đáy Min/Max</div>
          <div
            className={`mt-1 text-xl font-bold tabular-nums ${
              lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {lowStockCount} / {reorderRules.length} SKU
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Đề xuất sinh PO / Điều chuyển 1 chạm
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Khấu hao TSCĐ / tháng</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {fmtVnd(pnlTotals.depr)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {fixedAssets.length} tài sản · {unmatchedReconCount} sao kê chờ khớp
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      <CompactTabBar<ChainFinanceTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'branch_pnl', label: 'Báo cáo P&L theo Chi nhánh', shortLabel: 'P&L Chuỗi', count: branchPnlRows.length },
          { id: 'reorder', label: 'Tái đặt hàng Min/Max', shortLabel: 'Min/Max', count: lowStockCount || undefined },
          { id: 'fixed_assets', label: 'Tài sản Cố định & Khấu hao (211/214)', shortLabel: 'TSCĐ 211/214', count: fixedAssets.length },
          { id: 'recon_auto', label: 'Đối soát Ngân hàng / Sàn & Tự động hóa', shortLabel: 'Đối soát & Auto', count: unmatchedReconCount || undefined },
        ]}
      />

      {/* TAB 1: BRANCH P&L EXECUTIVE BI */}
      {activeTab === 'branch_pnl' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Tổng hợp theo thời gian thực Doanh thu, Giá vốn, Hủy hàng, Khấu hao TSCĐ, Hoa hồng sàn & Tồn két từng chi nhánh.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportPnlExcel}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                Xuất Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => printBranchPnlDocument(curPeriod, branchPnlRows)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Printer className="h-3.5 w-3.5" />
                In Báo cáo P&L A4
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Chi nhánh / Điểm bán</th>
                  <th className="px-4 py-2.5 text-right">Doanh thu</th>
                  <th className="px-4 py-2.5 text-right">Giá vốn / Food Cost</th>
                  <th className="px-4 py-2.5 text-right">Hủy hàng</th>
                  <th className="px-4 py-2.5 text-right">Khấu hao + Phí sàn</th>
                  <th className="px-4 py-2.5 text-right">Lợi nhuận ròng</th>
                  <th className="px-4 py-2.5 text-right">Biên LN</th>
                  <th className="px-4 py-2.5 text-right">Tồn Két hiện tại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {branchPnlRows.map((row) => (
                  <tr key={row.branchName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                      {row.branchName}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtVnd(row.revenueVnd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {fmtVnd(row.cogsVnd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-rose-600 dark:text-rose-400">
                      {row.wastageVnd > 0 ? `-${fmtVnd(row.wastageVnd)}` : '0 đ'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {fmtVnd(row.deprVnd + row.platformFeeVnd)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right tabular-nums font-bold ${
                        row.netProfitVnd >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {fmtVnd(row.netProfitVnd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-700 dark:text-slate-300">
                      {row.marginPct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      {fmtVnd(row.cashBalanceVnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: MIN/MAX REORDERING RULES */}
      {activeTab === 'reorder' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Hệ thống tự đối chiếu tồn kho thực tế từng chi nhánh với định mức Min/Max và sinh nháp PO mua NCC hoặc Phiếu điều chuyển Kho tổng chỉ với 1 chạm.
            </div>
            {isManager && (
              <button
                type="button"
                onClick={() => setShowNewReorder((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm Quy tắc Min/Max
              </button>
            )}
          </div>

          {showNewReorder && isManager && (
            <form
              onSubmit={handleCreateReorder}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Sản phẩm / SKU</label>
                <select
                  value={rrSku}
                  onChange={(e) => setRrSku(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {skuCatalog.map((s) => (
                    <option key={s.sku} value={s.sku}>{s.sku} — {s.productName}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Chi nhánh</label>
                <select
                  value={rrWh}
                  onChange={(e) => setRrWh(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Min / Max</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={rrMin}
                    onChange={(e) => setRrMin(e.target.value)}
                    className="h-9 w-1/2 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    min={2}
                    value={rrMax}
                    onChange={(e) => setRrMax(e.target.value)}
                    className="h-9 w-1/2 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Nguồn bổ sung</label>
                <select
                  value={rrAction}
                  onChange={(e) => setRrAction(e.target.value as 'po_supplier' | 'transfer_dc')}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="transfer_dc">Điều chuyển từ Kho tổng</option>
                  <option value="po_supplier">Tạo RFQ / PO mua NCC</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Lưu quy tắc
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Sản phẩm / SKU</th>
                  <th className="px-4 py-2.5">Chi nhánh</th>
                  <th className="px-4 py-2.5 text-right">Tồn hiện tại</th>
                  <th className="px-4 py-2.5 text-right">Định mức Min / Max</th>
                  <th className="px-4 py-2.5 text-right">Cần bổ sung</th>
                  <th className="px-4 py-2.5 text-right">Hành động 1 chạm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {reorderEvaluated.map((rr) => (
                  <tr key={rr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{rr.productName}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {rr.sku}
                        {rr.lastGeneratedDocCode ? ` · Đã sinh ${rr.lastGeneratedDocCode}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{rr.warehouseName}</td>
                    <td
                      className={`px-4 py-3 text-right tabular-nums font-bold ${
                        rr.belowMin ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {rr.onHand} {rr.unit}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {rr.minQty} / {rr.maxQty}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {rr.suggestedOrderQty > 0 ? `+${rr.suggestedOrderQty} ${rr.unit}` : 'Đủ hàng'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={busy || rr.suggestedOrderQty <= 0}
                        onClick={() =>
                          callApi(
                            `/api/erp/finance-chain/reorder-rules/${rr.id}/execute`,
                            'POST',
                            {},
                            rr.preferredAction === 'transfer_dc'
                              ? `Đã tự tạo Phiếu điều chuyển Kho tổng → ${rr.warehouseName} (+${rr.suggestedOrderQty} ${rr.unit}).`
                              : `Đã tự tạo nháp RFQ/PO mua hàng (+${rr.suggestedOrderQty} ${rr.unit}) gửi bộ phận Mua hàng.`
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        <RefreshCw className="h-3 w-3" />
                        {rr.preferredAction === 'transfer_dc' ? 'Tạo Điều chuyển' : 'Tạo nháp PO'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: FIXED ASSETS & DEPRECIATION */}
      {activeTab === 'fixed_assets' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Quản lý máy pha cà phê, tủ lạnh, hệ thống POS theo từng điểm bán; chạy khấu hao định kỳ tự định khoản Nợ 641 / Có 214.
            </div>
            {isManager && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    callApi(
                      '/api/erp/finance-chain/fixed-assets/run-depreciation',
                      'POST',
                      { period: curPeriod },
                      `Đã trích khấu hao TSCĐ kỳ ${curPeriod} và ghi sổ bút toán Nợ 641 / Có 214.`
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Chạy Khấu hao Kỳ {curPeriod}
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewAsset((v) => !v)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ghi tăng TSCĐ
                </button>
              </div>
            )}
          </div>

          {showNewAsset && isManager && (
            <form
              onSubmit={handleCreateAsset}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-6 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="lg:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Tên Tài sản Cố định</label>
                <input
                  value={faName}
                  onChange={(e) => setFaName(e.target.value)}
                  placeholder="VD: Máy xay cà phê Mythos One"
                  required
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Chi nhánh quản lý</label>
                <select
                  value={faBranch}
                  onChange={(e) => setFaBranch(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Nhóm tài sản</label>
                <select
                  value={faCat}
                  onChange={(e) => setFaCat(e.target.value as ErpFixedAsset['category'])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {(Object.keys(ASSET_CAT_LABEL) as ErpFixedAsset['category'][]).map((c) => (
                    <option key={c} value={c}>{ASSET_CAT_LABEL[c]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">Nguyên giá / Số tháng</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1000000}
                    value={faCost}
                    onChange={(e) => setFaCost(e.target.value)}
                    className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    min={6}
                    max={240}
                    value={faMonths}
                    onChange={(e) => setFaMonths(e.target.value)}
                    className="h-9 w-14 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 w-full rounded-lg bg-slate-900 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Lưu TSCĐ
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Mã / Tên Tài sản</th>
                  <th className="px-4 py-2.5">Chi nhánh</th>
                  <th className="px-4 py-2.5 text-right">Nguyên giá (211)</th>
                  <th className="px-4 py-2.5 text-right">Khấu hao / tháng</th>
                  <th className="px-4 py-2.5 text-right">Lũy kế (214)</th>
                  <th className="px-4 py-2.5 text-right">Giá trị còn lại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {fixedAssets.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{a.name}</div>
                      <div className="text-[11px] text-slate-500">
                        <span className="font-mono">{a.code}</span> · {ASSET_CAT_LABEL[a.category]} · Kỳ gần nhất: {a.lastDeprPeriod || 'Chưa chạy'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">{a.branchName}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtVnd(a.originalCostVnd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {fmtVnd(a.monthlyDeprVnd)} ({a.monthsDepreciated}/{a.usefulLifeMonths} thg)
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-amber-700 dark:text-amber-400">
                      {fmtVnd(a.accumulatedDeprVnd)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-slate-900 dark:text-slate-100">
                      {fmtVnd(a.netBookValueVnd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: BANK / DELIVERY APP RECONCILIATION, AUTOMATION RULES & AUDIT LOG */}
      {activeTab === 'recon_auto' && (
        <div className="space-y-4">
          {/* Bank & Delivery App Payout Reconciliation */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Landmark className="h-4 w-4 text-sky-600" />
                Đối soát Sao kê Ngân hàng & Hoa hồng Sàn Giao hàng
              </div>
              <button
                type="button"
                onClick={() => setShowNewRecon((v) => !v)}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Plus className="h-3.5 w-3.5" />
                Nhập dòng Sao kê / Sàn
              </button>
            </div>

            {showNewRecon && (
              <form onSubmit={handleCreateRecon} className="grid grid-cols-1 gap-2.5 rounded-lg bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-6 dark:bg-slate-950">
                <select
                  value={recChannel}
                  onChange={(e) => setRecChannel(e.target.value as ErpBankReconLine['sourceChannel'])}
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {(Object.keys(CHANNEL_LABEL) as ErpBankReconLine['sourceChannel'][]).map((ch) => (
                    <option key={ch} value={ch}>{CHANNEL_LABEL[ch]}</option>
                  ))}
                </select>
                <select
                  value={recBranch}
                  onChange={(e) => setRecBranch(e.target.value)}
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
                <input
                  value={recRef}
                  onChange={(e) => setRecRef(e.target.value)}
                  placeholder="Nội dung sao kê / Mã đợt tiền về"
                  required
                  className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs lg:col-span-2 dark:border-slate-700 dark:bg-slate-900"
                />
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1000}
                    value={recGross}
                    onChange={(e) => setRecGross(e.target.value)}
                    placeholder="Tổng thu"
                    className="h-8.5 w-1/2 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    min={0}
                    value={recFee}
                    onChange={(e) => setRecFee(e.target.value)}
                    placeholder="Phí sàn"
                    className="h-8.5 w-1/2 rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-8.5 rounded-lg bg-slate-900 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Thêm dòng
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Mã / Kênh</th>
                    <th className="py-2 pr-3">Nội dung giao dịch · Chi nhánh</th>
                    <th className="py-2 pr-3 text-right">Tổng tiền</th>
                    <th className="py-2 pr-3 text-right">Hoa hồng sàn</th>
                    <th className="py-2 pr-3 text-right">Thực về TK 112</th>
                    <th className="py-2 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reconciliations.map((rc) => (
                    <tr key={rc.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">{rc.code}</div>
                        <div className="text-[11px] text-slate-500">{CHANNEL_LABEL[rc.sourceChannel]}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900 dark:text-slate-100">{rc.referenceText}</div>
                        <div className="text-[11px] text-slate-500">{rc.branchName} · {rc.date}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{fmtVnd(rc.grossAmountVnd)}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-rose-600 dark:text-rose-400">
                        {rc.platformFeeVnd > 0 ? `-${fmtVnd(rc.platformFeeVnd)}` : '0 đ'}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(rc.netAmountVnd)}
                      </td>
                      <td className="py-2.5 text-right">
                        {rc.status === 'matched' ? (
                          <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Đã khớp ({rc.journalCode})
                          </span>
                        ) : isManager ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              callApi(
                                `/api/erp/finance-chain/reconciliations/${rc.id}/match`,
                                'POST',
                                { matchedDocCode: rc.sourceChannel.toUpperCase() },
                                `Đã khớp đối soát ${rc.code}, cộng TK 112 và tách hạch toán hoa hồng sàn TK 641.`
                              )
                            }
                            className="inline-flex h-7 items-center gap-1 rounded bg-slate-900 px-2.5 text-[11px] font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Khớp sổ & Tách phí
                          </button>
                        ) : (
                          <span className="text-[11px] text-amber-600">Chờ Kế toán khớp</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Automation Rules + Audit Trail */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* No-code Automation Rules */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Bot className="h-4 w-4 text-indigo-600" />
                  Quy tắc Tự động hóa Chuỗi
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callApi(
                        '/api/erp/finance-chain/automations/run-all',
                        'POST',
                        {},
                        'Đã chạy quét toàn bộ Quy tắc Tự động hóa trên dữ liệu thực tế'
                      )
                    }
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-xs font-semibold text-white cursor-pointer hover:bg-emerald-700"
                  >
                    <Play className="h-3 w-3" />
                    Chạy quét ngay
                  </button>
                  {isManager && (
                    <button
                      type="button"
                      onClick={() => setShowNewAuto((v) => !v)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium cursor-pointer dark:border-slate-700"
                    >
                      <Plus className="h-3 w-3" />
                      Thêm luật
                    </button>
                  )}
                </div>
              </div>

              {showNewAuto && isManager && (
                <form onSubmit={handleCreateAuto} className="grid grid-cols-1 gap-2 rounded-lg bg-slate-50 p-3 sm:grid-cols-2 dark:bg-slate-950">
                  <input
                    value={autoName}
                    onChange={(e) => setAutoName(e.target.value)}
                    placeholder="Tên quy tắc tự động"
                    required
                    className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={autoTrigger}
                    onChange={(e) => setAutoTrigger(e.target.value as ErpAutomationRule['triggerType'])}
                    className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="cash_over_float">Tồn két vượt ngưỡng (VNĐ)</option>
                    <option value="near_expiry_days">Lô cận date dưới X ngày</option>
                    <option value="low_stock_minmax">Tồn kho dưới Min/Max</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={autoThreshold}
                    onChange={(e) => setAutoThreshold(e.target.value)}
                    placeholder="Giá trị ngưỡng"
                    className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-900"
                  />
                  <select
                    value={autoAction}
                    onChange={(e) => setAutoAction(e.target.value as ErpAutomationRule['actionType'])}
                    className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="notify_remit">Gửi cảnh báo nộp tiền két</option>
                    <option value="create_clearance_approval">Tự tạo phiếu duyệt xả hàng</option>
                    <option value="flag_reorder">Đánh dấu tái đặt hàng</option>
                  </select>
                  <button
                    type="submit"
                    disabled={busy}
                    className="h-8.5 rounded-lg bg-slate-900 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    Lưu luật
                  </button>
                </form>
              )}

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {automations.map((a) => (
                  <div key={a.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{a.name}</span>
                      <span className="shrink-0 tabular-nums text-[11px] text-slate-500">
                        Đã kích hoạt: {a.triggerCount} lần
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {a.lastRunSummary || 'Sẵn sàng quét'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Unified Chain Audit Trail */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Activity className="h-4 w-4 text-emerald-600" />
                  Nhật ký Kiểm toán & Luân chuyển Chứng từ (Audit Trail)
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateModule('accounting_gl')}
                  className="text-[11px] font-medium text-slate-600 hover:underline cursor-pointer dark:text-slate-400"
                >
                  Mở Sổ cái Kế toán
                </button>
              </div>
              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto pr-1 dark:divide-slate-800">
                {activityLogs.slice(0, 15).map((log) => (
                  <div key={log.id} className="py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        {log.recordCode} · {log.actorName}
                      </span>
                      <span className="text-[10px] tabular-nums text-slate-400">
                        {new Date(log.createdAt).toLocaleString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">{log.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
