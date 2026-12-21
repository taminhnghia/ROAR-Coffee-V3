import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  AlertTriangle,
  ArrowRightLeft,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileSpreadsheet,
  Flame,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Sliders,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type {
  ErpBankReconLine,
  ErpCashTransaction,
  ErpDebtEntry,
  ErpJournalEntry,
  ErpSalesOrder,
  ErpStockLot,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { buildDynamicVietQrUrl, getRoarBankConfig } from '../../../lib/vietqr';

type ProOpsTab =
  | 'web_sync'
  | 'roast_costing'
  | 'cycle_count'
  | 'cashflow_vietqr'
  | 'bank_lock_audit';

interface ErpRoasteryAndTreasuryProPanelProps {
  state: ErpSuiteState;
  onStateChange: (updater: (prev: ErpSuiteState) => ErpSuiteState) => void;
  onNavigateModule?: (mod: ErpSubModuleId) => void;
}

interface PendingWebOrder {
  code: string;
  customerName: string;
  channel: string;
  sku: string;
  productName: string;
  qtyBags: number;
  totalVnd: number;
  createdAt: string;
  synced: boolean;
}

interface GreenBlendLot {
  id: string;
  origin: string;
  kg: number;
  costPerKgVnd: number;
}

interface RoastBatchRow {
  batch_code: string;
  roast_date: string;
  roast_profile: string;
  agtron_score: number;
  green_weight_kg: number;
  roasted_weight_kg: number;
  shrinkage_pct: number;
  unit_cogs_per_kg: number;
  created_by: string;
}

interface PeriodLockRow {
  period_ym: string;
  locked: number;
  locked_by: string;
  note: string;
  updated_at: string;
}

interface DiffAuditRow {
  id?: number;
  module_name: string;
  record_code: string;
  field_name: string;
  old_value: string;
  new_value: string;
  actor_name: string;
  created_at: string;
}

interface BankStatementLine {
  id: string;
  date: string;
  description: string;
  amountVnd: number;
  sourceChannel?: ErpBankReconLine['sourceChannel'];
  matchedDebtId?: string;
  matchedSoId?: string;
  matchedCode?: string;
  matchedCustomer?: string;
  matchConfidence?: 'exact_code' | 'exact_amount' | 'none';
  reconciled: boolean;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')}đ`;

const DEFAULT_WEB_ORDERS: PendingWebOrder[] = [
  {
    code: 'WEB-260418-01',
    customerName: 'Nguyễn Minh Quân (Online)',
    channel: 'roarcoffee.vn',
    sku: 'ROAR-ARB-CD-500',
    productName: 'Arabica Cầu Đất Washed 500g',
    qtyBags: 4,
    totalVnd: 1120000,
    createdAt: new Date().toISOString().slice(0, 10),
    synced: false,
  },
  {
    code: 'WEB-260418-02',
    customerName: 'Quán Cà Phê Mộc Q3 (B2B)',
    channel: 'B2B Portal',
    sku: 'ROAR-ESP-7030-1KG',
    productName: 'ROAR Espresso House Blend 1kg',
    qtyBags: 10,
    totalVnd: 2650000,
    createdAt: new Date().toISOString().slice(0, 10),
    synced: false,
  },
  {
    code: 'WEB-260418-03',
    customerName: 'Trần Thanh Hà (Zalo Mini)',
    channel: 'POS / Zalo',
    sku: 'ROAR-ROB-HNY-500',
    productName: 'Robusta Honey Đắk Lắk 500g',
    qtyBags: 6,
    totalVnd: 1080000,
    createdAt: new Date().toISOString().slice(0, 10),
    synced: false,
  },
];

export const ErpRoasteryAndTreasuryProPanel: React.FC<ErpRoasteryAndTreasuryProPanelProps> = ({
  state,
  onStateChange,
}) => {
  const [activeTab, setActiveTab] = useState<ProOpsTab>('web_sync');
  const [statusNotice, setStatusNotice] = useState<string>('');

  // Tab 1: Web <-> ERP 2-way Sync
  const [webOrders, setWebOrders] = useState<PendingWebOrder[]>(DEFAULT_WEB_ORDERS);
  const [loadingWebOrders, setLoadingWebOrders] = useState(false);

  // Tab 2: Roast Batch Costing & Shrinkage
  const [batchCode, setBatchCode] = useState(`ROAR-B${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-01`);
  const [roastDate, setRoastDate] = useState(new Date().toISOString().slice(0, 10));
  const [roastProfile, setRoastProfile] = useState('Full City Medium (Espresso & Phin)');
  const [agtronScore, setAgtronScore] = useState(56);
  const [blendLots, setBlendLots] = useState<GreenBlendLot[]>([
    { id: 'g1', origin: 'Robusta Honey Đắk Lắk S18', kg: 35, costPerKgVnd: 132000 },
    { id: 'g2', origin: 'Arabica Cầu Đất Washed S16', kg: 15, costPerKgVnd: 198000 },
  ]);
  const [roastedOutputKg, setRoastedOutputKg] = useState<number>(42.4);
  const [overheadVnd, setOverheadVnd] = useState<number>(680000);
  const [roastHistory, setRoastHistory] = useState<RoastBatchRow[]>([]);

  // Tab 3: Barcode / QR Cycle Count
  const [scanInput, setScanInput] = useState('');
  const [countedMap, setCountedMap] = useState<Record<string, number>>({});
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  // Tab 4: Cashflow 30-60-90 What-If + B2B VietQR
  const [greenPriceDeltaPct, setGreenPriceDeltaPct] = useState<number>(10);
  const [arDelayDays, setArDelayDays] = useState<number>(15);
  const [capexVnd, setCapexVnd] = useState<number>(0);
  const [selectedVietQrDebt, setSelectedVietQrDebt] = useState<ErpDebtEntry | null>(null);

  // Tab 5: Bank Statement Excel + SMS/VietQR Webhook Reconciliation + Period Lock + Diff Audit
  const [bankLines, setBankLines] = useState<BankStatementLine[]>([]);
  const [smsWebhookText, setSmsWebhookText] = useState<string>('');
  const [periodLocks, setPeriodLocks] = useState<PeriodLockRow[]>([
    {
      period_ym: new Date(Date.now() - 32 * 86400000).toISOString().slice(0, 7),
      locked: 1,
      locked_by: 'Kế toán trưởng',
      note: 'Đã quyết toán thuế GTGT & khóa sổ tháng trước',
      updated_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
    },
  ]);
  const [newPeriodYm, setNewPeriodYm] = useState(new Date().toISOString().slice(0, 7));
  const [lockNote, setLockNote] = useState('Khóa sổ định kỳ cuối tháng');
  const [diffAudit, setDiffAudit] = useState<DiffAuditRow[]>([
    {
      module_name: 'ERP Pro',
      record_code: 'SYS-INIT',
      field_name: 'period_lock',
      old_value: 'Đang mở',
      new_value: 'Bật kiểm soát khóa kỳ',
      actor_name: 'Hệ thống ROAR',
      created_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
    },
  ]);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice((cur) => (cur === msg ? '' : cur)), 5500);
  };

  const appendDiffAudit = useCallback(
    (moduleName: string, recordCode: string, fieldName: string, oldValue: string, newValue: string) => {
      const row: DiffAuditRow = {
        module_name: moduleName,
        record_code: recordCode,
        field_name: fieldName,
        old_value: oldValue,
        new_value: newValue,
        actor_name: 'Admin ROAR ERP',
        created_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      setDiffAudit((prev) => [row, ...prev].slice(0, 80));
      void memberAuthFetch('/api/erp-pro/audit-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moduleName, recordCode, fieldName, oldValue, newValue }),
      }).catch(() => {});
    },
    []
  );

  // Load persisted ERP Pro state + live storefront orders
  const fetchLiveErpPro = useCallback(async () => {
    setLoadingWebOrders(true);
    try {
      const [proRes, ordersRes] = await Promise.allSettled([
        memberAuthFetch('/api/erp-pro/state'),
        memberAuthFetch('/api/admin/orders'),
      ]);
      if (proRes.status === 'fulfilled' && proRes.value.ok) {
        const d = await proRes.value.json();
        if (Array.isArray(d.batches) && d.batches.length > 0) setRoastHistory(d.batches);
        if (Array.isArray(d.periodLocks) && d.periodLocks.length > 0) setPeriodLocks(d.periodLocks);
        if (Array.isArray(d.diffAudit) && d.diffAudit.length > 0) setDiffAudit(d.diffAudit);
      }
      if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) {
        const od = await ordersRes.value.json();
        const rows = Array.isArray(od) ? od : Array.isArray(od.orders) ? od.orders : [];
        if (rows.length > 0) {
          const existingCodes = new Set((state.salesOrders || []).map((s) => s.code));
          const mapped: PendingWebOrder[] = rows.slice(0, 15).map((r: Record<string, unknown>, idx: number) => {
            const code = String(r.order_code || r.code || `WEB-${r.id || idx + 1}`);
            return {
              code,
              customerName: String(r.customer_name || r.customerName || 'Khách Web ROAR'),
              channel: String(r.channel || 'roarcoffee.vn'),
              sku: String(r.sku || 'ROAR-BLEND-500'),
              productName: String(r.items_summary || r.product_name || 'Cà phê hạt rang mộc ROAR'),
              qtyBags: Math.max(1, Number(r.total_qty || r.qty || 2)),
              totalVnd: Math.max(0, Number(r.total_amount || r.total_vnd || r.total || 450000)),
              createdAt: String(r.created_at || new Date().toISOString()).slice(0, 10),
              synced: existingCodes.has(code),
            };
          });
          setWebOrders(mapped);
        }
      }
    } catch {
      // keep local defaults
    } finally {
      setLoadingWebOrders(false);
    }
  }, [state.salesOrders]);

  useEffect(() => {
    void fetchLiveErpPro();
  }, [fetchLiveErpPro]);

  // Check if current posting month is locked
  const lockedMonthSet = useMemo(
    () => new Set(periodLocks.filter((p) => p.locked === 1).map((p) => p.period_ym)),
    [periodLocks]
  );

  // ==================== TAB 1 HANDLER: SYNC WEB ORDER -> ERP SO + FEFO BOM DEDUCTION ====================
  const handleSyncWebOrderToErp = (order: PendingWebOrder) => {
    const ym = order.createdAt.slice(0, 7);
    if (lockedMonthSet.has(ym)) {
      notify(`Kỳ kế toán ${ym} đang bị KHÓA SỔ. Vui lòng mở khóa tại Tab 5 trước khi hạch toán.`);
      return;
    }

    const beanKgNeeded = Number((order.qtyBags * 0.5).toFixed(2));
    onStateChange((prev) => {
      const existing = (prev.salesOrders || []).some((so) => so.code === order.code);
      if (existing) return prev;

      const newSo: ErpSalesOrder = {
        id: `so-web-${Date.now()}`,
        code: order.code,
        customerName: order.customerName,
        customerPhone: '0904313192',
        channel: order.channel.toLowerCase().includes('b2b') ? 'fnb_b2b' : 'retail_store',
        salesRep: 'Web Auto-Sync',
        warehouseId: prev.warehouses?.[0]?.id || 'wh-main',
        warehouseName: prev.warehouses?.[0]?.name || 'Kho Tổng ROAR',
        paymentTerms: 'immediate',
        dueDate: order.createdAt,
        lines: [
          {
            id: `ln-${Date.now()}`,
            sku: order.sku,
            productName: order.productName,
            qty: order.qtyBags,
            bonusQty: 0,
            unit: 'Túi',
            unitPriceVnd: Math.round(order.totalVnd / Math.max(1, order.qtyBags)),
            discountPct: 0,
            lineTotalVnd: order.totalVnd,
          },
        ],
        subtotalVnd: order.totalVnd,
        discountVnd: 0,
        vatRatePct: 0,
        taxVnd: 0,
        totalVnd: order.totalVnd,
        status: 'delivered',
        deliveryStatus: 'delivered',
        paymentStatus: 'paid',
        createdAt: new Date().toISOString(),
      };

      // Deduct earliest-expiry stock lot (FEFO)
      let remainingToDeduct = order.qtyBags;
      const sortedLots = [...(prev.stockLots || [])].sort((a, b) =>
        String(a.expiryDate || '9999').localeCompare(String(b.expiryDate || '9999'))
      );
      const updatedLots = sortedLots.map((lot) => {
        if (remainingToDeduct <= 0 || lot.qtyOnHand <= 0) return lot;
        const deduct = Math.min(lot.qtyOnHand, remainingToDeduct);
        remainingToDeduct -= deduct;
        return { ...lot, qtyOnHand: Math.max(0, lot.qtyOnHand - deduct) };
      });

      const jEntry: ErpJournalEntry = {
        id: `je-sync-${Date.now()}`,
        code: `BT-WEB-${Date.now().toString().slice(-5)}`,
        date: order.createdAt,
        reference: order.code,
        source: 'sales',
        description: `Đồng bộ đơn Web ${order.code} (${order.qtyBags} túi · BOM ${beanKgNeeded}kg hạt + ${order.qtyBags} túi van 1 chiều)`,
        lines: [
          { accountCode: '1121', accountName: 'Tiền gửi ngân hàng / VietQR', debitVnd: order.totalVnd, creditVnd: 0 },
          { accountCode: '5111', accountName: 'Doanh thu bán hàng', debitVnd: 0, creditVnd: order.totalVnd },
        ],
        totalVnd: order.totalVnd,
        createdBy: 'Web-ERP Auto Sync',
        createdAt: new Date().toISOString(),
      };

      return {
        ...prev,
        salesOrders: [newSo, ...(prev.salesOrders || [])],
        stockLots: updatedLots,
        journalEntries: [jEntry, ...(prev.journalEntries || [])],
      };
    });

    setWebOrders((prev) => prev.map((w) => (w.code === order.code ? { ...w, synced: true } : w)));
    appendDiffAudit('Đồng Bộ Web↔ERP', order.code, 'sales_order_sync', 'Chờ đồng bộ', `Đã ghi SO + Trừ FEFO ${order.qtyBags} túi`);
    notify(`Đã đồng bộ ${order.code} vào ERP, trừ tồn kho FEFO và ghi sổ Nợ 1121 / Có 5111!`);
  };

  // ==================== TAB 2: ROASTERY BATCH COSTING & SHRINKAGE ====================
  const totalGreenKg = useMemo(() => blendLots.reduce((s, l) => s + Math.max(0, Number(l.kg || 0)), 0), [blendLots]);
  const totalGreenCostVnd = useMemo(
    () => blendLots.reduce((s, l) => s + Math.max(0, Number(l.kg || 0)) * Math.max(0, Number(l.costPerKgVnd || 0)), 0),
    [blendLots]
  );
  const shrinkagePct = totalGreenKg > 0 ? Number((((totalGreenKg - roastedOutputKg) / totalGreenKg) * 100).toFixed(2)) : 0;
  const totalBatchCostVnd = totalGreenCostVnd + Math.max(0, overheadVnd);
  const unitCogsPerKg = roastedOutputKg > 0 ? Math.round(totalBatchCostVnd / roastedOutputKg) : 0;

  const handleCommitRoastBatch = async () => {
    const ym = roastDate.slice(0, 7);
    if (lockedMonthSet.has(ym)) {
      notify(`Kỳ ${ym} đang khóa sổ — không thể nhập mẻ rang vào kỳ này.`);
      return;
    }
    if (totalGreenKg <= 0 || roastedOutputKg <= 0) {
      notify('Vui lòng nhập trọng lượng cà phê nhân và thành phẩm > 0.');
      return;
    }

    const newLot: ErpStockLot = {
      id: `lot-roast-${Date.now()}`,
      warehouseId: state.warehouses?.[0]?.id || 'wh-main',
      warehouseName: state.warehouses?.[0]?.name || 'Kho Xưởng Rang ROAR',
      sku: `ROAST-${batchCode}`,
      productName: `${roastProfile} (Agtron ${agtronScore})`,
      category: 'fmcg_dry',
      lotNumber: batchCode,
      mfgDate: roastDate,
      expiryDate: new Date(new Date(roastDate).getTime() + 180 * 86400000).toISOString().slice(0, 10),
      nearExpiryDays: 30,
      openingQty: Number(roastedOutputKg.toFixed(2)),
      qtyOnHand: Number(roastedOutputKg.toFixed(2)),
      unit: 'kg',
      unitCostVnd: unitCogsPerKg,
      minStockQty: 15,
      sourceRef: batchCode,
      updatedAt: new Date().toISOString(),
    };

    const jEntry: ErpJournalEntry = {
      id: `je-roast-${Date.now()}`,
      code: `BT-RANG-${Date.now().toString().slice(-4)}`,
      date: roastDate,
      reference: batchCode,
      source: 'manufacturing',
      description: `Nhập kho mẻ rang ${batchCode}: ${totalGreenKg}kg nhân → ${roastedOutputKg}kg rang (Hao hụt ${shrinkagePct}%)`,
      lines: [
        { accountCode: '1551', accountName: 'Thành phẩm cà phê rang mộc', debitVnd: totalBatchCostVnd, creditVnd: 0 },
        { accountCode: '1521', accountName: 'Nguyên vật liệu cà phê nhân xanh', debitVnd: 0, creditVnd: totalGreenCostVnd },
        { accountCode: '627', accountName: 'Chi phí gas, điện, nhân công rang', debitVnd: 0, creditVnd: overheadVnd },
      ],
      totalVnd: totalBatchCostVnd,
      createdBy: 'Trưởng Xưởng Rang',
      createdAt: new Date().toISOString(),
    };

    onStateChange((prev) => ({
      ...prev,
      stockLots: [newLot, ...(prev.stockLots || [])],
      journalEntries: [jEntry, ...(prev.journalEntries || [])],
    }));

    const nextRow: RoastBatchRow = {
      batch_code: batchCode,
      roast_date: roastDate,
      roast_profile: roastProfile,
      agtron_score: agtronScore,
      green_weight_kg: totalGreenKg,
      roasted_weight_kg: roastedOutputKg,
      shrinkage_pct: shrinkagePct,
      unit_cogs_per_kg: unitCogsPerKg,
      created_by: 'Roaster ERP',
    };
    setRoastHistory((prev) => [nextRow, ...prev.filter((b) => b.batch_code !== batchCode)]);

    try {
      await memberAuthFetch('/api/erp-pro/roast-batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchCode,
          roastDate,
          roastProfile,
          agtronScore,
          greenWeightKg: totalGreenKg,
          roastedWeightKg: roastedOutputKg,
          greenCostVnd: totalGreenCostVnd,
          overheadVnd,
          blendLots,
        }),
      });
    } catch {
      // local ERP state already saved
    }

    appendDiffAudit('Xưởng Rang', batchCode, 'unit_cogs_per_kg', '—', `${fmtVnd(unitCogsPerKg)}/kg (Hao hụt ${shrinkagePct}%)`);
    notify(`Đã chốt mẻ rang ${batchCode}: Giá vốn ${fmtVnd(unitCogsPerKg)}/kg · Đã nhập kho WMS & Sổ cái!`);
    setBatchCode(`ROAR-B${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${String(roastHistory.length + 2).padStart(2, '0')}`);
  };

  // ==================== TAB 3: LIVE BARCODE / QR CYCLE COUNT ====================
  const lots = state.stockLots || [];

  const handleScanBarcode = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = scanInput.trim().toLowerCase();
    if (!raw) return;
    const match = lots.find(
      (l) => l.sku.toLowerCase() === raw || l.lotNumber.toLowerCase() === raw || l.productName.toLowerCase().includes(raw)
    );
    if (!match) {
      notify(`Không tìm thấy mã SKU/Lô "${scanInput.trim()}" trong kho WMS.`);
      setScanInput('');
      return;
    }
    setCountedMap((prev) => ({
      ...prev,
      [match.id]: (prev[match.id] ?? 0) + 1,
    }));
    notify(`+1 quét mã thành công: ${match.productName} (Lô ${match.lotNumber})`);
    setScanInput('');
    scanInputRef.current?.focus();
  };

  const cycleSummary = useMemo(() => {
    let varianceQty = 0;
    let varianceVnd = 0;
    let expiringCount = 0;
    const nowMs = Date.now();
    const rows = lots.map((lot) => {
      const physical = countedMap[lot.id] !== undefined ? countedMap[lot.id] : lot.qtyOnHand;
      const diff = Number((physical - lot.qtyOnHand).toFixed(2));
      const diffVnd = Math.round(diff * (lot.unitCostVnd || 0));
      const daysLeft = lot.expiryDate
        ? Math.ceil((new Date(lot.expiryDate).getTime() - nowMs) / 86400000)
        : 180;
      if (daysLeft <= 30) expiringCount++;
      varianceQty += diff;
      varianceVnd += diffVnd;
      return { lot, physical, diff, diffVnd, daysLeft };
    });
    return { rows, varianceQty, varianceVnd, expiringCount };
  }, [countedMap, lots]);

  const handlePostCycleAdjustment = () => {
    const changed = cycleSummary.rows.filter((r) => r.diff !== 0);
    if (changed.length === 0) {
      notify('Chưa có chênh lệch kiểm kê nào để điều chỉnh.');
      return;
    }
    const ym = new Date().toISOString().slice(0, 7);
    if (lockedMonthSet.has(ym)) {
      notify(`Kỳ ${ym} đang khóa sổ — không thể ghi phiếu điều chỉnh kiểm kê.`);
      return;
    }

    onStateChange((prev) => {
      const nextLots = (prev.stockLots || []).map((l) =>
        countedMap[l.id] !== undefined ? { ...l, qtyOnHand: countedMap[l.id] } : l
      );
      const absVnd = Math.abs(cycleSummary.varianceVnd);
      const isShortage = cycleSummary.varianceVnd < 0;
      const adjEntry: ErpJournalEntry = {
        id: `je-kk-${Date.now()}`,
        code: `BT-KK-${Date.now().toString().slice(-4)}`,
        date: new Date().toISOString().slice(0, 10),
        reference: `KK-${Date.now().toString().slice(-5)}`,
        source: 'manual',
        description: `Điều chỉnh kiểm kê kho (${changed.length} lô, chênh lệch ${cycleSummary.varianceQty} đv)`,
        lines: isShortage
          ? [
              { accountCode: '1381', accountName: 'Tài sản thiếu chờ xử lý', debitVnd: absVnd, creditVnd: 0 },
              { accountCode: '1561', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: absVnd },
            ]
          : [
              { accountCode: '1561', accountName: 'Hàng hóa tồn kho', debitVnd: absVnd, creditVnd: 0 },
              { accountCode: '3381', accountName: 'Tài sản thừa chờ xử lý', debitVnd: 0, creditVnd: absVnd },
            ],
        totalVnd: absVnd,
        createdBy: 'Thủ Kho WMS',
        createdAt: new Date().toISOString(),
      };
      return {
        ...prev,
        stockLots: nextLots,
        journalEntries: absVnd > 0 ? [adjEntry, ...(prev.journalEntries || [])] : prev.journalEntries,
      };
    });

    changed.forEach((c) => {
      appendDiffAudit('Kiểm Kê WMS', c.lot.lotNumber, 'qtyOnHand', String(c.lot.qtyOnHand), String(c.physical));
    });
    setCountedMap({});
    notify(`Đã chốt kiểm kê ${changed.length} lô hàng & hạch toán chênh lệch ${fmtVnd(cycleSummary.varianceVnd)}!`);
  };

  // ==================== TAB 4: CASHFLOW 30-60-90 WHAT-IF + VIETQR DEBT COLLECTION ====================
  const cashflowSim = useMemo(() => {
    const currentCash =
      (state.cashVaults || []).reduce((s, v) => s + (v.currentBalanceVnd || 0), 0) || 185000000;
    const openReceivables = (state.debtEntries || [])
      .filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0)
      .reduce((s, d) => s + d.remainingAmountVnd, 0);
    const openPayables = (state.debtEntries || [])
      .filter((d) => d.type === 'payable' && d.remainingAmountVnd > 0)
      .reduce((s, d) => s + d.remainingAmountVnd, 0);

    const monthlyRevBase = Math.max(
      140000000,
      (state.salesOrders || []).reduce((s, o) => s + (o.totalVnd || 0), 0)
    );
    const monthlyCogsBase = monthlyRevBase * 0.56 * (1 + greenPriceDeltaPct / 100);
    const monthlyOpex = 48000000;
    const arCollectRatio30 = Math.max(0.25, 1 - arDelayDays / 45);

    const day30 = Math.round(
      currentCash + monthlyRevBase * arCollectRatio30 + openReceivables * 0.5 - monthlyCogsBase - monthlyOpex - openPayables * 0.5 - capexVnd
    );
    const day60 = Math.round(day30 + monthlyRevBase * Math.min(1, arCollectRatio30 + 0.15) - monthlyCogsBase - monthlyOpex);
    const day90 = Math.round(day60 + monthlyRevBase - monthlyCogsBase - monthlyOpex);

    return { currentCash, openReceivables, openPayables, day30, day60, day90 };
  }, [arDelayDays, capexVnd, greenPriceDeltaPct, state.cashVaults, state.debtEntries, state.salesOrders]);

  const openArDebts = useMemo(() => {
    const real = (state.debtEntries || []).filter((d) => d.type === 'receivable' && d.remainingAmountVnd > 0);
    if (real.length > 0) return real;
    return [
      {
        id: 'demo-ar-1',
        code: 'CN-B2B-2601',
        type: 'receivable',
        accountCode: '131',
        partnerName: 'Chuỗi Cafe Sáng Tạo Q1 (B2B)',
        sourceDocCode: 'SO-2026-019',
        sourceModule: 'sales_fmcg',
        issueDate: new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10),
        totalAmountVnd: 18500000,
        paidAmountVnd: 6000000,
        remainingAmountVnd: 12500000,
        dueDate: new Date(Date.now() - 5 * 86400000).toISOString().slice(0, 10),
        status: 'overdue',
        payments: [],
        createdAt: new Date().toISOString(),
      },
      {
        id: 'demo-ar-2',
        code: 'CN-B2B-2602',
        type: 'receivable',
        accountCode: '131',
        partnerName: 'Đại Lý Rang Xay Miền Trung',
        sourceDocCode: 'SO-2026-024',
        sourceModule: 'sales_fmcg',
        issueDate: new Date(Date.now() - 10 * 86400000).toISOString().slice(0, 10),
        totalAmountVnd: 24800000,
        paidAmountVnd: 0,
        remainingAmountVnd: 24800000,
        dueDate: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10),
        status: 'open',
        payments: [],
        createdAt: new Date().toISOString(),
      },
    ] as ErpDebtEntry[];
  }, [state.debtEntries]);

  const bankCfg = useMemo(() => getRoarBankConfig(), []);

  // ==================== TAB 5: BANK EXCEL & SMS/VIETQR AUTO-RECONCILIATION + PERIOD LOCK ====================
  const matchBankRowsToDebts = useCallback(
    (
      rows: Array<{
        date: string;
        description: string;
        amountVnd: number;
        sourceChannel?: ErpBankReconLine['sourceChannel'];
      }>
    ): BankStatementLine[] => {
      const unpaidSos = (state.salesOrders || []).filter(
        (so) => so.status !== 'cancelled' && so.paymentStatus !== 'paid'
      );
      return rows.map((row, idx) => {
        const upperDesc = row.description.toUpperCase();
        const foundDebtByCode = openArDebts.find(
          (d) =>
            (d.code && upperDesc.includes(d.code.toUpperCase())) ||
            (d.sourceDocCode && upperDesc.includes(d.sourceDocCode.toUpperCase()))
        );
        const foundDebtByAmt = !foundDebtByCode
          ? openArDebts.find((d) => Math.abs(d.remainingAmountVnd - row.amountVnd) <= 1000)
          : undefined;
        const foundDebt = foundDebtByCode || foundDebtByAmt;

        const foundSo =
          !foundDebt
            ? unpaidSos.find(
                (so) =>
                  upperDesc.includes(so.code.toUpperCase()) ||
                  (so.customerPhone && upperDesc.includes(so.customerPhone.replace(/\D/g, ''))) ||
                  Math.abs((so.totalVnd || 0) - row.amountVnd) <= 1000
              )
            : unpaidSos.find((so) => so.code === foundDebt.sourceDocCode);

        const inferredChannel: ErpBankReconLine['sourceChannel'] =
          row.sourceChannel ||
          (upperDesc.includes('VIETQR') || upperDesc.includes('QR')
            ? 'vietqr'
            : upperDesc.includes('TCB') || upperDesc.includes('TECHCOM')
              ? 'bank_tcb'
              : 'bank_vcb');

        return {
          id: `bk-${Date.now()}-${idx}`,
          date: row.date,
          description: row.description,
          amountVnd: row.amountVnd,
          sourceChannel: inferredChannel,
          matchedDebtId: foundDebt?.id,
          matchedSoId: foundSo?.id,
          matchedCode: foundDebt?.sourceDocCode || foundDebt?.code || foundSo?.code,
          matchedCustomer: foundDebt?.partnerName || foundSo?.customerName,
          matchConfidence: foundDebtByCode || (foundSo && upperDesc.includes(foundSo.code.toUpperCase()))
            ? 'exact_code'
            : foundDebt || foundSo
              ? 'exact_amount'
              : 'none',
          reconciled: false,
        };
      });
    },
    [openArDebts, state.salesOrders]
  );

  const handleParseSmsWebhook = () => {
    const rawLines = smsWebhookText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 5);
    if (rawLines.length === 0) {
      notify('Vui lòng dán ít nhất 1 dòng tin nhắn SMS / Biến động số dư VietQR.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const parsed: Array<{ date: string; description: string; amountVnd: number; sourceChannel?: ErpBankReconLine['sourceChannel'] }> = [];
    for (const line of rawLines) {
      // Match +12,500,000 or +12.500.000 or 12,500,000 VND
      const amtMatch =
        line.match(/\+\s*([0-9][0-9.,]{3,})/) ||
        line.match(/([0-9][0-9.,]{3,})\s*(?:VND|VNĐ|Đ|D)\b/i);
      const amountVnd = amtMatch ? Number(amtMatch[1].replace(/[.,]/g, '')) : 0;
      const dateMatch = line.match(/(\d{4}-\d{2}-\d{2})/) || line.match(/(\d{2})\/(\d{2})\/(\d{4})/);
      const date = dateMatch
        ? dateMatch[1].length === 10
          ? dateMatch[1]
          : `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}`
        : today;
      if (amountVnd > 0) {
        parsed.push({ date, description: line, amountVnd });
      }
    }
    if (parsed.length === 0) {
      notify('Không tách được số tiền (+số tiền VND) từ nội dung SMS đã dán.');
      return;
    }
    const matchedRows = matchBankRowsToDebts(parsed);
    setBankLines((prev) => [...matchedRows, ...prev]);
    setSmsWebhookText('');
    const hitCount = matchedRows.filter((r) => r.matchedDebtId || r.matchedSoId).length;
    notify(`Đã tách ${matchedRows.length} giao dịch SMS/VietQR — khớp tự động ${hitCount} đơn hàng / công nợ!`);
  };

  const handleLoadDemoBankExcel = () => {
    const sample = openArDebts.slice(0, 2).map((d, idx) => ({
      date: new Date().toISOString().slice(0, 10),
      description: `FT2604${idx + 11} VIETQR ${d.partnerName} TT ${d.sourceDocCode} ${d.code}`,
      amountVnd: d.remainingAmountVnd,
      sourceChannel: 'vietqr' as const,
    }));
    sample.push({
      date: new Date().toISOString().slice(0, 10),
      description: 'FT260499 KHACH LE CHUYEN KHOAN VIETQR CUA HANG',
      amountVnd: 920000,
      sourceChannel: 'vietqr' as const,
    });
    setBankLines(matchBankRowsToDebts(sample));
    notify(`Đã nạp & tự động đối soát ${sample.length} dòng sao kê VietQR / VCB!`);
  };

  const handleUploadBankExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.parseSpreadsheetBuffer(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      const parsed = json
        .map((r) => {
          const vals = Object.values(r);
          const desc = String(r['Nội dung'] || r['Description'] || r['Diễn giải'] || vals[1] || '').trim();
          const amtRaw = r['Số tiền'] || r['Credit'] || r['Phát sinh có'] || r['Amount'] || vals[2] || 0;
          const amountVnd = Math.round(Number(String(amtRaw).replace(/[^0-9.-]/g, '')) || 0);
          const date = String(r['Ngày'] || r['Date'] || vals[0] || new Date().toISOString().slice(0, 10)).slice(0, 10);
          return { date, description: desc, amountVnd };
        })
        .filter((x) => x.description && x.amountVnd > 0)
        .slice(0, 80);

      if (parsed.length === 0) {
        notify('Không tìm thấy cột Ngày / Nội dung / Số tiền hợp lệ trong file Excel.');
        return;
      }
      setBankLines(matchBankRowsToDebts(parsed));
      notify(`Đã đọc ${parsed.length} giao dịch từ file ${file.name} và khớp tự động!`);
    } catch {
      notify('Không đọc được file Excel/CSV. Hãy kiểm tra lại định dạng file.');
    } finally {
      e.target.value = '';
    }
  };

  const reconcileLinesList = (targets: BankStatementLine[]) => {
    const valid = targets.filter((l) => (l.matchedDebtId || l.matchedSoId) && !l.reconciled);
    if (valid.length === 0) {
      notify('Không có dòng sao kê khớp công nợ / đơn hàng nào chờ gạch nợ.');
      return;
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);

    onStateChange((prev) => {
      const debtPaidMap = new Map<string, number>();
      const paidSoIds = new Set<string>();
      const paidSoCodes = new Set<string>();

      valid.forEach((m) => {
        if (m.matchedDebtId) {
          debtPaidMap.set(m.matchedDebtId, (debtPaidMap.get(m.matchedDebtId) || 0) + m.amountVnd);
        }
        if (m.matchedSoId) paidSoIds.add(m.matchedSoId);
        if (m.matchedCode) paidSoCodes.add(m.matchedCode);
      });

      const nextDebts = (prev.debtEntries || []).map((d) => {
        const paidAdd = debtPaidMap.get(d.id);
        if (!paidAdd) return d;
        const nextPaid = d.paidAmountVnd + paidAdd;
        const nextRem = Math.max(0, d.totalAmountVnd - nextPaid);
        if (nextRem === 0 && d.sourceDocCode) paidSoCodes.add(d.sourceDocCode);
        return {
          ...d,
          paidAmountVnd: nextPaid,
          remainingAmountVnd: nextRem,
          status: nextRem === 0 ? ('paid' as const) : ('partial' as const),
        };
      });

      const nextSalesOrders = (prev.salesOrders || []).map((so) =>
        paidSoIds.has(so.id) || paidSoCodes.has(so.code)
          ? { ...so, paymentStatus: 'paid' as const }
          : so
      );

      const totalMatched = valid.reduce((s, m) => s + m.amountVnd, 0);
      const bankVault =
        (prev.cashVaults || []).find((v) => v.accountCode === '112') || prev.cashVaults?.[0];
      let runningBalance = bankVault ? bankVault.currentBalanceVnd : 0;

      const jeCode = `BT-QR-${Date.now().toString().slice(-5)}`;
      const newCashTxs: ErpCashTransaction[] = valid.map((m, i) => {
        runningBalance += m.amountVnd;
        return {
          id: `pt-qr-${Date.now()}-${i}`,
          code: `PT-NH-${Date.now().toString().slice(-4)}${i}`,
          date: m.date || today,
          vaultId: bankVault?.id || 'vault-112',
          vaultName: bankVault?.name || 'TK Ngân hàng VietQR (112)',
          direction: 'in',
          category: m.matchedDebtId ? 'receipt_ar' : 'receipt_sales',
          amountVnd: m.amountVnd,
          balanceAfterVnd: runningBalance,
          counterpartyName: m.matchedCustomer || 'Khách hàng VietQR',
          linkedDebtCode: m.matchedDebtId ? m.matchedCode : undefined,
          linkedDocCode: m.matchedCode,
          journalCode: jeCode,
          paymentMethod: 'bank',
          description: `Đối soát tự động VietQR/NH: ${m.description}`,
          actorName: 'Auto Bank Recon',
          createdAt: nowIso,
        };
      });

      const nextVaults = (prev.cashVaults || []).map((v) =>
        bankVault && v.id === bankVault.id
          ? { ...v, currentBalanceVnd: runningBalance, updatedAt: nowIso }
          : v
      );

      const newReconLines: ErpBankReconLine[] = valid.map((m, i) => ({
        id: `recon-${Date.now()}-${i}`,
        code: `DS-${Date.now().toString().slice(-4)}${i}`,
        date: m.date || today,
        sourceChannel: m.sourceChannel || 'vietqr',
        branchId: prev.warehouses?.[0]?.id || 'wh-main',
        branchName: prev.warehouses?.[0]?.name || 'ROAR HQ',
        referenceText: m.description,
        grossAmountVnd: m.amountVnd,
        platformFeeVnd: 0,
        netAmountVnd: m.amountVnd,
        status: 'matched',
        matchedDocCode: m.matchedCode,
        journalCode: jeCode,
        reconciledBy: 'Auto Bank Recon',
        reconciledAt: nowIso,
        createdAt: nowIso,
      }));

      const reconJe: ErpJournalEntry = {
        id: `je-recon-${Date.now()}`,
        code: jeCode,
        date: today,
        reference: `VIETQR-${valid.length}`,
        source: 'sales',
        description: `Đối soát tự động VietQR/Sao kê ${valid.length} giao dịch (Sinh PT TK 112 & Gạch nợ AR/SO)`,
        lines: [
          { accountCode: '1121', accountName: 'Tiền gửi ngân hàng / VietQR', debitVnd: totalMatched, creditVnd: 0 },
          { accountCode: '131', accountName: 'Phải thu khách hàng', debitVnd: 0, creditVnd: totalMatched },
        ],
        totalVnd: totalMatched,
        createdBy: 'Auto Bank Recon',
        createdAt: nowIso,
      };

      return {
        ...prev,
        debtEntries: nextDebts,
        salesOrders: nextSalesOrders,
        cashVaults: nextVaults,
        cashTransactions: [...newCashTxs, ...(prev.cashTransactions || [])],
        bankReconciliations: [...newReconLines, ...(prev.bankReconciliations || [])],
        journalEntries: [reconJe, ...(prev.journalEntries || [])],
      };
    });

    const reconciledIdSet = new Set(valid.map((v) => v.id));
    setBankLines((prev) => prev.map((l) => (reconciledIdSet.has(l.id) ? { ...l, reconciled: true } : l)));
    valid.forEach((m) => {
      appendDiffAudit(
        'Đối Soát VietQR & NH',
        m.matchedCode || m.id,
        'reconciled',
        'Chưa thu',
        `Đã sinh PT 112 + Gạch nợ ${fmtVnd(m.amountVnd)}`
      );
    });
    notify(`Đã tự động gạch nợ ${valid.length} giao dịch, ghi Phiếu thu TK 112 & hạch toán Nợ 1121 / Có 131!`);
  };

  const handleBulkReconcileMatched = () => {
    reconcileLinesList(bankLines);
  };

  const handleTogglePeriodLock = async (periodYm: string, nextLocked: boolean) => {
    const updatedAt = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPeriodLocks((prev) => {
      const exists = prev.some((p) => p.period_ym === periodYm);
      if (exists) {
        return prev.map((p) =>
          p.period_ym === periodYm ? { ...p, locked: nextLocked ? 1 : 0, note: lockNote, updated_at: updatedAt } : p
        );
      }
      return [{ period_ym: periodYm, locked: nextLocked ? 1 : 0, locked_by: 'Kế toán trưởng', note: lockNote, updated_at: updatedAt }, ...prev];
    });
    appendDiffAudit('Khóa Kỳ Kế Toán', periodYm, 'locked', nextLocked ? 'Đang mở' : 'Đã khóa', nextLocked ? 'Đã khóa' : 'Đang mở');
    try {
      await memberAuthFetch('/api/erp-pro/period-locks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodYm, locked: nextLocked, note: lockNote }),
      });
    } catch {
      // local lock updated
    }
    notify(nextLocked ? `Đã KHÓA SỔ kỳ kế toán ${periodYm}!` : `Đã MỞ KHÓA kỳ kế toán ${periodYm}.`);
  };

  return (
    <div className="space-y-4">
      {/* Header Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667]">
              ROAR ERP PRO OPERATIONS · ĐỒNG BỘ WEB · XƯỞNG RANG · TÀI CHÍNH
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Vận Hành Chuyên Sâu Xưởng Rang, Kho QR & Tài Chính Thực Chiến
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void fetchLiveErpPro()}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingWebOrders ? 'animate-spin' : ''}`} />
            Làm mới dữ liệu sống
          </button>
        </div>

        {/* 5 Tabs */}
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          {[
            { id: 'web_sync' as const, label: '1. Đồng bộ Web ↔ ERP & BOM', icon: ArrowRightLeft },
            { id: 'roast_costing' as const, label: '2. Giá thành Mẻ Rang & Hao hụt', icon: Flame },
            { id: 'cycle_count' as const, label: '3. Kiểm kê Quét mã & FEFO', icon: ScanLine },
            { id: 'cashflow_vietqr' as const, label: '4. Dòng tiền 90N & VietQR Thu nợ', icon: BarChart3 },
            { id: 'bank_lock_audit' as const, label: '5. Sao kê Excel & Khóa kỳ Audit', icon: Lock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#00552B] text-white dark:bg-emerald-600'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {statusNotice && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}
      </div>

      {/* ==================== TAB 1: WEB <-> ERP 2-WAY SYNC & AUTO BOM ==================== */}
      {activeTab === 'web_sync' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Đơn hàng Storefront / POS / B2B chờ đồng bộ vào ROAR ERP
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mỗi đơn khi bấm Đồng bộ sẽ tự tạo Sales Order, trừ định mức BOM (hạt rang + túi van 1 chiều + tem) theo lô hạn dùng gần nhất (FEFO) và hạch toán Sổ cái TK 1121 / 5111.
              </p>
            </div>
            <span className="text-xs font-mono font-bold tabular-nums text-[#00552B] dark:text-emerald-400">
              {webOrders.filter((w) => !w.synced).length} đơn chờ khớp
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3">Mã đơn Web</th>
                  <th className="py-2 pr-3">Khách hàng / Kênh</th>
                  <th className="py-2 pr-3">Sản phẩm & Định mức BOM</th>
                  <th className="py-2 pr-3 text-right">Giá trị</th>
                  <th className="py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {webOrders.map((ord) => (
                  <tr key={ord.code} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-900 dark:text-white">{ord.code}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{ord.customerName}</div>
                      <div className="text-[11px] text-slate-500">{ord.channel} · {ord.createdAt}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div>{ord.productName} × <strong className="font-mono">{ord.qtyBags}</strong></div>
                      <div className="text-[11px] text-slate-500">
                        BOM dự kiến: {(ord.qtyBags * 0.5).toFixed(1)}kg hạt + {ord.qtyBags} túi van 1 chiều + {ord.qtyBags} tem
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums">{fmtVnd(ord.totalVnd)}</td>
                    <td className="py-2.5 text-right">
                      {ord.synced ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Đã vào ERP
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSyncWebOrderToErp(ord)}
                          className="rounded-md bg-[#00552B] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#003D25] cursor-pointer whitespace-nowrap"
                        >
                          Đồng bộ & Trừ FEFO
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: ROASTERY BATCH COSTING & SHRINKAGE ==================== */}
      {activeTab === 'roast_costing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-600" />
              Lập Lệnh Rang & Tính Giá Vốn Mẻ Rang Thực Tế
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-slate-500 mb-1">Mã mẻ rang (Batch Code)</label>
                <input
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono font-semibold dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Ngày rang</label>
                <input
                  type="date"
                  value={roastDate}
                  onChange={(e) => setRoastDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Chỉ số Agtron (25–95)</label>
                <input
                  type="number"
                  min={25}
                  max={95}
                  value={agtronScore}
                  onChange={(e) => setAgtronScore(Number(e.target.value) || 58)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-slate-500 mb-1">Hồ sơ rang (Roast Profile)</label>
              <input
                value={roastProfile}
                onChange={(e) => setRoastProfile(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            {/* Blend Lots */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span>Phối trộn cà phê nhân xanh (Green Bean Lots)</span>
                <button
                  type="button"
                  onClick={() =>
                    setBlendLots((prev) => [
                      ...prev,
                      { id: `g-${Date.now()}`, origin: 'Arabica Sơn La Washed', kg: 10, costPerKgVnd: 185000 },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-[#00552B] dark:text-emerald-400 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm lô nhân
                </button>
              </div>
              {blendLots.map((lot) => (
                <div key={lot.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                  <input
                    value={lot.origin}
                    onChange={(e) =>
                      setBlendLots((prev) => prev.map((x) => (x.id === lot.id ? { ...x, origin: e.target.value } : x)))
                    }
                    className="col-span-6 rounded-lg border border-slate-200 px-2 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={lot.kg}
                    onChange={(e) =>
                      setBlendLots((prev) => prev.map((x) => (x.id === lot.id ? { ...x, kg: Number(e.target.value) || 0 } : x)))
                    }
                    placeholder="kg"
                    className="col-span-2 rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-right dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    type="number"
                    step="1000"
                    min={0}
                    value={lot.costPerKgVnd}
                    onChange={(e) =>
                      setBlendLots((prev) =>
                        prev.map((x) => (x.id === lot.id ? { ...x, costPerKgVnd: Number(e.target.value) || 0 } : x))
                      )
                    }
                    placeholder="đ/kg"
                    className="col-span-3 rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-right dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => setBlendLots((prev) => (prev.length > 1 ? prev.filter((x) => x.id !== lot.id) : prev))}
                    className="col-span-1 flex justify-center text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-slate-500 mb-1">Khối lượng thành phẩm sau rang (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={roastedOutputKg}
                  onChange={(e) => setRoastedOutputKg(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono font-bold tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Chi phí Gas + Điện + Nhân công + Bao bì (VND)</label>
                <input
                  type="number"
                  step="10000"
                  min={0}
                  value={overheadVnd}
                  onChange={(e) => setOverheadVnd(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCommitRoastBatch()}
              className="w-full rounded-lg bg-[#00552B] py-2.5 text-xs font-bold text-white hover:bg-[#003D25] cursor-pointer"
            >
              Chốt Mẻ Rang → Nhập Kho Thành Phẩm WMS & Hạch Toán Nợ 1551 / Có 1521, 627
            </button>
          </div>

          {/* Right Summary & History */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Kết quả tính giá thành mẻ rang</div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <div className="text-slate-500">Tổng nhân xanh</div>
                  <div className="text-lg font-bold font-mono tabular-nums">{totalGreenKg.toFixed(1)} kg</div>
                </div>
                <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-950">
                  <div className="text-slate-500">Hao hụt rang (Shrinkage)</div>
                  <div
                    className={`text-lg font-bold font-mono tabular-nums ${
                      shrinkagePct > 20 || shrinkagePct < 10 ? 'text-amber-600' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {shrinkagePct}%
                  </div>
                </div>
              </div>
              <div className="rounded-lg bg-[#00552B] p-4 text-white">
                <div className="text-[11px] uppercase tracking-wider text-emerald-200">Giá vốn thành phẩm thực tế (COGS)</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums">{fmtVnd(unitCogsPerKg)} / kg</div>
                <div className="mt-1 text-[11px] text-emerald-100">
                  Tổng chi phí mẻ: {fmtVnd(totalBatchCostVnd)} (Nhân {fmtVnd(totalGreenCostVnd)} + CP chung {fmtVnd(overheadVnd)})
                </div>
              </div>
            </div>

            {roastHistory.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Lịch sử mẻ rang đã chốt</div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {roastHistory.map((b) => (
                    <div
                      key={b.batch_code}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                    >
                      <div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{b.batch_code}</div>
                        <div className="text-[11px] text-slate-500">
                          {b.green_weight_kg}kg → {b.roasted_weight_kg}kg · Hao hụt {b.shrinkage_pct}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-[#00552B] dark:text-emerald-400">
                          {fmtVnd(b.unit_cogs_per_kg)}/kg
                        </div>
                        <a
                          href={`/trace/${encodeURIComponent(b.batch_code)}`}
                          className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          Link truy xuất →
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: LIVE BARCODE / QR CYCLE COUNT ==================== */}
      {activeTab === 'cycle_count' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <form onSubmit={handleScanBarcode} className="flex flex-1 max-w-md gap-2">
              <div className="relative flex-1">
                <ScanLine className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#00552B]" />
                <input
                  ref={scanInputRef}
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="Quét mã vạch / QR SKU hoặc Số Lô + Enter (+1)..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white dark:bg-slate-700 cursor-pointer whitespace-nowrap"
              >
                Cộng +1
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-mono tabular-nums">
                Cận date (&le;30N): <strong className="text-amber-600">{cycleSummary.expiringCount}</strong>
              </span>
              <span className="font-mono tabular-nums">
                Chênh lệch GT:{' '}
                <strong className={cycleSummary.varianceVnd < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                  {fmtVnd(cycleSummary.varianceVnd)}
                </strong>
              </span>
              <button
                type="button"
                onClick={handlePostCycleAdjustment}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] px-3.5 py-2 font-semibold text-white hover:bg-[#003D25] cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Chốt Phiếu Điều Chỉnh & Hạch Toán
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 pr-3">SKU / Lô (Lot)</th>
                  <th className="py-2 pr-3">Sản phẩm & HSD (FEFO)</th>
                  <th className="py-2 pr-3 text-right">Tồn Sổ sách</th>
                  <th className="py-2 pr-3 text-right">Đếm Thực tế</th>
                  <th className="py-2 pr-3 text-right">Chênh lệch</th>
                  <th className="py-2 text-right">Giá trị lệch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {cycleSummary.rows.slice(0, 20).map(({ lot, physical, diff, diffVnd, daysLeft }) => (
                  <tr key={lot.id}>
                    <td className="py-2 pr-3 font-mono">
                      <div className="font-bold text-slate-900 dark:text-white">{lot.sku}</div>
                      <div className="text-[11px] text-slate-500">{lot.lotNumber}</div>
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-medium">{lot.productName}</div>
                      <div className={`text-[11px] font-mono ${daysLeft <= 30 ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
                        HSD: {lot.expiryDate || '—'} ({daysLeft} ngày)
                      </div>
                    </td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{lot.qtyOnHand} {lot.unit}</td>
                    <td className="py-2 pr-3 text-right">
                      <input
                        type="number"
                        step="0.5"
                        value={physical}
                        onChange={(e) =>
                          setCountedMap((prev) => ({ ...prev, [lot.id]: Math.max(0, Number(e.target.value) || 0) }))
                        }
                        className="w-20 rounded border border-slate-300 px-2 py-1 text-right font-mono font-bold tabular-nums dark:border-slate-700 dark:bg-slate-950"
                      />
                    </td>
                    <td
                      className={`py-2 pr-3 text-right font-mono font-bold tabular-nums ${
                        diff < 0 ? 'text-rose-600' : diff > 0 ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {diff > 0 ? `+${diff}` : diff}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums">{fmtVnd(diffVnd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CASHFLOW 30-60-90 WHAT-IF + VIETQR DEBT COLLECTION ==================== */}
      {activeTab === 'cashflow_vietqr' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* What-If Simulator */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sliders className="h-4 w-4 text-[#00552B]" />
              Mô phỏng Dòng tiền 30 – 60 – 90 Ngày (What-If)
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span>Biến động giá cà phê nhân xanh đầu vào</span>
                  <strong className="font-mono tabular-nums">{greenPriceDeltaPct > 0 ? `+${greenPriceDeltaPct}%` : `${greenPriceDeltaPct}%`}</strong>
                </div>
                <input
                  type="range"
                  min={-20}
                  max={40}
                  step={2}
                  value={greenPriceDeltaPct}
                  onChange={(e) => setGreenPriceDeltaPct(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Khách sỉ B2B thanh toán chậm thêm</span>
                  <strong className="font-mono tabular-nums">+{arDelayDays} ngày</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  step={5}
                  value={arDelayDays}
                  onChange={(e) => setArDelayDays(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span>Chi đầu tư CAPEX (Máy rang / Mở quán mới)</span>
                  <strong className="font-mono tabular-nums">{fmtVnd(capexVnd)}</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300000000}
                  step={10000000}
                  value={capexVnd}
                  onChange={(e) => setCapexVnd(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { label: 'Dự báo 30 ngày', val: cashflowSim.day30 },
                { label: 'Dự báo 60 ngày', val: cashflowSim.day60 },
                { label: 'Dự báo 90 ngày', val: cashflowSim.day90 },
              ].map((m) => (
                <div
                  key={m.label}
                  className={`rounded-lg border p-3 ${
                    m.val < 50000000
                      ? 'border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/40'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="text-[11px] text-slate-500">{m.label}</div>
                  <div
                    className={`mt-1 text-sm font-bold font-mono tabular-nums ${
                      m.val < 50000000 ? 'text-rose-600 dark:text-rose-400' : 'text-[#00552B] dark:text-emerald-400'
                    }`}
                  >
                    {fmtVnd(m.val)}
                  </div>
                </div>
              ))}
            </div>

            {(cashflowSim.day30 < 50000000 || cashflowSim.day60 < 50000000) && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Cảnh báo thanh khoản: Số dư tiền mặt dự kiến giảm dưới ngưỡng an toàn 50 triệu. Hãy thu hồi công nợ B2B bên phải hoặc giãn lịch CAPEX!
                </span>
              </div>
            )}
          </div>

          {/* 1-Click B2B VietQR Debt Collection */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#00552B]" />
              Thu Nợ B2B 1 Chạm Bằng VietQR Chính Xác Số Tiền
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {openArDebts.map((debt) => (
                <div
                  key={debt.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">{debt.partnerName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {debt.code} · {debt.sourceDocCode} · Hạn {debt.dueDate}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {fmtVnd(debt.remainingAmountVnd)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedVietQrDebt(debt)}
                      className="rounded-md bg-[#00552B] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#003D25] cursor-pointer whitespace-nowrap"
                    >
                      Tạo VietQR
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {selectedVietQrDebt && (
              <div className="mt-3 flex flex-col sm:flex-row items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/40">
                <img
                  src={buildDynamicVietQrUrl({
                    bankCode: bankCfg.bankCode,
                    accountNumber: bankCfg.accountNumber,
                    accountName: bankCfg.accountName,
                    amountVnd: selectedVietQrDebt.remainingAmountVnd,
                    addInfo: `TT ${selectedVietQrDebt.sourceDocCode} ${selectedVietQrDebt.code}`,
                  })}
                  alt="VietQR B2B"
                  className="h-36 w-36 rounded-lg border border-white bg-white object-contain"
                />
                <div className="space-y-1.5 text-xs flex-1">
                  <div className="font-bold text-slate-900 dark:text-white">{selectedVietQrDebt.partnerName}</div>
                  <div className="font-mono text-sm font-bold text-[#00552B] dark:text-emerald-400">
                    {fmtVnd(selectedVietQrDebt.remainingAmountVnd)}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {bankCfg.bankNameVi} · STK: <strong>{bankCfg.accountNumberFormatted}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `Kính gửi ${selectedVietQrDebt.partnerName}, ROAR Coffee gửi thông báo thanh toán đơn ${selectedVietQrDebt.sourceDocCode} số tiền ${fmtVnd(selectedVietQrDebt.remainingAmountVnd)}. STK ${bankCfg.bankCode}: ${bankCfg.accountNumber} (${bankCfg.accountName}). Nội dung: TT ${selectedVietQrDebt.sourceDocCode} ${selectedVietQrDebt.code}.`;
                      navigator.clipboard?.writeText(msg);
                      notify('Đã sao chép tin nhắn nhắc nợ Zalo kèm thông tin chuyển khoản!');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#00552B] px-2.5 py-1.5 font-semibold text-[#00552B] dark:border-emerald-500 dark:text-emerald-300 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy tin nhắn nhắc nợ Zalo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: BANK EXCEL RECON + PERIOD LOCK + DIFF AUDIT ==================== */}
      {activeTab === 'bank_lock_audit' && (
        <div className="space-y-4">
          {/* Bank Statement Excel Reconciliation */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4 text-[#00552B]" />
                  Đối Soát Ngân Hàng &amp; VietQR Tự Động 100% (SMS · Webhook · Excel)
                </h3>
                <p className="text-xs text-slate-500">
                  Dán tin nhắn biến động số dư / VietQR hoặc nhập file Excel sao kê — tự khớp mã SO/AR/SĐT, tự sinh Phiếu thu TK 112, gạch nợ công nợ &amp; hạch toán Nợ 1121 / Có 131.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => excelInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00552B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#003D25] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" /> Nhập Excel sao kê
                </button>
                <button
                  type="button"
                  onClick={handleLoadDemoBankExcel}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Mô phỏng Webhook VietQR
                </button>
                {bankLines.some((l) => (l.matchedDebtId || l.matchedSoId) && !l.reconciled) && (
                  <button
                    type="button"
                    onClick={handleBulkReconcileMatched}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    Gạch nợ &amp; Sinh PT 112 ({bankLines.filter((l) => (l.matchedDebtId || l.matchedSoId) && !l.reconciled).length})
                  </button>
                )}
                <input
                  ref={excelInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => void handleUploadBankExcel(e)}
                  className="hidden"
                />
              </div>
            </div>

            {/* SMS / Bank App Notification / VietQR Webhook Auto-Parser */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Bóc tách tự động SMS Biến động số dư / Thông báo VietQR (mỗi dòng 1 giao dịch):
                </span>
                <button
                  type="button"
                  onClick={handleParseSmsWebhook}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Phân tích &amp; Khớp mã đơn ngay
                </button>
              </div>
              <textarea
                rows={2}
                value={smsWebhookText}
                onChange={(e) => setSmsWebhookText(e.target.value)}
                placeholder="VD: VCB +12,500,000 VND luc 14:25 ND: TT SO-2026-019 CN-B2B-2601 VIETQR"
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-[#00552B] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            {bankLines.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-2 pr-3">Ngày</th>
                      <th className="py-2 pr-3">Diễn giải sao kê / SMS VietQR</th>
                      <th className="py-2 pr-3 text-right">Phát sinh Có</th>
                      <th className="py-2 pr-3">Khớp tự động ERP</th>
                      <th className="py-2 text-right">Trạng thái / Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {bankLines.map((ln) => (
                      <tr key={ln.id}>
                        <td className="py-2 pr-3 font-mono whitespace-nowrap">{ln.date}</td>
                        <td className="py-2 pr-3">{ln.description}</td>
                        <td className="py-2 pr-3 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          +{fmtVnd(ln.amountVnd)}
                        </td>
                        <td className="py-2 pr-3">
                          {ln.matchedCode ? (
                            <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                              {ln.matchedCode} · {ln.matchedCustomer}{' '}
                              <span className="text-[10px] font-sans text-slate-500">
                                ({ln.matchConfidence === 'exact_code' ? 'Khớp mã CT' : 'Khớp số tiền'})
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-400">Chưa khớp mã đơn</span>
                          )}
                        </td>
                        <td className="py-2 text-right font-semibold whitespace-nowrap">
                          {ln.reconciled ? (
                            <span className="text-emerald-700 dark:text-emerald-400">✓ Đã sinh PT 112 &amp; Gạch nợ</span>
                          ) : ln.matchedDebtId || ln.matchedSoId ? (
                            <button
                              type="button"
                              onClick={() => reconcileLinesList([ln])}
                              className="rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              Gạch nợ ngay
                            </button>
                          ) : (
                            <span className="text-slate-400">Thu ngoài</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Period Lock + Field-Level Diff Audit */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#00552B]" />
                Khóa Kỳ Kế Toán Theo Tháng (YYYY-MM)
              </h3>
              <div className="flex gap-2 text-xs">
                <input
                  type="month"
                  value={newPeriodYm}
                  onChange={(e) => setNewPeriodYm(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  value={lockNote}
                  onChange={(e) => setLockNote(e.target.value)}
                  placeholder="Ghi chú khóa kỳ..."
                  className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => void handleTogglePeriodLock(newPeriodYm, true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                >
                  <Lock className="h-3.5 w-3.5" /> Khóa kỳ
                </button>
              </div>
              <div className="space-y-2">
                {periodLocks.map((pl) => (
                  <div
                    key={pl.period_ym}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div>
                      <div className="font-mono font-bold">
                        Kỳ {pl.period_ym}{' '}
                        <span className={pl.locked ? 'text-rose-600' : 'text-emerald-700'}>
                          · {pl.locked ? 'ĐÃ KHÓA SỔ' : 'ĐANG MỞ'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">{pl.note || pl.locked_by}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleTogglePeriodLock(pl.period_ym, !pl.locked)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {pl.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {pl.locked ? 'Mở khóa' : 'Khóa lại'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Nhật Ký Kiểm Toán Diff Từng Trường Dữ Liệu (Audit Trail)
              </h3>
              <div className="overflow-x-auto max-h-64 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                      <th className="py-1.5 pr-2">Phân hệ · Mã</th>
                      <th className="py-1.5 pr-2">Trường</th>
                      <th className="py-1.5 pr-2">Cũ → Mới</th>
                      <th className="py-1.5 text-right">Người / Giờ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {diffAudit.map((a, idx) => (
                      <tr key={`${a.record_code}-${idx}`}>
                        <td className="py-1.5 pr-2">
                          <span className="font-semibold">{a.module_name}</span>{' '}
                          <span className="font-mono text-[11px] text-slate-500">{a.record_code}</span>
                        </td>
                        <td className="py-1.5 pr-2 font-mono text-[11px]">{a.field_name}</td>
                        <td className="py-1.5 pr-2 text-[11px]">
                          <span className="text-slate-400 line-through">{a.old_value}</span> →{' '}
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">{a.new_value}</span>
                        </td>
                        <td className="py-1.5 text-right text-[11px] text-slate-500 font-mono">
                          {a.actor_name} · {String(a.created_at || '').slice(5, 16)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ErpRoasteryAndTreasuryProPanel;
