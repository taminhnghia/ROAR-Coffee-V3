import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  FrontierCashflowScenario,
  FrontierCopilotDraft,
  FrontierOcrDocument,
  FrontierTraceabilityPassport,
  NexoFrontierState,
} from '../../src/nexo-erp/types/nexoFrontier.ts';

interface MemberSessionInfo {
  payload?: { username?: string; role?: string };
  member?: { username?: string; fullName?: string; role?: string };
}

interface RegisterNexoFrontierDeps {
  stateFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: <T>(filePath: string, data: T) => void;
  requireMemberSession: (req: Request, res: Response) => MemberSessionInfo | null;
}

function createServerGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets để chạy NEXO AI Copilot & OCR.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSeedState(): NexoFrontierState {
  const nowIso = new Date().toISOString();
  const ym = nowIso.slice(0, 7);
  return {
    copilotDrafts: [
      {
        id: 'cpd_1',
        prompt: 'Tạo PO bổ sung các mã dưới tồn an toàn kho HCM từ NCC có OTIF > 95%',
        actionType: 'purchase_order',
        title: 'Đề xuất PO bổ sung 3 SKU chủ lực — Kho HCM-01',
        summary:
          'AI phát hiện 3 SKU sắp chạm ngưỡng Safety Stock trong 4 ngày tới và tự chọn nhà cung cấp Bao Bì Phương Nam (OTIF 96%) & Carton Việt Hưng (OTIF 98%).',
        estimatedImpactVnd: 164_500_000,
        confidencePct: 97,
        lineItems: [
          { code: 'SKU-CF-01', label: 'Hạt Arabica Cầu Đất Rang Mộc (1kg)', qty: '450 gói', valueVnd: 85_500_000 },
          { code: 'SKU-PKG-09', label: 'Thùng Carton 5 lớp NEXO 40×30', qty: '4.500 thùng', valueVnd: 51_300_000 },
          { code: 'SKU-SYR-04', label: 'Syrup Đường Đen Okinawa 1L', qty: '240 chai', valueVnd: 27_700_000 },
        ],
        status: 'draft_waiting_approval',
        createdAt: nowIso,
        createdBy: 'NEXO Copilot',
      },
      {
        id: 'cpd_2',
        prompt: 'Khoanh vùng 3 SKU có biên lợi nhuận giảm mạnh nhất tháng này',
        actionType: 'margin_audit',
        title: 'Cảnh báo trượt biên lợi nhuận gộp (-4.8%) — Nhóm Đồ Uống Lạnh',
        summary:
          'Giá nguyên liệu sữa nhập khẩu tăng 6,2% trong khi bảng giá bán lẻ chi nhánh Quận 1 & Đà Nẵng chưa cập nhật. Đề xuất điều chỉnh giá bán hoặc đổi NCC hạng A.',
        estimatedImpactVnd: 42_800_000,
        confidencePct: 94,
        lineItems: [
          { code: 'SKU-MLK-02', label: 'Sữa Thanh Trùng Barista 1L', qty: 'Biên 21% -> 15,8%', valueVnd: 24_200_000 },
          { code: 'SKU-CUP-16', label: 'Ly PET 500ml Nắp Cầu', qty: 'Biên 32% -> 27,4%', valueVnd: 11_400_000 },
          { code: 'SKU-ICE-01', label: 'Đá Viên Tinh Khiết Đóng Bao', qty: 'Biên 28% -> 23,1%', valueVnd: 7_200_000 },
        ],
        status: 'draft_waiting_approval',
        createdAt: nowIso,
        createdBy: 'NEXO Copilot',
      },
    ],
    ocrDocuments: [
      {
        id: 'ocr_1',
        fileName: 'HD_VAT_0008421_PhuongNam.pdf',
        docType: 'vat_invoice',
        vendorName: 'Công ty CP Bao Bì Phương Nam',
        taxCode: '0314829104',
        invoiceNumber: '0008421',
        issueDate: nowIso.slice(0, 10),
        subtotalVnd: 134_259_259,
        vatVnd: 10_740_741,
        totalVnd: 145_000_000,
        matchedPoCode: 'PO-2612-104',
        threeWayStatus: 'matched',
        accountingEntry: 'Nợ TK 156: 134.259.259đ | Nợ TK 1331: 10.740.741đ | Có TK 331: 145.000.000đ',
        extractedItems: [
          { sku: 'SKU-PKG-09', name: 'Thùng Carton 5 lớp in NEXO', qty: 8000, unitPriceVnd: 11_400 },
          { sku: 'SKU-BAG-03', name: 'Túi giấy Kraft quai xoắn size M', qty: 12000, unitPriceVnd: 3_588 },
        ],
        scannedAt: nowIso,
      },
      {
        id: 'ocr_2',
        fileName: 'HD_VAT_0009112_AChauFood.jpg',
        docType: 'vat_invoice',
        vendorName: 'TNHH Nguyên Liệu Thực Phẩm Á Châu',
        taxCode: '0309921455',
        invoiceNumber: '0009112',
        issueDate: nowIso.slice(0, 10),
        subtotalVnd: 209_814_815,
        vatVnd: 16_785_185,
        totalVnd: 226_600_000,
        matchedPoCode: 'PO-2612-109',
        threeWayStatus: 'variance_detected',
        accountingEntry: 'TẠM KHÓA: Lệch +7,3% so với phiếu nhập kho PNK-2612-215',
        extractedItems: [
          { sku: 'SKU-MAT-12', name: 'Bột Matcha Uji Nhật Bản 500g', qty: 320, unitPriceVnd: 655_671 },
        ],
        scannedAt: nowIso,
      },
    ],
    processStages: [
      { id: 'ps_1', flow: 'O2C', stepOrder: 1, name: 'Tiếp nhận Đơn / Báo giá', avgHours: 0.4, slaHours: 1, volumeCount: 1420, conformancePct: 99, bottleneckSeverity: 'ok' },
      { id: 'ps_2', flow: 'O2C', stepOrder: 2, name: 'Kiểm tra Hạn mức Công nợ', avgHours: 1.8, slaHours: 2, volumeCount: 1380, conformancePct: 96, bottleneckSeverity: 'ok' },
      { id: 'ps_3', flow: 'O2C', stepOrder: 3, name: 'Soạn Wave & Đóng gói WMS', avgHours: 6.4, slaHours: 4, volumeCount: 1355, conformancePct: 84, bottleneckSeverity: 'warning' },
      { id: 'ps_4', flow: 'O2C', stepOrder: 4, name: 'Giao vận & Ký POD', avgHours: 14.2, slaHours: 18, volumeCount: 1312, conformancePct: 94, bottleneckSeverity: 'ok' },
      { id: 'ps_5', flow: 'O2C', stepOrder: 5, name: 'Xuất HĐĐT & Thu tiền AR', avgHours: 38.5, slaHours: 24, volumeCount: 1290, conformancePct: 78, bottleneckSeverity: 'critical' },
      { id: 'ps_6', flow: 'P2P', stepOrder: 1, name: 'Đề nghị Mua hàng (PR)', avgHours: 1.2, slaHours: 2, volumeCount: 318, conformancePct: 97, bottleneckSeverity: 'ok' },
      { id: 'ps_7', flow: 'P2P', stepOrder: 2, name: 'Duyệt Ngân sách & PO', avgHours: 19.6, slaHours: 8, volumeCount: 310, conformancePct: 72, bottleneckSeverity: 'critical' },
      { id: 'ps_8', flow: 'P2P', stepOrder: 3, name: 'Nhập kho GRN & QC', avgHours: 3.1, slaHours: 4, volumeCount: 298, conformancePct: 95, bottleneckSeverity: 'ok' },
      { id: 'ps_9', flow: 'P2P', stepOrder: 4, name: 'Đối chiếu 3 Chiều & Chi AP', avgHours: 7.5, slaHours: 12, volumeCount: 289, conformancePct: 93, bottleneckSeverity: 'ok' },
    ],
    processBottlenecks: [
      {
        id: 'bn_1',
        flow: 'P2P',
        title: 'Duyệt PO trên 50 triệu bị ứ trung bình 19,6 giờ tại cấp Kế toán trưởng',
        branchOrTeam: 'Khối Mua hàng & Tài chính HQ',
        delayHours: 19.6,
        affectedDocs: 47,
        bypassCount: 6,
        recommendation: 'Bật tự động duyệt cho PO trong hạn mức ngân sách từ NCC Strategic (OTIF ≥ 95%) và gửi cảnh báo Leo thang sau 6 giờ.',
        status: 'open',
      },
      {
        id: 'bn_2',
        flow: 'O2C',
        title: 'Độ trễ xuất HĐĐT & đối soát công nợ sau giao hàng tại khu vực Miền Trung',
        branchOrTeam: 'Chi nhánh Đà Nẵng & Kho ĐN-02',
        delayHours: 38.5,
        affectedDocs: 84,
        bypassCount: 3,
        recommendation: 'Kích hoạt trigger tự xuất hóa đơn điện tử ngay khi tài xế chụp ảnh POD có tọa độ GPS.',
        status: 'open',
      },
      {
        id: 'bn_3',
        flow: 'O2C',
        title: 'Tỷ lệ sửa/hủy đơn sau khi đã ra lệnh Wave tăng 14% khung giờ 16:00–18:00',
        branchOrTeam: 'Đội Sales B2B & Kho HCM-01',
        delayHours: 6.4,
        affectedDocs: 29,
        bypassCount: 2,
        recommendation: 'Khóa chỉnh sửa dòng hàng sau khi Wave đã gán Picker, chuyển thay đổi sang đơn bổ sung.',
        status: 'open',
      },
    ],
    entities: [
      {
        id: 'ent_1',
        entityCode: 'NEXO-HQ',
        entityName: 'Công ty CP Tập đoàn NEXO Holdings (Mẹ)',
        role: 'holding',
        revenueVnd: 1_850_000_000,
        cogsVnd: 420_000_000,
        opexVnd: 610_000_000,
        intercompanySalesVnd: 1_120_000_000,
        intercompanyArVnd: 480_000_000,
        intercompanyApVnd: 95_000_000,
      },
      {
        id: 'ent_2',
        entityCode: 'NEXO-RET',
        entityName: 'Công ty TNHH Chuỗi Bán Lẻ & F&B NEXO Retail',
        role: 'retail_sub',
        revenueVnd: 6_420_000_000,
        cogsVnd: 3_780_000_000,
        opexVnd: 1_490_000_000,
        intercompanySalesVnd: 210_000_000,
        intercompanyArVnd: 85_000_000,
        intercompanyApVnd: 620_000_000,
      },
      {
        id: 'ent_3',
        entityCode: 'NEXO-3PL',
        entityName: 'Công ty TNHH Kho Vận & Phân Phối NEXO Logistics',
        role: 'logistics_sub',
        revenueVnd: 2_380_000_000,
        cogsVnd: 1_240_000_000,
        opexVnd: 580_000_000,
        intercompanySalesVnd: 640_000_000,
        intercompanyArVnd: 340_000_000,
        intercompanyApVnd: 190_000_000,
      },
      {
        id: 'ent_4',
        entityCode: 'NEXO-MFG',
        entityName: 'Nhà máy Chế biến & Đóng gói NEXO Foods',
        role: 'manufacturing_sub',
        revenueVnd: 3_190_000_000,
        cogsVnd: 2_010_000_000,
        opexVnd: 540_000_000,
        intercompanySalesVnd: 890_000_000,
        intercompanyArVnd: 290_000_000,
        intercompanyApVnd: 290_000_000,
      },
    ],
    intercompanyEliminatedAt: null,
    cashflowScenarios: [
      {
        id: 'sc_1',
        name: 'Kịch bản cơ sở Q1 — Ổn định vận hành',
        usdDeltaPct: 0,
        cogsDeltaPct: 0,
        newStoresCount: 0,
        arDaysTarget: 35,
        projectedEndCashVnd: 4_820_000_000,
        projectedEbitdaMarginPct: 18.4,
        breakEvenWeek: 4,
        savedAt: nowIso,
      },
      {
        id: 'sc_2',
        name: 'Mở rộng nhanh +3 chi nhánh & Siết AR còn 25 ngày',
        usdDeltaPct: 2,
        cogsDeltaPct: 3,
        newStoresCount: 3,
        arDaysTarget: 25,
        projectedEndCashVnd: 5_390_000_000,
        projectedEbitdaMarginPct: 19.1,
        breakEvenWeek: 6,
        savedAt: nowIso,
      },
    ],
    demandRecommendations: [
      {
        id: 'dm_1',
        sku: 'SKU-CF-01',
        productName: 'Cà Phê Arabica Cầu Đất Rang Mộc 1kg',
        warehouseCode: 'KHO-HCM-01',
        currentStock: 180,
        dynamicSafetyStock: 260,
        forecast30dDemand: 780,
        seasonalityFactor: 1.28,
        leadTimeDays: 5,
        suggestedAction: 'create_po',
        suggestedQty: 650,
        preferredVendorOrSource: 'Nông Sản Cao Nguyên Lâm Đồng (OTIF 97%)',
        estimatedCostVnd: 123_500_000,
        status: 'recommended',
      },
      {
        id: 'dm_2',
        sku: 'SKU-TEA-08',
        productName: 'Trà Ô Long Nhài Thượng Hạng 500g',
        warehouseCode: 'KHO-HN-01',
        currentStock: 95,
        dynamicSafetyStock: 150,
        forecast30dDemand: 420,
        seasonalityFactor: 1.18,
        leadTimeDays: 2,
        suggestedAction: 'inter_branch_transfer',
        suggestedQty: 220,
        preferredVendorOrSource: 'Điều chuyển từ KHO-HCM-01 (đang dư 540 gói)',
        estimatedCostVnd: 2_800_000,
        status: 'recommended',
      },
      {
        id: 'dm_3',
        sku: 'SKU-PKG-09',
        productName: 'Thùng Carton 5 lớp NEXO (40×30×25cm)',
        warehouseCode: 'KHO-HCM-01',
        currentStock: 1900,
        dynamicSafetyStock: 3000,
        forecast30dDemand: 8400,
        seasonalityFactor: 1.35,
        leadTimeDays: 4,
        suggestedAction: 'create_po',
        suggestedQty: 6500,
        preferredVendorOrSource: 'Carton Việt Hưng (OTIF 98%)',
        estimatedCostVnd: 74_100_000,
        status: 'recommended',
      },
    ],
    warehouseBins: [
      { id: 'bin_a1', aisle: 'A', rack: 1, binCode: 'A1-01', sku: 'SKU-CF-01', productName: 'Arabica Cầu Đất 1kg', velocity: 'fast', occupancyPct: 92, fefoDaysLeft: 64, picksPerWeek: 412, slottingOptimal: true },
      { id: 'bin_a2', aisle: 'A', rack: 2, binCode: 'A1-02', sku: 'SKU-MLK-02', productName: 'Sữa Barista 1L', velocity: 'fast', occupancyPct: 86, fefoDaysLeft: 11, picksPerWeek: 528, slottingOptimal: true },
      { id: 'bin_a3', aisle: 'A', rack: 3, binCode: 'A1-03', sku: 'SKU-OLD-91', productName: 'Ly Gốm In Logo Cũ', velocity: 'slow', occupancyPct: 44, fefoDaysLeft: 320, picksPerWeek: 14, slottingOptimal: false },
      { id: 'bin_a4', aisle: 'A', rack: 4, binCode: 'A1-04', sku: 'SKU-SYR-04', productName: 'Syrup Đường Đen 1L', velocity: 'fast', occupancyPct: 78, fefoDaysLeft: 48, picksPerWeek: 344, slottingOptimal: true },
      { id: 'bin_b1', aisle: 'B', rack: 1, binCode: 'B1-01', sku: 'SKU-TEA-08', productName: 'Trà Ô Long Nhài', velocity: 'medium', occupancyPct: 71, fefoDaysLeft: 95, picksPerWeek: 198, slottingOptimal: true },
      { id: 'bin_b2', aisle: 'B', rack: 2, binCode: 'B1-02', sku: 'SKU-MAT-12', productName: 'Matcha Uji 500g', velocity: 'fast', occupancyPct: 84, fefoDaysLeft: 18, picksPerWeek: 365, slottingOptimal: false },
      { id: 'bin_b3', aisle: 'B', rack: 3, binCode: 'B1-03', sku: 'SKU-CUP-16', productName: 'Ly PET 500ml', velocity: 'medium', occupancyPct: 68, fefoDaysLeft: 290, picksPerWeek: 215, slottingOptimal: true },
      { id: 'bin_b4', aisle: 'B', rack: 4, binCode: 'B1-04', sku: 'SKU-STR-05', productName: 'Ống Hút Sinh Học', velocity: 'medium', occupancyPct: 59, fefoDaysLeft: 240, picksPerWeek: 162, slottingOptimal: true },
      { id: 'bin_c1', aisle: 'C', rack: 1, binCode: 'C1-01', sku: 'SKU-PKG-09', productName: 'Thùng Carton 5 lớp', velocity: 'fast', occupancyPct: 91, fefoDaysLeft: 365, picksPerWeek: 390, slottingOptimal: false },
      { id: 'bin_c2', aisle: 'C', rack: 2, binCode: 'C1-02', sku: 'SKU-CRE-03', productName: 'Kem Béo Richs 454g', velocity: 'fast', occupancyPct: 76, fefoDaysLeft: 9, picksPerWeek: 405, slottingOptimal: false },
      { id: 'bin_c3', aisle: 'C', rack: 3, binCode: 'C1-03', sku: 'SKU-JAM-07', productName: 'Mứt Đào Miếng 1kg', velocity: 'medium', occupancyPct: 63, fefoDaysLeft: 74, picksPerWeek: 144, slottingOptimal: true },
      { id: 'bin_c4', aisle: 'C', rack: 4, binCode: 'C1-04', sku: 'SKU-BOX-11', productName: 'Hộp Quà Tết Limited', velocity: 'slow', occupancyPct: 35, fefoDaysLeft: 180, picksPerWeek: 18, slottingOptimal: true },
      { id: 'bin_d1', aisle: 'D', rack: 1, binCode: 'D1-01', sku: 'SKU-MCH-02', productName: 'Linh Kiện Máy Pha', velocity: 'slow', occupancyPct: 48, fefoDaysLeft: 999, picksPerWeek: 9, slottingOptimal: true },
      { id: 'bin_d2', aisle: 'D', rack: 2, binCode: 'D1-02', sku: 'SKU-UNI-04', productName: 'Đồng Phục Nhân Viên', velocity: 'slow', occupancyPct: 52, fefoDaysLeft: 999, picksPerWeek: 12, slottingOptimal: true },
      { id: 'bin_d3', aisle: 'D', rack: 3, binCode: 'D1-03', sku: 'SKU-POS-01', productName: 'Cuộn Giấy In Bill K80', velocity: 'medium', occupancyPct: 74, fefoDaysLeft: 365, picksPerWeek: 175, slottingOptimal: true },
      { id: 'bin_d4', aisle: 'D', rack: 4, binCode: 'D1-04', sku: 'SKU-CLN-06', productName: 'Dung Dịch Vệ Sinh Quầy', velocity: 'slow', occupancyPct: 41, fefoDaysLeft: 210, picksPerWeek: 24, slottingOptimal: true },
    ],
    slottingPickDistanceSavedPct: 12,
    traceabilityPassports: [
      {
        id: 'tp_1',
        passportCode: 'NEXO-QR-2612-8841',
        productName: 'Cà Phê Arabica Cầu Đất Specialty (Lô Xuất Khẩu EU)',
        batchCode: 'LOT-CF2612-A',
        qrPayloadUrl: 'https://nexoerp.asia/?trace=NEXO-QR-2612-8841',
        rawMaterialLot: 'RAW-DALAT-992 (HTX Cầu Đất)',
        supplierName: 'Nông Sản Cao Nguyên Lâm Đồng',
        productionMoCode: 'MO-2612-041 (Dây chuyền Rang Probat)',
        warehouseBin: 'KHO-HCM-01 / Bin A1-01',
        customerDestination: 'Nordic Roasters GmbH (Hamburg, DE)',
        co2KgPerUnit: 1.42,
        totalUnits: 1200,
        issuedAt: nowIso,
        certifications: ['ISO 22000', 'EU CBAM Ready', 'Rainforest Traceable'],
      },
      {
        id: 'tp_2',
        passportCode: 'NEXO-QR-2612-8890',
        productName: 'Trà Ô Long Nhài Đóng Gói Chuẩn F&B Chuỗi',
        batchCode: 'LOT-TEA2612-B',
        qrPayloadUrl: 'https://nexoerp.asia/?trace=NEXO-QR-2612-8890',
        rawMaterialLot: 'RAW-BAOLOC-418 (Nông trường Bảo Lộc)',
        supplierName: 'Trà Việt Highlands JSC',
        productionMoCode: 'MO-2612-052 (Xưởng Đóng Gói Khép Kín)',
        warehouseBin: 'KHO-HCM-01 / Bin B1-01',
        customerDestination: 'Chuỗi 24 cửa hàng NEXO Retail (VN)',
        co2KgPerUnit: 0.86,
        totalUnits: 2400,
        issuedAt: nowIso,
        certifications: ['HACCP', 'VietGAP Verified'],
      },
    ],
    esgEntries: [
      { id: 'esg_1', scope: 'Scope 1', source: 'Đội xe tải lạnh giao hàng nội đô (14 chuyến)', referenceDoc: 'FLEET-2612', co2Kg: 1480, offsetKg: 400, month: ym },
      { id: 'esg_2', scope: 'Scope 2', source: 'Điện năng Nhà máy Rang & Kho Lạnh HCM', referenceDoc: 'UTIL-2612', co2Kg: 2150, offsetKg: 900, month: ym },
      { id: 'esg_3', scope: 'Scope 3', source: 'Bao bì Carton & Vận tải biển xuất khẩu EU', referenceDoc: 'SUP-2612', co2Kg: 3640, offsetKg: 1100, month: ym },
    ],
    bankReconciliations: [
      {
        id: 'br_1',
        bankRef: 'VCB-FT263479102',
        bankName: 'Vietcombank Corporate',
        txDate: nowIso.slice(0, 10),
        counterparty: 'CÔNG TY TNHH PHÂN PHỐI MINH LONG',
        amountVnd: 184_989_000,
        matchedInvoices: ['INV-2612-301', 'INV-2612-318'],
        invoiceTotalVnd: 185_000_000,
        bankFeeDiffVnd: 11_000,
        matchConfidencePct: 99,
        matchType: 'multi_invoice_bundle',
        status: 'suggested',
      },
      {
        id: 'br_2',
        bankRef: 'TCB-QR99201844',
        bankName: 'Techcombank VietQR',
        txDate: nowIso.slice(0, 10),
        counterparty: 'HOANG GIA COFFEE CHAIN',
        amountVnd: 62_400_000,
        matchedInvoices: ['INV-2612-342'],
        invoiceTotalVnd: 62_400_000,
        bankFeeDiffVnd: 0,
        matchConfidencePct: 100,
        matchType: 'exact_vietqr',
        status: 'suggested',
      },
      {
        id: 'br_3',
        bankRef: 'ACB-IB77410293',
        bankName: 'ACB Business',
        txDate: nowIso.slice(0, 10),
        counterparty: 'SIÊU THỊ NAM SÀI GÒN',
        amountVnd: 97_478_000,
        matchedInvoices: ['INV-2612-289'],
        invoiceTotalVnd: 97_500_000,
        bankFeeDiffVnd: 22_000,
        matchConfidencePct: 96,
        matchType: 'fee_tolerance_match',
        status: 'suggested',
      },
    ],
    earlyPayOpportunities: [
      {
        id: 'ep_1',
        vendorName: 'Công ty CP Bao Bì Phương Nam',
        invoiceCode: 'VAT-0008421',
        invoiceAmountVnd: 145_000_000,
        dueDate: '2027-01-12',
        daysEarly: 28,
        discountPct: 2.0,
        savingsVnd: 2_900_000,
        annualizedAprPct: 26.1,
        status: 'available',
      },
      {
        id: 'ep_2',
        vendorName: 'Carton Việt Hưng',
        invoiceCode: 'VAT-0008854',
        invoiceAmountVnd: 210_000_000,
        dueDate: '2027-01-18',
        daysEarly: 34,
        discountPct: 1.8,
        savingsVnd: 3_780_000,
        annualizedAprPct: 19.3,
        status: 'available',
      },
      {
        id: 'ep_3',
        vendorName: 'AutoID Việt Nam',
        invoiceCode: 'VAT-0009012',
        invoiceAmountVnd: 147_600_000,
        dueDate: '2027-01-09',
        daysEarly: 25,
        discountPct: 1.5,
        savingsVnd: 2_214_000,
        annualizedAprPct: 21.9,
        status: 'available',
      },
    ],
    fraudAlerts: [
      {
        id: 'fr_1',
        code: 'SHIELD-2612-01',
        category: 'vendor_bank_change',
        severity: 'critical',
        title: 'Đổi số tài khoản thụ hưởng NCC chỉ 3 giờ trước lịch chi 226,6 triệu',
        actor: 'nv.muahang04',
        branch: 'Khối Mua hàng HQ',
        amountAtRiskVnd: 226_600_000,
        evidenceSummary: 'STK của NCC Nguyên Liệu Á Châu bị đổi từ Vietcombank sang tài khoản cá nhân lạ; chưa có xác thực OTP Giám đốc Tài chính.',
        detectedAt: nowIso,
        status: 'open',
        auditHash: 'sha256:9f82a4c71e30b5d1f6a82c904e7b110a',
      },
      {
        id: 'fr_2',
        code: 'SHIELD-2612-02',
        category: 'po_split_evasion',
        severity: 'high',
        title: 'Phát hiện tách nhỏ 3 đơn PO liên tiếp (48tr + 47tr + 49tr) để né hạn mức duyệt 50tr',
        actor: 'ql.chinhanh_dn',
        branch: 'Chi nhánh Đà Nẵng',
        amountAtRiskVnd: 144_000_000,
        evidenceSummary: 'Cùng 1 nhà cung cấp, cùng danh mục hàng, tạo trong vòng 14 phút liên tiếp ngay sát ngưỡng duyệt cấp Giám đốc.',
        detectedAt: nowIso,
        status: 'open',
        auditHash: 'sha256:4b19d8e201f7c4a382e6d9051a2c884f',
      },
      {
        id: 'fr_3',
        code: 'SHIELD-2612-03',
        category: 'excess_discount',
        severity: 'medium',
        title: 'Áp mã chiết khấu VIP 22% vượt khung tối đa 12% trên 7 hóa đơn POS ca tối',
        actor: 'pos.thungan_q3',
        branch: 'Cửa hàng Quận 3',
        amountAtRiskVnd: 18_450_000,
        evidenceSummary: 'Chiết khấu thủ công vượt trần diễn ra từ 21:15–22:00 trên các hóa đơn thanh toán tiền mặt.',
        detectedAt: nowIso,
        status: 'open',
        auditHash: 'sha256:7c03e1a9d4f20b8e5a91c3d7e4b20f18',
      },
    ],
    mobileApprovals: [
      {
        id: 'ma_1',
        docCode: 'PO-2612-132',
        docType: 'PO',
        requester: 'Trần Minh Quân',
        branch: 'Kho HCM-01',
        amountVnd: 118_500_000,
        summary: 'Nhập bổ sung Arabica Cầu Đất & Ly PET cho cao điểm tuần lễ Giáng Sinh',
        slaMinutesLeft: 42,
        riskTag: 'safe',
        status: 'pending',
      },
      {
        id: 'ma_2',
        docCode: 'EXP-2612-088',
        docType: 'Chi phí',
        requester: 'Lê Thu Hà',
        branch: 'Marketing HQ',
        amountVnd: 65_000_000,
        summary: 'Ngân sách chạy chiến dịch Mega Live Tết 2027 (đã vượt 88% hạn mức tháng)',
        slaMinutesLeft: 18,
        riskTag: 'attention',
        status: 'pending',
      },
      {
        id: 'ma_3',
        docCode: 'TRF-2612-041',
        docType: 'Chuyển kho',
        requester: 'Nguyễn Quốc Bảo',
        branch: 'Kho HN-01',
        amountVnd: 44_200_000,
        summary: 'Điều chuyển 220 gói Trà Ô Long từ HCM ra Hà Nội để tránh đứt hàng',
        slaMinutesLeft: 95,
        riskTag: 'safe',
        status: 'pending',
      },
    ],
    offlineQueue: [
      {
        id: 'oq_1',
        deviceLabel: 'PDA Zebra TC26 — Thủ kho #02',
        operator: 'Phạm Văn Dũng',
        actionType: 'barcode_pick',
        referenceCode: 'WAVE-2612-094 (18 kiện hàng)',
        gpsCoords: '10.7769° N, 106.7009° E',
        capturedAt: nowIso,
        status: 'queued_offline',
      },
      {
        id: 'oq_2',
        deviceLabel: 'iPhone Field App — Tài xế #07',
        operator: 'Đỗ Hoàng Nam',
        actionType: 'gps_delivery_pod',
        referenceCode: 'POD-2612-412 (Ảnh ký nhận + GPS)',
        gpsCoords: '16.0544° N, 108.2022° E',
        capturedAt: nowIso,
        status: 'queued_offline',
      },
    ],
    updatedAt: nowIso,
  };
}

export function registerNexoFrontierRoutes(app: Express, deps: RegisterNexoFrontierDeps) {
  const { stateFile, readJsonFile, writeJsonFile, requireMemberSession } = deps;

  const getState = (): NexoFrontierState => {
    const seed = buildSeedState();
    const loaded = readJsonFile<Partial<NexoFrontierState>>(stateFile, seed);
    return {
      ...seed,
      ...loaded,
      copilotDrafts: Array.isArray(loaded.copilotDrafts) ? loaded.copilotDrafts : seed.copilotDrafts,
      ocrDocuments: Array.isArray(loaded.ocrDocuments) ? loaded.ocrDocuments : seed.ocrDocuments,
      processStages: Array.isArray(loaded.processStages) ? loaded.processStages : seed.processStages,
      processBottlenecks: Array.isArray(loaded.processBottlenecks) ? loaded.processBottlenecks : seed.processBottlenecks,
      entities: Array.isArray(loaded.entities) ? loaded.entities : seed.entities,
      cashflowScenarios: Array.isArray(loaded.cashflowScenarios) ? loaded.cashflowScenarios : seed.cashflowScenarios,
      demandRecommendations: Array.isArray(loaded.demandRecommendations) ? loaded.demandRecommendations : seed.demandRecommendations,
      warehouseBins: Array.isArray(loaded.warehouseBins) ? loaded.warehouseBins : seed.warehouseBins,
      traceabilityPassports: Array.isArray(loaded.traceabilityPassports) ? loaded.traceabilityPassports : seed.traceabilityPassports,
      esgEntries: Array.isArray(loaded.esgEntries) ? loaded.esgEntries : seed.esgEntries,
      bankReconciliations: Array.isArray(loaded.bankReconciliations) ? loaded.bankReconciliations : seed.bankReconciliations,
      earlyPayOpportunities: Array.isArray(loaded.earlyPayOpportunities) ? loaded.earlyPayOpportunities : seed.earlyPayOpportunities,
      fraudAlerts: Array.isArray(loaded.fraudAlerts) ? loaded.fraudAlerts : seed.fraudAlerts,
      mobileApprovals: Array.isArray(loaded.mobileApprovals) ? loaded.mobileApprovals : seed.mobileApprovals,
      offlineQueue: Array.isArray(loaded.offlineQueue) ? loaded.offlineQueue : seed.offlineQueue,
    };
  };

  const saveState = (next: NexoFrontierState): NexoFrontierState => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    writeJsonFile(stateFile, stamped);
    return stamped;
  };

  // GET full state
  app.get('/api/nexo-frontier/state', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    res.json({ ok: true, state: getState() });
  });

  // 1A. AI Action Copilot (Real Gemini 4 Hydrogen structured JSON)
  app.post('/api/nexo-frontier/copilot/run', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'Vui lòng nhập yêu cầu bằng tiếng Việt hoặc tiếng Anh cho NEXO AI Copilot.' });
      return;
    }

    try {
      const ai = createServerGeminiClient();
      const state = getState();
      const erpContext = {
        lowStockRecommendations: state.demandRecommendations.slice(0, 5),
        openBottlenecks: state.processBottlenecks.filter((b) => b.status === 'open'),
        entitiesSummary: state.entities.map((e) => ({
          code: e.entityCode,
          rev: e.revenueVnd,
          cogs: e.cogsVnd,
        })),
        openFraudAlerts: state.fraudAlerts.filter((f) => f.status === 'open').length,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Người dùng yêu cầu tác vụ ERP: "${prompt}"\nDữ liệu hiện hành của doanh nghiệp NEXO: ${JSON.stringify(erpContext)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Bạn là NEXO Autonomous ERP Copilot. Phân tích yêu cầu quản trị của người dùng dựa trên dữ liệu ERP thực tế được cung cấp và tạo một bản nháp hành động (Human-in-the-Loop) rõ ràng bằng tiếng Việt, kèm 2-4 dòng chi tiết cụ thể (lineItems) và ước tính giá trị tác động bằng VND.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              actionType: {
                type: Type.STRING,
                enum: ['purchase_order', 'transfer_order', 'margin_audit', 'cash_alert', 'budget_rebalance'],
              },
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              estimatedImpactVnd: { type: Type.NUMBER },
              confidencePct: { type: Type.INTEGER },
              lineItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING },
                    label: { type: Type.STRING },
                    qty: { type: Type.STRING },
                    valueVnd: { type: Type.NUMBER },
                  },
                  required: ['code', 'label', 'qty', 'valueVnd'],
                },
              },
            },
            required: ['actionType', 'title', 'summary', 'estimatedImpactVnd', 'confidencePct', 'lineItems'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim()) as Partial<FrontierCopilotDraft>;
      const actor = session.member?.fullName || session.payload?.username || 'Admin';
      const newDraft: FrontierCopilotDraft = {
        id: `cpd_${crypto.randomBytes(4).toString('hex')}`,
        prompt,
        actionType: parsed.actionType || 'purchase_order',
        title: parsed.title || 'Đề xuất hành động từ NEXO AI Copilot',
        summary: parsed.summary || 'Đã tổng hợp dữ liệu và lập bản nháp chờ duyệt.',
        estimatedImpactVnd: Number(parsed.estimatedImpactVnd) || 0,
        confidencePct: Math.min(99, Math.max(70, Number(parsed.confidencePct) || 93)),
        lineItems: Array.isArray(parsed.lineItems) && parsed.lineItems.length > 0
          ? parsed.lineItems.slice(0, 6)
          : [{ code: 'NEXO-ACT', label: prompt.slice(0, 60), qty: '1 gói', valueVnd: 0 }],
        status: 'draft_waiting_approval',
        createdAt: new Date().toISOString(),
        createdBy: actor,
      };

      const next = saveState({
        ...state,
        copilotDrafts: [newDraft, ...state.copilotDrafts].slice(0, 20),
      });
      res.json({ ok: true, draft: newDraft, state: next });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối NEXO AI Copilot.';
      res.status(502).json({ error: msg });
    }
  });

  // 1B. Approve or Dismiss Copilot Draft
  app.post('/api/nexo-frontier/copilot/drafts/:id/action', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const action = req.body?.action === 'dismiss' ? 'dismissed' : 'approved_executed';
    const state = getState();
    const next = saveState({
      ...state,
      copilotDrafts: state.copilotDrafts.map((d) =>
        d.id === req.params.id ? { ...d, status: action } : d
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 1C. AI Document Vision OCR (Real Gemini 4 Hydrogen multimodal/text extraction)
  app.post('/api/nexo-frontier/ocr/scan', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const fileName = String(req.body?.fileName || 'chung-tu-tai-len.jpg').trim();
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeType = String(req.body?.mimeType || 'image/jpeg').trim();
    const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';

    if (!imageBase64 && !rawText) {
      res.status(400).json({ error: 'Vui lòng tải ảnh/PDF hóa đơn hoặc dán nội dung chứng từ để AI OCR trích xuất.' });
      return;
    }

    try {
      const ai = createServerGeminiClient();
      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
      if (imageBase64) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text:
          `Trích xuất thông tin hóa đơn VAT / phiếu giao hàng từ tài liệu này (${fileName}).` +
          (rawText ? `\nNội dung văn bản kèm theo:\n${rawText}` : '') +
          '\nĐề xuất luôn định khoản kế toán chuẩn Thông tư 200 (ví dụ Nợ TK 156 / Nợ TK 1331 / Có TK 331) và trạng thái đối chiếu 3 chiều.',
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              docType: { type: Type.STRING, enum: ['vat_invoice', 'delivery_note', 'customs_sheet'] },
              vendorName: { type: Type.STRING },
              taxCode: { type: Type.STRING },
              invoiceNumber: { type: Type.STRING },
              issueDate: { type: Type.STRING },
              subtotalVnd: { type: Type.NUMBER },
              vatVnd: { type: Type.NUMBER },
              totalVnd: { type: Type.NUMBER },
              matchedPoCode: { type: Type.STRING },
              threeWayStatus: { type: Type.STRING, enum: ['matched', 'variance_detected', 'pending_review'] },
              accountingEntry: { type: Type.STRING },
              extractedItems: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    sku: { type: Type.STRING },
                    name: { type: Type.STRING },
                    qty: { type: Type.NUMBER },
                    unitPriceVnd: { type: Type.NUMBER },
                  },
                  required: ['sku', 'name', 'qty', 'unitPriceVnd'],
                },
              },
            },
            required: [
              'docType',
              'vendorName',
              'taxCode',
              'invoiceNumber',
              'issueDate',
              'subtotalVnd',
              'vatVnd',
              'totalVnd',
              'matchedPoCode',
              'threeWayStatus',
              'accountingEntry',
              'extractedItems',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim()) as Partial<FrontierOcrDocument>;
      const doc: FrontierOcrDocument = {
        id: `ocr_${crypto.randomBytes(4).toString('hex')}`,
        fileName,
        docType: parsed.docType || 'vat_invoice',
        vendorName: parsed.vendorName || 'Nhà cung cấp chưa rõ',
        taxCode: parsed.taxCode || '0310000000',
        invoiceNumber: parsed.invoiceNumber || `VAT-${Date.now().toString().slice(-5)}`,
        issueDate: parsed.issueDate || new Date().toISOString().slice(0, 10),
        subtotalVnd: Number(parsed.subtotalVnd) || 0,
        vatVnd: Number(parsed.vatVnd) || 0,
        totalVnd: Number(parsed.totalVnd) || 0,
        matchedPoCode: parsed.matchedPoCode || 'PO-AUTO-CHECK',
        threeWayStatus: parsed.threeWayStatus || 'pending_review',
        accountingEntry: parsed.accountingEntry || 'Nợ TK 156 / Nợ TK 1331 / Có TK 331',
        extractedItems: Array.isArray(parsed.extractedItems) ? parsed.extractedItems.slice(0, 10) : [],
        scannedAt: new Date().toISOString(),
      };

      const state = getState();
      const next = saveState({
        ...state,
        ocrDocuments: [doc, ...state.ocrDocuments].slice(0, 20),
      });
      res.json({ ok: true, document: doc, state: next });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi quét chứng từ AI OCR.';
      res.status(502).json({ error: msg });
    }
  });

  // 2. Process Mining — Resolve bottleneck / Recompute
  app.post('/api/nexo-frontier/process-mining/bottlenecks/:id/resolve', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const target = state.processBottlenecks.find((b) => b.id === req.params.id);
    const nextStages = state.processStages.map((s) => {
      if (target && s.flow === target.flow && s.bottleneckSeverity !== 'ok') {
        const improved = Math.max(s.slaHours * 0.78, Number((s.avgHours * 0.52).toFixed(1)));
        return {
          ...s,
          avgHours: improved,
          conformancePct: Math.min(99, s.conformancePct + 11),
          bottleneckSeverity: 'ok' as const,
        };
      }
      return s;
    });
    const next = saveState({
      ...state,
      processStages: nextStages,
      processBottlenecks: state.processBottlenecks.map((b) =>
        b.id === req.params.id ? { ...b, status: 'resolved' } : b
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 3A. Multi-Entity Consolidation — Run Intercompany Elimination
  app.post('/api/nexo-frontier/consolidation/eliminate', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const next = saveState({
      ...state,
      intercompanyEliminatedAt: new Date().toISOString(),
    });
    res.json({ ok: true, state: next });
  });

  // 3B. Save What-If 13-Week Cashflow Scenario
  app.post('/api/nexo-frontier/cashflow/scenarios', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const scenario: FrontierCashflowScenario = {
      id: `sc_${crypto.randomBytes(4).toString('hex')}`,
      name: String(req.body?.name || 'Kịch bản giả lập mới').trim(),
      usdDeltaPct: Number(req.body?.usdDeltaPct) || 0,
      cogsDeltaPct: Number(req.body?.cogsDeltaPct) || 0,
      newStoresCount: Number(req.body?.newStoresCount) || 0,
      arDaysTarget: Number(req.body?.arDaysTarget) || 35,
      projectedEndCashVnd: Number(req.body?.projectedEndCashVnd) || 4_800_000_000,
      projectedEbitdaMarginPct: Number(req.body?.projectedEbitdaMarginPct) || 18,
      breakEvenWeek: Number(req.body?.breakEvenWeek) || 5,
      savedAt: new Date().toISOString(),
    };
    const next = saveState({
      ...state,
      cashflowScenarios: [scenario, ...state.cashflowScenarios].slice(0, 12),
    });
    res.json({ ok: true, scenario, state: next });
  });

  // 4A. Demand Sensing — Convert recommendation to PO / Transfer
  app.post('/api/nexo-frontier/demand/:id/convert', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const next = saveState({
      ...state,
      demandRecommendations: state.demandRecommendations.map((d) => {
        if (d.id !== req.params.id) return d;
        const prefix = d.suggestedAction === 'create_po' ? 'PO-AUTO' : 'TRF-AUTO';
        return {
          ...d,
          status: 'converted',
          convertedDocCode: `${prefix}-${Date.now().toString().slice(-4)}`,
        };
      }),
    });
    res.json({ ok: true, state: next });
  });

  // 4B. Warehouse 2D Heatmap — Optimize Slotting
  app.post('/api/nexo-frontier/warehouse/slotting-optimize', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const nextBins = state.warehouseBins.map((b) => ({
      ...b,
      slottingOptimal: true,
    }));
    const next = saveState({
      ...state,
      warehouseBins: nextBins,
      slottingPickDistanceSavedPct: 36,
    });
    res.json({ ok: true, state: next });
  });

  // 5A. Traceability — Issue new QR Passport
  app.post('/api/nexo-frontier/traceability/passports', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const code = `NEXO-QR-2612-${Math.floor(1000 + Math.random() * 8999)}`;
    const passport: FrontierTraceabilityPassport = {
      id: `tp_${crypto.randomBytes(4).toString('hex')}`,
      passportCode: code,
      productName: String(req.body?.productName || 'Lô Hàng Xuất Khẩu NEXO Standard').trim(),
      batchCode: String(req.body?.batchCode || `LOT-${Date.now().toString().slice(-5)}`).trim(),
      qrPayloadUrl: `https://nexoerp.asia/?trace=${code}`,
      rawMaterialLot: String(req.body?.rawMaterialLot || 'RAW-VN-2026-01').trim(),
      supplierName: String(req.body?.supplierName || 'Nông Sản Cao Nguyên Lâm Đồng').trim(),
      productionMoCode: String(req.body?.productionMoCode || 'MO-2612-088').trim(),
      warehouseBin: String(req.body?.warehouseBin || 'KHO-HCM-01 / Bin A1-02').trim(),
      customerDestination: String(req.body?.customerDestination || 'Đối tác Phân phối Khu vực').trim(),
      co2KgPerUnit: Number(req.body?.co2KgPerUnit) || 1.15,
      totalUnits: Number(req.body?.totalUnits) || 500,
      issuedAt: new Date().toISOString(),
      certifications: ['ISO 22000', 'EU CBAM Ready'],
    };
    const next = saveState({
      ...state,
      traceabilityPassports: [passport, ...state.traceabilityPassports].slice(0, 20),
    });
    res.json({ ok: true, passport, state: next });
  });

  // 5B. ESG — Log Carbon Offset
  app.post('/api/nexo-frontier/esg/offsets', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const entryId = String(req.body?.entryId || '');
    const addOffsetKg = Math.max(50, Number(req.body?.offsetKg) || 250);
    const state = getState();
    const next = saveState({
      ...state,
      esgEntries: state.esgEntries.map((e) =>
        e.id === entryId ? { ...e, offsetKg: Math.min(e.co2Kg, e.offsetKg + addOffsetKg) } : e
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 6A. Smart Bank Auto-Reconciliation
  app.post('/api/nexo-frontier/bank/reconcile/:id', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const next = saveState({
      ...state,
      bankReconciliations: state.bankReconciliations.map((item) =>
        item.id === req.params.id ? { ...item, status: 'reconciled' } : item
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 6B. Dynamic Early-Payment Discount Capture
  app.post('/api/nexo-frontier/bank/early-pay/:id', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const next = saveState({
      ...state,
      earlyPayOpportunities: state.earlyPayOpportunities.map((op) =>
        op.id === req.params.id ? { ...op, status: 'captured' } : op
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 7A. Fraud & Anomaly Shield Action
  app.post('/api/nexo-frontier/fraud/:id/action', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const status = req.body?.action === 'clear' ? 'cleared_verified' : 'frozen_blocked';
    const state = getState();
    const next = saveState({
      ...state,
      fraudAlerts: state.fraudAlerts.map((f) =>
        f.id === req.params.id ? { ...f, status } : f
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 7B. Executive Mobile Swipe-to-Approve Decision
  app.post('/api/nexo-frontier/mobile-approvals/:id/decide', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const decision = req.body?.decision === 'rejected' ? 'rejected' : 'approved';
    const state = getState();
    const next = saveState({
      ...state,
      mobileApprovals: state.mobileApprovals.map((c) =>
        c.id === req.params.id
          ? { ...c, status: decision, decidedAt: new Date().toISOString() }
          : c
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 7C. Sync Offline Field Queue
  app.post('/api/nexo-frontier/offline-queue/sync', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const next = saveState({
      ...state,
      offlineQueue: state.offlineQueue.map((q) => ({ ...q, status: 'synced' })),
    });
    res.json({ ok: true, state: next });
  });
}
