import crypto from 'crypto';
import type express from 'express';
import { hydrateDeliveryOpsState } from './serverErpDeliveryOpsRoutes.js';
import { hydrateHrProfilesState } from './serverErpHrProfileRoutes.js';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.js';
import { hydrateCatalogPricingState } from './serverErpCatalogPricingRoutes.js';
import { createZeroErpSuiteState, hydrateMasterSetupState } from './serverErpMasterSetupRoutes.js';
import { maskStateByRbac, resolveRequestEffectiveRole } from './serverErpRbacDemoRoutes.js';
import { requireErpSetupPermission } from './serverErpRbacHelper.ts';
import type {
  ErpAppraisal,
  ErpBom,
  ErpDepartmentBudget,
  ErpDiscussChannel,
  ErpDiscussMessage,
  ErpEmployeeContract,
  ErpEventRecord,
  ErpFleetLog,
  ErpFleetVehicle,
  ErpGlAccount,
  ErpIndustryPreset,
  ErpJournalEntry,
  ErpJournalLine,
  ErpKnowledgeArticle,
  ErpLeaveRequest,
  ErpLmsCourse,
  ErpManufacturingOrder,
  ErpModulesConfig,
  ErpQcCheck,
  ErpRecruitmentCandidate,
  ErpSalesOrder,
  ErpRentalBooking,
  ErpRestaurantTable,
  ErpRfqRecord,
  ErpSuiteState,
  ErpSurveyRecord,
  ErpTimesheetEntry,
} from '../../src/nexo-erp/types/erpTypes';
import {
  deductFnbIngredientsOnCheckout,
  syncProcurementPoToWmsAndAp,
} from './serverErpSupplyChainRoutes.js';
import { recordCashMovementFromExternal } from './serverErpCashRoutes.js';

interface ErpSessionInfo {
  payload: {
    sub: string;
    role: string;
    fullName?: string;
    email?: string;
    isSuperAdmin?: boolean;
  };
}

export interface ErpRouterDeps {
  erpSuiteStateFile: string;
  erpModulesConfigFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, data: unknown) => void;
  requireMemberSession: (req: express.Request, res: express.Response) => ErpSessionInfo | null;
  requireManagerSession: (req: express.Request, res: express.Response) => ErpSessionInfo | null;
  onSalesOrderChanged?: (so: ErpSalesOrder, actor: string) => void;
}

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

export function getDefaultErpModulesConfig(): ErpModulesConfig {
  return {
    preset: 'all',
    disabledModules: [],
    updatedAt: new Date().toISOString(),
  };
}

export function getDefaultErpSuiteState(): ErpSuiteState {
  return createZeroErpSuiteState();
}

function _legacySeededErpSuiteState(): ErpSuiteState {
  const today = new Date().toISOString().slice(0, 10);
  const ym = today.slice(0, 7);
  const plusDays = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  return {
    boms: [
      {
        id: 'bom_combo_arabica',
        code: 'BOM-CF-001',
        productSku: 'NEXO-ARA-500',
        productName: 'Cà phê Arabica Đặc sản 500g (Đóng gói hoàn chỉnh)',
        laborCostPerUnitVnd: 18000,
        overheadCostPerUnitVnd: 7000,
        materials: [
          {
            id: 'mat_1',
            materialSku: 'NVL-HAT-ARA',
            materialName: 'Hạt nhân Arabica Cầu Đất loại 1',
            qtyPerUnit: 0.62,
            unit: 'kg',
            unitCostVnd: 145000,
          },
          {
            id: 'mat_2',
            materialSku: 'NVL-TUI-500',
            materialName: 'Túi van 1 chiều chống ẩm 500g',
            qtyPerUnit: 1,
            unit: 'túi',
            unitCostVnd: 6500,
          },
          {
            id: 'mat_3',
            materialSku: 'NVL-TEM-QR',
            materialName: 'Tem nhãn thương hiệu & QR truy xuất',
            qtyPerUnit: 1,
            unit: 'tem',
            unitCostVnd: 1800,
          },
        ],
        updatedAt: nowIso,
      },
      {
        id: 'bom_gift_set',
        code: 'BOM-GIFT-002',
        productSku: 'NEXO-GIFT-VIP',
        productName: 'Hộp Quà Doanh Nghiệp Cao Cấp (2 gói + Phin Inox)',
        laborCostPerUnitVnd: 25000,
        overheadCostPerUnitVnd: 12000,
        materials: [
          {
            id: 'mat_4',
            materialSku: 'NEXO-ARA-500',
            materialName: 'Cà phê Arabica 500g',
            qtyPerUnit: 2,
            unit: 'gói',
            unitCostVnd: 123200,
          },
          {
            id: 'mat_5',
            materialSku: 'NVL-PHIN-304',
            materialName: 'Phin pha inox 304 khắc logo',
            qtyPerUnit: 1,
            unit: 'bộ',
            unitCostVnd: 65000,
          },
          {
            id: 'mat_6',
            materialSku: 'NVL-HOP-CUNG',
            materialName: 'Hộp cứng nam châm ép kim + túi giấy',
            qtyPerUnit: 1,
            unit: 'hộp',
            unitCostVnd: 48000,
          },
        ],
        updatedAt: nowIso,
      },
    ],
    manufacturingOrders: [
      {
        id: 'mo_001',
        code: 'LSX-2026-001',
        bomId: 'bom_combo_arabica',
        productName: 'Cà phê Arabica Đặc sản 500g (Đóng gói hoàn chỉnh)',
        productSku: 'NEXO-ARA-500',
        plannedQty: 200,
        producedQty: 200,
        scrapQty: 2,
        status: 'done',
        unitCostVnd: 123200,
        totalCostVnd: 24640000,
        assignee: 'Trần Quốc Bảo (Tổ rang)',
        dueDate: today,
        journalPosted: true,
        createdAt: nowIso,
      },
      {
        id: 'mo_002',
        code: 'LSX-2026-002',
        bomId: 'bom_gift_set',
        productName: 'Hộp Quà Doanh Nghiệp Cao Cấp (2 gói + Phin Inox)',
        productSku: 'NEXO-GIFT-VIP',
        plannedQty: 80,
        producedQty: 45,
        scrapQty: 0,
        status: 'in_progress',
        unitCostVnd: 396400,
        totalCostVnd: 31712000,
        assignee: 'Nguyễn Thị Hoa (Đóng gói)',
        dueDate: plusDays(3),
        journalPosted: false,
        createdAt: nowIso,
      },
    ],
    qcChecks: [
      {
        id: 'qc_001',
        code: 'QC-2026-001',
        referenceType: 'manufacturing',
        referenceCode: 'LSX-2026-001',
        itemName: 'Cà phê Arabica Đặc sản 500g',
        inspectedQty: 200,
        passedQty: 198,
        failedQty: 2,
        result: 'pass',
        inspector: 'Lê Minh Tuấn (QC)',
        defectNotes: '2 túi hàn mép chưa kín, đã đóng gói lại.',
        checkedAt: nowIso,
      },
    ],
    glAccounts: [
      { code: '111', name: 'Tiền mặt tại quỹ', type: 'asset', openingDebitVnd: 85_000_000, openingCreditVnd: 0 },
      { code: '112', name: 'Tiền gửi ngân hàng', type: 'asset', openingDebitVnd: 420_000_000, openingCreditVnd: 0 },
      { code: '131', name: 'Phải thu của khách hàng', type: 'asset', openingDebitVnd: 64_000_000, openingCreditVnd: 0 },
      { code: '152', name: 'Nguyên liệu, vật liệu', type: 'asset', openingDebitVnd: 115_000_000, openingCreditVnd: 0 },
      { code: '155', name: 'Thành phẩm tồn kho', type: 'asset', openingDebitVnd: 165_000_000, openingCreditVnd: 0 },
      { code: '156', name: 'Hàng hóa tồn kho', type: 'asset', openingDebitVnd: 210_000_000, openingCreditVnd: 0 },
      { code: '331', name: 'Phải trả cho người bán (NCC)', type: 'liability', openingDebitVnd: 0, openingCreditVnd: 78_000_000 },
      { code: '3331', name: 'Thuế GTGT phải nộp', type: 'liability', openingDebitVnd: 0, openingCreditVnd: 14_500_000 },
      { code: '334', name: 'Phải trả người lao động', type: 'liability', openingDebitVnd: 0, openingCreditVnd: 46_500_000 },
      { code: '411', name: 'Vốn đầu tư của chủ sở hữu', type: 'equity', openingDebitVnd: 0, openingCreditVnd: 920_000_000 },
      { code: '511', name: 'Doanh thu bán hàng và cung cấp dịch vụ', type: 'revenue', openingDebitVnd: 0, openingCreditVnd: 0 },
      { code: '632', name: 'Giá vốn hàng bán', type: 'expense', openingDebitVnd: 0, openingCreditVnd: 0 },
      { code: '641', name: 'Chi phí bán hàng & Marketing', type: 'expense', openingDebitVnd: 0, openingCreditVnd: 0 },
      { code: '642', name: 'Chi phí quản lý doanh nghiệp', type: 'expense', openingDebitVnd: 0, openingCreditVnd: 0 },
    ],
    journalEntries: [
      {
        id: 'je_001',
        code: 'BT-2026-001',
        date: today,
        reference: 'LSX-2026-001',
        source: 'manufacturing',
        description: 'Nhập kho thành phẩm 200 gói Arabica 500g từ lệnh sản xuất LSX-2026-001',
        lines: [
          { accountCode: '155', accountName: 'Thành phẩm tồn kho', debitVnd: 24_640_000, creditVnd: 0 },
          { accountCode: '152', accountName: 'Nguyên liệu, vật liệu', debitVnd: 0, creditVnd: 19_640_000 },
          { accountCode: '334', accountName: 'Phải trả người lao động', debitVnd: 0, creditVnd: 5_000_000 },
        ],
        totalVnd: 24_640_000,
        createdBy: 'Hệ thống Kế toán NEXO',
        createdAt: nowIso,
      },
      {
        id: 'je_002',
        code: 'BT-2026-002',
        date: today,
        reference: 'DH-B2B-088',
        source: 'sales',
        description: 'Ghi nhận doanh thu đơn hàng đại lý B2B thanh toán chuyển khoản VietQR',
        lines: [
          { accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitVnd: 44_000_000, creditVnd: 0 },
          { accountCode: '511', accountName: 'Doanh thu bán hàng và cung cấp dịch vụ', debitVnd: 0, creditVnd: 40_000_000 },
          { accountCode: '3331', accountName: 'Thuế GTGT phải nộp', debitVnd: 0, creditVnd: 4_000_000 },
        ],
        totalVnd: 44_000_000,
        createdBy: 'Hệ thống Kế toán NEXO',
        createdAt: nowIso,
      },
    ],
    rfqs: [
      {
        id: 'rfq_001',
        code: 'RFQ-2026-011',
        itemName: 'Hạt nhân Arabica Cầu Đất loại 1 (sàng 18)',
        sku: 'NVL-HAT-ARA',
        requestedQty: 500,
        unit: 'kg',
        status: 'received',
        quotes: [
          { id: 'q1', vendorName: 'Nông sản Cao Nguyên Đà Lạt', unitPriceVnd: 142000, leadTimeDays: 3, paymentTerms: 'Công nợ 15 ngày', selected: true },
          { id: 'q2', vendorName: 'HTX Cà Phê Lâm Hà', unitPriceVnd: 148000, leadTimeDays: 2, paymentTerms: 'Thanh toán 50/50', selected: false },
          { id: 'q3', vendorName: 'Công ty XNK Tây Nguyên', unitPriceVnd: 139000, leadTimeDays: 7, paymentTerms: 'Trả trước 100%', selected: false },
        ],
        poQty: 500,
        poUnitPriceVnd: 142000,
        receivedQty: 500,
        vendorBillQty: 500,
        vendorBillAmountVnd: 71_000_000,
        threeWayStatus: 'matched',
        createdAt: nowIso,
      },
      {
        id: 'rfq_002',
        code: 'RFQ-2026-012',
        itemName: 'Túi van 1 chiều chống ẩm 500g in thương hiệu',
        sku: 'NVL-TUI-500',
        requestedQty: 5000,
        unit: 'túi',
        status: 'comparing',
        quotes: [
          { id: 'q4', vendorName: 'Bao bì Minh Phát', unitPriceVnd: 6200, leadTimeDays: 5, paymentTerms: 'Công nợ 30 ngày', selected: false },
          { id: 'q5', vendorName: 'In Ấn Đông Nam Á', unitPriceVnd: 5950, leadTimeDays: 8, paymentTerms: 'Đặt cọc 30%', selected: false },
        ],
        poQty: 5000,
        poUnitPriceVnd: 6200,
        receivedQty: 0,
        vendorBillQty: 0,
        vendorBillAmountVnd: 0,
        threeWayStatus: 'pending',
        createdAt: nowIso,
      },
    ],
    leaveRequests: [
      {
        id: 'lv_001',
        employeeName: 'Phạm Thảo Vy',
        department: 'Kinh doanh',
        leaveType: 'annual',
        fromDate: plusDays(4),
        toDate: plusDays(5),
        days: 2,
        reason: 'Nghỉ phép năm giải quyết việc gia đình',
        status: 'pending',
        annualBalanceRemaining: 9,
        createdAt: nowIso,
      },
      {
        id: 'lv_002',
        employeeName: 'Trần Quốc Bảo',
        department: 'Sản xuất & Kho',
        leaveType: 'business_trip',
        fromDate: today,
        toDate: plusDays(1),
        days: 2,
        reason: 'Khảo sát vùng nguyên liệu & kiểm tra lô hàng tại Lâm Đồng',
        status: 'approved',
        annualBalanceRemaining: 11,
        reviewedBy: 'Quản trị viên',
        createdAt: nowIso,
      },
    ],
    employeeContracts: [
      {
        id: 'ec_001',
        employeeCode: 'NV-001',
        fullName: 'Nguyễn Minh Anh',
        department: 'Kinh doanh',
        title: 'Trưởng nhóm Kinh doanh B2B',
        managerName: 'Ban Giám đốc',
        contractType: 'indefinite',
        startDate: '2024-03-01',
        endDate: 'Không thời hạn',
        baseSalaryVnd: 22_000_000,
        annualLeaveQuota: 14,
        annualLeaveUsed: 3,
        status: 'active',
      },
      {
        id: 'ec_002',
        employeeCode: 'NV-002',
        fullName: 'Phạm Thảo Vy',
        department: 'Kinh doanh',
        title: 'Chuyên viên Tư vấn Khách hàng',
        managerName: 'Nguyễn Minh Anh',
        contractType: '1_year',
        startDate: '2025-12-20',
        endDate: plusDays(18),
        baseSalaryVnd: 13_500_000,
        annualLeaveQuota: 12,
        annualLeaveUsed: 3,
        status: 'expiring_soon',
      },
      {
        id: 'ec_003',
        employeeCode: 'NV-003',
        fullName: 'Trần Quốc Bảo',
        department: 'Sản xuất & Kho',
        title: 'Tổ trưởng Vận hành & Sản xuất',
        managerName: 'Ban Giám đốc',
        contractType: '3_year',
        startDate: '2025-01-10',
        endDate: '2028-01-10',
        baseSalaryVnd: 17_000_000,
        annualLeaveQuota: 12,
        annualLeaveUsed: 1,
        status: 'active',
      },
    ],
    candidates: [
      {
        id: 'cand_001',
        fullName: 'Lê Hoàng Nam',
        phone: '0908 441 229',
        position: 'Nhân viên Kinh doanh Kênh Đại lý',
        department: 'Kinh doanh',
        expectedSalaryVnd: 15_000_000,
        stage: 'interview',
        interviewer: 'Nguyễn Minh Anh',
        notes: '3 năm kinh nghiệm phân phối FMCG, giao tiếp tốt.',
        createdAt: nowIso,
      },
      {
        id: 'cand_002',
        fullName: 'Võ Ngọc Hân',
        phone: '0917 882 310',
        position: 'Kế toán Tổng hợp',
        department: 'Tài chính - Kế toán',
        expectedSalaryVnd: 18_000_000,
        stage: 'offer',
        interviewer: 'Ban Giám đốc',
        notes: 'Thành thạo quyết toán thuế & đối soát công nợ.',
        createdAt: nowIso,
      },
    ],
    appraisals: [
      {
        id: 'app_001',
        employeeName: 'Nguyễn Minh Anh',
        department: 'Kinh doanh',
        period: 'Quý IV / 2026',
        kpiScore: 94,
        attitudeScore: 92,
        teamworkScore: 90,
        overallScore: 92,
        reviewer: 'Ban Giám đốc',
        summary: 'Vượt 118% doanh số đại lý B2B, hỗ trợ tốt đào tạo thành viên mới.',
        createdAt: nowIso,
      },
    ],
    restaurantMenu: [
      { id: 'mn_1', name: 'Cà phê Sữa Đá Đặc Sản', category: 'Cà phê', priceVnd: 45000 },
      { id: 'mn_2', name: 'Cold Brew Cam Sả', category: 'Cà phê', priceVnd: 58000 },
      { id: 'mn_3', name: 'Trà Đào Cam Sả', category: 'Trà trái cây', priceVnd: 52000 },
      { id: 'mn_4', name: 'Bánh Croissant Bơ Pháp', category: 'Bánh ngọt', priceVnd: 42000 },
      { id: 'mn_5', name: 'Combo Sáng Doanh Nhân', category: 'Combo', priceVnd: 89000 },
      { id: 'mn_6', name: 'Mỳ Ý Sốt Bò Bằm', category: 'Món chính', priceVnd: 95000 },
    ],
    restaurantTables: [
      {
        id: 'tb_1',
        code: 'B01',
        name: 'Bàn 01 - Cửa kính',
        zone: 'Tầng trệt',
        seats: 4,
        status: 'occupied',
        guestCount: 3,
        openedAt: nowIso,
        items: [
          { id: 'oi_1', name: 'Cà phê Sữa Đá Đặc Sản', qty: 2, unitPriceVnd: 45000, kitchenSent: true },
          { id: 'oi_2', name: 'Bánh Croissant Bơ Pháp', qty: 1, unitPriceVnd: 42000, kitchenSent: true },
        ],
      },
      { id: 'tb_2', code: 'B02', name: 'Bàn 02 - Trung tâm', zone: 'Tầng trệt', seats: 4, status: 'available', guestCount: 0, items: [] },
      { id: 'tb_3', code: 'B03', name: 'Bàn 03 - Quầy Bar', zone: 'Tầng trệt', seats: 2, status: 'available', guestCount: 0, items: [] },
      {
        id: 'tb_4',
        code: 'V01',
        name: 'Phòng VIP 01',
        zone: 'Tầng 2',
        seats: 8,
        status: 'billing',
        guestCount: 6,
        openedAt: nowIso,
        items: [
          { id: 'oi_3', name: 'Combo Sáng Doanh Nhân', qty: 4, unitPriceVnd: 89000, kitchenSent: true },
          { id: 'oi_4', name: 'Cold Brew Cam Sả', qty: 2, unitPriceVnd: 58000, kitchenSent: true },
        ],
      },
      { id: 'tb_5', code: 'V02', name: 'Phòng Họp Nhóm 02', zone: 'Tầng 2', seats: 10, status: 'available', guestCount: 0, items: [] },
      { id: 'tb_6', code: 'S01', name: 'Sân vườn 01', zone: 'Ngoài trời', seats: 6, status: 'available', guestCount: 0, items: [] },
    ],
    rentals: [
      {
        id: 'rent_001',
        code: 'THUE-2026-01',
        assetName: 'Máy pha Espresso 2 Group chuyên nghiệp',
        assetCode: 'TS-ESP-02',
        customerName: 'Quán Cà Phê Mộc (Anh Dũng)',
        customerPhone: '0909 551 772',
        startDate: today,
        endDate: plusDays(30),
        ratePerDayVnd: 250000,
        totalRentalVnd: 7_500_000,
        depositVnd: 10_000_000,
        status: 'checked_out',
        conditionNote: 'Máy mới 98%, kèm 2 tay pha và bộ lọc nước.',
        createdAt: nowIso,
      },
      {
        id: 'rent_002',
        code: 'THUE-2026-02',
        assetName: 'Bộ quầy pha chế di động sự kiện (Full kit)',
        assetCode: 'TS-BAR-01',
        customerName: 'Công ty Sự kiện Ánh Dương',
        customerPhone: '0938 119 405',
        startDate: plusDays(5),
        endDate: plusDays(7),
        ratePerDayVnd: 1_200_000,
        totalRentalVnd: 3_600_000,
        depositVnd: 5_000_000,
        status: 'reserved',
        conditionNote: 'Giao trước 07:00 sáng tại Quận 1.',
        createdAt: nowIso,
      },
    ],
    fleetVehicles: [
      {
        id: 'veh_001',
        plateNumber: '51D-682.19',
        model: 'Xe tải Van giao hàng 950kg',
        driverName: 'Đặng Văn Hùng',
        odometerKm: 42_850,
        inspectionDueDate: plusDays(22),
        insuranceDueDate: plusDays(95),
        status: 'active',
        fuelCostMonthVnd: 4_850_000,
        maintenanceCostMonthVnd: 1_200_000,
      },
      {
        id: 'veh_002',
        plateNumber: '51K-914.08',
        model: 'Xe 7 chỗ công tác kinh doanh',
        driverName: 'Nguyễn Minh Anh',
        odometerKm: 28_120,
        inspectionDueDate: plusDays(160),
        insuranceDueDate: plusDays(14),
        status: 'active',
        fuelCostMonthVnd: 3_400_000,
        maintenanceCostMonthVnd: 0,
      },
    ],
    fleetLogs: [
      {
        id: 'flog_001',
        vehicleId: 'veh_001',
        plateNumber: '51D-682.19',
        type: 'fuel',
        date: today,
        odometerKm: 42_850,
        amountVnd: 1_150_000,
        note: 'Đổ dầu tuyến giao đại lý Bình Dương – Đồng Nai',
      },
    ],
    timesheets: [
      {
        id: 'ts_001',
        projectName: 'Triển khai chuỗi 5 đại lý miền Tây',
        taskTitle: 'Khảo sát mặt bằng & setup quầy trưng bày',
        employeeName: 'Nguyễn Minh Anh',
        date: today,
        hours: 6.5,
        hourlyCostVnd: 180000,
        billableRateVnd: 450000,
        billable: true,
      },
      {
        id: 'ts_002',
        projectName: 'Tối ưu bao bì bộ quà Tết Doanh nghiệp',
        taskTitle: 'Kiểm thử độ bền hộp và duyệt mẫu in',
        employeeName: 'Trần Quốc Bảo',
        date: today,
        hours: 4,
        hourlyCostVnd: 140000,
        billableRateVnd: 0,
        billable: false,
      },
    ],
    budgets: [
      {
        id: 'bdg_001',
        department: 'Marketing & Tăng trưởng',
        period: ym,
        category: 'Quảng cáo Đa kênh (Zalo/FB)',
        plannedVnd: 45_000_000,
        actualVnd: 38_500_000,
        ownerName: 'Phạm Thảo Vy',
      },
      {
        id: 'bdg_002',
        department: 'Sản xuất & Kho vận',
        period: ym,
        category: 'Bao bì & Vận chuyển liên tỉnh',
        plannedVnd: 30_000_000,
        actualVnd: 21_400_000,
        ownerName: 'Trần Quốc Bảo',
      },
      {
        id: 'bdg_003',
        department: 'Hành chính & Vận hành',
        period: ym,
        category: 'Văn phòng, Điện nước & Thiết bị',
        plannedVnd: 25_000_000,
        actualVnd: 26_200_000,
        ownerName: 'Ban Giám đốc',
      },
    ],
    discussChannels: [
      { id: 'ch_general', slug: 'thong-bao-chung', name: 'Thông báo chung', description: 'Tin nội bộ toàn công ty & lịch họp tuần' },
      { id: 'ch_sales', slug: 'kinh-doanh', name: 'Phòng Kinh doanh', description: 'Phối hợp chốt đơn, báo giá đại lý & hỗ trợ khách' },
      { id: 'ch_ops', slug: 'kho-san-xuat', name: 'Kho & Sản xuất', description: 'Cập nhật lệnh sản xuất, tồn kho & xe giao hàng' },
      { id: 'ch_finance', slug: 'tai-chinh-ke-toan', name: 'Tài chính - Kế toán', description: 'Đối soát công nợ, duyệt chi & hóa đơn' },
    ],
    discussMessages: [
      {
        id: 'dm_001',
        channelId: 'ch_general',
        senderName: 'Ban Giám đốc',
        senderRole: 'Quản trị',
        content: 'Chào cả nhà, tuần này ưu tiên hoàn thành sớm lệnh sản xuất LSX-2026-002 để kịp giao cho khách doanh nghiệp nhé @Trần Quốc Bảo!',
        referenceTag: 'LSX-2026-002',
        createdAt: nowIso,
      },
      {
        id: 'dm_002',
        channelId: 'ch_sales',
        senderName: 'Nguyễn Minh Anh',
        senderRole: 'Trưởng nhóm',
        content: 'Đơn đại lý B2B #DH-B2B-088 đã chuyển khoản đủ 44 triệu, nhờ @Kế toán xác nhận xuất hóa đơn điện tử giúp em.',
        referenceTag: 'DH-B2B-088',
        createdAt: nowIso,
      },
    ],
    knowledgeArticles: [
      {
        id: 'kb_001',
        title: 'Quy trình 5 bước tiếp nhận và chốt đơn khách sỉ B2B',
        category: 'Bán hàng & CRM',
        author: 'Nguyễn Minh Anh',
        content:
          'Bước 1: Ghi nhận thông tin khách hàng qua Zalo/Facebook vào CRM và kiểm tra trùng SĐT.\nBước 2: Áp dụng bảng giá theo hạng đại lý (Bạc/Vàng/Bạch Kim).\nBước 3: Gửi báo giá có đường dẫn ký số điện tử.\nBước 4: Kiểm tra hạn mức công nợ hoặc nhận cọc 30% qua VietQR.\nBước 5: Chuyển lệnh kho đóng gói và gửi mã vận đơn cho khách.',
        updatedAt: nowIso,
      },
      {
        id: 'kb_002',
        title: 'Tiêu chuẩn kiểm định chất lượng (QC) trước khi nhập kho thành phẩm',
        category: 'Sản xuất & Kho',
        author: 'Lê Minh Tuấn',
        content:
          '1. Kiểm tra trọng lượng tịnh sai số cho phép ±3g.\n2. Kiểm tra đường hàn miệng túi kín khí, van 1 chiều không móp.\n3. Kiểm tra tem nhãn rõ ngày sản xuất, hạn sử dụng và mã QR quét được trên điện thoại.\n4. Lập phiếu QC trong phân hệ ERP trước khi bấm Hoàn thành lệnh sản xuất.',
        updatedAt: nowIso,
      },
    ],
    lmsCourses: [
      {
        id: 'lms_001',
        title: 'Hội nhập nhân viên mới & Quy chuẩn vận hành NEXO',
        department: 'Toàn công ty',
        durationMinutes: 25,
        summary: 'Khóa học bắt buộc cho thành viên mới về quy trình tiếp khách, tạo đơn, kiểm kho và bảo mật tài khoản.',
        lessons: [
          'Bài 1: Văn hóa phục vụ khách hàng & SLA phản hồi trong 15 phút',
          'Bài 2: Cách tra cứu tồn kho, tạo báo giá & mã VietQR',
          'Bài 3: Bảo mật tài khoản, đổi mật khẩu định kỳ & ghi nhận tương tác 360°',
        ],
        quiz: [
          {
            question: 'Thời gian phản hồi tối đa khi có khách hàng mới nhắn từ Zalo/Facebook là bao lâu?',
            options: ['Trong vòng 15 phút', 'Trong vòng 24 giờ', 'Cuối tuần tổng hợp 1 lần'],
            correctIndex: 0,
          },
          {
            question: 'Trước khi kế toán chi thanh toán cho nhà cung cấp cần đối khớp mấy chứng từ?',
            options: ['Chỉ cần tin nhắn Zalo', 'Đối khớp 3 chiều: PO, Phiếu nhập kho và Hóa đơn NCC', 'Chỉ cần báo giá ban đầu'],
            correctIndex: 1,
          },
        ],
        completions: [
          { employeeName: 'Phạm Thảo Vy', scorePct: 100, passed: true, completedAt: nowIso },
        ],
      },
    ],
    events: [
      {
        id: 'evt_001',
        code: 'SK-2026-01',
        title: 'Workshop Trải nghiệm Rang Xay & Kết nối Đại lý 2026',
        date: plusDays(12),
        location: 'Showroom NEXO — Quận 1, TP.HCM',
        capacity: 60,
        ticketPriceVnd: 0,
        status: 'upcoming',
        attendees: [
          {
            id: 'att_1',
            fullName: 'Chị Hương — Chuỗi Café Sài Gòn',
            phone: '0903 771 882',
            email: 'huong@saigoncafe.vn',
            ticketCode: 'VE-SK01-001',
            checkedIn: true,
            checkedInAt: nowIso,
          },
          {
            id: 'att_2',
            fullName: 'Anh Khải — Nhà phân phối Miền Tây',
            phone: '0918 224 900',
            email: 'khai.npp@gmail.com',
            ticketCode: 'VE-SK01-002',
            checkedIn: false,
          },
        ],
      },
    ],
    surveys: [
      {
        id: 'srv_001',
        title: 'Khảo sát mức độ hài lòng Đại lý Quý IV',
        audience: 'Đại lý & Khách hàng B2B',
        active: true,
        questions: [
          {
            id: 'sq_1',
            prompt: 'Bạn đánh giá tốc độ giao hàng & đóng gói của NEXO ở mức nào?',
            options: ['Rất hài lòng', 'Hài lòng', 'Cần cải thiện'],
          },
          {
            id: 'sq_2',
            prompt: 'Bạn mong muốn ưu đãi nào nhất trong quý tới?',
            options: ['Chiết khấu theo sản lượng', 'Hỗ trợ tủ/quầy trưng bày', 'Kéo dài hạn mức công nợ'],
          },
        ],
        responses: [
          {
            id: 'sr_1',
            respondentName: 'Đại lý Minh Tâm',
            answers: { sq_1: 'Rất hài lòng', sq_2: 'Chiết khấu theo sản lượng' },
            submittedAt: nowIso,
          },
          {
            id: 'sr_2',
            respondentName: 'Chuỗi Café Xanh',
            answers: { sq_1: 'Hài lòng', sq_2: 'Hỗ trợ tủ/quầy trưng bày' },
            submittedAt: nowIso,
          },
        ],
        createdAt: nowIso,
      },
    ],
  };
}

function calcBomUnitCost(bom: ErpBom): number {
  const matCost = bom.materials.reduce((s, m) => s + m.qtyPerUnit * m.unitCostVnd, 0);
  return Math.round(matCost + bom.laborCostPerUnitVnd + bom.overheadCostPerUnitVnd);
}

function computeThreeWayStatus(
  rfq: Pick<
    ErpRfqRecord,
    | 'poQty'
    | 'poUnitPriceVnd'
    | 'receivedQty'
    | 'vendorBillQty'
    | 'vendorBillAmountVnd'
    | 'actualReceivedTotalVnd'
    | 'vatRatePct'
  >
): 'pending' | 'matched' | 'discrepancy' {
  if (rfq.receivedQty <= 0 || rfq.vendorBillQty <= 0) return 'pending';
  const expectedAmount =
    rfq.actualReceivedTotalVnd && rfq.actualReceivedTotalVnd > 0
      ? rfq.actualReceivedTotalVnd
      : Math.round(rfq.receivedQty * rfq.poUnitPriceVnd * (1 + Number(rfq.vatRatePct || 0) / 100));
  // 3-way match validates that Vendor Invoice Qty matches Actual Warehouse Received Qty (within ordered qty)
  const qtyOk = rfq.receivedQty === rfq.vendorBillQty && rfq.receivedQty <= Math.max(rfq.poQty, rfq.receivedQty);
  const amountOk = Math.abs(expectedAmount - rfq.vendorBillAmountVnd) <= 1000;
  return qtyOk && amountOk ? 'matched' : 'discrepancy';
}

export function registerErpRoutes(app: express.Express, deps: ErpRouterDeps) {
  const readState = (): ErpSuiteState => {
    const fallback = getDefaultErpSuiteState();
    const loaded = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, fallback);
    return {
      ...fallback,
      ...loaded,
    };
  };

  const saveState = (next: ErpSuiteState) => {
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // --- App Launcher & Module Switcher Config ---
  app.get('/api/erp/modules-config', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const cfg = deps.readJsonFile<ErpModulesConfig>(
      deps.erpModulesConfigFile,
      getDefaultErpModulesConfig()
    );
    res.json({ config: cfg });
  });

  app.post('/api/erp/modules-config', (req, res) => {
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      readState(),
      'edit_config'
    );
    if (!authz) return;
    const prevCfg = deps.readJsonFile<ErpModulesConfig>(
      deps.erpModulesConfigFile,
      getDefaultErpModulesConfig()
    );
    const body = req.body ?? {};
    const validPresets: ErpIndustryPreset[] = [
      'all',
      'retail_pos',
      'manufacturing',
      'fnb_restaurant',
      'service_agency',
    ];
    const preset: ErpIndustryPreset = validPresets.includes(body.preset)
      ? body.preset
      : prevCfg.preset || 'all';
    const disabledModules: string[] = Array.isArray(body.disabledModules)
      ? Array.from(
          new Set<string>(
            body.disabledModules
              .map((x: unknown) => clampStr(x, 60))
              .filter((x: string) => Boolean(x))
          )
        ).slice(0, 80)
      : prevCfg.disabledModules || [];
    const installedExtraApps: string[] | undefined = Array.isArray(body.installedExtraApps)
      ? Array.from(
          new Set<string>(
            body.installedExtraApps
              .map((x: unknown) => clampStr(x, 60))
              .filter((x: string) => Boolean(x))
          )
        ).slice(0, 120)
      : prevCfg.installedExtraApps;
    const next: ErpModulesConfig = {
      preset,
      disabledModules,
      ...(installedExtraApps !== undefined ? { installedExtraApps } : {}),
      updatedAt: new Date().toISOString(),
    };
    deps.writeJsonFile(deps.erpModulesConfigFile, next);
    res.json({ ok: true, config: next });
  });

  // --- Full ERP State Read (with Optimistic Locking Version Header & Server-Side RBAC Cost Masking) ---
  app.get('/api/erp/state', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const rawState = hydrateMasterSetupState(
      hydrateHrProfilesState(
        hydrateDeliveryOpsState(hydrateCatalogPricingState(hydrateSupplyChainState(readState())))
      )
    );
    const effectiveRole = resolveRequestEffectiveRole(req, session, rawState);
    const maskedState = maskStateByRbac(rawState, effectiveRole);
    res.setHeader('X-Erp-State-Version', String(rawState.stateVersion || 1));
    res.json({ state: maskedState });
  });

  // --- Gói A1: MRP (BoM, Manufacturing Orders, QC) ---
  app.post('/api/erp/bom', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const productName = clampStr(body.productName, 140);
    const productSku = clampStr(body.productSku, 40).toUpperCase() || `SKU-${Date.now().toString(36).toUpperCase()}`;
    if (!productName) {
      res.status(400).json({ error: 'Vui lòng nhập tên thành phẩm cho định mức BoM.' });
      return;
    }
    const rawMaterials = Array.isArray(body.materials) ? body.materials : [];
    const materials = rawMaterials
      .slice(0, 30)
      .map((m: Record<string, unknown>, idx: number) => ({
        id: uid(`mat${idx}`),
        materialSku: clampStr(m.materialSku, 40) || `NVL-${idx + 1}`,
        materialName: clampStr(m.materialName, 120) || 'Nguyên liệu',
        qtyPerUnit: clampNum(m.qtyPerUnit, 0.001, 100000),
        unit: clampStr(m.unit, 20) || 'cái',
        unitCostVnd: Math.round(clampNum(m.unitCostVnd, 0)),
      }))
      .filter((m: { materialName: string }) => Boolean(m.materialName));

    if (materials.length === 0) {
      res.status(400).json({ error: 'Định mức BoM cần ít nhất 1 nguyên vật liệu.' });
      return;
    }

    const state = readState();
    const bom: ErpBom = {
      id: uid('bom'),
      code: `BOM-${String(state.boms.length + 1).padStart(3, '0')}`,
      productSku,
      productName,
      laborCostPerUnitVnd: Math.round(clampNum(body.laborCostPerUnitVnd, 0)),
      overheadCostPerUnitVnd: Math.round(clampNum(body.overheadCostPerUnitVnd, 0)),
      materials,
      updatedAt: new Date().toISOString(),
    };
    state.boms = [bom, ...state.boms].slice(0, 200);
    saveState(state);
    res.status(201).json({ ok: true, bom, state });
  });

  app.post('/api/erp/manufacturing-orders', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readState();
    const bom = state.boms.find((b) => b.id === String(body.bomId || ''));
    if (!bom) {
      res.status(400).json({ error: 'Vui lòng chọn định mức vật tư (BoM) hợp lệ.' });
      return;
    }
    const plannedQty = Math.round(clampNum(body.plannedQty, 1, 1_000_000));
    const unitCostVnd = calcBomUnitCost(bom);
    const mo: ErpManufacturingOrder = {
      id: uid('mo'),
      code: `LSX-${new Date().getFullYear()}-${String(state.manufacturingOrders.length + 1).padStart(3, '0')}`,
      bomId: bom.id,
      productName: bom.productName,
      productSku: bom.productSku,
      plannedQty,
      producedQty: 0,
      scrapQty: 0,
      status: 'draft',
      unitCostVnd,
      totalCostVnd: unitCostVnd * plannedQty,
      assignee: clampStr(body.assignee, 80) || session.payload.fullName || 'Tổ sản xuất',
      dueDate: clampStr(body.dueDate, 20) || new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
      journalPosted: false,
      createdAt: new Date().toISOString(),
    };
    state.manufacturingOrders = [mo, ...state.manufacturingOrders].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, order: mo, state });
  });

  app.post('/api/erp/manufacturing-orders/:id/duplicate', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const src = state.manufacturingOrders.find((x) => x.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Không tìm thấy lệnh sản xuất gốc để nhân bản.' });
      return;
    }
    const mo: ErpManufacturingOrder = {
      ...src,
      id: uid('mo'),
      code: `LSX-${new Date().getFullYear()}-${String(state.manufacturingOrders.length + 1).padStart(3, '0')}`,
      producedQty: 0,
      scrapQty: 0,
      status: 'draft',
      journalPosted: false,
      dueDate: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    state.manufacturingOrders = [mo, ...state.manufacturingOrders].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, order: mo, state });
  });

  app.patch('/api/erp/manufacturing-orders/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const idx = state.manufacturingOrders.findIndex((x) => x.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy lệnh sản xuất.' });
      return;
    }
    const current = state.manufacturingOrders[idx];
    const body = req.body ?? {};
    const validStatuses: ErpManufacturingOrder['status'][] = ['draft', 'in_progress', 'qc_pending', 'done'];
    const nextStatus = validStatuses.includes(body.status) ? body.status : current.status;
    const producedQty =
      body.producedQty !== undefined
        ? Math.round(clampNum(body.producedQty, 0, current.plannedQty * 2))
        : nextStatus === 'done' && current.producedQty === 0
          ? current.plannedQty
          : current.producedQty;
    const scrapQty =
      body.scrapQty !== undefined ? Math.round(clampNum(body.scrapQty, 0, 100000)) : current.scrapQty;

    const updated: ErpManufacturingOrder = {
      ...current,
      status: nextStatus,
      producedQty,
      scrapQty,
      totalCostVnd: Math.round((producedQty || current.plannedQty) * current.unitCostVnd),
    };

    // Auto-post double-entry manufacturing completion journal entry when marked done for the first time
    if (nextStatus === 'done' && !current.journalPosted) {
      const totalVnd = updated.totalCostVnd;
      const matPortion = Math.round(totalVnd * 0.8);
      const laborPortion = totalVnd - matPortion;
      const je: ErpJournalEntry = {
        id: uid('je'),
        code: `BT-${new Date().getFullYear()}-${String(state.journalEntries.length + 1).padStart(3, '0')}`,
        date: new Date().toISOString().slice(0, 10),
        reference: updated.code,
        source: 'manufacturing',
        description: `Tự động định khoản nhập kho thành phẩm ${updated.producedQty} × ${updated.productName} (${updated.code})`,
        lines: [
          { accountCode: '155', accountName: 'Thành phẩm tồn kho', debitVnd: totalVnd, creditVnd: 0 },
          { accountCode: '152', accountName: 'Nguyên liệu, vật liệu', debitVnd: 0, creditVnd: matPortion },
          { accountCode: '334', accountName: 'Phải trả người lao động', debitVnd: 0, creditVnd: laborPortion },
        ],
        totalVnd,
        createdBy: session.payload.fullName || 'Hệ thống Kế toán NEXO',
        createdAt: new Date().toISOString(),
      };
      state.journalEntries = [je, ...state.journalEntries].slice(0, 500);
      updated.journalPosted = true;
    }

    state.manufacturingOrders[idx] = updated;
    saveState(state);
    res.json({ ok: true, order: updated, state });
  });

  app.post('/api/erp/qc-checks', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const itemName = clampStr(body.itemName, 140);
    if (!itemName) {
      res.status(400).json({ error: 'Vui lòng nhập tên sản phẩm/lô hàng cần kiểm tra chất lượng.' });
      return;
    }
    const inspectedQty = Math.round(clampNum(body.inspectedQty, 1, 1_000_000));
    const failedQty = Math.min(inspectedQty, Math.round(clampNum(body.failedQty, 0, inspectedQty)));
    const passedQty = Math.max(0, inspectedQty - failedQty);
    const result: ErpQcCheck['result'] =
      body.result === 'pass' || body.result === 'fail' || body.result === 'conditional'
        ? body.result
        : failedQty === 0
          ? 'pass'
          : failedQty / inspectedQty <= 0.05
            ? 'conditional'
            : 'fail';

    const state = readState();
    const qc: ErpQcCheck = {
      id: uid('qc'),
      code: `QC-${new Date().getFullYear()}-${String(state.qcChecks.length + 1).padStart(3, '0')}`,
      referenceType: body.referenceType === 'purchase_receipt' ? 'purchase_receipt' : 'manufacturing',
      referenceCode: clampStr(body.referenceCode, 40) || 'LO-KHO',
      itemName,
      inspectedQty,
      passedQty,
      failedQty,
      result,
      inspector: clampStr(body.inspector, 80) || session.payload.fullName || 'Nhân viên QC',
      defectNotes: clampStr(body.defectNotes, 400),
      checkedAt: new Date().toISOString(),
    };
    state.qcChecks = [qc, ...state.qcChecks].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, check: qc, state });
  });

  // --- Gói A2: Double-Entry Accounting (TT200 / TT133) ---
  app.post('/api/erp/accounting/accounts', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const code = clampStr(body.code, 16).replace(/[^0-9A-Za-z]/g, '');
    const name = clampStr(body.name, 120);
    if (!code || !name) {
      res.status(400).json({ error: 'Vui lòng nhập số hiệu và tên tài khoản kế toán.' });
      return;
    }
    const validTypes: ErpGlAccount['type'][] = ['asset', 'liability', 'equity', 'revenue', 'expense'];
    const type: ErpGlAccount['type'] = validTypes.includes(body.type) ? body.type : 'asset';
    const state = readState();
    if (state.glAccounts.some((a) => a.code === code)) {
      res.status(409).json({ error: `Tài khoản ${code} đã tồn tại.` });
      return;
    }
    const acc: ErpGlAccount = {
      code,
      name,
      type,
      openingDebitVnd: Math.round(clampNum(body.openingDebitVnd, 0)),
      openingCreditVnd: Math.round(clampNum(body.openingCreditVnd, 0)),
    };
    state.glAccounts = [...state.glAccounts, acc].sort((a, b) => a.code.localeCompare(b.code));
    saveState(state);
    res.status(201).json({ ok: true, account: acc, state });
  });

  app.post('/api/erp/accounting/journals', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const description = clampStr(body.description, 260);
    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    const state = readState();

    const lines: ErpJournalLine[] = (rawLines as Record<string, unknown>[])
      .slice(0, 20)
      .map((l: Record<string, unknown>): ErpJournalLine => {
        const accCode = clampStr(l.accountCode, 16);
        const found = state.glAccounts.find((a) => a.code === accCode);
        return {
          accountCode: accCode,
          accountName: found?.name || clampStr(l.accountName, 100) || accCode,
          debitVnd: Math.round(clampNum(l.debitVnd, 0)),
          creditVnd: Math.round(clampNum(l.creditVnd, 0)),
          memo: clampStr(l.memo, 120),
        };
      })
      .filter((l: ErpJournalLine) => Boolean(l.accountCode) && (l.debitVnd > 0 || l.creditVnd > 0));

    if (!description || lines.length < 2) {
      res.status(400).json({ error: 'Bút toán kép cần diễn giải và tối thiểu 2 dòng Nợ / Có.' });
      return;
    }
    const totalDebit = lines.reduce((s, l) => s + l.debitVnd, 0);
    const totalCredit = lines.reduce((s, l) => s + l.creditVnd, 0);
    if (totalDebit <= 0 || totalDebit !== totalCredit) {
      res.status(400).json({
        error: `Bút toán chưa cân đối! Tổng Nợ (${totalDebit.toLocaleString('vi-VN')}đ) phải bằng Tổng Có (${totalCredit.toLocaleString('vi-VN')}đ).`,
      });
      return;
    }

    const validSources: ErpJournalEntry['source'][] = [
      'manual',
      'sales',
      'purchase',
      'manufacturing',
      'payroll',
      'restaurant',
      'rental',
    ];
    const je: ErpJournalEntry = {
      id: uid('je'),
      code: `BT-${new Date().getFullYear()}-${String(state.journalEntries.length + 1).padStart(3, '0')}`,
      date: clampStr(body.date, 20) || new Date().toISOString().slice(0, 10),
      reference: clampStr(body.reference, 50) || 'CT-NOIBO',
      source: validSources.includes(body.source) ? body.source : 'manual',
      description,
      lines,
      totalVnd: totalDebit,
      createdBy: session.payload.fullName || 'Kế toán',
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [je, ...state.journalEntries].slice(0, 500);
    saveState(state);
    res.status(201).json({ ok: true, entry: je, state });
  });

  app.post('/api/erp/accounting/journals/:id/reverse', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readState();
    const src = state.journalEntries.find((j) => j.id === req.params.id);
    if (!src) {
      res.status(404).json({ error: 'Không tìm thấy bút toán cần đảo.' });
      return;
    }
    const reversedLines: ErpJournalLine[] = src.lines.map((line) => ({
      accountCode: line.accountCode,
      accountName: line.accountName,
      debitVnd: line.creditVnd,
      creditVnd: line.debitVnd,
    }));
    const je: ErpJournalEntry = {
      id: uid('je'),
      code: `BT-${new Date().getFullYear()}-${String(state.journalEntries.length + 1).padStart(3, '0')}`,
      date: new Date().toISOString().slice(0, 10),
      reference: `DAO-${src.code}`,
      source: 'manual',
      description: `Bút toán đảo điều chỉnh cho ${src.code}: ${src.description}`.slice(0, 240),
      lines: reversedLines,
      totalVnd: src.totalVnd,
      createdBy: session.payload.fullName || 'Kế toán trưởng',
      createdAt: new Date().toISOString(),
    };
    state.journalEntries = [je, ...state.journalEntries].slice(0, 500);
    saveState(state);
    res.status(201).json({ ok: true, entry: je, state });
  });

  // --- Gói A3: Procurement RFQ & Multi-Line Purchase Order (PO) ---
  app.post('/api/erp/rfqs', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readState();

    const rawLines = Array.isArray(body.lines) ? (body.lines as Record<string, unknown>[]) : [];
    const parsedLines = rawLines
      .slice(0, 40)
      .map((l, i) => {
        const sku = clampStr(l.sku, 40).toUpperCase() || `VT-${i + 1}`;
        const productName = clampStr(l.productName, 140);
        const unit = clampStr(l.unit, 20) || 'cái';
        const qty = Math.round(clampNum(l.qty, 1, 10_000_000));
        const unitPriceVnd = Math.round(clampNum(l.unitPriceVnd, 0));
        const contractPriceVnd = l.contractPriceVnd ? Math.round(clampNum(l.contractPriceVnd, 0)) : undefined;
        return {
          id: uid(`pol${i}`),
          sku,
          productName,
          unit,
          qty,
          unitPriceVnd,
          lineTotalVnd: qty * unitPriceVnd,
          contractPriceVnd,
          note: clampStr(l.note, 160) || undefined,
        };
      })
      .filter((l) => Boolean(l.productName) && l.qty > 0);

    const fallbackItemName = clampStr(body.itemName, 140);
    if (parsedLines.length === 0 && !fallbackItemName) {
      res.status(400).json({ error: 'Vui lòng nhập ít nhất 1 dòng hàng hóa / vật tư cần mua.' });
      return;
    }

    const vendorName = clampStr(body.vendorName, 120);
    const paymentTerms = clampStr(body.paymentTerms, 60) || 'net_15';
    const expectedDate =
      clampStr(body.expectedDate, 20) ||
      new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10);
    const vatRatePct = clampNum(body.vatRatePct, 0, 20);
    const buyerName = clampStr(body.buyerName, 80) || session.payload.fullName || 'Bộ phận Mua hàng';
    const referenceCode = clampStr(body.referenceCode, 60) || undefined;
    const note = clampStr(body.note, 320) || undefined;

    const wh =
      (body.warehouseId && (state.warehouses || []).find((w) => w.id === String(body.warehouseId))) ||
      (state.warehouses || [])[0] || {
        id: 'wh_dc_hcm',
        name: 'Kho Tổng Trung tâm (DC TP.HCM)',
      };

    const totalQty =
      parsedLines.length > 0
        ? parsedLines.reduce((s, l) => s + l.qty, 0)
        : Math.round(clampNum(body.requestedQty, 1, 10_000_000));
    const subtotalVnd =
      parsedLines.length > 0
        ? parsedLines.reduce((s, l) => s + l.lineTotalVnd, 0)
        : 0;
    const taxVnd = Math.round(subtotalVnd * (vatRatePct / 100));
    const totalVnd = subtotalVnd + taxVnd;
    const weightedUnitPrice =
      parsedLines.length > 0 && totalQty > 0 ? Math.round(subtotalVnd / totalQty) : 0;

    const rawQuotes = Array.isArray(body.quotes) ? body.quotes : [];
    const quotes = (rawQuotes as Record<string, unknown>[])
      .slice(0, 10)
      .map((q: Record<string, unknown>, i: number) => ({
        id: uid(`q${i}`),
        vendorName: clampStr(q.vendorName, 100),
        unitPriceVnd: Math.round(clampNum(q.unitPriceVnd, 0)),
        leadTimeDays: Math.round(clampNum(q.leadTimeDays, 1, 365)) || 3,
        paymentTerms: clampStr(q.paymentTerms, 60) || paymentTerms,
        selected: false,
      }))
      .filter((q: { vendorName: string; unitPriceVnd: number }) => Boolean(q.vendorName) && q.unitPriceVnd > 0);

    const autoIssuePo = body.autoIssuePo === true && Boolean(vendorName);
    if (vendorName && !quotes.some((q) => q.vendorName.toLowerCase() === vendorName.toLowerCase())) {
      quotes.unshift({
        id: uid('qmain'),
        vendorName,
        unitPriceVnd: weightedUnitPrice || Math.round(clampNum(body.poUnitPriceVnd, 0)) || 1,
        leadTimeDays: Math.max(
          1,
          Math.round((new Date(expectedDate + 'T00:00:00').getTime() - Date.now()) / 86400_000) || 3
        ),
        paymentTerms,
        selected: autoIssuePo,
      });
    } else if (autoIssuePo && quotes.length > 0) {
      quotes[0].selected = true;
    }

    const summaryItemName =
      parsedLines.length > 1
        ? `${parsedLines[0].productName} (+${parsedLines.length - 1} mặt hàng)`
        : parsedLines.length === 1
          ? parsedLines[0].productName
          : fallbackItemName;
    const primarySku =
      parsedLines.length > 0
        ? parsedLines[0].sku
        : clampStr(body.sku, 40).toUpperCase() || 'VT-MOI';
    const primaryUnit =
      parsedLines.length > 0 ? parsedLines[0].unit : clampStr(body.unit, 20) || 'cái';
    const effectiveUnitPrice = weightedUnitPrice || quotes[0]?.unitPriceVnd || 0;
    const effectiveSubtotal = subtotalVnd || totalQty * effectiveUnitPrice;
    const effectiveTax = Math.round(effectiveSubtotal * (vatRatePct / 100));
    const effectiveTotal = effectiveSubtotal + effectiveTax;

    const prefix = autoIssuePo ? 'PO' : 'RFQ';
    const rfq: ErpRfqRecord = {
      id: uid('rfq'),
      code: `${prefix}-${new Date().getFullYear()}-${String(state.rfqs.length + 1).padStart(3, '0')}`,
      itemName: summaryItemName,
      sku: primarySku,
      requestedQty: totalQty,
      unit: primaryUnit,
      status: autoIssuePo ? 'po_issued' : 'comparing',
      quotes,
      lines: parsedLines.length > 0 ? parsedLines : undefined,
      vendorName: vendorName || quotes[0]?.vendorName || undefined,
      warehouseId: wh.id,
      warehouseName: wh.name,
      paymentTerms,
      expectedDate,
      vatRatePct,
      subtotalVnd: effectiveSubtotal,
      taxVnd: effectiveTax,
      totalVnd: effectiveTotal,
      buyerName,
      referenceCode,
      note,
      poQty: totalQty,
      poUnitPriceVnd: effectiveUnitPrice,
      receivedQty: 0,
      vendorBillQty: 0,
      vendorBillAmountVnd: 0,
      threeWayStatus: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (autoIssuePo && rfq.vendorName) {
      const wmsSync = syncProcurementPoToWmsAndAp(
        state,
        rfq,
        rfq.vendorName,
        effectiveTotal,
        buyerName
      );
      rfq.warehouseTransferCode = wmsSync.transferCode;
      rfq.apCode = wmsSync.apCode;

      if (effectiveTotal >= 5_000_000) {
        const existingApprovals = Array.isArray(state.approvals) ? state.approvals : [];
        const newCode = `PD-${new Date().getFullYear()}-${String(existingApprovals.length + 1).padStart(3, '0')}`;
        rfq.approvalCode = newCode;
        state.approvals = [
          {
            id: uid('apr'),
            code: newCode,
            category: 'purchase' as const,
            title: `Phê duyệt PO ${rfq.code}: ${rfq.itemName} (${rfq.vendorName})`.slice(0, 160),
            requesterName: buyerName,
            department: 'Mua hàng & Cung ứng',
            amountVnd: effectiveTotal,
            neededByDate: expectedDate,
            description: `Tự động tạo từ Đơn Mua hàng ${rfq.code} (${parsedLines.length || 1} dòng hàng, VAT ${vatRatePct}%): ${effectiveTotal.toLocaleString('vi-VN')} đ — Kho nhận: ${wh.name}.`,
            approverLevel1: 'Trưởng bộ phận Mua hàng',
            approverLevel2: 'Ban Giám đốc',
            status: 'pending_l1' as const,
            decisionNotes: [],
            createdAt: new Date().toISOString(),
          },
          ...existingApprovals,
        ].slice(0, 300);
      }

      state.activityLogs = [
        {
          id: uid('act'),
          module: 'procurement_rfq' as const,
          recordCode: rfq.code,
          actorName: buyerName,
          summary: `Lập Đơn Mua hàng ${rfq.code} — NCC ${rfq.vendorName} (${effectiveTotal.toLocaleString('vi-VN')} đ) → Báo Kho ${rfq.warehouseTransferCode} (Công nợ 331 sẽ ghi nhận theo SL thực nhập).`,
          createdAt: new Date().toISOString(),
        },
        ...(Array.isArray(state.activityLogs) ? state.activityLogs : []),
      ].slice(0, 120);
    }

    state.rfqs = [rfq, ...state.rfqs].slice(0, 200);
    saveState(state);
    res.status(201).json({ ok: true, rfq, state });
  });

  app.post('/api/erp/rfqs/:id/quotes', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const idx = state.rfqs.findIndex((r) => r.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu RFQ.' });
      return;
    }
    const body = req.body ?? {};
    const vendorName = clampStr(body.vendorName, 100);
    const unitPriceVnd = Math.round(clampNum(body.unitPriceVnd, 0));
    if (!vendorName || unitPriceVnd <= 0) {
      res.status(400).json({ error: 'Vui lòng nhập tên nhà cung cấp và đơn giá báo giá hợp lệ.' });
      return;
    }
    const newQuote = {
      id: uid('q'),
      vendorName,
      unitPriceVnd,
      leadTimeDays: Math.round(clampNum(body.leadTimeDays, 1, 365)) || 3,
      paymentTerms: clampStr(body.paymentTerms, 60) || 'Chuyển khoản 15 ngày',
      selected: false,
    };
    const cur = state.rfqs[idx];
    state.rfqs[idx] = {
      ...cur,
      quotes: [...cur.quotes, newQuote].slice(0, 12),
    };
    saveState(state);
    res.status(201).json({ ok: true, rfq: state.rfqs[idx], state });
  });

  app.patch('/api/erp/rfqs/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const idx = state.rfqs.findIndex((r) => r.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy phiếu RFQ.' });
      return;
    }
    const cur = state.rfqs[idx];
    const body = req.body ?? {};
    let quotes = cur.quotes;
    let poUnitPriceVnd = cur.poUnitPriceVnd;
    let status = cur.status;

    let approvalCode = cur.approvalCode;
    let journalCode = cur.journalCode;
    let warehouseTransferCode = cur.warehouseTransferCode;
    let apCode = cur.apCode;

    if (body.selectQuoteId) {
      const targetId = String(body.selectQuoteId);
      quotes = cur.quotes.map((q) => ({ ...q, selected: q.id === targetId }));
      const chosen = quotes.find((q) => q.selected);
      if (chosen) {
        poUnitPriceVnd = chosen.unitPriceVnd;
        status = 'po_issued';
        const totalPoVnd = cur.poQty * chosen.unitPriceVnd;
        const wmsSync = syncProcurementPoToWmsAndAp(
          state,
          { ...cur, poUnitPriceVnd, warehouseTransferCode, apCode },
          chosen.vendorName,
          totalPoVnd,
          session.payload.fullName || 'Bộ phận Mua hàng'
        );
        warehouseTransferCode = wmsSync.transferCode;
        apCode = wmsSync.apCode;
        // Cross-module automation: Auto-create Multi-Level Approval when PO >= 5,000,000 VND
        if (totalPoVnd >= 5_000_000 && !approvalCode) {
          const existingApprovals = Array.isArray(state.approvals) ? state.approvals : [];
          const newCode = `PD-${new Date().getFullYear()}-${String(existingApprovals.length + 1).padStart(3, '0')}`;
          approvalCode = newCode;
          state.approvals = [
            {
              id: uid('apr'),
              code: newCode,
              category: 'purchase' as const,
              title: `Phê duyệt PO ${cur.code}: ${cur.itemName} (${chosen.vendorName})`.slice(0, 160),
              requesterName: session.payload.fullName || 'Bộ phận Mua hàng',
              department: 'Mua hàng & Cung ứng',
              amountVnd: totalPoVnd,
              neededByDate: new Date(Date.now() + Math.max(1, chosen.leadTimeDays) * 86400_000)
                .toISOString()
                .slice(0, 10),
              description: `Tự động tạo từ chốt báo giá ${cur.code}: ${cur.poQty} ${cur.unit} × ${chosen.unitPriceVnd.toLocaleString('vi-VN')} đ (${chosen.paymentTerms}).`,
              approverLevel1: 'Trưởng bộ phận Mua hàng',
              approverLevel2: 'Ban Giám đốc',
              status: 'pending_l1' as const,
              decisionNotes: [],
              createdAt: new Date().toISOString(),
            },
            ...existingApprovals,
          ].slice(0, 300);
          state.activityLogs = [
            {
              id: uid('act'),
              module: 'procurement_rfq' as const,
              recordCode: cur.code,
              actorName: session.payload.fullName || 'Mua hàng',
              summary: `Chốt NCC ${chosen.vendorName} (${totalPoVnd.toLocaleString('vi-VN')} đ) và tự động tạo phiếu duyệt ${newCode}.`,
              createdAt: new Date().toISOString(),
            },
            ...(Array.isArray(state.activityLogs) ? state.activityLogs : []),
          ].slice(0, 120);
        }
      }
    }

    const receivedQty =
      body.receivedQty !== undefined ? Math.round(clampNum(body.receivedQty, 0)) : cur.receivedQty;
    const vendorBillQty =
      body.vendorBillQty !== undefined ? Math.round(clampNum(body.vendorBillQty, 0)) : cur.vendorBillQty;
    const vendorBillAmountVnd =
      body.vendorBillAmountVnd !== undefined
        ? Math.round(clampNum(body.vendorBillAmountVnd, 0))
        : cur.vendorBillAmountVnd;

    const threeWayStatus = computeThreeWayStatus({
      poQty: cur.poQty,
      poUnitPriceVnd,
      receivedQty,
      vendorBillQty,
      vendorBillAmountVnd,
      actualReceivedTotalVnd: cur.actualReceivedTotalVnd,
      vatRatePct: cur.vatRatePct,
    });

    if (body.markPaid && threeWayStatus === 'matched') {
      status = 'matched_paid';
    } else if (receivedQty > 0 && status === 'po_issued') {
      status = 'received';
    }

    // Prevent double GL posting: check if warehouse receipt already posted Nợ 156+1331 / Có 331
    const existingWarehouseJe = (state.warehouseTransfers || []).find(
      (t) =>
        t.direction === 'inbound_po' &&
        t.status === 'done' &&
        (t.sourceDocId === cur.id || t.sourceDocCode === cur.code) &&
        Boolean(t.journalCode)
    )?.journalCode;
    if (existingWarehouseJe && !journalCode) {
      journalCode = existingWarehouseJe;
    }

    // Fallback GL only when no warehouse inbound transfer posted GL yet
    if (threeWayStatus === 'matched' && vendorBillAmountVnd > 0 && !journalCode && !existingWarehouseJe) {
      const jeCode = `BT-PO-${String(state.journalEntries.length + 1).padStart(4, '0')}`;
      journalCode = jeCode;
      const chosenVendor = quotes.find((q) => q.selected)?.vendorName || cur.vendorName || 'Nhà cung cấp';
      const vatPct = Number(cur.vatRatePct || 0);
      const netVal = vatPct > 0 ? Math.round(vendorBillAmountVnd / (1 + vatPct / 100)) : vendorBillAmountVnd;
      const taxVal = Math.max(0, vendorBillAmountVnd - netVal);
      const jeLines: ErpJournalLine[] = [
        {
          accountCode: '156',
          accountName: 'Hàng hóa',
          debitVnd: netVal,
          creditVnd: 0,
          memo: `${receivedQty} ${cur.unit}`,
        },
      ];
      if (taxVal > 0) {
        jeLines.push({
          accountCode: '1331',
          accountName: 'Thuế GTGT được khấu trừ',
          debitVnd: taxVal,
          creditVnd: 0,
          memo: `VAT ${vatPct}% ${cur.code}`,
        });
      }
      jeLines.push({
        accountCode: '331',
        accountName: 'Phải trả cho người bán',
        debitVnd: 0,
        creditVnd: vendorBillAmountVnd,
        memo: chosenVendor,
      });

      const je: ErpJournalEntry = {
        id: uid('je'),
        code: jeCode,
        date: new Date().toISOString().slice(0, 10),
        reference: cur.code,
        source: 'purchase',
        description: `Đối khớp 3 chiều & ghi nhận công nợ mua hàng ${cur.code} (${cur.itemName} — ${chosenVendor})`,
        lines: jeLines,
        totalVnd: vendorBillAmountVnd,
        createdBy: session.payload.fullName || 'Kế toán kho',
        createdAt: new Date().toISOString(),
      };
      state.journalEntries = [je, ...state.journalEntries].slice(0, 800);
      state.activityLogs = [
        {
          id: uid('act'),
          module: 'accounting_gl' as const,
          recordCode: jeCode,
          actorName: session.payload.fullName || 'Hệ thống',
          summary: `Đối khớp 3 chiều thành công ${cur.code} — định khoản Nợ 156${taxVal > 0 ? ' + 1331' : ''} / Có 331 (${vendorBillAmountVnd.toLocaleString('vi-VN')} đ).`,
          createdAt: new Date().toISOString(),
        },
        ...(Array.isArray(state.activityLogs) ? state.activityLogs : []),
      ].slice(0, 120);
    }

    state.rfqs[idx] = {
      ...cur,
      quotes,
      poUnitPriceVnd,
      receivedQty,
      vendorBillQty,
      vendorBillAmountVnd,
      threeWayStatus,
      status,
      approvalCode,
      journalCode,
      warehouseTransferCode,
      apCode,
    };
    saveState(state);
    res.json({ ok: true, rfq: state.rfqs[idx], state });
  });

  // --- Gói A4: HRM (Leaves, Contracts, Recruitment, Appraisal) ---
  app.post('/api/erp/hrm/leaves', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readState();
    const employeeName = clampStr(body.employeeName, 100) || session.payload.fullName || 'Nhân viên';
    const contract = state.employeeContracts.find(
      (c) => c.fullName.toLowerCase() === employeeName.toLowerCase()
    );
    const remaining = contract ? Math.max(0, contract.annualLeaveQuota - contract.annualLeaveUsed) : 12;
    const leave: ErpLeaveRequest = {
      id: uid('lv'),
      employeeName,
      department: clampStr(body.department, 60) || contract?.department || 'Vận hành',
      leaveType:
        body.leaveType === 'sick' || body.leaveType === 'unpaid' || body.leaveType === 'business_trip'
          ? body.leaveType
          : 'annual',
      fromDate: clampStr(body.fromDate, 20) || new Date().toISOString().slice(0, 10),
      toDate: clampStr(body.toDate, 20) || new Date().toISOString().slice(0, 10),
      days: clampNum(body.days, 0.5, 60),
      reason: clampStr(body.reason, 300) || 'Xin nghỉ phép',
      status: 'pending',
      annualBalanceRemaining: remaining,
      createdAt: new Date().toISOString(),
    };
    state.leaveRequests = [leave, ...state.leaveRequests].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, leave, state });
  });

  app.patch('/api/erp/hrm/leaves/:id', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const state = readState();
    const idx = state.leaveRequests.findIndex((l) => l.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy đơn nghỉ phép.' });
      return;
    }
    const cur = state.leaveRequests[idx];
    const nextStatus = req.body?.status === 'approved' ? 'approved' : 'rejected';
    let remaining = cur.annualBalanceRemaining;
    if (cur.status !== 'approved' && nextStatus === 'approved' && cur.leaveType === 'annual') {
      const cIdx = state.employeeContracts.findIndex(
        (c) => c.fullName.toLowerCase() === cur.employeeName.toLowerCase()
      );
      if (cIdx >= 0) {
        state.employeeContracts[cIdx].annualLeaveUsed += cur.days;
        remaining = Math.max(
          0,
          state.employeeContracts[cIdx].annualLeaveQuota - state.employeeContracts[cIdx].annualLeaveUsed
        );
      } else {
        remaining = Math.max(0, remaining - cur.days);
      }
    }
    state.leaveRequests[idx] = {
      ...cur,
      status: nextStatus,
      annualBalanceRemaining: remaining,
      reviewedBy: session.payload.fullName || 'Quản lý',
    };
    saveState(state);
    res.json({ ok: true, leave: state.leaveRequests[idx], state });
  });

  app.post('/api/erp/hrm/contracts', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const fullName = clampStr(body.fullName, 100);
    if (!fullName) {
      res.status(400).json({ error: 'Vui lòng nhập họ tên nhân viên.' });
      return;
    }
    const state = readState();
    const contract: ErpEmployeeContract = {
      id: uid('ec'),
      employeeCode: `NV-${String(state.employeeContracts.length + 1).padStart(3, '0')}`,
      fullName,
      department: clampStr(body.department, 60) || 'Kinh doanh',
      title: clampStr(body.title, 80) || 'Chuyên viên',
      managerName: clampStr(body.managerName, 80) || 'Ban Giám đốc',
      contractType:
        body.contractType === 'probation' ||
        body.contractType === '1_year' ||
        body.contractType === '3_year' ||
        body.contractType === 'indefinite'
          ? body.contractType
          : '1_year',
      startDate: clampStr(body.startDate, 20) || new Date().toISOString().slice(0, 10),
      endDate: clampStr(body.endDate, 30) || 'Không thời hạn',
      baseSalaryVnd: Math.round(clampNum(body.baseSalaryVnd, 0)),
      annualLeaveQuota: Math.round(clampNum(body.annualLeaveQuota, 0, 60)) || 12,
      annualLeaveUsed: 0,
      status: 'active',
    };
    state.employeeContracts = [contract, ...state.employeeContracts].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, contract, state });
  });

  app.post('/api/erp/hrm/candidates', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const fullName = clampStr(body.fullName, 100);
    if (!fullName) {
      res.status(400).json({ error: 'Vui lòng nhập tên ứng viên.' });
      return;
    }
    const state = readState();
    const cand: ErpRecruitmentCandidate = {
      id: uid('cand'),
      fullName,
      phone: clampStr(body.phone, 30),
      position: clampStr(body.position, 100) || 'Nhân viên Kinh doanh',
      department: clampStr(body.department, 60) || 'Kinh doanh',
      expectedSalaryVnd: Math.round(clampNum(body.expectedSalaryVnd, 0)),
      stage: 'applied',
      interviewer: clampStr(body.interviewer, 80) || session.payload.fullName || 'Quản lý',
      notes: clampStr(body.notes, 300),
      createdAt: new Date().toISOString(),
    };
    state.candidates = [cand, ...state.candidates].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, candidate: cand, state });
  });

  app.patch('/api/erp/hrm/candidates/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const idx = state.candidates.findIndex((c) => c.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy ứng viên.' });
      return;
    }
    const validStages: ErpRecruitmentCandidate['stage'][] = [
      'applied',
      'screening',
      'interview',
      'offer',
      'hired',
    ];
    if (validStages.includes(req.body?.stage)) {
      state.candidates[idx].stage = req.body.stage;
    }
    saveState(state);
    res.json({ ok: true, candidate: state.candidates[idx], state });
  });

  app.post('/api/erp/hrm/appraisals', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const employeeName = clampStr(body.employeeName, 100);
    if (!employeeName) {
      res.status(400).json({ error: 'Vui lòng nhập tên nhân viên cần đánh giá.' });
      return;
    }
    const kpiScore = Math.round(clampNum(body.kpiScore, 0, 100));
    const attitudeScore = Math.round(clampNum(body.attitudeScore, 0, 100));
    const teamworkScore = Math.round(clampNum(body.teamworkScore, 0, 100));
    const overallScore = Math.round(kpiScore * 0.5 + attitudeScore * 0.25 + teamworkScore * 0.25);
    const state = readState();
    const rec: ErpAppraisal = {
      id: uid('app'),
      employeeName,
      department: clampStr(body.department, 60) || 'Kinh doanh',
      period: clampStr(body.period, 40) || `Tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`,
      kpiScore,
      attitudeScore,
      teamworkScore,
      overallScore,
      reviewer: session.payload.fullName || 'Quản lý',
      summary: clampStr(body.summary, 400),
      createdAt: new Date().toISOString(),
    };
    state.appraisals = [rec, ...state.appraisals].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, appraisal: rec, state });
  });

  // --- Gói B5: POS Restaurant / F&B ---
  app.post('/api/erp/restaurant/tables', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = clampStr(body.name, 60);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên bàn phục vụ (VD: Bàn VIP 02).' });
      return;
    }
    const state = readState();
    const code =
      clampStr(body.code, 16).toUpperCase() ||
      `B${String(state.restaurantTables.length + 1).padStart(2, '0')}`;
    const newTable: ErpRestaurantTable = {
      id: uid('tbl'),
      code,
      name,
      zone: clampStr(body.zone, 40) || 'Tầng 1',
      seats: Math.round(clampNum(body.seats, 1, 50)) || 4,
      status: 'available',
      guestCount: 0,
      items: [],
    };
    state.restaurantTables = [...state.restaurantTables, newTable].slice(0, 80);
    saveState(state);
    res.status(201).json({ ok: true, table: newTable, state });
  });

  app.patch('/api/erp/restaurant/tables/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const idx = state.restaurantTables.findIndex((t) => t.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy bàn phục vụ.' });
      return;
    }
    const table = state.restaurantTables[idx];
    const body = req.body ?? {};
    const action = String(body.action || '');

    if (action === 'add_item') {
      const name = clampStr(body.name, 100);
      const priceVnd = Math.round(clampNum(body.priceVnd, 0));
      if (!name || priceVnd <= 0) {
        res.status(400).json({ error: 'Món không hợp lệ.' });
        return;
      }
      const existingItem = table.items.find((i) => i.name === name && !i.kitchenSent);
      if (existingItem) {
        existingItem.qty += 1;
      } else {
        table.items.push({
          id: uid('oi'),
          name,
          qty: 1,
          unitPriceVnd: priceVnd,
          kitchenSent: false,
          note: clampStr(body.note, 100),
        });
      }
      if (table.status === 'available') {
        table.status = 'occupied';
        table.guestCount = Math.max(1, Number(body.guestCount) || 2);
        table.openedAt = new Date().toISOString();
      }
    } else if (action === 'update_qty') {
      const itemId = String(body.itemId || '');
      const delta = Number(body.delta) || 0;
      table.items = table.items
        .map((i) => (i.id === itemId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0);
      if (table.items.length === 0) {
        table.status = 'available';
        table.guestCount = 0;
        table.openedAt = undefined;
      }
    } else if (action === 'send_kitchen') {
      table.items = table.items.map((i) => ({ ...i, kitchenSent: true }));
    } else if (action === 'request_bill') {
      table.status = 'billing';
    } else if (action === 'transfer' && body.targetTableId) {
      const targetIdx = state.restaurantTables.findIndex((t) => t.id === String(body.targetTableId));
      if (targetIdx < 0 || targetIdx === idx) {
        res.status(400).json({ error: 'Bàn đích không hợp lệ.' });
        return;
      }
      const target = state.restaurantTables[targetIdx];
      target.items = [...target.items, ...table.items];
      target.status = 'occupied';
      target.guestCount = Math.max(1, target.guestCount + table.guestCount);
      target.openedAt = target.openedAt || table.openedAt || new Date().toISOString();
      table.items = [];
      table.status = 'available';
      table.guestCount = 0;
      table.openedAt = undefined;
    } else if (action === 'checkout') {
      const totalVnd = table.items.reduce((s, i) => s + i.qty * i.unitPriceVnd, 0);
      if (totalVnd > 0) {
        const payAcc = body.paymentMethod === 'bank' ? '112' : '111';
        const payAccName = payAcc === '112' ? 'Tiền gửi ngân hàng' : 'Tiền mặt tại quỹ';
        const je: ErpJournalEntry = {
          id: uid('je'),
          code: `BT-${new Date().getFullYear()}-${String(state.journalEntries.length + 1).padStart(3, '0')}`,
          date: new Date().toISOString().slice(0, 10),
          reference: `FNB-${table.code}`,
          source: 'restaurant',
          description: `Thanh toán POS Nhà hàng — ${table.name} (${table.items.length} món)`,
          lines: [
            { accountCode: payAcc, accountName: payAccName, debitVnd: totalVnd, creditVnd: 0 },
            { accountCode: '511', accountName: 'Doanh thu bán hàng và cung cấp dịch vụ', debitVnd: 0, creditVnd: totalVnd },
          ],
          totalVnd,
          createdBy: session.payload.fullName || 'Thu ngân F&B',
          createdAt: new Date().toISOString(),
        };
        state.journalEntries = [je, ...state.journalEntries].slice(0, 500);
        // Auto-deduct F&B raw ingredients via FEFO recipe BoM & post COGS (Nợ 632 / Có 156)
        deductFnbIngredientsOnCheckout(
          state,
          table.items.map((i) => ({ name: i.name, qty: i.qty })),
          table.name,
          session.payload.fullName || 'Thu ngân F&B',
          `FNB-${table.code}`
        );
        // Auto-credit F&B Branch Cash Drawer (if cash) or HQ Bank Account (if bank/VietQR)
        const payMethod: 'cash' | 'bank' = body.paymentMethod === 'bank' ? 'bank' : 'cash';
        recordCashMovementFromExternal(state, {
          preferredVaultId: payMethod === 'cash' ? 'vault_fnb_td' : 'vault_bank_hq',
          paymentMethod: payMethod,
          direction: 'in',
          category: 'receipt_sales',
          amountVnd: totalVnd,
          counterpartyName: `Khách POS — ${table.name}`,
          linkedDocCode: `FNB-${table.code}`,
          journalCode: je.code,
          description: `Thu tiền thanh toán POS Nhà hàng ${table.name} (${table.items.length} món)`,
          actorName: session.payload.fullName || 'Thu ngân F&B',
        });
      }
      table.items = [];
      table.status = 'available';
      table.guestCount = 0;
      table.openedAt = undefined;
    }

    state.restaurantTables[idx] = { ...table };
    saveState(state);
    res.json({ ok: true, table: state.restaurantTables[idx], state });
  });

  // --- Gói B6: Rental Management (with date overlap conflict check) ---
  app.post('/api/erp/rentals', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const assetName = clampStr(body.assetName, 140);
    const assetCode = clampStr(body.assetCode, 40).toUpperCase() || 'TS-THUE';
    const customerName = clampStr(body.customerName, 100);
    const startDate = clampStr(body.startDate, 20);
    const endDate = clampStr(body.endDate, 20);
    if (!assetName || !customerName || !startDate || !endDate || endDate < startDate) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tài sản, khách hàng và ngày thuê hợp lệ.' });
      return;
    }

    const state = readState();
    const conflict = state.rentals.find(
      (r) =>
        r.assetCode === assetCode &&
        (r.status === 'reserved' || r.status === 'checked_out') &&
        !(endDate < r.startDate || startDate > r.endDate)
    );
    if (conflict) {
      res.status(409).json({
        error: `Tài sản ${assetCode} đã có lịch đặt (${conflict.code}: ${conflict.startDate} → ${conflict.endDate}).`,
      });
      return;
    }

    const days = Math.max(
      1,
      Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400_000) + 1
    );
    const ratePerDayVnd = Math.round(clampNum(body.ratePerDayVnd, 0));
    const rental: ErpRentalBooking = {
      id: uid('rent'),
      code: `THUE-${new Date().getFullYear()}-${String(state.rentals.length + 1).padStart(2, '0')}`,
      assetName,
      assetCode,
      customerName,
      customerPhone: clampStr(body.customerPhone, 30),
      startDate,
      endDate,
      ratePerDayVnd,
      totalRentalVnd: ratePerDayVnd * days,
      depositVnd: Math.round(clampNum(body.depositVnd, 0)),
      status: 'reserved',
      conditionNote: clampStr(body.conditionNote, 300),
      createdAt: new Date().toISOString(),
    };
    state.rentals = [rental, ...state.rentals].slice(0, 300);
    saveState(state);
    res.status(201).json({ ok: true, rental, state });
  });

  app.patch('/api/erp/rentals/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const idx = state.rentals.findIndex((r) => r.id === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'Không tìm thấy hợp đồng thuê.' });
      return;
    }
    const valid: ErpRentalBooking['status'][] = ['reserved', 'checked_out', 'returned', 'cancelled'];
    if (valid.includes(req.body?.status)) {
      state.rentals[idx].status = req.body.status;
    }
    saveState(state);
    res.json({ ok: true, rental: state.rentals[idx], state });
  });

  // --- Gói B7: Fleet Management ---
  app.post('/api/erp/fleet/vehicles', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const plateNumber = clampStr(body.plateNumber, 24).toUpperCase();
    const model = clampStr(body.model, 100);
    if (!plateNumber || !model) {
      res.status(400).json({ error: 'Vui lòng nhập biển số và dòng xe.' });
      return;
    }
    const state = readState();
    const vehicle: ErpFleetVehicle = {
      id: uid('veh'),
      plateNumber,
      model,
      driverName: clampStr(body.driverName, 80) || 'Chưa phân công',
      odometerKm: Math.round(clampNum(body.odometerKm, 0)),
      inspectionDueDate: clampStr(body.inspectionDueDate, 20) || new Date(Date.now() + 90 * 86400_000).toISOString().slice(0, 10),
      insuranceDueDate: clampStr(body.insuranceDueDate, 20) || new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10),
      status: 'active',
      fuelCostMonthVnd: 0,
      maintenanceCostMonthVnd: 0,
    };
    state.fleetVehicles = [vehicle, ...state.fleetVehicles].slice(0, 150);
    saveState(state);
    res.status(201).json({ ok: true, vehicle, state });
  });

  app.post('/api/erp/fleet/logs', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readState();
    const vIdx = state.fleetVehicles.findIndex((v) => v.id === String(body.vehicleId || ''));
    if (vIdx < 0) {
      res.status(400).json({ error: 'Vui lòng chọn xe hợp lệ.' });
      return;
    }
    const vehicle = state.fleetVehicles[vIdx];
    const type: ErpFleetLog['type'] =
      body.type === 'maintenance' || body.type === 'toll_parking' || body.type === 'inspection'
        ? body.type
        : 'fuel';
    const amountVnd = Math.round(clampNum(body.amountVnd, 0));
    const odometerKm = Math.max(vehicle.odometerKm, Math.round(clampNum(body.odometerKm, vehicle.odometerKm)));
    const log: ErpFleetLog = {
      id: uid('flog'),
      vehicleId: vehicle.id,
      plateNumber: vehicle.plateNumber,
      type,
      date: clampStr(body.date, 20) || new Date().toISOString().slice(0, 10),
      odometerKm,
      amountVnd,
      note: clampStr(body.note, 200),
    };
    vehicle.odometerKm = odometerKm;
    if (type === 'fuel') vehicle.fuelCostMonthVnd += amountVnd;
    if (type === 'maintenance' || type === 'inspection') vehicle.maintenanceCostMonthVnd += amountVnd;
    state.fleetLogs = [log, ...state.fleetLogs].slice(0, 400);
    saveState(state);
    res.status(201).json({ ok: true, log, state });
  });

  // --- Gói B8: Timesheets & Department Budgets ---
  app.post('/api/erp/timesheets', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const projectName = clampStr(body.projectName, 120);
    const taskTitle = clampStr(body.taskTitle, 140);
    if (!projectName || !taskTitle) {
      res.status(400).json({ error: 'Vui lòng nhập tên dự án và công việc đã thực hiện.' });
      return;
    }
    const state = readState();
    const entry: ErpTimesheetEntry = {
      id: uid('ts'),
      projectName,
      taskTitle,
      employeeName: clampStr(body.employeeName, 80) || session.payload.fullName || 'Nhân viên',
      date: clampStr(body.date, 20) || new Date().toISOString().slice(0, 10),
      hours: clampNum(body.hours, 0.25, 24),
      hourlyCostVnd: Math.round(clampNum(body.hourlyCostVnd, 0)),
      billableRateVnd: Math.round(clampNum(body.billableRateVnd, 0)),
      billable: Boolean(body.billable),
    };
    state.timesheets = [entry, ...state.timesheets].slice(0, 500);
    saveState(state);
    res.status(201).json({ ok: true, entry, state });
  });

  app.post('/api/erp/budgets', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const department = clampStr(body.department, 80);
    const category = clampStr(body.category, 120);
    if (!department || !category) {
      res.status(400).json({ error: 'Vui lòng nhập phòng ban và hạng mục ngân sách.' });
      return;
    }
    const state = readState();
    const budget: ErpDepartmentBudget = {
      id: uid('bdg'),
      department,
      period: clampStr(body.period, 20) || new Date().toISOString().slice(0, 7),
      category,
      plannedVnd: Math.round(clampNum(body.plannedVnd, 0)),
      actualVnd: Math.round(clampNum(body.actualVnd, 0)),
      ownerName: clampStr(body.ownerName, 80) || session.payload.fullName || 'Quản lý',
    };
    state.budgets = [budget, ...state.budgets].slice(0, 200);
    saveState(state);
    res.status(201).json({ ok: true, budget, state });
  });

  // --- Gói C9: Internal Discuss ---
  app.post('/api/erp/discuss/channels', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const name = clampStr(req.body?.name, 60);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên kênh thảo luận.' });
      return;
    }
    const state = readState();
    const slug = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `kenh-${Date.now().toString(36)}`;
    const ch: ErpDiscussChannel = {
      id: uid('ch'),
      slug,
      name,
      description: clampStr(req.body?.description, 160),
    };
    state.discussChannels = [...state.discussChannels, ch].slice(0, 50);
    saveState(state);
    res.status(201).json({ ok: true, channel: ch, state });
  });

  app.post('/api/erp/discuss/messages', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const channelId = clampStr(body.channelId, 60);
    const content = clampStr(body.content, 1000);
    if (!channelId || !content) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung trao đổi.' });
      return;
    }
    const state = readState();
    const msg: ErpDiscussMessage = {
      id: uid('dm'),
      channelId,
      senderName: session.payload.fullName || 'Thành viên',
      senderRole: session.payload.role === 'manager' ? 'Quản lý' : 'Nhân viên',
      content,
      referenceTag: clampStr(body.referenceTag, 40) || undefined,
      createdAt: new Date().toISOString(),
    };
    state.discussMessages = [...state.discussMessages, msg].slice(-600);
    saveState(state);
    res.status(201).json({ ok: true, message: msg, state });
  });

  // --- Gói C10: Knowledge Base (Wiki) & eLearning (LMS) ---
  app.post('/api/erp/knowledge/articles', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const title = clampStr(body.title, 160);
    const content = clampStr(body.content, 5000);
    if (!title || !content) {
      res.status(400).json({ error: 'Vui lòng nhập tiêu đề và nội dung tài liệu kiến thức.' });
      return;
    }
    const state = readState();
    const article: ErpKnowledgeArticle = {
      id: uid('kb'),
      title,
      category: clampStr(body.category, 60) || 'Quy trình vận hành',
      author: session.payload.fullName || 'Quản trị',
      content,
      updatedAt: new Date().toISOString(),
    };
    state.knowledgeArticles = [article, ...state.knowledgeArticles].slice(0, 200);
    saveState(state);
    res.status(201).json({ ok: true, article, state });
  });

  app.post('/api/erp/lms/courses', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const title = clampStr(body.title, 140);
    if (!title) {
      res.status(400).json({ error: 'Vui lòng nhập tên khóa đào tạo.' });
      return;
    }
    const lessons = Array.isArray(body.lessons)
      ? body.lessons.map((x: unknown) => clampStr(x, 160)).filter(Boolean).slice(0, 20)
      : ['Bài 1: Tổng quan quy trình'];
    const state = readState();
    const course: ErpLmsCourse = {
      id: uid('lms'),
      title,
      department: clampStr(body.department, 60) || 'Toàn công ty',
      durationMinutes: Math.round(clampNum(body.durationMinutes, 5, 600)) || 30,
      summary: clampStr(body.summary, 300),
      lessons,
      quiz: Array.isArray(body.quiz) ? body.quiz.slice(0, 10) : [],
      completions: [],
    };
    state.lmsCourses = [course, ...state.lmsCourses].slice(0, 100);
    saveState(state);
    res.status(201).json({ ok: true, course, state });
  });

  app.post('/api/erp/lms/complete', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const course = state.lmsCourses.find((c) => c.id === String(req.body?.courseId || ''));
    if (!course) {
      res.status(404).json({ error: 'Không tìm thấy khóa học.' });
      return;
    }
    const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    let scorePct = 100;
    if (course.quiz.length > 0) {
      let correct = 0;
      course.quiz.forEach((q, idx) => {
        if (Number(answers[idx]) === q.correctIndex) correct += 1;
      });
      scorePct = Math.round((correct / course.quiz.length) * 100);
    }
    const completion = {
      employeeName: session.payload.fullName || 'Thành viên',
      scorePct,
      passed: scorePct >= 70,
      completedAt: new Date().toISOString(),
    };
    course.completions = [completion, ...course.completions].slice(0, 200);
    saveState(state);
    res.json({ ok: true, completion, state });
  });

  // --- Gói C11: Events & Surveys ---
  app.post('/api/erp/events', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const title = clampStr(body.title, 160);
    if (!title) {
      res.status(400).json({ error: 'Vui lòng nhập tên sự kiện.' });
      return;
    }
    const state = readState();
    const evt: ErpEventRecord = {
      id: uid('evt'),
      code: `SK-${new Date().getFullYear()}-${String(state.events.length + 1).padStart(2, '0')}`,
      title,
      date: clampStr(body.date, 20) || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
      location: clampStr(body.location, 160) || 'Văn phòng công ty',
      capacity: Math.round(clampNum(body.capacity, 1, 100000)) || 50,
      ticketPriceVnd: Math.round(clampNum(body.ticketPriceVnd, 0)),
      status: 'upcoming',
      attendees: [],
    };
    state.events = [evt, ...state.events].slice(0, 100);
    saveState(state);
    res.status(201).json({ ok: true, event: evt, state });
  });

  app.post('/api/erp/events/:id/register', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const evt = state.events.find((e) => e.id === req.params.id);
    if (!evt) {
      res.status(404).json({ error: 'Không tìm thấy sự kiện.' });
      return;
    }
    const fullName = clampStr(req.body?.fullName, 100);
    if (!fullName) {
      res.status(400).json({ error: 'Vui lòng nhập tên khách tham dự.' });
      return;
    }
    const attendee = {
      id: uid('att'),
      fullName,
      phone: clampStr(req.body?.phone, 30),
      email: clampStr(req.body?.email, 120),
      ticketCode: `VE-${evt.code.replace(/[^A-Z0-9]/g, '')}-${String(evt.attendees.length + 1).padStart(3, '0')}`,
      checkedIn: false,
    };
    evt.attendees = [attendee, ...evt.attendees].slice(0, 1000);
    saveState(state);
    res.status(201).json({ ok: true, attendee, state });
  });

  app.patch('/api/erp/events/:id/checkin', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const evt = state.events.find((e) => e.id === req.params.id);
    if (!evt) {
      res.status(404).json({ error: 'Không tìm thấy sự kiện.' });
      return;
    }
    const attendeeId = String(req.body?.attendeeId || '');
    const ticketCode = clampStr(req.body?.ticketCode, 40).toUpperCase();
    const att = evt.attendees.find(
      (a) => a.id === attendeeId || (ticketCode && a.ticketCode.toUpperCase() === ticketCode)
    );
    if (!att) {
      res.status(404).json({ error: 'Không tìm thấy vé tham dự khớp mã.' });
      return;
    }
    att.checkedIn = true;
    att.checkedInAt = new Date().toISOString();
    saveState(state);
    res.json({ ok: true, attendee: att, state });
  });

  app.post('/api/erp/surveys', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const title = clampStr(body.title, 160);
    if (!title) {
      res.status(400).json({ error: 'Vui lòng nhập tiêu đề khảo sát.' });
      return;
    }
    const rawQs = Array.isArray(body.questions) ? body.questions : [];
    const questions = (rawQs as Record<string, unknown>[])
      .slice(0, 15)
      .map((q: Record<string, unknown>, idx: number) => ({
        id: `sq_${idx + 1}_${Date.now().toString(36)}`,
        prompt: clampStr(q.prompt, 240),
        options: Array.isArray(q.options)
          ? q.options.map((o: unknown) => clampStr(o, 100)).filter(Boolean).slice(0, 6)
          : ['Rất hài lòng', 'Hài lòng', 'Cần cải thiện'],
      }))
      .filter((q: { prompt: string }) => Boolean(q.prompt));

    if (questions.length === 0) {
      res.status(400).json({ error: 'Khảo sát cần ít nhất 1 câu hỏi.' });
      return;
    }
    const state = readState();
    const survey: ErpSurveyRecord = {
      id: uid('srv'),
      title,
      audience: clampStr(body.audience, 80) || 'Khách hàng',
      active: true,
      questions,
      responses: [],
      createdAt: new Date().toISOString(),
    };
    state.surveys = [survey, ...state.surveys].slice(0, 100);
    saveState(state);
    res.status(201).json({ ok: true, survey, state });
  });

  app.post('/api/erp/surveys/:id/respond', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = readState();
    const survey = state.surveys.find((s) => s.id === req.params.id);
    if (!survey) {
      res.status(404).json({ error: 'Không tìm thấy biểu mẫu khảo sát.' });
      return;
    }
    const rawAns = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const cleanAnswers: Record<string, string> = {};
    for (const q of survey.questions) {
      if (rawAns[q.id]) cleanAnswers[q.id] = clampStr(rawAns[q.id], 120);
    }
    survey.responses = [
      {
        id: uid('sr'),
        respondentName: clampStr(req.body?.respondentName, 100) || session.payload.fullName || 'Khách hàng',
        answers: cleanAnswers,
        submittedAt: new Date().toISOString(),
      },
      ...survey.responses,
    ].slice(0, 1000);
    saveState(state);
    res.status(201).json({ ok: true, survey, state });
  });
}
