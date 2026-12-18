import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  FileText,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type { ErpProductType, ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { ErpStagePipeline } from '../ui/CompactTabBar';
import { ErpSmartProductPicker, type SmartProductOption } from './ErpSmartProductPicker';
import {
  ErpPartnerDirectoryPicker,
  type PartnerDirectoryOption,
} from './ErpPartnerDirectoryPicker';

interface ErpPurchaseOrderFormSheetProps {
  state: ErpSuiteState;
  busy: boolean;
  onStateChange?: (next: ErpSuiteState) => void;
  onCancel: () => void;
  onSubmit: (payload: Record<string, unknown>, issueImmediately: boolean) => Promise<boolean>;
}

interface PoDraftLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  unitPriceVnd: number;
  contractPriceVnd?: number;
  note: string;
  customMode?: boolean;
}

interface ExtraQuoteDraft {
  id: string;
  vendorName: string;
  unitPriceVnd: number;
  leadTimeDays: number;
  paymentTerms: string;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const PO_TERMS = [
  { value: 'immediate', label: 'Thanh toán ngay khi nhận hàng' },
  { value: 'net_7', label: 'Công nợ 7 ngày (Net 7)' },
  { value: 'net_15', label: 'Công nợ 15 ngày (Net 15)' },
  { value: 'net_30', label: 'Công nợ 30 ngày (Net 30)' },
];

const PRODUCT_TYPE_TAG: Record<ErpProductType, string> = {
  storable_lot: 'Lô/HSD',
  consumable: 'Tiêu dùng',
  service: 'Dịch vụ',
};

export const ErpPurchaseOrderFormSheet: React.FC<ErpPurchaseOrderFormSheetProps> = ({
  state,
  busy,
  onStateChange,
  onCancel,
  onSubmit,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const defaultExpected = new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
  const warehouses = state.warehouses || [];
  const vendorPricelists = state.vendorPricelists || [];
  const purchaseRequisitions = (state.purchaseRequisitions || []).filter(
    (pr) => pr.status === 'pending' || pr.status === 'approved'
  );

  // Selectable Vendors from Vendor Pricelists + Past RFQs + AP Debts
  const vendorDirectory = useMemo(() => {
    const set = new Set<string>();
    for (const vp of vendorPricelists) {
      if (vp.vendorName) set.add(vp.vendorName);
    }
    for (const r of state.rfqs || []) {
      if (r.vendorName) set.add(r.vendorName);
      for (const q of r.quotes || []) {
        if (q.vendorName) set.add(q.vendorName);
      }
    }
    for (const d of state.debtEntries || []) {
      if (d.type === 'payable' && d.partnerName) set.add(d.partnerName);
    }
    return Array.from(set);
  }, [vendorPricelists, state.rfqs, state.debtEntries]);

  const purchasePartnerOptions = useMemo<PartnerDirectoryOption[]>(() => {
    const out: PartnerDirectoryOption[] = vendorDirectory.map((v, idx) => ({
      id: `erp_vendor_${idx}_${v.toLowerCase()}`,
      name: v,
      source: 'erp_vendor',
    }));
    for (const c of state.franchiseContracts || []) {
      if (c.partnerName) {
        out.push({
          id: `po_franchise_${c.id}`,
          name: c.partnerName,
          phone: c.phone || '',
          code: c.code || '',
          address: c.branchOrRegion || '',
          source: 'erp_customer',
        });
      }
    }
    for (const so of state.salesOrders || []) {
      if (so.customerName) {
        out.push({
          id: `po_so_cust_${so.id}`,
          name: so.customerName,
          phone: so.customerPhone || '',
          code: so.customerCode || '',
          source: 'erp_customer',
        });
      }
    }
    for (const m of state.loyaltyMembers || []) {
      if (m.fullName) {
        out.push({
          id: `po_loyalty_${m.id}`,
          name: m.fullName,
          phone: m.phone || '',
          code: m.id.slice(0, 10).toUpperCase(),
          source: 'loyalty',
        });
      }
    }
    return out;
  }, [vendorDirectory, state.franchiseContracts, state.salesOrders, state.loyaltyMembers]);

  // Selectable Buyers from HRM contracts
  const buyerOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of state.employeeContracts || []) {
      if (c.fullName) set.add(c.fullName);
    }
    return Array.from(set);
  }, [state.employeeContracts]);

  // Combined SKU catalog from productCatalog + stockLots + vendorPricelists + BOM materials
  const skuCatalog = useMemo(() => {
    const map = new Map<
      string,
      {
        sku: string;
        productName: string;
        unit: string;
        productType: ErpProductType;
        lastCostVnd: number;
        stockQty: number;
      }
    >();
    for (const p of state.productCatalog || []) {
      if (!p.active) continue;
      map.set(p.sku, {
        sku: p.sku,
        productName: p.name,
        unit: p.unit,
        productType: p.productType,
        lastCostVnd: p.standardCostVnd,
        stockQty: 0,
      });
    }
    for (const lot of state.stockLots || []) {
      const prev = map.get(lot.sku);
      map.set(lot.sku, {
        sku: lot.sku,
        productName: prev?.productName || lot.productName,
        unit: prev?.unit || lot.unit,
        productType: prev?.productType || 'storable_lot',
        lastCostVnd: lot.unitCostVnd || prev?.lastCostVnd || 0,
        stockQty: (prev?.stockQty || 0) + (lot.qtyOnHand > 0 ? lot.qtyOnHand : 0),
      });
    }
    for (const vp of vendorPricelists) {
      if (!map.has(vp.sku)) {
        map.set(vp.sku, {
          sku: vp.sku,
          productName: vp.productName,
          unit: vp.unit,
          productType: 'storable_lot',
          lastCostVnd: vp.contractPriceVnd,
          stockQty: 0,
        });
      }
    }
    for (const bom of state.boms || []) {
      for (const m of bom.materials || []) {
        if (!map.has(m.materialSku)) {
          map.set(m.materialSku, {
            sku: m.materialSku,
            productName: m.materialName,
            unit: m.unit,
            productType: 'storable_lot',
            lastCostVnd: m.unitCostVnd,
            stockQty: 0,
          });
        }
      }
    }
    return Array.from(map.values());
  }, [state.productCatalog, state.stockLots, vendorPricelists, state.boms]);

  const [vendorName, setVendorName] = useState(vendorDirectory[0] || '');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id || 'wh_dc_hcm');
  const [expectedDate, setExpectedDate] = useState(defaultExpected);
  const [paymentTerms, setPaymentTerms] = useState('net_15');
  const [vatRatePct, setVatRatePct] = useState<number>(8);
  const [buyerName, setBuyerName] = useState(buyerOptions[0] || '');
  const [referenceCode, setReferenceCode] = useState('');
  const [note, setNote] = useState('');
  const [notebookTab, setNotebookTab] = useState<'lines' | 'quotes'>('lines');

  // Reusable PO Templates
  const poTemplates = useMemo(
    () => (state.orderTemplates || []).filter((t) => t.docType === 'purchase_order'),
    [state.orderTemplates]
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  const lookupContractPrice = (sku: string, vName: string): number | undefined => {
    if (!vName.trim()) return undefined;
    const match = vendorPricelists.find(
      (vp) =>
        vp.sku === sku &&
        vp.vendorName.toLowerCase() === vName.trim().toLowerCase() &&
        (!vp.validTo || vp.validTo >= today)
    );
    return match?.contractPriceVnd;
  };

  const firstItem = skuCatalog[0];
  const [lines, setLines] = useState<PoDraftLine[]>([
    {
      id: 'pol_1',
      sku: firstItem?.sku || 'NVL-HAT-ARA',
      productName: firstItem?.productName || 'Hạt nhân Arabica Cầu Đất loại 1',
      unit: firstItem?.unit || 'kg',
      qty: 100,
      unitPriceVnd:
        lookupContractPrice(firstItem?.sku || 'NVL-HAT-ARA', vendorDirectory[0] || '') ||
        firstItem?.lastCostVnd ||
        145000,
      contractPriceVnd: lookupContractPrice(firstItem?.sku || 'NVL-HAT-ARA', vendorDirectory[0] || ''),
      note: '',
    },
  ]);

  // Competing vendor quotes (optional, useful when saving as RFQ to compare)
  const [extraQuotes, setExtraQuotes] = useState<ExtraQuoteDraft[]>([]);

  const handleVendorChange = (nextVendor: string) => {
    setVendorName(nextVendor);
    // Auto-sync contract prices for existing lines
    setLines((prev) =>
      prev.map((l) => {
        const cp = lookupContractPrice(l.sku, nextVendor);
        return {
          ...l,
          contractPriceVnd: cp,
          unitPriceVnd: cp !== undefined ? cp : l.unitPriceVnd,
        };
      })
    );
  };

  const handleLoadFromPr = (refCode: string) => {
    setReferenceCode(refCode);
    const pr = purchaseRequisitions.find((p) => p.code === refCode);
    if (pr) {
      const cp = lookupContractPrice(pr.sku, vendorName);
      setLines([
        {
          id: `pol_pr_${Date.now()}`,
          sku: pr.sku,
          productName: pr.productName,
          unit: pr.unit,
          qty: pr.qty,
          unitPriceVnd: cp || pr.estimatedUnitPriceVnd || 0,
          contractPriceVnd: cp,
          note: `Từ Đề xuất ${pr.code} (${pr.branchName})`,
        },
      ]);
      return;
    }
    const matchedSo = (state.salesOrders || []).find((s) => s.code === refCode);
    if (matchedSo) {
      if (matchedSo.warehouseId) setWarehouseId(matchedSo.warehouseId);
      setNote(`Mua bù liên kết trực tiếp Đơn Bán ${matchedSo.code} (${matchedSo.customerName})`);
      if (matchedSo.lines.length > 0) {
        setLines(
          matchedSo.lines.map((l, idx) => {
            const cat = (state.productCatalog || []).find((p) => p.sku === l.sku);
            const cp = lookupContractPrice(l.sku, vendorName);
            return {
              id: `pol_so_${Date.now()}_${idx}`,
              sku: l.sku,
              productName: l.productName,
              unit: l.unit,
              qty: l.qty + (l.bonusQty || 0),
              unitPriceVnd:
                cp || cat?.standardCostVnd || Math.max(1000, Math.round(l.unitPriceVnd * 0.72)),
              contractPriceVnd: cp,
              note: `Liên kết Đơn Bán ${matchedSo.code}`,
            };
          })
        );
      }
    }
  };

  const handleApplyTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = poTemplates.find((t) => t.id === tplId);
    if (!tpl) return;
    if (tpl.partnerName) setVendorName(tpl.partnerName);
    if (tpl.warehouseId) setWarehouseId(tpl.warehouseId);
    if (tpl.paymentTerms) setPaymentTerms(tpl.paymentTerms);
    if (typeof tpl.vatRatePct === 'number') setVatRatePct(tpl.vatRatePct);
    if (tpl.note) setNote(tpl.note);
    if (tpl.lines && tpl.lines.length > 0) {
      setLines(
        tpl.lines.map((l, idx) => ({
          id: `pol_tpl_${Date.now()}_${idx}`,
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          qty: l.qty,
          unitPriceVnd: l.unitPriceVnd,
          contractPriceVnd: lookupContractPrice(l.sku, tpl.partnerName || vendorName),
          note: '',
        }))
      );
    }
    setTemplateNotice(`Đã nạp mẫu đơn mua "${tpl.name}" (${tpl.lines.length} dòng).`);
  };

  const handleSaveTemplate = async () => {
    const cleanName = templateName.trim() || `Mẫu PO — ${vendorName.trim() || 'Nhập hàng định kỳ'}`;
    const validLines = lines.filter((l) => l.productName.trim() && l.qty > 0);
    if (validLines.length === 0) return;
    setTemplateBusy(true);
    setTemplateNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/order-templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          docType: 'purchase_order',
          partnerName: vendorName.trim(),
          warehouseId,
          paymentTerms,
          vatRatePct,
          note: note.trim(),
          lines: validLines.map((l) => ({
            sku: l.sku.trim().toUpperCase() || 'VT-MOI',
            productName: l.productName.trim(),
            unit: l.unit.trim() || 'cái',
            qty: l.qty,
            bonusQty: 0,
            unitPriceVnd: l.unitPriceVnd,
            discountPct: 0,
          })),
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok || !data?.ok) {
        setTemplateNotice(errorText || data?.error || 'Không thể lưu mẫu đơn mua.');
      } else {
        if (data.state && onStateChange) onStateChange(data.state);
        setShowSaveTemplate(false);
        setTemplateName('');
        setTemplateNotice(`Đã lưu mẫu đơn mua hàng "${cleanName}".`);
      }
    } catch {
      setTemplateNotice('Lỗi kết nối khi lưu mẫu đơn mua.');
    } finally {
      setTemplateBusy(false);
    }
  };

  const subtotalVnd = lines.reduce((s, l) => s + l.qty * l.unitPriceVnd, 0);
  const taxVnd = Math.round(subtotalVnd * (vatRatePct / 100));
  const totalVnd = subtotalVnd + taxVnd;

  const contractBreachCount = lines.filter(
    (l) => l.contractPriceVnd !== undefined && l.unitPriceVnd > l.contractPriceVnd
  ).length;

  const canIssuePo =
    Boolean(vendorName.trim()) && lines.some((l) => l.productName.trim() && l.qty > 0 && l.unitPriceVnd > 0);
  const canSaveRfq = lines.some((l) => l.productName.trim() && l.qty > 0);

  const handleSave = async (issueImmediately: boolean) => {
    if (issueImmediately && !canIssuePo) return;
    if (!issueImmediately && !canSaveRfq) return;
    const validLines = lines
      .filter((l) => l.productName.trim() && l.qty > 0)
      .map((l) => ({
        sku: l.sku.trim().toUpperCase() || 'VT-MOI',
        productName: l.productName.trim(),
        unit: l.unit.trim() || 'cái',
        qty: l.qty,
        unitPriceVnd: l.unitPriceVnd,
        contractPriceVnd: l.contractPriceVnd,
        note: l.note.trim() || undefined,
      }));

    const ok = await onSubmit(
      {
        vendorName: vendorName.trim(),
        warehouseId,
        expectedDate,
        paymentTerms,
        vatRatePct,
        buyerName: buyerName.trim() || undefined,
        referenceCode: referenceCode.trim() || undefined,
        note: note.trim() || undefined,
        lines: validLines,
        quotes: extraQuotes
          .filter((q) => q.vendorName.trim() && q.unitPriceVnd > 0)
          .map((q) => ({
            vendorName: q.vendorName.trim(),
            unitPriceVnd: q.unitPriceVnd,
            leadTimeDays: q.leadTimeDays,
            paymentTerms: q.paymentTerms,
          })),
        autoIssuePo: issueImmediately,
      },
      issueImmediately
    );
    if (ok) onCancel();
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
      {/* Top Action Bar & Pipeline */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Danh sách PO / RFQ
          </button>
          <button
            type="button"
            disabled={busy || !canIssuePo}
            onClick={() => handleSave(true)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Xác nhận PO → Báo Kho & AP 331
          </button>
          <button
            type="button"
            disabled={busy || !canSaveRfq}
            onClick={() => handleSave(false)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Save className="h-3.5 w-3.5" />
            Lưu RFQ So sánh giá
          </button>
        </div>

        <ErpStagePipeline
          currentKey="comparing"
          steps={[
            { key: 'comparing', label: 'Soạn RFQ / Báo giá' },
            { key: 'po_issued', label: 'Đơn Mua (PO) & AP 331' },
            { key: 'received', label: 'Kho nhập hàng' },
            { key: 'matched_paid', label: 'Đối khớp 3 chiều' },
          ]}
        />
      </div>

      {/* Document Sheet Body */}
      <div className="p-5 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Phiếu Đơn Mua Hàng / Yêu Cầu Báo Giá (PO / RFQ)
            </div>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
              Đơn Mua hàng mới · Tự động Báo Kho nhập & Công nợ Phải trả (TK 331)
            </h3>
          </div>
          <div className="font-mono-num text-xs text-slate-500">Ngày lập: {today}</div>
        </div>

        {/* Reusable Purchase Order Template Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-600 dark:text-slate-400">Mẫu đơn mua hàng:</span>
            <select
              value={selectedTemplateId}
              onChange={(e) => handleApplyTemplate(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">-- Nạp nhanh từ Mẫu đơn mua ({poTemplates.length}) --</option>
              {poTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.name} ({t.lines.length} dòng)
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {showSaveTemplate ? (
              <>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="Tên mẫu đơn (VD: Nhập NVL đầu tuần)"
                  className="h-8 w-52 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  disabled={templateBusy}
                  onClick={handleSaveTemplate}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  Lưu mẫu
                </button>
                <button
                  type="button"
                  onClick={() => setShowSaveTemplate(false)}
                  className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Hủy
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setShowSaveTemplate(true)}
                className="inline-flex h-8 items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer dark:text-slate-300 dark:hover:text-white"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Lưu thành Mẫu đơn mua
              </button>
            )}
          </div>
        </div>
        {templateNotice && (
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{templateNotice}</div>
        )}

        {contractBreachCount > 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Cảnh báo Kiểm soát Giá Hợp đồng: Có <strong>{contractBreachCount} dòng hàng</strong> có đơn giá mua
              cao hơn Bảng giá Hợp đồng nguyên tắc đang hiệu lực của NCC <strong>{vendorName}</strong>.
            </span>
          </div>
        )}

        {/* 2-Column Enterprise Form Metadata Grid */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-3.5 lg:grid-cols-2 text-xs">
          {/* Left Column */}
          <div className="space-y-3">
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                NCC / Khách hàng / Thành viên <span className="text-rose-500">*</span>
              </label>
              <div className="col-span-8">
                <ErpPartnerDirectoryPicker
                  mode="purchase"
                  value={vendorName}
                  onChangeName={handleVendorChange}
                  onSelectPartner={(partner) => handleVendorChange(partner.name)}
                  localOptions={purchasePartnerOptions}
                  placeholder="Chọn từ danh bạ NCC, Khách hàng, Thành viên hoặc nhập mới..."
                />
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Liên kết PR / Đơn Bán (SO)
              </label>
              <select
                value={referenceCode}
                onChange={(e) => handleLoadFromPr(e.target.value)}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">-- Không liên kết / Tự nhập chi tiết --</option>
                {purchaseRequisitions.length > 0 && (
                  <optgroup label="Đề xuất mua hàng (PR)">
                    {purchaseRequisitions.map((pr) => (
                      <option key={pr.id} value={pr.code}>
                        {pr.code} — {pr.productName} ({pr.qty} {pr.unit} · {pr.branchName})
                      </option>
                    ))}
                  </optgroup>
                )}
                {(state.salesOrders || []).length > 0 && (
                  <optgroup label="Đơn Bán hàng (SO) cần mua bù">
                    {(state.salesOrders || []).slice(0, 20).map((so) => (
                      <option key={so.id} value={so.code}>
                        {so.code} — {so.customerName} ({so.lines.length} SKU · {Math.round(so.totalVnd).toLocaleString('vi-VN')} đ)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Điều khoản thanh toán
              </label>
              <select
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {PO_TERMS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Người phụ trách mua
              </label>
              <input
                type="text"
                list="erp-po-buyer-list"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                placeholder="Chọn hoặc nhập tên chuyên viên Mua hàng"
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <datalist id="erp-po-buyer-list">
                {buyerOptions.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-3">
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Kho nhận hàng nhập
              </label>
              <select
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Ngày giao hàng dự kiến
              </label>
              <input
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Thuế GTGT đầu vào
              </label>
              <div className="col-span-8 flex items-center gap-2">
                <select
                  value={vatRatePct}
                  onChange={(e) => setVatRatePct(Number(e.target.value))}
                  className="h-9 w-36 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={0}>0% (Miễn thuế)</option>
                  <option value={5}>5% (VAT 5%)</option>
                  <option value={8}>8% (VAT 8%)</option>
                  <option value={10}>10% (VAT 10%)</option>
                </select>
                <span className="text-[11px] text-slate-500">Khấu trừ TK 1331</span>
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Ghi chú giao nhận
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Yêu cầu kiểm QC, chứng từ COA, thời gian giao..."
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        </div>

        {/* Notebook Tabs */}
        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setNotebookTab('lines')}
              className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                notebookTab === 'lines'
                  ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Chi tiết Vật tư / Hàng hóa đặt mua ({lines.length})
            </button>
            <button
              type="button"
              onClick={() => setNotebookTab('quotes')}
              className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                notebookTab === 'quotes'
                  ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
              }`}
            >
              Báo giá NCC so sánh kèm theo ({extraQuotes.length})
            </button>
          </div>

          {notebookTab === 'lines' ? (
            <div className="mt-3 space-y-3">
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                    <tr>
                      <th className="px-2.5 py-2 font-medium min-w-[240px]">SKU / Tên hàng hóa & Vật tư</th>
                      <th className="px-2 py-2 font-medium w-20">ĐVT</th>
                      <th className="px-2 py-2 text-right font-medium w-24">Số lượng</th>
                      <th className="px-2 py-2 text-right font-medium w-32">Đơn giá mua (đ)</th>
                      <th className="px-2.5 py-2 text-right font-medium w-32">Thành tiền</th>
                      <th className="px-2 py-2 font-medium w-36">Ghi chú dòng</th>
                      <th className="px-2 py-2 w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {lines.map((line, idx) => {
                      const cat = skuCatalog.find((s) => s.sku === line.sku);
                      const overContract =
                        line.contractPriceVnd !== undefined && line.unitPriceVnd > line.contractPriceVnd;
                      return (
                        <tr key={line.id} className="align-top hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                          <td className="px-2.5 py-2 space-y-1">
                            {!line.customMode ? (
                              <ErpSmartProductPicker
                                compact
                                selectedSku={line.sku}
                                selectedLabel={line.sku ? `${line.sku} — ${line.productName}` : undefined}
                                options={skuCatalog.map<SmartProductOption>((s) => {
                                  const master = (state.productCatalog || []).find((p) => p.sku === s.sku);
                                  return {
                                    sku: s.sku,
                                    productName: s.productName,
                                    nameEn: master?.nameEn,
                                    barcode: master?.barcode,
                                    unit: s.unit,
                                    categoryLabel: master?.catalogGroup || master?.subCategory,
                                    originRegion: master?.originRegion,
                                    priceVnd: s.lastCostVnd,
                                    stockQty: s.stockQty,
                                    stockLabel: `Tồn: ${s.stockQty} ${s.unit}`,
                                    badgeText: PRODUCT_TYPE_TAG[s.productType],
                                  };
                                })}
                                onSelect={(opt) => {
                                  const found = skuCatalog.find((s) => s.sku === opt.sku);
                                  const cp = lookupContractPrice(opt.sku, vendorName);
                                  setLines((prev) =>
                                    prev.map((it, i) =>
                                      i === idx
                                        ? {
                                            ...it,
                                            sku: opt.sku,
                                            productName: found?.productName || opt.productName,
                                            unit: found?.unit || opt.unit || it.unit,
                                            contractPriceVnd: cp,
                                            unitPriceVnd: cp ?? found?.lastCostVnd ?? opt.priceVnd ?? it.unitPriceVnd,
                                          }
                                        : it
                                    )
                                  );
                                }}
                                onSelectCustom={() =>
                                  setLines((prev) =>
                                    prev.map((it, i) =>
                                      i === idx
                                        ? { ...it, customMode: true, sku: '', productName: '', contractPriceVnd: undefined }
                                        : it
                                    )
                                  )
                                }
                                customOptionLabel="+ Nhập mã vật tư mới tự do..."
                              />
                            ) : (
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  value={line.sku}
                                  onChange={(e) =>
                                    setLines((prev) =>
                                      prev.map((it, i) =>
                                        i === idx ? { ...it, sku: e.target.value.toUpperCase() } : it
                                      )
                                    )
                                  }
                                  placeholder="Mã SKU"
                                  className="h-8 w-24 rounded border border-slate-200 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                                <input
                                  type="text"
                                  value={line.productName}
                                  onChange={(e) =>
                                    setLines((prev) =>
                                      prev.map((it, i) =>
                                        i === idx ? { ...it, productName: e.target.value } : it
                                      )
                                    )
                                  }
                                  placeholder="Tên hàng hóa / nguyên liệu..."
                                  className="h-8 flex-1 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                              </div>
                            )}
                            <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                              {cat && (
                                <span>
                                  Tồn hiện tại: <strong className="font-mono-num">{cat.stockQty} {cat.unit}</strong>
                                </span>
                              )}
                              {line.contractPriceVnd !== undefined && (
                                <span
                                  className={`font-mono-num ${
                                    overContract
                                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                  }`}
                                >
                                  · Giá HĐ NCC: {fmtVnd(line.contractPriceVnd)}
                                  {overContract ? ' (Vượt trần!)' : ' (Khớp HĐ)'}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="text"
                              value={line.unit}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((it, i) => (i === idx ? { ...it, unit: e.target.value } : it))
                                )
                              }
                              className="h-8 w-full rounded border border-slate-200 bg-white px-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={1}
                              value={line.qty}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((it, i) =>
                                    i === idx ? { ...it, qty: Math.max(1, Number(e.target.value) || 1) } : it
                                  )
                                )
                              }
                              className="h-8 w-full rounded border border-slate-200 bg-white px-1.5 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={line.unitPriceVnd}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, unitPriceVnd: Math.max(0, Number(e.target.value) || 0) }
                                      : it
                                  )
                                )
                              }
                              className={`h-8 w-full rounded border bg-white px-1.5 text-right font-mono-num text-xs dark:bg-slate-950 ${
                                overContract
                                  ? 'border-amber-400 text-amber-800 dark:border-amber-600 dark:text-amber-300'
                                  : 'border-slate-200 dark:border-slate-700'
                              }`}
                            />
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono-num font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {fmtVnd(line.qty * line.unitPriceVnd)}
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="text"
                              value={line.note}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((it, i) => (i === idx ? { ...it, note: e.target.value } : it))
                                )
                              }
                              placeholder="Quy cách / HSD..."
                              className="h-8 w-full rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </td>
                          <td className="px-2 py-2 text-center">
                            {lines.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Xóa dòng"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const next = skuCatalog[lines.length % Math.max(1, skuCatalog.length)];
                    const cp = next ? lookupContractPrice(next.sku, vendorName) : undefined;
                    setLines((prev) => [
                      ...prev,
                      {
                        id: `pol_${Date.now()}_${lines.length}`,
                        sku: next?.sku || 'VT-MOI',
                        productName: next?.productName || 'Vật tư mới',
                        unit: next?.unit || 'cái',
                        qty: 50,
                        unitPriceVnd: cp ?? next?.lastCostVnd ?? 100000,
                        contractPriceVnd: cp,
                        note: '',
                      },
                    ]);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm dòng hàng hóa
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      {
                        id: `pol_c_${Date.now()}`,
                        sku: '',
                        productName: '',
                        unit: 'kg',
                        qty: 10,
                        unitPriceVnd: 0,
                        note: '',
                        customMode: true,
                      },
                    ])
                  }
                  className="inline-flex h-8 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer dark:hover:text-slate-200"
                >
                  + Nhập mã vật tư ngoài danh mục
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5 text-xs">
              <p className="text-slate-500">
                Thêm các báo giá Nhà cung cấp khác nếu bạn muốn lưu dưới dạng phiếu RFQ so sánh giá trước khi chốt PO.
              </p>
              {extraQuotes.map((q, idx) => (
                <div
                  key={q.id}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <input
                    type="text"
                    list="erp-po-vendor-list"
                    value={q.vendorName}
                    onChange={(e) =>
                      setExtraQuotes((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, vendorName: e.target.value } : it))
                      )
                    }
                    placeholder="Tên NCC so sánh"
                    className="sm:col-span-4 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    min={0}
                    value={q.unitPriceVnd}
                    onChange={(e) =>
                      setExtraQuotes((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, unitPriceVnd: Math.max(0, Number(e.target.value) || 0) } : it
                        )
                      )
                    }
                    placeholder="Đơn giá BQ (đ)"
                    className="sm:col-span-3 h-8 rounded border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="number"
                    min={1}
                    value={q.leadTimeDays}
                    onChange={(e) =>
                      setExtraQuotes((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, leadTimeDays: Math.max(1, Number(e.target.value) || 1) } : it
                        )
                      )
                    }
                    placeholder="Ngày giao"
                    className="sm:col-span-2 h-8 rounded border border-slate-200 bg-white px-2 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <input
                    type="text"
                    value={q.paymentTerms}
                    onChange={(e) =>
                      setExtraQuotes((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, paymentTerms: e.target.value } : it))
                      )
                    }
                    placeholder="Điều khoản TT"
                    className="sm:col-span-2 h-8 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  />
                  <div className="sm:col-span-1 flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => setExtraQuotes((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setExtraQuotes((prev) => [
                    ...prev,
                    {
                      id: `eq_${Date.now()}`,
                      vendorName: '',
                      unitPriceVnd: 0,
                      leadTimeDays: 4,
                      paymentTerms: 'Công nợ 15 ngày',
                    },
                  ])
                }
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm NCC so sánh
              </button>
            </div>
          )}
        </div>

        {/* Footer Totals */}
        <div className="flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
          <div className="flex-1 max-w-md space-y-1 text-xs text-slate-500">
            <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
              <FileText className="h-3.5 w-3.5" />
              Luồng liên thông tự động khi Xác nhận PO
            </div>
            <p className="leading-relaxed">
              Hệ thống sẽ phát hành phiếu Nhập kho chờ tại kho nhận đã chọn, tạo Công nợ Phải trả (TK 331) theo hạn
              thanh toán và tự động gửi quy trình Phê duyệt nếu tổng giá trị từ 5.000.000 đ trở lên.
            </p>
          </div>

          <div className="w-full sm:w-80 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Tiền hàng trước thuế:</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(subtotalVnd)}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Thuế GTGT đầu vào ({vatRatePct}%):</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(taxVnd)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:text-white">
              <span>Tổng giá trị Đơn Mua:</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(totalVnd)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
