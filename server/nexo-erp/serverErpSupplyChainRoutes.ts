import crypto from 'crypto';
import type express from 'express';
import type {
  ErpActivityLog,
  ErpDebtEntry,
  ErpFnbRecipe,
  ErpJournalEntry,
  ErpRfqRecord,
  ErpSalesOrder,
  ErpSalesOrderLine,
  ErpStockLot,
  ErpStockMove,
  ErpSubModuleId,
  ErpSuiteState,
  ErpStockRoute,
  ErpWarehouseLocation,
  ErpWarehouseSubLocation,
  ErpWarehouseTransfer,
  ErpWarehouseTransferLine,
} from '../../src/nexo-erp/types/erpTypes';
import type { ErpRouterDeps } from './serverErpRoutes';
import { recordCashMovementFromExternal } from './serverErpCashRoutes.ts';
import { isAccountingPeriodLocked } from './serverErpStoreOmniRoutes.ts';
import { mergeRoarCoffeeLotsIntoStock } from './serverRoarCoffeeCatalog.ts';
import { requireErpSetupPermission } from './serverErpRbacHelper.ts';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function clampNum(val: unknown, min = 0, max = 100_000_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function daysOffset(offset: number): string {
  return new Date(Date.now() + offset * 86400_000).toISOString().slice(0, 10);
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function appendLog(
  state: ErpSuiteState,
  module: ErpSubModuleId,
  recordCode: string,
  actorName: string,
  summary: string
) {
  const entry: ErpActivityLog = {
    id: uid('act'),
    module,
    recordCode,
    actorName: actorName || 'Hệ thống NEXO',
    summary,
    createdAt: new Date().toISOString(),
  };
  state.activityLogs = [entry, ...(state.activityLogs || [])].slice(0, 150);
}

function ensureGlAccount(state: ErpSuiteState, code: string, name: string, type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense') {
  if (!state.glAccounts.some((a) => a.code === code)) {
    state.glAccounts.push({
      code,
      name,
      type,
      openingDebitVnd: 0,
      openingCreditVnd: 0,
    });
  }
}

export function getDefaultSupplyChainCollections() {
  const today = todayStr();
  const nowIso = new Date().toISOString();

  const warehouses: ErpWarehouseLocation[] = [
    {
      id: 'wh_dc_hcm',
      code: 'KHO-TONG-HCM',
      name: 'Kho Tổng Trung tâm (DC TP.HCM)',
      type: 'central_dc',
      address: 'KCN Tân Bình, TP. Hồ Chí Minh',
      managerName: 'Trần Quang Huy',
    },
    {
      id: 'wh_store_q1',
      code: 'CH-Q1',
      name: 'Cửa hàng Bán lẻ Quận 1',
      type: 'retail_store',
      address: '128 Nguyễn Huệ, Quận 1, TP.HCM',
      managerName: 'Nguyễn Thảo My',
    },
    {
      id: 'wh_fnb_td',
      code: 'FNB-THAO-DIEN',
      name: 'Chi nhánh F&B Thảo Điền',
      type: 'fnb_outlet',
      address: '45 Xuân Thủy, Thảo Điền, TP. Thủ Đức',
      managerName: 'Lê Hoàng Nam',
    },
    {
      id: 'wh_cold_01',
      code: 'KHO-LANH-01',
      name: 'Kho Lạnh Nguyên liệu F&B',
      type: 'cold_storage',
      address: 'KCN Tân Bình (2°C – 6°C)',
      managerName: 'Phạm Quốc Bảo',
    },
  ];

  const stockLots: ErpStockLot[] = [
    {
      id: 'lot_ara_01',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      category: 'fmcg_dry',
      unit: 'gói',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      lotNumber: 'LOT-ARA-2601',
      mfgDate: daysOffset(-210),
      expiryDate: daysOffset(12),
      nearExpiryDays: 30,
      openingQty: 140,
      qtyOnHand: 48,
      unitCostVnd: 123200,
      minStockQty: 60,
      sourceRef: 'LSX-2026-001',
      updatedAt: nowIso,
    },
    {
      id: 'lot_ara_02',
      sku: 'NEXO-ARA-500',
      productName: 'Cà phê Arabica Đặc sản 500g',
      category: 'fmcg_dry',
      unit: 'gói',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      lotNumber: 'LOT-ARA-2605',
      mfgDate: daysOffset(-25),
      expiryDate: daysOffset(240),
      nearExpiryDays: 30,
      openingQty: 260,
      qtyOnHand: 220,
      unitCostVnd: 123200,
      minStockQty: 60,
      sourceRef: 'LSX-2026-002',
      updatedAt: nowIso,
    },
    {
      id: 'lot_tra_dao_exp',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      category: 'fmcg_beverage',
      unit: 'thùng',
      warehouseId: 'wh_store_q1',
      warehouseName: 'Cửa hàng Bán lẻ Quận 1',
      lotNumber: 'LOT-TD-2508',
      mfgDate: daysOffset(-370),
      expiryDate: daysOffset(-4),
      nearExpiryDays: 30,
      openingQty: 25,
      qtyOnHand: 14,
      unitCostVnd: 185000,
      minStockQty: 20,
      sourceRef: 'PO-2025-882',
      updatedAt: nowIso,
    },
    {
      id: 'lot_tra_dao_fresh',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      category: 'fmcg_beverage',
      unit: 'thùng',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      lotNumber: 'LOT-TD-2604',
      mfgDate: daysOffset(-30),
      expiryDate: daysOffset(195),
      nearExpiryDays: 30,
      openingQty: 180,
      qtyOnHand: 150,
      unitCostVnd: 185000,
      minStockQty: 40,
      sourceRef: 'PO-2026-014',
      updatedAt: nowIso,
    },
    {
      id: 'lot_sua_fnb',
      sku: 'FNB-SUA-TUOI-1L',
      productName: 'Sữa tươi thanh trùng Barista 1L',
      category: 'fnb_fresh',
      unit: 'hộp',
      warehouseId: 'wh_fnb_td',
      warehouseName: 'Chi nhánh F&B Thảo Điền',
      lotNumber: 'LOT-MILK-09A',
      mfgDate: daysOffset(-6),
      expiryDate: daysOffset(4),
      nearExpiryDays: 7,
      openingQty: 60,
      qtyOnHand: 22,
      unitCostVnd: 34000,
      minStockQty: 30,
      sourceRef: 'CK-CH-003',
      updatedAt: nowIso,
    },
    {
      id: 'lot_hat_nvl',
      sku: 'NVL-HAT-ARA',
      productName: 'Hạt nhân Arabica Cầu Đất loại 1',
      category: 'fmcg_dry',
      unit: 'kg',
      warehouseId: 'wh_fnb_td',
      warehouseName: 'Chi nhánh F&B Thảo Điền',
      lotNumber: 'LOT-HAT-2603',
      mfgDate: daysOffset(-40),
      expiryDate: daysOffset(150),
      nearExpiryDays: 30,
      openingQty: 80,
      qtyOnHand: 46,
      unitCostVnd: 145000,
      minStockQty: 25,
      sourceRef: 'RFQ-2026-001',
      updatedAt: nowIso,
    },
    {
      id: 'lot_banh_croissant',
      sku: 'FNB-CROISSANT',
      productName: 'Bánh Croissant Bơ Pháp (Cấp đông)',
      category: 'fnb_fresh',
      unit: 'cái',
      warehouseId: 'wh_cold_01',
      warehouseName: 'Kho Lạnh Nguyên liệu F&B',
      lotNumber: 'LOT-CR-2611',
      mfgDate: daysOffset(-28),
      expiryDate: daysOffset(24),
      nearExpiryDays: 30,
      openingQty: 120,
      qtyOnHand: 85,
      unitCostVnd: 19000,
      minStockQty: 50,
      sourceRef: 'PO-2026-019',
      updatedAt: nowIso,
    },
    {
      id: 'lot_ly_fnb',
      sku: 'NVL-LY-FNB-500',
      productName: 'Bộ Ly nhựa PP 500ml + Nắp cầu in logo',
      category: 'packaging',
      unit: 'cái',
      warehouseId: 'wh_fnb_td',
      warehouseName: 'Chi nhánh F&B Thảo Điền',
      lotNumber: 'LOT-CUP-2601',
      mfgDate: daysOffset(-60),
      expiryDate: daysOffset(540),
      nearExpiryDays: 60,
      openingQty: 1500,
      qtyOnHand: 420,
      unitCostVnd: 1800,
      minStockQty: 500,
      sourceRef: 'PO-2026-008',
      updatedAt: nowIso,
    },
  ];

  const stockMoves: ErpStockMove[] = [
    {
      id: 'sm_seed_1',
      code: 'SM-2026-0001',
      date: daysOffset(-5),
      type: 'in_po',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      lotNumber: 'LOT-TD-2604',
      expiryDate: daysOffset(195),
      qtyIn: 180,
      qtyOut: 0,
      unitCostVnd: 185000,
      totalCostVnd: 33_300_000,
      referenceCode: 'PO-2026-014',
      partnerName: 'Nhà máy Đồ uống Miền Nam',
      actorName: 'Trần Quang Huy',
      note: 'Nhập kho theo PO đạt QC 100%',
      createdAt: daysOffset(-5) + 'T08:30:00.000Z',
    },
    {
      id: 'sm_seed_2',
      code: 'SM-2026-0002',
      date: daysOffset(-2),
      type: 'out_so',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      sku: 'FMCG-TRA-DAO-24',
      productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
      unit: 'thùng',
      lotNumber: 'LOT-TD-2604',
      expiryDate: daysOffset(195),
      qtyIn: 0,
      qtyOut: 30,
      unitCostVnd: 185000,
      totalCostVnd: 5_550_000,
      referenceCode: 'SO-2026-001',
      partnerName: 'Chuỗi Siêu thị Mini CoopMart Q7',
      actorName: 'Trần Quang Huy',
      note: 'Xuất bán sỉ MT theo FEFO',
      createdAt: daysOffset(-2) + 'T14:15:00.000Z',
    },
    {
      id: 'sm_seed_3',
      code: 'SM-2026-0003',
      date: daysOffset(-1),
      type: 'out_pos_fnb',
      warehouseId: 'wh_fnb_td',
      warehouseName: 'Chi nhánh F&B Thảo Điền',
      sku: 'FNB-SUA-TUOI-1L',
      productName: 'Sữa tươi thanh trùng Barista 1L',
      unit: 'hộp',
      lotNumber: 'LOT-MILK-09A',
      expiryDate: daysOffset(4),
      qtyIn: 0,
      qtyOut: 12,
      unitCostVnd: 34000,
      totalCostVnd: 408_000,
      referenceCode: 'FNB-CA-CHIEU',
      partnerName: 'Khách lẻ POS F&B',
      actorName: 'Lê Hoàng Nam',
      note: 'Tự động trừ định mức pha chế POS F&B',
      createdAt: daysOffset(-1) + 'T21:10:00.000Z',
    },
  ];

  const salesOrders: ErpSalesOrder[] = [
    {
      id: 'so_seed_1',
      code: 'SO-2026-001',
      customerName: 'Chuỗi Siêu thị Mini CoopMart Q7',
      customerPhone: '0908 441 229',
      channel: 'supermarket_mt',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      paymentTerms: 'net_15',
      dueDate: daysOffset(13),
      lines: [
        {
          id: 'sol_1',
          sku: 'FMCG-TRA-DAO-24',
          productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
          unit: 'thùng',
          qty: 30,
          bonusQty: 2,
          unitPriceVnd: 265000,
          discountPct: 5,
          lineTotalVnd: 7_552_500,
        },
        {
          id: 'sol_2',
          sku: 'NEXO-ARA-500',
          productName: 'Cà phê Arabica Đặc sản 500g',
          unit: 'gói',
          qty: 40,
          bonusQty: 0,
          unitPriceVnd: 215000,
          discountPct: 5,
          lineTotalVnd: 8_170_000,
        },
      ],
      subtotalVnd: 16_550_000,
      discountVnd: 827_500,
      totalVnd: 15_722_500,
      status: 'delivered',
      deliveryStatus: 'delivered',
      paymentStatus: 'partial',
      warehouseTransferCode: 'XK-SO-001',
      arCode: 'AR-2026-001',
      revenueJournalCode: 'BT-SO-0001',
      cogsJournalCode: 'BT-GV-0001',
      salesRep: 'Nguyễn Minh Quân',
      note: 'Chương trình khuyến mãi FMCG: Mua 15 thùng tặng 1 thùng',
      createdAt: daysOffset(-2) + 'T09:10:00.000Z',
    },
    {
      id: 'so_seed_2',
      code: 'SO-2026-002',
      customerName: 'NPP Đại lý Minh Phát (Bình Dương)',
      customerPhone: '0913 778 510',
      channel: 'distributor_gt',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      paymentTerms: 'net_30',
      dueDate: daysOffset(29),
      lines: [
        {
          id: 'sol_3',
          sku: 'NEXO-ARA-500',
          productName: 'Cà phê Arabica Đặc sản 500g',
          unit: 'gói',
          qty: 60,
          bonusQty: 4,
          unitPriceVnd: 205000,
          discountPct: 3,
          lineTotalVnd: 11_931_000,
        },
        {
          id: 'sol_4',
          sku: 'FMCG-TRA-DAO-24',
          productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
          unit: 'thùng',
          qty: 45,
          bonusQty: 3,
          unitPriceVnd: 255000,
          discountPct: 3,
          lineTotalVnd: 11_130_750,
        },
      ],
      subtotalVnd: 23_775_000,
      discountVnd: 713_250,
      totalVnd: 23_061_750,
      status: 'confirmed',
      deliveryStatus: 'dispatched',
      paymentStatus: 'unpaid',
      warehouseTransferCode: 'XK-SO-002',
      arCode: 'AR-2026-002',
      revenueJournalCode: 'BT-SO-0002',
      salesRep: 'Phạm Hải Đăng',
      note: 'Đã xác nhận đơn — Kho tổng đang chờ xuất giao xe tải chiều nay',
      createdAt: today + 'T07:45:00.000Z',
    },
  ];

  const warehouseTransfers: ErpWarehouseTransfer[] = [
    {
      id: 'wt_seed_so2',
      code: 'XK-SO-002',
      direction: 'outbound_so',
      sourceDocType: 'so',
      sourceDocId: 'so_seed_2',
      sourceDocCode: 'SO-2026-002',
      partnerName: 'NPP Đại lý Minh Phát (Bình Dương)',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      status: 'pending',
      scheduledDate: today,
      lines: [
        {
          id: 'wtl_1',
          sku: 'NEXO-ARA-500',
          productName: 'Cà phê Arabica Đặc sản 500g (gồm 4 gói KM)',
          unit: 'gói',
          demandQty: 64,
          doneQty: 0,
          unitCostVnd: 123200,
          lotNumber: 'LOT-ARA-2601',
          expiryDate: daysOffset(12),
        },
        {
          id: 'wtl_2',
          sku: 'FMCG-TRA-DAO-24',
          productName: 'Thùng Trà Đào Cam Sả Đóng lon (gồm 3 thùng KM)',
          unit: 'thùng',
          demandQty: 48,
          doneQty: 0,
          unitCostVnd: 185000,
          lotNumber: 'LOT-TD-2604',
          expiryDate: daysOffset(195),
        },
      ],
      note: 'Thông báo xuất kho tự động từ Đơn bán hàng SO-2026-002 (Ưu tiên FEFO)',
      createdAt: today + 'T07:46:00.000Z',
    },
    {
      id: 'wt_seed_po1',
      code: 'NK-PO-001',
      direction: 'inbound_po',
      sourceDocType: 'po',
      sourceDocId: 'rfq_seed_1',
      sourceDocCode: 'RFQ-2026-001',
      partnerName: 'Nông sản Cầu Đất Farm',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      status: 'pending',
      scheduledDate: today,
      lines: [
        {
          id: 'wtl_3',
          sku: 'NVL-HAT-ARA',
          productName: 'Hạt nhân Arabica Cầu Đất loại 1',
          unit: 'kg',
          demandQty: 200,
          doneQty: 0,
          unitCostVnd: 145000,
          lotNumber: `LOT-HAT-${today.slice(2, 7).replace('-', '')}`,
          mfgDate: today,
          expiryDate: daysOffset(270),
        },
      ],
      note: 'Thông báo nhập kho tự động từ Đơn mua hàng PO / RFQ-2026-001',
      createdAt: today + 'T08:05:00.000Z',
    },
    {
      id: 'wt_seed_ck1',
      code: 'CK-CH-004',
      direction: 'internal_transfer',
      sourceDocType: 'replenishment',
      sourceDocId: 'repl_01',
      sourceDocCode: 'BO-SUNG-Q1',
      partnerName: 'Cửa hàng Bán lẻ Quận 1',
      warehouseId: 'wh_dc_hcm',
      warehouseName: 'Kho Tổng Trung tâm (DC TP.HCM)',
      destWarehouseId: 'wh_store_q1',
      destWarehouseName: 'Cửa hàng Bán lẻ Quận 1',
      status: 'pending',
      scheduledDate: today,
      lines: [
        {
          id: 'wtl_4',
          sku: 'FMCG-TRA-DAO-24',
          productName: 'Thùng Trà Đào Cam Sả Đóng lon (24 lon)',
          unit: 'thùng',
          demandQty: 25,
          doneQty: 0,
          unitCostVnd: 185000,
          lotNumber: 'LOT-TD-2604',
          expiryDate: daysOffset(195),
        },
      ],
      note: 'Điều chuyển bổ sung tồn kho cho Cửa hàng Quận 1 thay thế lô hết hạn',
      createdAt: today + 'T08:15:00.000Z',
    },
  ];

  const debtEntries: ErpDebtEntry[] = [
    {
      id: 'debt_ar_1',
      code: 'AR-2026-001',
      type: 'receivable',
      accountCode: '131',
      partnerName: 'Chuỗi Siêu thị Mini CoopMart Q7',
      partnerChannel: 'Siêu thị / MT',
      sourceDocCode: 'SO-2026-001',
      sourceModule: 'sales_fmcg',
      issueDate: daysOffset(-2),
      dueDate: daysOffset(13),
      totalAmountVnd: 15_722_500,
      paidAmountVnd: 5_000_000,
      remainingAmountVnd: 10_722_500,
      status: 'partial',
      payments: [
        {
          id: 'pay_seed_1',
          date: daysOffset(-1),
          amountVnd: 5_000_000,
          method: 'bank',
          journalCode: 'BT-AR-0001',
          actor: 'Kế toán Công nợ',
          note: 'Khách chuyển khoản đợt 1',
        },
      ],
      createdAt: daysOffset(-2) + 'T09:11:00.000Z',
    },
    {
      id: 'debt_ar_2',
      code: 'AR-2026-002',
      type: 'receivable',
      accountCode: '131',
      partnerName: 'NPP Đại lý Minh Phát (Bình Dương)',
      partnerChannel: 'Đại lý / GT',
      sourceDocCode: 'SO-2026-002',
      sourceModule: 'sales_fmcg',
      issueDate: today,
      dueDate: daysOffset(29),
      totalAmountVnd: 23_061_750,
      paidAmountVnd: 0,
      remainingAmountVnd: 23_061_750,
      status: 'open',
      payments: [],
      createdAt: today + 'T07:46:00.000Z',
    },
    {
      id: 'debt_ar_overdue',
      code: 'AR-2026-000',
      type: 'receivable',
      accountCode: '131',
      partnerName: 'Chuỗi Cà phê Phố Cổ (Khách sỉ F&B)',
      partnerChannel: 'Khách sỉ F&B',
      sourceDocCode: 'SO-2026-000',
      sourceModule: 'sales_fmcg',
      issueDate: daysOffset(-25),
      dueDate: daysOffset(-5),
      totalAmountVnd: 9_850_000,
      paidAmountVnd: 0,
      remainingAmountVnd: 9_850_000,
      status: 'overdue',
      payments: [],
      createdAt: daysOffset(-25) + 'T10:00:00.000Z',
    },
    {
      id: 'debt_ap_1',
      code: 'AP-2026-001',
      type: 'payable',
      accountCode: '331',
      partnerName: 'Nông sản Cầu Đất Farm',
      partnerChannel: 'Nhà cung cấp NVL',
      sourceDocCode: 'RFQ-2026-001',
      sourceModule: 'procurement_rfq',
      issueDate: daysOffset(-3),
      dueDate: daysOffset(12),
      totalAmountVnd: 29_000_000,
      paidAmountVnd: 10_000_000,
      remainingAmountVnd: 19_000_000,
      status: 'partial',
      payments: [
        {
          id: 'pay_seed_ap1',
          date: daysOffset(-2),
          amountVnd: 10_000_000,
          method: 'bank',
          journalCode: 'BT-AP-0001',
          actor: 'Kế toán Thanh toán',
          note: 'Đặt cọc 35% đơn hàng hạt Arabica',
        },
      ],
      createdAt: daysOffset(-3) + 'T11:00:00.000Z',
    },
    {
      id: 'debt_ap_2',
      code: 'AP-2026-002',
      type: 'payable',
      accountCode: '331',
      partnerName: 'Nhà máy Đồ uống Miền Nam',
      partnerChannel: 'Nhà cung cấp FMCG',
      sourceDocCode: 'PO-2026-014',
      sourceModule: 'procurement_rfq',
      issueDate: daysOffset(-18),
      dueDate: daysOffset(-3),
      totalAmountVnd: 33_300_000,
      paidAmountVnd: 0,
      remainingAmountVnd: 33_300_000,
      status: 'overdue',
      payments: [],
      createdAt: daysOffset(-18) + 'T14:20:00.000Z',
    },
  ];

  const fnbRecipes: ErpFnbRecipe[] = [
    {
      menuItemName: 'Cà phê Sữa Đá Đặc sản',
      ingredients: [
        { sku: 'NVL-HAT-ARA', materialName: 'Hạt nhân Arabica Cầu Đất loại 1', qtyPerServing: 0.025, unit: 'kg' },
        { sku: 'FNB-SUA-TUOI-1L', materialName: 'Sữa tươi thanh trùng Barista 1L', qtyPerServing: 0.08, unit: 'hộp' },
        { sku: 'NVL-LY-FNB-500', materialName: 'Bộ Ly nhựa PP 500ml + Nắp cầu in logo', qtyPerServing: 1, unit: 'cái' },
      ],
    },
    {
      menuItemName: 'Latte Nóng / Đá',
      ingredients: [
        { sku: 'NVL-HAT-ARA', materialName: 'Hạt nhân Arabica Cầu Đất loại 1', qtyPerServing: 0.02, unit: 'kg' },
        { sku: 'FNB-SUA-TUOI-1L', materialName: 'Sữa tươi thanh trùng Barista 1L', qtyPerServing: 0.22, unit: 'hộp' },
        { sku: 'NVL-LY-FNB-500', materialName: 'Bộ Ly nhựa PP 500ml + Nắp cầu in logo', qtyPerServing: 1, unit: 'cái' },
      ],
    },
    {
      menuItemName: 'Trà Đào Cam Sả',
      ingredients: [
        { sku: 'NVL-LY-FNB-500', materialName: 'Bộ Ly nhựa PP 500ml + Nắp cầu in logo', qtyPerServing: 1, unit: 'cái' },
      ],
    },
    {
      menuItemName: 'Bánh Croissant Bơ Pháp',
      ingredients: [
        { sku: 'FNB-CROISSANT', materialName: 'Bánh Croissant Bơ Pháp (Cấp đông)', qtyPerServing: 1, unit: 'cái' },
      ],
    },
  ];

  return {
    warehouses,
    stockLots,
    stockMoves,
    warehouseTransfers,
    salesOrders,
    debtEntries,
    fnbRecipes,
  };
}

export function hydrateSupplyChainState(raw: ErpSuiteState): ErpSuiteState {
  if (raw.zeroInitialized) {
    const nextZero: ErpSuiteState = {
      ...raw,
      warehouses: Array.isArray(raw.warehouses) ? raw.warehouses : [],
      stockLots: Array.isArray(raw.stockLots) ? raw.stockLots : [],
      stockMoves: Array.isArray(raw.stockMoves) ? raw.stockMoves : [],
      warehouseTransfers: Array.isArray(raw.warehouseTransfers) ? raw.warehouseTransfers : [],
      salesOrders: Array.isArray(raw.salesOrders) ? raw.salesOrders : [],
      debtEntries: Array.isArray(raw.debtEntries) ? raw.debtEntries : [],
      fnbRecipes: Array.isArray(raw.fnbRecipes) ? raw.fnbRecipes : [],
    };
    return nextZero;
  }
  const defaults = getDefaultSupplyChainCollections();
  const warehouses =
    Array.isArray(raw.warehouses) && raw.warehouses.length > 0 ? raw.warehouses : defaults.warehouses;
  const baseLots =
    Array.isArray(raw.stockLots) && raw.stockLots.length > 0 ? raw.stockLots : defaults.stockLots;
  const primaryWh = warehouses[0] || {
    id: 'wh_dc_hcm',
    name: 'Kho Tổng Trung tâm (DC TP.HCM)',
  };
  const mergedStockLots = mergeRoarCoffeeLotsIntoStock(baseLots, primaryWh.id, primaryWh.name).stockLots;
  const next: ErpSuiteState = {
    ...raw,
    warehouses,
    stockLots: mergedStockLots,
    stockMoves: Array.isArray(raw.stockMoves) && raw.stockMoves.length > 0 ? raw.stockMoves : defaults.stockMoves,
    warehouseTransfers:
      Array.isArray(raw.warehouseTransfers) && raw.warehouseTransfers.length > 0
        ? raw.warehouseTransfers
        : defaults.warehouseTransfers,
    salesOrders: Array.isArray(raw.salesOrders) && raw.salesOrders.length > 0 ? raw.salesOrders : defaults.salesOrders,
    debtEntries: Array.isArray(raw.debtEntries) && raw.debtEntries.length > 0 ? raw.debtEntries : defaults.debtEntries,
    fnbRecipes: Array.isArray(raw.fnbRecipes) && raw.fnbRecipes.length > 0 ? raw.fnbRecipes : defaults.fnbRecipes,
  };
  ensureGlAccount(next, '131', 'Phải thu của khách hàng', 'asset');
  ensureGlAccount(next, '1331', 'Thuế GTGT được khấu trừ', 'asset');
  ensureGlAccount(next, '156', 'Hàng hóa tồn kho', 'asset');
  ensureGlAccount(next, '331', 'Phải trả cho người bán', 'liability');
  ensureGlAccount(next, '3331', 'Thuế GTGT phải nộp (đầu ra)', 'liability');
  ensureGlAccount(next, '511', 'Doanh thu bán hàng và cung cấp dịch vụ', 'revenue');
  ensureGlAccount(next, '632', 'Giá vốn hàng bán', 'expense');
  ensureGlAccount(next, '811', 'Chi phí khác (Hủy hàng hết hạn / hao hụt)', 'expense');

  // Auto-refresh overdue status on open/partial debts
  const today = todayStr();
  next.debtEntries = (next.debtEntries || []).map((d) => {
    if (d.remainingAmountVnd <= 0) {
      return { ...d, remainingAmountVnd: 0, status: 'paid' as const };
    }
    if (d.dueDate && d.dueDate < today && d.status !== 'paid') {
      return { ...d, status: 'overdue' as const };
    }
    return d;
  });

  return next;
}

/**
 * FEFO (First Expired, First Out) stock deduction engine.
 * Skips expired lots (expiryDate < today) so expired goods are never shipped to customers.
 * Returns total COGS VND and list of deducted lot moves.
 */
export function deductStockFefo(
  state: ErpSuiteState,
  params: {
    sku: string;
    warehouseId?: string;
    qtyToDeduct: number;
    moveType: ErpStockMove['type'];
    referenceCode: string;
    partnerName: string;
    actorName: string;
    note?: string;
  }
): { totalDeducted: number; totalCogsVnd: number; deductedLots: Array<{ lot: ErpStockLot; qty: number }> } {
  const lots = state.stockLots || [];
  const today = todayStr();

  // Prefer matching warehouse first, then fallback to other non-expired lots of same SKU if needed
  const candidates = lots
    .filter((l) => l.sku === params.sku && l.qtyOnHand > 0 && (!l.expiryDate || l.expiryDate >= today))
    .sort((a, b) => {
      const aMatch = params.warehouseId && a.warehouseId === params.warehouseId ? 0 : 1;
      const bMatch = params.warehouseId && b.warehouseId === params.warehouseId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31');
    });

  let remaining = Math.max(0, Number(params.qtyToDeduct) || 0);
  let totalDeducted = 0;
  let totalCogsVnd = 0;
  const deductedLots: Array<{ lot: ErpStockLot; qty: number }> = [];
  const moves = state.stockMoves || [];

  for (const lot of candidates) {
    if (remaining <= 0.0001) break;
    const take = Math.min(lot.qtyOnHand, remaining);
    const roundedTake = Math.round(take * 1000) / 1000;
    if (roundedTake <= 0) continue;

    lot.qtyOnHand = Math.max(0, Math.round((lot.qtyOnHand - roundedTake) * 1000) / 1000);
    lot.updatedAt = new Date().toISOString();

    const lineCost = Math.round(roundedTake * lot.unitCostVnd);
    totalDeducted += roundedTake;
    totalCogsVnd += lineCost;
    remaining = Math.max(0, remaining - roundedTake);
    deductedLots.push({ lot, qty: roundedTake });

    const move: ErpStockMove = {
      id: uid('sm'),
      code: `SM-${new Date().getFullYear()}-${String(moves.length + 1).padStart(4, '0')}`,
      date: today,
      type: params.moveType,
      warehouseId: lot.warehouseId,
      warehouseName: lot.warehouseName,
      sku: lot.sku,
      productName: lot.productName,
      unit: lot.unit,
      lotNumber: lot.lotNumber,
      expiryDate: lot.expiryDate,
      qtyIn: 0,
      qtyOut: roundedTake,
      unitCostVnd: lot.unitCostVnd,
      totalCostVnd: lineCost,
      referenceCode: params.referenceCode,
      partnerName: params.partnerName,
      actorName: params.actorName,
      note: params.note,
      createdAt: new Date().toISOString(),
    };
    moves.unshift(move);
  }

  state.stockMoves = moves.slice(0, 600);
  return { totalDeducted, totalCogsVnd, deductedLots };
}

/**
 * Returns non-expired valid available stock for a SKU in a specific warehouse and across all warehouses.
 */
export function getAvailableValidStockBySku(
  state: ErpSuiteState,
  sku: string,
  warehouseId?: string
): { inWarehouseQty: number; totalAllQty: number } {
  const today = todayStr();
  const key = sku.toUpperCase();
  let inWarehouseQty = 0;
  let totalAllQty = 0;
  for (const lot of state.stockLots || []) {
    if (lot.sku.toUpperCase() !== key) continue;
    if (lot.qtyOnHand <= 0) continue;
    if (lot.expiryDate && lot.expiryDate < today) continue;
    totalAllQty += lot.qtyOnHand;
    if (warehouseId && lot.warehouseId === warehouseId) {
      inWarehouseQty += lot.qtyOnHand;
    }
  }
  return {
    inWarehouseQty: Math.round(inWarehouseQty * 1000) / 1000,
    totalAllQty: Math.round(totalAllQty * 1000) / 1000,
  };
}

/**
 * Computes exact cumulative actual-shipped billable value of a Sales Order
 * based on completed outbound transfers (plus service lines that do not ship physically).
 */
export function computeActualSalesValuation(
  state: ErpSuiteState,
  so: ErpSalesOrder
): {
  orderedPhysicalQty: number;
  deliveredPhysicalQty: number;
  actualSubtotalVnd: number;
  actualTaxVnd: number;
  actualTotalVnd: number;
  hasPhysicalLines: boolean;
} {
  const catalog = state.productCatalog || [];
  const doneTransfers = (state.warehouseTransfers || []).filter(
    (t) =>
      t.direction === 'outbound_so' &&
      t.status === 'done' &&
      (t.sourceDocId === so.id || t.sourceDocCode === so.code)
  );

  const shippedPoolBySku = new Map<string, number>();
  for (const tr of doneTransfers) {
    for (const tl of tr.lines || []) {
      const k = tl.sku.toUpperCase();
      shippedPoolBySku.set(k, (shippedPoolBySku.get(k) || 0) + Math.max(0, Number(tl.doneQty) || 0));
    }
  }

  let orderedPhysicalQty = 0;
  let deliveredPhysicalQty = 0;
  let actualSubtotalVnd = 0;
  let hasPhysicalLines = false;

  for (const line of so.lines || []) {
    const prod = catalog.find((p) => p.sku.toUpperCase() === line.sku.toUpperCase());
    const isService = prod?.productType === 'service';
    if (isService) {
      actualSubtotalVnd += line.lineTotalVnd;
      continue;
    }
    hasPhysicalLines = true;
    const totalLineOrdered = (line.qty || 0) + (line.bonusQty || 0);
    orderedPhysicalQty += totalLineOrdered;

    const k = line.sku.toUpperCase();
    const availShipped = shippedPoolBySku.get(k) || 0;
    const allocatedShipped = Math.min(totalLineOrdered, availShipped);
    shippedPoolBySku.set(k, Math.max(0, availShipped - allocatedShipped));
    deliveredPhysicalQty += allocatedShipped;

    // Billable qty is capped at paid ordered qty (bonusQty is free goods)
    const billableShippedQty = Math.min(line.qty || 0, allocatedShipped);
    const lineNet = Math.round(
      billableShippedQty * (line.unitPriceVnd || 0) * (1 - (line.discountPct || 0) / 100)
    );
    actualSubtotalVnd += lineNet;
  }

  const vatPct = Number(so.vatRatePct || 0);
  const actualTaxVnd = Math.round(actualSubtotalVnd * (vatPct / 100));
  const actualTotalVnd = actualSubtotalVnd + actualTaxVnd;

  return {
    orderedPhysicalQty,
    deliveredPhysicalQty,
    actualSubtotalVnd,
    actualTaxVnd,
    actualTotalVnd,
    hasPhysicalLines,
  };
}

/**
 * Computes exact cumulative actual-received value of a Purchase Order (RFQ/PO)
 * based on completed inbound transfers, including input VAT (TK 1331).
 */
export function computeActualPurchaseValuation(
  state: ErpSuiteState,
  rfq: ErpRfqRecord
): {
  orderedQty: number;
  receivedQty: number;
  actualSubtotalVnd: number;
  actualTaxVnd: number;
  actualTotalVnd: number;
} {
  const doneTransfers = (state.warehouseTransfers || []).filter(
    (t) =>
      t.direction === 'inbound_po' &&
      t.status === 'done' &&
      (t.sourceDocId === rfq.id || t.sourceDocCode === rfq.code)
  );

  let receivedQty = 0;
  let actualSubtotalVnd = 0;
  for (const tr of doneTransfers) {
    for (const tl of tr.lines || []) {
      const q = Math.max(0, Number(tl.doneQty) || 0);
      receivedQty += q;
      actualSubtotalVnd += Math.round(q * (Number(tl.unitCostVnd) || 0));
    }
  }

  const orderedQty =
    Array.isArray(rfq.lines) && rfq.lines.length > 0
      ? rfq.lines.reduce((s, l) => s + (l.qty || 0), 0)
      : rfq.poQty || rfq.requestedQty || 0;
  const vatPct = Number(rfq.vatRatePct || 0);
  const actualTaxVnd = Math.round(actualSubtotalVnd * (vatPct / 100));
  const actualTotalVnd = actualSubtotalVnd + actualTaxVnd;

  return {
    orderedQty,
    receivedQty,
    actualSubtotalVnd,
    actualTaxVnd,
    actualTotalVnd,
  };
}

/**
 * Reconciles AR (TK 131) or AP (TK 331) strictly against ACTUAL delivered/received value
 * and automatically nets ALL prior deposits/prepayments recorded in orderDeposits.
 */
export function reconcileOrderDebtAndDeposits(
  state: ErpSuiteState,
  params: {
    docType: 'so' | 'po';
    so?: ErpSalesOrder;
    rfq?: ErpRfqRecord;
    actualTotalVnd: number;
    orderedTotalVnd: number;
    partnerName: string;
    partnerChannel: string;
    dueDate: string;
    today: string;
  }
): ErpDebtEntry | null {
  const { docType, so, rfq, actualTotalVnd, orderedTotalVnd, partnerName, partnerChannel, dueDate, today } = params;
  const docId = docType === 'so' ? so?.id || '' : rfq?.id || '';
  const docCode = docType === 'so' ? so?.code || '' : rfq?.code || '';
  if (!docCode) return null;

  const debtType: 'receivable' | 'payable' = docType === 'so' ? 'receivable' : 'payable';
  const accountCode: '131' | '331' = docType === 'so' ? '131' : '331';

  // Gather all recorded deposits/prepayments for this order
  const orderDeps = (state.orderDeposits || []).filter(
    (d) => d.docType === docType && (d.docId === docId || d.docCode === docCode)
  );
  const totalDepositedVnd = orderDeps.reduce((s, d) => s + Math.max(0, Number(d.amountVnd) || 0), 0);

  const debts = state.debtEntries || [];
  let debt = debts.find(
    (d) =>
      d.type === debtType &&
      (d.sourceDocCode === docCode || (docType === 'so' ? d.code === so?.arCode : d.code === rfq?.apCode))
  );

  if (!debt && actualTotalVnd <= 0) {
    // Nothing shipped/received yet; only track depositPaidVnd on the order itself
    if (so) {
      so.depositPaidVnd = totalDepositedVnd;
      so.paymentStatus =
        totalDepositedVnd <= 0 ? 'unpaid' : totalDepositedVnd >= so.totalVnd ? 'paid' : 'partial';
    }
    if (rfq) {
      rfq.depositPaidVnd = totalDepositedVnd;
    }
    return null;
  }

  if (!debt) {
    const prefix = debtType === 'receivable' ? 'AR' : 'AP';
    const seq = debts.filter((d) => d.type === debtType).length + 1;
    const code = `${prefix}-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
    debt = {
      id: uid(debtType === 'receivable' ? 'ar' : 'ap'),
      code,
      type: debtType,
      accountCode,
      partnerName,
      partnerChannel,
      sourceDocCode: docCode,
      sourceModule: docType === 'so' ? 'sales_fmcg' : 'procurement_rfq',
      issueDate: today,
      dueDate,
      totalAmountVnd: actualTotalVnd,
      orderedAmountVnd: orderedTotalVnd,
      depositAppliedVnd: 0,
      overpaidAmountVnd: 0,
      paidAmountVnd: 0,
      remainingAmountVnd: actualTotalVnd,
      status: 'open',
      payments: [],
      createdAt: new Date().toISOString(),
    };
    state.debtEntries = [debt, ...debts].slice(0, 400);
  }

  // Merge any orderDeposits that are not yet attached to debt.payments (deduped by journalCode)
  const existingJournalCodes = new Set((debt.payments || []).map((p) => p.journalCode).filter(Boolean));
  for (const dep of orderDeps) {
    if (dep.journalCode && existingJournalCodes.has(dep.journalCode)) {
      if (!dep.debtCode) dep.debtCode = debt.code;
      continue;
    }
    dep.debtCode = debt.code;
    debt.payments.push({
      id: uid('pay'),
      date: dep.date || today,
      amountVnd: dep.amountVnd,
      method: dep.method,
      journalCode: dep.journalCode,
      actor: dep.actorName,
      note: `[Cấn trừ cọc/trả trước ${dep.code}] ${dep.note || ''}`.trim(),
    });
    if (dep.journalCode) existingJournalCodes.add(dep.journalCode);
  }

  // Recalculate exact total cash paid from all deduplicated payment records
  const totalCashPaid = (debt.payments || []).reduce((s, p) => s + Math.max(0, Number(p.amountVnd) || 0), 0);
  debt.totalAmountVnd = actualTotalVnd;
  debt.orderedAmountVnd = orderedTotalVnd;
  debt.depositAppliedVnd = totalDepositedVnd;
  debt.paidAmountVnd = Math.min(actualTotalVnd, totalCashPaid);
  debt.remainingAmountVnd = Math.max(0, actualTotalVnd - totalCashPaid);
  debt.overpaidAmountVnd = Math.max(0, totalCashPaid - actualTotalVnd);
  debt.status =
    debt.remainingAmountVnd <= 0
      ? 'paid'
      : debt.paidAmountVnd > 0
        ? 'partial'
        : debt.dueDate && debt.dueDate < today
          ? 'overdue'
          : 'open';

  if (so) {
    so.arCode = debt.code;
    so.actualDeliveredTotalVnd = actualTotalVnd;
    so.depositPaidVnd = totalDepositedVnd;
    so.overpaidRefundVnd = debt.overpaidAmountVnd;
    so.paymentStatus =
      debt.remainingAmountVnd <= 0 ? 'paid' : totalCashPaid > 0 ? 'partial' : 'unpaid';
  }
  if (rfq) {
    rfq.apCode = debt.code;
    rfq.depositPaidVnd = totalDepositedVnd;
    rfq.overpaidCreditVnd = debt.overpaidAmountVnd;
  }

  return debt;
}

/**
 * Called by Procurement RFQ when a vendor quote is confirmed into a PO:
 * Automatically notifies Warehouse with a pending Inbound Receipt Transfer (NK-PO-...).
 * Accounts Payable (TK 331) is NOT created yet — it will be posted strictly from actual received qty
 * upon Warehouse receipt validation (while vendor deposits/prepayments can be recorded anytime and auto-netted).
 */
export function syncProcurementPoToWmsAndAp(
  state: ErpSuiteState,
  rfq: ErpRfqRecord,
  chosenVendor: string,
  _totalPoVnd: number,
  actorName: string
): { transferCode: string; apCode: string } {
  const hydrated = hydrateSupplyChainState(state);
  Object.assign(state, hydrated);

  const today = todayStr();
  const transfers = state.warehouseTransfers || [];
  let transferCode = rfq.warehouseTransferCode || '';
  if (!transferCode) {
    transferCode = `NK-PO-${String(transfers.length + 1).padStart(3, '0')}`;
    const targetWh =
      (rfq.warehouseId && (state.warehouses || []).find((w) => w.id === rfq.warehouseId)) ||
      (state.warehouses || [])[0] || {
        id: 'wh_dc_hcm',
        name: 'Kho Tổng Trung tâm (DC TP.HCM)',
      };
    const bins = state.warehouseBins || [];
    const poLines = Array.isArray(rfq.lines) && rfq.lines.length > 0 ? rfq.lines : null;
    const transferLines: ErpWarehouseTransferLine[] = poLines
      ? poLines.map((pl) => {
          const suggestedBin = bins.find(
            (b) => b.warehouseId === targetWh.id && b.assignedSkus.includes(pl.sku)
          );
          return {
            id: uid('wtl'),
            sku: pl.sku,
            productName: pl.productName,
            unit: pl.unit,
            demandQty: pl.qty,
            doneQty: 0,
            unitCostVnd: pl.unitPriceVnd,
            lotNumber: `LOT-${pl.sku.slice(0, 6)}-${today.slice(5, 10).replace('-', '')}`,
            mfgDate: today,
            expiryDate: daysOffset(240),
            binCode: suggestedBin?.code,
          };
        })
      : [
          {
            id: uid('wtl'),
            sku: rfq.sku,
            productName: rfq.itemName,
            unit: rfq.unit,
            demandQty: rfq.poQty,
            doneQty: 0,
            unitCostVnd: rfq.poUnitPriceVnd,
            lotNumber: `LOT-${rfq.sku.slice(0, 6)}-${today.slice(5, 10).replace('-', '')}`,
            mfgDate: today,
            expiryDate: daysOffset(240),
            binCode: bins.find((b) => b.warehouseId === targetWh.id && b.assignedSkus.includes(rfq.sku))?.code,
          },
        ];

    const transfer: ErpWarehouseTransfer = {
      id: uid('wt'),
      code: transferCode,
      direction: 'inbound_po',
      sourceDocType: 'po',
      sourceDocId: rfq.id,
      sourceDocCode: rfq.code,
      partnerName: chosenVendor,
      warehouseId: targetWh.id,
      warehouseName: targetWh.name,
      status: 'pending',
      scheduledDate: rfq.expectedDate || daysOffset(3),
      priority: 'normal',
      lines: transferLines,
      note: rfq.note
        ? `Nhập kho từ PO ${rfq.code} (${chosenVendor}) · ${rfq.note}`
        : `Thông báo nhập kho tự động từ PO ${rfq.code} (${chosenVendor})`,
      createdAt: new Date().toISOString(),
    };
    state.warehouseTransfers = [transfer, ...transfers].slice(0, 300);
  }

  // Keep AP 331 empty until warehouse validates actual received qty (deposits are tracked in orderDeposits)
  const apCode = rfq.apCode || '';

  appendLog(
    state,
    'warehouse_wms',
    transferCode,
    actorName,
    `Chốt PO ${rfq.code} (${chosenVendor}) → Báo Kho chờ nhập ${transferCode} (Công nợ 331 sẽ ghi theo SL thực nhập & tự cấn trừ tạm ứng NCC).`
  );

  return { transferCode, apCode };
}

/**
 * Called by POS Restaurant / F&B checkout:
 * Auto-deducts F&B ingredients via FEFO recipe BoM & posts COGS (Nợ 632 / Có 156).
 */
export function deductFnbIngredientsOnCheckout(
  state: ErpSuiteState,
  items: Array<{ name: string; qty: number }>,
  tableName: string,
  actorName: string,
  refCode: string
): { totalCogsVnd: number; deductedIngredients: number } {
  const hydrated = hydrateSupplyChainState(state);
  Object.assign(state, hydrated);

  const recipes = state.fnbRecipes || [];
  let totalCogsVnd = 0;
  let deductedIngredients = 0;

  for (const item of items) {
    const recipe = recipes.find((r) =>
      item.name.toLowerCase().includes(r.menuItemName.toLowerCase().slice(0, 10)) ||
      r.menuItemName.toLowerCase().includes(item.name.toLowerCase().slice(0, 10))
    );
    const ingredientList = recipe
      ? recipe.ingredients
      : [{ sku: 'NVL-LY-FNB-500', materialName: 'Bộ Ly nhựa PP 500ml + Nắp cầu in logo', qtyPerServing: 1, unit: 'cái' }];

    for (const ing of ingredientList) {
      const qtyNeed = Math.round(ing.qtyPerServing * item.qty * 1000) / 1000;
      if (qtyNeed <= 0) continue;
      const res = deductStockFefo(state, {
        sku: ing.sku,
        warehouseId: 'wh_fnb_td',
        qtyToDeduct: qtyNeed,
        moveType: 'out_pos_fnb',
        referenceCode: refCode,
        partnerName: `POS ${tableName}`,
        actorName,
        note: `Trừ kho định mức F&B: ${item.qty} × ${item.name}`,
      });
      if (res.totalDeducted > 0) {
        totalCogsVnd += res.totalCogsVnd;
        deductedIngredients += 1;
      }
    }
  }

  if (totalCogsVnd > 0) {
    const cogsJe: ErpJournalEntry = {
      id: uid('je'),
      code: `BT-GV-${String(state.journalEntries.length + 1).padStart(4, '0')}`,
      date: todayStr(),
      reference: refCode,
      source: 'restaurant',
      description: `Giá vốn nguyên liệu pha chế tự động — ${tableName} (${refCode})`,
      lines: [
        { accountCode: '632', accountName: 'Giá vốn hàng bán', debitVnd: totalCogsVnd, creditVnd: 0 },
        { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: totalCogsVnd },
      ],
      totalVnd: totalCogsVnd,
      createdBy: actorName,
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [cogsJe, ...state.journalEntries].slice(0, 500);
  }

  return { totalCogsVnd, deductedIngredients };
}

export function registerErpSupplyChainRoutes(app: express.Express, deps: ErpRouterDeps) {
  const readFullState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, {} as ErpSuiteState);
    return hydrateSupplyChainState(raw as ErpSuiteState);
  };

  const saveFullState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // Helper: confirm SO -> dispatch Warehouse Outbound (deferred Revenue/AR until actual shipment; pure-service SOs recognize immediately)
  const executeConfirmSalesOrder = (state: ErpSuiteState, so: ErpSalesOrder, actorName: string) => {
    const today = todayStr();
    const transfers = state.warehouseTransfers || [];
    const catalog = state.productCatalog || [];
    const physicalLines = so.lines.filter((l) => {
      const prod = catalog.find((p) => p.sku.toUpperCase() === l.sku.toUpperCase());
      return prod?.productType !== 'service';
    });

    so.orderedQtyTotal = physicalLines.reduce((s, l) => s + (l.qty || 0) + (l.bonusQty || 0), 0);
    const priorDeps = (state.orderDeposits || []).filter(
      (d) => d.docType === 'so' && (d.docId === so.id || d.docCode === so.code)
    );
    const totalDeposited = priorDeps.reduce((s, d) => s + Math.max(0, Number(d.amountVnd) || 0), 0);
    so.depositPaidVnd = totalDeposited;

    const channelLabel: Record<ErpSalesOrder['channel'], string> = {
      distributor_gt: 'Đại lý / GT',
      supermarket_mt: 'Siêu thị / MT',
      retail_store: 'Chuỗi Cửa hàng',
      fnb_b2b: 'Khách sỉ F&B',
    };

    // Case A: Pure-service SO (no physical warehouse picking needed) -> recognize Revenue & AR 131 immediately, netting any deposits
    if (physicalLines.length === 0) {
      so.deliveryStatus = 'delivered';
      so.deliveredQtyTotal = 0;
      so.actualDeliveredTotalVnd = so.totalVnd;

      if (!so.revenueJournalCode && so.totalVnd > 0) {
        const jeCode = `BT-SO-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
        so.revenueJournalCode = jeCode;
        const taxVnd = Math.max(0, Math.round(so.taxVnd || 0));
        const netRevenueVnd = Math.max(0, so.totalVnd - taxVnd);
        const je: ErpJournalEntry = {
          id: uid('je'),
          code: jeCode,
          date: today,
          reference: so.code,
          source: 'sales',
          description: `Ghi nhận doanh thu dịch vụ & Công nợ phải thu ${so.code} — ${so.customerName}`,
          lines: [
            {
              accountCode: '131',
              accountName: 'Phải thu của khách hàng',
              debitVnd: so.totalVnd,
              creditVnd: 0,
              memo: so.customerName,
            },
            {
              accountCode: '511',
              accountName: 'Doanh thu bán hàng và cung cấp dịch vụ',
              debitVnd: 0,
              creditVnd: netRevenueVnd,
              memo: so.code,
            },
            ...(taxVnd > 0
              ? [
                  {
                    accountCode: '3331',
                    accountName: 'Thuế GTGT phải nộp (đầu ra)',
                    debitVnd: 0,
                    creditVnd: taxVnd,
                    memo: `VAT ${so.vatRatePct || 0}% — ${so.code}`,
                  },
                ]
              : []),
          ],
          totalVnd: so.totalVnd,
          createdBy: actorName,
          createdAt: new Date().toISOString(),
        };
        state.journalEntries = [je, ...state.journalEntries].slice(0, 800);
      }

      const debt = reconcileOrderDebtAndDeposits(state, {
        docType: 'so',
        so,
        actualTotalVnd: so.totalVnd,
        orderedTotalVnd: so.totalVnd,
        partnerName: so.customerName,
        partnerChannel: channelLabel[so.channel],
        dueDate: so.dueDate,
        today,
      });
      so.status = debt && debt.remainingAmountVnd <= 0 ? 'paid' : 'delivered';

      appendLog(
        state,
        'sales_fmcg',
        so.code,
        actorName,
        `Xác nhận đơn dịch vụ ${so.code} (${so.totalVnd.toLocaleString('vi-VN')} đ) → Ghi nhận doanh thu ${so.revenueJournalCode} & Công nợ ${so.arCode}.`
      );
      return;
    }

    // Case B: Physical goods SO -> dispatch pending Outbound Transfer; defer Revenue (511) & AR (131) until Warehouse validates actual shipped qty
    if (!so.warehouseTransferCode) {
      const transferCode = `XK-SO-${String(transfers.length + 1).padStart(3, '0')}`;
      so.warehouseTransferCode = transferCode;
      const bins = state.warehouseBins || [];
      const transferLines: ErpWarehouseTransferLine[] = physicalLines.map((l) => {
        const bestLot = (state.stockLots || [])
          .filter((lot) => lot.sku === l.sku && lot.qtyOnHand > 0 && (!lot.expiryDate || lot.expiryDate >= today))
          .sort((a, b) => (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31'))[0];
        const suggestedBin = bins.find((b) => b.warehouseId === so.warehouseId && b.assignedSkus.includes(l.sku));
        const catProd = catalog.find((p) => p.sku.toUpperCase() === l.sku.toUpperCase());
        return {
          id: uid('wtl'),
          sku: l.sku,
          productName: l.bonusQty > 0 ? `${l.productName} (gồm ${l.bonusQty} ${l.unit} KM)` : l.productName,
          unit: l.unit,
          demandQty: l.qty + l.bonusQty,
          doneQty: 0,
          unitCostVnd: bestLot?.unitCostVnd || catProd?.standardCostVnd || Math.round(l.unitPriceVnd * 0.65),
          lotNumber: bestLot?.lotNumber,
          expiryDate: bestLot?.expiryDate,
          binCode: suggestedBin?.code,
        };
      });

      const transfer: ErpWarehouseTransfer = {
        id: uid('wt'),
        code: transferCode,
        direction: 'outbound_so',
        sourceDocType: 'so',
        sourceDocId: so.id,
        sourceDocCode: so.code,
        partnerName: so.customerName,
        warehouseId: so.warehouseId,
        warehouseName: so.warehouseName,
        status: 'pending',
        scheduledDate: so.expectedDeliveryDate || today,
        priority: 'normal',
        expectedDeliveryAddress: so.deliveryAddress,
        carrierName: so.shippingMethod,
        lines: transferLines,
        note: `Thông báo xuất kho từ đơn bán hàng ${so.code} (${so.customerName}) — cần kiểm tra tồn kho & nhập SL thực xuất.`,
        createdAt: new Date().toISOString(),
      };
      state.warehouseTransfers = [transfer, ...transfers].slice(0, 300);
    }

    so.status = 'confirmed';
    so.deliveryStatus = 'dispatched';
    so.paymentStatus =
      totalDeposited <= 0 ? 'unpaid' : totalDeposited >= so.totalVnd ? 'paid' : 'partial';

    appendLog(
      state,
      'sales_fmcg',
      so.code,
      actorName,
      `Xác nhận đơn bán ${so.code} (${so.totalVnd.toLocaleString('vi-VN')} đ) → Báo Kho xuất ${so.warehouseTransferCode} (Doanh thu 511 & Công nợ 131 sẽ ghi theo SL thực xuất & cấn trừ tiền cọc${totalDeposited > 0 ? ` ${totalDeposited.toLocaleString('vi-VN')} đ` : ''}).`
    );
  };

  // =========================================================================
  // 1. FMCG & RETAIL / F&B SALES ORDERS (SO -> WMS + AR + GL)
  // =========================================================================
  app.post('/api/erp/sales-orders', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const customerName = clampStr(body.customerName, 140);
    if (!customerName) {
      res.status(400).json({ error: 'Vui lòng nhập tên Khách hàng / Đại lý / Siêu thị.' });
      return;
    }

    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    const lines: ErpSalesOrderLine[] = rawLines
      .map((l: Record<string, unknown>) => {
        const sku = clampStr(l.sku, 40).toUpperCase();
        const productName = clampStr(l.productName, 140);
        const qty = Math.round(clampNum(l.qty, 1, 100_000));
        const bonusQty = Math.round(clampNum(l.bonusQty, 0, 50_000));
        const unitPriceVnd = Math.round(clampNum(l.unitPriceVnd, 0));
        const discountPct = clampNum(l.discountPct, 0, 60);
        const gross = qty * unitPriceVnd;
        const lineTotalVnd = Math.round(gross * (1 - discountPct / 100));
        return {
          id: uid('sol'),
          sku: sku || 'SKU-FMCG',
          productName,
          unit: clampStr(l.unit, 20) || 'thùng',
          qty,
          bonusQty,
          unitPriceVnd,
          discountPct,
          lineTotalVnd,
        };
      })
      .filter((l: ErpSalesOrderLine) => l.productName && l.qty > 0);

    if (lines.length === 0) {
      res.status(400).json({ error: 'Vui lòng thêm ít nhất 1 sản phẩm hợp lệ vào đơn hàng.' });
      return;
    }

    const state = readFullState();
    const effectiveOrderDate = clampStr(body.orderDate, 10) || todayStr();
    if (isAccountingPeriodLocked(state, effectiveOrderDate)) {
      res.status(423).json({
        error: `Kỳ kế toán ${effectiveOrderDate.slice(0, 7)} đã KHÓA SỔ. Không thể phát sinh đơn hàng trong kỳ đã khóa (vui lòng mở khóa tại Quản trị Kỳ Kế toán nếu cần điều chỉnh).`,
      });
      return;
    }
    const wh =
      (state.warehouses || []).find((w) => w.id === String(body.warehouseId || '')) ||
      (state.warehouses || [])[0] || {
        id: 'wh_dc_hcm',
        name: 'Kho Tổng Trung tâm (DC TP.HCM)',
      };

    const validChannels: ErpSalesOrder['channel'][] = [
      'distributor_gt',
      'supermarket_mt',
      'retail_store',
      'fnb_b2b',
    ];
    const channel: ErpSalesOrder['channel'] = validChannels.includes(body.channel)
      ? body.channel
      : 'distributor_gt';

    const validTerms: ErpSalesOrder['paymentTerms'][] = ['immediate', 'net_7', 'net_15', 'net_30'];
    const paymentTerms: ErpSalesOrder['paymentTerms'] = validTerms.includes(body.paymentTerms)
      ? body.paymentTerms
      : 'net_15';

    const termDays =
      paymentTerms === 'immediate' ? 0 : paymentTerms === 'net_7' ? 7 : paymentTerms === 'net_15' ? 15 : 30;
    const subtotalVnd = lines.reduce((s, l) => s + l.qty * l.unitPriceVnd, 0);
    const netAfterDiscountVnd = lines.reduce((s, l) => s + l.lineTotalVnd, 0);
    const discountVnd = Math.max(0, subtotalVnd - netAfterDiscountVnd);
    const vatRatePct = clampNum(body.vatRatePct, 0, 20);
    const taxVnd = Math.round(netAfterDiscountVnd * (vatRatePct / 100));
    const totalVnd = netAfterDiscountVnd + taxVnd;

    const existingSos = state.salesOrders || [];
    const so: ErpSalesOrder = {
      id: uid('so'),
      code: `SO-${new Date().getFullYear()}-${String(existingSos.length + 1).padStart(3, '0')}`,
      customerName,
      customerPhone: clampStr(body.customerPhone, 30),
      customerCode: clampStr(body.customerCode, 40) || undefined,
      deliveryAddress: clampStr(body.deliveryAddress, 220) || undefined,
      expectedDeliveryDate: clampStr(body.expectedDeliveryDate, 20) || todayStr(),
      pricelistCode: clampStr(body.pricelistCode, 50) || undefined,
      shippingMethod: clampStr(body.shippingMethod, 80) || undefined,
      channel,
      warehouseId: wh.id,
      warehouseName: wh.name,
      paymentTerms,
      dueDate: clampStr(body.dueDate, 20) || daysOffset(termDays),
      lines,
      subtotalVnd,
      discountVnd,
      vatRatePct,
      taxVnd,
      totalVnd,
      status: 'draft',
      deliveryStatus: 'pending',
      paymentStatus: 'unpaid',
      salesRep: clampStr(body.salesRep, 80) || session.payload.fullName || 'Kinh doanh FMCG',
      note: clampStr(body.note, 300),
      createdAt: new Date().toISOString(),
    };

    state.salesOrders = [so, ...existingSos].slice(0, 400);

    if (body.autoConfirm !== false) {
      executeConfirmSalesOrder(state, so, session.payload.fullName || 'Kinh doanh FMCG');
    }

    saveFullState(state);
    res.status(201).json({ ok: true, salesOrder: so, state });
  });

  app.post('/api/erp/sales-orders/:id/confirm', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const list = state.salesOrders || [];
    const so = list.find((s) => s.id === req.params.id);
    if (!so) {
      res.status(404).json({ error: 'Không tìm thấy đơn bán hàng (SO).' });
      return;
    }
    if (so.status !== 'draft') {
      res.status(400).json({ error: 'Đơn hàng này đã được xác nhận trước đó.' });
      return;
    }
    const actor = session.payload.fullName || 'Kinh doanh FMCG';
    executeConfirmSalesOrder(state, so, actor);
    saveFullState(state);
    deps.onSalesOrderChanged?.(so, actor);
    res.json({ ok: true, salesOrder: so, state });
  });

  // =========================================================================
  // 2. WAREHOUSE WMS: TRANSFERS (PO INBOUND / SO OUTBOUND / BRANCH TRANSFER)
  // =========================================================================
  app.post('/api/erp/wms/transfers', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const warehouses = state.warehouses || [];
    const srcWh = warehouses.find((w) => w.id === String(body.warehouseId || '')) || warehouses[0];
    const destWh = warehouses.find((w) => w.id === String(body.destWarehouseId || ''));
    const sku = clampStr(body.sku, 40).toUpperCase();
    const qty = Math.round(clampNum(body.qty, 1, 100_000));
    if (!sku || qty <= 0) {
      res.status(400).json({ error: 'Vui lòng chọn sản phẩm và số lượng điều chuyển hợp lệ.' });
      return;
    }
    if (!destWh || destWh.id === srcWh.id) {
      res.status(400).json({ error: 'Vui lòng chọn Kho / Chi nhánh đích khác với kho xuất.' });
      return;
    }

    const refLot = (state.stockLots || []).find((l) => l.sku === sku);
    const transfers = state.warehouseTransfers || [];
    const code = `CK-CH-${String(transfers.length + 1).padStart(3, '0')}`;
    const transfer: ErpWarehouseTransfer = {
      id: uid('wt'),
      code,
      direction: 'internal_transfer',
      sourceDocType: 'replenishment',
      sourceDocId: uid('repl'),
      sourceDocCode: `BO-SUNG-${destWh.code}`,
      partnerName: destWh.name,
      warehouseId: srcWh.id,
      warehouseName: srcWh.name,
      destWarehouseId: destWh.id,
      destWarehouseName: destWh.name,
      status: 'pending',
      scheduledDate: todayStr(),
      lines: [
        {
          id: uid('wtl'),
          sku,
          productName: clampStr(body.productName, 140) || refLot?.productName || sku,
          unit: clampStr(body.unit, 20) || refLot?.unit || 'đơn vị',
          demandQty: qty,
          doneQty: 0,
          unitCostVnd: refLot?.unitCostVnd || 0,
          lotNumber: refLot?.lotNumber,
          expiryDate: refLot?.expiryDate,
        },
      ],
      note: clampStr(body.note, 260) || `Điều chuyển bổ sung từ ${srcWh.name} sang ${destWh.name}`,
      createdAt: new Date().toISOString(),
    };

    state.warehouseTransfers = [transfer, ...transfers].slice(0, 300);
    appendLog(
      state,
      'warehouse_wms',
      code,
      session.payload.fullName || 'Quản lý Kho',
      `Tạo lệnh điều chuyển nội bộ ${code}: ${qty} ${transfer.lines[0].unit} ${sku} → ${destWh.name}.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, transfer, state });
  });

  app.patch('/api/erp/wms/transfers/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const transfers = state.warehouseTransfers || [];
    const transfer = transfers.find((t) => t.id === req.params.id);
    if (!transfer) {
      res.status(404).json({ error: 'Không tìm thấy phiếu nhập/xuất kho.' });
      return;
    }
    const body = req.body ?? {};
    if (body.scheduledDate !== undefined) {
      transfer.scheduledDate = clampStr(body.scheduledDate, 20) || transfer.scheduledDate;
    }
    if (body.priority === 'normal' || body.priority === 'urgent') {
      transfer.priority = body.priority;
    }
    if (body.carrierName !== undefined) {
      transfer.carrierName = clampStr(body.carrierName, 100);
    }
    if (body.driverName !== undefined) {
      transfer.driverName = clampStr(body.driverName, 80);
    }
    if (body.driverPhone !== undefined) {
      transfer.driverPhone = clampStr(body.driverPhone, 30);
    }
    if (body.vehiclePlate !== undefined) {
      transfer.vehiclePlate = clampStr(body.vehiclePlate, 30).toUpperCase();
    }
    if (body.expectedDeliveryAddress !== undefined) {
      transfer.expectedDeliveryAddress = clampStr(body.expectedDeliveryAddress, 220);
    }
    if (body.note !== undefined) {
      transfer.note = clampStr(body.note, 320);
    }
    if (transfer.status === 'pending' && Array.isArray(body.lines)) {
      for (const line of transfer.lines) {
        const ov = (body.lines as Record<string, unknown>[]).find((o) => String(o.id || '') === line.id);
        if (!ov) continue;
        if (ov.doneQty !== undefined) line.doneQty = Math.round(clampNum(ov.doneQty, 0, 1_000_000));
        if (ov.lotNumber !== undefined) line.lotNumber = clampStr(ov.lotNumber, 40).toUpperCase();
        if (ov.mfgDate !== undefined) line.mfgDate = clampStr(ov.mfgDate, 20);
        if (ov.expiryDate !== undefined) line.expiryDate = clampStr(ov.expiryDate, 20);
        if (ov.binCode !== undefined) line.binCode = clampStr(ov.binCode, 30).toUpperCase();
      }
    }
    appendLog(
      state,
      'warehouse_wms',
      transfer.code,
      session.payload.fullName || 'Thủ kho NEXO',
      `Cập nhật thông tin phiếu kho ${transfer.code}${transfer.carrierName ? ` · Vận chuyển: ${transfer.carrierName}` : ''}.`
    );
    saveFullState(state);
    res.json({ ok: true, transfer, state });
  });

  app.post('/api/erp/wms/transfers/:id/validate', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const transfers = state.warehouseTransfers || [];
    const transfer = transfers.find((t) => t.id === req.params.id);
    if (!transfer) {
      res.status(404).json({ error: 'Không tìm thấy phiếu nhập/xuất kho.' });
      return;
    }
    if (transfer.status === 'done') {
      res.status(400).json({ error: 'Phiếu kho này đã được xác nhận hoàn tất.' });
      return;
    }
    if (transfer.status === 'cancelled') {
      res.status(400).json({ error: 'Phiếu kho này đã bị hủy, không thể xác nhận.' });
      return;
    }

    const today = todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({
        error: `Kỳ kế toán ${today.slice(0, 7)} đã KHÓA SỔ. Không thể xác nhận xuất/nhập kho trong kỳ đã khóa.`,
      });
      return;
    }

    const actor = session.payload.fullName || 'Thủ kho NEXO';
    const overrides = Array.isArray(req.body?.lines) ? (req.body.lines as Record<string, unknown>[]) : [];
    const allowOverReceive = req.body?.allowOverReceive === true;
    const createBackorder = req.body?.createBackorder === true;

    // 1. Parse requested actual quantities (STRICT: respect explicit doneQty === 0; do NOT silently reset 0 back to demandQty!)
    const plannedLines = transfer.lines.map((line) => {
      const ov = overrides.find((o) => String(o.id || '') === line.id);
      let doneQty: number;
      if (ov && ov.doneQty !== undefined && ov.doneQty !== null && ov.doneQty !== '') {
        doneQty = Math.round(clampNum(ov.doneQty, 0, 1_000_000));
      } else if (line.doneQty > 0) {
        doneQty = line.doneQty;
      } else {
        doneQty = line.demandQty;
      }
      return {
        line,
        doneQty,
        lotNumber: ov?.lotNumber ? clampStr(ov.lotNumber, 40).toUpperCase() : line.lotNumber,
        mfgDate: ov?.mfgDate ? clampStr(ov.mfgDate, 20) : line.mfgDate,
        expiryDate: ov?.expiryDate ? clampStr(ov.expiryDate, 20) : line.expiryDate,
        binCode: ov?.binCode ? clampStr(ov.binCode, 30).toUpperCase() : line.binCode,
      };
    });

    const totalActualQty = plannedLines.reduce((s, p) => s + p.doneQty, 0);
    if (totalActualQty <= 0) {
      res.status(400).json({
        error: 'Tổng số lượng thực nhập/thực xuất phải lớn hơn 0. Vui lòng kiểm tra lại số lượng từng dòng.',
      });
      return;
    }

    // 2. Quantity bounds check BEFORE mutating inventory
    for (const p of plannedLines) {
      if (transfer.direction !== 'inbound_po' && p.doneQty > p.line.demandQty) {
        res.status(400).json({
          error: `SL thực xuất của ${p.line.sku} (${p.doneQty}) vượt quá SL yêu cầu trên đơn (${p.line.demandQty}). Vui lòng điều chỉnh trước khi xuất kho.`,
        });
        return;
      }
      if (transfer.direction === 'inbound_po' && !allowOverReceive && p.doneQty > p.line.demandQty) {
        res.status(400).json({
          error: `SL thực nhập của ${p.line.sku} (${p.doneQty}) vượt quá SL đặt mua PO (${p.line.demandQty}). Nếu NCC giao thừa, hãy điều chỉnh đúng SL hoặc bật tùy chọn cho phép nhập vượt PO.`,
        });
        return;
      }
    }

    // 3. PRE-SHIPMENT STOCK AVAILABILITY CHECK (Atomic — block before deducting ANY lot if stock is insufficient!)
    if (transfer.direction === 'outbound_so' || transfer.direction === 'internal_transfer') {
      const needBySku = new Map<string, { sku: string; productName: string; unit: string; needQty: number }>();
      for (const p of plannedLines) {
        if (p.doneQty <= 0) continue;
        const k = p.line.sku.toUpperCase();
        const prev = needBySku.get(k) || {
          sku: p.line.sku,
          productName: p.line.productName,
          unit: p.line.unit,
          needQty: 0,
        };
        prev.needQty += p.doneQty;
        needBySku.set(k, prev);
      }

      const shortages: string[] = [];
      for (const reqItem of needBySku.values()) {
        const avail = getAvailableValidStockBySku(state, reqItem.sku, transfer.warehouseId);
        if (avail.totalAllQty + 0.0001 < reqItem.needQty) {
          shortages.push(
            `${reqItem.sku}: cần xuất ${reqItem.needQty} ${reqItem.unit}, tồn khả dụng còn hạn chỉ còn ${avail.totalAllQty} ${reqItem.unit} (tại kho ${transfer.warehouseName}: ${avail.inWarehouseQty})`
          );
        }
      }
      if (shortages.length > 0) {
        res.status(400).json({
          error: `Không đủ tồn kho khả dụng để xuất kho. Vui lòng hạ SL thực xuất khớp tồn thực tế hoặc nhập thêm hàng trước:\n• ${shortages.join('\n• ')}`,
        });
        return;
      }
    }

    // Commit validated line values onto transfer
    for (const p of plannedLines) {
      p.line.doneQty = p.doneQty;
      if (p.lotNumber) p.line.lotNumber = p.lotNumber;
      if (p.mfgDate) p.line.mfgDate = p.mfgDate;
      if (p.expiryDate) p.line.expiryDate = p.expiryDate;
      if (p.binCode) p.line.binCode = p.binCode;
    }

    const backorderLines: ErpWarehouseTransferLine[] = [];
    for (const p of plannedLines) {
      const remain = Math.max(0, p.line.demandQty - p.doneQty);
      if (remain > 0) {
        backorderLines.push({
          id: uid('wtl'),
          sku: p.line.sku,
          productName: p.line.productName,
          unit: p.line.unit,
          demandQty: remain,
          doneQty: 0,
          unitCostVnd: p.line.unitCostVnd,
          lotNumber: transfer.direction === 'inbound_po' ? undefined : p.line.lotNumber,
          expiryDate: transfer.direction === 'inbound_po' ? undefined : p.line.expiryDate,
          binCode: p.line.binCode,
        });
      }
    }

    let backorderCode = '';

    if (transfer.direction === 'inbound_po') {
      const lots = state.stockLots || [];
      const moves = state.stockMoves || [];
      const catalog = state.productCatalog || [];
      let batchSubtotalVnd = 0;

      for (const line of transfer.lines) {
        if (line.doneQty <= 0) continue;
        const catProd = catalog.find((c) => c.sku.toUpperCase() === line.sku.toUpperCase());
        const lotCat: ErpStockLot['category'] =
          catProd && catProd.category !== 'service_fee' ? catProd.category : 'fmcg_dry';
        const lotNo = line.lotNumber || `LOT-${line.sku.slice(0, 6)}-${today.slice(5, 10).replace('-', '')}`;
        const mfg = line.mfgDate || today;
        const exp = line.expiryDate || daysOffset(catProd?.shelfLifeDays || 240);
        const existingLot = lots.find(
          (l) => l.sku === line.sku && l.warehouseId === transfer.warehouseId && l.lotNumber === lotNo
        );
        if (existingLot) {
          existingLot.qtyOnHand = Math.round((existingLot.qtyOnHand + line.doneQty) * 1000) / 1000;
          existingLot.updatedAt = new Date().toISOString();
        } else {
          lots.unshift({
            id: uid('lot'),
            sku: line.sku,
            productName: line.productName,
            category: lotCat,
            unit: line.unit,
            warehouseId: transfer.warehouseId,
            warehouseName: transfer.warehouseName,
            lotNumber: lotNo,
            mfgDate: mfg,
            expiryDate: exp,
            nearExpiryDays: 30,
            openingQty: 0,
            qtyOnHand: line.doneQty,
            unitCostVnd: line.unitCostVnd,
            minStockQty: catProd?.minStockQty ?? 20,
            sourceRef: transfer.sourceDocCode,
            updatedAt: new Date().toISOString(),
          });
        }
        const lineCost = Math.round(line.doneQty * line.unitCostVnd);
        batchSubtotalVnd += lineCost;
        moves.unshift({
          id: uid('sm'),
          code: `SM-${new Date().getFullYear()}-${String(moves.length + 1).padStart(4, '0')}`,
          date: today,
          type: 'in_po',
          warehouseId: transfer.warehouseId,
          warehouseName: transfer.warehouseName,
          sku: line.sku,
          productName: line.productName,
          unit: line.unit,
          lotNumber: lotNo,
          expiryDate: exp,
          qtyIn: line.doneQty,
          qtyOut: 0,
          unitCostVnd: line.unitCostVnd,
          totalCostVnd: lineCost,
          referenceCode: transfer.sourceDocCode,
          partnerName: transfer.partnerName,
          actorName: actor,
          note: `Nhập kho thực nhận (${line.doneQty}/${line.demandQty} ${line.unit}) theo PO (${transfer.code})`,
          createdAt: new Date().toISOString(),
        });
      }

      state.stockLots = lots.slice(0, 800);
      state.stockMoves = moves.slice(0, 600);

      // Mark transfer done before computing cumulative actual PO valuation
      transfer.status = 'done';
      transfer.validatedAt = new Date().toISOString();
      transfer.validatedBy = actor;

      const linkedRfq = (state.rfqs || []).find(
        (r) => r.code === transfer.sourceDocCode || r.id === transfer.sourceDocId
      );
      const vatPct = Number(linkedRfq?.vatRatePct || 0);
      const batchTaxVnd = Math.round(batchSubtotalVnd * (vatPct / 100));
      const batchTotalVnd = batchSubtotalVnd + batchTaxVnd;

      // Post Inventory Receipt GL (Nợ 156 + Nợ 1331 VAT đầu vào / Có 331) strictly for ACTUAL received value
      if (batchTotalVnd > 0) {
        const jeCode = `BT-NK-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
        transfer.journalCode = jeCode;
        state.journalEntries = [
          {
            id: uid('je'),
            code: jeCode,
            date: today,
            reference: transfer.code,
            source: 'purchase' as const,
            description: `Nhập kho thực nhận ${transfer.sourceDocCode} — ${transfer.partnerName}${batchTaxVnd > 0 ? ` (gồm VAT ${vatPct}%)` : ''}`,
            lines: [
              { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: batchSubtotalVnd, creditVnd: 0 },
              ...(batchTaxVnd > 0
                ? [
                    {
                      accountCode: '1331',
                      accountName: 'Thuế GTGT được khấu trừ',
                      debitVnd: batchTaxVnd,
                      creditVnd: 0,
                      memo: `VAT ${vatPct}% — ${transfer.sourceDocCode}`,
                    },
                  ]
                : []),
              { accountCode: '331', accountName: 'Phải trả cho người bán', debitVnd: 0, creditVnd: batchTotalVnd },
            ],
            totalVnd: batchTotalVnd,
            createdBy: actor,
            createdAt: new Date().toISOString(),
          },
          ...state.journalEntries,
        ].slice(0, 800);

        if (linkedRfq && !linkedRfq.journalCode) {
          linkedRfq.journalCode = jeCode;
        }
      }

      if (linkedRfq) {
        const val = computeActualPurchaseValuation(state, linkedRfq);
        linkedRfq.receivedQty = val.receivedQty;
        linkedRfq.actualReceivedSubtotalVnd = val.actualSubtotalVnd;
        linkedRfq.actualReceivedTaxVnd = val.actualTaxVnd;
        linkedRfq.actualReceivedTotalVnd = val.actualTotalVnd;

        const orderedTotal = linkedRfq.totalVnd || linkedRfq.poQty * linkedRfq.poUnitPriceVnd;
        const termStr = String(linkedRfq.paymentTerms || '').toLowerCase();
        const dueDays =
          termStr.includes('immediate') || termStr.includes('ngay')
            ? 0
            : termStr.includes('7')
              ? 7
              : termStr.includes('30')
                ? 30
                : 15;

        const debt = reconcileOrderDebtAndDeposits(state, {
          docType: 'po',
          rfq: linkedRfq,
          actualTotalVnd: val.actualTotalVnd,
          orderedTotalVnd: orderedTotal,
          partnerName: transfer.partnerName,
          partnerChannel: 'Nhà cung cấp',
          dueDate: daysOffset(dueDays),
          today,
        });

        if (debt && debt.remainingAmountVnd <= 0 && val.receivedQty >= val.orderedQty) {
          linkedRfq.status = 'matched_paid';
        } else {
          linkedRfq.status = 'received';
        }
      } else if (batchTotalVnd > 0) {
        // Standalone inbound without linked RFQ record
        const existingAp = (state.debtEntries || []).find(
          (d) => d.type === 'payable' && d.sourceDocCode === transfer.sourceDocCode
        );
        if (existingAp) {
          existingAp.totalAmountVnd += batchTotalVnd;
          existingAp.remainingAmountVnd = Math.max(0, existingAp.totalAmountVnd - existingAp.paidAmountVnd);
        } else {
          const apCode = `AP-${new Date().getFullYear()}-${String((state.debtEntries || []).filter((d) => d.type === 'payable').length + 1).padStart(3, '0')}`;
          state.debtEntries = [
            {
              id: uid('ap'),
              code: apCode,
              type: 'payable' as const,
              accountCode: '331' as const,
              partnerName: transfer.partnerName,
              partnerChannel: 'Nhà cung cấp',
              sourceDocCode: transfer.sourceDocCode,
              sourceModule: 'procurement_rfq' as const,
              issueDate: today,
              dueDate: daysOffset(15),
              totalAmountVnd: batchTotalVnd,
              paidAmountVnd: 0,
              remainingAmountVnd: batchTotalVnd,
              status: 'open' as const,
              payments: [],
              createdAt: new Date().toISOString(),
            },
            ...(state.debtEntries || []),
          ].slice(0, 400);
        }
      }

      if (createBackorder && backorderLines.length > 0) {
        backorderCode = `BO-NK-${String(transfers.length + 1).padStart(3, '0')}`;
        const backorderTr: ErpWarehouseTransfer = {
          id: uid('wt'),
          code: backorderCode,
          direction: 'inbound_po',
          sourceDocType: 'po',
          sourceDocId: transfer.sourceDocId,
          sourceDocCode: transfer.sourceDocCode,
          partnerName: transfer.partnerName,
          warehouseId: transfer.warehouseId,
          warehouseName: transfer.warehouseName,
          status: 'pending',
          scheduledDate: daysOffset(3),
          priority: 'normal',
          lines: backorderLines,
          note: `Phiếu chờ nhập bổ sung (Backorder) phần NCC giao thiếu từ ${transfer.code}`,
          createdAt: new Date().toISOString(),
        };
        state.warehouseTransfers = [backorderTr, ...(state.warehouseTransfers || [])].slice(0, 300);
        if (linkedRfq) linkedRfq.warehouseTransferCode = backorderCode;
      }
    } else if (transfer.direction === 'outbound_so') {
      const linkedSo = (state.salesOrders || []).find(
        (s) => s.code === transfer.sourceDocCode || s.id === transfer.sourceDocId
      );
      const prevValuation = linkedSo ? computeActualSalesValuation(state, linkedSo) : null;
      const prevRecognizedTotal = linkedSo?.actualDeliveredTotalVnd || prevValuation?.actualTotalVnd || 0;

      let totalCogsVnd = 0;
      for (const line of transfer.lines) {
        if (line.doneQty <= 0) continue;
        const resFefo = deductStockFefo(state, {
          sku: line.sku,
          warehouseId: transfer.warehouseId,
          qtyToDeduct: line.doneQty,
          moveType: 'out_so',
          referenceCode: transfer.sourceDocCode,
          partnerName: transfer.partnerName,
          actorName: actor,
          note: `Xuất kho thực giao (${line.doneQty}/${line.demandQty} ${line.unit}) theo SO (${transfer.code}) FEFO`,
        });
        line.doneQty = resFefo.totalDeducted;
        if (resFefo.deductedLots[0]) {
          line.lotNumber = resFefo.deductedLots[0].lot.lotNumber;
          line.expiryDate = resFefo.deductedLots[0].lot.expiryDate;
        }
        totalCogsVnd += resFefo.totalCogsVnd;
      }

      // Mark transfer done before computing cumulative actual SO valuation
      transfer.status = 'done';
      transfer.validatedAt = new Date().toISOString();
      transfer.validatedBy = actor;

      // Auto-post COGS Journal (Nợ 632 / Có 156) for exact FEFO deducted cost
      let cogsCode = '';
      if (totalCogsVnd > 0) {
        cogsCode = `BT-GV-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
        transfer.journalCode = cogsCode;
        state.journalEntries = [
          {
            id: uid('je'),
            code: cogsCode,
            date: today,
            reference: transfer.code,
            source: 'sales' as const,
            description: `Xuất kho ghi nhận Giá vốn (FEFO) ${transfer.sourceDocCode} — ${transfer.partnerName}`,
            lines: [
              { accountCode: '632', accountName: 'Giá vốn hàng bán', debitVnd: totalCogsVnd, creditVnd: 0 },
              { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: totalCogsVnd },
            ],
            totalVnd: totalCogsVnd,
            createdBy: actor,
            createdAt: new Date().toISOString(),
          },
          ...state.journalEntries,
        ].slice(0, 800);
      }

      // Recognize incremental ACTUAL-SHIPPED Revenue GL (Nợ 131 / Có 511 + Có 3331) & reconcile AR 131 + Deposits!
      if (linkedSo) {
        const newVal = computeActualSalesValuation(state, linkedSo);
        const deltaTotal = Math.max(0, newVal.actualTotalVnd - prevRecognizedTotal);
        if (deltaTotal > 0) {
          const vatPct = Number(linkedSo.vatRatePct || 0);
          const deltaNet =
            vatPct > 0 ? Math.round(deltaTotal / (1 + vatPct / 100)) : deltaTotal;
          const deltaTax = Math.max(0, deltaTotal - deltaNet);
          const revJeCode = `BT-SO-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
          linkedSo.revenueJournalCode = revJeCode;
          state.journalEntries = [
            {
              id: uid('je'),
              code: revJeCode,
              date: today,
              reference: linkedSo.code,
              source: 'sales' as const,
              description: `Ghi nhận Doanh thu thực xuất ${linkedSo.code} (${transfer.code}) — ${linkedSo.customerName}`,
              lines: [
                {
                  accountCode: '131',
                  accountName: 'Phải thu của khách hàng',
                  debitVnd: deltaTotal,
                  creditVnd: 0,
                  memo: linkedSo.customerName,
                },
                {
                  accountCode: '511',
                  accountName: 'Doanh thu bán hàng và cung cấp dịch vụ',
                  debitVnd: 0,
                  creditVnd: deltaNet,
                  memo: linkedSo.code,
                },
                ...(deltaTax > 0
                  ? [
                      {
                        accountCode: '3331',
                        accountName: 'Thuế GTGT phải nộp (đầu ra)',
                        debitVnd: 0,
                        creditVnd: deltaTax,
                        memo: `VAT ${vatPct}% — ${linkedSo.code}`,
                      },
                    ]
                  : []),
              ],
              totalVnd: deltaTotal,
              createdBy: actor,
              createdAt: new Date().toISOString(),
            },
            ...state.journalEntries,
          ].slice(0, 800);
        }

        const channelLabel: Record<ErpSalesOrder['channel'], string> = {
          distributor_gt: 'Đại lý / GT',
          supermarket_mt: 'Siêu thị / MT',
          retail_store: 'Chuỗi Cửa hàng',
          fnb_b2b: 'Khách sỉ F&B',
        };

        const debt = reconcileOrderDebtAndDeposits(state, {
          docType: 'so',
          so: linkedSo,
          actualTotalVnd: newVal.actualTotalVnd,
          orderedTotalVnd: linkedSo.totalVnd,
          partnerName: linkedSo.customerName,
          partnerChannel: channelLabel[linkedSo.channel],
          dueDate: linkedSo.dueDate,
          today,
        });

        linkedSo.orderedQtyTotal = newVal.orderedPhysicalQty;
        linkedSo.deliveredQtyTotal = newVal.deliveredPhysicalQty;
        const isFullyDelivered =
          newVal.orderedPhysicalQty > 0 && newVal.deliveredPhysicalQty >= newVal.orderedPhysicalQty;
        linkedSo.deliveryStatus = isFullyDelivered ? 'delivered' : 'partial';
        if (cogsCode) linkedSo.cogsJournalCode = cogsCode;

        if (isFullyDelivered && debt && debt.remainingAmountVnd <= 0) {
          linkedSo.status = 'paid';
        } else if (isFullyDelivered) {
          linkedSo.status = 'delivered';
        } else {
          linkedSo.status = 'confirmed';
        }

        if (createBackorder && backorderLines.length > 0) {
          backorderCode = `BO-XK-${String(transfers.length + 1).padStart(3, '0')}`;
          const backorderTr: ErpWarehouseTransfer = {
            id: uid('wt'),
            code: backorderCode,
            direction: 'outbound_so',
            sourceDocType: 'so',
            sourceDocId: linkedSo.id,
            sourceDocCode: linkedSo.code,
            partnerName: linkedSo.customerName,
            warehouseId: transfer.warehouseId,
            warehouseName: transfer.warehouseName,
            status: 'pending',
            scheduledDate: daysOffset(3),
            priority: 'normal',
            expectedDeliveryAddress: transfer.expectedDeliveryAddress,
            carrierName: transfer.carrierName,
            lines: backorderLines,
            note: `Phiếu chờ xuất bổ sung (Backorder) phần giao thiếu từ ${transfer.code}`,
            createdAt: new Date().toISOString(),
          };
          state.warehouseTransfers = [backorderTr, ...(state.warehouseTransfers || [])].slice(0, 300);
          linkedSo.warehouseTransferCode = backorderCode;
        }
        deps.onSalesOrderChanged?.(linkedSo, actor);
      }
    } else if (transfer.direction === 'internal_transfer' && transfer.destWarehouseId && transfer.destWarehouseName) {
      const lots = state.stockLots || [];
      const moves = state.stockMoves || [];
      for (const line of transfer.lines) {
        if (line.doneQty <= 0) continue;
        const resFefo = deductStockFefo(state, {
          sku: line.sku,
          warehouseId: transfer.warehouseId,
          qtyToDeduct: line.doneQty,
          moveType: 'transfer_out',
          referenceCode: transfer.code,
          partnerName: transfer.destWarehouseName,
          actorName: actor,
          note: `Chuyển kho đi → ${transfer.destWarehouseName}`,
        });
        line.doneQty = resFefo.totalDeducted;

        for (const dl of resFefo.deductedLots) {
          const destLot = lots.find(
            (l) =>
              l.sku === dl.lot.sku &&
              l.warehouseId === transfer.destWarehouseId &&
              l.lotNumber === dl.lot.lotNumber
          );
          if (destLot) {
            destLot.qtyOnHand = Math.round((destLot.qtyOnHand + dl.qty) * 1000) / 1000;
            destLot.updatedAt = new Date().toISOString();
          } else {
            lots.unshift({
              ...dl.lot,
              id: uid('lot'),
              warehouseId: transfer.destWarehouseId,
              warehouseName: transfer.destWarehouseName,
              openingQty: 0,
              qtyOnHand: dl.qty,
              sourceRef: transfer.code,
              updatedAt: new Date().toISOString(),
            });
          }
          moves.unshift({
            id: uid('sm'),
            code: `SM-${new Date().getFullYear()}-${String(moves.length + 1).padStart(4, '0')}`,
            date: today,
            type: 'transfer_in',
            warehouseId: transfer.destWarehouseId,
            warehouseName: transfer.destWarehouseName,
            sku: dl.lot.sku,
            productName: dl.lot.productName,
            unit: dl.lot.unit,
            lotNumber: dl.lot.lotNumber,
            expiryDate: dl.lot.expiryDate,
            qtyIn: dl.qty,
            qtyOut: 0,
            unitCostVnd: dl.lot.unitCostVnd,
            totalCostVnd: Math.round(dl.qty * dl.lot.unitCostVnd),
            referenceCode: transfer.code,
            partnerName: transfer.warehouseName,
            actorName: actor,
            note: `Nhận điều chuyển từ ${transfer.warehouseName}`,
            createdAt: new Date().toISOString(),
          });
        }
      }
      state.stockLots = lots.slice(0, 800);
      state.stockMoves = moves.slice(0, 600);
      transfer.status = 'done';
      transfer.validatedAt = new Date().toISOString();
      transfer.validatedBy = actor;
    }

    appendLog(
      state,
      'warehouse_wms',
      transfer.code,
      actor,
      `Hoàn tất phiếu kho ${transfer.code} (${transfer.sourceDocCode}) theo SL thực hiện (${totalActualQty})${transfer.journalCode ? ` · Bút toán ${transfer.journalCode}` : ''}${backorderCode ? ` · Tách Backorder ${backorderCode}` : ''}.`
    );

    saveFullState(state);
    res.json({ ok: true, transfer, backorderCode: backorderCode || undefined, state });
  });

  // =========================================================================
  // 3. LOT MANAGEMENT, EXPIRY SCRAP & LOW-STOCK AUTO-RFQ
  // =========================================================================
  app.post('/api/erp/wms/lots', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    const lotNumber = clampStr(body.lotNumber, 40).toUpperCase();
    const qtyOnHand = Math.round(clampNum(body.qtyOnHand, 1, 1_000_000));
    if (!sku || !productName || !lotNumber) {
      res.status(400).json({ error: 'Vui lòng nhập Mã SKU, Tên sản phẩm và Số lô (Lot).' });
      return;
    }

    const state = readFullState();
    const wh =
      (state.warehouses || []).find((w) => w.id === String(body.warehouseId || '')) ||
      (state.warehouses || [])[0];
    const validCats: ErpStockLot['category'][] = [
      'fmcg_dry',
      'fmcg_beverage',
      'fnb_fresh',
      'packaging',
      'retail_goods',
    ];
    const category: ErpStockLot['category'] = validCats.includes(body.category) ? body.category : 'fmcg_dry';
    const unitCostVnd = Math.round(clampNum(body.unitCostVnd, 0));
    const lot: ErpStockLot = {
      id: uid('lot'),
      sku,
      productName,
      category,
      unit: clampStr(body.unit, 20) || 'thùng',
      warehouseId: wh.id,
      warehouseName: wh.name,
      lotNumber,
      mfgDate: clampStr(body.mfgDate, 20) || todayStr(),
      expiryDate: clampStr(body.expiryDate, 20) || daysOffset(180),
      nearExpiryDays: Math.round(clampNum(body.nearExpiryDays, 3, 180)) || 30,
      openingQty: 0,
      qtyOnHand,
      unitCostVnd,
      minStockQty: Math.round(clampNum(body.minStockQty, 0, 100_000)) || 20,
      sourceRef: clampStr(body.sourceRef, 40) || 'NHAP-LE',
      updatedAt: new Date().toISOString(),
    };
    state.stockLots = [lot, ...(state.stockLots || [])].slice(0, 800);
    state.stockMoves = [
      {
        id: uid('sm'),
        code: `SM-${new Date().getFullYear()}-${String((state.stockMoves || []).length + 1).padStart(4, '0')}`,
        date: todayStr(),
        type: 'adjustment' as const,
        warehouseId: wh.id,
        warehouseName: wh.name,
        sku: lot.sku,
        productName: lot.productName,
        unit: lot.unit,
        lotNumber: lot.lotNumber,
        expiryDate: lot.expiryDate,
        qtyIn: qtyOnHand,
        qtyOut: 0,
        unitCostVnd,
        totalCostVnd: qtyOnHand * unitCostVnd,
        referenceCode: lot.sourceRef,
        partnerName: 'Nhập tồn / Khai báo lô mới',
        actorName: session.payload.fullName || 'Thủ kho',
        note: `Khai báo lô ${lot.lotNumber} (HSD: ${lot.expiryDate})`,
        createdAt: new Date().toISOString(),
      },
      ...(state.stockMoves || []),
    ].slice(0, 600);

    saveFullState(state);
    res.status(201).json({ ok: true, lot, state });
  });

  app.post('/api/erp/wms/lots/:id/scrap', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readFullState();
    const lot = (state.stockLots || []).find((l) => l.id === req.params.id);
    if (!lot) {
      res.status(404).json({ error: 'Không tìm thấy lô hàng cần xuất hủy.' });
      return;
    }
    if (lot.qtyOnHand <= 0) {
      res.status(400).json({ error: 'Lô hàng này đã hết số lượng tồn.' });
      return;
    }
    const actor = session.payload.fullName || 'Quản lý Kho';
    const qtyScrapped = lot.qtyOnHand;
    const lossVnd = Math.round(qtyScrapped * lot.unitCostVnd);
    const reason = clampStr(req.body?.reason, 200) || `Xuất hủy lô hết hạn sử dụng (${lot.expiryDate})`;

    lot.qtyOnHand = 0;
    lot.updatedAt = new Date().toISOString();

    const moveCode = `HUY-${new Date().getFullYear()}-${String((state.stockMoves || []).length + 1).padStart(3, '0')}`;
    state.stockMoves = [
      {
        id: uid('sm'),
        code: moveCode,
        date: todayStr(),
        type: 'scrap_expiry' as const,
        warehouseId: lot.warehouseId,
        warehouseName: lot.warehouseName,
        sku: lot.sku,
        productName: lot.productName,
        unit: lot.unit,
        lotNumber: lot.lotNumber,
        expiryDate: lot.expiryDate,
        qtyIn: 0,
        qtyOut: qtyScrapped,
        unitCostVnd: lot.unitCostVnd,
        totalCostVnd: lossVnd,
        referenceCode: moveCode,
        partnerName: 'Biên bản Hủy hàng hết hạn',
        actorName: actor,
        note: reason,
        createdAt: new Date().toISOString(),
      },
      ...(state.stockMoves || []),
    ].slice(0, 600);

    if (lossVnd > 0) {
      const jeCode = `BT-HUY-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      state.journalEntries = [
        {
          id: uid('je'),
          code: jeCode,
          date: todayStr(),
          reference: moveCode,
          source: 'manual' as const,
          description: `Hạch toán xuất hủy hàng hết hạn ${lot.sku} (${lot.lotNumber}) — ${qtyScrapped} ${lot.unit}`,
          lines: [
            {
              accountCode: '811',
              accountName: 'Chi phí khác (Hủy hàng hết hạn / hao hụt)',
              debitVnd: lossVnd,
              creditVnd: 0,
            },
            { accountCode: '156', accountName: 'Hàng hóa tồn kho', debitVnd: 0, creditVnd: lossVnd },
          ],
          totalVnd: lossVnd,
          createdBy: actor,
          createdAt: new Date().toISOString(),
        },
        ...state.journalEntries,
      ].slice(0, 500);
    }

    appendLog(
      state,
      'warehouse_wms',
      moveCode,
      actor,
      `Xuất hủy ${qtyScrapped} ${lot.unit} ${lot.productName} (Lô ${lot.lotNumber}) — hạch toán hao hụt ${lossVnd.toLocaleString('vi-VN')} đ.`
    );
    saveFullState(state);
    res.json({ ok: true, lot, state });
  });

  app.post('/api/erp/wms/reorder-rfq', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const sku = clampStr(body.sku, 40).toUpperCase();
    const productName = clampStr(body.productName, 140);
    const qty = Math.round(clampNum(body.qty, 1, 100_000));
    const unit = clampStr(body.unit, 20) || 'thùng';
    const estPrice = Math.round(clampNum(body.unitCostVnd, 1000));
    if (!sku || !productName) {
      res.status(400).json({ error: 'Thiếu thông tin sản phẩm cần đặt bổ sung.' });
      return;
    }

    const state = readFullState();
    const rfqCode = `RFQ-${new Date().getFullYear()}-${String(state.rfqs.length + 1).padStart(3, '0')}`;
    const newRfq: ErpRfqRecord = {
      id: uid('rfq'),
      code: rfqCode,
      itemName: productName,
      sku,
      requestedQty: qty,
      unit,
      status: 'comparing',
      quotes: [
        {
          id: uid('q'),
          vendorName: 'NCC Chuỗi Cung Ứng Chính',
          unitPriceVnd: estPrice,
          leadTimeDays: 3,
          paymentTerms: 'Công nợ 15 ngày',
          selected: false,
        },
      ],
      poQty: qty,
      poUnitPriceVnd: estPrice,
      receivedQty: 0,
      vendorBillQty: 0,
      vendorBillAmountVnd: 0,
      threeWayStatus: 'pending',
      createdAt: new Date().toISOString(),
    };
    state.rfqs = [newRfq, ...state.rfqs].slice(0, 300);
    appendLog(
      state,
      'procurement_rfq',
      rfqCode,
      session.payload.fullName || 'Thủ kho',
      `Đề xuất đặt hàng bổ sung tồn kho thấp: ${qty} ${unit} ${productName} (${sku}) → ${rfqCode}.`
    );
    saveFullState(state);
    res.status(201).json({ ok: true, rfq: newRfq, state });
  });

  // =========================================================================
  // 4. ACCOUNTING AR (TK 131) & AP (TK 331) SETTLEMENT ENDPOINT
  // =========================================================================
  app.post('/api/erp/debts/:id/pay', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    const debts = state.debtEntries || [];
    const debt = debts.find((d) => d.id === req.params.id);
    if (!debt) {
      res.status(404).json({ error: 'Không tìm thấy khoản công nợ.' });
      return;
    }
    if (debt.remainingAmountVnd <= 0) {
      res.status(400).json({ error: 'Khoản công nợ này đã thanh toán hoàn tất.' });
      return;
    }

    const rawAmount = Math.round(clampNum(req.body?.amountVnd, 0));
    const payAmount = rawAmount > 0 ? Math.min(rawAmount, debt.remainingAmountVnd) : debt.remainingAmountVnd;
    const method: 'cash' | 'bank' = req.body?.method === 'cash' ? 'cash' : 'bank';
    const cashAcc = method === 'cash' ? '111' : '112';
    const cashAccName = method === 'cash' ? 'Tiền mặt tại quỹ' : 'Tiền gửi ngân hàng';
    const actor = session.payload.fullName || 'Kế toán Công nợ';
    const note = clampStr(req.body?.note, 200);
    const today = clampStr(req.body?.paymentDate, 10) || todayStr();
    if (isAccountingPeriodLocked(state, today)) {
      res.status(423).json({
        error: `Kỳ kế toán ${today.slice(0, 7)} đã KHÓA SỔ. Không thể hạch toán thanh toán công nợ vào kỳ đã khóa.`,
      });
      return;
    }

    const jePrefix = debt.type === 'receivable' ? 'BT-AR' : 'BT-AP';
    const jeCode = `${jePrefix}-${String(state.journalEntries.length + 1).padStart(4, '0')}`;

    const je: ErpJournalEntry = {
      id: uid('je'),
      code: jeCode,
      date: today,
      reference: debt.code,
      source: debt.type === 'receivable' ? 'sales' : 'purchase',
      description:
        debt.type === 'receivable'
          ? `Thu tiền công nợ phải thu ${debt.code} (${debt.sourceDocCode}) — ${debt.partnerName}`
          : `Chi trả công nợ nhà cung cấp ${debt.code} (${debt.sourceDocCode}) — ${debt.partnerName}`,
      lines:
        debt.type === 'receivable'
          ? [
              { accountCode: cashAcc, accountName: cashAccName, debitVnd: payAmount, creditVnd: 0 },
              { accountCode: '131', accountName: 'Phải thu của khách hàng', debitVnd: 0, creditVnd: payAmount },
            ]
          : [
              { accountCode: '331', accountName: 'Phải trả cho người bán', debitVnd: payAmount, creditVnd: 0 },
              { accountCode: cashAcc, accountName: cashAccName, debitVnd: 0, creditVnd: payAmount },
            ],
      totalVnd: payAmount,
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [je, ...state.journalEntries].slice(0, 500);

    debt.paidAmountVnd += payAmount;
    debt.remainingAmountVnd = Math.max(0, debt.totalAmountVnd - debt.paidAmountVnd);
    debt.status = debt.remainingAmountVnd === 0 ? 'paid' : 'partial';
    debt.payments.unshift({
      id: uid('pay'),
      date: today,
      amountVnd: payAmount,
      method,
      journalCode: jeCode,
      actor,
      note: note || (debt.type === 'receivable' ? 'Thu hồi công nợ' : 'Thanh toán công nợ NCC'),
    });

    // Propagate payment status back to linked SO or PO
    if (debt.type === 'receivable') {
      const linkedSo = (state.salesOrders || []).find((s) => s.code === debt.sourceDocCode);
      if (linkedSo) {
        linkedSo.paymentStatus = debt.remainingAmountVnd === 0 ? 'paid' : 'partial';
        if (debt.remainingAmountVnd === 0 && linkedSo.deliveryStatus === 'delivered') {
          linkedSo.status = 'paid';
        }
      }
    } else {
      const linkedRfq = (state.rfqs || []).find((r) => r.code === debt.sourceDocCode);
      if (linkedRfq && debt.remainingAmountVnd === 0) {
        const orderedQty =
          Array.isArray(linkedRfq.lines) && linkedRfq.lines.length > 0
            ? linkedRfq.lines.reduce((s, l) => s + (l.qty || 0), 0)
            : linkedRfq.poQty || linkedRfq.requestedQty || 0;
        if (linkedRfq.receivedQty >= orderedQty) {
          linkedRfq.status = 'matched_paid';
        }
      }
    }

    // Auto-record movement in HQ Cash Vault (111) or Bank Account (112)
    recordCashMovementFromExternal(state, {
      preferredVaultId: method === 'cash' ? 'vault_hq' : 'vault_bank_hq',
      paymentMethod: method,
      direction: debt.type === 'receivable' ? 'in' : 'out',
      category: debt.type === 'receivable' ? 'receipt_ar' : 'payment_ap',
      amountVnd: payAmount,
      counterpartyName: debt.partnerName,
      linkedDebtCode: debt.code,
      linkedDocCode: debt.sourceDocCode,
      journalCode: jeCode,
      description:
        debt.type === 'receivable'
          ? `Thu công nợ phải thu ${debt.code} (${debt.sourceDocCode})`
          : `Chi trả công nợ NCC ${debt.code} (${debt.sourceDocCode})`,
      actorName: actor,
    });

    appendLog(
      state,
      'accounting_gl',
      debt.code,
      actor,
      `${debt.type === 'receivable' ? 'Thu công nợ' : 'Chi trả NCC'} ${payAmount.toLocaleString('vi-VN')} đ cho ${debt.partnerName} (${jeCode}).`
    );

    saveFullState(state);
    if (debt.type === 'receivable') {
      const syncedSo = (state.salesOrders || []).find((s) => s.code === debt.sourceDocCode);
      if (syncedSo) {
        deps.onSalesOrderChanged?.(syncedSo, actor);
      }
    }
    res.json({ ok: true, debt, state });
  });


  const VALID_WH_TYPES: Array<ErpWarehouseLocation['type']> = [
    'central_dc',
    'retail_store',
    'fnb_outlet',
    'cold_storage',
    'branch',
    'transit_hub',
  ];

  app.post('/api/erp/wms/warehouses', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    if (!requireErpSetupPermission(req, res, () => session, state, 'edit_config')) {
      return;
    }

    const name = clampStr(body.name, 140);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập Tên Kho / Cửa hàng / Chi nhánh.' });
      return;
    }

    const rawCode = clampStr(body.code, 28)
      .toUpperCase()
      .replace(/[^A-Z0-9_-]+/g, '-');
    const code = rawCode || `KHO-${String((state.warehouses || []).length + 1).padStart(2, '0')}`;
    if ((state.warehouses || []).some((w) => w.code.toUpperCase() === code.toUpperCase())) {
      res.status(400).json({ error: `Mã kho / chi nhánh "${code}" đã tồn tại. Vui lòng chọn mã khác.` });
      return;
    }

    const type: ErpWarehouseLocation['type'] = VALID_WH_TYPES.includes(body.type)
      ? body.type
      : 'branch';
    const inboundSteps: 1 | 2 | 3 =
      body.inboundSteps === 3 ? 3 : body.inboundSteps === 2 ? 2 : 1;
    const outboundSteps: 1 | 2 | 3 =
      body.outboundSteps === 3 ? 3 : body.outboundSteps === 2 ? 2 : 1;
    const resupplyMode: ErpWarehouseLocation['resupplyMode'] =
      body.resupplyMode === 'buy' ||
      body.resupplyMode === 'resupply_from_warehouse' ||
      body.resupplyMode === 'manufacture' ||
      body.resupplyMode === 'buy_and_resupply'
        ? body.resupplyMode
        : type === 'central_dc'
          ? 'buy'
          : 'resupply_from_warehouse';

    const resupplyFromWh = (state.warehouses || []).find(
      (w) => w.id === clampStr(body.resupplyFromWarehouseId, 60)
    );
    const defaultWh = (state.warehouses || []).find(
      (w) => w.id === clampStr(body.defaultWarehouseId, 60)
    );
    const validBizLocTypes: NonNullable<ErpWarehouseLocation['businessLocationType']>[] = [
      'headquarters',
      'branch',
      'store',
      'warehouse',
      'business_point',
    ];
    const businessLocationType: ErpWarehouseLocation['businessLocationType'] = validBizLocTypes.includes(
      body.businessLocationType
    )
      ? body.businessLocationType
      : type === 'retail_store' || type === 'fnb_outlet'
        ? 'store'
        : type === 'branch'
          ? 'branch'
          : 'warehouse';
    const nowIso = new Date().toISOString();

    const locations: ErpWarehouseSubLocation[] = [
      { id: uid('loc'), code: `${code}/INPUT`, name: 'Khu vực Tiếp nhận (Input)', usage: 'input', active: true },
      ...(inboundSteps === 3
        ? [{ id: uid('loc'), code: `${code}/QC`, name: 'Khu vực Kiểm định QC', usage: 'qc' as const, active: true }]
        : []),
      { id: uid('loc'), code: `${code}/STOCK`, name: 'Kho Lưu trữ Chính (FEFO Stock)', usage: 'internal', active: true },
      { id: uid('loc'), code: `${code}/OUTPUT`, name: 'Khu vực Soạn & Chờ xuất (Output)', usage: 'output', active: true },
      { id: uid('loc'), code: `${code}/SCRAP`, name: 'Kho Hàng lỗi / Hết hạn (Scrap)', usage: 'scrap', active: true },
    ];

    const created: ErpWarehouseLocation = {
      id: uid('wh'),
      code,
      name,
      type,
      address: clampStr(body.address, 220) || 'Chưa cập nhật địa chỉ',
      city: clampStr(body.city, 80) || undefined,
      legalEntityName: clampStr(body.legalEntityName, 180) || undefined,
      taxCode: clampStr(body.taxCode, 32) || undefined,
      defaultWarehouseId: defaultWh?.id || resupplyFromWh?.id || undefined,
      businessLocationType,
      managerName: clampStr(body.managerName, 80) || session.payload.fullName || 'Quản lý Kho',
      phone: clampStr(body.phone, 32) || undefined,
      active: body.active !== false,
      inboundSteps,
      outboundSteps,
      resupplyMode,
      resupplyFromWarehouseId: resupplyFromWh?.id,
      resupplyFromWarehouseName: resupplyFromWh?.name,
      linkedSalesChannel: clampStr(body.linkedSalesChannel, 48) || undefined,
      allowNegativeStock: Boolean(body.allowNegativeStock),
      locations,
      updatedAt: nowIso,
    };

    state.warehouses = [...(state.warehouses || []), created];

    // Auto-create resupply Stock Route when linked to a parent hub warehouse
    if (resupplyFromWh && (resupplyMode === 'resupply_from_warehouse' || resupplyMode === 'buy_and_resupply')) {
      const route: ErpStockRoute = {
        id: uid('route'),
        code: `LUONG-${resupplyFromWh.code.slice(0, 6)}-${code.slice(0, 6)}`,
        name: `Điều chuyển Bổ sung: ${resupplyFromWh.name} → ${created.name}`,
        routeType: 'wh_to_branch',
        sourceWarehouseId: resupplyFromWh.id,
        sourceLabel: resupplyFromWh.name,
        destWarehouseId: created.id,
        destLabel: created.name,
        steps: inboundSteps,
        triggerMode: 'min_stock_reorder',
        leadTimeDays: 1,
        active: true,
        note: `Tự động tạo luồng cấp hàng cho ${created.name}.`,
        updatedAt: nowIso,
      };
      state.stockRoutes = [route, ...(state.stockRoutes || [])];
    }

    appendLog(
      state,
      'warehouse_wms',
      created.code,
      session.payload.fullName || 'Quản trị Kho',
      `Tạo mới ${type === 'retail_store' ? 'Cửa hàng' : type === 'branch' ? 'Chi nhánh' : 'Kho'} "${created.name}" (Nhập ${inboundSteps} bước · Xuất ${outboundSteps} bước).`
    );
    saveFullState(state);
    res.json({ ok: true, warehouse: created, state });
  });

  app.patch('/api/erp/wms/warehouses/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    if (!requireErpSetupPermission(req, res, () => session, state, 'edit_config')) {
      return;
    }
    const list = state.warehouses || [];
    const target = list.find((w) => w.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy Kho / Cửa hàng / Chi nhánh.' });
      return;
    }

    if (body.name !== undefined && clampStr(body.name, 140)) target.name = clampStr(body.name, 140);
    if (body.type && VALID_WH_TYPES.includes(body.type)) target.type = body.type;
    if (body.address !== undefined) target.address = clampStr(body.address, 220);
    if (body.city !== undefined) target.city = clampStr(body.city, 80) || undefined;
    if (body.legalEntityName !== undefined) target.legalEntityName = clampStr(body.legalEntityName, 180) || undefined;
    if (body.taxCode !== undefined) target.taxCode = clampStr(body.taxCode, 32) || undefined;
    if (body.defaultWarehouseId !== undefined) {
      const defWh = list.find((w) => w.id === clampStr(body.defaultWarehouseId, 60));
      target.defaultWarehouseId = defWh?.id || undefined;
    }
    if (
      body.businessLocationType === 'headquarters' ||
      body.businessLocationType === 'branch' ||
      body.businessLocationType === 'store' ||
      body.businessLocationType === 'warehouse' ||
      body.businessLocationType === 'business_point'
    ) {
      target.businessLocationType = body.businessLocationType;
    }
    if (body.managerName !== undefined) target.managerName = clampStr(body.managerName, 80);
    if (body.phone !== undefined) target.phone = clampStr(body.phone, 32) || undefined;
    if (body.active !== undefined) target.active = Boolean(body.active);
    if (body.inboundSteps === 1 || body.inboundSteps === 2 || body.inboundSteps === 3) {
      target.inboundSteps = body.inboundSteps;
    }
    if (body.outboundSteps === 1 || body.outboundSteps === 2 || body.outboundSteps === 3) {
      target.outboundSteps = body.outboundSteps;
    }
    if (
      body.resupplyMode === 'buy' ||
      body.resupplyMode === 'resupply_from_warehouse' ||
      body.resupplyMode === 'manufacture' ||
      body.resupplyMode === 'buy_and_resupply'
    ) {
      target.resupplyMode = body.resupplyMode;
    }
    if (body.resupplyFromWarehouseId !== undefined) {
      const parentWh = list.find(
        (w) => w.id === clampStr(body.resupplyFromWarehouseId, 60) && w.id !== target.id
      );
      target.resupplyFromWarehouseId = parentWh?.id;
      target.resupplyFromWarehouseName = parentWh?.name;
    }
    if (body.linkedSalesChannel !== undefined) {
      target.linkedSalesChannel = clampStr(body.linkedSalesChannel, 48) || undefined;
    }
    if (body.allowNegativeStock !== undefined) {
      target.allowNegativeStock = Boolean(body.allowNegativeStock);
    }
    if (Array.isArray(body.locations)) {
      target.locations = body.locations
        .map((loc: Record<string, unknown>) => ({
          id: clampStr(loc.id, 48) || uid('loc'),
          code: clampStr(loc.code, 48).toUpperCase(),
          name: clampStr(loc.name, 120),
          usage: (['internal', 'input', 'output', 'qc', 'scrap', 'transit'].includes(String(loc.usage))
            ? String(loc.usage)
            : 'internal') as ErpWarehouseSubLocation['usage'],
          active: loc.active !== false,
        }))
        .filter((l: ErpWarehouseSubLocation) => l.code && l.name);
    }
    target.updatedAt = new Date().toISOString();

    state.warehouses = list;
    appendLog(
      state,
      'warehouse_wms',
      target.code,
      session.payload.fullName || 'Quản trị Kho',
      `Điều chỉnh cấu hình "${target.name}" (Nhập ${target.inboundSteps || 1} bước · Xuất ${target.outboundSteps || 1} bước).`
    );
    saveFullState(state);
    res.json({ ok: true, warehouse: target, state });
  });

  app.delete('/api/erp/wms/warehouses/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    if (!requireErpSetupPermission(req, res, () => session, state, 'delete_config')) {
      return;
    }
    const list = state.warehouses || [];
    const target = list.find((w) => w.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy kho/chi nhánh.' });
      return;
    }
    const activeStock = (state.stockLots || [])
      .filter((l) => l.warehouseId === target.id && l.qtyOnHand > 0)
      .reduce((s, l) => s + l.qtyOnHand, 0);
    if (activeStock > 0) {
      target.active = false;
      target.updatedAt = new Date().toISOString();
      state.warehouses = list;
      appendLog(
        state,
        'warehouse_wms',
        target.code,
        session.payload.fullName || 'Quản trị Kho',
        `Tạm ngưng "${target.name}" (vẫn còn tồn kho ${activeStock} đơn vị nên không xóa cứng).`
      );
      saveFullState(state);
      res.json({ ok: true, archived: true, state });
      return;
    }
    state.warehouses = list.filter((w) => w.id !== target.id);
    state.stockRoutes = (state.stockRoutes || []).filter(
      (r) => r.sourceWarehouseId !== target.id && r.destWarehouseId !== target.id
    );
    appendLog(
      state,
      'warehouse_wms',
      target.code,
      session.payload.fullName || 'Quản trị Kho',
      `Đã xóa kho / chi nhánh "${target.name}".`
    );
    saveFullState(state);
    res.json({ ok: true, deleted: true, state });
  });

  app.post('/api/erp/wms/routes', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    if (!requireErpSetupPermission(req, res, () => session, state, 'edit_config')) {
      return;
    }
    const name = clampStr(body.name, 160);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập Tên luồng kho.' });
      return;
    }
    const validTypes: ErpStockRoute['routeType'][] = [
      'buy_to_wh',
      'wh_to_branch',
      'branch_to_customer',
      'mto_manufacture',
      'return_to_dc',
    ];
    const routeType: ErpStockRoute['routeType'] = validTypes.includes(body.routeType)
      ? body.routeType
      : 'wh_to_branch';
    const srcWh = (state.warehouses || []).find((w) => w.id === clampStr(body.sourceWarehouseId, 60));
    const destWh = (state.warehouses || []).find((w) => w.id === clampStr(body.destWarehouseId, 60));
    const steps: 1 | 2 | 3 = body.steps === 3 ? 3 : body.steps === 2 ? 2 : 1;
    const triggerMode: ErpStockRoute['triggerMode'] =
      body.triggerMode === 'min_stock_reorder' || body.triggerMode === 'on_sales_order'
        ? body.triggerMode
        : 'manual';

    const list = state.stockRoutes || [];
    const code =
      clampStr(body.code, 28).toUpperCase() ||
      `LUONG-${String(list.length + 1).padStart(2, '0')}`;
    const created: ErpStockRoute = {
      id: uid('route'),
      code,
      name,
      routeType,
      sourceWarehouseId: srcWh?.id,
      sourceLabel: srcWh?.name || clampStr(body.sourceLabel, 100) || 'Nhà cung cấp (NCC)',
      destWarehouseId: destWh?.id,
      destLabel: destWh?.name || clampStr(body.destLabel, 100) || 'Khách hàng',
      steps,
      triggerMode,
      leadTimeDays: clampNum(body.leadTimeDays, 0, 90),
      active: body.active !== false,
      note: clampStr(body.note, 240) || undefined,
      updatedAt: new Date().toISOString(),
    };

    state.stockRoutes = [created, ...list];
    appendLog(
      state,
      'warehouse_wms',
      created.code,
      session.payload.fullName || 'Quản trị Kho',
      `Thiết lập luồng kho "${created.name}" (${created.sourceLabel} → ${created.destLabel}, ${steps} bước).`
    );
    saveFullState(state);
    res.json({ ok: true, route: created, state });
  });

  app.patch('/api/erp/wms/routes/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    if (!requireErpSetupPermission(req, res, () => session, state, 'edit_config')) {
      return;
    }
    const list = state.stockRoutes || [];
    const target = list.find((r) => r.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy luồng kho.' });
      return;
    }
    if (body.name !== undefined && clampStr(body.name, 160)) target.name = clampStr(body.name, 160);
    if (body.steps === 1 || body.steps === 2 || body.steps === 3) target.steps = body.steps;
    if (body.triggerMode === 'manual' || body.triggerMode === 'min_stock_reorder' || body.triggerMode === 'on_sales_order') {
      target.triggerMode = body.triggerMode;
    }
    if (body.leadTimeDays !== undefined) target.leadTimeDays = clampNum(body.leadTimeDays, 0, 90);
    if (body.active !== undefined) target.active = Boolean(body.active);
    if (body.note !== undefined) target.note = clampStr(body.note, 240) || undefined;
    target.updatedAt = new Date().toISOString();
    state.stockRoutes = list;
    saveFullState(state);
    res.json({ ok: true, route: target, state });
  });

  app.delete('/api/erp/wms/routes/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readFullState();
    if (!requireErpSetupPermission(req, res, () => session, state, 'delete_config')) {
      return;
    }
    state.stockRoutes = (state.stockRoutes || []).filter((r) => r.id !== req.params.id);
    saveFullState(state);
    res.json({ ok: true, state });
  });

  app.post('/api/erp/wms/routes/:id/execute', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const route = (state.stockRoutes || []).find((r) => r.id === req.params.id);
    if (!route) {
      res.status(404).json({ error: 'Không tìm thấy luồng kho cần chạy.' });
      return;
    }
    if (!route.sourceWarehouseId || !route.destWarehouseId) {
      res.status(400).json({
        error: 'Luồng này không phải luồng chuyển kho nội bộ giữa 2 kho/chi nhánh (vui lòng tạo PO hoặc SO tương ứng).',
      });
      return;
    }
    const sku = clampStr(body.sku, 48);
    const qty = clampNum(body.qty, 1, 100_000);
    if (!sku) {
      res.status(400).json({ error: 'Vui lòng chọn mã sản phẩm (SKU) để chạy luồng chuyển kho.' });
      return;
    }
    const today = todayStr();
    const availLots = (state.stockLots || []).filter(
      (l) =>
        l.warehouseId === route.sourceWarehouseId &&
        l.sku.toUpperCase() === sku.toUpperCase() &&
        l.qtyOnHand > 0 &&
        (!l.expiryDate || l.expiryDate >= today)
    );
    const availQty = availLots.reduce((s, l) => s + l.qtyOnHand, 0);
    if (availQty < qty) {
      res.status(400).json({
        error: `Kho nguồn "${route.sourceLabel}" chỉ còn ${availQty} đơn vị hợp lệ cho ${sku} (yêu cầu chuyển ${qty}).`,
      });
      return;
    }
    const prod =
      (state.productCatalog || []).find((p) => p.sku.toUpperCase() === sku.toUpperCase()) ||
      availLots[0];
    const transfers = state.warehouseTransfers || [];
    const code = `CK-ROUTE-${String(transfers.length + 1).padStart(3, '0')}`;
    const newTransfer: ErpWarehouseTransfer = {
      id: uid('wt'),
      code,
      direction: 'internal_transfer',
      sourceDocType: 'replenishment',
      sourceDocId: route.id,
      sourceDocCode: route.code,
      partnerName: route.destLabel,
      warehouseId: route.sourceWarehouseId,
      warehouseName: route.sourceLabel,
      destWarehouseId: route.destWarehouseId,
      destWarehouseName: route.destLabel,
      status: 'pending',
      scheduledDate: today,
      lines: [
        {
          id: uid('wtl'),
          sku: prod.sku,
          productName: 'name' in prod ? prod.name : prod.productName,
          unit: prod.unit,
          demandQty: qty,
          doneQty: 0,
          unitCostVnd: 'standardCostVnd' in prod ? prod.standardCostVnd : prod.unitCostVnd,
          lotNumber: availLots[0]?.lotNumber,
          expiryDate: availLots[0]?.expiryDate,
        },
      ],
      note: `Tạo tự động từ luồng kho ${route.code} (${route.steps} bước).`,
      createdAt: new Date().toISOString(),
    };
    state.warehouseTransfers = [newTransfer, ...transfers];
    appendLog(
      state,
      'warehouse_wms',
      code,
      session.payload.fullName || 'Điều phối Kho',
      `Kích hoạt luồng ${route.code}: tạo phiếu chuyển kho ${code} (${qty} ${prod.unit} ${sku}) từ ${route.sourceLabel} → ${route.destLabel}.`
    );
    saveFullState(state);
    res.json({ ok: true, transfer: newTransfer, state });
  });
}
