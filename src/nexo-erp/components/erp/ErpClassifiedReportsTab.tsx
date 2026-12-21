import React, { useMemo, useState } from 'react';
import * as XLSX from '../../../lib/spreadsheetService';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  ErpCostAllocationMethod,
  ErpCostAllocationPool,
  ErpMarginTargetRule,
  ErpProductMaster,
  ErpProductType,
  ErpSalesOrder,
  ErpSubModuleId,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import { PRODUCT_CATEGORY_LABELS, PRODUCT_TYPE_META } from './ErpProductCatalogTab';

export type ClassifiedReportMode = 'sales_detail' | 'purchase_detail' | 'cost_pnl' | 'cross_audit';

interface ErpClassifiedReportsTabProps {
  mode: ClassifiedReportMode;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  onOpenDetail?: (target: ErpDetailTarget) => void;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

const SO_CHANNEL_LABELS: Record<ErpSalesOrder['channel'], string> = {
  distributor_gt: 'Đại lý / Kênh GT',
  supermarket_mt: 'Siêu thị / Kênh MT',
  retail_store: 'Chuỗi Cửa hàng Bán lẻ',
  fnb_b2b: 'Khách sỉ F&B / Horeca',
};

const COST_GROUP_LABELS: Record<ErpCostAllocationPool['costGroup'], string> = {
  rent_utilities: 'Mặt bằng, Kho & Điện nước',
  payroll_ops: 'Nhân sự, Lương & Hoa hồng',
  logistics_shipping: 'Vận chuyển & Giao nhận',
  marketing_platform: 'Marketing & Phí Sàn TMĐT',
  admin_overhead: 'Quản lý chung & Khấu hao',
};

const ALLOC_METHOD_LABELS: Record<ErpCostAllocationMethod, string> = {
  by_revenue: 'Theo tỷ trọng Doanh thu (%)',
  by_cogs: 'Theo tỷ trọng Giá vốn COGS (%)',
  by_qty: 'Theo tỷ trọng Số lượng (%)',
  by_orders: 'Theo tỷ trọng Số đơn (%)',
  fixed_pct: 'Tỷ lệ cố định (chia đều / tùy chỉnh)',
};

export const ErpClassifiedReportsTab: React.FC<ErpClassifiedReportsTabProps> = ({
  mode,
  state,
  onStateChange,
  onNavigateModule,
  onOpenDetail,
}) => {
  // Shared search & classification filters
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ErpProductType>('all');
  const [channelFilter, setChannelFilter] = useState<'all' | ErpSalesOrder['channel']>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Cost Allocation & Margin Target states
  const [pnlDimension, setPnlDimension] = useState<'channel' | 'product_type'>('channel');
  const [showAddCost, setShowAddCost] = useState(false);
  const [costName, setCostName] = useState('');
  const [costGroup, setCostGroup] = useState<ErpCostAllocationPool['costGroup']>('logistics_shipping');
  const [costAmount, setCostAmount] = useState(8000000);
  const [costMethod, setCostMethod] = useState<ErpCostAllocationMethod>('by_revenue');
  const [costNote, setCostNote] = useState('');
  const [editingRuleKey, setEditingRuleKey] = useState<string | null>(null);
  const [ruleDraft, setRuleDraft] = useState({
    targetGrossMarginPct: 30,
    floorGrossMarginPct: 20,
    targetNetMarginPct: 14,
    floorNetMarginPct: 7,
    maxOpexRatioPct: 16,
  });

  // Cross-module audit filter
  const [auditSection, setAuditSection] = useState<'all' | 'sales' | 'purchasing' | 'ledgers' | 'controls'>('all');
  const [onlyIssues, setOnlyIssues] = useState(false);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const catalogBySku = useMemo(() => {
    const map = new Map<string, ErpProductMaster>();
    for (const p of state.productCatalog || []) {
      map.set(p.sku.toUpperCase(), p);
    }
    return map;
  }, [state.productCatalog]);

  const unitCostBySku = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of state.productCatalog || []) {
      map.set(p.sku.toUpperCase(), p.standardCostVnd);
    }
    for (const lot of state.stockLots || []) {
      if (lot.qtyOnHand > 0 && lot.unitCostVnd > 0) {
        map.set(lot.sku.toUpperCase(), lot.unitCostVnd);
      }
    }
    return map;
  }, [state.productCatalog, state.stockLots]);

  const classifySku = (sku: string): { productType: ErpProductType; category: ErpProductMaster['category'] } => {
    const prod = catalogBySku.get(sku.toUpperCase());
    if (prod) return { productType: prod.productType, category: prod.category };
    if (sku.toUpperCase().startsWith('SVC')) return { productType: 'service', category: 'service_fee' };
    if (sku.toUpperCase().includes('LY') || sku.toUpperCase().startsWith('CONS')) {
      return { productType: 'consumable', category: 'packaging' };
    }
    return { productType: 'storable_lot', category: 'fmcg_dry' };
  };

  // =========================================================================
  // 1. DETAILED CLASSIFIED SALES LINES (WITH FULL INTERLINKS)
  // =========================================================================
  const salesLines = useMemo(() => {
    const rows: Array<{
      key: string;
      so: ErpSalesOrder;
      sku: string;
      productName: string;
      unit: string;
      productType: ErpProductType;
      category: ErpProductMaster['category'];
      qty: number;
      bonusQty: number;
      unitPriceVnd: number;
      discountPct: number;
      netRevVnd: number;
      cogsVnd: number;
      grossProfitVnd: number;
      grossMarginPct: number;
      linkedTransferId?: string;
      linkedTransferStatus?: string;
      linkedArStatus?: string;
    }> = [];

    const transfers = state.warehouseTransfers || [];
    const debts = state.debtEntries || [];

    for (const so of state.salesOrders || []) {
      if (so.status === 'cancelled') continue;
      const tr = so.warehouseTransferCode
        ? transfers.find((t) => t.code === so.warehouseTransferCode)
        : undefined;
      const ar = so.arCode
        ? debts.find((d) => d.code === so.arCode || d.sourceDocCode === so.code)
        : undefined;

      for (const l of so.lines) {
        const cls = classifySku(l.sku);
        const unitCost = unitCostBySku.get(l.sku.toUpperCase()) || Math.round(l.unitPriceVnd * 0.65);
        const cogsVnd = Math.round((l.qty + (l.bonusQty || 0)) * unitCost);
        const netRevVnd = Math.round(l.lineTotalVnd);
        const grossProfitVnd = netRevVnd - cogsVnd;
        const grossMarginPct = netRevVnd > 0 ? (grossProfitVnd / netRevVnd) * 100 : 0;
        rows.push({
          key: `${so.id}_${l.id}`,
          so,
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          productType: cls.productType,
          category: cls.category,
          qty: l.qty,
          bonusQty: l.bonusQty || 0,
          unitPriceVnd: l.unitPriceVnd,
          discountPct: l.discountPct || 0,
          netRevVnd,
          cogsVnd,
          grossProfitVnd,
          grossMarginPct,
          linkedTransferId: tr?.id,
          linkedTransferStatus: tr?.status,
          linkedArStatus: ar?.status,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.productType !== typeFilter) return false;
      if (channelFilter !== 'all' && r.so.channel !== channelFilter) return false;
      if (statusFilter !== 'all' && r.so.paymentStatus !== statusFilter) return false;
      if (
        q &&
        !r.so.code.toLowerCase().includes(q) &&
        !r.so.customerName.toLowerCase().includes(q) &&
        !r.sku.toLowerCase().includes(q) &&
        !r.productName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.salesOrders, state.warehouseTransfers, state.debtEntries, unitCostBySku, catalogBySku, search, typeFilter, channelFilter, statusFilter]);

  const salesByProductType = useMemo(() => {
    const groups: Record<ErpProductType, { rev: number; cogs: number; qty: number; lines: number }> = {
      storable_lot: { rev: 0, cogs: 0, qty: 0, lines: 0 },
      consumable: { rev: 0, cogs: 0, qty: 0, lines: 0 },
      service: { rev: 0, cogs: 0, qty: 0, lines: 0 },
    };
    for (const r of salesLines) {
      groups[r.productType].rev += r.netRevVnd;
      groups[r.productType].cogs += r.cogsVnd;
      groups[r.productType].qty += r.qty;
      groups[r.productType].lines += 1;
    }
    return groups;
  }, [salesLines]);

  // =========================================================================
  // 2. DETAILED CLASSIFIED PURCHASING LINES (WITH FULL INTERLINKS)
  // =========================================================================
  const purchaseLines = useMemo(() => {
    const rows: Array<{
      key: string;
      poId: string;
      poCode: string;
      date: string;
      vendorName: string;
      warehouseName: string;
      status: string;
      threeWayStatus: string;
      sku: string;
      productName: string;
      unit: string;
      productType: ErpProductType;
      category: ErpProductMaster['category'];
      orderedQty: number;
      receivedQty: number;
      unitPriceVnd: number;
      lineTotalVnd: number;
      transferCode?: string;
      transferId?: string;
      apCode?: string;
      journalCode?: string;
    }> = [];

    const transfers = state.warehouseTransfers || [];
    for (const po of state.rfqs || []) {
      const selectedQuote = po.quotes.find((q) => q.selected) || po.quotes[0];
      const vendor = po.vendorName || selectedQuote?.vendorName || 'Chưa chốt NCC';
      const tr = po.warehouseTransferCode
        ? transfers.find((t) => t.code === po.warehouseTransferCode)
        : transfers.find((t) => t.sourceDocCode === po.code);
      const poLines =
        po.lines && po.lines.length > 0
          ? po.lines
          : [
              {
                id: 'single',
                sku: po.sku || 'VT-PO',
                productName: po.itemName,
                unit: po.unit,
                qty: po.poQty || po.requestedQty,
                unitPriceVnd: po.poUnitPriceVnd || selectedQuote?.unitPriceVnd || 0,
                lineTotalVnd:
                  po.subtotalVnd ||
                  (po.poQty || po.requestedQty) * (po.poUnitPriceVnd || selectedQuote?.unitPriceVnd || 0),
              },
            ];

      const totalOrderQty = poLines.reduce((s, l) => s + l.qty, 0) || 1;
      for (const l of poLines) {
        const cls = classifySku(l.sku);
        const proportion = l.qty / totalOrderQty;
        const estRecv =
          po.status === 'received'
            ? l.qty
            : Math.round((po.receivedQty || 0) * proportion);
        rows.push({
          key: `${po.id}_${l.id}`,
          poId: po.id,
          poCode: po.code,
          date: (po.createdAt || '').slice(0, 10),
          vendorName: vendor,
          warehouseName: po.warehouseName || 'Kho Tổng DC',
          status: po.status,
          threeWayStatus: po.threeWayStatus || 'pending',
          sku: l.sku,
          productName: l.productName,
          unit: l.unit,
          productType: cls.productType,
          category: cls.category,
          orderedQty: l.qty,
          receivedQty: estRecv,
          unitPriceVnd: l.unitPriceVnd,
          lineTotalVnd: Math.round(l.lineTotalVnd || l.qty * l.unitPriceVnd),
          transferCode: tr?.code || po.warehouseTransferCode,
          transferId: tr?.id,
          apCode: po.apCode,
          journalCode: po.journalCode,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (typeFilter !== 'all' && r.productType !== typeFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (
        q &&
        !r.poCode.toLowerCase().includes(q) &&
        !r.vendorName.toLowerCase().includes(q) &&
        !r.sku.toLowerCase().includes(q) &&
        !r.productName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.rfqs, state.warehouseTransfers, catalogBySku, search, typeFilter, statusFilter]);

  const purchaseByType = useMemo(() => {
    const groups: Record<ErpProductType, { totalVnd: number; qty: number; receivedQty: number }> = {
      storable_lot: { totalVnd: 0, qty: 0, receivedQty: 0 },
      consumable: { totalVnd: 0, qty: 0, receivedQty: 0 },
      service: { totalVnd: 0, qty: 0, receivedQty: 0 },
    };
    for (const r of purchaseLines) {
      groups[r.productType].totalVnd += r.lineTotalVnd;
      groups[r.productType].qty += r.orderedQty;
      groups[r.productType].receivedQty += r.receivedQty;
    }
    return groups;
  }, [purchaseLines]);

  // =========================================================================
  // 3. COST ALLOCATION, TRUE NET P&L & MARGIN TARGETS (ĐỊNH BIÊN)
  // =========================================================================
  const costPools = state.costAllocationPools || [];
  const marginRules = state.marginTargetRules || [];

  // Pull actual expense total from cashTransactions (payment_expense) & GL 641/642
  const actualBookOpexVnd = useMemo(() => {
    const cashExpenses = (state.cashTransactions || [])
      .filter((t) => t.direction === 'out' && t.category === 'payment_expense')
      .reduce((s, t) => s + t.amountVnd, 0);
    const glOpex = (state.journalEntries || [])
      .flatMap((j) => j.lines)
      .filter((l) => l.accountCode.startsWith('641') || l.accountCode.startsWith('642'))
      .reduce((s, l) => s + l.debitVnd, 0);
    return Math.max(cashExpenses, glOpex);
  }, [state.cashTransactions, state.journalEntries]);

  const pnlMatrix = useMemo(() => {
    const keys: Array<{ key: string; label: string }> =
      pnlDimension === 'channel'
        ? [
            { key: 'distributor_gt', label: SO_CHANNEL_LABELS.distributor_gt },
            { key: 'supermarket_mt', label: SO_CHANNEL_LABELS.supermarket_mt },
            { key: 'retail_store', label: SO_CHANNEL_LABELS.retail_store },
            { key: 'fnb_b2b', label: SO_CHANNEL_LABELS.fnb_b2b },
          ]
        : [
            { key: 'storable_lot', label: PRODUCT_TYPE_META.storable_lot.label },
            { key: 'consumable', label: PRODUCT_TYPE_META.consumable.label },
            { key: 'service', label: PRODUCT_TYPE_META.service.label },
          ];

    const buckets = new Map<
      string,
      {
        key: string;
        label: string;
        revenueVnd: number;
        cogsVnd: number;
        qty: number;
        orderIds: Set<string>;
        allocatedOpexVnd: number;
        opexBreakdown: Record<string, number>;
      }
    >();

    for (const k of keys) {
      buckets.set(k.key, {
        key: k.key,
        label: k.label,
        revenueVnd: 0,
        cogsVnd: 0,
        qty: 0,
        orderIds: new Set(),
        allocatedOpexVnd: 0,
        opexBreakdown: {},
      });
    }

    // Aggregate revenue, cogs, qty, orders from all active SOs
    for (const so of state.salesOrders || []) {
      if (so.status === 'cancelled') continue;
      for (const l of so.lines) {
        const cls = classifySku(l.sku);
        const dimKey = pnlDimension === 'channel' ? so.channel : cls.productType;
        const b = buckets.get(dimKey);
        if (!b) continue;
        const unitCost = unitCostBySku.get(l.sku.toUpperCase()) || Math.round(l.unitPriceVnd * 0.65);
        b.revenueVnd += Math.round(l.lineTotalVnd);
        b.cogsVnd += Math.round((l.qty + (l.bonusQty || 0)) * unitCost);
        b.qty += l.qty;
        b.orderIds.add(so.id);
      }
    }

    const allBuckets = Array.from(buckets.values());
    const totRev = allBuckets.reduce((s, b) => s + b.revenueVnd, 0);
    const totCogs = allBuckets.reduce((s, b) => s + b.cogsVnd, 0);
    const totQty = allBuckets.reduce((s, b) => s + b.qty, 0);
    const totOrders = allBuckets.reduce((s, b) => s + b.orderIds.size, 0);

    // Allocate every active cost pool using its driver
    const activePools = costPools.filter((c) => c.active);
    for (const pool of activePools) {
      for (const b of allBuckets) {
        let weight = 0;
        if (pool.allocationMethod === 'by_revenue') {
          weight = totRev > 0 ? b.revenueVnd / totRev : 1 / allBuckets.length;
        } else if (pool.allocationMethod === 'by_cogs') {
          weight = totCogs > 0 ? b.cogsVnd / totCogs : 1 / allBuckets.length;
        } else if (pool.allocationMethod === 'by_qty') {
          weight = totQty > 0 ? b.qty / totQty : 1 / allBuckets.length;
        } else if (pool.allocationMethod === 'by_orders') {
          weight = totOrders > 0 ? b.orderIds.size / totOrders : 1 / allBuckets.length;
        } else {
          // fixed_pct
          const fw = pool.fixedWeights || {};
          const sumFw = Object.values(fw).reduce((s, v) => s + v, 0);
          weight = sumFw > 0 ? (fw[b.key] || 0) / sumFw : 1 / allBuckets.length;
        }
        const share = Math.round(pool.amountVnd * weight);
        b.allocatedOpexVnd += share;
        b.opexBreakdown[pool.costGroup] = (b.opexBreakdown[pool.costGroup] || 0) + share;
      }
    }

    const rows = allBuckets.map((b) => {
      const grossProfitVnd = b.revenueVnd - b.cogsVnd;
      const grossMarginPct = b.revenueVnd > 0 ? (grossProfitVnd / b.revenueVnd) * 100 : 0;
      const opexRatioPct = b.revenueVnd > 0 ? (b.allocatedOpexVnd / b.revenueVnd) * 100 : 0;
      const netProfitVnd = grossProfitVnd - b.allocatedOpexVnd;
      const netMarginPct = b.revenueVnd > 0 ? (netProfitVnd / b.revenueVnd) * 100 : 0;
      const rule: ErpMarginTargetRule | undefined = marginRules.find(
        (r) => r.dimension === pnlDimension && r.targetKey === b.key
      );
      const targetGross = rule?.targetGrossMarginPct ?? 30;
      const floorGross = rule?.floorGrossMarginPct ?? 20;
      const targetNet = rule?.targetNetMarginPct ?? 14;
      const floorNet = rule?.floorNetMarginPct ?? 7;
      const maxOpex = rule?.maxOpexRatioPct ?? 18;

      let health: 'hit_target' | 'warning' | 'breach' | 'no_sales' = 'no_sales';
      if (b.revenueVnd > 0) {
        if (grossMarginPct < floorGross || netMarginPct < floorNet) health = 'breach';
        else if (grossMarginPct < targetGross || netMarginPct < targetNet || opexRatioPct > maxOpex) {
          health = 'warning';
        } else {
          health = 'hit_target';
        }
      }

      return {
        ...b,
        orderCount: b.orderIds.size,
        grossProfitVnd,
        grossMarginPct,
        opexRatioPct,
        netProfitVnd,
        netMarginPct,
        targetGross,
        floorGross,
        targetNet,
        floorNet,
        maxOpex,
        health,
      };
    });

    const totalPoolVnd = activePools.reduce((s, p) => s + p.amountVnd, 0);
    const totalGrossProfit = totRev - totCogs;
    const totalNetProfit = totalGrossProfit - totalPoolVnd;
    return {
      rows,
      totRev,
      totCogs,
      totalGrossProfit,
      totalPoolVnd,
      totalNetProfit,
      avgGrossPct: totRev > 0 ? (totalGrossProfit / totRev) * 100 : 0,
      avgNetPct: totRev > 0 ? (totalNetProfit / totRev) * 100 : 0,
    };
  }, [state.salesOrders, unitCostBySku, catalogBySku, costPools, marginRules, pnlDimension]);

  // =========================================================================
  // 4. CROSS-MODULE INTERLINK & RECONCILIATION AUDIT ENGINE
  // =========================================================================
  const auditReport = useMemo(() => {
    const transfers = state.warehouseTransfers || [];
    const debts = state.debtEntries || [];
    const journals = state.journalEntries || [];
    const glAccounts = state.glAccounts || [];
    const cashVaults = state.cashVaults || [];
    const configs = state.channelPriceConfigs || [];

    // A. Sales Chain Audit: SO <-> WH Transfer <-> AR 131 <-> GL 511/632
    const salesChains = (state.salesOrders || [])
      .filter((s) => s.status !== 'cancelled')
      .map((so) => {
        const isPureService = so.lines.every((l) => classifySku(l.sku).productType === 'service');
        const tr = so.warehouseTransferCode
          ? transfers.find((t) => t.code === so.warehouseTransferCode)
          : transfers.find((t) => t.sourceDocCode === so.code);
        const ar = debts.find(
          (d) => d.type === 'receivable' && (d.code === so.arCode || d.sourceDocCode === so.code)
        );
        const glRev = journals.find(
          (j) => j.code === so.revenueJournalCode || (j.reference === so.code && j.source === 'sales')
        );
        const issues: string[] = [];
        if (so.status !== 'draft') {
          if (!isPureService && !tr) issues.push('Thiếu Phiếu Xuất kho (XK)');
          if (!ar && so.totalVnd > 0) issues.push('Thiếu Công nợ Phải thu (TK 131)');
          if (!glRev && so.totalVnd > 0) issues.push('Thiếu Bút toán Doanh thu (TK 511)');
          if (ar && Math.abs(ar.totalAmountVnd - so.totalVnd) > 1000) {
            issues.push(`Lệch tiền SO (${fmtVnd(so.totalVnd)}) ≠ AR (${fmtVnd(ar.totalAmountVnd)})`);
          }
          if (tr?.status === 'done' && so.deliveryStatus === 'pending') {
            issues.push('Kho đã xuất xong nhưng trạng thái giao SO chưa cập nhật');
          }
        }
        // Check floor margin breach
        const netRev = Math.max(0, so.subtotalVnd - so.discountVnd);
        const cogs = so.lines.reduce((s, l) => {
          const uc = unitCostBySku.get(l.sku.toUpperCase()) || Math.round(l.unitPriceVnd * 0.65);
          return s + (l.qty + (l.bonusQty || 0)) * uc;
        }, 0);
        const gmPct = netRev > 0 ? ((netRev - cogs) / netRev) * 100 : 0;
        const floor = configs.find((c) => c.channel === so.channel)?.minMarginFloorPct ?? 18;
        if (netRev > 0 && gmPct < floor) {
          issues.push(`Biên LN ${gmPct.toFixed(1)}% thấp hơn biên sàn kênh (${floor}%)`);
        }

        return {
          so,
          isPureService,
          tr,
          ar,
          glRev,
          gmPct,
          issues,
          ok: issues.length === 0,
        };
      });

    // B. Purchasing Chain Audit: PO/RFQ <-> WH Inbound <-> AP 331 <-> GL 156/331
    const purchaseChains = (state.rfqs || []).map((po) => {
      const tr = po.warehouseTransferCode
        ? transfers.find((t) => t.code === po.warehouseTransferCode)
        : transfers.find((t) => t.sourceDocCode === po.code);
      const ap = debts.find(
        (d) => d.type === 'payable' && (d.code === po.apCode || d.sourceDocCode === po.code)
      );
      const gl = journals.find(
        (j) => j.code === po.journalCode || j.reference === po.code
      );
      const issues: string[] = [];
      if (po.status === 'po_issued' || po.status === 'received') {
        if (!tr) issues.push('Chưa sinh Phiếu Nhập kho (NK)');
      }
      if (po.status === 'received') {
        if (!ap && (po.totalVnd || 0) > 0) issues.push('Đã nhận hàng nhưng chưa ghi Công nợ NCC (TK 331)');
        if (!gl) issues.push('Thiếu Bút toán Nhập kho (Nợ 156 / Có 331)');
      }
      if (po.threeWayStatus === 'discrepancy') {
        issues.push('Sai lệch đối chiếu 3 chiều (PO ≠ Nhập kho ≠ Hóa đơn NCC)');
      }
      return {
        po,
        tr,
        ap,
        gl,
        issues,
        ok: issues.length === 0,
      };
    });

    // C. Ledger-to-Subledger Cross-Checks (computed live from opening GL balances + posted journal lines)
    const getGlEndingBalance = (prefix: string, normalSide: 'debit' | 'credit'): number => {
      let debit = 0;
      let credit = 0;
      for (const acc of glAccounts) {
        if (acc.code === prefix || acc.code.startsWith(prefix)) {
          debit += acc.openingDebitVnd || 0;
          credit += acc.openingCreditVnd || 0;
        }
      }
      for (const je of journals) {
        for (const ln of je.lines || []) {
          if (ln.accountCode === prefix || ln.accountCode.startsWith(prefix)) {
            debit += ln.debitVnd || 0;
            credit += ln.creditVnd || 0;
          }
        }
      }
      return normalSide === 'debit' ? debit - credit : credit - debit;
    };

    const wmsStockVal = (state.stockLots || [])
      .filter((l) => l.qtyOnHand > 0)
      .reduce((s, l) => s + Math.round(l.qtyOnHand * l.unitCostVnd), 0);
    const gl156 = getGlEndingBalance('156', 'debit');

    const vaultsTotal = cashVaults.filter((v) => v.active).reduce((s, v) => s + v.currentBalanceVnd, 0);
    const gl111_112 = getGlEndingBalance('111', 'debit') + getGlEndingBalance('112', 'debit');

    const openArSubledger = debts
      .filter((d) => d.type === 'receivable')
      .reduce((s, d) => s + d.remainingAmountVnd, 0);
    const gl131 = getGlEndingBalance('131', 'debit');

    const openApSubledger = debts
      .filter((d) => d.type === 'payable')
      .reduce((s, d) => s + d.remainingAmountVnd, 0);
    const gl331 = getGlEndingBalance('331', 'credit');

    const ledgerChecks: Array<{
      id: string;
      title: string;
      leftLabel: string;
      leftVal: number;
      leftModule: ErpSubModuleId;
      rightLabel: string;
      rightVal: number;
      rightModule: ErpSubModuleId;
      variance: number;
      status: 'matched' | 'diff';
    }> = [
      {
        id: 'chk_156',
        title: 'Đối soát Giá trị Tồn kho (WMS Lô) ↔ Sổ cái TK 156',
        leftLabel: 'Tổng giá trị Lô tồn WMS',
        leftVal: wmsStockVal,
        leftModule: 'warehouse_wms',
        rightLabel: 'Số dư Sổ cái TK 156',
        rightVal: gl156,
        rightModule: 'accounting_gl',
        variance: wmsStockVal - gl156,
        status: Math.abs(wmsStockVal - gl156) < 1000 ? 'matched' : 'diff',
      },
      {
        id: 'chk_cash',
        title: 'Đối soát Quỹ & Két tiền mặt ↔ Sổ cái TK 111 + 112',
        leftLabel: 'Tổng số dư Két & TK Ngân hàng',
        leftVal: vaultsTotal,
        leftModule: 'cash_treasury',
        rightLabel: 'Số dư Sổ cái TK 111 + 112',
        rightVal: gl111_112,
        rightModule: 'accounting_gl',
        variance: vaultsTotal - gl111_112,
        status: Math.abs(vaultsTotal - gl111_112) < 1000 ? 'matched' : 'diff',
      },
      {
        id: 'chk_131',
        title: 'Đối soát Công nợ Phải thu chi tiết ↔ Sổ cái TK 131',
        leftLabel: 'Sổ chi tiết Phải thu KH (AR)',
        leftVal: openArSubledger,
        leftModule: 'sales_fmcg',
        rightLabel: 'Số dư Sổ cái TK 131',
        rightVal: gl131,
        rightModule: 'accounting_gl',
        variance: openArSubledger - gl131,
        status: Math.abs(openArSubledger - gl131) < 1000 ? 'matched' : 'diff',
      },
      {
        id: 'chk_331',
        title: 'Đối soát Công nợ Phải trả NCC chi tiết ↔ Sổ cái TK 331',
        leftLabel: 'Sổ chi tiết Phải trả NCC (AP)',
        leftVal: openApSubledger,
        leftModule: 'procurement_rfq',
        rightLabel: 'Số dư Sổ cái TK 331',
        rightVal: gl331,
        rightModule: 'accounting_gl',
        variance: openApSubledger - gl331,
        status: Math.abs(openApSubledger - gl331) < 1000 ? 'matched' : 'diff',
      },
    ];

    const salesIssueCount = salesChains.filter((c) => !c.ok).length;
    const poIssueCount = purchaseChains.filter((c) => !c.ok).length;
    const ledgerDiffCount = ledgerChecks.filter((c) => c.status === 'diff').length;
    const totalChecks = salesChains.length + purchaseChains.length + ledgerChecks.length;
    const totalIssues = salesIssueCount + poIssueCount + ledgerDiffCount;

    return {
      salesChains,
      purchaseChains,
      ledgerChecks,
      salesIssueCount,
      poIssueCount,
      ledgerDiffCount,
      totalChecks,
      totalIssues,
    };
  }, [state, unitCostBySku, catalogBySku]);

  // Handlers for Cost Allocation & Margin Targets
  const handleAddCostPool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!costName.trim() || costAmount <= 0) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/cost-allocations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: costName.trim(),
          costGroup,
          amountVnd: costAmount,
          allocationMethod: costMethod,
          dimension: pnlDimension,
          note: costNote.trim(),
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không lưu được khoản chi phí phân bổ.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setCostName('');
      setCostNote('');
      setShowAddCost(false);
      setNotice({ type: 'ok', text: 'Đã thêm khoản chi phí vào Bảng phân bổ P&L.' });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePullOpexFromLedger = async () => {
    if (actualBookOpexVnd <= 0) {
      setNotice({ type: 'err', text: 'Chưa có phát sinh Chi phí vận hành (TK 641/642 hoặc Phiếu Chi) trong kỳ.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/cost-allocations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Chi phí vận hành thực chi từ Sổ Quỹ & TK 641/642 (${new Date().toISOString().slice(0, 7)})`,
          costGroup: 'admin_overhead',
          amountVnd: actualBookOpexVnd,
          allocationMethod: 'by_revenue',
          dimension: pnlDimension,
          sourceRef: 'Sổ Quỹ & GL 641/642',
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không nạp được chi phí thực tế.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setNotice({
        type: 'ok',
        text: `Đã nạp ${fmtVnd(actualBookOpexVnd)} chi phí thực chi từ Sổ Quỹ & Sổ Cái vào bảng phân bổ P&L.`,
      });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteCostPool = async (id: string) => {
    setBusy(true);
    try {
      const res = await memberAuthFetch(`/api/erp/cost-allocations/${id}`, { method: 'DELETE' });
      const { data } = await safeReadApiJson<{ state?: ErpSuiteState }>(res);
      if (data?.state) onStateChange(data.state);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveMarginTarget = async (targetKey: string, label: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/margin-targets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dimension: pnlDimension,
          targetKey,
          label,
          ...ruleDraft,
        }),
      });
      const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
      if (errorText || !res.ok) {
        setNotice({ type: 'err', text: errorText || 'Không lưu được định biên lợi nhuận.' });
        return;
      }
      if (data?.state) onStateChange(data.state);
      setEditingRuleKey(null);
      setNotice({ type: 'ok', text: `Đã lưu định biên lợi nhuận cho "${label}".` });
    } catch {
      setNotice({ type: 'err', text: 'Lỗi kết nối máy chủ ERP.' });
    } finally {
      setBusy(false);
    }
  };

  // Excel Exporters
  const exportSalesDetailExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      salesLines.map((r) => ({
        'Mã SO': r.so.code,
        'Ngày tạo': (r.so.createdAt || '').slice(0, 10),
        'Khách hàng': r.so.customerName,
        'Kênh bán': SO_CHANNEL_LABELS[r.so.channel],
        'Mã SKU': r.sku,
        'Tên sản phẩm / Dịch vụ': r.productName,
        'Phân loại SP': PRODUCT_TYPE_META[r.productType].label,
        'Nhóm hàng': PRODUCT_CATEGORY_LABELS[r.category],
        'SL Bán': r.qty,
        'SL Tặng KM': r.bonusQty,
        'Đơn giá (VNĐ)': r.unitPriceVnd,
        'CK (%)': r.discountPct,
        'Doanh thu thuần (VNĐ)': r.netRevVnd,
        'Giá vốn COGS (VNĐ)': r.cogsVnd,
        'Lợi nhuận gộp (VNĐ)': r.grossProfitVnd,
        'Biên LN gộp (%)': Number(r.grossMarginPct.toFixed(1)),
        'Phiếu Xuất kho': r.so.warehouseTransferCode || (r.productType === 'service' ? 'Dịch vụ' : 'Chưa tạo'),
        'Công nợ AR 131': r.so.arCode || '—',
        'Bút toán GL': r.so.revenueJournalCode || '—',
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ChiTiet_BanHang_PhanLoai');
    XLSX.writeFile(wb, `ROAR_Coffee_ChiTiet_BanHang_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportPurchaseDetailExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      purchaseLines.map((r) => ({
        'Mã PO/RFQ': r.poCode,
        'Ngày lập': r.date,
        'Nhà cung cấp': r.vendorName,
        'Kho nhập': r.warehouseName,
        'Mã SKU': r.sku,
        'Tên hàng / Vật tư': r.productName,
        'Phân loại SP': PRODUCT_TYPE_META[r.productType].label,
        'Nhóm hàng': PRODUCT_CATEGORY_LABELS[r.category],
        'SL Đặt': r.orderedQty,
        'SL Đã nhập': r.receivedQty,
        'ĐVT': r.unit,
        'Đơn giá nhập (VNĐ)': r.unitPriceVnd,
        'Thành tiền (VNĐ)': r.lineTotalVnd,
        'Trạng thái PO': r.status,
        'Đối chiếu 3 chiều': r.threeWayStatus,
        'Phiếu Nhập kho': r.transferCode || '—',
        'Công nợ AP 331': r.apCode || '—',
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ChiTiet_NhapHang_PhanLoai');
    XLSX.writeFile(wb, `ROAR_Coffee_ChiTiet_NhapHang_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportPnlExcel = () => {
    const ws = XLSX.utils.json_to_sheet(
      pnlMatrix.rows.map((r) => ({
        'Phân khúc': r.label,
        'Số đơn': r.orderCount,
        'Doanh thu thuần (VNĐ)': r.revenueVnd,
        'Giá vốn COGS (VNĐ)': r.cogsVnd,
        'Lợi nhuận gộp (VNĐ)': r.grossProfitVnd,
        'Biên gộp thực (%)': Number(r.grossMarginPct.toFixed(1)),
        'Định biên gộp mục tiêu (%)': r.targetGross,
        'Chi phí phân bổ OPEX (VNĐ)': r.allocatedOpexVnd,
        'Tỷ lệ OPEX / DT (%)': Number(r.opexRatioPct.toFixed(1)),
        'Lợi nhuận thuần P&L (VNĐ)': r.netProfitVnd,
        'Biên thuần thực (%)': Number(r.netMarginPct.toFixed(1)),
        'Định biên thuần mục tiêu (%)': r.targetNet,
        'Đánh giá Định biên':
          r.health === 'hit_target' ? 'Đạt định biên' : r.health === 'warning' ? 'Cảnh báo' : r.health === 'breach' ? 'Dưới định biên' : 'Chưa phát sinh',
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'PhanBoChiPhi_LaiLo_DinhBien');
    XLSX.writeFile(wb, `ROAR_Coffee_PhanBoChiPhi_PnL_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // =========================================================================
  // RENDER MODE 1: DETAILED CLASSIFIED SALES REPORT
  // =========================================================================
  if (mode === 'sales_detail') {
    const totRev = salesLines.reduce((s, r) => s + r.netRevVnd, 0);
    const totCogs = salesLines.reduce((s, r) => s + r.cogsVnd, 0);
    const totGp = totRev - totCogs;

    return (
      <div className="space-y-4">
        {/* Classification Summary Cards by Product Type */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(['storable_lot', 'consumable', 'service'] as ErpProductType[]).map((t) => {
            const g = salesByProductType[t];
            const gp = g.rev - g.cogs;
            const pct = g.rev > 0 ? (gp / g.rev) * 100 : 0;
            return (
              <div
                key={t}
                className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-semibold ${PRODUCT_TYPE_META[t].tone}`}>
                    {PRODUCT_TYPE_META[t].label}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">{g.lines} dòng</span>
                </div>
                <div className="mt-1.5 font-mono-num text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {fmtVnd(g.rev)}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>SL: {g.qty.toLocaleString('vi-VN')}</span>
                  <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                    Lãi gộp {fmtVnd(gp)} ({pct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'storable_lot', 'consumable', 'service'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t === 'all' ? 'Tất cả loại SP' : PRODUCT_TYPE_META[t].shortLabel}
                </button>
              ))}
            </div>

            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as 'all' | ErpSalesOrder['channel'])}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">Tất cả kênh bán</option>
              {(Object.keys(SO_CHANNEL_LABELS) as ErpSalesOrder['channel'][]).map((k) => (
                <option key={k} value={k}>
                  {SO_CHANNEL_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">Mọi TT thanh toán</option>
              <option value="paid">Đã thu đủ</option>
              <option value="partial">Thu từng phần</option>
              <option value="unpaid">Chưa thanh toán</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã SO, KH, SKU..."
                className="h-9 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={exportSalesDetailExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất Excel
            </button>
          </div>
        </div>

        {/* Detailed Classified Sales Table with Interlinks */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3 py-2.5 font-medium">Chứng từ SO & KH</th>
                <th className="px-3 py-2.5 font-medium">Sản phẩm & Phân loại</th>
                <th className="px-3 py-2.5 text-right font-medium">SL (+KM)</th>
                <th className="px-3 py-2.5 text-right font-medium">Doanh thu thuần</th>
                <th className="px-3 py-2.5 text-right font-medium">Giá vốn COGS</th>
                <th className="px-3 py-2.5 text-right font-medium">Lãi gộp / Biên %</th>
                <th className="px-3 py-2.5 text-right font-medium">Interlink Kiểm tra chéo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {salesLines.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    Chưa có dòng bán hàng nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                salesLines.map((r) => (
                  <tr key={r.key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail?.({ type: 'so', id: r.so.id })}
                        className="font-mono-num font-semibold text-sky-700 underline decoration-sky-300 hover:text-sky-900 cursor-pointer dark:text-sky-400"
                      >
                        {r.so.code}
                      </button>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">{r.so.customerName}</div>
                      <div className="text-[10px] text-slate-400">
                        {SO_CHANNEL_LABELS[r.so.channel]} · {(r.so.createdAt || '').slice(0, 10)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.productName}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        <span className="font-mono-num">{r.sku}</span>
                        <span> · </span>
                        <span className={`font-medium ${PRODUCT_TYPE_META[r.productType].tone}`}>
                          {PRODUCT_TYPE_META[r.productType].shortLabel}
                        </span>
                        <span> · {PRODUCT_CATEGORY_LABELS[r.category]}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                      {r.qty.toLocaleString('vi-VN')}
                      {r.bonusQty > 0 ? ` (+${r.bonusQty})` : ''} {r.unit}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtVnd(r.netRevVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-slate-500">
                      {fmtVnd(r.cogsVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(r.grossProfitVnd)}
                      </div>
                      <div
                        className={`text-[11px] ${
                          r.grossMarginPct < 18
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {r.grossMarginPct.toFixed(1)}%
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right text-[11px]">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {r.productType === 'service' ? (
                          <span className="text-indigo-600 dark:text-indigo-400">Dịch vụ</span>
                        ) : r.so.warehouseTransferCode ? (
                          <button
                            type="button"
                            onClick={() =>
                              r.linkedTransferId
                                ? onOpenDetail?.({ type: 'transfer', id: r.linkedTransferId })
                                : onNavigateModule?.('warehouse_wms')
                            }
                            className="font-mono-num font-medium text-teal-700 underline decoration-teal-300 cursor-pointer dark:text-teal-400"
                          >
                            {r.so.warehouseTransferCode}
                          </button>
                        ) : (
                          <span className="text-amber-600">Chưa XK</span>
                        )}
                        {r.so.arCode && (
                          <button
                            type="button"
                            onClick={() => onNavigateModule?.('accounting_gl')}
                            className="font-mono-num font-medium text-amber-700 underline decoration-amber-300 cursor-pointer dark:text-amber-400"
                          >
                            {r.so.arCode}
                          </button>
                        )}
                        {r.so.revenueJournalCode && (
                          <button
                            type="button"
                            onClick={() => onNavigateModule?.('accounting_gl')}
                            className="font-mono-num text-slate-500 underline cursor-pointer dark:text-slate-400"
                          >
                            {r.so.revenueJournalCode}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {salesLines.length > 0 && (
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-semibold dark:border-slate-800 dark:bg-slate-950/60">
                  <td colSpan={3} className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                    Tổng cộng ({salesLines.length} dòng chi tiết)
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(totRev)}</td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(totCogs)}</td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums text-emerald-700 dark:text-emerald-400">
                    {fmtVnd(totGp)} ({totRev > 0 ? ((totGp / totRev) * 100).toFixed(1) : '0.0'}%)
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER MODE 2: DETAILED CLASSIFIED PURCHASING REPORT
  // =========================================================================
  if (mode === 'purchase_detail') {
    const totPurchase = purchaseLines.reduce((s, r) => s + r.lineTotalVnd, 0);
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(['storable_lot', 'consumable', 'service'] as ErpProductType[]).map((t) => {
            const g = purchaseByType[t];
            const pctRecv = g.qty > 0 ? Math.round((g.receivedQty / g.qty) * 100) : 0;
            return (
              <div
                key={t}
                className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className={`text-xs font-semibold ${PRODUCT_TYPE_META[t].tone}`}>
                  Nhập mua — {PRODUCT_TYPE_META[t].label}
                </div>
                <div className="mt-1.5 font-mono-num text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {fmtVnd(g.totalVnd)}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Đặt: {g.qty.toLocaleString('vi-VN')}</span>
                  <span className="font-mono-num">
                    Đã nhập kho: {g.receivedQty.toLocaleString('vi-VN')} ({pctRecv}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'storable_lot', 'consumable', 'service'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t === 'all' ? 'Tất cả loại hàng' : PRODUCT_TYPE_META[t].shortLabel}
                </button>
              ))}
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">Mọi trạng thái PO</option>
              <option value="comparing">Đang so sánh báo giá</option>
              <option value="po_issued">Đã phát hành PO</option>
              <option value="received">Đã nhập kho đủ</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm mã PO, NCC, SKU..."
                className="h-9 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <button
              type="button"
              onClick={exportPurchaseDetailExcel}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất Excel
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3 py-2.5 font-medium">Đơn Mua (PO/RFQ) & NCC</th>
                <th className="px-3 py-2.5 font-medium">Mặt hàng & Phân loại</th>
                <th className="px-3 py-2.5 text-right font-medium">SL Đặt / Nhập</th>
                <th className="px-3 py-2.5 text-right font-medium">Đơn giá nhập</th>
                <th className="px-3 py-2.5 text-right font-medium">Thành tiền</th>
                <th className="px-3 py-2.5 text-right font-medium">Interlink Kiểm tra chéo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {purchaseLines.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Không có dòng nhập hàng nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                purchaseLines.map((r) => (
                  <tr key={r.key} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail?.({ type: 'rfq', id: r.poId })}
                        className="font-mono-num font-semibold text-indigo-700 underline decoration-indigo-300 hover:text-indigo-900 cursor-pointer dark:text-indigo-400"
                      >
                        {r.poCode}
                      </button>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">{r.vendorName}</div>
                      <div className="text-[10px] text-slate-400">
                        {r.warehouseName} · {r.date}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{r.productName}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        <span className="font-mono-num">{r.sku}</span>
                        <span> · </span>
                        <span className={`font-medium ${PRODUCT_TYPE_META[r.productType].tone}`}>
                          {PRODUCT_TYPE_META[r.productType].shortLabel}
                        </span>
                        <span> · {PRODUCT_CATEGORY_LABELS[r.category]}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {r.orderedQty.toLocaleString('vi-VN')}
                      </span>
                      <span className="text-slate-400"> / </span>
                      <span className="text-emerald-700 dark:text-emerald-400">
                        {r.receivedQty.toLocaleString('vi-VN')}
                      </span>{' '}
                      {r.unit}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                      {fmtVnd(r.unitPriceVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono-num font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {fmtVnd(r.lineTotalVnd)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[11px]">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {r.transferCode ? (
                          <button
                            type="button"
                            onClick={() =>
                              r.transferId
                                ? onOpenDetail?.({ type: 'transfer', id: r.transferId })
                                : onNavigateModule?.('warehouse_wms')
                            }
                            className="font-mono-num font-medium text-teal-700 underline decoration-teal-300 cursor-pointer dark:text-teal-400"
                          >
                            {r.transferCode}
                          </button>
                        ) : (
                          <span className="text-slate-400">Chưa NK</span>
                        )}
                        {r.apCode && (
                          <button
                            type="button"
                            onClick={() => onNavigateModule?.('accounting_gl')}
                            className="font-mono-num font-medium text-amber-700 underline decoration-amber-300 cursor-pointer dark:text-amber-400"
                          >
                            {r.apCode}
                          </button>
                        )}
                        {r.journalCode && (
                          <button
                            type="button"
                            onClick={() => onNavigateModule?.('accounting_gl')}
                            className="font-mono-num text-slate-500 underline cursor-pointer dark:text-slate-400"
                          >
                            {r.journalCode}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {purchaseLines.length > 0 && (
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-semibold dark:border-slate-800 dark:bg-slate-950/60">
                  <td colSpan={4} className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                    Tổng giá trị mua hàng ({purchaseLines.length} dòng)
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">{fmtVnd(totPurchase)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER MODE 3: COST ALLOCATION, NET P&L & MARGIN TARGETS (ĐỊNH BIÊN)
  // =========================================================================
  if (mode === 'cost_pnl') {
    return (
      <div className="space-y-5">
        {notice && (
          <div
            className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs ${
              notice.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
            }`}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="ml-3 text-[11px] underline cursor-pointer">
              Đóng
            </button>
          </div>
        )}

        {/* Executive P&L KPIs */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Doanh thu thuần</div>
            <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {fmtVnd(pnlMatrix.totRev)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Giá vốn hàng bán (COGS)</div>
            <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-slate-700 dark:text-slate-300">
              {fmtVnd(pnlMatrix.totCogs)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Lợi nhuận gộp ({pnlMatrix.avgGrossPct.toFixed(1)}%)</div>
            <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {fmtVnd(pnlMatrix.totalGrossProfit)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Tổng Chi phí phân bổ (OPEX)</div>
            <div className="mt-1 font-mono-num text-lg font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {fmtVnd(pnlMatrix.totalPoolVnd)}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs text-slate-500">Lợi nhuận thuần P&L ({pnlMatrix.avgNetPct.toFixed(1)}%)</div>
            <div
              className={`mt-1 font-mono-num text-lg font-semibold tabular-nums ${
                pnlMatrix.totalNetProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {fmtVnd(pnlMatrix.totalNetProfit)}
            </div>
          </div>
        </div>

        {/* P&L Dimension Switch + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPnlDimension('channel')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                pnlDimension === 'channel'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Phân bổ Lãi Lỗ theo Kênh bán hàng
            </button>
            <button
              type="button"
              onClick={() => setPnlDimension('product_type')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                pnlDimension === 'product_type'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Phân bổ theo Loại SP (Lô / Tiêu dùng / Dịch vụ)
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handlePullOpexFromLedger}
              title={`Tổng chi phí thực chi Sổ Quỹ/GL 641-642 hiện tại: ${fmtVnd(actualBookOpexVnd)}`}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Nạp CP thực từ Sổ Quỹ/GL ({fmtVnd(actualBookOpexVnd)})
            </button>
            <button
              type="button"
              onClick={() => setShowAddCost((v) => !v)}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm khoản chi phí phân bổ
            </button>
            <button
              type="button"
              onClick={exportPnlExcel}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Xuất Excel P&L
            </button>
          </div>
        </div>

        {/* Add Cost Pool Form */}
        {showAddCost && (
          <form
            onSubmit={handleAddCostPool}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Thêm khoản Chi phí Vận hành / Gián tiếp cần phân bổ vào Lãi Lỗ (P&L)
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="text-slate-600 dark:text-slate-300">Tên khoản chi phí *</span>
                <input
                  type="text"
                  required
                  value={costName}
                  onChange={(e) => setCostName(e.target.value)}
                  placeholder="VD: Chi phí thuê kho lạnh Quận 7 tháng này"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-600 dark:text-slate-300">Nhóm chi phí</span>
                <select
                  value={costGroup}
                  onChange={(e) => setCostGroup(e.target.value as ErpCostAllocationPool['costGroup'])}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {(Object.keys(COST_GROUP_LABELS) as ErpCostAllocationPool['costGroup'][]).map((k) => (
                    <option key={k} value={k}>
                      {COST_GROUP_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs">
                <span className="text-slate-600 dark:text-slate-300">Số tiền phân bổ (VNĐ) *</span>
                <input
                  type="number"
                  min={1000}
                  step={100000}
                  required
                  value={costAmount}
                  onChange={(e) => setCostAmount(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-num text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="text-slate-600 dark:text-slate-300">Tiêu thức phân bổ (Allocation Driver)</span>
                <select
                  value={costMethod}
                  onChange={(e) => setCostMethod(e.target.value as ErpCostAllocationMethod)}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {(Object.keys(ALLOC_METHOD_LABELS) as ErpCostAllocationMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {ALLOC_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="text-slate-600 dark:text-slate-300">Ghi chú / Tài khoản liên kết</span>
                <input
                  type="text"
                  value={costNote}
                  onChange={(e) => setCostNote(e.target.value)}
                  placeholder="VD: TK 6417 — Phân bổ theo sản lượng giao"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCost(false)}
                className="h-8.5 rounded-lg border border-slate-200 px-3 text-xs text-slate-600 cursor-pointer dark:border-slate-700 dark:text-slate-300"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
              >
                <Save className="h-3.5 w-3.5" />
                Lưu khoản phân bổ
              </button>
            </div>
          </form>
        )}

        {/* Main P&L & Margin Targets (Định biên) Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Bảng Lãi Lỗ Thực (P&L) sau Phân bổ Chi phí & So sánh Định biên Lợi nhuận
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bấm &quot;Sửa định biên&quot; trên từng dòng để đặt mức Biên gộp mục tiêu/sàn, Biên thuần mục tiêu/sàn và Trần tỷ lệ OPEX (%).
            </p>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3.5 py-2.5 font-medium">Phân khúc ({pnlDimension === 'channel' ? 'Kênh bán' : 'Loại SP'})</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Doanh thu thuần</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Lãi gộp & Biên %</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Chi phí phân bổ (OPEX)</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Lãi thuần (Net P&L)</th>
                <th className="px-2.5 py-2.5 text-right font-medium">Định biên (Sàn / Mục tiêu)</th>
                <th className="px-3 py-2.5 text-right font-medium">Đánh giá</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {pnlMatrix.rows.map((r) => {
                const isEditing = editingRuleKey === r.key;
                return (
                  <React.Fragment key={r.key}>
                    <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{r.label}</div>
                        <div className="text-[11px] text-slate-400">
                          {r.orderCount} đơn · SL {r.qty.toLocaleString('vi-VN')}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{fmtVnd(r.revenueVnd)}</div>
                        <div className="text-[11px] text-slate-400">COGS {fmtVnd(r.cogsVnd)}</div>
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums">
                        <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {fmtVnd(r.grossProfitVnd)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            r.grossMarginPct < r.floorGross
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {r.grossMarginPct.toFixed(1)}%
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums">
                        <div className="text-amber-700 dark:text-amber-400">{fmtVnd(r.allocatedOpexVnd)}</div>
                        <div
                          className={`text-[11px] ${
                            r.opexRatioPct > r.maxOpex
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {r.opexRatioPct.toFixed(1)}% DT (Trần {r.maxOpex}%)
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num tabular-nums">
                        <div
                          className={`font-semibold ${
                            r.netProfitVnd >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {fmtVnd(r.netProfitVnd)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            r.netMarginPct < r.floorNet
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {r.netMarginPct.toFixed(1)}%
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-right font-mono-num text-[11px] text-slate-600 dark:text-slate-300">
                        <div>
                          Gộp: {r.floorGross}%–{r.targetGross}%
                        </div>
                        <div>
                          Thuần: {r.floorNet}%–{r.targetNet}%
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={`text-[11px] font-semibold ${
                              r.health === 'hit_target'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : r.health === 'warning'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : r.health === 'breach'
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-slate-400'
                            }`}
                          >
                            {r.health === 'hit_target'
                              ? 'Đạt định biên'
                              : r.health === 'warning'
                                ? 'Chưa đạt mục tiêu'
                                : r.health === 'breach'
                                  ? 'Vỡ định biên sàn'
                                  : 'Chưa có đơn'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRuleKey(isEditing ? null : r.key);
                              setRuleDraft({
                                targetGrossMarginPct: r.targetGross,
                                floorGrossMarginPct: r.floorGross,
                                targetNetMarginPct: r.targetNet,
                                floorNetMarginPct: r.floorNet,
                                maxOpexRatioPct: r.maxOpex,
                              });
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-500 underline hover:text-slate-900 cursor-pointer dark:text-slate-400"
                          >
                            <Pencil className="h-3 w-3" />
                            Sửa định biên
                          </button>
                        </div>
                      </td>
                    </tr>
                    {isEditing && (
                      <tr className="bg-slate-50/80 dark:bg-slate-950/60">
                        <td colSpan={7} className="px-4 py-3">
                          <div className="flex flex-wrap items-end gap-3 text-xs">
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-500">Biên gộp sàn (%)</span>
                              <input
                                type="number"
                                value={ruleDraft.floorGrossMarginPct}
                                onChange={(e) =>
                                  setRuleDraft((d) => ({ ...d, floorGrossMarginPct: Number(e.target.value) }))
                                }
                                className="h-8 w-20 rounded border border-slate-300 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-500">Biên gộp mục tiêu (%)</span>
                              <input
                                type="number"
                                value={ruleDraft.targetGrossMarginPct}
                                onChange={(e) =>
                                  setRuleDraft((d) => ({ ...d, targetGrossMarginPct: Number(e.target.value) }))
                                }
                                className="h-8 w-20 rounded border border-slate-300 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-500">Biên thuần sàn (%)</span>
                              <input
                                type="number"
                                value={ruleDraft.floorNetMarginPct}
                                onChange={(e) =>
                                  setRuleDraft((d) => ({ ...d, floorNetMarginPct: Number(e.target.value) }))
                                }
                                className="h-8 w-20 rounded border border-slate-300 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-500">Biên thuần mục tiêu (%)</span>
                              <input
                                type="number"
                                value={ruleDraft.targetNetMarginPct}
                                onChange={(e) =>
                                  setRuleDraft((d) => ({ ...d, targetNetMarginPct: Number(e.target.value) }))
                                }
                                className="h-8 w-20 rounded border border-slate-300 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="text-[11px] text-slate-500">Trần OPEX / DT (%)</span>
                              <input
                                type="number"
                                value={ruleDraft.maxOpexRatioPct}
                                onChange={(e) =>
                                  setRuleDraft((d) => ({ ...d, maxOpexRatioPct: Number(e.target.value) }))
                                }
                                className="h-8 w-20 rounded border border-slate-300 bg-white px-2 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-900"
                              />
                            </label>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSaveMarginTarget(r.key, r.label)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                            >
                              <Save className="h-3.5 w-3.5" />
                              Lưu định biên
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRuleKey(null)}
                              className="h-8 rounded-lg border border-slate-200 px-2.5 text-xs text-slate-500 cursor-pointer dark:border-slate-700"
                            >
                              Hủy
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Active Cost Allocation Pools List */}
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
              Danh sách Quỹ Chi phí đang phân bổ ({costPools.length} khoản · Tổng {fmtVnd(pnlMatrix.totalPoolVnd)})
            </h3>
            {onNavigateModule && (
              <button
                type="button"
                onClick={() => onNavigateModule('cash_treasury')}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer dark:text-sky-400"
              >
                Đối chiếu Sổ Quỹ Thu Chi <ExternalLink className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {costPools.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100">
                    <span className="font-mono-num text-slate-400 mr-1.5">{c.code}</span>
                    {c.name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {COST_GROUP_LABELS[c.costGroup]} · Tiêu thức: {ALLOC_METHOD_LABELS[c.allocationMethod]}
                    {c.sourceRef ? ` · Nguồn: ${c.sourceRef}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono-num font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                    {fmtVnd(c.amountVnd)}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteCostPool(c.id)}
                    title="Xóa khoản chi phí này"
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // RENDER MODE 4: CROSS-MODULE INTERLINK & RECONCILIATION AUDIT
  // =========================================================================
  const shownSalesChains = auditReport.salesChains.filter((c) => !onlyIssues || !c.ok);
  const shownPoChains = auditReport.purchaseChains.filter((c) => !onlyIssues || !c.ok);

  return (
    <div className="space-y-4">
      {/* Audit Health KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Tổng điểm kiểm tra chéo</div>
          <div className="mt-1 font-mono-num text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {auditReport.totalChecks} mắt xích
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Chuỗi Bán hàng (SO↔XK↔131↔511)</div>
          <div
            className={`mt-1 font-mono-num text-xl font-semibold tabular-nums ${
              auditReport.salesIssueCount === 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {auditReport.salesIssueCount === 0 ? 'Khớp 100%' : `${auditReport.salesIssueCount} lệch`}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Chuỗi Mua hàng (PO↔NK↔331↔156)</div>
          <div
            className={`mt-1 font-mono-num text-xl font-semibold tabular-nums ${
              auditReport.poIssueCount === 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {auditReport.poIssueCount === 0 ? 'Khớp 100%' : `${auditReport.poIssueCount} lệch`}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Đối soát Sổ chi tiết ↔ Sổ cái GL</div>
          <div
            className={`mt-1 font-mono-num text-xl font-semibold tabular-nums ${
              auditReport.ledgerDiffCount === 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {auditReport.ledgerDiffCount === 0
              ? 'Cân khớp 4/4'
              : `${auditReport.ledgerDiffCount}/4 có chênh lệch`}
          </div>
        </div>
      </div>

      {/* Audit Section Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(
            [
              { id: 'all', label: 'Tất cả kiểm tra chéo' },
              { id: 'ledgers', label: 'Sổ Chi tiết ↔ Sổ Cái' },
              { id: 'sales', label: `Chuỗi Bán hàng (${auditReport.salesChains.length})` },
              { id: 'purchasing', label: `Chuỗi Mua hàng (${auditReport.purchaseChains.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAuditSection(t.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer ${
                auditSection === t.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setOnlyIssues((v) => !v)}
          className={`h-8.5 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
            onlyIssues
              ? 'border-rose-600 bg-rose-600 text-white'
              : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Chỉ lọc dòng có sai lệch / cảnh báo
        </button>
      </div>

      {/* Section A: Subledger <-> GL Reconciliation */}
      {(auditSection === 'all' || auditSection === 'ledgers') && (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              1. Đối soát chéo Sổ Chi tiết Phân hệ ↔ Sổ Cái Tổng hợp (TT200/TT133)
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {auditReport.ledgerChecks.map((chk) => (
              <div
                key={chk.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{chk.title}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <button
                      type="button"
                      onClick={() => onNavigateModule?.(chk.leftModule)}
                      className="inline-flex items-center gap-1 font-medium text-sky-700 underline cursor-pointer dark:text-sky-400"
                    >
                      {chk.leftLabel}: <span className="font-mono-num">{fmtVnd(chk.leftVal)}</span>
                    </button>
                    <span>↔</span>
                    <button
                      type="button"
                      onClick={() => onNavigateModule?.(chk.rightModule)}
                      className="inline-flex items-center gap-1 font-medium text-indigo-700 underline cursor-pointer dark:text-indigo-400"
                    >
                      {chk.rightLabel}: <span className="font-mono-num">{fmtVnd(chk.rightVal)}</span>
                    </button>
                  </div>
                </div>
                <div className="text-right font-mono-num tabular-nums">
                  {chk.status === 'matched' ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Khớp cân bằng
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Lệch {chk.variance > 0 ? '+' : ''}
                      {fmtVnd(chk.variance)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section B: Sales End-to-End Interlink Chain */}
      {(auditSection === 'all' || auditSection === 'sales') && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              2. Kiểm tra chéo Chuỗi Bán hàng (Đơn SO → Phiếu Xuất Kho → Công nợ AR 131 → Bút toán GL)
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3.5 py-2.5 font-medium">Đơn Bán hàng (SO)</th>
                <th className="px-3 py-2.5 font-medium">Mắt xích Interlink (Bấm để mở ngay)</th>
                <th className="px-3 py-2.5 text-right font-medium">Giá trị / Biên LN</th>
                <th className="px-3.5 py-2.5 text-right font-medium">Kết quả kiểm tra chéo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shownSalesChains.map((c) => (
                <tr key={c.so.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/25">
                  <td className="px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenDetail?.({ type: 'so', id: c.so.id })}
                      className="font-mono-num font-semibold text-sky-700 underline cursor-pointer dark:text-sky-400"
                    >
                      {c.so.code}
                    </button>
                    <div className="text-[11px] text-slate-500">{c.so.customerName}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onOpenDetail?.({ type: 'so', id: c.so.id })}
                        className="inline-flex items-center gap-1 font-mono-num font-medium text-sky-700 underline cursor-pointer dark:text-sky-400"
                      >
                        <Link2 className="h-3 w-3" />
                        {c.so.code}
                      </button>
                      <ArrowRight className="h-3 w-3 text-slate-300" />
                      {c.isPureService ? (
                        <span className="text-indigo-600">Dịch vụ (không cần XK)</span>
                      ) : c.tr ? (
                        <button
                          type="button"
                          onClick={() => onOpenDetail?.({ type: 'transfer', id: c.tr!.id })}
                          className="font-mono-num font-medium text-teal-700 underline cursor-pointer dark:text-teal-400"
                        >
                          {c.tr.code} ({c.tr.status === 'done' ? 'Đã xuất' : 'Chờ xuất'})
                        </button>
                      ) : (
                        <span className="text-rose-600">Thiếu XK</span>
                      )}
                      <ArrowRight className="h-3 w-3 text-slate-300" />
                      {c.ar ? (
                        <button
                          type="button"
                          onClick={() => onNavigateModule?.('accounting_gl')}
                          className="font-mono-num font-medium text-amber-700 underline cursor-pointer dark:text-amber-400"
                        >
                          {c.ar.code} ({c.ar.status === 'paid' ? 'Đã thu' : 'Còn nợ'})
                        </button>
                      ) : (
                        <span className="text-slate-400">Chưa có AR</span>
                      )}
                      <ArrowRight className="h-3 w-3 text-slate-300" />
                      {c.glRev ? (
                        <button
                          type="button"
                          onClick={() => onNavigateModule?.('accounting_gl')}
                          className="font-mono-num text-slate-600 underline cursor-pointer dark:text-slate-300"
                        >
                          {c.glRev.code}
                        </button>
                      ) : (
                        <span className="text-slate-400">Chưa có GL</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono-num tabular-nums">
                    <div>{fmtVnd(c.so.totalVnd)}</div>
                    <div className="text-[11px] text-slate-500">Biên {c.gmPct.toFixed(1)}%</div>
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {c.ok ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Liên kết khớp
                      </span>
                    ) : (
                      <div className="space-y-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        {c.issues.map((msg, i) => (
                          <div key={i}>{msg}</div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Section C: Purchasing End-to-End Interlink Chain */}
      {(auditSection === 'all' || auditSection === 'purchasing') && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              3. Kiểm tra chéo Chuỗi Mua hàng (PO/RFQ → Phiếu Nhập Kho → Công nợ AP 331 → Sổ cái 156)
            </h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
                <th className="px-3.5 py-2.5 font-medium">Đơn Mua hàng (PO)</th>
                <th className="px-3 py-2.5 font-medium">Mắt xích Interlink (Bấm để mở ngay)</th>
                <th className="px-3 py-2.5 text-right font-medium">Trạng thái</th>
                <th className="px-3.5 py-2.5 text-right font-medium">Kết quả kiểm tra chéo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shownPoChains.map((c) => (
                <tr key={c.po.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/25">
                  <td className="px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenDetail?.({ type: 'rfq', id: c.po.id })}
                      className="font-mono-num font-semibold text-indigo-700 underline cursor-pointer dark:text-indigo-400"
                    >
                      {c.po.code}
                    </button>
                    <div className="text-[11px] text-slate-500">{c.po.vendorName || c.po.itemName}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onOpenDetail?.({ type: 'rfq', id: c.po.id })}
                        className="inline-flex items-center gap-1 font-mono-num font-medium text-indigo-700 underline cursor-pointer dark:text-indigo-400"
                      >
                        <Link2 className="h-3 w-3" />
                        {c.po.code}
                      </button>
                      <ArrowRight className="h-3 w-3 text-slate-300" />
                      {c.tr ? (
                        <button
                          type="button"
                          onClick={() => onOpenDetail?.({ type: 'transfer', id: c.tr!.id })}
                          className="font-mono-num font-medium text-teal-700 underline cursor-pointer dark:text-teal-400"
                        >
                          {c.tr.code} ({c.tr.status === 'done' ? 'Đã nhập' : 'Chờ nhập'})
                        </button>
                      ) : (
                        <span className="text-slate-400">Chưa có NK</span>
                      )}
                      <ArrowRight className="h-3 w-3 text-slate-300" />
                      {c.ap ? (
                        <button
                          type="button"
                          onClick={() => onNavigateModule?.('accounting_gl')}
                          className="font-mono-num font-medium text-amber-700 underline cursor-pointer dark:text-amber-400"
                        >
                          {c.ap.code}
                        </button>
                      ) : (
                        <span className="text-slate-400">Chưa có AP</span>
                      )}
                      <ArrowRight className="h-3 w-3 text-slate-300" />
                      {c.gl ? (
                        <button
                          type="button"
                          onClick={() => onNavigateModule?.('accounting_gl')}
                          className="font-mono-num text-slate-600 underline cursor-pointer dark:text-slate-300"
                        >
                          {c.gl.code}
                        </button>
                      ) : (
                        <span className="text-slate-400">Chưa có GL</span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right text-[11px] text-slate-600 dark:text-slate-300">
                    {c.po.status === 'received'
                      ? 'Đã nhập kho'
                      : c.po.status === 'po_issued'
                        ? 'Đã phát hành PO'
                        : 'So sánh báo giá'}
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {c.ok ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Liên kết khớp
                      </span>
                    ) : (
                      <div className="space-y-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        {c.issues.map((msg, i) => (
                          <div key={i}>{msg}</div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
