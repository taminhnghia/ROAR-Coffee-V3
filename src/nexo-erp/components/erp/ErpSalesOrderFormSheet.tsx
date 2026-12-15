import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  FileText,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ErpProductType,
  ErpSalesOrder,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { ErpStagePipeline } from '../ui/CompactTabBar';
import { computeClientChannelPrice } from './ErpChannelPricingMarginTab';
import { ErpSmartProductPicker, type SmartProductOption } from './ErpSmartProductPicker';

interface ErpSalesOrderFormSheetProps {
  state: ErpSuiteState;
  busy: boolean;
  onStateChange?: (next: ErpSuiteState) => void;
  onCancel: () => void;
  onSubmit: (payload: Record<string, unknown>, autoConfirm: boolean) => Promise<boolean>;
}

interface SoDraftLine {
  id: string;
  sku: string;
  productName: string;
  unit: string;
  qty: number;
  bonusQty: number;
  unitPriceVnd: number;
  discountPct: number;
  customMode?: boolean;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const CHANNEL_LABELS: Record<ErpSalesOrder['channel'], string> = {
  distributor_gt: 'Đại lý / Kênh GT',
  supermarket_mt: 'Siêu thị / Kênh MT',
  retail_store: 'Chuỗi Cửa hàng Bán lẻ',
  fnb_b2b: 'Khách sỉ F&B / Horeca',
};

const TERMS_OPTIONS: Array<{ value: ErpSalesOrder['paymentTerms']; label: string; days: number }> = [
  { value: 'immediate', label: 'Thanh toán ngay (COD / CK)', days: 0 },
  { value: 'net_7', label: 'Công nợ 7 ngày (Net 7)', days: 7 },
  { value: 'net_15', label: 'Công nợ 15 ngày (Net 15)', days: 15 },
  { value: 'net_30', label: 'Công nợ 30 ngày (Net 30)', days: 30 },
];

const SHIPPING_METHODS = [
  'Xe tải giao hàng nội bộ',
  'Giao nhanh chặng cuối (2h–4h)',
  'Chành xe / Đối tác vận tải tỉnh',
  'Khách hàng tự nhận tại kho',
];

function addDays(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return baseIso;
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

const PRODUCT_TYPE_TAG: Record<ErpProductType, string> = {
  storable_lot: 'Lô/HSD',
  consumable: 'Tiêu dùng',
  service: 'Dịch vụ',
};

export const ErpSalesOrderFormSheet: React.FC<ErpSalesOrderFormSheetProps> = ({
  state,
  busy,
  onStateChange,
  onCancel,
  onSubmit,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const warehouses = state.warehouses || [];
  const stockLots = state.stockLots || [];
  const pricelists = (state.salesPricelists || []).filter((p) => p.active);
  const reservations = (state.stockReservations || []).filter((r) => r.status === 'active');

  // Build selectable customer directory from existing SOs, DMS Dealer Credits, and Loyalty Members
  const customerDirectory = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        phone: string;
        channel: ErpSalesOrder['channel'];
        address: string;
        code: string;
        creditLimitVnd?: number;
        currentDebtVnd?: number;
      }
    >();
    for (const c of state.franchiseContracts || []) {
      const ch: ErpSalesOrder['channel'] =
        c.partnerType === 'key_account_mt'
          ? 'supermarket_mt'
          : c.partnerType === 'franchise'
            ? 'retail_store'
            : 'distributor_gt';
      map.set(c.partnerName.toLowerCase(), {
        name: c.partnerName,
        phone: c.phone || '',
        channel: ch,
        address: c.branchOrRegion || '',
        code: c.code || '',
        creditLimitVnd: c.creditLimitVnd,
        currentDebtVnd: 0,
      });
    }
    for (const so of state.salesOrders || []) {
      const key = so.customerName.toLowerCase();
      const prev = map.get(key);
      map.set(key, {
        name: so.customerName,
        phone: so.customerPhone || prev?.phone || '',
        channel: so.channel || prev?.channel || 'distributor_gt',
        address: so.deliveryAddress || prev?.address || '',
        code: so.customerCode || prev?.code || '',
        creditLimitVnd: prev?.creditLimitVnd,
        currentDebtVnd: prev?.currentDebtVnd,
      });
    }
    for (const m of state.loyaltyMembers || []) {
      const key = m.fullName.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          name: m.fullName,
          phone: m.phone || '',
          channel: 'retail_store',
          address: '',
          code: m.id.slice(0, 10).toUpperCase(),
        });
      }
    }
    return Array.from(map.values());
  }, [state.franchiseContracts, state.salesOrders, state.loyaltyMembers]);

  // Selectable Sales Reps from HRM contracts + Commission Rules + past orders
  const salesRepOptions = useMemo(() => {
    const set = new Set<string>();
    for (const r of state.salesCommissionRules || []) {
      if (r.salesRep) set.add(r.salesRep);
    }
    for (const c of state.employeeContracts || []) {
      if (c.fullName) set.add(c.fullName);
    }
    for (const so of state.salesOrders || []) {
      if (so.salesRep) set.add(so.salesRep);
    }
    return Array.from(set);
  }, [state.salesCommissionRules, state.employeeContracts, state.salesOrders]);

  // Form header fields
  const [selectedCustomerPreset, setSelectedCustomerPreset] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerCode, setCustomerCode] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [channel, setChannel] = useState<ErpSalesOrder['channel']>('distributor_gt');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id || 'wh_dc_hcm');
  const [pricelistCode, setPricelistCode] = useState<string>('');
  const [paymentTerms, setPaymentTerms] = useState<ErpSalesOrder['paymentTerms']>('net_15');
  const [dueDate, setDueDate] = useState(addDays(today, 15));
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(addDays(today, 1));
  const [shippingMethod, setShippingMethod] = useState(SHIPPING_METHODS[0]);
  const [salesRep, setSalesRep] = useState(salesRepOptions[0] || '');
  const [vatRatePct, setVatRatePct] = useState<number>(8);
  const [note, setNote] = useState('');
  const [notebookTab, setNotebookTab] = useState<'lines' | 'delivery'>('lines');

  // Reusable SO templates
  const soTemplates = useMemo(
    () => (state.orderTemplates || []).filter((t) => t.docType === 'sales_order'),
    [state.orderTemplates]
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  const activeChannelConfig = useMemo(
    () => (state.channelPriceConfigs || []).find((c) => c.channel === channel) || null,
    [state.channelPriceConfigs, channel]
  );

  // SKU catalog merging Master Product Catalog (storable_lot / consumable / service) + live Stock Lots
  const skuCatalog = useMemo(() => {
    const map = new Map<
      string,
      {
        sku: string;
        productName: string;
        unit: string;
        productType: ErpProductType;
        standardCostVnd: number;
        baseListPriceVnd: number;
        whAvailableQty: number;
        totalAvailableQty: number;
        nearestExpiry: string;
        suggestedPriceVnd: number;
      }
    >();
    const reservedBySkuWh = new Map<string, number>();
    for (const r of reservations) {
      const k = `${r.sku}__${r.warehouseId}`;
      reservedBySkuWh.set(k, (reservedBySkuWh.get(k) || 0) + r.reservedQty);
    }

    // 1. Seed from Master Product Catalog (includes consumable & service items without warehouse stock)
    for (const p of state.productCatalog || []) {
      if (!p.active) continue;
      const suggested = activeChannelConfig
        ? computeClientChannelPrice(p.standardCostVnd, p.baseListPriceVnd, activeChannelConfig)
        : p.baseListPriceVnd || Math.round(p.standardCostVnd * 1.45);
      map.set(p.sku, {
        sku: p.sku,
        productName: p.name,
        unit: p.unit,
        productType: p.productType,
        standardCostVnd: p.standardCostVnd,
        baseListPriceVnd: p.baseListPriceVnd,
        whAvailableQty: 0,
        totalAvailableQty: 0,
        nearestExpiry: '',
        suggestedPriceVnd: suggested,
      });
    }

    // 2. Merge live stock lots
    for (const lot of stockLots) {
      const valid = !lot.expiryDate || lot.expiryDate >= today;
      const existing = map.get(lot.sku);
      const listFallback = Math.round(lot.unitCostVnd * 1.5);
      const cur = existing || {
        sku: lot.sku,
        productName: lot.productName,
        unit: lot.unit,
        productType: 'storable_lot' as ErpProductType,
        standardCostVnd: lot.unitCostVnd,
        baseListPriceVnd: listFallback,
        whAvailableQty: 0,
        totalAvailableQty: 0,
        nearestExpiry: '',
        suggestedPriceVnd: activeChannelConfig
          ? computeClientChannelPrice(lot.unitCostVnd, listFallback, activeChannelConfig)
          : Math.round(lot.unitCostVnd * 1.45),
      };
      if (valid && lot.qtyOnHand > 0) {
        cur.totalAvailableQty = Math.round((cur.totalAvailableQty + lot.qtyOnHand) * 1000) / 1000;
        if (lot.warehouseId === warehouseId) {
          cur.whAvailableQty = Math.round((cur.whAvailableQty + lot.qtyOnHand) * 1000) / 1000;
          if (lot.expiryDate && (!cur.nearestExpiry || lot.expiryDate < cur.nearestExpiry)) {
            cur.nearestExpiry = lot.expiryDate;
          }
        }
      }
      map.set(lot.sku, cur);
    }

    for (const item of map.values()) {
      const resv = reservedBySkuWh.get(`${item.sku}__${warehouseId}`) || 0;
      item.whAvailableQty = Math.max(0, Math.round((item.whAvailableQty - resv) * 1000) / 1000);
    }
    return Array.from(map.values());
  }, [state.productCatalog, stockLots, reservations, warehouseId, today, activeChannelConfig]);

  const initialFirstSku = skuCatalog[0];
  const [lines, setLines] = useState<SoDraftLine[]>([
    {
      id: 'sol_1',
      sku: initialFirstSku?.sku || 'FMCG-TRA-DAO-24',
      productName: initialFirstSku?.productName || 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: initialFirstSku?.unit || 'thùng',
      qty: 20,
      bonusQty: 1,
      unitPriceVnd: initialFirstSku?.suggestedPriceVnd || 265000,
      discountPct: 5,
    },
  ]);

  const activePricelist = useMemo(
    () => pricelists.find((p) => p.code === pricelistCode) || null,
    [pricelists, pricelistCode]
  );

  // Match customer credit info from Franchise / Distributor Contracts & Open AR 131
  const customerCreditWarning = useMemo(() => {
    if (!customerName.trim()) return null;
    const contract = (state.franchiseContracts || []).find(
      (c) => c.partnerName.toLowerCase() === customerName.trim().toLowerCase()
    );
    const openAr = (state.debtEntries || [])
      .filter(
        (d) =>
          d.type === 'receivable' &&
          d.status !== 'paid' &&
          d.partnerName.toLowerCase() === customerName.trim().toLowerCase()
      )
      .reduce((s, d) => s + d.remainingAmountVnd, 0);
    if (!contract && openAr <= 0) return null;
    return {
      creditLimitVnd: contract?.creditLimitVnd || 0,
      currentDebtVnd: openAr,
      blocked: contract?.creditLocked || false,
    };
  }, [customerName, state.franchiseContracts, state.debtEntries]);

  const computeWithPricelist = (line: SoDraftLine, pl = activePricelist): SoDraftLine => {
    if (!pl) return line;
    if (pl.sku && pl.sku !== line.sku) return line;
    const meetsMin = line.qty >= (pl.minQty || 0);
    const nextPrice =
      meetsMin && pl.tierUnitPriceVnd && pl.tierUnitPriceVnd > 0
        ? pl.tierUnitPriceVnd
        : line.unitPriceVnd;
    const nextDisc = meetsMin ? pl.discountPct ?? line.discountPct : line.discountPct;
    const nextBonus =
      pl.buyQtyForBonus > 0 && pl.bonusQty > 0 && line.qty >= pl.buyQtyForBonus
        ? Math.floor(line.qty / pl.buyQtyForBonus) * pl.bonusQty
        : line.bonusQty;
    return {
      ...line,
      unitPriceVnd: nextPrice,
      discountPct: nextDisc,
      bonusQty: nextBonus,
    };
  };

  const applyPricelistAll = (plCode: string) => {
    setPricelistCode(plCode);
    const pl = pricelists.find((p) => p.code === plCode) || null;
    if (!pl) return;
    setLines((prev) => prev.map((l) => computeWithPricelist(l, pl)));
  };

  const handleSelectCustomer = (val: string) => {
    setSelectedCustomerPreset(val);
    if (val === '__custom__' || !val) return;
    const found = customerDirectory.find((c) => c.name === val);
    if (found) {
      setCustomerName(found.name);
      if (found.phone) setCustomerPhone(found.phone);
      if (found.address) setDeliveryAddress(found.address);
      if (found.code) setCustomerCode(found.code);
      setChannel(found.channel);
    }
  };

  const handleTermsChange = (nextTerms: ErpSalesOrder['paymentTerms']) => {
    setPaymentTerms(nextTerms);
    const found = TERMS_OPTIONS.find((t) => t.value === nextTerms);
    if (found) setDueDate(addDays(today, found.days));
  };

  const handleApplyTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = soTemplates.find((t) => t.id === tplId);
    if (!tpl) return;
    if (tpl.partnerName) setCustomerName(tpl.partnerName);
    if (tpl.channel) setChannel(tpl.channel);
    if (tpl.warehouseId) setWarehouseId(tpl.warehouseId);
    if (tpl.paymentTerms) handleTermsChange(tpl.paymentTerms);
    if (typeof tpl.vatRatePct === 'number') setVatRatePct(tpl.vatRatePct);
    if (tpl.note) setNote(tpl.note);
    if (tpl.lines && tpl.lines.length > 0) {
      setLines(
        tpl.lines.map((l, idx) => ({
          id: `sol_tpl_${Date.now()}_${idx}`,
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          qty: l.qty,
          bonusQty: l.bonusQty || 0,
          unitPriceVnd: l.unitPriceVnd,
          discountPct: l.discountPct || 0,
        }))
      );
    }
    setTemplateNotice(`Đã nạp mẫu đơn "${tpl.name}" (${tpl.lines.length} dòng).`);
  };

  const handleSaveTemplate = async () => {
    const cleanName = templateName.trim() || `Mẫu SO — ${customerName.trim() || CHANNEL_LABELS[channel]}`;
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
          docType: 'sales_order',
          partnerName: customerName.trim(),
          channel,
          warehouseId,
          paymentTerms,
          vatRatePct,
          note: note.trim(),
          lines: validLines.map((l) => ({
            sku: l.sku.trim().toUpperCase() || 'SKU-MOI',
            productName: l.productName.trim(),
            unit: l.unit.trim() || 'cái',
            qty: l.qty,
            bonusQty: l.bonusQty,
            unitPriceVnd: l.unitPriceVnd,
            discountPct: l.discountPct,
          })),
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok || !data?.ok) {
        setTemplateNotice(errorText || data?.error || 'Không thể lưu mẫu đơn.');
      } else {
        if (data.state && onStateChange) onStateChange(data.state);
        setShowSaveTemplate(false);
        setTemplateName('');
        setTemplateNotice(`Đã lưu mẫu đơn bán hàng "${cleanName}".`);
      }
    } catch {
      setTemplateNotice('Lỗi kết nối khi lưu mẫu đơn.');
    } finally {
      setTemplateBusy(false);
    }
  };

  const handleRecalcChannelPrices = () => {
    setLines((prev) =>
      prev.map((l) => {
        const cat = skuCatalog.find((s) => s.sku === l.sku);
        if (!cat) return l;
        return { ...l, unitPriceVnd: cat.suggestedPriceVnd };
      })
    );
  };

  const subtotalVnd = lines.reduce((s, l) => s + l.qty * l.unitPriceVnd, 0);
  const netAfterDiscountVnd = lines.reduce(
    (s, l) => s + Math.round(l.qty * l.unitPriceVnd * (1 - (l.discountPct || 0) / 100)),
    0
  );
  const discountVnd = Math.max(0, subtotalVnd - netAfterDiscountVnd);
  const taxVnd = Math.round(netAfterDiscountVnd * (vatRatePct / 100));
  const grandTotalVnd = netAfterDiscountVnd + taxVnd;

  // Live Order Gross Margin calculation (COGS includes bonusQty promo goods)
  const estCogsVnd = lines.reduce((s, l) => {
    const cat = skuCatalog.find((c) => c.sku === l.sku);
    const unitCost = cat?.standardCostVnd || 0;
    return s + Math.round((l.qty + (l.bonusQty || 0)) * unitCost);
  }, 0);
  const estGrossProfitVnd = netAfterDiscountVnd - estCogsVnd;
  const estGrossMarginPct =
    netAfterDiscountVnd > 0 ? Math.round((estGrossProfitVnd / netAfterDiscountVnd) * 1000) / 10 : 0;
  const channelFloorPct = activeChannelConfig?.minMarginFloorPct ?? 18;
  const marginBelowFloor = netAfterDiscountVnd > 0 && estGrossMarginPct < channelFloorPct;

  const canSubmit = Boolean(customerName.trim()) && lines.some((l) => l.productName.trim() && l.qty > 0);

  const handleSave = async (autoConfirm: boolean) => {
    if (!canSubmit) return;
    const ok = await onSubmit(
      {
        customerName: customerName.trim(),
        customerCode: customerCode.trim() || undefined,
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim() || undefined,
        expectedDeliveryDate,
        pricelistCode: pricelistCode || undefined,
        shippingMethod,
        channel,
        warehouseId,
        paymentTerms,
        dueDate,
        salesRep: salesRep.trim() || undefined,
        vatRatePct,
        note: note.trim(),
        lines: lines
          .filter((l) => l.productName.trim() && l.qty > 0)
          .map((l) => ({
            sku: l.sku.trim().toUpperCase() || 'SKU-MOI',
            productName: l.productName.trim(),
            unit: l.unit.trim() || 'cái',
            qty: l.qty,
            bonusQty: l.bonusQty,
            unitPriceVnd: l.unitPriceVnd,
            discountPct: l.discountPct,
          })),
        autoConfirm,
      },
      autoConfirm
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
            Danh sách SO
          </button>
          <button
            type="button"
            disabled={busy || !canSubmit}
            onClick={() => handleSave(true)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Xác nhận Đơn → Đẩy Kho & AR 131
          </button>
          <button
            type="button"
            disabled={busy || !canSubmit}
            onClick={() => handleSave(false)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Save className="h-3.5 w-3.5" />
            Lưu Nháp (Báo giá)
          </button>
        </div>

        <ErpStagePipeline
          currentKey="draft"
          steps={[
            { key: 'draft', label: 'Soạn thảo / Báo giá' },
            { key: 'confirmed', label: 'Xác nhận & Công nợ 131' },
            { key: 'delivered', label: 'Xuất kho FEFO' },
            { key: 'paid', label: 'Đã thu tiền' },
          ]}
        />
      </div>

      {/* Document Sheet Body */}
      <div className="p-5 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Phiếu Đơn Bán Hàng (Sales Order)
            </div>
            <h3 className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
              Đơn hàng mới · Liên thông Kho WMS & Kế toán Công nợ 131
            </h3>
          </div>
          <div className="font-mono-num text-xs text-slate-500">Ngày lập: {today}</div>
        </div>

        {/* Reusable Order Template Quick Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-600 dark:text-slate-400">Mẫu đơn bán hàng:</span>
            <select
              value={selectedTemplateId}
              onChange={(e) => handleApplyTemplate(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">-- Nạp nhanh từ Mẫu đơn ({soTemplates.length}) --</option>
              {soTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.name} ({t.lines.length} dòng)
                </option>
              ))}
            </select>
            {activeChannelConfig && (
              <button
                type="button"
                onClick={handleRecalcChannelPrices}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Áp giá kênh {activeChannelConfig.label}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {showSaveTemplate ? (
              <>
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="Tên mẫu đơn (VD: Đơn tuần NPP Q.7)"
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
                Lưu thành Mẫu đơn
              </button>
            )}
          </div>
        </div>
        {templateNotice && (
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{templateNotice}</div>
        )}

        {/* Credit Limit Warning if customer exceeds limit */}
        {customerCreditWarning && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
              customerCreditWarning.blocked ||
              (customerCreditWarning.creditLimitVnd > 0 &&
                customerCreditWarning.currentDebtVnd + grandTotalVnd > customerCreditWarning.creditLimitVnd)
                ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Dư nợ hiện tại của <strong>{customerName}</strong>:{' '}
                <strong className="font-mono-num">{fmtVnd(customerCreditWarning.currentDebtVnd)}</strong>
                {customerCreditWarning.creditLimitVnd > 0 && (
                  <>
                    {' '}
                    / Hạn mức{' '}
                    <strong className="font-mono-num">{fmtVnd(customerCreditWarning.creditLimitVnd)}</strong>
                  </>
                )}
                {customerCreditWarning.creditLimitVnd > 0 &&
                  customerCreditWarning.currentDebtVnd + grandTotalVnd > customerCreditWarning.creditLimitVnd && (
                    <span className="ml-1.5 font-semibold text-rose-600 dark:text-rose-400">
                      (Đơn mới sẽ vượt hạn mức công nợ)
                    </span>
                  )}
              </span>
            </div>
          </div>
        )}

        {/* 2-Column Enterprise Form Metadata Grid */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-3.5 lg:grid-cols-2 text-xs">
          {/* Left Column: Customer & Commercial Info */}
          <div className="space-y-3">
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Chọn Khách hàng có sẵn
              </label>
              <select
                value={selectedCustomerPreset}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">-- Chọn từ danh bạ KH / Đại lý / Siêu thị --</option>
                {customerDirectory.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                    {c.phone ? ` (${c.phone})` : ''}
                  </option>
                ))}
                <option value="__custom__">+ Nhập khách hàng mới bên dưới</option>
              </select>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Tên Khách hàng <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="VD: NPP Đại lý Hoàng Gia Q.7 / Chuỗi Siêu thị Xanh..."
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Điện thoại / Mã KH
              </label>
              <div className="col-span-8 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Số điện thoại"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="text"
                  value={customerCode}
                  onChange={(e) => setCustomerCode(e.target.value)}
                  placeholder="Mã KH / MST (tùy chọn)"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Kênh bán hàng
              </label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as ErpSalesOrder['channel'])}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {(Object.keys(CHANNEL_LABELS) as ErpSalesOrder['channel'][]).map((k) => (
                  <option key={k} value={k}>
                    {CHANNEL_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Bảng giá & Khuyến mãi
              </label>
              <select
                value={pricelistCode}
                onChange={(e) => applyPricelistAll(e.target.value)}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">Giá bán tiêu chuẩn (nhập tay từng dòng)</option>
                {pricelists.map((pl) => (
                  <option key={pl.id} value={pl.code}>
                    {pl.code} — {pl.name} ({pl.sku} · CK {pl.discountPct}%
                    {pl.buyQtyForBonus > 0 ? ` · Mua ${pl.buyQtyForBonus} tặng ${pl.bonusQty}` : ''})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right Column: Warehouse, Payment Terms, Dates, Tax & Sales Rep */}
          <div className="space-y-3">
            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Kho xuất hàng (FEFO)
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
                Điều khoản thanh toán
              </label>
              <select
                value={paymentTerms}
                onChange={(e) => handleTermsChange(e.target.value as ErpSalesOrder['paymentTerms'])}
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {TERMS_OPTIONS.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Ngày giao / Hạn TT
              </label>
              <div className="col-span-8 grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                  title="Ngày giao hàng dự kiến"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  title="Hạn thanh toán công nợ 131"
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Thuế GTGT (VAT)
              </label>
              <div className="col-span-8 flex items-center gap-2">
                <select
                  value={vatRatePct}
                  onChange={(e) => setVatRatePct(Number(e.target.value))}
                  className="h-9 w-36 rounded-lg border border-slate-200 bg-white px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value={0}>0% (Không chịu thuế)</option>
                  <option value={5}>5% (VAT 5%)</option>
                  <option value={8}>8% (VAT 8%)</option>
                  <option value={10}>10% (VAT 10%)</option>
                </select>
                <span className="text-[11px] text-slate-500">
                  Hạch toán TK 3331 tự động
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 items-center gap-2">
              <label className="col-span-4 font-medium text-slate-600 dark:text-slate-400">
                Nhân viên Kinh doanh
              </label>
              <input
                type="text"
                list="erp-so-salesrep-list"
                value={salesRep}
                onChange={(e) => setSalesRep(e.target.value)}
                placeholder="Chọn hoặc nhập tên NVKD"
                className="col-span-8 h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <datalist id="erp-so-salesrep-list">
                {salesRepOptions.map((rep) => (
                  <option key={rep} value={rep} />
                ))}
              </datalist>
            </div>
          </div>
        </div>

        {/* Notebook Tabs: Order Lines vs Delivery & Terms */}
        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setNotebookTab('lines')}
                className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  notebookTab === 'lines'
                    ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Chi tiết Dòng sản phẩm ({lines.length})
              </button>
              <button
                type="button"
                onClick={() => setNotebookTab('delivery')}
                className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  notebookTab === 'delivery'
                    ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                Địa chỉ Giao hàng, Vận chuyển & Ghi chú
              </button>
            </div>

            {notebookTab === 'lines' && activePricelist && (
              <button
                type="button"
                onClick={() => setLines((prev) => prev.map((l) => computeWithPricelist(l, activePricelist)))}
                className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer dark:text-indigo-400"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Áp lại giá & KM ({activePricelist.code})
              </button>
            )}
          </div>

          {notebookTab === 'lines' ? (
            <div className="mt-3 space-y-3">
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] text-slate-500 dark:bg-slate-950">
                    <tr>
                      <th className="px-2.5 py-2 font-medium min-w-[240px]">Sản phẩm / SKU (Tồn tại kho chọn)</th>
                      <th className="px-2 py-2 font-medium w-20">ĐVT</th>
                      <th className="px-2 py-2 text-right font-medium w-20">SL Bán</th>
                      <th className="px-2 py-2 text-right font-medium w-20">Tặng KM</th>
                      <th className="px-2 py-2 text-right font-medium w-28">Đơn giá (đ)</th>
                      <th className="px-2 py-2 text-right font-medium w-18">CK (%)</th>
                      <th className="px-2.5 py-2 text-right font-medium w-32">Thành tiền</th>
                      <th className="px-2 py-2 w-9" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {lines.map((line, idx) => {
                      const cat = skuCatalog.find((s) => s.sku === line.sku);
                      const lineNet = Math.round(
                        line.qty * line.unitPriceVnd * (1 - (line.discountPct || 0) / 100)
                      );
                      const isServiceItem = cat?.productType === 'service';
                      const outOfWhStock = Boolean(cat && !isServiceItem && line.qty + line.bonusQty > cat.whAvailableQty);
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
                                    priceVnd: s.suggestedPriceVnd,
                                    stockQty: s.whAvailableQty,
                                    stockLabel:
                                      s.productType === 'service'
                                        ? 'Dịch vụ'
                                        : `Kho này: ${s.whAvailableQty} ${s.unit}`,
                                    badgeText: PRODUCT_TYPE_TAG[s.productType],
                                  };
                                })}
                                onSelect={(opt) => {
                                  const found = skuCatalog.find((s) => s.sku === opt.sku);
                                  setLines((prev) =>
                                    prev.map((it, i) => {
                                      if (i !== idx) return it;
                                      const base: SoDraftLine = {
                                        ...it,
                                        sku: opt.sku,
                                        productName: found?.productName || opt.productName,
                                        unit: found?.unit || opt.unit || it.unit,
                                        unitPriceVnd: found?.suggestedPriceVnd || opt.priceVnd || it.unitPriceVnd,
                                      };
                                      return computeWithPricelist(base);
                                    })
                                  );
                                }}
                                onSelectCustom={() =>
                                  setLines((prev) =>
                                    prev.map((it, i) =>
                                      i === idx
                                        ? { ...it, customMode: true, sku: '', productName: '' }
                                        : it
                                    )
                                  )
                                }
                                customOptionLabel="+ Nhập sản phẩm / dịch vụ tự do..."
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
                                  placeholder="Tên sản phẩm / dịch vụ"
                                  className="h-8 flex-1 rounded border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                              </div>
                            )}
                            {cat && (
                              <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                                <span className="font-medium text-slate-600 dark:text-slate-400">
                                  {PRODUCT_TYPE_TAG[cat.productType]}
                                </span>
                                {isServiceItem ? (
                                  <span>· Dịch vụ (tự động giao, không trừ kho vật lý)</span>
                                ) : (
                                  <>
                                    <span>
                                      · Khả dụng:{' '}
                                      <strong
                                        className={`font-mono-num ${
                                          outOfWhStock
                                            ? 'text-amber-600 dark:text-amber-400'
                                            : 'text-emerald-700 dark:text-emerald-400'
                                        }`}
                                      >
                                        {cat.whAvailableQty} {cat.unit}
                                      </strong>
                                    </span>
                                    <span>· Toàn chuỗi: {cat.totalAvailableQty}</span>
                                    {cat.nearestExpiry && (
                                      <span className="font-mono-num">· FEFO: {cat.nearestExpiry}</span>
                                    )}
                                  </>
                                )}
                                <span className="font-mono-num">· Vốn: {fmtVnd(cat.standardCostVnd)}</span>
                              </div>
                            )}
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
                              onChange={(e) => {
                                const nextQty = Math.max(1, Number(e.target.value) || 1);
                                setLines((prev) =>
                                  prev.map((it, i) =>
                                    i === idx ? computeWithPricelist({ ...it, qty: nextQty }) : it
                                  )
                                );
                              }}
                              className="h-8 w-full rounded border border-slate-200 bg-white px-1.5 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={0}
                              value={line.bonusQty}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, bonusQty: Math.max(0, Number(e.target.value) || 0) }
                                      : it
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
                              className="h-8 w-full rounded border border-slate-200 bg-white px-1.5 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              min={0}
                              max={60}
                              value={line.discountPct}
                              onChange={(e) =>
                                setLines((prev) =>
                                  prev.map((it, i) =>
                                    i === idx
                                      ? { ...it, discountPct: Math.max(0, Math.min(60, Number(e.target.value) || 0)) }
                                      : it
                                  )
                                )
                              }
                              className="h-8 w-full rounded border border-slate-200 bg-white px-1.5 text-right font-mono-num text-xs dark:border-slate-700 dark:bg-slate-950"
                            />
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono-num font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {fmtVnd(lineNet)}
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

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const nextSku = skuCatalog[lines.length % Math.max(1, skuCatalog.length)];
                      const draft: SoDraftLine = {
                        id: `sol_${Date.now()}_${lines.length}`,
                        sku: nextSku?.sku || 'NEXO-ARA-500',
                        productName: nextSku?.productName || 'Cà phê Arabica Đặc sản 500g',
                        unit: nextSku?.unit || 'gói',
                        qty: 10,
                        bonusQty: 0,
                        unitPriceVnd: nextSku?.suggestedPriceVnd || 210000,
                        discountPct: 0,
                      };
                      setLines((prev) => [...prev, computeWithPricelist(draft)]);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm dòng sản phẩm
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLines((prev) => [
                        ...prev,
                        {
                          id: `sol_c_${Date.now()}`,
                          sku: '',
                          productName: '',
                          unit: 'cái',
                          qty: 1,
                          bonusQty: 0,
                          unitPriceVnd: 0,
                          discountPct: 0,
                          customMode: true,
                        },
                      ])
                    }
                    className="inline-flex h-8 items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer dark:hover:text-slate-200"
                  >
                    + Thêm dòng nhập tự do
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
              <div className="space-y-3">
                <div>
                  <label className="mb-1 block font-medium text-slate-600 dark:text-slate-400">
                    Địa chỉ giao hàng chi tiết
                  </label>
                  <input
                    type="text"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-600 dark:text-slate-400">
                    Phương thức vận chuyển / Giao nhận
                  </label>
                  <select
                    value={shippingMethod}
                    onChange={(e) => setShippingMethod(e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  >
                    {SHIPPING_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-medium text-slate-600 dark:text-slate-400">
                  Điều khoản & Ghi chú cho Thủ kho / Kế toán
                </label>
                <textarea
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Giao trước 10h sáng, ưu tiên lô HSD trên 6 tháng, xuất kèm hóa đơn GTGT điện tử..."
                  className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer: Notes + Live Order Margin Check + Right-Aligned Financial Totals */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 lg:grid-cols-12 dark:border-slate-800">
          <div className="lg:col-span-4 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
              <FileText className="h-3.5 w-3.5" />
              Ghi chú nhanh đơn hàng
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú giao hàng, khuyến mãi, yêu cầu chứng từ..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {/* Live Order Margin Analytics Box */}
          <div
            className={`lg:col-span-4 space-y-1.5 rounded-lg border p-3.5 text-xs ${
              marginBelowFloor
                ? 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
                : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/60'
            }`}
          >
            <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
              <span>Kiểm soát Biên Lợi nhuận Đơn</span>
              <span
                className={`font-mono-num tabular-nums ${
                  marginBelowFloor
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {estGrossMarginPct.toFixed(1)}%
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Doanh thu thuần (trước VAT):</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(netAfterDiscountVnd)}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Giá vốn ước tính (gồm hàng tặng KM):</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(estCogsVnd)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-1.5 font-semibold dark:border-slate-700">
              <span>Lợi nhuận gộp dự kiến:</span>
              <span
                className={`font-mono-num tabular-nums ${
                  estGrossProfitVnd < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {fmtVnd(estGrossProfitVnd)}
              </span>
            </div>
            {marginBelowFloor && (
              <div className="flex items-center gap-1 pt-0.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Thấp hơn định biên sàn kênh ({channelFloorPct}%). Kiểm tra lại chiết khấu / hàng tặng.
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Tiền hàng trước chiết khấu:</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(subtotalVnd)}</span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Chiết khấu thương mại:</span>
              <span className="font-mono-num tabular-nums text-rose-600 dark:text-rose-400">
                -{fmtVnd(discountVnd)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
              <span>Thuế GTGT (VAT {vatRatePct}%):</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(taxVnd)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900 dark:border-slate-700 dark:text-white">
              <span>Tổng cộng thanh toán:</span>
              <span className="font-mono-num tabular-nums">{fmtVnd(grandTotalVnd)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
