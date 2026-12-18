import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import type { NexoTier1State } from '../../src/nexo-erp/types/nexoTier1.ts';

interface MemberSessionInfo {
  payload?: { username?: string; role?: string };
  member?: { username?: string; fullName?: string; role?: string };
}

interface RegisterNexoTier1Deps {
  stateFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: <T>(filePath: string, data: T) => void;
  requireMemberSession: (req: Request, res: Response) => MemberSessionInfo | null;
}

function buildSeedState(): NexoTier1State {
  const nowIso = new Date().toISOString();
  const ym = nowIso.slice(0, 7);
  return {
    threeWayMatches: [
      {
        id: 'twm_1',
        code: '3WM-2612-001',
        poCode: 'PO-2612-104',
        grnCode: 'PNK-2612-208',
        invoiceCode: 'VAT-0008421',
        vendorName: 'Công ty CP Bao Bì Phương Nam',
        poAmountVnd: 145_000_000,
        grnAmountVnd: 145_000_000,
        invoiceAmountVnd: 145_000_000,
        variancePct: 0,
        status: 'matched',
        note: 'Khớp 100% số lượng & đơn giá PO ↔ Nhập kho ↔ HĐĐT',
        updatedAt: nowIso,
      },
      {
        id: 'twm_2',
        code: '3WM-2612-002',
        poCode: 'PO-2612-109',
        grnCode: 'PNK-2612-215',
        invoiceCode: 'VAT-0009112',
        vendorName: 'TNHH Nguyên Liệu Thực Phẩm Á Châu',
        poAmountVnd: 220_000_000,
        grnAmountVnd: 211_200_000,
        invoiceAmountVnd: 226_600_000,
        variancePct: 7.3,
        status: 'blocked_variance',
        note: 'Tự động KHÓA CHI: Hóa đơn cao hơn thực nhập 7,3% (vượt ngưỡng dung sai 2%).',
        updatedAt: nowIso,
      },
      {
        id: 'twm_3',
        code: '3WM-2612-003',
        poCode: 'PO-2612-097',
        grnCode: 'PNK-2612-192',
        invoiceCode: 'VAT-0007890',
        vendorName: 'TNHH Thiết Bị Lạnh & Kệ Kho Tân Tiến',
        poAmountVnd: 86_500_000,
        grnAmountVnd: 86_500_000,
        invoiceAmountVnd: 86_500_000,
        variancePct: 0,
        status: 'paid',
        note: 'Đã duyệt chi tự động qua lệnh chuyển khoản ngân hàng.',
        updatedAt: nowIso,
      },
    ],
    rfqComparisons: [
      {
        id: 'rfq_1',
        code: 'RFQ-2612-018',
        itemName: 'Thùng Carton 5 lớp in logo NEXO (40×30×25cm)',
        qty: 10000,
        unit: 'Thùng',
        status: 'open',
        quotes: [
          { vendorName: 'Bao Bì Phương Nam', unitPriceVnd: 11_400, leadDays: 5, otifScore: 96, warrantyMonths: 12 },
          { vendorName: 'In Ấn Đông Á', unitPriceVnd: 10_950, leadDays: 9, otifScore: 84, warrantyMonths: 6 },
          { vendorName: 'Carton Việt Hưng', unitPriceVnd: 11_800, leadDays: 4, otifScore: 98, warrantyMonths: 12 },
        ],
      },
      {
        id: 'rfq_2',
        code: 'RFQ-2612-021',
        itemName: 'Máy quét mã vạch PDA 2D chuẩn kho lạnh IP65',
        qty: 18,
        unit: 'Máy',
        status: 'open',
        quotes: [
          { vendorName: 'AutoID Việt Nam', unitPriceVnd: 8_200_000, leadDays: 3, otifScore: 95, warrantyMonths: 24 },
          { vendorName: 'TechScan Asia', unitPriceVnd: 7_850_000, leadDays: 7, otifScore: 91, warrantyMonths: 18 },
          { vendorName: 'SmartPOS Pro', unitPriceVnd: 8_450_000, leadDays: 2, otifScore: 97, warrantyMonths: 24 },
        ],
      },
    ],
    vendorScorecards: [
      { id: 'vs_1', vendorName: 'Carton Việt Hưng', onTimePct: 99, inFullPct: 98, defectPct: 0.4, otifScore: 98, totalSpendVnd: 1_420_000_000, tier: 'strategic' },
      { id: 'vs_2', vendorName: 'Bao Bì Phương Nam', onTimePct: 96, inFullPct: 97, defectPct: 0.8, otifScore: 96, totalSpendVnd: 2_180_000_000, tier: 'strategic' },
      { id: 'vs_3', vendorName: 'AutoID Việt Nam', onTimePct: 95, inFullPct: 95, defectPct: 0.5, otifScore: 95, totalSpendVnd: 640_000_000, tier: 'preferred' },
      { id: 'vs_4', vendorName: 'Nguyên Liệu Á Châu', onTimePct: 81, inFullPct: 86, defectPct: 2.9, otifScore: 79, totalSpendVnd: 980_000_000, tier: 'watch' },
    ],
    budgets: [
      { id: 'bg_1', department: 'Marketing & Performance Ads', costCenter: 'CC-MKT-01', period: ym, budgetVnd: 350_000_000, actualVnd: 298_500_000, committedVnd: 32_000_000, hardBlockOnExceed: true },
      { id: 'bg_2', department: 'Vận hành Kho 3PL & Logistics', costCenter: 'CC-OPS-02', period: ym, budgetVnd: 480_000_000, actualVnd: 364_000_000, committedVnd: 45_000_000, hardBlockOnExceed: true },
      { id: 'bg_3', department: 'Mở mới & Bảo trì Chuỗi POS', costCenter: 'CC-RET-03', period: ym, budgetVnd: 260_000_000, actualVnd: 244_000_000, committedVnd: 10_000_000, hardBlockOnExceed: false },
      { id: 'bg_4', department: 'Công nghệ & Hạ tầng Cloud', costCenter: 'CC-IT-04', period: ym, budgetVnd: 140_000_000, actualVnd: 92_000_000, committedVnd: 18_000_000, hardBlockOnExceed: true },
    ],
    fixedAssets: [
      { id: 'fa_1', code: 'TSCD-211-001', name: 'Hệ thống Kho Lạnh & Kệ Selective 4 tầng', category: 'Máy móc thiết bị (TK 211)', acquisitionCostVnd: 1_200_000_000, accumulatedDepVnd: 280_000_000, usefulLifeMonths: 60, monthlyDepVnd: 20_000_000, lastDepMonth: '2026-11', status: 'active' },
      { id: 'fa_2', code: 'TSCD-211-002', name: 'Đội xe tải lạnh giao hàng 2.5 tấn (02 chiếc)', category: 'Phương tiện vận tải (TK 211)', acquisitionCostVnd: 1_680_000_000, accumulatedDepVnd: 420_000_000, usefulLifeMonths: 72, monthlyDepVnd: 23_333_333, lastDepMonth: '2026-11', status: 'active' },
      { id: 'fa_3', code: 'CCDC-242-014', name: 'Bộ 24 Máy POS Cảm ứng 2 Màn hình & KDS Bếp', category: 'Công cụ dụng cụ (TK 242)', acquisitionCostVnd: 360_000_000, accumulatedDepVnd: 135_000_000, usefulLifeMonths: 24, monthlyDepVnd: 15_000_000, lastDepMonth: '2026-11', status: 'active' },
    ],
    fxPositions: [
      { id: 'fx_1', currency: 'USD', balanceForeign: 48_500, bookRateVnd: 25_200, marketRateVnd: 25_480, unrealizedGainLossVnd: 13_580_000, lastRevaluedAt: nowIso },
      { id: 'fx_2', currency: 'EUR', balanceForeign: 14_200, bookRateVnd: 27_150, marketRateVnd: 26_920, unrealizedGainLossVnd: -3_266_000, lastRevaluedAt: nowIso },
      { id: 'fx_3', currency: 'CNY', balanceForeign: 185_000, bookRateVnd: 3_490, marketRateVnd: 3_530, unrealizedGainLossVnd: 7_400_000, lastRevaluedAt: nowIso },
      { id: 'fx_4', currency: 'SGD', balanceForeign: 22_000, bookRateVnd: 18_750, marketRateVnd: 18_960, unrealizedGainLossVnd: 4_620_000, lastRevaluedAt: nowIso },
    ],
    workflowRules: [
      {
        id: 'wf_1',
        name: 'Chặn bán dưới biên lợi nhuận & Leo thang CEO',
        triggerEntity: 'sales_order',
        conditionSummary: 'Giá trị đơn > 200 triệu HOẶC Biên lợi nhuận gộp < 12%',
        actionSummary: 'Khóa xác nhận đơn → Gửi duyệt GĐ Kinh doanh → Quá 4h tự chuyển CEO',
        escalationHours: 4,
        approverRole: 'Giám đốc Kinh doanh / CEO',
        active: true,
        runsCount: 42,
      },
      {
        id: 'wf_2',
        name: 'Kiểm soát 3-Way Match Mua hàng tự động',
        triggerEntity: 'purchase_order',
        conditionSummary: 'Chênh lệch Hóa đơn VAT vs Thực nhập kho > 2%',
        actionSummary: 'Khóa lệnh chi tiền + Gửi cảnh báo Kế toán trưởng & Thu mua',
        escalationHours: 2,
        approverRole: 'Kế toán trưởng',
        active: true,
        runsCount: 19,
      },
      {
        id: 'wf_3',
        name: 'Cảnh báo Ngân sách phòng ban chạm 90%',
        triggerEntity: 'expense',
        conditionSummary: 'Tổng chi thực tế + cam kết >= 90% ngân sách tháng',
        actionSummary: 'Yêu cầu duyệt CFO & bắn thông báo Zalo/Email tức thời',
        escalationHours: 6,
        approverRole: 'Giám đốc Tài chính (CFO)',
        active: true,
        runsCount: 27,
      },
    ],
    customFields: [
      { id: 'cf_1', entity: 'customer', fieldKey: 'kenh_phan_phoi', label: 'Phân hạng Kênh (GT / MT / Horeca)', fieldType: 'select', required: true, options: ['GT Truyền thống', 'MT Siêu thị', 'Horeca F&B'] },
      { id: 'cf_2', entity: 'product', fieldKey: 'nhiet_do_bao_quan', label: 'Nhiệt độ bảo quản chuẩn (°C)', fieldType: 'text', required: false },
      { id: 'cf_3', entity: 'sales_order', fieldKey: 'ma_hop_dong_khung', label: 'Mã Hợp đồng Khung B2B', fieldType: 'text', required: false },
      { id: 'cf_4', entity: 'vendor', fieldKey: 'chung_nhan_iso', label: 'Đạt chuẩn ISO / HACCP', fieldType: 'boolean', required: true },
    ],
    workCenters: [
      { id: 'wc_1', code: 'WC-ROAST-01', name: 'Dây chuyền Rang xay & Đóng gói Tự động #1', status: 'running', availabilityPct: 94, performancePct: 91, qualityPct: 98.5, oeePct: 84.3, currentMoCode: 'MO-2612-081' },
      { id: 'wc_2', code: 'WC-BOTTLE-02', name: 'Dây chuyền Chiết rót Trà & Dán nhãn #2', status: 'running', availabilityPct: 91, performancePct: 88, qualityPct: 99.1, oeePct: 79.4, currentMoCode: 'MO-2612-084' },
      { id: 'wc_3', code: 'WC-PACK-03', name: 'Trạm Đóng thùng Carton & Cân kiểm tra #3', status: 'idle', availabilityPct: 96, performancePct: 93, qualityPct: 99.6, oeePct: 88.9 },
    ],
    shopFloorOps: [
      {
        id: 'sf_1',
        moCode: 'MO-2612-081',
        productName: 'Cà phê Arabica Cầu Đất Rang Mộc (500g)',
        workCenterCode: 'WC-ROAST-01',
        operationName: 'Công đoạn 1: Rang chuẩn vị & Hạ nhiệt nhanh',
        plannedQty: 1200,
        completedQty: 860,
        scrapQty: 12,
        plannedMinutes: 240,
        actualMinutes: 178,
        standardCostVnd: 114_000_000,
        actualCostVnd: 116_200_000,
        status: 'running',
        operatorName: 'Tổ trưởng Nguyễn Văn Hùng',
      },
      {
        id: 'sf_2',
        moCode: 'MO-2612-084',
        productName: 'Trà Đào Cam Sả Đóng Chai (Thùng 24 chai)',
        workCenterCode: 'WC-BOTTLE-02',
        operationName: 'Công đoạn 2: Chiết rót tiệt trùng UHT & In Date',
        plannedQty: 800,
        completedQty: 420,
        scrapQty: 5,
        plannedMinutes: 180,
        actualMinutes: 102,
        standardCostVnd: 92_000_000,
        actualCostVnd: 90_800_000,
        status: 'running',
        operatorName: 'Tổ trưởng Trần Minh Tâm',
      },
      {
        id: 'sf_3',
        moCode: 'MO-2612-089',
        productName: 'Combo Quà Tết Doanh Nghiệp NEXO Gold',
        workCenterCode: 'WC-PACK-03',
        operationName: 'Công đoạn 3: Lắp ráp hộp quà & Dán tem truy xuất QR',
        plannedQty: 500,
        completedQty: 0,
        scrapQty: 0,
        plannedMinutes: 150,
        actualMinutes: 0,
        standardCostVnd: 175_000_000,
        actualCostVnd: 0,
        status: 'queued',
        operatorName: 'Tổ đóng gói Ca Chiều',
      },
    ],
    marketplaceSettlements: [
      {
        id: 'ms_1',
        channel: 'Shopee',
        batchCode: 'SHP-2612-W2',
        period: '08/12 – 14/12',
        ordersCount: 1_240,
        grossSalesVnd: 412_800_000,
        platformFeeVnd: 37_152_000,
        shippingVoucherVnd: 14_200_000,
        returnDeductionVnd: 9_400_000,
        netPayoutVnd: 352_048_000,
        status: 'pending',
      },
      {
        id: 'ms_2',
        channel: 'TikTok Shop',
        batchCode: 'TTS-2612-W2',
        period: '08/12 – 14/12',
        ordersCount: 985,
        grossSalesVnd: 328_500_000,
        platformFeeVnd: 26_280_000,
        shippingVoucherVnd: 11_800_000,
        returnDeductionVnd: 12_100_000,
        netPayoutVnd: 278_320_000,
        status: 'pending',
      },
      {
        id: 'ms_3',
        channel: 'GHN COD',
        batchCode: 'GHN-COD-2612-12',
        period: '01/12 – 12/12',
        ordersCount: 642,
        grossSalesVnd: 246_000_000,
        platformFeeVnd: 15_900_000,
        shippingVoucherVnd: 0,
        returnDeductionVnd: 4_800_000,
        netPayoutVnd: 225_300_000,
        status: 'reconciled',
      },
    ],
    apiKeys: [
      {
        id: 'ak_1',
        name: 'Shopee & TikTok Omnichannel Sync',
        keyPrefix: 'nx_live_9f8a••••3c1d',
        scopes: ['orders:read', 'orders:write', 'inventory:sync'],
        createdAt: '2026-10-15T08:00:00.000Z',
        lastUsedAt: nowIso,
        active: true,
      },
      {
        id: 'ak_2',
        name: 'BI Warehouse PowerBI Connector',
        keyPrefix: 'nx_live_4b2e••••7a90',
        scopes: ['reports:read', 'ledger:read'],
        createdAt: '2026-11-02T09:30:00.000Z',
        lastUsedAt: nowIso,
        active: true,
      },
    ],
    webhooks: [
      {
        id: 'wh_1',
        url: 'https://hooks.nexoerp.asia/erp/order-events',
        event: 'order.created',
        secretHint: 'whsec_••••a82f',
        active: true,
        lastStatus: 200,
        lastFiredAt: nowIso,
      },
      {
        id: 'wh_2',
        url: 'https://hooks.nexoerp.asia/wms/low-stock-alert',
        event: 'stock.low',
        secretHint: 'whsec_••••d41c',
        active: true,
        lastStatus: 200,
        lastFiredAt: nowIso,
      },
    ],
    recurringContracts: [
      {
        id: 'rc_1',
        code: 'HD-SUB-2601',
        customerName: 'Chuỗi Nhà thuốc An Khang (42 điểm)',
        planTitle: 'Thuê kho lạnh 3PL + Phân phối định kỳ hàng tháng',
        billingCycle: 'monthly',
        amountVnd: 85_000_000,
        nextInvoiceDate: '2026-12-25',
        autoRenew: true,
        status: 'renewal_due',
        invoicesIssued: 11,
      },
      {
        id: 'rc_2',
        code: 'HD-SUB-2604',
        customerName: 'Tập đoàn Khách sạn Sài Gòn Bay',
        planTitle: 'Cung ứng cà phê hạt & bảo trì máy pha định kỳ (Quý)',
        billingCycle: 'quarterly',
        amountVnd: 162_000_000,
        nextInvoiceDate: '2027-01-01',
        autoRenew: true,
        status: 'active',
        invoicesIssued: 4,
      },
      {
        id: 'rc_3',
        code: 'HD-SUB-2609',
        customerName: 'Hệ thống Siêu thị Mini Mart 24h',
        planTitle: 'Gói bảo trì POS & Hỗ trợ SLA 24/7 hằng năm',
        billingCycle: 'annual',
        amountVnd: 240_000_000,
        nextInvoiceDate: '2026-12-31',
        autoRenew: true,
        status: 'renewal_due',
        invoicesIssued: 1,
      },
    ],
    projects: [
      {
        id: 'pj_1',
        code: 'PRJ-2612-01',
        name: 'Triển khai Chuỗi 15 Cửa hàng F&B Khu vực Miền Nam',
        clientName: 'Sài Gòn Coffee Holdings',
        budgetRevenueVnd: 680_000_000,
        billedRevenueVnd: 510_000_000,
        laborHoursLogged: 412,
        laborCostVnd: 185_400_000,
        directExpenseVnd: 142_000_000,
        progressPct: 78,
        status: 'active',
      },
      {
        id: 'pj_2',
        code: 'PRJ-2612-02',
        name: 'Thiết lập Kho Lạnh 3PL 3.000m² KCN VSIP Bình Dương',
        clientName: 'VinaFresh Logistics',
        budgetRevenueVnd: 1_250_000_000,
        billedRevenueVnd: 875_000_000,
        laborHoursLogged: 690,
        laborCostVnd: 345_000_000,
        directExpenseVnd: 468_000_000,
        progressPct: 68,
        status: 'at_risk',
      },
    ],
    updatedAt: nowIso,
  };
}

function advanceDate(isoDate: string, cycle: 'monthly' | 'quarterly' | 'annual'): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return new Date().toISOString().slice(0, 10);
  if (cycle === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (cycle === 'quarterly') dt.setUTCMonth(dt.getUTCMonth() + 3);
  else dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  return dt.toISOString().slice(0, 10);
}

export function registerNexoTier1Routes(app: Express, deps: RegisterNexoTier1Deps) {
  const loadState = (): NexoTier1State => {
    const raw = deps.readJsonFile<NexoTier1State | null>(deps.stateFile, null);
    if (raw && Array.isArray(raw.threeWayMatches) && Array.isArray(raw.budgets)) {
      return raw;
    }
    const seed = buildSeedState();
    deps.writeJsonFile(deps.stateFile, seed);
    return seed;
  };

  const saveState = (next: NexoTier1State) => {
    next.updatedAt = new Date().toISOString();
    deps.writeJsonFile(deps.stateFile, next);
    return next;
  };

  app.get('/api/nexo-tier1/state', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    res.json({ ok: true, state: loadState() });
  });

  // 1A. 3-Way Match Action
  app.post('/api/nexo-tier1/three-way/:id/action', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const action = String(req.body?.action || '');
    const note = String(req.body?.note || '').trim().slice(0, 240);
    const state = loadState();
    const target = state.threeWayMatches.find((m) => m.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy hồ sơ đối chiếu 3 chiều.' });
      return;
    }
    const actor = session.member?.fullName || session.member?.username || session.payload?.username || 'Admin';
    if (action === 'approve_override') {
      target.status = 'approved_override';
      target.note = note || `Đã duyệt ngoại lệ chênh lệch bởi ${actor}.`;
    } else if (action === 'mark_paid') {
      target.status = 'paid';
      target.note = note || `Đã giải ngân thanh toán NCC bởi ${actor}.`;
    } else if (action === 'block') {
      target.status = 'blocked_variance';
      target.note = note || `Đã tạm khóa thanh toán để kiểm tra lại với NCC (${actor}).`;
    } else {
      res.status(400).json({ error: 'Hành động không hợp lệ.' });
      return;
    }
    target.updatedAt = new Date().toISOString();
    res.json({ ok: true, state: saveState(state) });
  });

  // 1B. Award RFQ Quote -> Create PO & 3-Way Match Entry
  app.post('/api/nexo-tier1/rfqs/:id/award', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const vendorName = String(req.body?.vendorName || '').trim();
    const state = loadState();
    const rfq = state.rfqComparisons.find((r) => r.id === req.params.id);
    if (!rfq) {
      res.status(404).json({ error: 'Không tìm thấy bảng so sánh báo giá RFQ.' });
      return;
    }
    const quote = rfq.quotes.find((q) => q.vendorName === vendorName);
    if (!quote) {
      res.status(400).json({ error: 'Vui lòng chọn nhà cung cấp hợp lệ trong bảng báo giá.' });
      return;
    }
    rfq.selectedVendor = quote.vendorName;
    rfq.status = 'awarded';
    const total = Math.round(quote.unitPriceVnd * rfq.qty);
    const seq = state.threeWayMatches.length + 1;
    state.threeWayMatches.unshift({
      id: `twm_${Date.now().toString(36)}`,
      code: `3WM-2612-${String(seq).padStart(3, '0')}`,
      poCode: `PO-2612-${110 + seq}`,
      grnCode: `PNK-CHO-${110 + seq}`,
      invoiceCode: `VAT-CHO-${110 + seq}`,
      vendorName: quote.vendorName,
      poAmountVnd: total,
      grnAmountVnd: total,
      invoiceAmountVnd: total,
      variancePct: 0,
      status: 'matched',
      note: `Tạo tự động từ chốt thầu ${rfq.code} (${rfq.qty.toLocaleString('vi-VN')} ${rfq.unit} · giao ${quote.leadDays} ngày).`,
      updatedAt: new Date().toISOString(),
    });
    res.json({ ok: true, state: saveState(state) });
  });

  // 2A. Budget Guard Spend & Hard-Block Toggle
  app.post('/api/nexo-tier1/budgets/:id/spend', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const amountVnd = Math.round(Number(req.body?.amountVnd) || 0);
    if (amountVnd <= 0) {
      res.status(400).json({ error: 'Số tiền đề nghị chi phải lớn hơn 0.' });
      return;
    }
    const state = loadState();
    const bg = state.budgets.find((b) => b.id === req.params.id);
    if (!bg) {
      res.status(404).json({ error: 'Không tìm thấy dòng ngân sách.' });
      return;
    }
    const projected = bg.actualVnd + bg.committedVnd + amountVnd;
    if (bg.hardBlockOnExceed && projected > bg.budgetVnd) {
      res.status(409).json({
        error: `BỊ CHẶN NGÂN SÁCH: Khoản chi ${amountVnd.toLocaleString('vi-VN')} đ làm tổng chi (${projected.toLocaleString('vi-VN')} đ) vượt hạn mức ${bg.department} (${bg.budgetVnd.toLocaleString('vi-VN')} đ).`,
      });
      return;
    }
    bg.actualVnd += amountVnd;
    res.json({ ok: true, state: saveState(state) });
  });

  app.patch('/api/nexo-tier1/budgets/:id/guard', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const state = loadState();
    const bg = state.budgets.find((b) => b.id === req.params.id);
    if (!bg) {
      res.status(404).json({ error: 'Không tìm thấy dòng ngân sách.' });
      return;
    }
    bg.hardBlockOnExceed = !bg.hardBlockOnExceed;
    res.json({ ok: true, state: saveState(state) });
  });

  // 2B. Run Monthly Batch Fixed Asset Depreciation
  app.post('/api/nexo-tier1/assets/run-depreciation', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const state = loadState();
    const currentMonth = new Date().toISOString().slice(0, 7);
    let postedTotalVnd = 0;
    let assetsUpdated = 0;
    for (const asset of state.fixedAssets) {
      if (asset.status !== 'active') continue;
      const remaining = Math.max(0, asset.acquisitionCostVnd - asset.accumulatedDepVnd);
      if (remaining <= 0) {
        asset.status = 'fully_depreciated';
        continue;
      }
      const dep = Math.min(remaining, asset.monthlyDepVnd);
      asset.accumulatedDepVnd += dep;
      asset.lastDepMonth = currentMonth;
      if (asset.accumulatedDepVnd >= asset.acquisitionCostVnd) {
        asset.status = 'fully_depreciated';
      }
      postedTotalVnd += dep;
      assetsUpdated += 1;
    }
    res.json({
      ok: true,
      postedTotalVnd,
      assetsUpdated,
      state: saveState(state),
    });
  });

  // 2C. Multi-Currency FX Revaluation
  app.post('/api/nexo-tier1/fx/revalue', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const rates = (req.body?.rates || {}) as Record<string, number>;
    const state = loadState();
    const nowIso = new Date().toISOString();
    for (const pos of state.fxPositions) {
      const nextRate = Number(rates[pos.currency]);
      if (Number.isFinite(nextRate) && nextRate > 0) {
        pos.marketRateVnd = Math.round(nextRate);
      }
      pos.unrealizedGainLossVnd = Math.round(
        pos.balanceForeign * (pos.marketRateVnd - pos.bookRateVnd)
      );
      pos.lastRevaluedAt = nowIso;
    }
    res.json({ ok: true, state: saveState(state) });
  });

  // 3A. No-Code Workflow Rules
  app.post('/api/nexo-tier1/workflows', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const name = String(req.body?.name || '').trim().slice(0, 120);
    const triggerEntity = String(req.body?.triggerEntity || 'sales_order');
    const conditionSummary = String(req.body?.conditionSummary || '').trim().slice(0, 200);
    const actionSummary = String(req.body?.actionSummary || '').trim().slice(0, 200);
    const approverRole = String(req.body?.approverRole || 'Giám đốc vận hành').trim().slice(0, 80);
    const escalationHours = Math.max(1, Math.min(72, Math.round(Number(req.body?.escalationHours) || 4)));

    if (!name || !conditionSummary || !actionSummary) {
      res.status(400).json({ error: 'Vui lòng nhập tên quy tắc, điều kiện kích hoạt và hành động tự động.' });
      return;
    }
    const validEntities = ['sales_order', 'purchase_order', 'expense', 'inventory_lot'] as const;
    const entity = validEntities.includes(triggerEntity as (typeof validEntities)[number])
      ? (triggerEntity as (typeof validEntities)[number])
      : 'sales_order';

    const state = loadState();
    state.workflowRules.unshift({
      id: `wf_${Date.now().toString(36)}`,
      name,
      triggerEntity: entity,
      conditionSummary,
      actionSummary,
      escalationHours,
      approverRole,
      active: true,
      runsCount: 0,
    });
    res.json({ ok: true, state: saveState(state) });
  });

  app.patch('/api/nexo-tier1/workflows/:id/toggle', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const mode = String(req.body?.mode || 'toggle');
    const state = loadState();
    const rule = state.workflowRules.find((r) => r.id === req.params.id);
    if (!rule) {
      res.status(404).json({ error: 'Không tìm thấy quy tắc tự động.' });
      return;
    }
    if (mode === 'simulate') {
      rule.runsCount += 1;
    } else {
      rule.active = !rule.active;
    }
    res.json({ ok: true, state: saveState(state) });
  });

  // 3B. Custom Fields Studio
  app.post('/api/nexo-tier1/custom-fields', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const entityRaw = String(req.body?.entity || 'customer');
    const label = String(req.body?.label || '').trim().slice(0, 80);
    const fieldTypeRaw = String(req.body?.fieldType || 'text');
    const required = Boolean(req.body?.required);
    const optionsRaw = String(req.body?.optionsCsv || '');

    if (!label) {
      res.status(400).json({ error: 'Vui lòng nhập tên hiển thị của trường dữ liệu.' });
      return;
    }
    const validEntities = ['customer', 'product', 'sales_order', 'vendor'] as const;
    const entity = validEntities.includes(entityRaw as (typeof validEntities)[number])
      ? (entityRaw as (typeof validEntities)[number])
      : 'customer';
    const validTypes = ['text', 'number', 'select', 'date', 'boolean'] as const;
    const fieldType = validTypes.includes(fieldTypeRaw as (typeof validTypes)[number])
      ? (fieldTypeRaw as (typeof validTypes)[number])
      : 'text';

    const fieldKey = label
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 40) || `field_${Date.now().toString(36)}`;

    const options =
      fieldType === 'select'
        ? optionsRaw
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 12)
        : undefined;

    const state = loadState();
    state.customFields.unshift({
      id: `cf_${Date.now().toString(36)}`,
      entity,
      fieldKey,
      label,
      fieldType,
      required,
      options,
    });
    res.json({ ok: true, state: saveState(state) });
  });

  app.delete('/api/nexo-tier1/custom-fields/:id', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const state = loadState();
    state.customFields = state.customFields.filter((f) => f.id !== req.params.id);
    res.json({ ok: true, state: saveState(state) });
  });

  // 4. MRP II Shop-Floor Kiosk & Live OEE
  app.post('/api/nexo-tier1/shop-floor/:id/action', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const action = String(req.body?.action || '');
    const qtyDelta = Math.max(0, Math.round(Number(req.body?.qtyDelta) || 50));
    const scrapDelta = Math.max(0, Math.round(Number(req.body?.scrapDelta) || 0));
    const state = loadState();
    const op = state.shopFloorOps.find((o) => o.id === req.params.id);
    if (!op) {
      res.status(404).json({ error: 'Không tìm thấy công đoạn xưởng.' });
      return;
    }
    const wc = state.workCenters.find((w) => w.code === op.workCenterCode);

    if (action === 'start') {
      op.status = 'running';
      if (wc) {
        wc.status = 'running';
        wc.currentMoCode = op.moCode;
      }
    } else if (action === 'pause') {
      op.status = 'paused';
      if (wc) wc.status = 'idle';
    } else if (action === 'log_output') {
      op.status = 'running';
      op.completedQty = Math.min(op.plannedQty, op.completedQty + qtyDelta);
      op.scrapQty += scrapDelta;
      op.actualMinutes += 18;
      const unitStd = op.standardCostVnd / Math.max(1, op.plannedQty);
      op.actualCostVnd = Math.round((op.completedQty + op.scrapQty * 1.15) * unitStd);
      if (op.completedQty >= op.plannedQty) {
        op.status = 'done';
        if (wc) wc.status = 'idle';
      }
      if (wc) {
        const totalOut = Math.max(1, op.completedQty + op.scrapQty);
        wc.qualityPct = Math.round(((op.completedQty / totalOut) * 100) * 10) / 10;
        wc.oeePct = Math.round(((wc.availabilityPct * wc.performancePct * wc.qualityPct) / 10000) * 10) / 10;
      }
    } else if (action === 'complete') {
      op.completedQty = op.plannedQty;
      op.status = 'done';
      if (op.actualCostVnd <= 0) op.actualCostVnd = op.standardCostVnd;
      if (wc) {
        wc.status = 'idle';
        wc.currentMoCode = undefined;
      }
    } else {
      res.status(400).json({ error: 'Thao tác xưởng không hợp lệ.' });
      return;
    }
    res.json({ ok: true, state: saveState(state) });
  });

  // 5A. Marketplace & COD Settlement Reconcile
  app.post('/api/nexo-tier1/settlements/:id/reconcile', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const state = loadState();
    const item = state.marketplaceSettlements.find((s) => s.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Không tìm thấy phiên đối soát sàn.' });
      return;
    }
    item.status = 'reconciled';
    res.json({ ok: true, state: saveState(state) });
  });

  // 5B. Developer Open API Keys & Webhooks
  app.post('/api/nexo-tier1/api-keys', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const scopes = Array.isArray(req.body?.scopes)
      ? req.body.scopes.map((s: unknown) => String(s)).slice(0, 6)
      : ['orders:read', 'inventory:sync'];
    if (!name) {
      res.status(400).json({ error: 'Vui lòng đặt tên khóa API.' });
      return;
    }
    const rawSecret = `nx_live_${crypto.randomBytes(16).toString('hex')}`;
    const keyPrefix = `${rawSecret.slice(0, 12)}••••${rawSecret.slice(-4)}`;
    const nowIso = new Date().toISOString();
    const state = loadState();
    state.apiKeys.unshift({
      id: `ak_${Date.now().toString(36)}`,
      name,
      keyPrefix,
      scopes,
      createdAt: nowIso,
      lastUsedAt: nowIso,
      active: true,
    });
    res.json({ ok: true, generatedSecretOnce: rawSecret, state: saveState(state) });
  });

  app.delete('/api/nexo-tier1/api-keys/:id', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const state = loadState();
    state.apiKeys = state.apiKeys.filter((k) => k.id !== req.params.id);
    res.json({ ok: true, state: saveState(state) });
  });

  app.post('/api/nexo-tier1/webhooks', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const url = String(req.body?.url || '').trim().slice(0, 240);
    const eventRaw = String(req.body?.event || 'order.created');
    if (!/^https:\/\/.+/.test(url)) {
      res.status(400).json({ error: 'Webhook URL phải bắt đầu bằng https:// hợp lệ.' });
      return;
    }
    const validEvents = ['order.created', 'stock.low', 'invoice.issued', 'payment.vietqr'] as const;
    const event = validEvents.includes(eventRaw as (typeof validEvents)[number])
      ? (eventRaw as (typeof validEvents)[number])
      : 'order.created';
    const state = loadState();
    state.webhooks.unshift({
      id: `wh_${Date.now().toString(36)}`,
      url,
      event,
      secretHint: `whsec_••••${crypto.randomBytes(2).toString('hex')}`,
      active: true,
      lastStatus: 200,
      lastFiredAt: new Date().toISOString(),
    });
    res.json({ ok: true, state: saveState(state) });
  });

  app.post('/api/nexo-tier1/webhooks/:id/test', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const state = loadState();
    const wh = state.webhooks.find((w) => w.id === req.params.id);
    if (!wh) {
      res.status(404).json({ error: 'Không tìm thấy Webhook.' });
      return;
    }
    wh.lastStatus = 200;
    wh.lastFiredAt = new Date().toISOString();
    res.json({ ok: true, state: saveState(state) });
  });

  // 6A. Recurring Contract Issue Invoice
  app.post('/api/nexo-tier1/contracts/:id/issue-invoice', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const state = loadState();
    const c = state.recurringContracts.find((x) => x.id === req.params.id);
    if (!c) {
      res.status(404).json({ error: 'Không tìm thấy hợp đồng định kỳ.' });
      return;
    }
    c.invoicesIssued += 1;
    c.nextInvoiceDate = advanceDate(c.nextInvoiceDate, c.billingCycle);
    c.status = 'active';
    res.json({ ok: true, state: saveState(state) });
  });

  // 6B. Project P&L Log Work / Expense
  app.post('/api/nexo-tier1/projects/:id/log-work', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const hours = Math.max(0, Math.round(Number(req.body?.hours) || 0));
    const expenseVnd = Math.max(0, Math.round(Number(req.body?.expenseVnd) || 0));
    const progressDelta = Math.max(0, Math.min(25, Math.round(Number(req.body?.progressDelta) || 5)));
    if (hours <= 0 && expenseVnd <= 0) {
      res.status(400).json({ error: 'Vui lòng nhập số giờ công hoặc chi phí phát sinh.' });
      return;
    }
    const state = loadState();
    const pj = state.projects.find((p) => p.id === req.params.id);
    if (!pj) {
      res.status(404).json({ error: 'Không tìm thấy dự án.' });
      return;
    }
    pj.laborHoursLogged += hours;
    pj.laborCostVnd += hours * 480_000;
    pj.directExpenseVnd += expenseVnd;
    pj.progressPct = Math.min(100, pj.progressPct + progressDelta);
    const totalCost = pj.laborCostVnd + pj.directExpenseVnd;
    if (pj.progressPct >= 100) pj.status = 'completed';
    else if (totalCost > pj.budgetRevenueVnd * 0.78) pj.status = 'at_risk';
    else pj.status = 'active';
    res.json({ ok: true, state: saveState(state) });
  });
}
