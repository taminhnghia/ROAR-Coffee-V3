import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  LayoutDashboard,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';

interface ErpModuleDashboardProps {
  activeSubModule: ErpSubModuleId;
  moduleTitle: string;
  state: ErpSuiteState;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  onOpenDetail: (target: ErpDetailTarget) => void;
}

interface DashboardCard {
  id: string;
  title: string;
  subtitle: string;
  primaryValue: string;
  primaryTone?: 'default' | 'emerald' | 'amber' | 'rose' | 'sky';
  accentTop: string;
  metrics: Array<{ label: string; value: string }>;
  ctaLabel?: string;
  onCtaClick?: () => void;
}

const STORAGE_KEY = 'nexo_erp_module_dash_collapsed';

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
const fmtCompactVnd = (n: number) => {
  const abs = Math.abs(n || 0);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)} tỷ`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} tr`;
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
};

const TONE_CLS: Record<NonNullable<DashboardCard['primaryTone']>, string> = {
  default: 'text-slate-900 dark:text-white',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  sky: 'text-sky-700 dark:text-sky-400',
};

export const ErpModuleDashboard: React.FC<ErpModuleDashboardProps> = ({
  activeSubModule,
  moduleTitle,
  state,
  onNavigateModule,
  onOpenDetail,
}) => {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage failure
      }
      return next;
    });
  };

  const { heading, summaryLine, cards } = useMemo((): {
    heading: string;
    summaryLine: string;
    cards: DashboardCard[];
  } => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const in30DaysIso = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

    const salesOrders = state.salesOrders || [];
    const rfqs = state.rfqs || [];
    const transfers = state.warehouseTransfers || [];
    const stockLots = state.stockLots || [];
    const debts = state.debtEntries || [];
    const journals = state.journalEntries || [];
    const vaults = state.cashVaults || [];
    const cashTxs = state.cashTransactions || [];
    const remittances = state.storeRemittances || [];
    const shifts = state.cashShifts || [];
    const approvals = state.approvals || [];
    const esignDocs = state.esignDocs || [];

    switch (activeSubModule) {
      case 'warehouse_wms': {
        const inbound = transfers.filter((t) => t.direction === 'inbound_po');
        const inboundPending = inbound.filter((t) => t.status === 'pending');
        const outbound = transfers.filter((t) => t.direction === 'outbound_so');
        const outboundPending = outbound.filter((t) => t.status === 'pending');
        const internal = transfers.filter((t) => t.direction === 'internal_transfer');
        const internalPending = internal.filter((t) => t.status === 'pending');
        const expiringLots = stockLots.filter(
          (l) => l.qtyOnHand > 0 && l.expiryDate && l.expiryDate <= in30DaysIso
        );
        const stockVal = stockLots.reduce((s, l) => s + l.qtyOnHand * l.unitCostVnd, 0);

        return {
          heading: 'Tổng quan Vận hành Kho (Inventory Overview)',
          summaryLine: `${inboundPending.length} phiếu nhập chờ · ${outboundPending.length} phiếu xuất chờ · Tồn kho ${fmtCompactVnd(stockVal)}`,
          cards: [
            {
              id: 'wms_in',
              title: 'Phiếu Nhập kho (PO)',
              subtitle: 'Nhận hàng từ Nhà cung cấp',
              primaryValue: `${inboundPending.length} chờ nhập`,
              primaryTone: inboundPending.length > 0 ? 'amber' : 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'Tổng phiếu nhập', value: `${inbound.length}` },
                { label: 'Đã ghi thẻ kho', value: `${inbound.filter((t) => t.status === 'done').length}` },
              ],
              ctaLabel: inboundPending[0] ? `Mở ${inboundPending[0].code}` : 'Xem Mua hàng',
              onCtaClick: () =>
                inboundPending[0]
                  ? onOpenDetail({ type: 'transfer', id: inboundPending[0].id })
                  : onNavigateModule('procurement_rfq'),
            },
            {
              id: 'wms_out',
              title: 'Phiếu Xuất kho (SO FEFO)',
              subtitle: 'Giao hàng theo Đơn Bán SO',
              primaryValue: `${outboundPending.length} chờ xuất`,
              primaryTone: outboundPending.length > 0 ? 'sky' : 'emerald',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Tổng phiếu xuất', value: `${outbound.length}` },
                { label: 'Đã xuất trừ tồn', value: `${outbound.filter((t) => t.status === 'done').length}` },
              ],
              ctaLabel: outboundPending[0] ? `Xử lý ${outboundPending[0].code}` : 'Mở Đơn Bán',
              onCtaClick: () =>
                outboundPending[0]
                  ? onOpenDetail({ type: 'transfer', id: outboundPending[0].id })
                  : onNavigateModule('sales_fmcg'),
            },
            {
              id: 'wms_internal',
              title: 'Điều chuyển & Kệ Bin',
              subtitle: `${(state.warehouses || []).length} kho · ${(state.warehouseBins || []).length} vị trí kệ`,
              primaryValue: `${internalPending.length} lệnh mở`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [
                { label: 'Wave Picking', value: `${(state.wavePicks || []).length}` },
                { label: 'Đang giữ chỗ', value: `${(state.stockReservations || []).length}` },
              ],
              ctaLabel: internalPending[0] ? `Mở ${internalPending[0].code}` : 'Kiểm kê Kho',
              onCtaClick: () =>
                internalPending[0]
                  ? onOpenDetail({ type: 'transfer', id: internalPending[0].id })
                  : onNavigateModule('store_ops'),
            },
            {
              id: 'wms_fefo',
              title: 'Giá trị Tồn & Cận date',
              subtitle: 'Kiểm soát Lô HSD chuẩn FEFO',
              primaryValue: fmtCompactVnd(stockVal),
              primaryTone: expiringLots.length > 0 ? 'rose' : 'emerald',
              accentTop: 'border-t-rose-500',
              metrics: [
                { label: 'Lô cận date ≤30n', value: `${expiringLots.length} lô` },
                { label: 'Thẻ kho XNT', value: `${(state.stockMoves || []).length} dòng` },
              ],
              ctaLabel: transfers[0] ? `Mở ${transfers[0].code}` : 'Mở Sổ cái Kho',
              onCtaClick: () =>
                transfers[0]
                  ? onOpenDetail({ type: 'transfer', id: transfers[0].id })
                  : onNavigateModule('accounting_gl'),
            },
          ],
        };
      }

      case 'accounting_gl': {
        const arList = debts.filter((d) => d.type === 'receivable');
        const apList = debts.filter((d) => d.type === 'payable');
        const arOpen = arList.filter((d) => d.remainingAmountVnd > 0);
        const apOpen = apList.filter((d) => d.remainingAmountVnd > 0);
        const arRemain = arOpen.reduce((s, d) => s + d.remainingAmountVnd, 0);
        const apRemain = apOpen.reduce((s, d) => s + d.remainingAmountVnd, 0);
        const bankBal = vaults
          .filter((v) => v.branchType === 'bank_account')
          .reduce((s, v) => s + v.currentBalanceVnd, 0);
        const cashBal = vaults
          .filter((v) => v.branchType !== 'bank_account')
          .reduce((s, v) => s + v.currentBalanceVnd, 0);

        return {
          heading: 'Bảng điều khiển Kế toán & Nhật ký (Accounting Dashboard)',
          summaryLine: `AR 131: ${fmtCompactVnd(arRemain)} · AP 331: ${fmtCompactVnd(apRemain)} · ${journals.length} bút toán GL`,
          cards: [
            {
              id: 'acc_ar',
              title: 'Phải thu KH — TK 131',
              subtitle: 'Hóa đơn bán hàng & công nợ đại lý',
              primaryValue: fmtCompactVnd(arRemain),
              primaryTone: arOpen.some((d) => d.status === 'overdue') ? 'rose' : 'sky',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Phiếu đang mở', value: `${arOpen.length}` },
                { label: 'Quá hạn TT', value: `${arOpen.filter((d) => d.status === 'overdue').length}` },
              ],
              ctaLabel: arOpen[0] ? `Thu ${arOpen[0].code}` : 'Xem Đơn Bán',
              onCtaClick: () =>
                arOpen[0]
                  ? onOpenDetail({ type: 'debt', id: arOpen[0].id })
                  : onNavigateModule('sales_fmcg'),
            },
            {
              id: 'acc_ap',
              title: 'Phải trả NCC — TK 331',
              subtitle: 'Hóa đơn mua hàng & đối khớp 3 chiều',
              primaryValue: fmtCompactVnd(apRemain),
              primaryTone: apOpen.some((d) => d.status === 'overdue') ? 'rose' : 'amber',
              accentTop: 'border-t-amber-600',
              metrics: [
                { label: 'Phiếu chờ trả', value: `${apOpen.length}` },
                { label: 'Lệnh chi loạt', value: `${(state.paymentRuns || []).length}` },
              ],
              ctaLabel: apOpen[0] ? `Chi ${apOpen[0].code}` : 'Xem Mua hàng',
              onCtaClick: () =>
                apOpen[0]
                  ? onOpenDetail({ type: 'debt', id: apOpen[0].id })
                  : onNavigateModule('procurement_rfq'),
            },
            {
              id: 'acc_bank',
              title: 'Ngân hàng — TK 112',
              subtitle: 'Số dư tài khoản ngân hàng & đối soát',
              primaryValue: fmtCompactVnd(bankBal),
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'TK Ngân hàng', value: `${vaults.filter((v) => v.branchType === 'bank_account').length}` },
                { label: 'Dòng đối soát', value: `${(state.bankReconciliations || []).length}` },
              ],
              ctaLabel: 'Mở Sổ quỹ & NH',
              onCtaClick: () => onNavigateModule('cash_treasury'),
            },
            {
              id: 'acc_gl',
              title: 'Tiền mặt (111) & Sổ cái',
              subtitle: 'Bút toán kép TT200 tự động liên thông',
              primaryValue: `${journals.length} bút toán`,
              primaryTone: 'default',
              accentTop: 'border-t-slate-800',
              metrics: [
                { label: 'Tồn két mặt', value: fmtCompactVnd(cashBal) },
                { label: 'Hệ thống TK', value: `${(state.glAccounts || []).length} TK` },
              ],
              ctaLabel: journals[0] ? `Xem ${journals[0].code}` : undefined,
              onCtaClick: () =>
                journals[0] ? onOpenDetail({ type: 'journal', id: journals[0].id }) : undefined,
            },
          ],
        };
      }

      case 'sales_fmcg': {
        const draftSo = salesOrders.filter((s) => s.status === 'draft');
        const pendingDelivery = salesOrders.filter(
          (s) => s.status === 'confirmed' && s.deliveryStatus !== 'delivered'
        );
        const pendingOutTr = transfers.find(
          (t) => t.direction === 'outbound_so' && t.status === 'pending'
        );
        const unpaidSo = salesOrders.filter(
          (s) => s.status !== 'draft' && s.paymentStatus !== 'paid'
        );
        const firstOpenAr = debts.find(
          (d) => d.type === 'receivable' && d.remainingAmountVnd > 0
        );
        const totalRevenue = salesOrders.reduce((s, o) => s + o.totalVnd, 0);
        const linkedPoCount = rfqs.filter((r) =>
          salesOrders.some((so) => r.referenceCode === so.code)
        ).length;

        return {
          heading: 'Bảng điều khiển Kinh doanh & Đơn Bán (Sales Dashboard)',
          summaryLine: `${salesOrders.length} đơn SO · Doanh số ${fmtCompactVnd(totalRevenue)} · ${pendingDelivery.length} chờ xuất kho`,
          cards: [
            {
              id: 'so_draft',
              title: 'Nháp & Báo giá (Quotes)',
              subtitle: 'Chờ khách chốt & xác nhận SO',
              primaryValue: `${draftSo.length} đơn nháp`,
              primaryTone: draftSo.length > 0 ? 'amber' : 'default',
              accentTop: 'border-t-amber-500',
              metrics: [
                { label: 'Báo giá mở', value: `${(state.salesQuotations || []).length}` },
                { label: 'Bảng giá tầng', value: `${(state.salesPricelists || []).length}` },
              ],
              ctaLabel: draftSo[0]
                ? `Duyệt ${draftSo[0].code}`
                : salesOrders[0]
                  ? `Mở ${salesOrders[0].code}`
                  : undefined,
              onCtaClick: () =>
                draftSo[0]
                  ? onOpenDetail({ type: 'so', id: draftSo[0].id })
                  : salesOrders[0]
                    ? onOpenDetail({ type: 'so', id: salesOrders[0].id })
                    : undefined,
            },
            {
              id: 'so_ship',
              title: 'Chờ Kho xuất FEFO',
              subtitle: 'Đơn đã xác nhận đang đẩy WMS',
              primaryValue: `${pendingDelivery.length} đơn chờ giao`,
              primaryTone: pendingDelivery.length > 0 ? 'sky' : 'emerald',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Đã giao đủ', value: `${salesOrders.filter((s) => s.deliveryStatus === 'delivered').length}` },
                { label: 'PO mua bù gắn SO', value: `${linkedPoCount}` },
              ],
              ctaLabel: pendingOutTr
                ? `Mở phiếu kho ${pendingOutTr.code}`
                : pendingDelivery[0]
                  ? `Mở ${pendingDelivery[0].code}`
                  : 'Mở Kho WMS',
              onCtaClick: () =>
                pendingOutTr
                  ? onOpenDetail({ type: 'transfer', id: pendingOutTr.id })
                  : pendingDelivery[0]
                    ? onOpenDetail({ type: 'so', id: pendingDelivery[0].id })
                    : onNavigateModule('warehouse_wms'),
            },
            {
              id: 'so_collect',
              title: 'Chờ thu Công nợ (AR 131)',
              subtitle: 'Đơn chưa tất toán 100%',
              primaryValue: `${unpaidSo.length} đơn mở`,
              primaryTone: unpaidSo.length > 0 ? 'rose' : 'emerald',
              accentTop: 'border-t-rose-500',
              metrics: [
                { label: 'Đã thu đủ', value: `${salesOrders.filter((s) => s.paymentStatus === 'paid').length}` },
                { label: 'Tiền cọc đã thu', value: `${(state.orderDeposits || []).filter((d) => d.docType === 'so').length} đợt` },
              ],
              ctaLabel: firstOpenAr ? `Mở ${firstOpenAr.code} (AR 131)` : 'Mở Công nợ 131',
              onCtaClick: () =>
                firstOpenAr
                  ? onOpenDetail({ type: 'debt', id: firstOpenAr.id })
                  : onNavigateModule('accounting_gl'),
            },
            {
              id: 'so_rev',
              title: 'Tổng Doanh số SO',
              subtitle: 'Liên thông Kho + Kế toán 4 chiều',
              primaryValue: fmtCompactVnd(totalRevenue),
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'Tổng đơn SO', value: `${salesOrders.length}` },
                { label: 'Trả hàng Credit', value: `${(state.salesReturns || []).length}` },
              ],
              ctaLabel: salesOrders[0] ? `Chi tiết ${salesOrders[0].code}` : undefined,
              onCtaClick: () =>
                salesOrders[0] ? onOpenDetail({ type: 'so', id: salesOrders[0].id }) : undefined,
            },
          ],
        };
      }

      case 'procurement_rfq': {
        const comparing = rfqs.filter((r) => r.status === 'comparing');
        const issued = rfqs.filter((r) => r.status === 'po_issued');
        const received = rfqs.filter((r) => r.status === 'received');
        const pendingInTr = transfers.find(
          (t) => t.direction === 'inbound_po' && t.status === 'pending'
        );
        const totalPoVal = rfqs.reduce(
          (s, r) => s + (r.totalVnd || r.poQty * r.poUnitPriceVnd),
          0
        );
        const apOpen = debts.filter((d) => d.type === 'payable' && d.remainingAmountVnd > 0);

        return {
          heading: 'Bảng điều khiển Mua hàng & Cung ứng (Purchase Dashboard)',
          summaryLine: `${rfqs.length} đơn PO/RFQ · Tổng giá trị ${fmtCompactVnd(totalPoVal)} · ${issued.length} chờ nhập kho`,
          cards: [
            {
              id: 'po_rfq',
              title: 'RFQ & Đề xuất PR',
              subtitle: 'Đang so sánh báo giá NCC',
              primaryValue: `${comparing.length} RFQ mở`,
              primaryTone: comparing.length > 0 ? 'amber' : 'default',
              accentTop: 'border-t-amber-500',
              metrics: [
                { label: 'Đề xuất PR', value: `${(state.purchaseRequisitions || []).length}` },
                { label: 'Bảng giá HĐ NCC', value: `${(state.vendorPricelists || []).length}` },
              ],
              ctaLabel: comparing[0]
                ? `Mở ${comparing[0].code}`
                : rfqs[0]
                  ? `Xem ${rfqs[0].code}`
                  : undefined,
              onCtaClick: () =>
                comparing[0]
                  ? onOpenDetail({ type: 'rfq', id: comparing[0].id })
                  : rfqs[0]
                    ? onOpenDetail({ type: 'rfq', id: rfqs[0].id })
                    : undefined,
            },
            {
              id: 'po_inbound',
              title: 'PO Chờ nhập Kho',
              subtitle: 'Đã phát hành đơn mua sang WMS',
              primaryValue: `${issued.length} PO chờ nhập`,
              primaryTone: issued.length > 0 ? 'sky' : 'emerald',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Đã nhận kho', value: `${received.length + rfqs.filter((r) => r.status === 'matched_paid').length}` },
                { label: 'Tổng giá trị PO', value: fmtCompactVnd(totalPoVal) },
              ],
              ctaLabel: pendingInTr
                ? `Mở phiếu nhập ${pendingInTr.code}`
                : issued[0]
                  ? `Xem ${issued[0].code}`
                  : 'Mở Kho Nhập',
              onCtaClick: () =>
                pendingInTr
                  ? onOpenDetail({ type: 'transfer', id: pendingInTr.id })
                  : issued[0]
                    ? onOpenDetail({ type: 'rfq', id: issued[0].id })
                    : onNavigateModule('warehouse_wms'),
            },
            {
              id: 'po_3way',
              title: 'Đối khớp 3 chiều (3-Way)',
              subtitle: 'PO ↔ Phiếu Kho ↔ Hóa đơn NCC',
              primaryValue: `${received.length} chờ khớp`,
              primaryTone: received.length > 0 ? 'amber' : 'emerald',
              accentTop: 'border-t-indigo-600',
              metrics: [
                { label: 'Đã khớp 100%', value: `${rfqs.filter((r) => r.threeWayStatus === 'matched').length}` },
                { label: 'Landed Cost', value: `${(state.landedCosts || []).length}` },
              ],
              ctaLabel: received[0]
                ? `Khớp ${received[0].code}`
                : rfqs[0]
                  ? `Xem ${rfqs[0].code}`
                  : undefined,
              onCtaClick: () =>
                received[0]
                  ? onOpenDetail({ type: 'rfq', id: received[0].id })
                  : rfqs[0]
                    ? onOpenDetail({ type: 'rfq', id: rfqs[0].id })
                    : undefined,
            },
            {
              id: 'po_ap',
              title: 'Công nợ NCC (AP 331)',
              subtitle: 'Phải trả nhà cung cấp từ PO',
              primaryValue: fmtCompactVnd(apOpen.reduce((s, d) => s + d.remainingAmountVnd, 0)),
              primaryTone: apOpen.length > 0 ? 'rose' : 'emerald',
              accentTop: 'border-t-rose-500',
              metrics: [
                { label: 'Khoản AP mở', value: `${apOpen.length}` },
                { label: 'Trả hàng NCC', value: `${(state.purchaseReturns || []).length}` },
              ],
              ctaLabel: apOpen[0] ? `Chi ${apOpen[0].code}` : 'Mở Kế toán',
              onCtaClick: () =>
                apOpen[0]
                  ? onOpenDetail({ type: 'debt', id: apOpen[0].id })
                  : onNavigateModule('accounting_gl'),
            },
          ],
        };
      }

      case 'cash_treasury': {
        const cashBal = vaults
          .filter((v) => v.branchType !== 'bank_account')
          .reduce((s, v) => s + v.currentBalanceVnd, 0);
        const bankBal = vaults
          .filter((v) => v.branchType === 'bank_account')
          .reduce((s, v) => s + v.currentBalanceVnd, 0);
        const pendingRem = remittances.filter((r) => r.status === 'pending_confirm');
        const openShifts = shifts.filter((s) => s.status === 'open');
        const todayIn = cashTxs
          .filter((t) => t.direction === 'in' && t.date === todayIso)
          .reduce((s, t) => s + t.amountVnd, 0);
        const todayOut = cashTxs
          .filter((t) => t.direction === 'out' && t.date === todayIso)
          .reduce((s, t) => s + t.amountVnd, 0);

        return {
          heading: 'Bảng điều khiển Quỹ & Dòng tiền (Treasury Overview)',
          summaryLine: `Tiền mặt ${fmtCompactVnd(cashBal)} · Ngân hàng ${fmtCompactVnd(bankBal)} · ${pendingRem.length} phiếu nộp chờ duyệt`,
          cards: [
            {
              id: 'cash_safe',
              title: 'Két Tiền mặt (TK 111)',
              subtitle: `${vaults.filter((v) => v.branchType !== 'bank_account').length} két Tổng & Chi nhánh`,
              primaryValue: fmtCompactVnd(cashBal),
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'Thu hôm nay', value: `+${fmtCompactVnd(todayIn)}` },
                { label: 'Chi hôm nay', value: `-${fmtCompactVnd(todayOut)}` },
              ],
              ctaLabel: cashTxs[0] ? `Xem ${cashTxs[0].code}` : undefined,
              onCtaClick: () =>
                cashTxs[0] ? onOpenDetail({ type: 'cash', id: cashTxs[0].id }) : undefined,
            },
            {
              id: 'cash_bank',
              title: 'Tài khoản Ngân hàng (TK 112)',
              subtitle: `${vaults.filter((v) => v.branchType === 'bank_account').length} tài khoản định danh`,
              primaryValue: fmtCompactVnd(bankBal),
              primaryTone: 'sky',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Tổng giao dịch', value: `${cashTxs.length}` },
                { label: 'Khả dụng hợp nhất', value: fmtCompactVnd(cashBal + bankBal) },
              ],
              ctaLabel: 'Mở Sổ cái GL',
              onCtaClick: () => onNavigateModule('accounting_gl'),
            },
            {
              id: 'cash_rem',
              title: 'Nộp tiền Chi nhánh về HQ',
              subtitle: 'Chờ Kế toán / Thủ quỹ xác nhận',
              primaryValue: `${pendingRem.length} phiếu chờ`,
              primaryTone: pendingRem.length > 0 ? 'amber' : 'emerald',
              accentTop: 'border-t-amber-500',
              metrics: [
                { label: 'Giá trị chờ duyệt', value: fmtCompactVnd(pendingRem.reduce((s, r) => s + r.amountVnd, 0)) },
                { label: 'Tổng phiếu nộp', value: `${remittances.length}` },
              ],
            },
            {
              id: 'cash_shifts',
              title: 'Ca Thu ngân & Kiểm đếm',
              subtitle: 'Theo dõi mệnh giá và chênh lệch ca',
              primaryValue: `${openShifts.length} ca đang mở`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [
                { label: 'Ca đã chốt', value: `${shifts.filter((s) => s.status === 'closed').length}` },
                { label: 'Tổng lịch sử ca', value: `${shifts.length}` },
              ],
            },
          ],
        };
      }

      case 'mrp_qc': {
        const mos = state.manufacturingOrders || [];
        const inProg = mos.filter((m) => m.status === 'in_progress');
        const qcPend = mos.filter((m) => m.status === 'qc_pending');
        const done = mos.filter((m) => m.status === 'done');
        const qcFailed = (state.qcChecks || []).filter((q) => q.result === 'fail');

        return {
          heading: 'Bảng điều khiển Sản xuất & QC (MRP Dashboard)',
          summaryLine: `${inProg.length} lệnh đang chạy · ${qcPend.length} chờ QC · ${(state.boms || []).length} định mức BoM`,
          cards: [
            {
              id: 'mrp_run',
              title: 'Lệnh Đang sản xuất',
              subtitle: 'Đang tiêu hao vật tư theo BoM',
              primaryValue: `${inProg.length} lệnh`,
              primaryTone: 'sky',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Lệnh nháp', value: `${mos.filter((m) => m.status === 'draft').length}` },
                { label: 'Tổng lệnh MO', value: `${mos.length}` },
              ],
              ctaLabel: inProg[0] ? `Mở ${inProg[0].code}` : undefined,
              onCtaClick: () =>
                inProg[0] ? onOpenDetail({ type: 'mo', id: inProg[0].id }) : undefined,
            },
            {
              id: 'mrp_qc',
              title: 'Kiểm định Chất lượng (QC)',
              subtitle: 'Lệnh chờ QC & phiếu kiểm tra',
              primaryValue: `${qcPend.length} chờ QC`,
              primaryTone: qcFailed.length > 0 ? 'rose' : 'amber',
              accentTop: 'border-t-amber-500',
              metrics: [
                { label: 'Tổng phiếu QC', value: `${(state.qcChecks || []).length}` },
                { label: 'Không đạt', value: `${qcFailed.length}` },
              ],
              ctaLabel: qcPend[0] ? `Kiểm ${qcPend[0].code}` : undefined,
              onCtaClick: () =>
                qcPend[0] ? onOpenDetail({ type: 'mo', id: qcPend[0].id }) : undefined,
            },
            {
              id: 'mrp_done',
              title: 'Hoàn thành & Nhập kho',
              subtitle: 'Đã định khoản giá thành 154→155',
              primaryValue: `${done.length} lệnh`,
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'Tổng giá thành', value: fmtCompactVnd(done.reduce((s, m) => s + m.totalCostVnd, 0)) },
                { label: 'Bút toán GL', value: `${done.filter((m) => m.journalPosted).length}` },
              ],
              ctaLabel: 'Mở Kho Thành phẩm',
              onCtaClick: () => onNavigateModule('warehouse_wms'),
            },
            {
              id: 'mrp_bom',
              title: 'Định mức Nguyên vật liệu',
              subtitle: 'Cấu trúc BoM tiêu chuẩn',
              primaryValue: `${(state.boms || []).length} BoM`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [
                { label: 'Mua NVL', value: `${rfqs.length} PO` },
                { label: 'Sổ cái GL', value: `${journals.length}` },
              ],
              ctaLabel: 'Mở Mua hàng NVL',
              onCtaClick: () => onNavigateModule('procurement_rfq'),
            },
          ],
        };
      }

      case 'hrm_suite': {
        const contracts = state.employeeContracts || [];
        const leaves = state.leaveRequests || [];
        const pendingLeaves = leaves.filter((l) => l.status === 'pending');
        const candidates = state.candidates || [];
        const appraisals = state.appraisals || [];
        const avgScore = appraisals.length
          ? (appraisals.reduce((s, a) => s + a.overallScore, 0) / appraisals.length).toFixed(1)
          : '—';

        return {
          heading: 'Bảng điều khiển Nhân sự (HRM Dashboard)',
          summaryLine: `${contracts.length} hợp đồng · ${pendingLeaves.length} đơn nghỉ chờ duyệt · ${candidates.length} ứng viên`,
          cards: [
            {
              id: 'hrm_contracts',
              title: 'Hợp đồng & Quỹ lương',
              subtitle: 'Hồ sơ lao động đang hiệu lực',
              primaryValue: `${contracts.filter((c) => c.status === 'active').length} HĐ hiệu lực`,
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'Tổng quỹ lương', value: fmtCompactVnd(contracts.reduce((s, c) => s + c.baseSalaryVnd, 0)) },
                { label: 'Tổng hồ sơ', value: `${contracts.length}` },
              ],
            },
            {
              id: 'hrm_leaves',
              title: 'Đơn Nghỉ phép',
              subtitle: 'Cần quản lý phê duyệt',
              primaryValue: `${pendingLeaves.length} chờ duyệt`,
              primaryTone: pendingLeaves.length > 0 ? 'amber' : 'emerald',
              accentTop: 'border-t-amber-500',
              metrics: [
                { label: 'Đã duyệt', value: `${leaves.filter((l) => l.status === 'approved').length}` },
                { label: 'Tổng đơn', value: `${leaves.length}` },
              ],
            },
            {
              id: 'hrm_recruit',
              title: 'Tuyển dụng Kanban',
              subtitle: 'Phễu ứng viên đang xử lý',
              primaryValue: `${candidates.length} ứng viên`,
              primaryTone: 'sky',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Đề nghị Offer', value: `${candidates.filter((c) => c.stage === 'offer').length}` },
                { label: 'Đã tuyển', value: `${candidates.filter((c) => c.stage === 'hired').length}` },
              ],
            },
            {
              id: 'hrm_kpi',
              title: 'Đánh giá Năng lực 360°',
              subtitle: 'Điểm KPI trung bình toàn đội ngũ',
              primaryValue: `${avgScore} / 100`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [
                { label: 'Phiếu đánh giá', value: `${appraisals.length}` },
                { label: 'Ca làm xếp lịch', value: `${(state.shiftPlans || []).length}` },
              ],
              ctaLabel: 'Mở Xếp ca',
              onCtaClick: () => onNavigateModule('planning_referrals'),
            },
          ],
        };
      }

      case 'approvals':
      case 'esign': {
        const pendingApr = approvals.filter((a) => a.status.startsWith('pending'));
        const approvedApr = approvals.filter((a) => a.status === 'approved');
        const pendingSign = esignDocs.filter((d) => d.status !== 'signed');
        const signedDocs = esignDocs.filter((d) => d.status === 'signed');

        return {
          heading: 'Bảng điều khiển Phê duyệt & Ký điện tử (Governance)',
          summaryLine: `${pendingApr.length} phiếu chờ duyệt · ${pendingSign.length} văn bản chờ ký SHA-256`,
          cards: [
            {
              id: 'gov_apr_pend',
              title: 'Chờ Phê duyệt',
              subtitle: 'Luồng duyệt đa cấp theo hạn mức',
              primaryValue: `${pendingApr.length} phiếu`,
              primaryTone: pendingApr.length > 0 ? 'amber' : 'emerald',
              accentTop: 'border-t-amber-500',
              metrics: [
                { label: 'Giá trị chờ duyệt', value: fmtCompactVnd(pendingApr.reduce((s, a) => s + a.amountVnd, 0)) },
                { label: 'Quy tắc luồng', value: `${(state.approvalWorkflows || []).length}` },
              ],
              ctaLabel: pendingApr[0] ? `Duyệt ${pendingApr[0].code}` : undefined,
              onCtaClick: () =>
                pendingApr[0] ? onOpenDetail({ type: 'approval', id: pendingApr[0].id }) : undefined,
            },
            {
              id: 'gov_apr_done',
              title: 'Đã duyệt & Ghi sổ',
              subtitle: 'Tự động sinh bút toán GL kế toán',
              primaryValue: `${approvedApr.length} phiếu`,
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'Đã hạch toán GL', value: `${approvedApr.filter((a) => a.journalPosted).length}` },
                { label: 'Tổng phiếu', value: `${approvals.length}` },
              ],
              ctaLabel: 'Mở Sổ cái GL',
              onCtaClick: () => onNavigateModule('accounting_gl'),
            },
            {
              id: 'gov_sign_pend',
              title: 'Văn bản Chờ ký',
              subtitle: 'Hợp đồng & biên bản ký điện tử',
              primaryValue: `${pendingSign.length} văn bản`,
              primaryTone: pendingSign.length > 0 ? 'sky' : 'emerald',
              accentTop: 'border-t-sky-600',
              metrics: [
                { label: 'Tổng hồ sơ ký', value: `${esignDocs.length}` },
                { label: 'Chứng thực SHA-256', value: `${signedDocs.length}` },
              ],
              ctaLabel: pendingSign[0] ? `Ký ${pendingSign[0].code}` : undefined,
              onCtaClick: () =>
                pendingSign[0] ? onOpenDetail({ type: 'esign', id: pendingSign[0].id }) : undefined,
            },
            {
              id: 'gov_sign_done',
              title: 'Đã ký Xác thực',
              subtitle: 'Toàn vẹn mã băm SHA-256',
              primaryValue: `${signedDocs.length} hồ sơ`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [
                { label: 'Nhật ký Audit', value: `${(state.activityLogs || []).length}` },
                { label: 'Kỳ khóa sổ', value: `${(state.accountingPeriods || []).length}` },
              ],
            },
          ],
        };
      }

      default: {
        // Tailored real-data Odoo Overview Dashboards for all other 23 specialized modules
        const tables = state.restaurantTables || [];
        const kds = state.kdsTickets || [];
        const retailReceipts = state.retailReceipts || [];
        const rentals = state.rentals || [];
        const vehicles = state.fleetVehicles || [];
        const maintReqs = state.maintenanceRequests || [];
        const budgets = state.budgets || [];
        const timesheets = state.timesheets || [];
        const deliveryOrders = state.deliveryOrders || [];
        const vatInvoices = state.vatInvoices || [];
        const dmsRoutes = state.dmsRoutes || [];
        const franchise = state.franchiseContracts || [];
        const stocktakes = state.stocktakes || [];
        const sopList = state.sopChecklists || [];

        const mapByModule: Partial<Record<ErpSubModuleId, DashboardCard[]>> = {
          pos_restaurant: [
            {
              id: 'pos_occ',
              title: 'Bàn đang phục vụ',
              subtitle: 'Sơ đồ bàn trực tiếp',
              primaryValue: `${tables.filter((t) => t.status === 'occupied').length} / ${tables.length}`,
              primaryTone: 'sky',
              accentTop: 'border-t-sky-600',
              metrics: [{ label: 'Bàn trống', value: `${tables.filter((t) => t.status === 'available').length}` }, { label: 'Món thực đơn', value: `${(state.restaurantMenu || []).length}` }],
              ctaLabel: 'Mở Bếp KDS',
              onCtaClick: () => onNavigateModule('chain_ops'),
            },
            {
              id: 'pos_tab',
              title: 'Món đang phục vụ tại bàn',
              subtitle: 'Tổng dòng món chờ chốt bill',
              primaryValue: `${tables.reduce((s, t) => s + (t.items?.length || 0), 0)} món`,
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [{ label: 'Phiếu KDS mở', value: `${kds.filter((k) => k.status !== 'served').length}` }, { label: 'Sổ quỹ POS', value: `${cashTxs.length}` }],
              ctaLabel: 'Mở Két & Quỹ',
              onCtaClick: () => onNavigateModule('cash_treasury'),
            },
            {
              id: 'pos_del',
              title: 'Đơn Giao hàng Sàn',
              subtitle: 'GrabFood · ShopeeFood · Be',
              primaryValue: `${deliveryOrders.length} đơn`,
              primaryTone: 'amber',
              accentTop: 'border-t-amber-500',
              metrics: [{ label: 'HĐĐT VAT', value: `${vatInvoices.length}` }, { label: 'Công thức F&B', value: `${(state.fnbRecipes || []).length}` }],
              ctaLabel: 'Mở Đa kênh',
              onCtaClick: () => onNavigateModule('omnichannel_tax'),
            },
            {
              id: 'pos_gl',
              title: 'Liên thông Kế toán',
              subtitle: 'Tự động ghi sổ Doanh thu & Kho',
              primaryValue: `${journals.length} GL`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [{ label: 'Tồn két mặt', value: fmtCompactVnd(vaults.reduce((s, v) => s + v.currentBalanceVnd, 0)) }, { label: 'Kho WMS', value: `${transfers.length} phiếu` }],
            },
          ],
          chain_ops: [
            {
              id: 'co_kds',
              title: 'Phiếu Bếp KDS',
              subtitle: 'Đang chế biến & chờ ra món',
              primaryValue: `${kds.filter((k) => k.status !== 'served').length} phiếu mở`,
              primaryTone: 'amber',
              accentTop: 'border-t-amber-500',
              metrics: [{ label: 'Tổng KDS', value: `${kds.length}` }, { label: 'Định lượng BoM', value: `${(state.fnbRecipes || []).length}` }],
            },
            {
              id: 'co_bt',
              title: 'Điều chuyển Chi nhánh',
              subtitle: 'Kho tổng ↔ Cửa hàng',
              primaryValue: `${(state.branchTransfers || []).length} lệnh`,
              primaryTone: 'sky',
              accentTop: 'border-t-sky-600',
              metrics: [{ label: 'Phiếu kho WMS', value: `${transfers.length}` }, { label: 'Hủy hàng', value: `${(state.wastageRecords || []).length}` }],
              ctaLabel: 'Mở Kho WMS',
              onCtaClick: () => onNavigateModule('warehouse_wms'),
            },
            {
              id: 'co_waste',
              title: 'Giá trị Hủy hàng / Hao hụt',
              subtitle: 'Cân bằng tồn & ghi sổ chi phí',
              primaryValue: fmtCompactVnd((state.wastageRecords || []).reduce((s, w) => s + w.totalLossVnd, 0)),
              primaryTone: 'rose',
              accentTop: 'border-t-rose-500',
              metrics: [{ label: 'Biên bản hủy', value: `${(state.wastageRecords || []).length}` }, { label: 'Bút toán GL', value: `${journals.length}` }],
            },
            {
              id: 'co_sop',
              title: 'Kiểm soát Ca & ATTP',
              subtitle: 'Chuẩn vận hành chuỗi F&B',
              primaryValue: `${sopList.length} phiếu SOP`,
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [{ label: 'Kiểm kê kho', value: `${stocktakes.length}` }, { label: 'Bàn POS', value: `${tables.length}` }],
              ctaLabel: 'Mở Kiểm kê SOP',
              onCtaClick: () => onNavigateModule('store_ops'),
            },
          ],
          retail_loyalty: [
            {
              id: 'rl_rec',
              title: 'Hóa đơn POS Bán lẻ',
              subtitle: 'Quét mã vạch & trừ tồn tức thì',
              primaryValue: `${retailReceipts.length} bill`,
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [{ label: 'Tổng doanh thu', value: fmtCompactVnd(retailReceipts.reduce((s, r) => s + r.totalVnd, 0)) }, { label: 'Két POS', value: `${vaults.length}` }],
            },
            {
              id: 'rl_mem',
              title: 'Khách hàng Thành viên',
              subtitle: 'Tích điểm & hạng Loyalty',
              primaryValue: `${(state.loyaltyMembers || []).length} hội viên`,
              primaryTone: 'sky',
              accentTop: 'border-t-sky-600',
              metrics: [{ label: 'Thẻ quà tặng', value: `${(state.giftVouchers || []).length}` }, { label: 'CT Khuyến mãi', value: `${(state.promoRules || []).length}` }],
            },
            {
              id: 'rl_vouch',
              title: 'Thẻ Quà tặng (TK 3387)',
              subtitle: 'Doanh thu chưa thực hiện',
              primaryValue: fmtCompactVnd((state.giftVouchers || []).reduce((s, g) => s + g.remainingValueVnd, 0)),
              primaryTone: 'amber',
              accentTop: 'border-t-amber-500',
              metrics: [{ label: 'Số thẻ phát hành', value: `${(state.giftVouchers || []).length}` }, { label: 'Sổ cái GL', value: `${journals.length}` }],
            },
            {
              id: 'rl_cash',
              title: 'Đối soát Két Tiền mặt',
              subtitle: 'Đồng bộ doanh thu bán lẻ',
              primaryValue: fmtCompactVnd(vaults.reduce((s, v) => s + v.currentBalanceVnd, 0)),
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [{ label: 'Ca đang mở', value: `${shifts.filter((s) => s.status === 'open').length}` }, { label: 'Phiếu nộp', value: `${remittances.length}` }],
              ctaLabel: 'Mở Két & Quỹ',
              onCtaClick: () => onNavigateModule('cash_treasury'),
            },
          ],
          maintenance: [
            {
              id: 'mt_open',
              title: 'Phiếu Sự cố đang mở',
              subtitle: 'Cần kỹ thuật viên xử lý',
              primaryValue: `${maintReqs.filter((m) => m.stage !== 'done').length} phiếu`,
              primaryTone: maintReqs.some((m) => m.stage !== 'done') ? 'amber' : 'emerald',
              accentTop: 'border-t-amber-500',
              metrics: [{ label: 'Đã hoàn tất', value: `${maintReqs.filter((m) => m.stage === 'done').length}` }, { label: 'Tổng thiết bị', value: `${(state.maintenanceEquipment || []).length}` }],
              ctaLabel: maintReqs[0] ? `Mở ${maintReqs[0].code}` : undefined,
              onCtaClick: () =>
                maintReqs[0] ? onOpenDetail({ type: 'maintenance', id: maintReqs[0].id }) : undefined,
            },
            {
              id: 'mt_cost',
              title: 'Chi phí Bảo trì dự kiến',
              subtitle: 'Liên kết Phê duyệt & GL',
              primaryValue: fmtCompactVnd(maintReqs.reduce((s, m) => s + m.estimatedCostVnd, 0)),
              primaryTone: 'default',
              accentTop: 'border-t-sky-600',
              metrics: [{ label: 'TSCĐ ghi nhận', value: `${(state.fixedAssets || []).length}` }, { label: 'Bút toán GL', value: `${journals.length}` }],
              ctaLabel: 'Mở Kế toán',
              onCtaClick: () => onNavigateModule('accounting_gl'),
            },
            {
              id: 'mt_fleet',
              title: 'Đội xe vận hành',
              subtitle: 'Giám sát đăng kiểm & bảo hiểm',
              primaryValue: `${vehicles.length} xe`,
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [{ label: 'Nhật ký xăng/sửa', value: `${(state.fleetLogs || []).length}` }, { label: 'Tài sản thuê', value: `${rentals.length}` }],
              ctaLabel: 'Mở Đội xe',
              onCtaClick: () => onNavigateModule('fleet'),
            },
            {
              id: 'mt_apr',
              title: 'Trình duyệt Chi phí',
              subtitle: 'Kiểm soát ngân sách sửa chữa',
              primaryValue: `${approvals.filter((a) => a.status.startsWith('pending')).length} chờ duyệt`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [{ label: 'Tổng phiếu duyệt', value: `${approvals.length}` }, { label: 'Kho vật tư', value: `${stockLots.length} lô` }],
              ctaLabel: 'Mở Phê duyệt',
              onCtaClick: () => onNavigateModule('approvals'),
            },
          ],
        };

        const customCards = mapByModule[activeSubModule];
        if (customCards) {
          return {
            heading: `Bảng điều khiển ${moduleTitle}`,
            summaryLine: `Dữ liệu thời gian thực liên thông Mua · Bán · Kho · Kế toán`,
            cards: customCards,
          };
        }

        // Rich cross-domain real-data dashboard for all remaining enterprise / collaboration / industry modules
        const totalSo = salesOrders.reduce((s, o) => s + o.totalVnd, 0);
        const totalPo = rfqs.reduce((s, r) => s + (r.totalVnd || r.poQty * r.poUnitPriceVnd), 0);
        const totalCash = vaults.reduce((s, v) => s + v.currentBalanceVnd, 0);

        const moduleMetricCard: DashboardCard = (() => {
          switch (activeSubModule) {
            case 'rental':
              return {
                id: 'mod_primary',
                title: 'Hợp đồng Cho thuê',
                subtitle: 'Đặt lịch & quản lý tiền cọc',
                primaryValue: `${rentals.length} booking`,
                primaryTone: 'sky',
                accentTop: 'border-t-sky-600',
                metrics: [
                  { label: 'Đang thuê', value: `${rentals.filter((r) => r.status === 'checked_out').length}` },
                  { label: 'Tổng doanh thu', value: fmtCompactVnd(rentals.reduce((s, r) => s + r.totalRentalVnd, 0)) },
                ],
              };
            case 'fleet':
              return {
                id: 'mod_primary',
                title: 'Quản lý Đội xe (Fleet)',
                subtitle: 'Biển số, đăng kiểm & nhiên liệu',
                primaryValue: `${vehicles.length} phương tiện`,
                primaryTone: 'sky',
                accentTop: 'border-t-sky-600',
                metrics: [
                  { label: 'Chi phí vận hành', value: fmtCompactVnd((state.fleetLogs || []).reduce((s, l) => s + l.amountVnd, 0)) },
                  { label: 'Nhật ký xe', value: `${(state.fleetLogs || []).length}` },
                ],
              };
            case 'timesheet_budget':
              return {
                id: 'mod_primary',
                title: 'Ngân sách & Giờ dự án',
                subtitle: 'Giám sát vượt ngân sách phòng ban',
                primaryValue: `${budgets.length} quỹ phòng ban`,
                primaryTone: 'amber',
                accentTop: 'border-t-amber-500',
                metrics: [
                  { label: 'Bản ghi giờ công', value: `${timesheets.length}` },
                  { label: 'Tổng kế hoạch', value: fmtCompactVnd(budgets.reduce((s, b) => s + b.plannedVnd, 0)) },
                ],
              };
            case 'omnichannel_tax':
              return {
                id: 'mod_primary',
                title: 'Đa kênh & HĐĐT VAT',
                subtitle: 'Sàn giao hàng & hóa đơn điện tử',
                primaryValue: `${deliveryOrders.length} đơn · ${vatInvoices.length} HĐ`,
                primaryTone: 'sky',
                accentTop: 'border-t-sky-600',
                metrics: [
                  { label: 'Tổng VAT', value: fmtCompactVnd(vatInvoices.reduce((s, v) => s + v.vatAmountVnd, 0)) },
                  { label: 'Đơn SO liên kết', value: `${salesOrders.length}` },
                ],
              };
            case 'dms_franchise':
              return {
                id: 'mod_primary',
                title: 'Tuyến DMS & Nhượng quyền',
                subtitle: 'Phân phối đại lý & kiểm soát công nợ',
                primaryValue: `${dmsRoutes.length} tuyến · ${franchise.length} HĐ`,
                primaryTone: 'emerald',
                accentTop: 'border-t-emerald-600',
                metrics: [
                  { label: 'Đơn SO đại lý', value: `${salesOrders.length}` },
                  { label: 'Công nợ AR 131', value: `${debts.filter((d) => d.type === 'receivable').length}` },
                ],
              };
            case 'store_ops':
              return {
                id: 'mod_primary',
                title: 'Kiểm kê Kho & SOP Ca',
                subtitle: 'Cân bằng 1381/3381 & tem nhãn',
                primaryValue: `${stocktakes.length} đợt kiểm kê`,
                primaryTone: 'amber',
                accentTop: 'border-t-amber-500',
                metrics: [
                  { label: 'Checklist SOP', value: `${sopList.length}` },
                  { label: 'Lô hàng tồn', value: `${stockLots.length}` },
                ],
              };
            case 'chain_finance':
              return {
                id: 'mod_primary',
                title: 'Tài chính Chuỗi & TSCĐ',
                subtitle: 'Min/Max, Khấu hao 211/214 & Đối soát',
                primaryValue: `${(state.fixedAssets || []).length} TSCĐ`,
                primaryTone: 'emerald',
                accentTop: 'border-t-emerald-600',
                metrics: [
                  { label: 'Quy tắc Min/Max', value: `${(state.reorderRules || []).length}` },
                  { label: 'Tự động hóa', value: `${(state.automationRules || []).length}` },
                ],
              };
            default:
              return {
                id: 'mod_primary',
                title: moduleTitle,
                subtitle: 'Trạng thái dữ liệu phân hệ trực tiếp',
                primaryValue: `${(state.activityLogs || []).length} nhật ký`,
                primaryTone: 'sky',
                accentTop: 'border-t-sky-600',
                metrics: [
                  { label: 'Quy tắc kiểm soát', value: `${(state.guardrailRules || []).length}` },
                  { label: 'Ứng dụng Studio', value: `${(state.studioApps || []).length}` },
                ],
              };
          }
        })();

        return {
          heading: `Bảng điều khiển ${moduleTitle}`,
          summaryLine: `Liên kết dữ liệu trực tiếp với Bán hàng (${salesOrders.length} SO), Mua hàng (${rfqs.length} PO), Kho (${transfers.length}) & Kế toán (${journals.length} GL)`,
          cards: [
            moduleMetricCard,
            {
              id: 'x_sales_po',
              title: 'Mua ↔ Bán liên kết',
              subtitle: 'Tổng đơn SO & PO hoạt động',
              primaryValue: `${salesOrders.length} SO · ${rfqs.length} PO`,
              primaryTone: 'default',
              accentTop: 'border-t-indigo-600',
              metrics: [
                { label: 'Doanh số SO', value: fmtCompactVnd(totalSo) },
                { label: 'Giá trị PO', value: fmtCompactVnd(totalPo) },
              ],
              ctaLabel: salesOrders[0] ? `Mở ${salesOrders[0].code}` : 'Mở Bán hàng',
              onCtaClick: () =>
                salesOrders[0]
                  ? onOpenDetail({ type: 'so', id: salesOrders[0].id })
                  : onNavigateModule('sales_fmcg'),
            },
            {
              id: 'x_wms',
              title: 'Kho vận WMS',
              subtitle: 'Phiếu nhập/xuất đang chờ thủ kho',
              primaryValue: `${transfers.filter((t) => t.status === 'pending').length} phiếu chờ`,
              primaryTone: 'amber',
              accentTop: 'border-t-amber-500',
              metrics: [
                { label: 'Tổng phiếu kho', value: `${transfers.length}` },
                { label: 'Lô hàng tồn', value: `${stockLots.length}` },
              ],
              ctaLabel: 'Mở Kho WMS',
              onCtaClick: () => onNavigateModule('warehouse_wms'),
            },
            {
              id: 'x_acc',
              title: 'Kế toán & Quỹ tiền',
              subtitle: 'Số dư tiền khả dụng & Sổ cái TT200',
              primaryValue: fmtCompactVnd(totalCash),
              primaryTone: 'emerald',
              accentTop: 'border-t-emerald-600',
              metrics: [
                { label: 'Bút toán GL', value: `${journals.length}` },
                { label: 'Công nợ mở', value: `${debts.filter((d) => d.remainingAmountVnd > 0).length}` },
              ],
              ctaLabel: 'Mở Kế toán',
              onCtaClick: () => onNavigateModule('accounting_gl'),
            },
          ],
        };
      }
    }
  }, [activeSubModule, moduleTitle, state, onNavigateModule, onOpenDetail]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <LayoutDashboard className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {heading}
            </h3>
            {collapsed && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {summaryLine}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!collapsed && (
            <span className="hidden md:inline text-[11px] text-slate-500 dark:text-slate-400">
              {summaryLine}
            </span>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {collapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Mở Dashboard
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Thu gọn
              </>
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-2 xl:grid-cols-4 bg-slate-50/40 dark:bg-slate-950/30">
          {cards.map((card) => {
            const clickable = Boolean(card.onCtaClick);
            return (
              <div
                key={card.id}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                onClick={clickable ? card.onCtaClick : undefined}
                onKeyDown={
                  clickable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          card.onCtaClick?.();
                        }
                      }
                    : undefined
                }
                className={`group flex flex-col justify-between rounded-lg border border-slate-200 border-t-2 ${card.accentTop} bg-white p-3.5 transition-colors dark:border-slate-800 dark:bg-slate-900 ${
                  clickable
                    ? 'hover:border-indigo-300 dark:hover:border-indigo-700 cursor-pointer'
                    : 'hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {card.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {card.subtitle}
                      </div>
                    </div>
                    {card.id.includes('_in') ? (
                      <ArrowDownLeft className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : card.id.includes('_out') ? (
                      <ArrowUpRight className="h-4 w-4 text-sky-600 shrink-0" />
                    ) : null}
                  </div>

                  <div
                    className={`mt-2.5 font-mono-num text-lg font-bold tabular-nums tracking-tight ${
                      TONE_CLS[card.primaryTone || 'default']
                    }`}
                  >
                    {card.primaryValue}
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2 text-[11px] dark:border-slate-800">
                    {card.metrics.map((m, idx) => (
                      <div key={idx} className="min-w-0">
                        <div className="text-slate-500 dark:text-slate-400 truncate">{m.label}</div>
                        <div className="font-mono-num font-semibold text-slate-800 dark:text-slate-200 tabular-nums truncate">
                          {m.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {card.ctaLabel && card.onCtaClick && (
                  <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 group-hover:text-indigo-900 whitespace-nowrap dark:text-indigo-400 dark:group-hover:text-indigo-300">
                      <span>{card.ctaLabel}</span>
                      {card.ctaLabel.startsWith('Mở') || card.ctaLabel.startsWith('Xem') ? (
                        <ExternalLink className="h-3 w-3 opacity-80" />
                      ) : (
                        <ArrowRight className="h-3 w-3 opacity-80 transition-transform group-hover:translate-x-0.5" />
                      )}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
