import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  BookOpenCheck,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Factory,
  FileSignature,
  Layers,
  Lock,
  Mail,
  MessageSquare,
  Package,
  Phone,
  Printer,
  RotateCcw,
  Save,
  Scale,
  ScanBarcode,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Stamp,
  Truck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ErpRfqRecord,
  ErpSalesOrder,
  ErpScheduledActivity,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  printApprovalDocument,
  printCashVoucherDocument,
  printDebtVoucherDocument,
  printESignDocument,
  printJournalEntryDocument,
  printManufacturingOrderDocument,
  printPurchaseOrderDocument,
  printSalesOrderDocument,
  printWarehouseTransferDocument,
} from '../../utils/erpPrintDocuments';
import { ErpStagePipeline } from '../ui/CompactTabBar';
import { ErpOrderTraceabilityPanel } from './ErpOrderTraceabilityPanel';
import {
  resolveJournalBacklinks,
  resolvePurchaseOrderGraph,
  resolveSalesOrderGraph,
  resolveTargetByCode,
  type OriginDocumentLink,
} from './erpOrderLinkResolver';
import {
  createDebtPortalPayload,
  createPurchaseOrderPortalPayload,
  createSalesOrderPortalPayload,
  type ErpPortalDocumentPayload,
} from '../../utils/erpPortalShare';
import { ErpPortalShareModal } from './ErpPortalShareModal';

export type ErpDetailTarget =
  | { type: 'approval'; id: string }
  | { type: 'esign'; id: string }
  | { type: 'mo'; id: string }
  | { type: 'rfq'; id: string }
  | { type: 'maintenance'; id: string }
  | { type: 'transfer'; id: string }
  | { type: 'so'; id: string }
  | { type: 'debt'; id: string }
  | { type: 'journal'; id: string }
  | { type: 'cash'; id: string };

interface ErpRecordDetailDrawerProps {
  target: ErpDetailTarget | null;
  onClose: () => void;
  onSelectTarget?: (next: ErpDetailTarget) => void;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  currentUserName?: string;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const ACTIVITY_TYPE_META: Record<
  ErpScheduledActivity['activityType'],
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  call: { label: 'Gọi điện', icon: Phone },
  email: { label: 'Gửi email', icon: Mail },
  meeting: { label: 'Cuộc họp', icon: Users },
  todo: { label: 'Việc cần làm', icon: ClipboardCheck },
};

const SO_CHANNEL_LABELS: Record<string, string> = {
  distributor_gt: 'Đại lý / Kênh GT',
  supermarket_mt: 'Siêu thị / Kênh MT',
  retail_store: 'Chuỗi Cửa hàng Bán lẻ',
  fnb_b2b: 'Khách sỉ F&B / Horeca',
};

const SO_TERMS_LABELS: Record<string, string> = {
  immediate: 'Thanh toán ngay',
  net_7: 'Công nợ 7 ngày',
  net_15: 'Công nợ 15 ngày',
  net_30: 'Công nợ 30 ngày',
};

function getDueTone(dueDate: string, status: 'open' | 'done'): { label: string; cls: string } {
  if (status === 'done') {
    return { label: 'Đã hoàn thành', cls: 'text-emerald-700 dark:text-emerald-400' };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (dueDate < today) {
    return { label: 'Quá hạn', cls: 'text-rose-600 dark:text-rose-400 font-semibold' };
  }
  if (dueDate === today) {
    return { label: 'Hôm nay', cls: 'text-amber-600 dark:text-amber-400 font-semibold' };
  }
  return { label: `Hạn ${dueDate}`, cls: 'text-emerald-700 dark:text-emerald-400' };
}

interface TransferLineDraft {
  doneQty: number;
  lotNumber: string;
  mfgDate: string;
  expiryDate: string;
  binCode: string;
}

export const ErpRecordDetailDrawer: React.FC<ErpRecordDetailDrawerProps> = ({
  target,
  onClose,
  onSelectTarget,
  state,
  onStateChange,
  onNavigateModule,
  isManager,
  currentUserName = 'Thành viên NEXO',
}) => {
  const [chatterTab, setChatterTab] = useState<'notes' | 'activities'>('notes');
  const [noteBody, setNoteBody] = useState('');
  const [isInternal, setIsInternal] = useState(true);
  const [actType, setActType] = useState<ErpScheduledActivity['activityType']>('todo');
  const [actSummary, setActSummary] = useState('');
  const [actDue, setActDue] = useState(
    new Date(Date.now() + 86400_000).toISOString().slice(0, 10)
  );
  const [actAssignee, setActAssignee] = useState(currentUserName);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Warehouse Transfer editable drafts
  const [trScheduledDate, setTrScheduledDate] = useState('');
  const [trPriority, setTrPriority] = useState<'normal' | 'urgent'>('normal');
  const [trCarrierName, setTrCarrierName] = useState('');
  const [trDriverName, setTrDriverName] = useState('');
  const [trDriverPhone, setTrDriverPhone] = useState('');
  const [trVehiclePlate, setTrVehiclePlate] = useState('');
  const [trAddress, setTrAddress] = useState('');
  const [trNote, setTrNote] = useState('');
  const [trLineDrafts, setTrLineDrafts] = useState<Record<string, TransferLineDraft>>({});
  const [trTab, setTrTab] = useState<'operations' | 'logistics' | 'moves'>('operations');
  const [trCreateBackorder, setTrCreateBackorder] = useState(false);

  // Barcode / QR Picking & Receiving Scanner states
  const [scanInput, setScanInput] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [cameraBusy, setCameraBusy] = useState(false);

  // Partial Deposit / Prepayment states for SO & PO
  const [showDepositForm, setShowDepositForm] = useState(false);
  const [depAmount, setDepAmount] = useState('');
  const [depMethod, setDepMethod] = useState<'bank' | 'cash'>('bank');
  const [depNote, setDepNote] = useState('');

  // Link-Back Navigation Stack inside Drawer
  const [navStack, setNavStack] = useState<Array<{ target: ErpDetailTarget; code: string }>>([]);

  // Debt settlement inline form
  const [debtPayAmount, setDebtPayAmount] = useState('');
  const [debtPayMethod, setDebtPayMethod] = useState<'bank' | 'cash'>('bank');
  const [debtPayNote, setDebtPayNote] = useState('');

  // Customer & Vendor Portal Share Modal
  const [portalSharePayload, setPortalSharePayload] =
    useState<ErpPortalDocumentPayload | null>(null);

  const activeTransfer =
    target?.type === 'transfer'
      ? (state.warehouseTransfers || []).find((t) => t.id === target.id)
      : undefined;

  useEffect(() => {
    if (!target) {
      setNavStack([]);
      return;
    }
    setNotice(null);
    setScanFeedback(null);
    setScanInput('');
    setShowDepositForm(false);
    setDepAmount('');
    setDepNote('');
    setDebtPayAmount('');
    setDebtPayNote('');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  useEffect(() => {
    if (!activeTransfer) return;
    setTrScheduledDate(activeTransfer.scheduledDate || '');
    setTrPriority(activeTransfer.priority || 'normal');
    setTrCarrierName(activeTransfer.carrierName || '');
    setTrDriverName(activeTransfer.driverName || '');
    setTrDriverPhone(activeTransfer.driverPhone || '');
    setTrVehiclePlate(activeTransfer.vehiclePlate || '');
    setTrAddress(activeTransfer.expectedDeliveryAddress || '');
    setTrNote(activeTransfer.note || '');
    const map: Record<string, TransferLineDraft> = {};
    for (const l of activeTransfer.lines) {
      map[l.id] = {
        doneQty: l.doneQty > 0 ? l.doneQty : l.demandQty,
        lotNumber: l.lotNumber || '',
        mfgDate: l.mfgDate || new Date().toISOString().slice(0, 10),
        expiryDate: l.expiryDate || '',
        binCode: l.binCode || '',
      };
    }
    setTrLineDrafts(map);
    setTrCreateBackorder(false);
    setTrTab('operations');
  }, [activeTransfer?.id, activeTransfer?.status]);

  if (!target) return null;

  const approval =
    target.type === 'approval'
      ? (state.approvals || []).find((a) => a.id === target.id)
      : undefined;
  const esignDoc =
    target.type === 'esign'
      ? (state.esignDocs || []).find((d) => d.id === target.id)
      : undefined;
  const mo =
    target.type === 'mo'
      ? (state.manufacturingOrders || []).find((m) => m.id === target.id)
      : undefined;
  const rfq =
    target.type === 'rfq' ? (state.rfqs || []).find((r) => r.id === target.id) : undefined;
  const maint =
    target.type === 'maintenance'
      ? (state.maintenanceRequests || []).find((m) => m.id === target.id)
      : undefined;
  const transfer = activeTransfer;
  const salesOrder =
    target.type === 'so'
      ? (state.salesOrders || []).find((s) => s.id === target.id)
      : undefined;
  const debtEntry =
    target.type === 'debt'
      ? (state.debtEntries || []).find((d) => d.id === target.id)
      : undefined;
  const journalEntry =
    target.type === 'journal'
      ? (state.journalEntries || []).find((j) => j.id === target.id)
      : undefined;
  const cashTx =
    target.type === 'cash'
      ? (state.cashTransactions || []).find((c) => c.id === target.id)
      : undefined;

  if (
    !approval &&
    !esignDoc &&
    !mo &&
    !rfq &&
    !maint &&
    !transfer &&
    !salesOrder &&
    !debtEntry &&
    !journalEntry &&
    !cashTx
  ) {
    return null;
  }

  const moduleId: ErpSubModuleId =
    target.type === 'approval'
      ? 'approvals'
      : target.type === 'esign'
        ? 'esign'
        : target.type === 'mo'
          ? 'mrp_qc'
          : target.type === 'rfq'
            ? 'procurement_rfq'
            : target.type === 'transfer'
              ? 'warehouse_wms'
              : target.type === 'so'
                ? 'sales_fmcg'
                : target.type === 'debt' || target.type === 'journal'
                  ? 'accounting_gl'
                  : target.type === 'cash'
                    ? 'cash_treasury'
                    : 'maintenance';

  const recordId = target.id;
  const recordCode =
    approval?.code ||
    esignDoc?.code ||
    mo?.code ||
    rfq?.code ||
    maint?.code ||
    transfer?.code ||
    salesOrder?.code ||
    debtEntry?.code ||
    journalEntry?.code ||
    cashTx?.code ||
    recordId;

  const transferDirLabel =
    transfer?.direction === 'inbound_po'
      ? 'Phiếu Nhập kho theo PO'
      : transfer?.direction === 'outbound_so'
        ? 'Phiếu Xuất kho theo SO (FEFO)'
        : 'Lệnh Điều chuyển Nội bộ';

  const recordTitle =
    approval?.title ||
    esignDoc?.title ||
    (mo ? `${mo.productName} (${mo.productSku})` : '') ||
    (rfq ? `${rfq.itemName} (${rfq.requestedQty.toLocaleString('vi-VN')} ${rfq.unit})` : '') ||
    (maint ? `${maint.equipmentName} — ${maint.issueSummary}` : '') ||
    (transfer ? `${transferDirLabel} — ${transfer.partnerName}` : '') ||
    (salesOrder ? `Đơn Bán hàng — ${salesOrder.customerName}` : '') ||
    (debtEntry
      ? `${debtEntry.type === 'receivable' ? 'Phải thu Khách hàng (TK 131)' : 'Phải trả Nhà cung cấp (TK 331)'} — ${debtEntry.partnerName}`
      : '') ||
    (journalEntry ? `Bút toán Sổ cái — ${journalEntry.description}` : '') ||
    (cashTx
      ? `${cashTx.direction === 'in' ? 'Phiếu Thu quỹ' : 'Phiếu Chi quỹ'} — ${cashTx.description}`
      : '');

  const linkedNotes = (state.recordNotes || []).filter(
    (n) => n.recordId === recordId || n.recordCode === recordCode
  );
  const linkedActivities = (state.scheduledActivities || []).filter(
    (a) => a.recordId === recordId || a.recordCode === recordCode
  );
  const openActivitiesCount = linkedActivities.filter((a) => a.status === 'open').length;

  const linkedStockMoves = transfer
    ? (state.stockMoves || []).filter(
        (m) =>
          m.referenceCode === transfer.sourceDocCode ||
          m.referenceCode === transfer.code ||
          (m.note || '').includes(transfer.code)
      )
    : [];

  const warehouseBinsForTransfer = transfer
    ? (state.warehouseBins || []).filter((b) => b.warehouseId === transfer.warehouseId)
    : [];

  const getValidAvailableStock = (sku: string, warehouseId?: string): { inWh: number; total: number } => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const key = sku.toUpperCase();
    let inWh = 0;
    let total = 0;
    for (const lot of state.stockLots || []) {
      if (lot.sku.toUpperCase() !== key) continue;
      if (lot.qtyOnHand <= 0) continue;
      if (lot.expiryDate && lot.expiryDate < todayIso) continue;
      total += lot.qtyOnHand;
      if (warehouseId && lot.warehouseId === warehouseId) {
        inWh += lot.qtyOnHand;
      }
    }
    return {
      inWh: Math.round(inWh * 1000) / 1000,
      total: Math.round(total * 1000) / 1000,
    };
  };

  const runAction = async (
    url: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    okMsg: string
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
        setNotice({ type: 'err', text: errorText || 'Không thể thực hiện thao tác.' });
        return false;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({ type: 'ok', text: okMsg });
      return true;
    } catch {
      setNotice({ type: 'err', text: 'Không thể kết nối máy chủ ERP.' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Barcode / QR Scan Handler for Pending Warehouse Transfer Picking / Receiving
  const handleBarcodeScan = (rawCode: string) => {
    if (!transfer || transfer.status !== 'pending') return;
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    const todayIso = new Date().toISOString().slice(0, 10);

    // Match against productCatalog barcode -> SKU, direct SKU, or lotNumber in stockLots / transfer lines
    const catMatch = (state.productCatalog || []).find(
      (p) => (p.barcode && p.barcode.toUpperCase() === code) || p.sku.toUpperCase() === code
    );
    const lotMatch = (state.stockLots || []).find(
      (l) => l.lotNumber.toUpperCase() === code
    );

    // Block expired lot immediately
    if (lotMatch && lotMatch.expiryDate && lotMatch.expiryDate < todayIso) {
      setScanFeedback({
        type: 'err',
        text: `CHẶN LÔ HẾT HẠN: Lô ${lotMatch.lotNumber} (${lotMatch.sku}) đã hết HSD ngày ${lotMatch.expiryDate}!`,
      });
      setScanInput('');
      return;
    }

    const targetSku = catMatch?.sku || lotMatch?.sku || code;
    const matchedLine = transfer.lines.find(
      (l) =>
        l.sku.toUpperCase() === targetSku.toUpperCase() ||
        (l.lotNumber && l.lotNumber.toUpperCase() === code)
    );

    if (!matchedLine) {
      setScanFeedback({
        type: 'err',
        text: `Không khớp mã "${code}" với bất kỳ dòng hàng nào trong phiếu ${transfer.code}.`,
      });
      setScanInput('');
      return;
    }

    const curDraft = trLineDrafts[matchedLine.id] || {
      doneQty: matchedLine.doneQty || 0,
      lotNumber: matchedLine.lotNumber || '',
      mfgDate: matchedLine.mfgDate || todayIso,
      expiryDate: matchedLine.expiryDate || '',
      binCode: matchedLine.binCode || '',
    };

    const nextExp = lotMatch?.expiryDate || curDraft.expiryDate;
    if (nextExp && nextExp < todayIso) {
      setScanFeedback({
        type: 'err',
        text: `CHẶN HÀNG HẾT HSD: Dòng ${matchedLine.sku} có hạn sử dụng ${nextExp} đã quá hạn!`,
      });
      setScanInput('');
      return;
    }

    const nextDone = curDraft.doneQty + 1;
    setTrLineDrafts((prev) => ({
      ...prev,
      [matchedLine.id]: {
        ...curDraft,
        doneQty: nextDone,
        lotNumber: lotMatch?.lotNumber || curDraft.lotNumber,
        expiryDate: nextExp,
      },
    }));
    setScanFeedback({
      type: 'ok',
      text: `Đã quét +1 ${matchedLine.sku} (${matchedLine.productName}) → Thực hiện: ${nextDone} / ${matchedLine.demandQty} ${matchedLine.unit}${lotMatch ? ` · Lô ${lotMatch.lotNumber}` : ''}.`,
    });
    setScanInput('');
  };

  const handleCameraScan = async () => {
    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!DetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setScanFeedback({
        type: 'err',
        text: 'Trình duyệt hiện tại chưa hỗ trợ Camera BarcodeDetector — hãy dùng đầu đọc mã vạch USB/Bluetooth hoặc nhập tay mã rồi nhấn Enter.',
      });
      return;
    }
    setCameraBusy(true);
    setScanFeedback({ type: 'ok', text: 'Đang mở camera quét mã vạch (tự tắt sau 8 giây)...' });
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      const detector = new DetectorCtor({
        formats: ['ean_13', 'code_128', 'qr_code', 'ean_8', 'code_39'],
      });
      const started = Date.now();
      let foundCode = '';
      while (Date.now() - started < 8000 && !foundCode) {
        const codes = await detector.detect(video);
        if (codes[0]?.rawValue) {
          foundCode = codes[0].rawValue;
          break;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
      if (foundCode) {
        handleBarcodeScan(foundCode);
      } else {
        setScanFeedback({
          type: 'err',
          text: 'Chưa nhận diện được mã vạch qua camera. Hãy thử lại hoặc quét bằng máy đọc mã vạch.',
        });
      }
    } catch {
      setScanFeedback({
        type: 'err',
        text: 'Không thể truy cập camera thiết bị. Vui lòng cấp quyền camera hoặc quét bằng máy đọc mã vạch.',
      });
    } finally {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      setCameraBusy(false);
    }
  };

  const handleRecordDeposit = async (docType: 'so' | 'po', docId: string, docCode: string) => {
    const amt = Math.round(Number(depAmount) || 0);
    if (amt <= 0) {
      setNotice({ type: 'err', text: 'Vui lòng nhập số tiền đặt cọc / thanh toán đợt lớn hơn 0.' });
      return;
    }
    const ok = await runAction(
      '/api/erp/orders/deposit',
      'POST',
      {
        docType,
        docId,
        amountVnd: amt,
        method: depMethod,
        note: depNote.trim(),
      },
      `Đã ghi nhận ${docType === 'so' ? 'thu cọc / đợt thanh toán' : 'chi cọc / tạm ứng NCC'} ${fmtVnd(amt)} cho ${docCode} (đồng bộ GL, Công nợ & Sổ quỹ).`
    );
    if (ok) {
      setShowDepositForm(false);
      setDepAmount('');
      setDepNote('');
    }
  };

  // Link-Back Drawer Navigation helpers
  const navigateDrawer = (next: ErpDetailTarget) => {
    if (!onSelectTarget) return;
    if (next.type === target.type && next.id === target.id) return;
    setNavStack((prev) => [...prev.slice(-7), { target, code: recordCode }]);
    onSelectTarget(next);
  };

  const goBackDrawer = () => {
    if (!onSelectTarget || navStack.length === 0) return;
    const prevItem = navStack[navStack.length - 1];
    setNavStack((prev) => prev.slice(0, -1));
    onSelectTarget(prevItem.target);
  };

  // 1-Click Cross-Order Creation: SO -> Linked PO (Mua bù) & PO -> Linked SO (Bán thẳng)
  const handleCreateLinkedPoFromSo = async (so: ErpSalesOrder) => {
    setBusy(true);
    setNotice(null);
    try {
      const defaultVendor =
        (state.vendorPricelists || [])[0]?.vendorName ||
        (state.rfqs || []).find((r) => r.vendorName)?.vendorName ||
        'NCC Tổng Cung ứng NEXO';
      const poLines = so.lines.map((l) => {
        const cat = (state.productCatalog || []).find((p) => p.sku === l.sku);
        const unitCost =
          cat?.standardCostVnd || Math.max(1000, Math.round(l.unitPriceVnd * 0.72));
        return {
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          qty: l.qty + (l.bonusQty || 0),
          unitPriceVnd: unitCost,
        };
      });
      const res = await memberAuthFetch('/api/erp/rfqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vendorName: defaultVendor,
          warehouseId: so.warehouseId,
          referenceCode: so.code,
          note: `Đơn Mua bù liên kết trực tiếp từ Đơn Bán ${so.code} (${so.customerName})`,
          autoIssuePo: true,
          lines: poLines,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        rfq?: ErpRfqRecord;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không thể tạo Đơn Mua (PO) liên kết.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      const createdPo = data?.rfq || data?.state?.rfqs?.[0];
      setNotice({
        type: 'ok',
        text: `Đã tạo Đơn Mua ${createdPo?.code || ''} liên kết ${so.code} (đồng bộ Phiếu nhập kho & Công nợ AP 331).`,
      });
      if (createdPo && onSelectTarget) {
        navigateDrawer({ type: 'rfq', id: createdPo.id });
      }
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối khi tạo PO liên kết.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLinkedSoFromPo = async (po: ErpRfqRecord) => {
    setBusy(true);
    setNotice(null);
    try {
      const baseLines =
        po.lines && po.lines.length > 0
          ? po.lines.map((l) => {
              const cat = (state.productCatalog || []).find((p) => p.sku === l.sku);
              return {
                sku: l.sku,
                productName: l.productName,
                unit: l.unit,
                qty: l.qty,
                bonusQty: 0,
                unitPriceVnd:
                  cat?.baseListPriceVnd ||
                  Math.max(1000, Math.round(l.unitPriceVnd * 1.28)),
                discountPct: 0,
              };
            })
          : [
              {
                sku: po.sku,
                productName: po.itemName,
                unit: po.unit,
                qty: po.poQty || po.requestedQty || 1,
                bonusQty: 0,
                unitPriceVnd: Math.max(1000, Math.round((po.poUnitPriceVnd || 100000) * 1.28)),
                discountPct: 0,
              },
            ];
      const res = await memberAuthFetch('/api/erp/sales-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: `Khách hàng phân phối (${po.code})`,
          warehouseId: po.warehouseId || state.warehouses?.[0]?.id,
          channel: 'distributor_gt',
          paymentTerms: 'net_15',
          note: `Đơn Bán liên kết từ Đơn Mua ${po.code} (${po.vendorName || po.itemName})`,
          autoConfirm: false,
          lines: baseLines,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        order?: ErpSalesOrder;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không thể tạo Đơn Bán (SO) liên kết.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      const createdSo = data?.order || data?.state?.salesOrders?.[0];
      setNotice({
        type: 'ok',
        text: `Đã tạo Đơn Bán nháp ${createdSo?.code || ''} liên kết với ${po.code}.`,
      });
      if (createdSo && onSelectTarget) {
        navigateDrawer({ type: 'so', id: createdSo.id });
      }
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối khi tạo SO liên kết.' });
    } finally {
      setBusy(false);
    }
  };

  // Resolve contextual Link-Back origins for current record
  const originBacklinks: OriginDocumentLink[] = [];
  const pushBacklink = (lnk: OriginDocumentLink | null) => {
    if (!lnk) return;
    if (lnk.target.type === target.type && lnk.target.id === target.id) return;
    if (!originBacklinks.some((b) => b.target.type === lnk.target.type && b.target.id === lnk.target.id)) {
      originBacklinks.push(lnk);
    }
  };

  if (transfer?.sourceDocCode) {
    pushBacklink(resolveTargetByCode(state, transfer.sourceDocCode));
  }
  if (rfq?.referenceCode) {
    pushBacklink(resolveTargetByCode(state, rfq.referenceCode));
  }
  if (debtEntry?.sourceDocCode) {
    pushBacklink(resolveTargetByCode(state, debtEntry.sourceDocCode));
  }
  if (journalEntry) {
    for (const b of resolveJournalBacklinks(state, journalEntry)) {
      pushBacklink(b);
    }
  }
  if (cashTx) {
    if (cashTx.linkedDebtCode) {
      const linkedDebt = (state.debtEntries || []).find((d) => d.code === cashTx.linkedDebtCode);
      if (linkedDebt) {
        pushBacklink({
          target: { type: 'debt', id: linkedDebt.id },
          code: linkedDebt.code,
          label: `Công nợ ${linkedDebt.code}`,
          pillar: 'accounting',
        });
        if (linkedDebt.sourceDocCode) {
          pushBacklink(resolveTargetByCode(state, linkedDebt.sourceDocCode));
        }
      }
    }
    if (cashTx.journalCode) {
      pushBacklink(resolveTargetByCode(state, cashTx.journalCode));
    }
    pushBacklink(resolveTargetByCode(state, cashTx.description));
  }
  if (approval) {
    const linkedPo = (state.rfqs || []).find((r) => r.approvalCode === approval.code);
    if (linkedPo) {
      pushBacklink({
        target: { type: 'rfq', id: linkedPo.id },
        code: linkedPo.code,
        label: `Đơn Mua ${linkedPo.code}`,
        pillar: 'purchase',
      });
    }
    pushBacklink(resolveTargetByCode(state, `${approval.title} ${approval.description}`));
  }

  // Smart Buttons (Cross-module counters + 1-click drill-in with Link Back)
  const smartButtons: Array<{
    key: string;
    label: string;
    value: string | number;
    icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
  }> = [];

  if (transfer) {
    const linkedOrigin = resolveTargetByCode(state, transfer.sourceDocCode);
    const linkedDebt = (state.debtEntries || []).find(
      (d) => d.sourceDocCode === transfer.sourceDocCode
    );
    const linkedJe = transfer.journalCode
      ? (state.journalEntries || []).find((j) => j.code === transfer.journalCode)
      : undefined;

    smartButtons.push(
      {
        key: 'source',
        label:
          transfer.sourceDocType === 'po'
            ? 'Đơn Mua gốc (Link Back)'
            : transfer.sourceDocType === 'so'
              ? 'Đơn Bán gốc (Link Back)'
              : 'Chứng từ gốc',
        value: transfer.sourceDocCode,
        icon: transfer.sourceDocType === 'po' ? ShoppingBag : ShoppingCart,
        onClick: () => {
          if (linkedOrigin) {
            navigateDrawer(linkedOrigin.target);
          } else {
            onClose();
            onNavigateModule(
              transfer.sourceDocType === 'po'
                ? 'procurement_rfq'
                : transfer.sourceDocType === 'so'
                  ? 'sales_fmcg'
                  : 'warehouse_wms'
            );
          }
        },
      },
      {
        key: 'debt',
        label: 'Công nợ 131 / 331',
        value: linkedDebt?.code || 'Chưa tạo',
        icon: Scale,
        onClick: () => {
          if (linkedDebt) navigateDrawer({ type: 'debt', id: linkedDebt.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'gl',
        label: 'Bút toán Sổ cái GL',
        value: transfer.journalCode || 0,
        icon: BookOpenCheck,
        onClick: () => {
          if (linkedJe) navigateDrawer({ type: 'journal', id: linkedJe.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'moves',
        label: 'Thẻ kho phát sinh',
        value: linkedStockMoves.length,
        icon: Layers,
        onClick: () => setTrTab('moves'),
      }
    );
  }

  if (salesOrder) {
    const soGraph = resolveSalesOrderGraph(state, salesOrder);
    const primaryTr = soGraph.transfers[0];
    const primaryDebt = soGraph.debts.find((d) => d.type === 'receivable') || soGraph.debts[0];
    const primaryJe = soGraph.journals[0];
    const primaryPo = soGraph.purchaseOrders[0];
    const primaryCash = soGraph.cashTransactions[0];

    smartButtons.push(
      {
        key: 'wms',
        label: 'Phiếu Xuất kho',
        value: primaryTr ? `${primaryTr.code}${soGraph.transfers.length > 1 ? ` (+${soGraph.transfers.length - 1})` : ''}` : 'Chưa tạo',
        icon: Truck,
        onClick: () => {
          if (primaryTr) navigateDrawer({ type: 'transfer', id: primaryTr.id });
          else {
            onClose();
            onNavigateModule('warehouse_wms');
          }
        },
      },
      {
        key: 'ar',
        label: 'Công nợ AR 131',
        value: primaryDebt?.code || salesOrder.arCode || 0,
        icon: Scale,
        onClick: () => {
          if (primaryDebt) navigateDrawer({ type: 'debt', id: primaryDebt.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'gl',
        label: 'Bút toán GL',
        value: soGraph.journals.length > 0 ? `${soGraph.journals.length} phiếu` : 0,
        icon: BookOpenCheck,
        onClick: () => {
          if (primaryJe) navigateDrawer({ type: 'journal', id: primaryJe.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'po_or_cash',
        label: primaryPo ? 'Đơn Mua PO liên kết' : 'Phiếu Thu / Sổ quỹ',
        value: primaryPo
          ? primaryPo.code
          : primaryCash
            ? `${soGraph.cashTransactions.length} phiếu`
            : 'Chưa có',
        icon: primaryPo ? ShoppingBag : Banknote,
        onClick: () => {
          if (primaryPo) navigateDrawer({ type: 'rfq', id: primaryPo.id });
          else if (primaryCash) navigateDrawer({ type: 'cash', id: primaryCash.id });
          else {
            onClose();
            onNavigateModule('cash_treasury');
          }
        },
      }
    );
  }

  if (rfq) {
    const poGraph = resolvePurchaseOrderGraph(state, rfq);
    const primaryTr = poGraph.transfers[0];
    const primaryDebt = poGraph.debts.find((d) => d.type === 'payable') || poGraph.debts[0];
    const primaryApr = poGraph.approvals[0];
    const primaryJe = poGraph.journals[0];
    const primarySo = poGraph.salesOrders[0];

    smartButtons.push(
      {
        key: 'wms',
        label: 'Phiếu Nhập kho',
        value: primaryTr?.code || rfq.warehouseTransferCode || 'Chưa tạo',
        icon: Package,
        onClick: () => {
          if (primaryTr) navigateDrawer({ type: 'transfer', id: primaryTr.id });
          else {
            onClose();
            onNavigateModule('warehouse_wms');
          }
        },
      },
      {
        key: 'ap',
        label: 'Công nợ AP 331',
        value: primaryDebt?.code || rfq.apCode || 0,
        icon: Scale,
        onClick: () => {
          if (primaryDebt) navigateDrawer({ type: 'debt', id: primaryDebt.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'gl',
        label: 'Bút toán GL',
        value: poGraph.journals.length > 0 ? `${poGraph.journals.length} phiếu` : 0,
        icon: BookOpenCheck,
        onClick: () => {
          if (primaryJe) navigateDrawer({ type: 'journal', id: primaryJe.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'so_or_apr',
        label: primarySo ? 'Đơn Bán SO liên kết' : 'Phiếu duyệt PO',
        value: primarySo ? primarySo.code : primaryApr?.code || rfq.approvalCode || 0,
        icon: primarySo ? ShoppingCart : Stamp,
        onClick: () => {
          if (primarySo) navigateDrawer({ type: 'so', id: primarySo.id });
          else if (primaryApr) navigateDrawer({ type: 'approval', id: primaryApr.id });
          else {
            onClose();
            onNavigateModule('approvals');
          }
        },
      }
    );
  }

  if (debtEntry) {
    const originLnk = resolveTargetByCode(state, debtEntry.sourceDocCode);
    const linkedTr = (state.warehouseTransfers || []).find(
      (t) => t.sourceDocCode === debtEntry.sourceDocCode
    );
    const latestPayJe = debtEntry.payments?.length
      ? (state.journalEntries || []).find(
          (j) => j.code === debtEntry.payments[debtEntry.payments.length - 1]?.journalCode
        )
      : undefined;

    smartButtons.push(
      {
        key: 'origin',
        label: 'Đơn hàng gốc (Link Back)',
        value: debtEntry.sourceDocCode || '—',
        icon: debtEntry.type === 'receivable' ? ShoppingCart : ShoppingBag,
        onClick: () => {
          if (originLnk) navigateDrawer(originLnk.target);
          else {
            onClose();
            onNavigateModule(debtEntry.type === 'receivable' ? 'sales_fmcg' : 'procurement_rfq');
          }
        },
      },
      {
        key: 'wms',
        label: 'Phiếu Kho liên kết',
        value: linkedTr?.code || 'Chưa có',
        icon: Truck,
        onClick: () => {
          if (linkedTr) navigateDrawer({ type: 'transfer', id: linkedTr.id });
          else {
            onClose();
            onNavigateModule('warehouse_wms');
          }
        },
      },
      {
        key: 'pay_gl',
        label: 'Lịch sử Thanh toán',
        value: `${debtEntry.payments?.length || 0} đợt`,
        icon: BookOpenCheck,
        onClick: () => {
          if (latestPayJe) navigateDrawer({ type: 'journal', id: latestPayJe.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      }
    );
  }

  if (journalEntry) {
    const firstBack = originBacklinks[0];
    smartButtons.push(
      {
        key: 'origin',
        label: 'Chứng từ gốc (Link Back)',
        value: firstBack?.code || journalEntry.reference || '—',
        icon: ArrowLeft,
        onClick: () => {
          if (firstBack) navigateDrawer(firstBack.target);
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'gl_ledger',
        label: 'Sổ cái Kế toán',
        value: `${journalEntry.lines.length} dòng Nợ/Có`,
        icon: BookOpenCheck,
        onClick: () => {
          onClose();
          onNavigateModule('accounting_gl');
        },
      }
    );
  }

  if (cashTx) {
    const linkedDebt = cashTx.linkedDebtCode
      ? (state.debtEntries || []).find((d) => d.code === cashTx.linkedDebtCode)
      : undefined;
    const linkedJe = cashTx.journalCode
      ? (state.journalEntries || []).find((j) => j.code === cashTx.journalCode)
      : undefined;
    const originOrder = linkedDebt?.sourceDocCode
      ? resolveTargetByCode(state, linkedDebt.sourceDocCode)
      : resolveTargetByCode(state, cashTx.description);

    smartButtons.push(
      {
        key: 'origin',
        label: 'Đơn hàng gốc (Link Back)',
        value: originOrder?.code || '—',
        icon: originOrder?.pillar === 'purchase' ? ShoppingBag : ShoppingCart,
        onClick: () => {
          if (originOrder) navigateDrawer(originOrder.target);
          else {
            onClose();
            onNavigateModule('cash_treasury');
          }
        },
      },
      {
        key: 'debt',
        label: 'Công nợ liên kết',
        value: linkedDebt?.code || 'Không gắn nợ',
        icon: Scale,
        onClick: () => {
          if (linkedDebt) navigateDrawer({ type: 'debt', id: linkedDebt.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      },
      {
        key: 'gl',
        label: 'Bút toán Sổ cái GL',
        value: linkedJe?.code || cashTx.journalCode || '—',
        icon: BookOpenCheck,
        onClick: () => {
          if (linkedJe) navigateDrawer({ type: 'journal', id: linkedJe.id });
          else {
            onClose();
            onNavigateModule('accounting_gl');
          }
        },
      }
    );
  }

  if (approval) {
    const linkedJe = approval.journalCode
      ? (state.journalEntries || []).find((j) => j.code === approval.journalCode)
      : undefined;
    smartButtons.push({
      key: 'gl',
      label: 'Sổ cái Kế toán',
      value: approval.journalPosted ? approval.journalCode || '1' : '0',
      icon: Scale,
      onClick: () => {
        if (linkedJe) navigateDrawer({ type: 'journal', id: linkedJe.id });
        else {
          onClose();
          onNavigateModule('accounting_gl');
        }
      },
    });
  }
  if (esignDoc) {
    const relatedAprCount = (state.approvals || []).filter(
      (a) => a.description.includes(esignDoc.code) || a.title.includes(esignDoc.title)
    ).length;
    smartButtons.push({
      key: 'apr',
      label: 'Phiếu Phê duyệt',
      value: relatedAprCount,
      icon: Stamp,
      onClick: () => {
        onClose();
        onNavigateModule('approvals');
      },
    });
  }
  if (mo) {
    const qcCount = (state.qcChecks || []).filter((q) => q.referenceCode === mo.code).length;
    smartButtons.push(
      {
        key: 'bom',
        label: 'Định mức BoM',
        value: 1,
        icon: Factory,
        onClick: () => {
          onClose();
          onNavigateModule('mrp_qc');
        },
      },
      {
        key: 'qc',
        label: 'Phiếu QC',
        value: qcCount,
        icon: ClipboardCheck,
        onClick: () => {
          onClose();
          onNavigateModule('mrp_qc');
        },
      },
      {
        key: 'gl',
        label: 'Bút toán Kế toán',
        value: mo.journalPosted ? 1 : 0,
        icon: Scale,
        onClick: () => {
          onClose();
          onNavigateModule('accounting_gl');
        },
      }
    );
  }
  if (maint) {
    smartButtons.push(
      {
        key: 'apr',
        label: 'Phiếu duyệt chi',
        value: maint.approvalCode || 0,
        icon: Stamp,
        onClick: () => {
          onClose();
          onNavigateModule('approvals');
        },
      },
      {
        key: 'gl',
        label: 'Bút toán Chi phí',
        value: maint.journalCode || 0,
        icon: Scale,
        onClick: () => {
          onClose();
          onNavigateModule('accounting_gl');
        },
      }
    );
  }

  smartButtons.push({
    key: 'act',
    label: 'Lịch nhắc mở',
    value: openActivitiesCount,
    icon: CalendarClock,
    onClick: () => setChatterTab('activities'),
  });

  const handlePrint = () => {
    if (approval) printApprovalDocument(approval);
    else if (esignDoc) printESignDocument(esignDoc);
    else if (rfq) printPurchaseOrderDocument(rfq);
    else if (transfer) printWarehouseTransferDocument(transfer);
    else if (salesOrder) printSalesOrderDocument(salesOrder);
    else if (debtEntry) printDebtVoucherDocument(debtEntry);
    else if (journalEntry) printJournalEntryDocument(journalEntry);
    else if (cashTx) printCashVoucherDocument(cashTx);
    else if (mo) {
      const bom = (state.boms || []).find((b) => b.id === mo.bomId);
      printManufacturingOrderDocument(mo, bom);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-3xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                {recordCode}
              </span>
              <span className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-slate-500">
                {transfer
                  ? 'Thông tin chi tiết Phiếu Kho (WMS)'
                  : salesOrder
                    ? 'Hồ sơ chi tiết Đơn Bán hàng (SO)'
                    : rfq
                      ? 'Hồ sơ chi tiết Đơn Mua hàng (PO / RFQ)'
                      : debtEntry
                        ? 'Hồ sơ Công nợ Kế toán (AR 131 / AP 331)'
                        : journalEntry
                          ? 'Chi tiết Bút toán Sổ cái (GL TT200)'
                          : cashTx
                            ? 'Chứng từ Sổ quỹ Tiền mặt / Ngân hàng'
                            : 'Hồ sơ chứng từ chi tiết'}
              </span>
            </div>
            <h2 className="mt-1 text-base font-bold text-slate-900 dark:text-white leading-snug">
              {recordTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(salesOrder || rfq || debtEntry) && (
              <button
                type="button"
                onClick={() => {
                  if (salesOrder) {
                    const soGraph = resolveSalesOrderGraph(state, salesOrder);
                    const linkedAr =
                      soGraph.debts.find((d) => d.type === 'receivable') || soGraph.debts[0];
                    setPortalSharePayload(createSalesOrderPortalPayload(salesOrder, linkedAr));
                  } else if (rfq) {
                    setPortalSharePayload(createPurchaseOrderPortalPayload(rfq));
                  } else if (debtEntry) {
                    setPortalSharePayload(createDebtPortalPayload(debtEntry));
                  }
                }}
                title="Tạo liên kết Portal gửi Khách hàng / Nhà cung cấp (kèm VietQR)"
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50/80 px-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Chia sẻ Portal</span>
              </button>
            )}
            {target.type !== 'maintenance' && (
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">In / PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết chứng từ"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <ErpPortalShareModal
          payload={portalSharePayload}
          onClose={() => setPortalSharePayload(null)}
        />

        {/* Odoo Link-Back & Breadcrumb Navigation Strip */}
        {(navStack.length > 0 || originBacklinks.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/80 px-5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/70">
            {navStack.length > 0 && (
              <button
                type="button"
                onClick={goBackDrawer}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-3 w-3" />
                Quay lại {navStack[navStack.length - 1].code}
              </button>
            )}
            {originBacklinks.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-500 font-medium">Chứng từ gốc (Link Back):</span>
                {originBacklinks.slice(0, 4).map((lnk) => (
                  <button
                    key={`${lnk.target.type}-${lnk.target.id}`}
                    type="button"
                    onClick={() => navigateDrawer(lnk.target)}
                    className="inline-flex h-6.5 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 font-mono-num font-semibold text-slate-800 hover:border-slate-400 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="h-3 w-3 opacity-70" />
                    {lnk.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {notice && (
            <div
              className={`rounded-lg border px-3.5 py-2 text-xs ${
                notice.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Smart Buttons Row */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {smartButtons.map((btn) => {
              const Icon = btn.icon;
              return (
                <button
                  key={btn.key}
                  type="button"
                  onClick={btn.onClick}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left hover:border-slate-300 hover:bg-slate-100 transition-colors cursor-pointer dark:border-slate-800 dark:bg-slate-950/60 dark:hover:bg-slate-800"
                >
                  <Icon className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="font-mono-num text-xs font-bold text-slate-900 dark:text-white truncate">
                      {btn.value}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{btn.label}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Stage Pipeline + Contextual Details */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4 dark:border-slate-800 dark:bg-slate-950/40">
            {/* ==================== WAREHOUSE TRANSFER DETAIL ==================== */}
            {transfer && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ErpStagePipeline
                    currentKey={transfer.status}
                    steps={[
                      { key: 'draft', label: 'Khởi tạo' },
                      { key: 'pending', label: 'Chờ thủ kho xử lý' },
                      {
                        key: transfer.status === 'cancelled' ? 'cancelled' : 'done',
                        label: transfer.status === 'cancelled' ? 'Đã hủy' : 'Hoàn tất & Ghi sổ',
                      },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    {transfer.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const filled: Record<string, TransferLineDraft> = {};
                            for (const l of transfer.lines) {
                              const cur = trLineDrafts[l.id];
                              filled[l.id] = {
                                doneQty: l.demandQty,
                                lotNumber: cur?.lotNumber ?? l.lotNumber ?? '',
                                mfgDate: cur?.mfgDate ?? l.mfgDate ?? new Date().toISOString().slice(0, 10),
                                expiryDate: cur?.expiryDate ?? l.expiryDate ?? '',
                                binCode: cur?.binCode ?? l.binCode ?? '',
                              };
                            }
                            setTrLineDrafts(filled);
                            setNotice({ type: 'ok', text: 'Đã điền đủ SL Thực hiện = SL Đặt cho tất cả dòng.' });
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          Đặt đủ SL
                        </button>
                        {(transfer.direction === 'outbound_so' || transfer.direction === 'internal_transfer') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const fitted: Record<string, TransferLineDraft> = {};
                              let anyShort = false;
                              for (const l of transfer.lines) {
                                const cur = trLineDrafts[l.id];
                                const avail = getValidAvailableStock(l.sku, transfer.warehouseId).total;
                                const qty = Math.min(l.demandQty, Math.floor(avail));
                                if (qty < l.demandQty) anyShort = true;
                                fitted[l.id] = {
                                  doneQty: qty,
                                  lotNumber: cur?.lotNumber ?? l.lotNumber ?? '',
                                  mfgDate: cur?.mfgDate ?? l.mfgDate ?? new Date().toISOString().slice(0, 10),
                                  expiryDate: cur?.expiryDate ?? l.expiryDate ?? '',
                                  binCode: cur?.binCode ?? l.binCode ?? '',
                                };
                              }
                              setTrLineDrafts(fitted);
                              if (anyShort) setTrCreateBackorder(true);
                              setNotice({
                                type: 'ok',
                                text: anyShort
                                  ? 'Đã khớp SL thực xuất theo tồn kho khả dụng (còn hạn) và bật sẵn tách Backorder phần thiếu.'
                                  : 'Tồn kho khả dụng đủ 100% cho tất cả dòng hàng.',
                              });
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 text-xs font-medium text-sky-800 hover:bg-sky-100 cursor-pointer dark:border-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
                          >
                            Khớp tồn thực tế
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            const payloadLines = transfer.lines.map((l) => {
                              const d = trLineDrafts[l.id];
                              return {
                                id: l.id,
                                doneQty: d !== undefined ? d.doneQty : l.doneQty,
                                lotNumber: d?.lotNumber ?? l.lotNumber,
                                mfgDate: d?.mfgDate ?? l.mfgDate,
                                expiryDate: d?.expiryDate ?? l.expiryDate,
                                binCode: d?.binCode ?? l.binCode,
                              };
                            });
                            runAction(
                              `/api/erp/wms/transfers/${transfer.id}`,
                              'PATCH',
                              {
                                scheduledDate: trScheduledDate,
                                priority: trPriority,
                                carrierName: trCarrierName,
                                driverName: trDriverName,
                                driverPhone: trDriverPhone,
                                vehiclePlate: trVehiclePlate,
                                expectedDeliveryAddress: trAddress,
                                note: trNote,
                                lines: payloadLines,
                              },
                              `Đã lưu cập nhật phiếu kho ${transfer.code}.`
                            );
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Lưu nháp
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            const payloadLines = transfer.lines.map((l) => {
                              const d = trLineDrafts[l.id];
                              return {
                                id: l.id,
                                doneQty: d !== undefined ? d.doneQty : l.demandQty,
                                lotNumber: d?.lotNumber ?? l.lotNumber,
                                mfgDate: d?.mfgDate ?? l.mfgDate,
                                expiryDate: d?.expiryDate ?? l.expiryDate,
                              };
                            });
                            await runAction(
                              `/api/erp/wms/transfers/${transfer.id}/validate`,
                              'POST',
                              { lines: payloadLines, createBackorder: trCreateBackorder },
                              `Đã xác nhận thực tế phiếu kho ${transfer.code}, cập nhật thẻ kho XNT, công nợ & bút toán Kế toán.`
                            );
                          }}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Xác nhận Thực tế & Ghi sổ
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Metadata Summary Grid */}
                <div className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Loại phiếu kho:</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
                      {transfer.direction === 'inbound_po' ? (
                        <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
                      ) : transfer.direction === 'outbound_so' ? (
                        <ArrowUpRight className="h-3.5 w-3.5 text-sky-600" />
                      ) : (
                        <ArrowLeftRight className="h-3.5 w-3.5 text-indigo-600" />
                      )}
                      {transferDirLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Đối tác / Chi nhánh:</span>
                    <span className="font-semibold text-slate-900 dark:text-white text-right">
                      {transfer.partnerName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">
                      {transfer.direction === 'inbound_po' ? 'Kho nhận hàng:' : 'Kho xuất hàng:'}
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                      {transfer.warehouseName}
                    </span>
                  </div>
                  {transfer.destWarehouseName ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Kho đích nhận:</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                        {transfer.destWarehouseName}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Ngày dự kiến:</span>
                      {transfer.status === 'pending' ? (
                        <input
                          type="date"
                          value={trScheduledDate}
                          onChange={(e) => setTrScheduledDate(e.target.value)}
                          className="h-7 rounded border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                        />
                      ) : (
                        <span className="font-mono-num font-semibold">{transfer.scheduledDate}</span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Mức ưu tiên:</span>
                    {transfer.status === 'pending' ? (
                      <select
                        value={trPriority}
                        onChange={(e) => setTrPriority(e.target.value as 'normal' | 'urgent')}
                        className="h-7 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="normal">Bình thường</option>
                        <option value="urgent">Khẩn cấp (Ưu tiên xuất/nhập)</option>
                      </select>
                    ) : (
                      <span
                        className={`font-semibold ${
                          transfer.priority === 'urgent'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {transfer.priority === 'urgent' ? 'Khẩn cấp' : 'Bình thường'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Xác nhận bởi:</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {transfer.validatedBy
                        ? `${transfer.validatedBy} (${transfer.validatedAt ? new Date(transfer.validatedAt).toLocaleString('vi-VN') : ''})`
                        : 'Chưa xác nhận'}
                    </span>
                  </div>
                </div>

                {/* Inner Notebook Tabs for Warehouse Transfer */}
                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center gap-4 border-b border-slate-200 text-xs dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setTrTab('operations')}
                      className={`border-b-2 pb-2 font-semibold cursor-pointer ${
                        trTab === 'operations'
                          ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
                          : 'border-transparent text-slate-500'
                      }`}
                    >
                      Chi tiết Dòng hàng & Lô/HSD ({transfer.lines.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrTab('logistics')}
                      className={`border-b-2 pb-2 font-semibold cursor-pointer ${
                        trTab === 'logistics'
                          ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
                          : 'border-transparent text-slate-500'
                      }`}
                    >
                      Vận chuyển, Xe & Ghi chú
                    </button>
                    <button
                      type="button"
                      onClick={() => setTrTab('moves')}
                      className={`border-b-2 pb-2 font-semibold cursor-pointer ${
                        trTab === 'moves'
                          ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
                          : 'border-transparent text-slate-500'
                      }`}
                    >
                      Thẻ kho đã ghi ({linkedStockMoves.length})
                    </button>
                  </div>

                  {trTab === 'operations' && (
                    <div className="mt-3 space-y-2.5">
                      {transfer.status === 'pending' && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="flex flex-wrap items-center gap-2">
                            <ScanBarcode className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
                            <input
                              type="text"
                              value={scanInput}
                              onChange={(e) => setScanInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleBarcodeScan(scanInput);
                                }
                              }}
                              placeholder="Quét mã vạch (EAN-13), mã SKU hoặc số Lô rồi nhấn Enter (+1 SL thực hiện)..."
                              className="h-8 flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              onClick={() => handleBarcodeScan(scanInput)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                            >
                              Quét (+1)
                            </button>
                            <button
                              type="button"
                              disabled={cameraBusy}
                              onClick={handleCameraScan}
                              title="Quét bằng Camera thiết bị"
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                            >
                              <Camera className="h-3.5 w-3.5" />
                              Camera
                            </button>
                          </div>
                          {scanFeedback && (
                            <div
                              className={`mt-1.5 text-[11px] font-medium ${
                                scanFeedback.type === 'ok'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {scanFeedback.text}
                            </div>
                          )}
                        </div>
                      )}
                      {transfer.status === 'pending' &&
                        (() => {
                          const isOutOrInt =
                            transfer.direction === 'outbound_so' ||
                            transfer.direction === 'internal_transfer';
                          const trDeposits = (state.orderDeposits || [])
                            .filter(
                              (d) =>
                                (transfer.sourceDocType === 'so' &&
                                  d.docType === 'so' &&
                                  (d.docId === transfer.sourceDocId || d.docCode === transfer.sourceDocCode)) ||
                                (transfer.sourceDocType === 'po' &&
                                  d.docType === 'po' &&
                                  (d.docId === transfer.sourceDocId || d.docCode === transfer.sourceDocCode))
                            )
                            .reduce((s, d) => s + (d.amountVnd || 0), 0);

                          const shortages = isOutOrInt
                            ? transfer.lines
                                .map((l) => {
                                  const qty = trLineDrafts[l.id]?.doneQty ?? l.demandQty;
                                  const avail = getValidAvailableStock(l.sku, transfer.warehouseId).total;
                                  return { line: l, qty, avail };
                                })
                                .filter((x) => x.qty > x.avail + 0.0001)
                            : [];
                          const hasPartial = transfer.lines.some((l) => {
                            const qty = trLineDrafts[l.id]?.doneQty ?? l.demandQty;
                            return qty < l.demandQty;
                          });

                          return (
                            <>
                              {trDeposits > 0 && (
                                <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
                                  <strong>
                                    {transfer.sourceDocType === 'so' ? 'Khách hàng đã đặt cọc:' : 'Đã chi tạm ứng NCC:'}
                                  </strong>{' '}
                                  <span className="font-mono-num font-bold">{fmtVnd(trDeposits)}</span> — Hệ thống sẽ tự động cấn trừ vào công nợ{' '}
                                  {transfer.sourceDocType === 'so' ? 'AR 131' : 'AP 331'} dựa trên số lượng thực tế xác nhận dưới đây.
                                </div>
                              )}
                              {shortages.length > 0 && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                                  <span>
                                    <strong>Chặn xuất vượt tồn:</strong>{' '}
                                    {shortages
                                      .map((s) => `${s.line.sku} (muốn xuất ${s.qty}, tồn còn hạn ${s.avail})`)
                                      .join(' · ')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const fitted: Record<string, TransferLineDraft> = { ...trLineDrafts };
                                      for (const l of transfer.lines) {
                                        const cur = fitted[l.id];
                                        const avail = getValidAvailableStock(l.sku, transfer.warehouseId).total;
                                        fitted[l.id] = {
                                          doneQty: Math.min(l.demandQty, Math.floor(avail)),
                                          lotNumber: cur?.lotNumber ?? l.lotNumber ?? '',
                                          mfgDate: cur?.mfgDate ?? l.mfgDate ?? new Date().toISOString().slice(0, 10),
                                          expiryDate: cur?.expiryDate ?? l.expiryDate ?? '',
                                          binCode: cur?.binCode ?? l.binCode ?? '',
                                        };
                                      }
                                      setTrLineDrafts(fitted);
                                      setTrCreateBackorder(true);
                                    }}
                                    className="rounded-md bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800 cursor-pointer shrink-0"
                                  >
                                    Tự khớp theo tồn thực tế
                                  </button>
                                </div>
                              )}
                              {hasPartial &&
                                (transfer.direction === 'inbound_po' || transfer.direction === 'outbound_so') && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                                    <span>
                                      Thực tế ít hơn số lượng đặt — Công nợ & Doanh thu/Giá trị nhập chỉ hạch toán đúng phần thực tế.
                                    </span>
                                    <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer select-none shrink-0">
                                      <input
                                        type="checkbox"
                                        checked={trCreateBackorder}
                                        onChange={(e) => setTrCreateBackorder(e.target.checked)}
                                        className="rounded border-amber-400"
                                      />
                                      Tách phiếu phần thiếu (Backorder)
                                    </label>
                                  </div>
                                )}
                            </>
                          );
                        })()}
                    <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                          <tr>
                            <th className="px-2.5 py-2 font-medium">SKU / Sản phẩm</th>
                            <th className="px-2 py-2 font-medium">Kệ / Bin</th>
                            <th className="px-2 py-2 font-medium">Số Lô (Lot)</th>
                            <th className="px-2 py-2 font-medium">Hạn SD</th>
                            {(transfer.direction === 'outbound_so' || transfer.direction === 'internal_transfer') &&
                              transfer.status === 'pending' && (
                                <th className="px-2 py-2 text-right font-medium">Tồn khả dụng</th>
                              )}
                            <th className="px-2 py-2 text-right font-medium">Yêu cầu</th>
                            <th className="px-2 py-2 text-right font-medium">Thực hiện</th>
                            <th className="px-2.5 py-2 text-right font-medium">Giá trị vốn</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {transfer.lines.map((l) => {
                            const d = trLineDrafts[l.id] || {
                              doneQty: l.doneQty > 0 ? l.doneQty : l.demandQty,
                              lotNumber: l.lotNumber || '',
                              mfgDate: l.mfgDate || '',
                              expiryDate: l.expiryDate || '',
                              binCode: l.binCode || '',
                            };
                            const editable = transfer.status === 'pending';
                            const isOutOrInt =
                              transfer.direction === 'outbound_so' ||
                              transfer.direction === 'internal_transfer';
                            const effQty = editable ? d.doneQty : l.doneQty;
                            const avail = isOutOrInt
                              ? getValidAvailableStock(l.sku, transfer.warehouseId).total
                              : 0;
                            const isShort = editable && isOutOrInt && effQty > avail + 0.0001;
                            return (
                              <tr key={l.id} className={isShort ? 'bg-rose-50/50 dark:bg-rose-950/20' : ''}>
                                <td className="px-2.5 py-2">
                                  <div className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                                    {l.sku}
                                  </div>
                                  <div className="text-[11px] text-slate-500">{l.productName}</div>
                                </td>
                                <td className="px-2 py-1.5">
                                  {editable ? (
                                    <input
                                      type="text"
                                      list={`bins-${transfer.id}`}
                                      value={d.binCode}
                                      onChange={(e) =>
                                        setTrLineDrafts((p) => ({
                                          ...p,
                                          [l.id]: { ...d, binCode: e.target.value.toUpperCase() },
                                        }))
                                      }
                                      placeholder="Kệ A1"
                                      className="h-7 w-20 rounded border border-slate-200 bg-white px-1.5 font-mono-num text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                    />
                                  ) : (
                                    <span className="font-mono-num text-slate-600 dark:text-slate-400">
                                      {l.binCode || '—'}
                                    </span>
                                  )}
                                </td>
                                <td className="px-2 py-1.5">
                                  {editable ? (
                                    <input
                                      type="text"
                                      value={d.lotNumber}
                                      onChange={(e) =>
                                        setTrLineDrafts((p) => ({
                                          ...p,
                                          [l.id]: { ...d, lotNumber: e.target.value.toUpperCase() },
                                        }))
                                      }
                                      placeholder="LOT-..."
                                      className="h-7 w-28 rounded border border-slate-200 bg-white px-1.5 font-mono-num text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                    />
                                  ) : (
                                    <span className="font-mono-num text-slate-700 dark:text-slate-300">
                                      {l.lotNumber || 'FEFO tự động'}
                                    </span>
                                  )}
                                </td>
                                <td className="px-2 py-1.5">
                                  {editable && transfer.direction === 'inbound_po' ? (
                                    <input
                                      type="date"
                                      value={d.expiryDate}
                                      onChange={(e) =>
                                        setTrLineDrafts((p) => ({
                                          ...p,
                                          [l.id]: { ...d, expiryDate: e.target.value },
                                        }))
                                      }
                                      className="h-7 rounded border border-slate-200 bg-white px-1.5 font-mono-num text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                    />
                                  ) : (
                                    <span className="font-mono-num text-slate-600 dark:text-slate-400">
                                      {l.expiryDate || '—'}
                                    </span>
                                  )}
                                </td>
                                {isOutOrInt && editable && (
                                  <td className="px-2 py-2 text-right font-mono-num tabular-nums">
                                    <span
                                      className={
                                        isShort
                                          ? 'font-bold text-rose-600 dark:text-rose-400'
                                          : 'font-semibold text-emerald-700 dark:text-emerald-400'
                                      }
                                    >
                                      {avail.toLocaleString('vi-VN')} {l.unit}
                                    </span>
                                  </td>
                                )}
                                <td className="px-2 py-2 text-right font-mono-num tabular-nums">
                                  {l.demandQty.toLocaleString('vi-VN')} {l.unit}
                                </td>
                                <td className="px-2 py-1.5 text-right">
                                  {editable ? (
                                    <input
                                      type="number"
                                      min={0}
                                      max={isOutOrInt ? l.demandQty : undefined}
                                      value={d.doneQty}
                                      onChange={(e) => {
                                        const raw = Math.max(0, Number(e.target.value) || 0);
                                        const bounded = isOutOrInt ? Math.min(l.demandQty, raw) : raw;
                                        setTrLineDrafts((p) => ({
                                          ...p,
                                          [l.id]: {
                                            ...d,
                                            doneQty: bounded,
                                          },
                                        }));
                                      }}
                                      className={`h-7 w-16 rounded border px-1.5 text-right font-mono-num text-[11px] dark:bg-slate-900 ${
                                        isShort
                                          ? 'border-rose-400 bg-rose-50 text-rose-800 dark:border-rose-700 dark:text-rose-300'
                                          : 'border-slate-200 bg-white dark:border-slate-700'
                                      }`}
                                    />
                                  ) : (
                                    <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                      {l.doneQty.toLocaleString('vi-VN')} {l.unit}
                                    </span>
                                  )}
                                </td>
                                <td className="px-2.5 py-2 text-right font-mono-num tabular-nums font-medium">
                                  {fmtVnd(effQty * (l.unitCostVnd || 0))}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      <datalist id={`bins-${transfer.id}`}>
                        {warehouseBinsForTransfer.map((b) => (
                          <option key={b.id} value={b.code}>
                            {b.zoneType} — {b.assignedSkus.join(', ') || 'Chưa gán SKU'}
                          </option>
                        ))}
                      </datalist>
                    </div>
                    </div>
                  )}

                  {trTab === 'logistics' && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Đơn vị vận chuyển / Nhà xe
                        </label>
                        <input
                          type="text"
                          disabled={transfer.status !== 'pending'}
                          value={trCarrierName}
                          onChange={(e) => setTrCarrierName(e.target.value)}
                          placeholder="VD: Xe tải NEXO 2.5T / Giao Hàng Nhanh..."
                          className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Biển số xe giao / nhận
                        </label>
                        <input
                          type="text"
                          disabled={transfer.status !== 'pending'}
                          value={trVehiclePlate}
                          onChange={(e) => setTrVehiclePlate(e.target.value.toUpperCase())}
                          placeholder="VD: 51C-882.19"
                          className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Tên tài xế / Người giao nhận
                        </label>
                        <input
                          type="text"
                          disabled={transfer.status !== 'pending'}
                          value={trDriverName}
                          onChange={(e) => setTrDriverName(e.target.value)}
                          placeholder="Họ tên tài xế"
                          className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          SĐT tài xế
                        </label>
                        <input
                          type="text"
                          disabled={transfer.status !== 'pending'}
                          value={trDriverPhone}
                          onChange={(e) => setTrDriverPhone(e.target.value)}
                          placeholder="09xx..."
                          className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Địa chỉ giao / nhận hàng
                        </label>
                        <input
                          type="text"
                          disabled={transfer.status !== 'pending'}
                          value={trAddress}
                          onChange={(e) => setTrAddress(e.target.value)}
                          placeholder="Địa chỉ kho nhận hoặc điểm giao đại lý..."
                          className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Ghi chú phiếu kho
                        </label>
                        <textarea
                          rows={2}
                          disabled={transfer.status !== 'pending'}
                          value={trNote}
                          onChange={(e) => setTrNote(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>
                    </div>
                  )}

                  {trTab === 'moves' && (
                    <div className="mt-3">
                      {linkedStockMoves.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-800">
                          Chưa có dòng thẻ kho nào được ghi nhận cho phiếu này (hãy bấm "Xác nhận Kho & Ghi sổ" để ghi thẻ kho).
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                              <tr>
                                <th className="px-2.5 py-2 font-medium">Mã Thẻ</th>
                                <th className="px-2 py-2 font-medium">Ngày</th>
                                <th className="px-2 py-2 font-medium">SKU / Lô</th>
                                <th className="px-2 py-2 text-right font-medium">Nhập</th>
                                <th className="px-2 py-2 text-right font-medium">Xuất</th>
                                <th className="px-2.5 py-2 text-right font-medium">Giá trị vốn</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                              {linkedStockMoves.map((mv) => (
                                <tr key={mv.id}>
                                  <td className="px-2.5 py-2 font-mono-num font-semibold">{mv.code}</td>
                                  <td className="px-2 py-2 font-mono-num text-slate-500">{mv.date}</td>
                                  <td className="px-2 py-2">
                                    <span className="font-mono-num font-medium">{mv.sku}</span>
                                    <span className="ml-1 text-[11px] text-slate-500">({mv.lotNumber})</span>
                                  </td>
                                  <td className="px-2 py-2 text-right font-mono-num text-emerald-700 dark:text-emerald-400">
                                    {mv.qtyIn > 0 ? `+${mv.qtyIn}` : '—'}
                                  </td>
                                  <td className="px-2 py-2 text-right font-mono-num text-rose-600 dark:text-rose-400">
                                    {mv.qtyOut > 0 ? `-${mv.qtyOut}` : '—'}
                                  </td>
                                  <td className="px-2.5 py-2 text-right font-mono-num tabular-nums">
                                    {fmtVnd(mv.totalCostVnd)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ==================== SALES ORDER DETAIL ==================== */}
            {salesOrder && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ErpStagePipeline
                    currentKey={
                      salesOrder.paymentStatus === 'paid' && salesOrder.deliveryStatus === 'delivered'
                        ? 'paid'
                        : salesOrder.deliveryStatus === 'delivered' || salesOrder.deliveryStatus === 'partial'
                          ? 'delivered'
                          : salesOrder.status === 'confirmed'
                            ? 'confirmed'
                            : 'draft'
                    }
                    steps={[
                      { key: 'draft', label: 'Nháp' },
                      { key: 'confirmed', label: 'Chờ kho xuất' },
                      {
                        key: 'delivered',
                        label: salesOrder.deliveryStatus === 'partial' ? 'Xuất 1 phần & AR 131' : 'Đã xuất & AR 131',
                      },
                      { key: 'paid', label: 'Đã thu đủ' },
                    ]}
                  />

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          `/api/erp/sales-orders/${salesOrder.id}/duplicate`,
                          'POST',
                          {},
                          `Đã nhân bản nhanh đơn ${salesOrder.code} sang một Đơn Bán hàng Nháp mới.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Nhân bản
                    </button>
                    {salesOrder.status === 'draft' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            `/api/erp/sales-orders/${salesOrder.id}/confirm`,
                            'POST',
                            {},
                            `Đã xác nhận đơn ${salesOrder.code} và tạo lệnh chờ xuất kho FEFO (Doanh thu & AR 131 sẽ ghi nhận theo SL thực xuất).`
                          )
                        }
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Xác nhận SO
                      </button>
                    )}
                    {salesOrder.status === 'confirmed' && salesOrder.deliveryStatus !== 'delivered' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(
                            `/api/erp/sales/orders/${salesOrder.id}/partial-deliver`,
                            'POST',
                            { deliverPct: 70 },
                            `Đã giao đợt 70% theo FEFO cho ${salesOrder.code} và tách Backorder 30%.`
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        Giao 70% + Backorder
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Khách hàng:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {salesOrder.customerName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Kênh phân phối:</span>{' '}
                    <span className="font-semibold">
                      {SO_CHANNEL_LABELS[salesOrder.channel] || salesOrder.channel}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Kho xuất hàng:</span>{' '}
                    <span className="font-medium">{salesOrder.warehouseName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Điều khoản / Hạn TT:</span>{' '}
                    <span className="font-mono-num font-medium">
                      {SO_TERMS_LABELS[salesOrder.paymentTerms] || salesOrder.paymentTerms} · {salesOrder.dueDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">NV Kinh doanh:</span>{' '}
                    <span className="font-medium">{salesOrder.salesRep}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Điện thoại:</span>{' '}
                    <span className="font-mono-num">{salesOrder.customerPhone || '—'}</span>
                  </div>
                  {salesOrder.deliveryAddress && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">Địa chỉ giao hàng:</span>{' '}
                      <span className="font-medium">{salesOrder.deliveryAddress}</span>
                    </div>
                  )}
                  {salesOrder.pricelistCode && (
                    <div>
                      <span className="text-slate-500">Bảng giá áp dụng:</span>{' '}
                      <span className="font-mono-num font-semibold">{salesOrder.pricelistCode}</span>
                    </div>
                  )}
                  {salesOrder.shippingMethod && (
                    <div>
                      <span className="text-slate-500">Vận chuyển:</span>{' '}
                      <span>{salesOrder.shippingMethod}</span>
                    </div>
                  )}
                </div>

                {/* SO Lines Table */}
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                      <tr>
                        <th className="px-2.5 py-2 font-medium">SKU / Sản phẩm</th>
                        <th className="px-2 py-2 text-right font-medium">SL + KM</th>
                        <th className="px-2 py-2 text-right font-medium">Đơn giá</th>
                        <th className="px-2 py-2 text-right font-medium">CK</th>
                        <th className="px-2.5 py-2 text-right font-medium">Thành tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {salesOrder.lines.map((l) => (
                        <tr key={l.id}>
                          <td className="px-2.5 py-2">
                            <span className="font-mono-num font-semibold">{l.sku}</span> — {l.productName}
                          </td>
                          <td className="px-2 py-2 text-right font-mono-num tabular-nums">
                            {l.qty} {l.unit}
                            {l.bonusQty > 0 ? ` (+${l.bonusQty} KM)` : ''}
                          </td>
                          <td className="px-2 py-2 text-right font-mono-num tabular-nums">
                            {fmtVnd(l.unitPriceVnd)}
                          </td>
                          <td className="px-2 py-2 text-right font-mono-num tabular-nums">
                            {l.discountPct > 0 ? `${l.discountPct}%` : '—'}
                          </td>
                          <td className="px-2.5 py-2 text-right font-mono-num font-semibold tabular-nums">
                            {fmtVnd(l.lineTotalVnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end">
                  <div className="w-full sm:w-72 space-y-1 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Tạm tính:</span>
                      <span className="font-mono-num tabular-nums">{fmtVnd(salesOrder.subtotalVnd)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Chiết khấu:</span>
                      <span className="font-mono-num tabular-nums text-rose-600">
                        -{fmtVnd(salesOrder.discountVnd)}
                      </span>
                    </div>
                    {(salesOrder.taxVnd || 0) > 0 && (
                      <div className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>Thuế GTGT ({salesOrder.vatRatePct || 0}%):</span>
                        <span className="font-mono-num tabular-nums">{fmtVnd(salesOrder.taxVnd || 0)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-slate-900 dark:border-slate-700 dark:text-white">
                      <span>Tổng cộng:</span>
                      <span className="font-mono-num tabular-nums">{fmtVnd(salesOrder.totalVnd)}</span>
                    </div>
                  </div>
                </div>

                {/* Partial Deposits / Prepayments & 4-Metric Actual Reconciliation on SO */}
                {(() => {
                  const soDeposits = (state.orderDeposits || []).filter(
                    (d) => d.docType === 'so' && (d.docId === salesOrder.id || d.docCode === salesOrder.code)
                  );
                  const linkedAr = (state.debtEntries || []).find(
                    (d) =>
                      d.type === 'receivable' &&
                      (d.code === salesOrder.arCode || d.sourceDocCode === salesOrder.code)
                  );
                  const totalDeposited = soDeposits.reduce((s, d) => s + d.amountVnd, 0);
                  const actualBilled = linkedAr?.totalAmountVnd ?? salesOrder.actualDeliveredTotalVnd ?? 0;
                  const totalPaid = linkedAr ? linkedAr.paidAmountVnd : totalDeposited;
                  const remainingActual = linkedAr
                    ? linkedAr.remainingAmountVnd
                    : Math.max(0, salesOrder.totalVnd - totalDeposited);
                  const overpaidRefund = linkedAr?.overpaidAmountVnd ?? salesOrder.overpaidRefundVnd ?? 0;
                  const hasShipped =
                    salesOrder.deliveryStatus === 'delivered' ||
                    salesOrder.deliveryStatus === 'partial' ||
                    actualBilled > 0;

                  return (
                    <div className="rounded-lg border border-slate-200 p-3 text-xs space-y-2.5 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            Đối soát Đặt cọc & Thực xuất thu tiền (TK 131 · Sổ quỹ)
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {hasShipped
                              ? 'Công nợ phải thu được tính chính xác theo số lượng thực xuất và tự động trừ tiền cọc.'
                              : 'Có thể thu tiền cọc / trả trước ngay bây giờ — tự động cấn trừ khi kho xác nhận thực xuất.'}
                          </div>
                        </div>
                        {salesOrder.status !== 'cancelled' && remainingActual > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowDepositForm((v) => !v);
                              if (!depAmount) {
                                setDepAmount(
                                  String(
                                    hasShipped
                                      ? remainingActual
                                      : Math.round(salesOrder.totalVnd * 0.3)
                                  )
                                );
                              }
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            {showDepositForm ? 'Đóng form' : hasShipped ? 'Thu tiền đợt' : 'Thu tiền cọc / Trả trước'}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="text-[10px] text-slate-500">Giá trị đặt hàng</div>
                          <div className="mt-0.5 font-mono-num font-bold tabular-nums text-slate-900 dark:text-white">
                            {fmtVnd(salesOrder.totalVnd)}
                          </div>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="text-[10px] text-slate-500">Thực xuất (AR 131)</div>
                          <div className="mt-0.5 font-mono-num font-bold tabular-nums text-sky-700 dark:text-sky-400">
                            {hasShipped ? fmtVnd(actualBilled) : 'Chưa xuất kho'}
                          </div>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="text-[10px] text-slate-500">Đã cọc / Đã thu</div>
                          <div className="mt-0.5 font-mono-num font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {fmtVnd(totalPaid)}
                          </div>
                        </div>
                        <div
                          className={`rounded-md border p-2 ${
                            overpaidRefund > 0
                              ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30'
                              : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
                          }`}
                        >
                          <div className="text-[10px] text-slate-500">
                            {overpaidRefund > 0
                              ? 'Cọc thừa cần hoàn/cấn trừ'
                              : hasShipped
                                ? 'Còn phải thu thực tế'
                                : 'Dự kiến còn lại'}
                          </div>
                          <div
                            className={`mt-0.5 font-mono-num font-bold tabular-nums ${
                              overpaidRefund > 0
                                ? 'text-amber-700 dark:text-amber-400'
                                : remainingActual > 0
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {overpaidRefund > 0 ? fmtVnd(overpaidRefund) : fmtVnd(remainingActual)}
                          </div>
                        </div>
                      </div>

                      {showDepositForm && (
                        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-slate-500">Chọn nhanh:</span>
                            {[
                              { label: 'Cọc 30%', val: Math.round(salesOrder.totalVnd * 0.3), note: 'Thu tiền cọc 30%' },
                              { label: 'Cọc 50%', val: Math.round(salesOrder.totalVnd * 0.5), note: 'Thu tiền cọc 50%' },
                              {
                                label: hasShipped ? 'Thu đủ phần còn lại' : 'Trả trước 100%',
                                val: remainingActual,
                                note: hasShipped ? 'Thanh toán phần còn lại theo thực xuất' : 'Khách trả trước 100%',
                              },
                            ].map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => {
                                  setDepAmount(String(Math.min(remainingActual, preset.val)));
                                  setDepNote(preset.note);
                                }}
                                className="rounded border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                            <input
                              type="number"
                              min={1000}
                              step={10000}
                              value={depAmount}
                              onChange={(e) => setDepAmount(e.target.value)}
                              placeholder="Số tiền (VNĐ)"
                              className="sm:col-span-4 h-8 rounded border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <select
                              value={depMethod}
                              onChange={(e) => setDepMethod(e.target.value as 'bank' | 'cash')}
                              className="sm:col-span-3 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                            >
                              <option value="bank">Chuyển khoản (112)</option>
                              <option value="cash">Tiền mặt (111)</option>
                            </select>
                            <input
                              type="text"
                              value={depNote}
                              onChange={(e) => setDepNote(e.target.value)}
                              placeholder="Ghi chú (VD: Cọc 30%)"
                              className="sm:col-span-3 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRecordDeposit('so', salesOrder.id, salesOrder.code)}
                              className="sm:col-span-2 h-8 rounded bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                            >
                              Ghi sổ
                            </button>
                          </div>
                        </div>
                      )}

                      {soDeposits.length > 0 && (
                        <div className="divide-y divide-slate-200 border-t border-slate-200 pt-1 dark:divide-slate-800 dark:border-slate-800">
                          {soDeposits.map((d) => (
                            <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                              <div>
                                <span className="font-mono-num font-semibold">{d.code}</span>
                                <span className="ml-1.5 text-slate-500">
                                  {d.date} · {d.method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'} · GL {d.journalCode}
                                </span>
                                {d.note && <span className="ml-1.5 text-slate-500">— {d.note}</span>}
                              </div>
                              <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                                +{fmtVnd(d.amountVnd)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 4-Way Traceability Panel for Sales Order */}
                <ErpOrderTraceabilityPanel
                  mode="so"
                  salesOrder={salesOrder}
                  state={state}
                  busy={busy}
                  onSelectTarget={navigateDrawer}
                  onNavigateModule={(sub) => {
                    onClose();
                    onNavigateModule(sub);
                  }}
                  onCreateLinkedPoFromSo={handleCreateLinkedPoFromSo}
                />
              </>
            )}

            {approval && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ErpStagePipeline
                    rejected={approval.status === 'rejected'}
                    currentKey={approval.status}
                    steps={[
                      { key: 'pending_l1', label: 'Chờ Cấp 1' },
                      ...(approval.approverLevel2
                        ? [{ key: 'pending_l2', label: 'Chờ Cấp 2' }]
                        : []),
                      ...(approval.approverLevel3
                        ? [{ key: 'pending_l3', label: 'Chờ Cấp 3' }]
                        : []),
                      ...(approval.status === 'needs_revision'
                        ? [{ key: 'needs_revision', label: 'Cần điều chỉnh' }]
                        : []),
                      {
                        key: approval.status === 'rejected' ? 'rejected' : 'approved',
                        label: approval.status === 'rejected' ? 'Từ chối' : 'Đã duyệt',
                      },
                    ]}
                  />
                  {isManager &&
                    (approval.status === 'pending_l1' ||
                      approval.status === 'pending_l2' ||
                      approval.status === 'pending_l3') && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              `/api/erp/approvals/${approval.id}/decide`,
                              'PATCH',
                              { decision: 'revision_requested', note: 'Đề nghị bổ sung chứng từ & điều chỉnh lại thông tin.' },
                              `Đã trả phiếu ${approval.code} về yêu cầu điều chỉnh.`
                            )
                          }
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        >
                          Yêu cầu điều chỉnh
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              `/api/erp/approvals/${approval.id}/decide`,
                              'PATCH',
                              { decision: 'approved', note: 'Phê duyệt từ màn hình chi tiết.' },
                              `Đã phê duyệt phiếu ${approval.code}.`
                            )
                          }
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Phê duyệt ngay
                        </button>
                      </div>
                    )}
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Người đề xuất:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {approval.requesterName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Phòng ban:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {approval.department}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Giá trị:</span>{' '}
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {fmtVnd(approval.amountVnd)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Hạn cần:</span>{' '}
                    <span className="font-mono-num font-semibold text-slate-900 dark:text-white">
                      {approval.neededByDate}
                    </span>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {approval.description}
                </p>
              </>
            )}

            {esignDoc && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      esignDoc.status === 'signed'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {esignDoc.status === 'signed' ? (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        Đã ký xác thực SHA-256
                      </>
                    ) : (
                      <>
                        <FileSignature className="h-4 w-4" />
                        Đang chờ ký điện tử
                      </>
                    )}
                  </span>
                  {esignDoc.status !== 'signed' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          `/api/erp/esign/${esignDoc.id}/send-approval`,
                          'POST',
                          {},
                          `Đã chuyển văn bản ${esignDoc.code} sang luồng Phê duyệt.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Trình Phê duyệt
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Đối tác:</span>{' '}
                    <span className="font-semibold">{esignDoc.counterpartyName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Người phát hành:</span>{' '}
                    <span className="font-semibold">{esignDoc.createdBy}</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-slate-50 p-3 text-xs whitespace-pre-line text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                  {esignDoc.content}
                </div>
                {esignDoc.verificationHash && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 font-mono-num text-[11px] text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300 break-all">
                    SHA-256: {esignDoc.verificationHash}
                  </div>
                )}
              </>
            )}

            {mo && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ErpStagePipeline
                    currentKey={mo.status}
                    steps={[
                      { key: 'draft', label: 'Nháp' },
                      { key: 'in_progress', label: 'Đang SX' },
                      { key: 'qc_pending', label: 'Chờ QC' },
                      { key: 'done', label: 'Hoàn thành' },
                    ]}
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          `/api/erp/manufacturing-orders/${mo.id}/duplicate`,
                          'POST',
                          {},
                          `Đã nhân bản lệnh ${mo.code} thành bản nháp mới.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Nhân bản
                    </button>
                    {mo.status !== 'done' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          const next =
                            mo.status === 'draft'
                              ? 'in_progress'
                              : mo.status === 'in_progress'
                                ? 'qc_pending'
                                : 'done';
                          runAction(
                            `/api/erp/manufacturing-orders/${mo.id}`,
                            'PATCH',
                            {
                              status: next,
                              producedQty: next === 'done' ? mo.plannedQty : mo.producedQty,
                            },
                            `Đã chuyển lệnh ${mo.code} sang bước tiếp theo.`
                          );
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        Chuyển bước
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">SL Kế hoạch / Đạt:</span>{' '}
                    <span className="font-mono-num font-bold">
                      {mo.plannedQty.toLocaleString('vi-VN')} / {mo.producedQty.toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tổng giá thành:</span>{' '}
                    <span className="font-mono-num font-bold">{fmtVnd(mo.totalCostVnd)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Phụ trách:</span>{' '}
                    <span className="font-semibold">{mo.assignee}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Hạn hoàn thành:</span>{' '}
                    <span className="font-mono-num font-semibold">{mo.dueDate}</span>
                  </div>
                </div>
              </>
            )}

            {rfq && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ErpStagePipeline
                    currentKey={rfq.status}
                    steps={[
                      { key: 'comparing', label: 'So sánh' },
                      { key: 'po_issued', label: 'Đã lập PO' },
                      { key: 'received', label: 'Nhập kho' },
                      { key: 'matched_paid', label: 'Đã khớp' },
                    ]}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          `/api/erp/rfqs/${rfq.id}/duplicate`,
                          'POST',
                          {},
                          `Đã nhân bản nhanh đơn mua ${rfq.code} sang một phiếu RFQ/PO mới.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Nhân bản
                    </button>
                    <span className="font-mono-num text-sm font-bold text-slate-900 dark:text-white">
                      {fmtVnd(rfq.totalVnd || rfq.poQty * rfq.poUnitPriceVnd)}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Nhà cung cấp:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {rfq.vendorName || rfq.quotes.find((q) => q.selected)?.vendorName || 'Đang so sánh'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Kho nhận:</span>{' '}
                    <span className="font-medium">{rfq.warehouseName || 'Kho Tổng Trung tâm'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">SKU / Tổng SL:</span>{' '}
                    <span className="font-mono-num font-semibold">
                      {rfq.sku} · {rfq.poQty.toLocaleString('vi-VN')} {rfq.unit}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Đối khớp 3 chiều:</span>{' '}
                    <span className="font-semibold">
                      {rfq.threeWayStatus === 'matched'
                        ? 'Khớp 100%'
                        : rfq.threeWayStatus === 'discrepancy'
                          ? 'Chênh lệch'
                          : 'Chờ nhập & hóa đơn'}
                    </span>
                  </div>
                  {rfq.expectedDate && (
                    <div>
                      <span className="text-slate-500">Ngày giao dự kiến:</span>{' '}
                      <span className="font-mono-num">{rfq.expectedDate}</span>
                    </div>
                  )}
                  {rfq.buyerName && (
                    <div>
                      <span className="text-slate-500">Phụ trách mua:</span>{' '}
                      <span>{rfq.buyerName}</span>
                    </div>
                  )}
                </div>

                {rfq.lines && rfq.lines.length > 0 && (
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                        <tr>
                          <th className="px-2.5 py-2 font-medium">SKU / Vật tư</th>
                          <th className="px-2 py-2 text-right font-medium">SL đặt</th>
                          <th className="px-2 py-2 text-right font-medium">Đơn giá</th>
                          <th className="px-2.5 py-2 text-right font-medium">Thành tiền</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {rfq.lines.map((pl) => (
                          <tr key={pl.id}>
                            <td className="px-2.5 py-2">
                              <span className="font-mono-num font-semibold">{pl.sku}</span> — {pl.productName}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num tabular-nums">
                              {pl.qty.toLocaleString('vi-VN')} {pl.unit}
                            </td>
                            <td className="px-2 py-2 text-right font-mono-num tabular-nums">
                              {fmtVnd(pl.unitPriceVnd)}
                            </td>
                            <td className="px-2.5 py-2 text-right font-mono-num font-semibold tabular-nums">
                              {fmtVnd(pl.lineTotalVnd)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Partial Vendor Deposit / Prepayment & 4-Metric Actual Reconciliation on PO */}
                {(() => {
                  const poDeposits = (state.orderDeposits || []).filter(
                    (d) => d.docType === 'po' && (d.docId === rfq.id || d.docCode === rfq.code)
                  );
                  const linkedAp = (state.debtEntries || []).find(
                    (d) => d.type === 'payable' && (d.code === rfq.apCode || d.sourceDocCode === rfq.code)
                  );
                  const totalDeposited = poDeposits.reduce((s, d) => s + d.amountVnd, 0);
                  const poTotal =
                    rfq.totalVnd ||
                    Math.round(rfq.poQty * rfq.poUnitPriceVnd * (1 + Number(rfq.vatRatePct || 0) / 100));
                  const actualReceived = linkedAp?.totalAmountVnd ?? rfq.actualReceivedTotalVnd ?? 0;
                  const totalPaid = linkedAp ? linkedAp.paidAmountVnd : totalDeposited;
                  const remainingActual = linkedAp
                    ? linkedAp.remainingAmountVnd
                    : Math.max(0, poTotal - totalDeposited);
                  const overpaidCredit = linkedAp?.overpaidAmountVnd ?? rfq.overpaidCreditVnd ?? 0;
                  const hasReceived = rfq.receivedQty > 0 || actualReceived > 0;

                  return (
                    <div className="rounded-lg border border-slate-200 p-3 text-xs space-y-2.5 dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">
                            Đối soát Tạm ứng & Thực nhập trả NCC (TK 331 · Sổ quỹ)
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {hasReceived
                              ? 'Công nợ phải trả NCC được ghi nhận đúng theo số lượng thực nhập kho và tự động cấn trừ tiền cọc.'
                              : 'Có thể chi cọc / trả trước cho NCC trước khi nhận hàng — tự động trừ vào AP 331 khi kho xác nhận thực nhập.'}
                          </div>
                        </div>
                        {rfq.status !== 'matched_paid' && remainingActual > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowDepositForm((v) => !v);
                              if (!depAmount) {
                                setDepAmount(
                                  String(hasReceived ? remainingActual : Math.round(poTotal * 0.3))
                                );
                              }
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <Banknote className="h-3.5 w-3.5" />
                            {showDepositForm
                              ? 'Đóng form'
                              : hasReceived
                                ? 'Trả tiền NCC'
                                : 'Chi cọc / Trả trước NCC'}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="text-[10px] text-slate-500">Giá trị đặt PO</div>
                          <div className="mt-0.5 font-mono-num font-bold tabular-nums text-slate-900 dark:text-white">
                            {fmtVnd(poTotal)}
                          </div>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="text-[10px] text-slate-500">Thực nhập (AP 331)</div>
                          <div className="mt-0.5 font-mono-num font-bold tabular-nums text-sky-700 dark:text-sky-400">
                            {hasReceived ? fmtVnd(actualReceived) : 'Chưa nhập kho'}
                          </div>
                        </div>
                        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="text-[10px] text-slate-500">Đã ứng / Đã trả NCC</div>
                          <div className="mt-0.5 font-mono-num font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                            {fmtVnd(totalPaid)}
                          </div>
                        </div>
                        <div
                          className={`rounded-md border p-2 ${
                            overpaidCredit > 0
                              ? 'border-amber-200 bg-amber-50/70 dark:border-amber-900 dark:bg-amber-950/30'
                              : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
                          }`}
                        >
                          <div className="text-[10px] text-slate-500">
                            {overpaidCredit > 0
                              ? 'Ứng thừa NCC cần hoàn'
                              : hasReceived
                                ? 'Còn phải trả thực tế'
                                : 'Dự kiến còn lại'}
                          </div>
                          <div
                            className={`mt-0.5 font-mono-num font-bold tabular-nums ${
                              overpaidCredit > 0
                                ? 'text-amber-700 dark:text-amber-400'
                                : remainingActual > 0
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {overpaidCredit > 0 ? fmtVnd(overpaidCredit) : fmtVnd(remainingActual)}
                          </div>
                        </div>
                      </div>

                      {showDepositForm && (
                        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="text-slate-500">Chọn nhanh:</span>
                            {[
                              { label: 'Cọc 30%', val: Math.round(poTotal * 0.3), note: 'Chi cọc 30% cho NCC' },
                              { label: 'Cọc 50%', val: Math.round(poTotal * 0.5), note: 'Chi cọc 50% cho NCC' },
                              {
                                label: hasReceived ? 'Trả đủ phần còn lại' : 'Trả trước 100%',
                                val: remainingActual,
                                note: hasReceived ? 'Thanh toán phần còn lại theo thực nhập' : 'Trả trước 100% cho NCC',
                              },
                            ].map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => {
                                  setDepAmount(String(Math.min(remainingActual, preset.val)));
                                  setDepNote(preset.note);
                                }}
                                className="rounded border border-slate-200 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                            <input
                              type="number"
                              min={1000}
                              step={10000}
                              value={depAmount}
                              onChange={(e) => setDepAmount(e.target.value)}
                              placeholder="Số tiền chi (VNĐ)"
                              className="sm:col-span-4 h-8 rounded border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <select
                              value={depMethod}
                              onChange={(e) => setDepMethod(e.target.value as 'bank' | 'cash')}
                              className="sm:col-span-3 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                            >
                              <option value="bank">Chuyển khoản (112)</option>
                              <option value="cash">Tiền mặt (111)</option>
                            </select>
                            <input
                              type="text"
                              value={depNote}
                              onChange={(e) => setDepNote(e.target.value)}
                              placeholder="Ghi chú (VD: Tạm ứng 30%)"
                              className="sm:col-span-3 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRecordDeposit('po', rfq.id, rfq.code)}
                              className="sm:col-span-2 h-8 rounded bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                            >
                              Chi sổ
                            </button>
                          </div>
                        </div>
                      )}

                      {poDeposits.length > 0 && (
                        <div className="divide-y divide-slate-200 border-t border-slate-200 pt-1 dark:divide-slate-800 dark:border-slate-800">
                          {poDeposits.map((d) => (
                            <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                              <div>
                                <span className="font-mono-num font-semibold">{d.code}</span>
                                <span className="ml-1.5 text-slate-500">
                                  {d.date} · {d.method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'} · GL {d.journalCode}
                                </span>
                                {d.note && <span className="ml-1.5 text-slate-500">— {d.note}</span>}
                              </div>
                              <span className="font-mono-num font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                                -{fmtVnd(d.amountVnd)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 4-Way Traceability Panel for Purchase Order */}
                <ErpOrderTraceabilityPanel
                  mode="po"
                  purchaseOrder={rfq}
                  state={state}
                  busy={busy}
                  onSelectTarget={navigateDrawer}
                  onNavigateModule={(sub) => {
                    onClose();
                    onNavigateModule(sub);
                  }}
                  onCreateLinkedSoFromPo={handleCreateLinkedSoFromPo}
                />
              </>
            )}

            {/* ==================== DEBT ENTRY (AR 131 / AP 331) DETAIL ==================== */}
            {debtEntry && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ErpStagePipeline
                    currentKey={debtEntry.status === 'overdue' ? 'open' : debtEntry.status}
                    steps={[
                      { key: 'open', label: debtEntry.status === 'overdue' ? 'Quá hạn TT' : 'Mở công nợ' },
                      { key: 'partial', label: 'Thu/Trả 1 phần' },
                      { key: 'paid', label: 'Đã tất toán' },
                    ]}
                  />
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">Còn phải {debtEntry.type === 'receivable' ? 'thu' : 'trả'}</div>
                    <div className="font-mono-num text-base font-bold tabular-nums text-slate-900 dark:text-white">
                      {fmtVnd(debtEntry.remainingAmountVnd)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Đối tác:</span>{' '}
                    <span className="font-semibold text-slate-900 dark:text-white">{debtEntry.partnerName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tài khoản kế toán:</span>{' '}
                    <span className="font-mono-num font-bold">TK {debtEntry.accountCode}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Tổng giá trị hóa đơn:</span>{' '}
                    <span className="font-mono-num font-semibold tabular-nums">{fmtVnd(debtEntry.totalAmountVnd)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Đã thanh toán:</span>{' '}
                    <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {fmtVnd(debtEntry.paidAmountVnd)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Ngày ghi nhận / Hạn TT:</span>{' '}
                    <span className="font-mono-num">
                      {debtEntry.issueDate} → {debtEntry.dueDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Chứng từ nguồn:</span>{' '}
                    <span className="font-mono-num font-semibold">{debtEntry.sourceDocCode || '—'}</span>
                  </div>
                </div>

                {debtEntry.remainingAmountVnd > 0 && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2 text-xs dark:border-slate-800 dark:bg-slate-950/60">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Ghi nhận {debtEntry.type === 'receivable' ? 'Thu tiền Khách hàng (Nợ 111/112 · Có 131)' : 'Chi trả Nhà cung cấp (Nợ 331 · Có 111/112)'}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="number"
                        min={1000}
                        step={10000}
                        value={debtPayAmount || String(debtEntry.remainingAmountVnd)}
                        onChange={(e) => setDebtPayAmount(e.target.value)}
                        className="sm:col-span-4 h-8 rounded border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <select
                        value={debtPayMethod}
                        onChange={(e) => setDebtPayMethod(e.target.value as 'bank' | 'cash')}
                        className="sm:col-span-3 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="bank">Chuyển khoản (112)</option>
                        <option value="cash">Tiền mặt (111)</option>
                      </select>
                      <input
                        type="text"
                        value={debtPayNote}
                        onChange={(e) => setDebtPayNote(e.target.value)}
                        placeholder="Ghi chú thu/chi..."
                        className="sm:col-span-3 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          const amt = Math.round(
                            Number(debtPayAmount || debtEntry.remainingAmountVnd) || 0
                          );
                          if (amt <= 0) return;
                          await runAction(
                            `/api/erp/debts/${debtEntry.id}/pay`,
                            'POST',
                            {
                              amountVnd: amt,
                              method: debtPayMethod,
                              note: debtPayNote.trim(),
                            },
                            `Đã ghi nhận thanh toán ${fmtVnd(amt)} cho phiếu ${debtEntry.code} và tự động hạch toán Sổ cái.`
                          );
                          setDebtPayAmount('');
                          setDebtPayNote('');
                        }}
                        className="sm:col-span-2 h-8 rounded bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                      >
                        Ghi sổ
                      </button>
                    </div>
                  </div>
                )}

                {(debtEntry.payments || []).length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">
                      Lịch sử đợt thanh toán & Bút toán liên kết ({debtEntry.payments.length})
                    </div>
                    <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {debtEntry.payments.map((p) => {
                        const payJe = (state.journalEntries || []).find((j) => j.code === p.journalCode);
                        return (
                          <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono-num text-slate-500">{p.date}</span>
                              <span>·</span>
                              <span>{p.method === 'cash' ? 'Tiền mặt 111' : 'Ngân hàng 112'}</span>
                              {payJe ? (
                                <button
                                  type="button"
                                  onClick={() => navigateDrawer({ type: 'journal', id: payJe.id })}
                                  className="font-mono-num font-semibold text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
                                >
                                  GL {payJe.code} →
                                </button>
                              ) : (
                                <span className="font-mono-num text-slate-500">GL {p.journalCode}</span>
                              )}
                            </div>
                            <span className="font-mono-num font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                              {fmtVnd(p.amountVnd)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ==================== JOURNAL ENTRY (GL) DETAIL ==================== */}
            {journalEntry && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Đã ghi sổ cái TT200
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono-num text-slate-500">Ngày: {journalEntry.date}</span>
                    {journalEntry.reference && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono-num font-semibold">Tham chiếu: {journalEntry.reference}</span>
                      </>
                    )}
                  </div>
                  {isManager && !journalEntry.reference.startsWith('DAO-') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          `/api/erp/accounting/journals/${journalEntry.id}/reverse`,
                          'POST',
                          {},
                          `Đã tạo bút toán đảo cho ${journalEntry.code}.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap cursor-pointer dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Đảo bút toán
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                      <tr>
                        <th className="px-2.5 py-2 font-medium">TK</th>
                        <th className="px-2.5 py-2 font-medium">Tên tài khoản / Diễn giải</th>
                        <th className="px-2.5 py-2 text-right font-medium">Phát sinh Nợ</th>
                        <th className="px-2.5 py-2 text-right font-medium">Phát sinh Có</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {journalEntry.lines.map((l, idx) => (
                        <tr key={`${l.accountCode}-${idx}`}>
                          <td className="px-2.5 py-2 font-mono-num font-bold">{l.accountCode}</td>
                          <td className="px-2.5 py-2">
                            <div className="font-medium text-slate-900 dark:text-white">{l.accountName}</div>
                            {l.memo && <div className="text-[11px] text-slate-500">{l.memo}</div>}
                          </td>
                          <td className="px-2.5 py-2 text-right font-mono-num tabular-nums">
                            {l.debitVnd > 0 ? fmtVnd(l.debitVnd) : '—'}
                          </td>
                          <td className="px-2.5 py-2 text-right font-mono-num tabular-nums">
                            {l.creditVnd > 0 ? fmtVnd(l.creditVnd) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50/80 font-bold dark:bg-slate-950">
                      <tr>
                        <td colSpan={2} className="px-2.5 py-2 text-right">Tổng cân đối Nợ / Có</td>
                        <td className="px-2.5 py-2 text-right font-mono-num tabular-nums">
                          {fmtVnd(journalEntry.lines.reduce((s, l) => s + l.debitVnd, 0))}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono-num tabular-nums">
                          {fmtVnd(journalEntry.lines.reduce((s, l) => s + l.creditVnd, 0))}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </>
            )}

            {/* ==================== CASH TRANSACTION (PT / PC) DETAIL ==================== */}
            {cashTx && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-500">
                      {cashTx.direction === 'in' ? 'Phiếu Thu tiền vào Quỹ' : 'Phiếu Chi tiền từ Quỹ'}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      Quỹ: <span className="font-semibold text-slate-900 dark:text-white">{cashTx.vaultName}</span>
                    </div>
                  </div>
                  <div
                    className={`font-mono-num text-xl font-bold tabular-nums ${
                      cashTx.direction === 'in'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {cashTx.direction === 'in' ? '+' : '-'}
                    {fmtVnd(cashTx.amountVnd)}
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Ngày hạch toán:</span>{' '}
                    <span className="font-mono-num font-semibold">{cashTx.date}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Số dư quỹ sau GD:</span>{' '}
                    <span className="font-mono-num font-semibold tabular-nums">{fmtVnd(cashTx.balanceAfterVnd)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Người lập phiếu:</span>{' '}
                    <span className="font-semibold">{cashTx.actorName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Bút toán GL:</span>{' '}
                    <span className="font-mono-num font-semibold">{cashTx.journalCode || '—'}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-500">Diễn giải:</span>{' '}
                    <span className="font-medium text-slate-900 dark:text-white">{cashTx.description}</span>
                  </div>
                </div>
              </>
            )}

            {maint && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <ErpStagePipeline
                    currentKey={maint.stage}
                    steps={[
                      { key: 'new', label: 'Mới tiếp nhận' },
                      { key: 'in_progress', label: 'Đang sửa chữa' },
                      { key: 'done', label: 'Hoàn tất' },
                    ]}
                  />
                  {maint.stage !== 'done' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          `/api/erp/maintenance/requests/${maint.id}`,
                          'PATCH',
                          { stage: maint.stage === 'new' ? 'in_progress' : 'done' },
                          `Đã cập nhật phiếu ${maint.code}.`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      {maint.stage === 'new' ? 'Bắt đầu xử lý' : 'Hoàn tất & Ghi sổ'}
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Kỹ thuật viên:</span>{' '}
                    <span className="font-semibold">{maint.technician}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Chi phí dự kiến:</span>{' '}
                    <span className="font-mono-num font-bold">{fmtVnd(maint.estimatedCostVnd)}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Dedicated Record Chatter (Notes & Scheduled Activities) */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/40 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setChatterTab('notes')}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                    chatterTab === 'notes'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Bình luận & Ghi chú ({linkedNotes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setChatterTab('activities')}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                    chatterTab === 'activities'
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  Lịch nhắc việc ({openActivitiesCount})
                </button>
              </div>
            </div>

            {chatterTab === 'notes' ? (
              <div className="p-4 space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setIsInternal(true)}
                      className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium cursor-pointer ${
                        isInternal
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Lock className="h-3 w-3" />
                      Ghi chú nội bộ
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsInternal(false)}
                      className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium cursor-pointer ${
                        !isInternal
                          ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <MessageSquare className="h-3 w-3" />
                      Bình luận trao đổi
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder={
                      isInternal
                        ? 'Viết ghi chú nội bộ cho đồng nghiệp (VD: @Thủ kho kiểm đếm kỹ số lô)...'
                        : 'Nhập bình luận cập nhật tiến độ chứng từ...'
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={busy || !noteBody.trim()}
                      onClick={async () => {
                        const ok = await runAction(
                          '/api/erp/chatter/notes',
                          'POST',
                          {
                            module: moduleId,
                            recordId,
                            recordCode,
                            body: noteBody.trim(),
                            isInternal,
                          },
                          'Đã lưu ghi chú vào lịch sử chứng từ.'
                        );
                        if (ok) setNoteBody('');
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                    >
                      <Send className="h-3 w-3" />
                      Gửi ghi chú
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                  {linkedNotes.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400">
                      Chưa có bình luận hoặc ghi chú nào trên chứng từ này.
                    </div>
                  ) : (
                    linkedNotes.map((n) => (
                      <div key={n.id} className="py-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {n.authorName}
                            </span>
                            {n.isInternal && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                Nội bộ
                              </span>
                            )}
                          </div>
                          <span className="font-mono-num text-[11px] text-slate-400">
                            {new Date(n.createdAt).toLocaleString('vi-VN')}
                          </span>
                        </div>
                        <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">
                          {n.body}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
                  <select
                    value={actType}
                    onChange={(e) =>
                      setActType(e.target.value as ErpScheduledActivity['activityType'])
                    }
                    className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="todo">Việc cần làm</option>
                    <option value="call">Gọi điện trao đổi</option>
                    <option value="email">Gửi email</option>
                    <option value="meeting">Cuộc họp</option>
                  </select>
                  <input
                    type="date"
                    value={actDue}
                    onChange={(e) => setActDue(e.target.value)}
                    className="h-8.5 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="text"
                    value={actAssignee}
                    onChange={(e) => setActAssignee(e.target.value)}
                    placeholder="Người phụ trách"
                    className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={actSummary}
                    onChange={(e) => setActSummary(e.target.value)}
                    placeholder="Nội dung nhắc việc (VD: Gọi nhà xe xác nhận giờ nhận hàng)..."
                    className="h-8.5 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="button"
                    disabled={busy || !actSummary.trim()}
                    onClick={async () => {
                      const ok = await runAction(
                        '/api/erp/chatter/activities',
                        'POST',
                        {
                          module: moduleId,
                          recordId,
                          recordCode,
                          activityType: actType,
                          summary: actSummary.trim(),
                          dueDate: actDue,
                          assigneeName: actAssignee.trim(),
                        },
                        'Đã đặt lịch nhắc việc trên chứng từ.'
                      );
                      if (ok) setActSummary('');
                    }}
                    className="inline-flex h-8.5 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                  >
                    Đặt lịch
                  </button>
                </div>

                <div className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                  {linkedActivities.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400">
                      Chưa có lịch nhắc việc nào được gắn vào chứng từ này.
                    </div>
                  ) : (
                    linkedActivities.map((act) => {
                      const meta = ACTIVITY_TYPE_META[act.activityType];
                      const Icon = meta.icon;
                      const due = getDueTone(act.dueDate, act.status);
                      return (
                        <div
                          key={act.id}
                          className="flex items-center justify-between gap-3 py-2.5 text-xs"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Icon className="mt-0.5 h-3.5 w-3.5 text-slate-500 shrink-0" />
                            <div className="min-w-0">
                              <div
                                className={`font-medium ${
                                  act.status === 'done'
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {act.summary}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                <span>{meta.label}</span>
                                <span>·</span>
                                <span>{act.assigneeName}</span>
                                <span>·</span>
                                <span className={due.cls}>{due.label}</span>
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                `/api/erp/chatter/activities/${act.id}`,
                                'PATCH',
                                { status: act.status === 'done' ? 'open' : 'done' },
                                act.status === 'done'
                                  ? 'Đã mở lại lịch nhắc việc.'
                                  : 'Đã đánh dấu hoàn tất lịch nhắc việc.'
                              )
                            }
                            className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-md border px-2 text-[11px] font-medium cursor-pointer ${
                              act.status === 'done'
                                ? 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {act.status === 'done' ? 'Mở lại' : 'Xong'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
