import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  CloudOff,
  Copy,
  Download,
  FileSpreadsheet,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  Unlock,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  ErpBranchScopeRule,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  readOfflinePosQueue,
  readOfflineSimMode,
  removeOfflinePosReceipt,
  setOfflineSimMode,
  subscribeOfflinePosQueue,
  updateOfflinePosReceiptError,
  type OfflinePosQueuedReceipt,
} from '../../utils/offlinePosQueue';
import { CompactTabBar } from '../ui/CompactTabBar';

interface ErpPowerGovernancePanelProps {
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
}

type GovTab = 'bulk_import' | 'offline_pos' | 'rbac_period' | 'smart_digest';

interface SmartDigestConfig {
  schedule: 'daily_0800' | 'daily_2100' | 'twice_daily' | 'weekly_mon';
  zaloTarget: string;
  emailTarget: string;
  expiryWarningDays: number;
}

interface SmartDigestLog {
  id: string;
  sentAt: string;
  channel: 'Zalo OA' | 'Email';
  target: string;
  alertCount: number;
}

const SMART_DIGEST_CFG_KEY = 'roar_smart_digest_cfg_v1';
const SMART_DIGEST_LOG_KEY = 'roar_smart_digest_log_v1';

function loadDigestCfg(): SmartDigestConfig {
  try {
    const raw = window.localStorage.getItem(SMART_DIGEST_CFG_KEY);
    if (raw) return JSON.parse(raw) as SmartDigestConfig;
  } catch {
    // ignore
  }
  return {
    schedule: 'daily_2100',
    zaloTarget: 'Nhóm Ban Giám Đốc ROAR Coffee',
    emailTarget: 'roarcoffee.vn@gmail.com',
    expiryWarningDays: 30,
  };
}

function loadDigestLogs(): SmartDigestLog[] {
  try {
    const raw = window.localStorage.getItem(SMART_DIGEST_LOG_KEY);
    const parsed = raw ? (JSON.parse(raw) as SmartDigestLog[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
type ImportTarget =
  | 'product_catalog'
  | 'stock_lots'
  | 'opening_debts'
  | 'loyalty_members'
  | 'reorder_rules';

interface PreviewRow {
  rowNum: number;
  raw: Record<string, unknown>;
  valid: boolean;
  reason?: string;
}

const TARGET_FIELD_SPECS: Record<
  ImportTarget,
  Array<{ key: string; label: string; aliases: string[]; required?: boolean }>
> = {
  product_catalog: [
    { key: 'sku', label: 'Mã SKU', aliases: ['sku', 'ma sku', 'mã sku', 'ma hang', 'mã hàng', 'code'], required: true },
    { key: 'name', label: 'Tên sản phẩm', aliases: ['name', 'productname', 'ten san pham', 'tên sản phẩm', 'ten hang', 'tên hàng'], required: true },
    { key: 'unit', label: 'Đơn vị tính', aliases: ['unit', 'dvt', 'đvt', 'don vi', 'đơn vị'] },
    { key: 'standardCostVnd', label: 'Giá vốn chuẩn', aliases: ['standardcostvnd', 'unitcostvnd', 'gia von', 'giá vốn', 'cost'] },
    { key: 'salePriceVnd', label: 'Giá bán niêm yết', aliases: ['salepricevnd', 'gia ban', 'giá bán', 'price'] },
    { key: 'minStockQty', label: 'Tồn tối thiểu', aliases: ['minstockqty', 'ton toi thieu', 'tồn tối thiểu', 'min'] },
    { key: 'defaultVendor', label: 'Nhà cung cấp', aliases: ['defaultvendor', 'suppliername', 'ncc', 'nha cung cap', 'nhà cung cấp'] },
  ],
  stock_lots: [
    { key: 'sku', label: 'Mã SKU', aliases: ['sku', 'ma sku', 'mã sku', 'ma hang', 'mã hàng'], required: true },
    { key: 'productName', label: 'Tên sản phẩm', aliases: ['productname', 'name', 'ten san pham', 'tên sản phẩm', 'ten hang'], required: true },
    { key: 'warehouseId', label: 'Mã kho', aliases: ['warehouseid', 'ma kho', 'mã kho', 'kho'] },
    { key: 'lotCode', label: 'Số lô', aliases: ['lotcode', 'lotnumber', 'so lo', 'số lô', 'lo'] },
    { key: 'expiryDate', label: 'Hạn sử dụng (YYYY-MM-DD)', aliases: ['expirydate', 'hsd', 'han su dung', 'hạn sử dụng'] },
    { key: 'qtyOnHand', label: 'Số lượng tồn', aliases: ['qtyonhand', 'qty', 'so luong', 'số lượng', 'ton dau ky'] },
    { key: 'unitCostVnd', label: 'Đơn giá vốn', aliases: ['unitcostvnd', 'gia von', 'giá vốn', 'cost'] },
    { key: 'unit', label: 'ĐVT', aliases: ['unit', 'dvt', 'đvt'] },
  ],
  opening_debts: [
    { key: 'partnerName', label: 'Tên Khách hàng / NCC', aliases: ['partnername', 'khach hang', 'khách hàng', 'doi tac', 'đối tác', 'ncc'], required: true },
    { key: 'type', label: 'Loại (receivable/payable)', aliases: ['type', 'loai', 'loại', 'tk', 'tai khoan'] },
    { key: 'sourceDocCode', label: 'Số chứng từ gốc', aliases: ['sourcedoccode', 'so chung tu', 'số chứng từ', 'ma don', 'hoa don'] },
    { key: 'totalAmountVnd', label: 'Số tiền công nợ', aliases: ['totalamountvnd', 'amountvnd', 'so tien', 'số tiền', 'du no', 'dư nợ'], required: true },
    { key: 'dueDate', label: 'Hạn thanh toán (YYYY-MM-DD)', aliases: ['duedate', 'han thanh toan', 'hạn thanh toán', 'ngay dao han'] },
  ],
  loyalty_members: [
    { key: 'fullName', label: 'Họ và tên', aliases: ['fullname', 'name', 'ho ten', 'họ tên', 'khach hang'], required: true },
    { key: 'phone', label: 'Số điện thoại', aliases: ['phone', 'sdt', 'sđt', 'dien thoai', 'điện thoại'], required: true },
    { key: 'points', label: 'Điểm tích lũy', aliases: ['points', 'diem', 'điểm'] },
    { key: 'lifetimeSpentVnd', label: 'Tổng chi tiêu', aliases: ['lifetimespentvnd', 'chi tieu', 'doanh so'] },
  ],
  reorder_rules: [
    { key: 'sku', label: 'Mã SKU', aliases: ['sku', 'ma sku', 'mã sku'], required: true },
    { key: 'productName', label: 'Tên sản phẩm', aliases: ['productname', 'ten san pham', 'tên sản phẩm'], required: true },
    { key: 'warehouseId', label: 'Mã kho', aliases: ['warehouseid', 'ma kho', 'mã kho'] },
    { key: 'minQty', label: 'Tồn Min', aliases: ['minqty', 'min', 'ton min'], required: true },
    { key: 'maxQty', label: 'Tồn Max', aliases: ['maxqty', 'max', 'ton max'], required: true },
    { key: 'unit', label: 'ĐVT', aliases: ['unit', 'dvt', 'đvt'] },
  ],
};

function normHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

export const ErpPowerGovernancePanel: React.FC<ErpPowerGovernancePanelProps> = ({
  state,
  onStateChange,
  onNavigateModule,
}) => {
  const [activeTab, setActiveTab] = useState<GovTab>('bulk_import');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const warehouses = state.warehouses || [];
  const vaults = state.cashVaults || [];
  const branchScopes = state.branchScopes || [];
  const periods = state.accountingPeriods || [];

  // Tab 1: Smart Bulk Excel Import
  const [importTarget, setImportTarget] = useState<ImportTarget>('product_catalog');
  const [rawUploadedRows, setRawUploadedRows] = useState<Array<Record<string, unknown>>>([]);
  const [sourceHeaders, setSourceHeaders] = useState<string[]>([]);
  const [colMapping, setColMapping] = useState<Record<string, string>>({});
  const [showErrorsOnly, setShowErrorsOnly] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [fileName, setFileName] = useState('');

  // Tab 2: Offline POS Queue
  const [offlineQueue, setOfflineQueue] = useState<OfflinePosQueuedReceipt[]>(() => readOfflinePosQueue());
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [simOffline, setSimOffline] = useState<boolean>(() => readOfflineSimMode());

  useEffect(() => {
    const syncState = () => {
      setOfflineQueue(readOfflinePosQueue());
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
      setSimOffline(readOfflineSimMode());
    };
    return subscribeOfflinePosQueue(syncState);
  }, []);

  // Tab 3: Branch RBAC & Period Lock
  const [scopeLabel, setScopeLabel] = useState('');
  const [scopeRole, setScopeRole] = useState<ErpBranchScopeRule['roleScope']>('store_manager');
  const [selectedWhIds, setSelectedWhIds] = useState<string[]>(['wh_store_q1']);
  const [selectedVaultIds, setSelectedVaultIds] = useState<string[]>(['vault_retail_q1']);
  const [canApproveStocktake, setCanApproveStocktake] = useState(false);
  const [canIssueVat, setCanIssueVat] = useState(true);
  const [canOverrideCredit, setCanOverrideCredit] = useState(false);

  const [newPeriod, setNewPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [newPeriodNote, setNewPeriodNote] = useState('');

  // Tab 4: Executive Zalo OA & Email Smart Digest Center
  const [digestCfg, setDigestCfg] = useState<SmartDigestConfig>(() => loadDigestCfg());
  const [digestLogs, setDigestLogs] = useState<SmartDigestLog[]>(() => loadDigestLogs());

  const saveDigestCfg = (next: SmartDigestConfig) => {
    setDigestCfg(next);
    try {
      window.localStorage.setItem(SMART_DIGEST_CFG_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  const smartDigest = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const todayMs = Date.now();
    const warnMs = digestCfg.expiryWarningDays * 24 * 60 * 60 * 1000;

    const todaySalesOrders = (state.salesOrders || []).filter(
      (so) => so.status !== 'cancelled' && (so.createdAt || '').slice(0, 10) === todayIso
    );
    const todayRetailReceipts = (state.retailReceipts || []).filter(
      (rc) => rc.status === 'completed' && ((rc.date || rc.createdAt || '').slice(0, 10) === todayIso)
    );
    const todayRevVnd =
      todaySalesOrders.reduce((s, so) => s + (so.totalVnd || 0), 0) +
      todayRetailReceipts.reduce((s, rc) => s + (rc.totalVnd || 0), 0);
    const todayOrderCount = todaySalesOrders.length + todayRetailReceipts.length;

    const overdueArItems = (state.debtEntries || []).filter(
      (d) =>
        d.type === 'receivable' &&
        d.remainingAmountVnd > 0 &&
        (d.status === 'overdue' || (Boolean(d.dueDate) && d.dueDate < todayIso))
    );
    const overdueArVnd = overdueArItems.reduce((s, d) => s + (d.remainingAmountVnd || 0), 0);

    const lowStockLots = (state.stockLots || []).filter(
      (lot) => (lot.minStockQty || 0) > 0 && lot.qtyOnHand <= lot.minStockQty
    );

    const expiringLots = (state.stockLots || []).filter((lot) => {
      if (!lot.expiryDate || lot.qtyOnHand <= 0) return false;
      const expMs = new Date(lot.expiryDate).getTime();
      if (Number.isNaN(expMs)) return false;
      return expMs - todayMs <= warnMs;
    });

    const pendingApprovals = (state.approvals || []).filter(
      (a) => a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3'
    );

    const urgentMaint = (state.maintenanceRequests || []).filter(
      (m) => m.stage !== 'done' && m.priority === 'urgent'
    );

    const alerts: Array<{
      id: string;
      severity: 'high' | 'medium';
      title: string;
      detail: string;
      targetModule: ErpSubModuleId;
    }> = [];

    overdueArItems.slice(0, 4).forEach((d) => {
      alerts.push({
        id: `ar_${d.id}`,
        severity: 'high',
        title: `Công nợ quá hạn: ${d.partnerName} (${d.sourceDocCode || d.code})`,
        detail: `Còn phải thu ${fmtVnd(d.remainingAmountVnd)} · Hạn TT ${d.dueDate}`,
        targetModule: 'cash_treasury',
      });
    });

    lowStockLots.slice(0, 4).forEach((lot) => {
      alerts.push({
        id: `low_${lot.id}`,
        severity: lot.qtyOnHand <= 0 ? 'high' : 'medium',
        title: `Tồn kho dưới định mức: ${lot.productName} (${lot.sku})`,
        detail: `Kho ${lot.warehouseName} còn ${lot.qtyOnHand} / Min ${lot.minStockQty} ${lot.unit}`,
        targetModule: 'warehouse_wms',
      });
    });

    expiringLots.slice(0, 4).forEach((lot) => {
      alerts.push({
        id: `exp_${lot.id}`,
        severity: 'high',
        title: `Lô cận HSD FEFO: ${lot.productName} · Lô ${lot.lotNumber}`,
        detail: `HSD ${lot.expiryDate} · Tồn ${lot.qtyOnHand} ${lot.unit} tại ${lot.warehouseName}`,
        targetModule: 'warehouse_wms',
      });
    });

    pendingApprovals.slice(0, 3).forEach((a) => {
      alerts.push({
        id: `appr_${a.id}`,
        severity: 'medium',
        title: `Tờ trình chờ duyệt: ${a.title} (${a.code})`,
        detail: `${a.requesterName} (${a.department}) · Giá trị ${fmtVnd(a.amountVnd)}`,
        targetModule: 'approvals',
      });
    });

    urgentMaint.slice(0, 3).forEach((m) => {
      alerts.push({
        id: `maint_${m.id}`,
        severity: 'high',
        title: `Bảo trì khẩn thiết bị: ${m.equipmentName} (${m.code})`,
        detail: `${m.issueSummary} · KTV: ${m.technician}`,
        targetModule: 'maintenance',
      });
    });

    const totalCashBankVnd = (state.cashVaults || []).reduce((s, v) => s + (v.currentBalanceVnd || 0), 0);
    const scheduleLabelMap: Record<SmartDigestConfig['schedule'], string> = {
      daily_0800: 'Giao ban sáng (08:00)',
      daily_2100: 'Chốt ca tối (21:00)',
      twice_daily: '2 lần/ngày (08:00 & 21:00)',
      weekly_mon: 'Tổng kết tuần (Thứ 2 08:30)',
    };

    const alertLines =
      alerts.length === 0
        ? ['• Không có cảnh báo bất thường — Toàn hệ thống vận hành ổn định.']
        : alerts.slice(0, 8).map((a, idx) => `${idx + 1}. [${a.severity === 'high' ? 'KHẨN' : 'LƯU Ý'}] ${a.title}\n   → ${a.detail}`);

    const formattedText = [
      `📊 BẢN TIN ĐIỀU HÀNH ROAR COFFEE ERP — ${todayIso}`,
      `⏰ Lịch gửi: ${scheduleLabelMap[digestCfg.schedule]}`,
      `──────────────────────────────`,
      `• Doanh thu hôm nay (SO + POS): ${fmtVnd(todayRevVnd)} (${todayOrderCount} chứng từ)`,
      `• Tổng tiền mặt & ngân hàng (111/112): ${fmtVnd(totalCashBankVnd)}`,
      `• Công nợ phải thu quá hạn (131): ${fmtVnd(overdueArVnd)} (${overdueArItems.length} khoản)`,
      `• Cảnh báo kho & HSD: ${lowStockLots.length} lô dưới Min · ${expiringLots.length} lô cận HSD (${digestCfg.expiryWarningDays} ngày)`,
      `• Tác vụ chờ xử lý: ${pendingApprovals.length} tờ trình duyệt · ${urgentMaint.length} sự cố thiết bị khẩn`,
      `──────────────────────────────`,
      `🚨 DANH SÁCH CẦN XỬ LÝ NGAY (${alerts.length}):`,
      ...alertLines,
      `──────────────────────────────`,
      `🔗 Truy cập ERP ROAR Coffee để xem chi tiết & phê duyệt trực tiếp.`,
    ].join('\n');

    return {
      todayRevVnd,
      todayOrderCount,
      overdueArVnd,
      overdueArCount: overdueArItems.length,
      lowStockCount: lowStockLots.length,
      expiringCount: expiringLots.length,
      pendingApprovalCount: pendingApprovals.length,
      urgentMaintCount: urgentMaint.length,
      alerts,
      formattedText,
    };
  }, [state, digestCfg.expiryWarningDays, digestCfg.schedule]);

  const handleDispatchDigest = async (channel: 'Zalo OA' | 'Email') => {
    const target = channel === 'Zalo OA' ? digestCfg.zaloTarget : digestCfg.emailTarget;
    if (channel === 'Zalo OA') {
      try {
        await navigator.clipboard.writeText(smartDigest.formattedText);
        setFeedback({
          kind: 'ok',
          text: `Đã sao chép Bản tin Điều hành (${smartDigest.alerts.length} cảnh báo) — Sẵn sàng dán vào Zalo OA: ${target}.`,
        });
      } catch {
        setFeedback({
          kind: 'ok',
          text: `Đã tạo Bản tin Điều hành gửi Zalo OA (${target}). Bạn có thể bôi đen và copy trực tiếp khung xem trước.`,
        });
      }
    } else {
      const todayIso = new Date().toISOString().slice(0, 10);
      const subject = encodeURIComponent(`[ROAR Coffee ERP] Bản tin Điều hành & Cảnh báo ngày ${todayIso}`);
      const body = encodeURIComponent(smartDigest.formattedText);
      const mailtoHref = `mailto:${encodeURIComponent(target)}?subject=${subject}&body=${body}`;
      window.location.href = mailtoHref;
      setFeedback({
        kind: 'ok',
        text: `Đã khởi tạo Email báo cáo điều hành gửi tới ${target}.`,
      });
    }

    const logItem: SmartDigestLog = {
      id: `dg_${Date.now()}`,
      sentAt: new Date().toISOString(),
      channel,
      target,
      alertCount: smartDigest.alerts.length,
    };
    const nextLogs = [logItem, ...digestLogs].slice(0, 30);
    setDigestLogs(nextLogs);
    try {
      window.localStorage.setItem(SMART_DIGEST_LOG_KEY, JSON.stringify(nextLogs));
    } catch {
      // ignore storage quota errors
    }
  };

  const callApi = async (url: string, method: string, payload: unknown, okMsg: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: payload !== undefined ? JSON.stringify(payload) : undefined,
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string; importedCount?: number; skippedCount?: number }>(res);
      if (!res.ok || !data?.state) {
        setFeedback({ kind: 'err', text: data?.error || errorText || 'Không thể thực hiện thao tác.' });
        return null;
      }
      onStateChange(data.state);
      setFeedback({ kind: 'ok', text: okMsg });
      return data;
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
      return null;
    } finally {
      setBusy(false);
    }
  };

  // --- Bulk Import Handlers ---
  const handleDownloadTemplate = () => {
    let sampleRows: Array<Record<string, unknown>> = [];
    let sheetName = 'MauNhap';
    if (importTarget === 'product_catalog') {
      sheetName = 'DanhMucSanPham';
      sampleRows = [
        {
          'Mã SKU': 'NEXO-MATCHA-500',
          'Tên sản phẩm': 'Bột Matcha Uji Nhật Bản 500g',
          'Đơn vị tính': 'gói',
          'Giá vốn chuẩn': 210000,
          'Giá bán niêm yết': 345000,
          'Tồn tối thiểu': 20,
          'Nhà cung cấp': 'Công ty TNHH Nguyên liệu Trà Việt',
        },
        {
          'Mã SKU': 'NEXO-CUP-500ML',
          'Tên sản phẩm': 'Ly PET nắp cầu 500ml (Thùng 1000 cái)',
          'Đơn vị tính': 'thùng',
          'Giá vốn chuẩn': 480000,
          'Giá bán niêm yết': 650000,
          'Tồn tối thiểu': 15,
          'Nhà cung cấp': 'Bao bì Minh Phát',
        },
      ];
    } else if (importTarget === 'stock_lots') {
      sheetName = 'TonKhoDauKy';
      sampleRows = [
        {
          'Mã SKU': 'NEXO-ROBUSTA-1KG',
          'Tên sản phẩm': 'Cà phê Robusta Honey 1kg',
          'Mã kho': warehouses[0]?.id || 'wh_dc_hcm',
          'Số lô': 'LOT-ROB-2604',
          'Hạn sử dụng': '2027-04-30',
          'ĐVT': 'gói',
          'Số lượng tồn': 60,
          'Đơn giá vốn': 145000,
        },
      ];
    } else if (importTarget === 'opening_debts') {
      sheetName = 'CongNoDauKy';
      sampleRows = [
        {
          'Tên Khách hàng / NCC': 'Siêu thị MiniMart Phú Nhuận',
          'Loại': 'receivable',
          'Số chứng từ gốc': 'DK-AR-2026-01',
          'Số tiền công nợ': 28500000,
          'Hạn thanh toán': '2026-05-15',
        },
        {
          'Tên Khách hàng / NCC': 'Nhà rang xay Nông Sản Tây Nguyên',
          'Loại': 'payable',
          'Số chứng từ gốc': 'DK-AP-2026-01',
          'Số tiền công nợ': 19200000,
          'Hạn thanh toán': '2026-05-20',
        },
      ];
    } else if (importTarget === 'loyalty_members') {
      sheetName = 'KhachHangLoyalty';
      sampleRows = [
        { 'Họ và tên': 'Trần Minh Khang', 'Số điện thoại': '0908112233', 'Điểm tích lũy': 450, 'Tổng chi tiêu': 4500000 },
        { 'Họ và tên': 'Lê Ngọc Hà', 'Số điện thoại': '0937445566', 'Điểm tích lũy': 1200, 'Tổng chi tiêu': 12000000 },
      ];
    } else {
      sheetName = 'DinhMucMinMax';
      sampleRows = [
        {
          'Mã SKU': 'NEXO-SYR-750',
          'Tên sản phẩm': 'Syrup Đường Đen Pha chế 750ml',
          'Mã kho': warehouses[0]?.id || 'wh_fnb_td',
          'ĐVT': 'chai',
          'Tồn Min': 15,
          'Tồn Max': 50,
        },
      ];
    }
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `ROAR_Coffee_Mau_${sheetName}.xlsx`);
  };

  const buildAutoMapping = (headers: string[], target: ImportTarget): Record<string, string> => {
    const specs = TARGET_FIELD_SPECS[target];
    const map: Record<string, string> = {};
    for (const sp of specs) {
      const hit = headers.find((h) => {
        const nh = normHeader(h);
        return sp.aliases.some((al) => nh === normHeader(al) || nh.includes(normHeader(al)));
      });
      if (hit) map[sp.key] = hit;
    }
    return map;
  };

  const applyMappingAndValidate = (
    rawList: Array<Record<string, unknown>>,
    target: ImportTarget,
    mapping: Record<string, string>
  ): PreviewRow[] => {
    const whIds = new Set(warehouses.map((w) => w.id));
    const defaultWhId = warehouses[0]?.id || 'wh_dc_hcm';
    const seenKeys = new Set<string>();

    return rawList.slice(0, 150).map((src, idx) => {
      const mapped: Record<string, unknown> = { ...src };
      for (const [fieldKey, srcCol] of Object.entries(mapping)) {
        if (srcCol && src[srcCol] !== undefined) {
          mapped[fieldKey] = src[srcCol];
        }
      }
      if (target === 'product_catalog') {
        const sku = String(mapped.sku || '').trim().toUpperCase();
        const name = String(mapped.name || mapped.productName || '').trim();
        const cost = Number(mapped.standardCostVnd ?? 0);
        if (!sku || !name) return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Thiếu Mã SKU hoặc Tên sản phẩm' };
        if (seenKeys.has(sku)) return { rowNum: idx + 2, raw: mapped, valid: false, reason: `Trùng SKU "${sku}" trong file` };
        if (!Number.isFinite(cost) || cost < 0) return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Giá vốn không hợp lệ' };
        seenKeys.add(sku);
        return { rowNum: idx + 2, raw: { ...mapped, sku, name }, valid: true };
      }
      if (target === 'stock_lots') {
        const sku = String(mapped.sku || '').trim().toUpperCase();
        const name = String(mapped.productName || mapped.name || '').trim();
        const whId = String(mapped.warehouseId || defaultWhId).trim();
        const qty = Number(mapped.qtyOnHand ?? 0);
        const exp = String(mapped.expiryDate || '').trim();
        if (!sku || !name) return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Thiếu SKU hoặc Tên sản phẩm' };
        if (!whIds.has(whId)) return { rowNum: idx + 2, raw: mapped, valid: false, reason: `Mã kho "${whId}" không tồn tại` };
        if (!Number.isFinite(qty) || qty < 0) return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Số lượng tồn âm' };
        if (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp)) {
          return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'HSD cần định dạng YYYY-MM-DD' };
        }
        return { rowNum: idx + 2, raw: { ...mapped, sku, productName: name, warehouseId: whId }, valid: true };
      }
      if (target === 'opening_debts') {
        const partnerName = String(mapped.partnerName || '').trim();
        const amt = Number(mapped.totalAmountVnd ?? mapped.amountVnd ?? 0);
        const dueDate = String(mapped.dueDate || '').trim();
        if (!partnerName) return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Thiếu Tên Khách hàng / NCC' };
        if (!Number.isFinite(amt) || amt <= 0) return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Số tiền công nợ phải > 0' };
        if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
          return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Hạn thanh toán cần dạng YYYY-MM-DD' };
        }
        return { rowNum: idx + 2, raw: { ...mapped, partnerName, totalAmountVnd: amt }, valid: true };
      }
      if (target === 'loyalty_members') {
        const name = String(mapped.fullName || '').trim();
        const phone = String(mapped.phone || '').replace(/\s+/g, '');
        if (!name || phone.length < 8) {
          return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Thiếu Họ tên hoặc SĐT < 8 ký tự' };
        }
        if (seenKeys.has(phone)) return { rowNum: idx + 2, raw: mapped, valid: false, reason: `Trùng SĐT "${phone}" trong file` };
        seenKeys.add(phone);
        return { rowNum: idx + 2, raw: { ...mapped, fullName: name, phone }, valid: true };
      }
      const sku = String(mapped.sku || '').trim().toUpperCase();
      const name = String(mapped.productName || '').trim();
      const minQty = Number(mapped.minQty);
      const maxQty = Number(mapped.maxQty);
      if (!sku || !name) return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Thiếu SKU hoặc Tên sản phẩm' };
      if (!Number.isFinite(minQty) || !Number.isFinite(maxQty) || maxQty <= minQty) {
        return { rowNum: idx + 2, raw: mapped, valid: false, reason: 'Tồn Max phải lớn hơn Min' };
      }
      return { rowNum: idx + 2, raw: { ...mapped, sku, productName: name }, valid: true };
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.parseSpreadsheetBuffer(buf);
      const firstSheet = wb.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[firstSheet], { defval: '' });
      const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
      const autoMap = buildAutoMapping(headers, importTarget);
      setRawUploadedRows(rows);
      setSourceHeaders(headers);
      setColMapping(autoMap);
      setShowErrorsOnly(false);
      setPreviewRows(applyMappingAndValidate(rows, importTarget, autoMap));
      setFeedback(null);
    } catch {
      setFeedback({ kind: 'err', text: 'Không thể đọc tệp Excel/CSV. Vui lòng dùng đúng mẫu tải về.' });
    }
  };

  const handleRemapColumn = (fieldKey: string, srcHeader: string) => {
    const nextMap = { ...colMapping, [fieldKey]: srcHeader };
    setColMapping(nextMap);
    setPreviewRows(applyMappingAndValidate(rawUploadedRows, importTarget, nextMap));
  };

  const handleCommitBulkImport = async () => {
    const validRows = previewRows.filter((r) => r.valid).map((r) => r.raw);
    if (validRows.length === 0) return;
    const res = await callApi(
      '/api/erp/governance/bulk-import',
      'POST',
      { target: importTarget, rows: validRows },
      `Đã nhập thành công ${validRows.length} dòng dữ liệu vào hệ thống ERP (đã ghi vết Kiểm toán).`
    );
    if (res) {
      setPreviewRows([]);
      setRawUploadedRows([]);
      setSourceHeaders([]);
      setFileName('');
    }
  };

  // --- Offline POS Batch Sync ---
  const handleSyncAllOffline = async () => {
    if (offlineQueue.length === 0) return;
    if (simOffline) {
      setFeedback({
        kind: 'err',
        text: 'Đang bật chế độ Mô phỏng Mất mạng. Tắt chế độ mô phỏng để đồng bộ lên máy chủ.',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    let synced = 0;
    let failed = 0;
    let latestState: ErpSuiteState | null = null;

    for (const item of [...offlineQueue].reverse()) {
      try {
        const res = await memberAuthFetch('/api/erp/retail/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            warehouseId: item.warehouseId,
            memberId: item.memberId,
            promoId: item.promoId,
            pointsRedeemed: item.pointsToRedeem,
            voucherCode: item.voucherCode,
            paidCashVnd: item.cashVnd,
            paidBankVnd: item.bankVnd,
            lines: item.lines,
          }),
        });
        const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
        if (res.ok && data?.state) {
          latestState = data.state;
          removeOfflinePosReceipt(item.id);
          synced += 1;
        } else {
          updateOfflinePosReceiptError(item.id, data?.error || errorText || 'Lỗi máy chủ');
          failed += 1;
        }
      } catch {
        updateOfflinePosReceiptError(item.id, 'Mất kết nối mạng');
        failed += 1;
      }
    }
    if (latestState) onStateChange(latestState);
    setBusy(false);
    setFeedback({
      kind: failed === 0 ? 'ok' : 'err',
      text: `Đồng bộ hàng đợi POS ngoại tuyến: thành công ${synced} hóa đơn${failed > 0 ? `, lỗi ${failed} hóa đơn` : ''}.`,
    });
  };

  // --- Branch RBAC & Period Lock ---
  const handleCreateScope = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scopeLabel.trim()) return;
    const ok = await callApi(
      '/api/erp/governance/branch-scopes',
      'POST',
      {
        memberLabel: scopeLabel,
        roleScope: scopeRole,
        allowedWarehouseIds: selectedWhIds,
        allowedVaultIds: selectedVaultIds,
        canApproveStocktake,
        canIssueVat,
        canOverrideCreditLimit: canOverrideCredit,
      },
      `Đã lưu cấu hình phân quyền chi nhánh cho "${scopeLabel}".`
    );
    if (ok) setScopeLabel('');
  };

  const handleCreatePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callApi(
      '/api/erp/governance/periods',
      'POST',
      { period: newPeriod, status: 'open', note: newPeriodNote },
      `Đã tạo kỳ kế toán ${newPeriod}.`
    );
    if (ok) setNewPeriodNote('');
  };

  const lockedPeriodsCount = periods.filter((p) => p.status === 'locked').length;
  const validPreviewCount = previewRows.filter((r) => r.valid).length;
  const invalidPreviewCount = previewRows.length - validPreviewCount;

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Hàng đợi POS Ngoại tuyến</div>
          <div
            className={`mt-1 font-mono text-xl font-semibold tabular-nums ${
              offlineQueue.length > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {offlineQueue.length} hóa đơn
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Kết nối: {isOnline && !simOffline ? 'Đang trực tuyến' : 'Chế độ Ngoại tuyến'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Nhập thông minh Excel / CSV</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            5 phân hệ
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Danh mục SKU · Tồn đầu kỳ · Công nợ AR/AP · Khách hàng · Min/Max
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Phân quyền theo Chi nhánh</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {branchScopes.length} nhóm quyền
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tách biệt phạm vi Kho hàng & Két tiền mặt
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kỳ kế toán đã khóa sổ</div>
          <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {lockedPeriodsCount} / {periods.length} kỳ
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Chặn máy chủ sửa/phát hành chứng từ kỳ đã khóa
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-3 text-[11px] underline cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      <CompactTabBar<GovTab>
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          { id: 'bulk_import', label: 'Nhập Excel / CSV Hàng loạt', shortLabel: 'Nhập Excel', count: validPreviewCount || undefined },
          { id: 'offline_pos', label: 'POS Ngoại tuyến (Offline Queue)', shortLabel: 'POS Offline', count: offlineQueue.length || undefined },
          { id: 'rbac_period', label: 'Phân quyền Chi nhánh & Khóa sổ Kỳ', shortLabel: 'Quyền & Khóa sổ', count: lockedPeriodsCount || undefined },
          { id: 'smart_digest', label: 'Cảnh báo Điều hành & Bản tin Zalo / Email', shortLabel: 'Bản tin Zalo/Email', count: smartDigest.alerts.length || undefined },
        ]}
      />

      {/* TAB 1: SMART BULK EXCEL IMPORT */}
      {activeTab === 'bulk_import' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Chọn dữ liệu cần nhập:</span>
                <select
                  value={importTarget}
                  onChange={(e) => {
                    setImportTarget(e.target.value as ImportTarget);
                    setPreviewRows([]);
                    setRawUploadedRows([]);
                    setSourceHeaders([]);
                    setFileName('');
                  }}
                  className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="product_catalog">1. Danh mục Sản phẩm / SKU chuẩn (Upsert)</option>
                  <option value="stock_lots">2. Lô hàng Tồn kho & HSD đầu kỳ</option>
                  <option value="opening_debts">3. Công nợ Đầu kỳ Phải thu 131 / Phải trả 331</option>
                  <option value="loyalty_members">4. Danh sách Khách hàng Thân thiết (Loyalty)</option>
                  <option value="reorder_rules">5. Định mức Tái đặt hàng Min/Max chi nhánh</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  Tải file mẫu Excel (.xlsx)
                </button>
                <label className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap">
                  <Upload className="h-3.5 w-3.5" />
                  Chọn file Excel / CSV
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {previewRows.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-8 text-center dark:border-slate-700 dark:bg-slate-950/30">
                <FileSpreadsheet className="mx-auto h-8 w-8 text-slate-400" />
                <div className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                  Hỗ trợ tự động nhận diện tiêu đề cột Tiếng Việt & Tiếng Anh (Smart Auto-Mapping)
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Tải file mẫu hoặc nạp trực tiếp file Excel dữ liệu doanh nghiệp có sẵn · Tự động kiểm tra trùng SKU, định dạng ngày & mã kho.
                </div>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {/* Interactive Column Auto-Mapper */}
                {sourceHeaders.length > 0 && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="mb-2 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                      Ánh xạ cột tự động (có thể chỉnh tay nếu file Excel dùng tên cột riêng):
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                      {TARGET_FIELD_SPECS[importTarget].map((sp) => (
                        <label key={sp.key} className="block text-[11px]">
                          <span className="text-slate-500">
                            {sp.label}
                            {sp.required ? ' *' : ''}
                          </span>
                          <select
                            value={colMapping[sp.key] || ''}
                            onChange={(e) => handleRemapColumn(sp.key, e.target.value)}
                            className="mt-0.5 h-7 w-full rounded border border-slate-200 bg-white px-2 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                          >
                            <option value="">— Không gán —</option>
                            {sourceHeaders.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      Tệp: <strong>{fileName}</strong> · Hợp lệ:{' '}
                      <strong className="text-emerald-600">{validPreviewCount} dòng</strong> · Lỗi:{' '}
                      <strong className="text-rose-600">{invalidPreviewCount} dòng</strong>
                    </span>
                    {invalidPreviewCount > 0 && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showErrorsOnly}
                          onChange={(e) => setShowErrorsOnly(e.target.checked)}
                          className="rounded border-rose-300"
                        />
                        Chỉ xem dòng lỗi ({invalidPreviewCount})
                      </label>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busy || validPreviewCount === 0}
                    onClick={handleCommitBulkImport}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Xác nhận nhập {validPreviewCount} dòng hợp lệ
                  </button>
                </div>

                <div className="max-h-72 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                        <th className="py-2 pl-3 font-medium">Dòng</th>
                        <th className="py-2 px-2 font-medium">Trạng thái</th>
                        <th className="py-2 px-2 font-medium">Dữ liệu sau ánh xạ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {(showErrorsOnly ? previewRows.filter((r) => !r.valid) : previewRows).map((row) => (
                        <tr key={row.rowNum} className={row.valid ? '' : 'bg-rose-50/60 dark:bg-rose-950/20'}>
                          <td className="py-2 pl-3 font-mono text-[11px] text-slate-500">#{row.rowNum}</td>
                          <td className="py-2 px-2 font-medium whitespace-nowrap">
                            {row.valid ? (
                              <span className="text-emerald-600 dark:text-emerald-400">Hợp lệ</span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-400">{row.reason}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-xl">
                            {TARGET_FIELD_SPECS[importTarget]
                              .map((sp) => (row.raw[sp.key] !== undefined && row.raw[sp.key] !== '' ? `${sp.label}: ${String(row.raw[sp.key])}` : ''))
                              .filter(Boolean)
                              .join(' · ') || JSON.stringify(row.raw)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: OFFLINE POS QUEUE */}
      {activeTab === 'offline_pos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-3">
              {isOnline && !simOffline ? (
                <Wifi className="h-5 w-5 text-emerald-600" />
              ) : (
                <WifiOff className="h-5 w-5 text-amber-600" />
              )}
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {isOnline && !simOffline
                    ? 'Kết nối máy chủ ổn định — Sẵn sàng đồng bộ tự động'
                    : 'Đang ở chế độ Ngoại tuyến — Đơn POS sẽ lưu an toàn vào hàng đợi cục bộ'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Khi cửa hàng mất mạng, thu ngân vẫn thanh toán bình thường ở phân hệ POS Bán lẻ; hệ thống sẽ tự đẩy đơn & trừ kho khi có mạng lại.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOfflineSimMode(!simOffline)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  simOffline
                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <CloudOff className="h-3.5 w-3.5" />
                {simOffline ? 'Tắt Mô phỏng Mất mạng' : 'Bật Mô phỏng Mất mạng (Test)'}
              </button>
              <button
                type="button"
                onClick={() => onNavigateModule('retail_loyalty')}
                className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                Mở Quầy POS Bán lẻ
              </button>
              <button
                type="button"
                disabled={busy || offlineQueue.length === 0}
                onClick={handleSyncAllOffline}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                Đồng bộ ngay ({offlineQueue.length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {offlineQueue.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Hàng đợi ngoại tuyến đang trống — Mọi hóa đơn bán lẻ đều đã đồng bộ hoàn tất với máy chủ.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-slate-800">
                    <th className="py-2.5 pl-3.5 font-medium">Mã tạm</th>
                    <th className="py-2.5 px-2 font-medium">Chi nhánh / Khách hàng</th>
                    <th className="py-2.5 px-2 font-medium">Sản phẩm</th>
                    <th className="py-2.5 px-2 text-right font-medium">Giá trị đơn</th>
                    <th className="py-2.5 px-2 font-medium">Trạng thái</th>
                    <th className="py-2.5 pr-3.5 text-right font-medium">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {offlineQueue.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pl-3.5 font-mono font-semibold text-slate-900 dark:text-white">
                        {item.tempCode}
                        <div className="text-[10px] font-normal text-slate-500">
                          {new Date(item.queuedAt).toLocaleTimeString('vi-VN')}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="font-medium text-slate-900 dark:text-white">{item.warehouseName}</div>
                        <div className="text-[11px] text-slate-500">{item.customerName}</div>
                      </td>
                      <td className="py-2.5 px-2 text-[11px] text-slate-600 dark:text-slate-300">
                        {item.lines.map((l) => `${l.qty}x ${l.productName}`).join(', ')}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums">
                        {fmtVnd(item.totalEstimateVnd)}
                      </td>
                      <td className="py-2.5 px-2 text-[11px]">
                        {item.lastError ? (
                          <span className="text-rose-600 dark:text-rose-400">{item.lastError}</span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">Chờ đẩy máy chủ</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeOfflinePosReceipt(item.id)}
                          className="text-rose-600 hover:text-rose-700 cursor-pointer"
                          aria-label="Xóa hóa đơn tạm"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BRANCH-SCOPED RBAC & ACCOUNTING PERIOD LOCK */}
      {activeTab === 'rbac_period' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left: Branch-Scoped RBAC */}
          <div className="space-y-4 lg:col-span-7">
            <form
              onSubmit={handleCreateScope}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Shield className="h-4 w-4 text-indigo-600" />
                Phân quyền Phạm vi Chi nhánh, Kho & Két tiền (Branch-Scoped RBAC)
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Nhân viên / Nhóm chức danh *</label>
                  <input
                    type="text"
                    required
                    value={scopeLabel}
                    onChange={(e) => setScopeLabel(e.target.value)}
                    placeholder="VD: Thu ngân ca tối Quận 1"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-500">Vai trò vận hành</label>
                  <select
                    value={scopeRole}
                    onChange={(e) => setScopeRole(e.target.value as ErpBranchScopeRule['roleScope'])}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    <option value="store_manager">Cửa hàng trưởng (Store Manager)</option>
                    <option value="cashier_pos">Thu ngân POS / KDS</option>
                    <option value="warehouse_keeper">Thủ kho chi nhánh</option>
                    <option value="accountant">Kế toán thuế / Công nợ</option>
                    <option value="chain_admin">Quản trị toàn chuỗi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Kho / Chi nhánh được phép truy cập
                  </div>
                  <div className="space-y-1">
                    {warehouses.map((w) => (
                      <label key={w.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedWhIds.includes(w.id)}
                          onChange={(e) =>
                            setSelectedWhIds((prev) =>
                              e.target.checked ? [...prev, w.id] : prev.filter((x) => x !== w.id)
                            )
                          }
                        />
                        <span className="truncate">{w.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Két tiền mặt / TK được phép thao tác
                  </div>
                  <div className="space-y-1">
                    {vaults.map((v) => (
                      <label key={v.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedVaultIds.includes(v.id)}
                          onChange={(e) =>
                            setSelectedVaultIds((prev) =>
                              e.target.checked ? [...prev, v.id] : prev.filter((x) => x !== v.id)
                            )
                          }
                        />
                        <span className="truncate">{v.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-2.5 text-xs dark:border-slate-800">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canApproveStocktake}
                    onChange={(e) => setCanApproveStocktake(e.target.checked)}
                  />
                  Duyệt kiểm kê kho
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canIssueVat}
                    onChange={(e) => setCanIssueVat(e.target.checked)}
                  />
                  Phát hành HĐĐT VAT
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={canOverrideCredit}
                    onChange={(e) => setCanOverrideCredit(e.target.checked)}
                  />
                  Mở khóa trần công nợ
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Lưu phạm vi quyền
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {branchScopes.map((sc) => (
                <div key={sc.id} className="flex items-start justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">{sc.memberLabel}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Kho: {sc.allowedWarehouseIds.map((id) => warehouses.find((w) => w.id === id)?.code || id).join(', ')} · Két:{' '}
                      {sc.allowedVaultIds.length} quỹ
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {sc.canApproveStocktake ? '✓ Duyệt kiểm kê' : '× Duyệt kiểm kê'} ·{' '}
                      {sc.canIssueVat ? '✓ Xuất VAT' : '× Xuất VAT'} ·{' '}
                      {sc.canOverrideCreditLimit ? '✓ Mở khóa nợ' : '× Mở khóa nợ'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callApi(
                        `/api/erp/governance/branch-scopes/${sc.id}`,
                        'DELETE',
                        undefined,
                        `Đã xóa cấu hình phân quyền "${sc.memberLabel}".`
                      )
                    }
                    className="text-rose-500 hover:text-rose-700 cursor-pointer"
                    aria-label="Xóa cấu hình quyền"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Accounting Period Lock */}
          <div className="space-y-4 lg:col-span-5">
            <form
              onSubmit={handleCreatePeriod}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Lock className="h-4 w-4 text-rose-600" />
                Khóa sổ Kế toán theo Kỳ (Period Lock)
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Khi một tháng bị khóa sổ, máy chủ tự động chặn duyệt kiểm kê, phát hành/hủy hóa đơn VAT và chốt Royalty thuộc tháng đó.
              </div>
              <div className="flex gap-2">
                <input
                  type="month"
                  value={newPeriod}
                  onChange={(e) => setNewPeriod(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={newPeriodNote}
                  onChange={(e) => setNewPeriodNote(e.target.value)}
                  placeholder="Ghi chú kỳ kế toán..."
                  className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-9 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 cursor-pointer whitespace-nowrap"
                >
                  Thêm kỳ
                </button>
              </div>
            </form>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {periods.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 p-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                      <span className="font-mono">{p.period}</span>
                      <span
                        className={`text-[11px] font-medium ${
                          p.status === 'locked'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {p.status === 'locked' ? 'Đã khóa sổ' : 'Đang mở'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {p.lockedBy ? `Khóa bởi ${p.lockedBy}` : p.note || 'Cho phép ghi nhận chứng từ'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      callApi(
                        `/api/erp/governance/periods/${p.id}/toggle`,
                        'PATCH',
                        {},
                        p.status === 'locked'
                          ? `Đã mở khóa lại kỳ kế toán ${p.period}.`
                          : `Đã KHÓA SỔ kỳ kế toán ${p.period} — ngăn mọi thay đổi chứng từ cũ.`
                      )
                    }
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      p.status === 'locked'
                        ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400'
                        : 'border-rose-300 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400'
                    }`}
                  >
                    {p.status === 'locked' ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                    {p.status === 'locked' ? 'Mở khóa' : 'Khóa sổ'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: EXECUTIVE ZALO OA & EMAIL SMART DIGEST CENTER */}
      {activeTab === 'smart_digest' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Doanh thu Hôm nay (SO + POS)</div>
              <div className="mt-1 text-lg font-bold text-[#00552B] dark:text-emerald-400 tabular-nums">
                {Math.round(smartDigest.todayRevVnd).toLocaleString('vi-VN')} đ
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {smartDigest.todayOrderCount} chứng từ phát sinh hôm nay
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Công nợ Phải thu Quá hạn</div>
              <div className="mt-1 text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {Math.round(smartDigest.overdueArVnd).toLocaleString('vi-VN')} đ
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {smartDigest.overdueArCount} khoản cần nhắc thu VietQR
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Cảnh báo Kho &amp; Cận HSD FEFO</div>
              <div className="mt-1 text-lg font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {smartDigest.lowStockCount + smartDigest.expiringCount} lô
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {smartDigest.lowStockCount} dưới ngưỡng · {smartDigest.expiringCount} cận date ({digestCfg.expiryWarningDays}N)
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
              <div className="text-[11px] font-medium text-slate-500">Chờ Duyệt &amp; Sự cố Khẩn</div>
              <div className="mt-1 text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {smartDigest.pendingApprovalCount + smartDigest.urgentMaintCount} mục
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {smartDigest.pendingApprovalCount} tờ trình · {smartDigest.urgentMaintCount} bảo trì khẩn
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Real-time Actionable Alerts & Schedule Config */}
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <Bell className="h-4 w-4 text-[#00552B] dark:text-emerald-400" />
                    <span>Cảnh báo Vận hành Realtime ({smartDigest.alerts.length})</span>
                  </h3>
                  <span className="text-[11px] text-slate-500">Bấm vào dòng để xử lý ngay</span>
                </div>

                {smartDigest.alerts.length === 0 ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                    Toàn bộ chỉ số kho, công nợ quá hạn, phê duyệt và thiết bị đều đang ở trạng thái ổn định.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {smartDigest.alerts.map((al) => (
                      <button
                        key={al.id}
                        type="button"
                        onClick={() => onNavigateModule(al.targetModule)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <AlertTriangle
                            className={`h-4 w-4 shrink-0 mt-0.5 ${
                              al.severity === 'high' ? 'text-rose-600' : 'text-amber-600'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">{al.title}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{al.detail}</div>
                          </div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Cấu hình Lịch gửi Bản tin Định kỳ (Zalo OA / Email Ban Giám đốc)
                </h4>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-500">Tần suất &amp; Khung giờ gửi</span>
                    <select
                      value={digestCfg.schedule}
                      onChange={(e) =>
                        saveDigestCfg({
                          ...digestCfg,
                          schedule: e.target.value as SmartDigestConfig['schedule'],
                        })
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="daily_0800">Giao ban sáng — 08:00 hàng ngày</option>
                      <option value="daily_2100">Chốt ca cuối ngày — 21:00 hàng ngày</option>
                      <option value="twice_daily">2 lần/ngày (08:00 &amp; 21:00)</option>
                      <option value="weekly_mon">Tổng kết tuần — Thứ 2 (08:30)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-500">Ngưỡng cảnh báo cận HSD (ngày)</span>
                    <input
                      type="number"
                      min={7}
                      max={120}
                      value={digestCfg.expiryWarningDays}
                      onChange={(e) =>
                        saveDigestCfg({
                          ...digestCfg,
                          expiryWarningDays: Math.max(7, Number(e.target.value) || 30),
                        })
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono dark:border-slate-700 dark:bg-slate-950"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-500">Nhóm nhận Zalo OA / SĐT</span>
                    <input
                      type="text"
                      value={digestCfg.zaloTarget}
                      onChange={(e) => saveDigestCfg({ ...digestCfg, zaloTarget: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-500">Email nhận báo cáo điều hành</span>
                    <input
                      type="email"
                      value={digestCfg.emailTarget}
                      onChange={(e) => saveDigestCfg({ ...digestCfg, emailTarget: e.target.value })}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Right: Ready-to-Send Zalo OA / Email Digest Preview & Dispatch Log */}
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Bản tin Điều hành Tự động (Số liệu thật Realtime)
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleDispatchDigest('Zalo OA')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00552B] px-3 text-xs font-semibold text-white hover:bg-[#004422] cursor-pointer dark:bg-emerald-600"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy gửi Zalo OA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDispatchDigest('Email')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Gửi Email CEO</span>
                    </button>
                  </div>
                </div>

                <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3.5 font-sans text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                  {smartDigest.formattedText}
                </pre>

                {digestLogs.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Nhật ký gửi Bản tin gần nhất ({digestLogs.length})
                    </div>
                    <div className="max-h-28 overflow-y-auto divide-y divide-slate-100 text-[11px] dark:divide-slate-800">
                      {digestLogs.slice(0, 6).map((lg) => (
                        <div key={lg.id} className="flex items-center justify-between py-1">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            <Send className="inline h-3 w-3 mr-1 text-emerald-600" />
                            {lg.channel} → {lg.target} ({lg.alertCount} cảnh báo)
                          </span>
                          <span className="font-mono text-slate-400">
                            {new Date(lg.sentAt).toLocaleString('vi-VN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
