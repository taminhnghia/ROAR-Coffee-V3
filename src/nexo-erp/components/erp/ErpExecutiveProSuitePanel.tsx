import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Camera,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Download,
  FileScan,
  Flame,
  Loader2,
  Maximize2,
  Monitor,
  Package,
  Plus,
  QrCode,
  Receipt,
  Sparkles,
  Target,
  TrendingDown,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import type { ErpManufacturingOrder, ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { COMPANY_DEMO_ACCOUNTS } from '../../data/erpCompanyOrgMatrix';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { getErpCloudSyncStatus, pushErpCloudShard } from '../../utils/erpFirestoreSync';

export type ExecutiveProTabId =
  | 'ai_scanner'
  | 'inventory_forecast'
  | 'aging_ar_ap'
  | 'payroll_engine'
  | 'okr_tree'
  | 'pos_customer_display';

interface ErpExecutiveProSuitePanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  initialTab?: ExecutiveProTabId;
}

interface AiScanResult {
  documentType?: string;
  invoiceNumber?: string;
  serialNo?: string;
  invoiceDate?: string;
  vendorName?: string;
  vendorTaxCode?: string;
  vendorAddress?: string;
  subtotalVnd?: number;
  vatRatePct?: number;
  vatAmountVnd?: number;
  totalVnd?: number;
  paymentMethod?: 'bank' | 'cash';
  description?: string;
  confidenceScore?: number;
}

interface OkrKeyResult {
  id: string;
  title: string;
  current: number;
  target: number;
  unit: string;
}

interface OkrObjective {
  id: string;
  department: string;
  owner: string;
  quarter: string;
  title: string;
  keyResults: OkrKeyResult[];
}

const OKR_STORAGE_KEY = 'roar_erp_okr_tree_v1';

const DEFAULT_OKRS: OkrObjective[] = [
  {
    id: 'okr_rev',
    department: 'Ban Giám đốc & Kinh doanh',
    owner: 'Nguyễn Minh Quân (CEO)',
    quarter: 'Q2/2026',
    title: 'Mở rộng doanh thu đa kênh ROAR COFFEE® toàn quốc',
    keyResults: [
      { id: 'kr1', title: 'Doanh thu bán sỉ B2B & Chuỗi F&B (Triệu đ)', current: 1850, target: 2500, unit: 'Tr đ' },
      { id: 'kr2', title: 'Số đại lý / điểm bán đối tác hoạt động', current: 42, target: 60, unit: 'Điểm' },
      { id: 'kr3', title: 'Tỷ lệ giao hàng đúng hẹn (OTIF %)', current: 96, target: 98, unit: '%' },
    ],
  },
  {
    id: 'okr_ops',
    department: 'Chuỗi Cung ứng & Xưởng Rang',
    owner: 'Đỗ Hoàng Sơn (Supply Chain)',
    quarter: 'Q2/2026',
    title: 'Tối ưu vòng quay tồn kho FEFO và giảm vốn tồn chậm',
    keyResults: [
      { id: 'kr4', title: 'Giảm tỷ lệ hàng cận date/hủy dưới ngưỡng (%)', current: 92, target: 100, unit: '%' },
      { id: 'kr5', title: 'Chuẩn hóa định mức BOM cho nhóm SKU chủ lực', current: 28, target: 35, unit: 'SKU' },
    ],
  },
  {
    id: 'okr_fin',
    department: 'Tài chính & Kế toán',
    owner: 'Trần Thị Mai Hương (CFO)',
    quarter: 'Q2/2026',
    title: 'Số hóa 100% hóa đơn VAT đầu vào và kiểm soát công nợ quá hạn',
    keyResults: [
      { id: 'kr6', title: 'Tỷ lệ hóa đơn đầu vào quét AI & đối chiếu NĐ123', current: 84, target: 100, unit: '%' },
      { id: 'kr7', title: 'Thu hồi công nợ quá hạn >30 ngày (%)', current: 78, target: 95, unit: '%' },
    ],
  },
];

function fmtVnd(amount: number): string {
  return `${Math.round(amount || 0).toLocaleString('vi-VN')} đ`;
}

function calcVietnamPit(taxableIncome: number): number {
  if (taxableIncome <= 0) return 0;
  const brackets: Array<[number, number]> = [
    [5_000_000, 0.05],
    [10_000_000, 0.1],
    [18_000_000, 0.15],
    [32_000_000, 0.2],
    [52_000_000, 0.25],
    [80_000_000, 0.3],
    [Infinity, 0.35],
  ];
  let tax = 0;
  let prev = 0;
  for (const [cap, rate] of brackets) {
    if (taxableIncome <= prev) break;
    const chunk = Math.min(taxableIncome, cap) - prev;
    tax += chunk * rate;
    prev = cap;
  }
  return Math.round(tax);
}

function loadSavedOkrs(): OkrObjective[] {
  try {
    const raw = window.localStorage.getItem(OKR_STORAGE_KEY);
    if (!raw) return DEFAULT_OKRS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_OKRS;
  } catch {
    return DEFAULT_OKRS;
  }
}

export const ErpExecutiveProSuitePanel: React.FC<ErpExecutiveProSuitePanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
  initialTab = 'ai_scanner',
}) => {
  const [activeTab, setActiveTab] = useState<ExecutiveProTabId>(initialTab);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Cloud Sync indicator
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [cloudStatus, setCloudStatus] = useState(() => getErpCloudSyncStatus());

  // Tab 1: AI Invoice Scanner state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [scanDocType, setScanDocType] = useState<'auto' | 'vat_invoice' | 'payment_slip'>('auto');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>('');
  const [previewMimeType, setPreviewMimeType] = useState<string>('image/jpeg');
  const [scanning, setScanning] = useState(false);
  const [savingScan, setSavingScan] = useState(false);
  const [scanForm, setScanForm] = useState<AiScanResult | null>(null);

  // Tab 2: Smart MRP Seasonal Roast & Green Bean Forecast state
  const [forecastFilter, setForecastFilter] = useState<'all' | 'critical' | 'slow'>('all');
  const [creatingRfqSku, setCreatingRfqSku] = useState<string | null>(null);
  const [velocityWindowDays, setVelocityWindowDays] = useState<30 | 60 | 90>(30);
  const [seasonalFactor, setSeasonalFactor] = useState<number>(1.0);
  const [roastShrinkagePct, setRoastShrinkagePct] = useState<number>(15);

  // Tab 3: Aging AR/AP state
  const [agingSide, setAgingSide] = useState<'receivable' | 'payable'>('receivable');
  const [payingDebtId, setPayingDebtId] = useState<string | null>(null);

  // Tab 4: Payroll state
  const [payrollMonth, setPayrollMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [payrollEdits, setPayrollEdits] = useState<Record<string, { bonus: number; otHours: number }>>({});
  const [postingPayroll, setPostingPayroll] = useState(false);

  // Tab 5: OKR state
  const [okrs, setOkrs] = useState<OkrObjective[]>(loadSavedOkrs);
  const [newObjDept, setNewObjDept] = useState('Kinh doanh & Phân phối');
  const [newObjTitle, setNewObjTitle] = useState('');
  const [newKrTitle, setNewKrTitle] = useState('');
  const [newKrTarget, setNewKrTarget] = useState(100);

  // Tab 6: POS Customer Display state
  const posDisplayRef = useRef<HTMLDivElement | null>(null);
  const [selectedReceiptIdx, setSelectedReceiptIdx] = useState(0);

  const handleManualCloudSync = async () => {
    setSyncingCloud(true);
    const ok = await pushErpCloudShard(state);
    setCloudStatus(getErpCloudSyncStatus());
    setSyncingCloud(false);
    setFeedback(
      ok
        ? { kind: 'ok', text: 'Đã đồng bộ dữ liệu ROAR ERP lên Firebase Cloud thành công.' }
        : {
            kind: 'err',
            text: 'Vui lòng đăng nhập tài khoản Google đã xác thực để bật đồng bộ đa thiết bị Cloud.',
          }
    );
  };

  // --- TAB 1: AI SCANNER HANDLERS ---
  const handleSelectScanFile = (file: File | null) => {
    if (!file) return;
    if (file.size > 4.5 * 1024 * 1024) {
      setFeedback({ kind: 'err', text: 'Tệp vượt quá 4.5MB. Vui lòng chọn ảnh hoặc PDF gọn hơn.' });
      return;
    }
    setPreviewFileName(file.name);
    setPreviewMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => {
      setPreviewDataUrl(String(reader.result || ''));
      setScanForm(null);
      setFeedback(null);
    };
    reader.readAsDataURL(file);
  };

  const handleRunAiScan = async () => {
    if (!previewDataUrl) {
      setFeedback({ kind: 'err', text: 'Vui lòng chọn ảnh hóa đơn hoặc ủy nhiệm chi trước.' });
      return;
    }
    setScanning(true);
    setFeedback(null);
    try {
      const base64Data = previewDataUrl.includes(',')
        ? previewDataUrl.split(',')[1]
        : previewDataUrl;
      const res = await memberAuthFetch('/api/erp/ai/scan-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64Data,
          mimeType: previewMimeType,
          documentHint: scanDocType,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{
        ok?: boolean;
        extracted?: AiScanResult;
        error?: string;
      }>(res);
      if (!res.ok || !data?.extracted) {
        setFeedback({
          kind: 'err',
          text: data?.error || errorText || 'Không thể phân tích chứng từ lúc này.',
        });
        return;
      }
      setScanForm(data.extracted);
      setFeedback({
        kind: 'ok',
        text: 'AI đã bóc tách xong dữ liệu chứng từ. Hãy rà soát và bấm Lưu vào Sổ VAT Đầu vào.',
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối dịch vụ AI Quét Hóa Đơn.' });
    } finally {
      setScanning(false);
    }
  };

  const handleSaveScannedInvoice = async () => {
    if (!scanForm) return;
    setSavingScan(true);
    setFeedback(null);
    try {
      const invoiceDate = scanForm.invoiceDate || new Date().toISOString().slice(0, 10);
      const rawRate = Number(scanForm.vatRatePct ?? 8);
      const vatRatePct: 0 | 5 | 8 | 10 =
        rawRate === 0 || rawRate === 5 || rawRate === 8 || rawRate === 10 ? rawRate : 8;
      const subtotalVnd = Math.max(0, Math.round(Number(scanForm.subtotalVnd || 0)));
      const vatAmountVnd =
        Number(scanForm.vatAmountVnd || 0) > 0
          ? Math.round(Number(scanForm.vatAmountVnd))
          : Math.round((subtotalVnd * vatRatePct) / 100);
      const totalVnd =
        Number(scanForm.totalVnd || 0) > 0
          ? Math.round(Number(scanForm.totalVnd))
          : subtotalVnd + vatAmountVnd;

      const res = await memberAuthFetch('/api/erp/omni/purchase-vat-invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serialNo: scanForm.serialNo || '1C26TAA',
          invoiceNumber: scanForm.invoiceNumber || `AI-${Date.now().toString().slice(-6)}`,
          invoiceDate,
          period: invoiceDate.slice(0, 7),
          vendorName: scanForm.vendorName || 'Nhà cung cấp (AI Scan)',
          vendorTaxCode: scanForm.vendorTaxCode || '0310000000',
          vendorAddress: scanForm.vendorAddress || '',
          description: scanForm.description || 'Chứng từ bóc tách tự động bằng AI Vision',
          subtotalVnd,
          vatRatePct,
          vatAmountVnd,
          totalVnd,
          deductible: true,
          paymentMethod: scanForm.paymentMethod === 'cash' ? 'cash' : 'bank',
          importSource: 'manual',
          note: `AI Vision Scan (${Math.round((scanForm.confidenceScore || 0.9) * 100)}%)`,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể lưu hóa đơn.' });
        return;
      }
      onStateChange(data.state);
      setFeedback({
        kind: 'ok',
        text: `Đã ghi nhận hóa đơn ${scanForm.invoiceNumber || ''} vào sổ VAT Đầu vào (TK 1331).`,
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi lưu hóa đơn vào hệ thống ERP.' });
    } finally {
      setSavingScan(false);
    }
  };

  // --- TAB 2: INVENTORY FORECAST & SLOW STOCK CAPITAL ---
  const forecastRows = useMemo(() => {
    const lotMap = new Map<
      string,
      {
        sku: string;
        name: string;
        unit: string;
        qtyOnHand: number;
        minStock: number;
        unitCost: number;
        oldestDays: number;
      }
    >();

    for (const p of state.productCatalog || []) {
      lotMap.set(p.sku, {
        sku: p.sku,
        name: p.name,
        unit: p.unit || 'Gói',
        qtyOnHand: 0,
        minStock: Math.max(5, Number(p.minStockQty || 15)),
        unitCost: Number(p.standardCostVnd || Math.round((p.baseListPriceVnd || 120_000) * 0.58)),
        oldestDays: 30,
      });
    }

    const nowMs = Date.now();
    for (const lot of state.stockLots || []) {
      const prev = lotMap.get(lot.sku) || {
        sku: lot.sku,
        name: lot.productName,
        unit: lot.unit || 'Đơn vị',
        qtyOnHand: 0,
        minStock: Math.max(5, Number(lot.minStockQty || 15)),
        unitCost: Number(lot.unitCostVnd || 95_000),
        oldestDays: 0,
      };
      const mfgMs = lot.mfgDate ? new Date(lot.mfgDate).getTime() : nowMs - 40 * 86400_000;
      const ageDays = Math.max(1, Math.round((nowMs - mfgMs) / 86400_000));
      prev.qtyOnHand += Math.max(0, Number(lot.qtyOnHand || 0));
      prev.minStock = Math.max(prev.minStock, Number(lot.minStockQty || 0));
      if (lot.unitCostVnd > 0) prev.unitCost = lot.unitCostVnd;
      prev.oldestDays = Math.max(prev.oldestDays, ageDays);
      lotMap.set(lot.sku, prev);
    }

    // Real SO + POS sales velocity within velocityWindowDays
    const cutoffMs = nowMs - velocityWindowDays * 86400_000;
    const soldQtyBySku = new Map<string, number>();
    for (const so of state.salesOrders || []) {
      if (so.status === 'cancelled') continue;
      const t = new Date(so.createdAt).getTime();
      if (!Number.isNaN(t) && t < cutoffMs) continue;
      for (const line of so.lines || []) {
        soldQtyBySku.set(line.sku, (soldQtyBySku.get(line.sku) || 0) + Number(line.qty || 0));
      }
    }
    for (const r of state.retailReceipts || []) {
      if (r.status === 'returned') continue;
      const t = new Date(r.date || r.createdAt).getTime();
      if (!Number.isNaN(t) && t < cutoffMs) continue;
      for (const it of r.lines || []) {
        soldQtyBySku.set(it.sku, (soldQtyBySku.get(it.sku) || 0) + Number(it.qty || 0));
      }
    }

    const yieldRatio = Math.max(0.5, 1 - roastShrinkagePct / 100);

    return Array.from(lotMap.values())
      .map((item) => {
        const soldWindow = soldQtyBySku.get(item.sku) || 0;
        const baseDailyRate = soldWindow > 0 ? soldWindow / velocityWindowDays : Math.max(0.4, item.minStock / 14);
        const dailyRate = baseDailyRate * seasonalFactor;
        const daysOfCover =
          item.qtyOnHand <= 0 ? 0 : Math.min(999, Math.round(item.qtyOnHand / dailyRate));
        const stockValueVnd = item.qtyOnHand * item.unitCost;
        const isCritical = item.qtyOnHand <= item.minStock * seasonalFactor || daysOfCover < 14;
        const isSlow = daysOfCover > 90 && item.qtyOnHand > item.minStock * 2;
        const targetCoverQty = Math.ceil(dailyRate * 21); // 21-day target buffer
        const suggestedOrderQty = isCritical
          ? Math.max(targetCoverQty - item.qtyOnHand, Math.ceil(item.minStock * seasonalFactor))
          : 0;
        // Convert bags/units to kg estimate (0.5kg default for bags/packs, 1kg for kg unit)
        const unitLower = item.unit.toLowerCase();
        const kgFactor = unitLower.includes('kg') ? 1 : unitLower.includes('g') && !unitLower.includes('gói') ? 0.25 : 0.5;
        const suggestedRoastKg = Number((suggestedOrderQty * kgFactor).toFixed(1));
        const suggestedGreenBeanKg = Number((suggestedRoastKg / yieldRatio).toFixed(1));
        return {
          ...item,
          dailyRate: Number(dailyRate.toFixed(1)),
          daysOfCover,
          stockValueVnd,
          isCritical,
          isSlow,
          suggestedOrderQty,
          suggestedRoastKg,
          suggestedGreenBeanKg,
          suggestedOrderVnd: suggestedOrderQty * item.unitCost,
        };
      })
      .sort((a, b) => a.daysOfCover - b.daysOfCover);
  }, [state.productCatalog, state.stockLots, state.salesOrders, state.retailReceipts, velocityWindowDays, seasonalFactor, roastShrinkagePct]);

  const forecastSummary = useMemo(() => {
    const totalCapital = forecastRows.reduce((s, r) => s + r.stockValueVnd, 0);
    const criticalCount = forecastRows.filter((r) => r.isCritical).length;
    const slowCapital = forecastRows
      .filter((r) => r.isSlow)
      .reduce((s, r) => s + r.stockValueVnd, 0);
    const suggestedBuyVnd = forecastRows.reduce((s, r) => s + r.suggestedOrderVnd, 0);
    const totalRoastKg = Number(forecastRows.reduce((s, r) => s + r.suggestedRoastKg, 0).toFixed(1));
    const totalGreenBeanKg = Number(forecastRows.reduce((s, r) => s + r.suggestedGreenBeanKg, 0).toFixed(1));
    return { totalCapital, criticalCount, slowCapital, suggestedBuyVnd, totalRoastKg, totalGreenBeanKg };
  }, [forecastRows]);

  const filteredForecastRows = useMemo(() => {
    if (forecastFilter === 'critical') return forecastRows.filter((r) => r.isCritical);
    if (forecastFilter === 'slow') return forecastRows.filter((r) => r.isSlow);
    return forecastRows.slice(0, 40);
  }, [forecastRows, forecastFilter]);

  const handleQuickCreateRoastMo = (row: (typeof forecastRows)[number]) => {
    const qty = Math.max(10, row.suggestedOrderQty || row.minStock);
    const nowIso = new Date().toISOString();
    const dueDate = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
    const moCode = `MO-MRP-${Date.now().toString().slice(-5)}`;
    const newMo: ErpManufacturingOrder = {
      id: `mo-mrp-${Date.now()}`,
      code: moCode,
      bomId: `bom-${row.sku}`,
      productName: `${row.name} (Nhân xanh ~${row.suggestedGreenBeanKg}kg · Hao hụt ${roastShrinkagePct}%)`,
      productSku: row.sku,
      plannedQty: qty,
      producedQty: 0,
      scrapQty: 0,
      status: 'in_progress',
      unitCostVnd: row.unitCost,
      totalCostVnd: qty * row.unitCost,
      assignee: 'Trưởng Xưởng Rang ROAR',
      dueDate,
      createdAt: nowIso,
    };
    onStateChange({
      ...state,
      manufacturingOrders: [newMo, ...(state.manufacturingOrders || [])],
    });
    setFeedback({
      kind: 'ok',
      text: `Đã tạo Lệnh Rang ${moCode} cho ${row.sku}: ${qty} ${row.unit} (Cần ~${row.suggestedGreenBeanKg}kg cà phê nhân xanh).`,
    });
  };

  const handleQuickReorderRfq = async (row: (typeof forecastRows)[number]) => {
    setCreatingRfqSku(row.sku);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/wms/reorder-rfq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: row.sku,
          productName: row.name,
          unit: row.unit,
          qty: Math.max(10, row.suggestedOrderQty || row.minStock),
          unitPriceVnd: row.unitCost,
          vendorName: 'Xưởng Rang & Cung Ứng ROAR',
          note: `Smart MRP Mùa vụ (${seasonalFactor}x · ${velocityWindowDays}N · Nhân xanh ~${row.suggestedGreenBeanKg}kg · DOC: ${row.daysOfCover} ngày)`,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể tạo RFQ.' });
        return;
      }
      onStateChange(data.state);
      setFeedback({ kind: 'ok', text: `Đã tạo yêu cầu mua hàng (RFQ) cho SKU ${row.sku} (hệ số mùa vụ ${seasonalFactor}x).` });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối khi tạo RFQ.' });
    } finally {
      setCreatingRfqSku(null);
    }
  };

  // --- TAB 3: RECEIVABLES / PAYABLES AGING ---
  const agingData = useMemo(() => {
    const todayMs = Date.now();
    const entries = (state.debtEntries || [])
      .filter((d) => d.type === agingSide && d.remainingAmountVnd > 0)
      .map((d) => {
        const dueMs = d.dueDate ? new Date(d.dueDate).getTime() : todayMs;
        const overdueDays = Math.max(0, Math.floor((todayMs - dueMs) / 86400_000));
        const bucket: '0_30' | '31_60' | '61_90' | '90_plus' =
          overdueDays <= 30
            ? '0_30'
            : overdueDays <= 60
              ? '31_60'
              : overdueDays <= 90
                ? '61_90'
                : '90_plus';
        return { ...d, overdueDays, bucket };
      })
      .sort((a, b) => b.overdueDays - a.overdueDays);

    const totals = {
      '0_30': 0,
      '31_60': 0,
      '61_90': 0,
      '90_plus': 0,
      all: 0,
    };
    for (const e of entries) {
      totals[e.bucket] += e.remainingAmountVnd;
      totals.all += e.remainingAmountVnd;
    }
    return { entries, totals };
  }, [state.debtEntries, agingSide]);

  const handleSettleDebt = async (debtId: string, amountVnd: number) => {
    setPayingDebtId(debtId);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(`/api/erp/debts/${encodeURIComponent(debtId)}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountVnd,
          method: 'bank',
          note: 'Thanh toán nhanh từ Báo cáo Tuổi nợ',
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể tất toán công nợ.' });
        return;
      }
      onStateChange(data.state);
      setFeedback({ kind: 'ok', text: `Đã hạch toán thanh toán ${fmtVnd(amountVnd)} thành công.` });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối khi ghi nhận thanh toán công nợ.' });
    } finally {
      setPayingDebtId(null);
    }
  };

  // --- TAB 4: PAYROLL ENGINE ---
  const payrollRows = useMemo(() => {
    const profiles = state.employeeProfiles || [];
    const baseList =
      profiles.length > 0
        ? profiles.map((emp) => {
            const rId = String(emp.rbacRoleId || '').toLowerCase();
            return {
              id: emp.id,
              code: emp.employeeCode,
              fullName: emp.fullName,
              title: emp.jobTitle,
              department: emp.departmentName,
              baseSalary:
                rId === 'ceo'
                  ? 48_000_000
                  : rId.includes('director') || rId === 'cfo' || rId === 'coo'
                    ? 34_000_000
                    : rId.includes('manager') || rId.includes('lead')
                      ? 22_000_000
                      : 12_500_000,
            };
          })
        : COMPANY_DEMO_ACCOUNTS.slice(0, 18).map((acc, idx) => ({
            id: acc.roleId,
            code: `NV-${String(idx + 1).padStart(3, '0')}`,
            fullName: acc.fullName,
            title: acc.titleVi,
            department: acc.departmentName,
            baseSalary:
              acc.roleId === 'ceo'
                ? 48_000_000
                : acc.memberRole === 'manager'
                  ? 26_000_000
                  : 13_000_000,
          }));

    return baseList.map((row) => {
      const edit = payrollEdits[row.id] || { bonus: 1_500_000, otHours: 4 };
      const allowance = 1_200_000;
      const hourlyRate = Math.round(row.baseSalary / 208);
      const otPay = Math.round(edit.otHours * hourlyRate * 1.5);
      const gross = row.baseSalary + allowance + edit.bonus + otPay;
      const insuranceEmp = Math.round(row.baseSalary * 0.105);
      const insuranceComp = Math.round(row.baseSalary * 0.215);
      const taxable = Math.max(0, gross - insuranceEmp - 11_000_000);
      const pit = calcVietnamPit(taxable);
      const netPay = Math.max(0, gross - insuranceEmp - pit);
      return {
        ...row,
        bonus: edit.bonus,
        otHours: edit.otHours,
        allowance,
        otPay,
        gross,
        insuranceEmp,
        insuranceComp,
        pit,
        netPay,
      };
    });
  }, [state.employeeProfiles, payrollEdits]);

  const payrollTotals = useMemo(
    () => ({
      gross: payrollRows.reduce((s, r) => s + r.gross, 0),
      insuranceEmp: payrollRows.reduce((s, r) => s + r.insuranceEmp, 0),
      insuranceComp: payrollRows.reduce((s, r) => s + r.insuranceComp, 0),
      pit: payrollRows.reduce((s, r) => s + r.pit, 0),
      netPay: payrollRows.reduce((s, r) => s + r.netPay, 0),
    }),
    [payrollRows]
  );

  const handleExportPayrollCsv = () => {
    const header = [
      'Ma NV',
      'Ho va ten',
      'Chuc danh',
      'Phong ban',
      'Luong co ban',
      'Phu cap',
      'Thuong KPI',
      'Tien OT',
      'Tong Gross',
      'BHXH NLD (10.5%)',
      'Thue TNCN',
      'Thuc linh Net',
    ];
    const lines = payrollRows.map((r) =>
      [
        r.code,
        `"${r.fullName}"`,
        `"${r.title}"`,
        `"${r.department}"`,
        r.baseSalary,
        r.allowance,
        r.bonus,
        r.otPay,
        r.gross,
        r.insuranceEmp,
        r.pit,
        r.netPay,
      ].join(',')
    );
    const csv = '\uFEFF' + [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BangLuong_ROAR_${payrollMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePostPayrollJournal = async () => {
    setPostingPayroll(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/accounting/journals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: `${payrollMonth}-28`,
          description: `Hạch toán bảng lương tháng ${payrollMonth} (${payrollRows.length} nhân sự — Thực lĩnh ${fmtVnd(payrollTotals.netPay)})`,
          debitAccountCode: '642',
          creditAccountCode: '334',
          amountVnd: payrollTotals.gross,
        }),
      });
      const { data } = await safeReadApiJson<{ state?: ErpSuiteState }>(res);
      if (res.ok && data?.state) {
        onStateChange(data.state);
      }
      setFeedback({
        kind: 'ok',
        text: `Đã hạch toán bút toán lương tháng ${payrollMonth} (${fmtVnd(payrollTotals.gross)}) vào Sổ cái Kế toán.`,
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Không thể kết nối sổ cái kế toán.' });
    } finally {
      setPostingPayroll(false);
    }
  };

  // --- TAB 5: OKR HANDLERS ---
  const saveOkrs = (next: OkrObjective[]) => {
    setOkrs(next);
    try {
      window.localStorage.setItem(OKR_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  };

  const handleUpdateKrProgress = (objId: string, krId: string, nextVal: number) => {
    const next = okrs.map((obj) =>
      obj.id === objId
        ? {
            ...obj,
            keyResults: obj.keyResults.map((kr) =>
              kr.id === krId ? { ...kr, current: Math.max(0, nextVal) } : kr
            ),
          }
        : obj
    );
    saveOkrs(next);
  };

  const handleAddObjective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newObjTitle.trim() || !newKrTitle.trim()) return;
    const nextObj: OkrObjective = {
      id: `okr_${Date.now().toString(36)}`,
      department: newObjDept.trim() || 'Toàn công ty',
      owner: 'Ban Điều hành ROAR',
      quarter: 'Q2/2026',
      title: newObjTitle.trim(),
      keyResults: [
        {
          id: `kr_${Date.now().toString(36)}`,
          title: newKrTitle.trim(),
          current: 0,
          target: Math.max(1, Number(newKrTarget) || 100),
          unit: '%',
        },
      ],
    };
    saveOkrs([nextObj, ...okrs]);
    setNewObjTitle('');
    setNewKrTitle('');
    setFeedback({ kind: 'ok', text: 'Đã thêm mục tiêu OKR mới vào cây chiến lược.' });
  };

  // --- TAB 6: POS CUSTOMER DISPLAY DATA ---
  const displayOrders = useMemo(() => {
    const receipts = (state.retailReceipts || []).slice(0, 8).map((r) => ({
      code: r.code,
      customerName: r.customerName || 'Khách lẻ tại quầy',
      branchName: r.warehouseName || 'ROAR Flagship',
      createdAt: r.date || new Date().toISOString(),
      items: (r.lines || []).map((l) => ({
        name: l.productName,
        qty: l.qty,
        price: l.unitPriceVnd,
        total: l.lineTotalVnd,
      })),
      subtotal: r.subtotalVnd,
      discount: r.discountVnd || 0,
      total: r.totalVnd,
      pointsEarned: r.pointsEarned || Math.floor(r.totalVnd / 10_000),
    }));
    if (receipts.length > 0) return receipts;
    const orders = (state.salesOrders || []).slice(0, 6).map((so) => ({
      code: so.code,
      customerName: so.customerName,
      branchName: so.warehouseName || so.channel || 'ROAR COFFEE®',
      createdAt: so.createdAt || so.dueDate,
      items: (so.lines || []).map((l) => ({
        name: l.productName,
        qty: l.qty,
        price: l.unitPriceVnd,
        total: l.lineTotalVnd,
      })),
      subtotal: so.subtotalVnd,
      discount: 0,
      total: so.totalVnd,
      pointsEarned: Math.floor(so.totalVnd / 10_000),
    }));
    if (orders.length > 0) return orders;
    return [
      {
        code: 'POS-ROAR-DEMO',
        customerName: 'Khách hàng ROAR Member',
        branchName: 'ROAR Flagship — Quận 1',
        createdAt: new Date().toISOString(),
        items: [
          { name: 'ROAR Robusta Honey Đặc Sản 500g', qty: 2, price: 245_000, total: 490_000 },
          { name: 'Cold Brew Cam Sả Signature', qty: 2, price: 65_000, total: 130_000 },
        ],
        subtotal: 620_000,
        discount: 20_000,
        total: 600_000,
        pointsEarned: 60,
      },
    ];
  }, [state.retailReceipts, state.salesOrders]);

  const activeDisplayOrder = displayOrders[selectedReceiptIdx] || displayOrders[0];

  const handleTogglePosFullscreen = () => {
    const el = posDisplayRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const tabs: Array<{ id: ExecutiveProTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'ai_scanner', label: 'AI Quét Hóa Đơn', icon: FileScan },
    { id: 'inventory_forecast', label: 'Dự báo Đứt hàng', icon: Package },
    { id: 'aging_ar_ap', label: 'Tuổi nợ AR/AP', icon: Clock },
    { id: 'payroll_engine', label: 'Bảng lương & Thuế', icon: Users },
    { id: 'okr_tree', label: 'Cây OKR', icon: Target },
    { id: 'pos_customer_display', label: 'Màn hình Phụ POS', icon: Monitor },
  ];

  return (
    <div className="space-y-4">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
              Trung tâm Trí tuệ Điều hành & AI Pro
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            AI Vision bóc tách hóa đơn, dự báo tồn kho, tuổi nợ, bảng lương tự động, OKR và đồng bộ Cloud đa thiết bị.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleManualCloudSync}
            disabled={syncingCloud}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            {syncingCloud ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : cloudStatus.connected ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-slate-400" />
            )}
            <span>
              {cloudStatus.connected
                ? `Cloud Sync (Rev #${cloudStatus.revision})`
                : 'Đồng bộ Cloud'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateModule('omnichannel_tax')}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 transition-colors"
          >
            <span>Quyết toán VAT</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Horizontal Tab Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.kind === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-semibold opacity-70 hover:opacity-100"
          >
            Đóng
          </button>
        </div>
      )}

      {/* TAB 1: AI INVOICE & PAYMENT SLIP SCANNER */}
      {activeTab === 'ai_scanner' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                1. Tải ảnh Hóa đơn / Ủy nhiệm chi
              </h3>
              <select
                value={scanDocType}
                onChange={(e) => setScanDocType(e.target.value as typeof scanDocType)}
                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="auto">Tự động nhận diện</option>
                <option value="vat_invoice">Hóa đơn GTGT</option>
                <option value="payment_slip">Ủy nhiệm chi / Chuyển khoản</option>
              </select>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => handleSelectScanFile(e.target.files?.[0] || null)}
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-4 text-center hover:border-indigo-400 hover:bg-indigo-50/30 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-indigo-500 transition-colors"
            >
              {previewDataUrl && previewMimeType.startsWith('image/') ? (
                <img
                  src={previewDataUrl}
                  alt="Xem trước chứng từ"
                  className="max-h-64 rounded-lg object-contain"
                />
              ) : previewDataUrl ? (
                <div className="space-y-2">
                  <Receipt className="mx-auto h-10 w-10 text-indigo-500" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {previewFileName}
                  </p>
                  <p className="text-[11px] text-slate-500">Đã sẵn sàng bóc tách PDF bằng AI Vision</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                    <Camera className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Chọn ảnh chụp Hóa đơn VAT, Bill mua hàng hoặc Ủy nhiệm chi
                  </p>
                  <p className="text-[11px] text-slate-500">Hỗ trợ JPG, PNG, WEBP, PDF (tối đa 4.5MB)</p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Chọn tệp khác</span>
              </button>
              <button
                type="button"
                disabled={!previewDataUrl || scanning}
                onClick={handleRunAiScan}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {scanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>{scanning ? 'AI đang đọc...' : 'Bóc tách bằng AI'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                2. Kết quả bóc tách & Ghi sổ VAT Đầu vào (TK 1331)
              </h3>
              {scanForm?.confidenceScore !== undefined && (
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  Độ tin cậy: {Math.round(scanForm.confidenceScore * 100)}%
                </span>
              )}
            </div>

            {!scanForm ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-slate-100 bg-slate-50/60 p-6 text-center dark:border-slate-800 dark:bg-slate-950/40">
                <FileScan className="mb-2 h-8 w-8 text-slate-400" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Chưa có dữ liệu bóc tách
                </p>
                <p className="mt-1 max-w-md text-[11px] text-slate-500">
                  Tải ảnh hóa đơn hoặc biên lai chuyển khoản bên trái rồi bấm &ldquo;Bóc tách bằng AI&rdquo;. Kết quả sẽ tự điền chuẩn hóa đơn GTGT NĐ123 để lưu 1 chạm vào ERP.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Ký hiệu HĐ</label>
                    <input
                      value={scanForm.serialNo || ''}
                      onChange={(e) => setScanForm({ ...scanForm, serialNo: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Số hóa đơn</label>
                    <input
                      value={scanForm.invoiceNumber || ''}
                      onChange={(e) => setScanForm({ ...scanForm, invoiceNumber: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Ngày lập</label>
                    <input
                      type="date"
                      value={scanForm.invoiceDate || new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setScanForm({ ...scanForm, invoiceDate: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Nhà cung cấp / Đơn vị phát hành</label>
                    <input
                      value={scanForm.vendorName || ''}
                      onChange={(e) => setScanForm({ ...scanForm, vendorName: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Mã số thuế NCC</label>
                    <input
                      value={scanForm.vendorTaxCode || ''}
                      onChange={(e) => setScanForm({ ...scanForm, vendorTaxCode: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Tiền hàng (VND)</label>
                    <input
                      type="number"
                      value={scanForm.subtotalVnd || 0}
                      onChange={(e) =>
                        setScanForm({ ...scanForm, subtotalVnd: Number(e.target.value) || 0 })
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Thuế suất (%)</label>
                    <select
                      value={scanForm.vatRatePct ?? 8}
                      onChange={(e) =>
                        setScanForm({ ...scanForm, vatRatePct: Number(e.target.value) })
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value={0}>0%</option>
                      <option value={5}>5%</option>
                      <option value={8}>8%</option>
                      <option value={10}>10%</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Thuế VAT (VND)</label>
                    <input
                      type="number"
                      value={scanForm.vatAmountVnd || 0}
                      onChange={(e) =>
                        setScanForm({ ...scanForm, vatAmountVnd: Number(e.target.value) || 0 })
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500">Tổng cộng (VND)</label>
                    <input
                      type="number"
                      value={scanForm.totalVnd || 0}
                      onChange={(e) =>
                        setScanForm({ ...scanForm, totalVnd: Number(e.target.value) || 0 })
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>

                <div className="text-xs">
                  <label className="mb-1 block text-[11px] font-medium text-slate-500">Diễn giải nội dung</label>
                  <input
                    value={scanForm.description || ''}
                    onChange={(e) => setScanForm({ ...scanForm, description: e.target.value })}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateModule('omnichannel_tax')}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Xem sổ Quyết toán VAT
                  </button>
                  <button
                    type="button"
                    disabled={savingScan}
                    onClick={handleSaveScannedInvoice}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {savingScan ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    <span>Lưu vào Hóa đơn VAT Đầu vào</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SMART MRP SEASONAL ROAST & GREEN BEAN FORECAST */}
      {activeTab === 'inventory_forecast' && (
        <div className="space-y-4">
          {/* Seasonal & Roast Shrinkage Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-100">
                Tham số Smart MRP Xưởng Rang:
              </span>
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
                {([30, 60, 90] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setVelocityWindowDays(d)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      velocityWindowDays === d
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Tốc độ {d}N
                  </button>
                ))}
              </div>
              <select
                aria-label="Hệ số mùa vụ"
                value={seasonalFactor}
                onChange={(e) => setSeasonalFactor(Number(e.target.value))}
                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value={0.85}>Mùa thấp điểm (0.85x)</option>
                <option value={1.0}>Bình thường (1.0x)</option>
                <option value={1.25}>Cao điểm Mùa lạnh / Q4 (1.25x)</option>
                <option value={1.5}>Siêu cao điểm Tết / Lễ (1.5x)</option>
              </select>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-950">
                <span className="text-slate-500">Hao hụt rang:</span>
                <input
                  type="number"
                  min={5}
                  max={28}
                  value={roastShrinkagePct}
                  onChange={(e) => setRoastShrinkagePct(Math.max(5, Math.min(28, Number(e.target.value) || 15)))}
                  className="w-11 bg-transparent font-mono font-bold text-slate-900 dark:text-white focus:outline-none text-right"
                />
                <span className="text-slate-500">%</span>
              </label>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('mrp_qc')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] hover:underline cursor-pointer dark:text-emerald-400"
            >
              <span>Mở Xưởng Sản xuất / MO</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Tổng vốn tồn kho</div>
              <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {fmtVnd(forecastSummary.totalCapital)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">SKU sắp đứt hàng (&lt;14N)</div>
              <div className="mt-1 text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {forecastSummary.criticalCount} SKU
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Cần Rang bổ sung (21N)</div>
              <div className="mt-1 text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {forecastSummary.totalRoastKg.toLocaleString('vi-VN')} kg
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Nhân xanh cần mua ({roastShrinkagePct}% hh)</div>
              <div className="mt-1 text-lg font-bold text-[#00552B] dark:text-emerald-400 tabular-nums">
                {forecastSummary.totalGreenBeanKg.toLocaleString('vi-VN')} kg
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Ngân sách đặt bù đề xuất</div>
              <div className="mt-1 text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                {fmtVnd(forecastSummary.suggestedBuyVnd)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <TrendingDown className="h-4 w-4 text-rose-500" />
                <span>Radar Smart MRP — Dự báo Rang &amp; Mua Nhân xanh theo Mùa vụ ({seasonalFactor}x)</span>
              </div>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['all', 'Tất cả'],
                    ['critical', 'Sắp đứt hàng'],
                    ['slow', 'Tồn chậm >90 ngày'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setForecastFilter(k)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      forecastFilter === k
                        ? 'bg-slate-900 text-white dark:bg-indigo-600'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">SKU / Sản phẩm</th>
                    <th className="px-3 py-2.5 text-right">Tồn kho</th>
                    <th className="px-3 py-2.5 text-right">Tiêu thụ/ngày ({seasonalFactor}x)</th>
                    <th className="px-3 py-2.5 text-right">Đủ bán</th>
                    <th className="px-3 py-2.5 text-right">Quy đổi Nhân xanh</th>
                    <th className="px-3 py-2.5 text-right">Vốn tồn (VND)</th>
                    <th className="px-4 py-2.5 text-right">Hành động MRP (1 chạm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredForecastRows.map((row) => (
                    <tr key={row.sku} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{row.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{row.sku}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap">
                        {row.qtyOnHand.toLocaleString('vi-VN')} {row.unit}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {row.dailyRate} / ngày
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            row.daysOfCover < 7
                              ? 'text-rose-600 dark:text-rose-400'
                              : row.daysOfCover < 15
                                ? 'text-amber-600 dark:text-amber-400'
                                : row.isSlow
                                  ? 'text-indigo-600 dark:text-indigo-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {row.daysOfCover >= 999 ? '>365 ngày' : `${row.daysOfCover} ngày`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {row.suggestedGreenBeanKg > 0 ? (
                          <span className="font-semibold text-[#00552B] dark:text-emerald-400">
                            {row.suggestedGreenBeanKg} kg nhân
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium tabular-nums whitespace-nowrap">
                        {fmtVnd(row.stockValueVnd)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {row.isCritical ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleQuickCreateRoastMo(row)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-amber-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 cursor-pointer"
                            >
                              <Flame className="h-3 w-3" />
                              <span>Tạo Lệnh Rang</span>
                            </button>
                            <button
                              type="button"
                              disabled={creatingRfqSku === row.sku}
                              onClick={() => handleQuickReorderRfq(row)}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                              {creatingRfqSku === row.sku ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Plus className="h-3 w-3" />
                              )}
                              <span>Đặt PO ({row.suggestedOrderQty})</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">
                            {row.isSlow ? 'Cần xả tồn / KM' : 'Ổn định'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredForecastRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-xs text-slate-500">
                        Không có SKU nào nằm trong bộ lọc này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RECEIVABLES & PAYABLES AGING */}
      {activeTab === 'aging_ar_ap' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setAgingSide('receivable')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  agingSide === 'receivable'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Phải thu Khách hàng (AR — TK 131)
              </button>
              <button
                type="button"
                onClick={() => setAgingSide('payable')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  agingSide === 'payable'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Phải trả Nhà cung cấp (AP — TK 331)
              </button>
            </div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
              Tổng dư nợ mở: <span className="text-slate-900 dark:text-white">{fmtVnd(agingData.totals.all)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">0 – 30 ngày (Trong hạn)</div>
              <div className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {fmtVnd(agingData.totals['0_30'])}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">31 – 60 ngày (Cần nhắc nợ)</div>
              <div className="mt-1 text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {fmtVnd(agingData.totals['31_60'])}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">61 – 90 ngày (Rủi ro cao)</div>
              <div className="mt-1 text-lg font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                {fmtVnd(agingData.totals['61_90'])}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">&gt; 90 ngày (Quá hạn xấu)</div>
              <div className="mt-1 text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {fmtVnd(agingData.totals['90_plus'])}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Mã chứng từ</th>
                    <th className="px-3 py-2.5">Đối tác</th>
                    <th className="px-3 py-2.5">Hạn thanh toán</th>
                    <th className="px-3 py-2.5 text-right">Quá hạn</th>
                    <th className="px-3 py-2.5 text-right">Còn phải {agingSide === 'receivable' ? 'thu' : 'trả'}</th>
                    <th className="px-4 py-2.5 text-right">Xử lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {agingData.entries.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                        {item.code}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                        {item.partnerName}
                      </td>
                      <td className="px-3 py-2.5 text-slate-500 tabular-nums">{item.dueDate}</td>
                      <td className="px-3 py-2.5 text-right font-bold tabular-nums">
                        <span
                          className={
                            item.overdueDays > 60
                              ? 'text-rose-600 dark:text-rose-400'
                              : item.overdueDays > 30
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {item.overdueDays === 0 ? 'Trong hạn' : `+${item.overdueDays} ngày`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                        {fmtVnd(item.remainingAmountVnd)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={payingDebtId === item.id}
                          onClick={() => handleSettleDebt(item.id, item.remainingAmountVnd)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Wallet className="h-3 w-3" />
                          <span>{agingSide === 'receivable' ? 'Thu đủ' : 'Chi trả'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {agingData.entries.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-500">
                        Không có công nợ mở nào ở nhóm này — Dòng tiền sạch sẽ!
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PAYROLL ENGINE */}
      {activeTab === 'payroll_engine' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Kỳ lương:</label>
              <input
                type="month"
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
              />
              <span className="text-xs text-slate-500 tabular-nums">
                {payrollRows.length} nhân sự · Thực lĩnh: <strong className="text-slate-900 dark:text-white">{fmtVnd(payrollTotals.netPay)}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportPayrollCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Xuất CSV Bảng lương</span>
              </button>
              <button
                type="button"
                disabled={postingPayroll}
                onClick={handlePostPayrollJournal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Hạch toán Sổ cái (642/334)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Tổng Quỹ lương Gross</div>
              <div className="mt-1 text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {fmtVnd(payrollTotals.gross)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">BHXH/YT/TN (NLĐ 10.5% / DN 21.5%)</div>
              <div className="mt-1 text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {fmtVnd(payrollTotals.insuranceEmp + payrollTotals.insuranceComp)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Thuế TNCN khấu trừ (7 bậc)</div>
              <div className="mt-1 text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {fmtVnd(payrollTotals.pit)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Tổng Thực lĩnh chi trả (Net)</div>
              <div className="mt-1 text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {fmtVnd(payrollTotals.netPay)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Nhân sự</th>
                    <th className="px-3 py-2.5 text-right">Lương cơ bản</th>
                    <th className="px-3 py-2.5 text-right">Thưởng KPI (VND)</th>
                    <th className="px-3 py-2.5 text-right">Giờ OT</th>
                    <th className="px-3 py-2.5 text-right">BHXH 10.5%</th>
                    <th className="px-3 py-2.5 text-right">Thuế TNCN</th>
                    <th className="px-4 py-2.5 text-right">Thực lĩnh (Net)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payrollRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{row.fullName}</div>
                        <div className="text-[11px] text-slate-500">
                          {row.code} · {row.title}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmtVnd(row.baseSalary)}</td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          step={500000}
                          value={row.bonus}
                          onChange={(e) =>
                            setPayrollEdits((prev) => ({
                              ...prev,
                              [row.id]: {
                                bonus: Math.max(0, Number(e.target.value) || 0),
                                otHours: row.otHours,
                              },
                            }))
                          }
                          className="h-7 w-24 rounded border border-slate-200 bg-white px-2 text-right text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={row.otHours}
                          onChange={(e) =>
                            setPayrollEdits((prev) => ({
                              ...prev,
                              [row.id]: {
                                bonus: row.bonus,
                                otHours: Math.max(0, Number(e.target.value) || 0),
                              },
                            }))
                          }
                          className="h-7 w-14 rounded border border-slate-200 bg-white px-1.5 text-right text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                        />
                      </td>
                      <td className="px-3 py-2 text-right text-amber-700 dark:text-amber-400 tabular-nums">
                        -{fmtVnd(row.insuranceEmp)}
                      </td>
                      <td className="px-3 py-2 text-right text-rose-600 dark:text-rose-400 tabular-nums">
                        -{fmtVnd(row.pit)}
                      </td>
                      <td className="px-4 py-2 text-right font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {fmtVnd(row.netPay)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: OKR GOAL TREE */}
      {activeTab === 'okr_tree' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-3">
            {okrs.map((obj) => {
              const avgPct =
                obj.keyResults.length === 0
                  ? 0
                  : Math.round(
                      obj.keyResults.reduce(
                        (s, kr) => s + Math.min(100, (kr.current / Math.max(1, kr.target)) * 100),
                        0
                      ) / obj.keyResults.length
                    );
              return (
                <div
                  key={obj.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                        {obj.department} · {obj.quarter} · {obj.owner}
                      </div>
                      <h4 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        {obj.title}
                      </h4>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-lg font-extrabold text-slate-900 dark:text-white">
                        {avgPct}%
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {obj.keyResults.map((kr) => {
                      const pct = Math.min(100, Math.round((kr.current / Math.max(1, kr.target)) * 100));
                      return (
                        <div
                          key={kr.id}
                          className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-800 dark:text-slate-200">{kr.title}</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                              {kr.current.toLocaleString('vi-VN')} / {kr.target.toLocaleString('vi-VN')} {kr.unit} ({pct}%)
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={kr.target}
                            value={Math.min(kr.target, kr.current)}
                            onChange={(e) => handleUpdateKrProgress(obj.id, kr.id, Number(e.target.value))}
                            className="mt-2 h-1.5 w-full cursor-pointer accent-indigo-600"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleAddObjective}
            className="lg:col-span-4 h-fit rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Thêm Mục tiêu OKR mới</h3>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Phòng ban</label>
                <input
                  value={newObjDept}
                  onChange={(e) => setNewObjDept(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Mục tiêu (Objective)</label>
                <input
                  required
                  placeholder="VD: Chuẩn hóa chất lượng rang xay mẻ xuất khẩu"
                  value={newObjTitle}
                  onChange={(e) => setNewObjTitle(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Kết quả then chốt (Key Result)</label>
                <input
                  required
                  placeholder="VD: Đạt tỷ lệ mẻ rang chuẩn QC 99%"
                  value={newKrTitle}
                  onChange={(e) => setNewKrTitle(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-500">Chỉ tiêu đích</label>
                <input
                  type="number"
                  min={1}
                  value={newKrTarget}
                  onChange={(e) => setNewKrTarget(Number(e.target.value) || 100)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Lưu Mục tiêu OKR</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 6: POS CUSTOMER FACING DISPLAY */}
      {activeTab === 'pos_customer_display' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Đơn đang chiếu tại quầy:</span>
              <select
                value={selectedReceiptIdx}
                onChange={(e) => setSelectedReceiptIdx(Number(e.target.value))}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
              >
                {displayOrders.map((ord, idx) => (
                  <option key={ord.code} value={idx}>
                    {ord.code} — {ord.customerName} ({fmtVnd(ord.total)})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleTogglePosFullscreen}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Mở Toàn Màn Hình Phụ Quầy POS</span>
            </button>
          </div>

          <div
            ref={posDisplayRef}
            className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-950 p-6 text-white lg:grid-cols-12"
          >
            <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <div className="text-xs font-bold tracking-widest uppercase text-amber-400">
                      ROAR COFFEE® · CUSTOMER DISPLAY
                    </div>
                    <div className="mt-0.5 text-lg font-bold">
                      Xin chào, {activeDisplayOrder.customerName}
                    </div>
                  </div>
                  <div className="text-right text-xs text-slate-400 tabular-nums">
                    <div>Mã đơn: {activeDisplayOrder.code}</div>
                    <div>{activeDisplayOrder.branchName}</div>
                  </div>
                </div>

                <div className="mt-4 divide-y divide-slate-800/80">
                  {activeDisplayOrder.items.map((item, i) => (
                    <div key={`${item.name}-${i}`} className="flex items-center justify-between py-2.5 text-sm">
                      <div>
                        <span className="font-semibold text-white">{item.name}</span>
                        <span className="ml-2 text-xs text-slate-400 tabular-nums">
                          × {item.qty} ({fmtVnd(item.price)})
                        </span>
                      </div>
                      <span className="font-bold text-amber-300 tabular-nums">{fmtVnd(item.total)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-slate-900 p-4 space-y-1.5 border border-slate-800">
                <div className="flex justify-between text-xs text-slate-400 tabular-nums">
                  <span>Tạm tính</span>
                  <span>{fmtVnd(activeDisplayOrder.subtotal)}</span>
                </div>
                {activeDisplayOrder.discount > 0 && (
                  <div className="flex justify-between text-xs text-emerald-400 tabular-nums">
                    <span>Ưu đãi thành viên</span>
                    <span>-{fmtVnd(activeDisplayOrder.discount)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between border-t border-slate-800 pt-2">
                  <span className="text-sm font-bold uppercase tracking-wide text-slate-200">
                    Tổng thanh toán
                  </span>
                  <span className="text-3xl font-black text-amber-400 tabular-nums">
                    {fmtVnd(activeDisplayOrder.total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900/90 p-5 text-center space-y-3">
              <div className="flex h-36 w-36 items-center justify-center rounded-xl bg-white p-3 text-slate-900">
                <QrCode className="h-28 w-28" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">Quét VietQR thanh toán tức thì</div>
                <div className="mt-1 text-xs text-slate-400">
                  ROAR COFFEE VIỆT NAM · Nội dung: <span className="font-mono text-amber-300">{activeDisplayOrder.code}</span>
                </div>
              </div>
              <div className="w-full rounded-lg border border-emerald-800/60 bg-emerald-950/50 px-3 py-2 text-xs text-emerald-300 tabular-nums">
                Tích lũy ngay <strong>+{activeDisplayOrder.pointsEarned} điểm ROAR Rewards</strong> cho đơn hàng này
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
