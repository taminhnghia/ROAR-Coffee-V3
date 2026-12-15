import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ApexAbacPolicy,
  ApexAbacSimulationResult,
  ApexAgentStep,
  ApexContractNegotiation,
  ApexDynamicPriceRule,
  ApexEdiAsnShipment,
  ApexSandboxBranch,
  ApexShelfAuditRecord,
  ApexVoiceSessionRun,
  NexoApexState,
} from '../../src/nexo-erp/types/nexoApex.js';

interface MemberSessionInfo {
  payload?: { username?: string; role?: string };
  member?: { username?: string; fullName?: string; role?: string };
}

interface RegisterNexoApexDeps {
  stateFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: <T>(filePath: string, data: T) => void;
  requireMemberSession: (req: Request, res: Response) => MemberSessionInfo | null;
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_LEN = 8_000_000; // ~6MB raw binary

function createServerGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets để chạy NEXO Apex AI.'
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

function buildSeedApexState(): NexoApexState {
  const nowIso = new Date().toISOString();
  return {
    voiceSessions: [
      {
        id: 'vs_1',
        transcript:
          'Kiểm tra tồn kho sữa Barista cận date ở Quận 1, tự đề xuất combo khung giờ vàng và khóa công nợ đại lý trễ hạn trên 15 ngày',
        inputMode: 'voice',
        executiveReply:
          'Đã quét toàn hệ thống: Kho Quận 1 còn 11 ngày FEFO cho 84 hộp Sữa Barista 1L; có 2 đại lý DMS quá hạn công nợ >15 ngày (tổng 142 triệu). Chuỗi 3 tác nhân AI đã lập xong phương án xử lý đồng bộ.',
        spokenBriefing:
          'Báo cáo điều hành: phát hiện 84 hộp sữa cận date tại Quận 1 và 2 đại lý quá hạn trên 15 ngày. Đề xuất bật combo khung giờ 14 đến 17 giờ và tạm khóa đặt sỉ tự động chờ thu hồi 142 triệu.',
        confidencePct: 97,
        totalImpactVnd: 168_400_000,
        steps: [
          {
            id: 'st_1',
            agentName: 'Inventory FEFO Agent',
            domain: 'inventory',
            actionSummary: 'Đẩy 84 hộp SKU-MLK-02 (FEFO 11 ngày) vào chương trình xả nhanh ưu tiên xuất trước tại POS Q1',
            targetSystem: 'WMS 3PL & POS Chuỗi',
            estimatedImpactVnd: 26_400_000,
            status: 'planned',
          },
          {
            id: 'st_2',
            agentName: 'DMS Credit Shield Agent',
            domain: 'dms_sales',
            actionSummary: 'Tạm khóa hạn mức đặt sỉ B2B và gửi nhắc VietQR tự động qua Zalo tới 2 đại lý quá hạn >15 ngày',
            targetSystem: 'DMS Thị trường & Cổng B2B',
            estimatedImpactVnd: 142_000_000,
            status: 'planned',
          },
          {
            id: 'st_3',
            agentName: 'Treasury Ledger Agent',
            domain: 'finance',
            actionSummary: 'Ghi nhận dự phòng dòng tiền thu hồi AR tuần tới vào kịch bản What-If 13 tuần',
            targetSystem: 'Sổ cái TT200 & Treasury',
            estimatedImpactVnd: 0,
            status: 'planned',
          },
        ],
        status: 'awaiting_confirmation',
        createdAt: nowIso,
        createdBy: 'CEO Voice Room',
      },
    ],
    dynamicPrices: [
      {
        id: 'dp_1',
        sku: 'SKU-MLK-02',
        productName: 'Sữa Thanh Trùng Barista 1L (Lô cận FEFO)',
        branchScope: 'Chi nhánh Quận 1 & Q3',
        channel: 'POS',
        currentPriceVnd: 58_000,
        costVnd: 41_500,
        elasticityScore: -1.62,
        fefoDaysLeft: 11,
        demandVelocityPct: 86,
        recommendedPriceVnd: 51_000,
        goldenHourWindow: '14:00 – 17:00',
        suggestedPromoTag: 'Combo Latte + Bánh -12% Xả Lô FEFO',
        projectedMarginDeltaPct: 3.4,
        projectedRevenueLiftVnd: 34_200_000,
        rationale: 'Độ co giãn cao (-1,62) và lô còn 11 ngày hạn dùng: giảm nhẹ 12% khung giờ thấp điểm giúp bán hết trước hạn, tránh hủy bỏ 100% giá vốn.',
        status: 'recommended',
        updatedAt: nowIso,
      },
      {
        id: 'dp_2',
        sku: 'SKU-CF-01',
        productName: 'Cà Phê Arabica Cầu Đất Specialty 1kg',
        branchScope: 'Toàn hệ thống & B2B',
        channel: 'All',
        currentPriceVnd: 310_000,
        costVnd: 190_000,
        elasticityScore: -0.48,
        fefoDaysLeft: 64,
        demandVelocityPct: 134,
        recommendedPriceVnd: 329_000,
        goldenHourWindow: 'Cả ngày (Peak Season)',
        suggestedPromoTag: 'Giữ nguyên giá cho Đại lý Hạng Vàng',
        projectedMarginDeltaPct: 4.9,
        projectedRevenueLiftVnd: 58_900_000,
        rationale: 'Cầu tăng +34% mùa lễ, độ nhạy giá thấp (-0,48). Tăng +6,1% giá bán lẻ không làm giảm sản lượng nhưng mở rộng biên lợi nhuận gộp thêm 4,9 điểm.',
        status: 'recommended',
        updatedAt: nowIso,
      },
      {
        id: 'dp_3',
        sku: 'SKU-MAT-12',
        productName: 'Matcha Uji Latte Đá Xay (Size L)',
        branchScope: 'Sàn GrabFood / ShopeeFood HCM',
        channel: 'Grab/Shopee',
        currentPriceVnd: 65_000,
        costVnd: 26_000,
        elasticityScore: -1.15,
        fefoDaysLeft: 18,
        demandVelocityPct: 118,
        recommendedPriceVnd: 69_000,
        goldenHourWindow: '11:00 – 13:30 (Cao điểm trưa)',
        suggestedPromoTag: 'Freeship nhóm 3 ly · Bù phí sàn 24%',
        projectedMarginDeltaPct: 5.2,
        projectedRevenueLiftVnd: 41_500_000,
        rationale: 'Bù chi phí chiết khấu sàn TMĐT 24% bằng nâng giá đơn lẻ +6% và tạo gói mua 3 ly tăng giá trị giỏ hàng trung bình (AOV) thêm 38%.',
        status: 'recommended',
        updatedAt: nowIso,
      },
      {
        id: 'dp_4',
        sku: 'SKU-CRE-03',
        productName: 'Kem Béo Thực Vật Richs 454g',
        branchScope: 'Cổng Đặt sỉ B2B Miền Nam',
        channel: 'B2B',
        currentPriceVnd: 74_000,
        costVnd: 54_000,
        elasticityScore: -1.84,
        fefoDaysLeft: 9,
        demandVelocityPct: 79,
        recommendedPriceVnd: 64_500,
        goldenHourWindow: 'Flash Deal 48h B2B',
        suggestedPromoTag: 'Mua 10 thùng tặng 1 thùng (FEFO 9 ngày)',
        projectedMarginDeltaPct: 2.1,
        projectedRevenueLiftVnd: 29_800_000,
        rationale: 'Chỉ còn 9 ngày hạn sử dụng tại Kho HCM-01. Mở ưu đãi sỉ 48 giờ cho nhóm khách tiệm bánh để thu hồi tiền mặt ngay.',
        status: 'recommended',
        updatedAt: nowIso,
      },
    ],
    shelfAudits: [
      {
        id: 'sa_1',
        storeName: 'Siêu thị Mini Nam Sài Gòn — Q.7',
        dmsRepName: 'Nguyễn Minh Khôi',
        routeCode: 'T3-NAM-04',
        planogramScorePct: 91,
        facingCount: 18,
        expectedFacings: 20,
        shareOfShelfPct: 44,
        outOfStockSkus: ['SKU-TEA-08 (Trà Ô Long Nhài 500g)'],
        competitorNotes: 'Đối thủ B đang đặt wobbler giảm 10% ở tầng mắt kệ giữa.',
        correctiveAction: 'Bổ sung ngay 2 thùng Trà Ô Long Nhài từ xe tải DMS và đặt bảng giá nổi bật NEXO ở tầng ngang tầm mắt.',
        imagePreviewName: 'shelf_q7_namsaigon.jpg',
        auditedAt: nowIso,
        status: 'verified_compliant',
      },
      {
        id: 'sa_2',
        storeName: 'Đại lý Minh Long — TP. Thủ Đức',
        dmsRepName: 'Trần Hoàng Phúc',
        routeCode: 'T4-DONG-02',
        planogramScorePct: 68,
        facingCount: 11,
        expectedFacings: 18,
        shareOfShelfPct: 27,
        outOfStockSkus: ['SKU-CF-01 (Arabica 1kg)', 'SKU-SYR-04 (Syrup Đường Đen)'],
        competitorNotes: 'Kệ NEXO bị đẩy xuống tầng thấp, thiếu POSM khuyến mãi tháng 12.',
        correctiveAction: 'Yêu cầu Sales DMS sắp lại 18 mặt trưng bày tầng 2, treo POSM VietQR và lên đơn bổ sung gấp 12 thùng.',
        imagePreviewName: 'shelf_thuduc_minhlong.jpg',
        auditedAt: nowIso,
        status: 'needs_action',
      },
    ],
    iotAssets: [
      {
        id: 'iot_1',
        assetCode: 'IOT-COLD-HCM01',
        assetName: 'Kho Lạnh Chiller #01 (Bảo quản Sữa & Kem)',
        branchName: 'Kho Tổng HCM-01',
        category: 'cold_storage',
        healthScorePct: 58,
        temperatureC: 7.4,
        vibrationMmS: 6.8,
        powerKw: 11.4,
        predictedFailureDays: 4,
        anomalyNote: 'Nhiệt độ tăng +3,4°C so với ngưỡng chuẩn 4°C; rung lốc nén bất thường (6,8 mm/s). Dự báo hỏng van tiết lưu trong 4 ngày.',
        status: 'critical',
        updatedAt: nowIso,
      },
      {
        id: 'iot_2',
        assetCode: 'IOT-ESP-Q1-02',
        assetName: 'Máy Pha La Marzocco Linea PB 3-Group',
        branchName: 'Flagship Quận 1',
        category: 'espresso_machine',
        healthScorePct: 74,
        temperatureC: 93.8,
        vibrationMmS: 3.1,
        powerKw: 4.9,
        predictedFailureDays: 11,
        anomalyNote: 'Áp suất bơm chiết xuất dao động nhẹ ở Group 2; cần thay gioăng cao su & vệ sinh cặn canxi định kỳ.',
        status: 'warning',
        updatedAt: nowIso,
      },
      {
        id: 'iot_3',
        assetCode: 'IOT-RST-MFG01',
        assetName: 'Máy Rang Công Nghiệp Probat UG22',
        branchName: 'Nhà máy NEXO Foods',
        category: 'roaster',
        healthScorePct: 96,
        temperatureC: 204.2,
        vibrationMmS: 1.2,
        powerKw: 18.6,
        predictedFailureDays: null,
        anomalyNote: 'Vận hành ổn định trong dải chuẩn. Chu kỳ bảo trì tiếp theo sau 38 ngày.',
        status: 'healthy',
        updatedAt: nowIso,
      },
      {
        id: 'iot_4',
        assetCode: 'IOT-POS-DN01',
        assetName: 'Cụm Kiosk Tự Phục Vụ & In Bill Nhiệt K80',
        branchName: 'Chi nhánh Đà Nẵng',
        category: 'pos_kiosk',
        healthScorePct: 92,
        temperatureC: 39.5,
        vibrationMmS: 0.4,
        powerKw: 0.6,
        predictedFailureDays: null,
        anomalyNote: 'Đầu in nhiệt hoạt động tốt (đã in 42% tuổi thọ chuẩn).',
        status: 'healthy',
        updatedAt: nowIso,
      },
    ],
    ediShipments: [
      {
        id: 'asn_1',
        asnCode: 'ASN-2612-8801',
        poCode: 'PO-2612-104',
        supplierName: 'Công ty CP Bao Bì Phương Nam',
        ssccPalletCode: 'SSCC-89360128801001',
        cartonCount: 42,
        totalUnits: 8400,
        totalValueVnd: 145_000_000,
        etaDate: nowIso.slice(0, 10),
        carrierPlate: '51C-892.41 (Tài xế Hùng)',
        destinationWarehouse: 'KHO-HCM-01 · Cửa Dock #2',
        status: 'in_transit',
        confirmedAt: nowIso,
      },
      {
        id: 'asn_2',
        asnCode: 'ASN-2612-8814',
        poCode: 'PO-2612-119',
        supplierName: 'Nông Sản Cao Nguyên Lâm Đồng',
        ssccPalletCode: 'SSCC-89360128814009',
        cartonCount: 28,
        totalUnits: 650,
        totalValueVnd: 123_500_000,
        etaDate: nowIso.slice(0, 10),
        carrierPlate: '49C-318.77 (Xe lạnh #04)',
        destinationWarehouse: 'KHO-HCM-01 · Khu Mát B',
        status: 'supplier_confirmed',
        confirmedAt: nowIso,
      },
    ],
    contractNegotiations: [
      {
        id: 'cn_1',
        supplierName: 'TNHH Nguyên Liệu Thực Phẩm Á Châu',
        contractCode: 'HĐNT-2027-ACHAU',
        annualVolumeVnd: 2_650_000_000,
        currentTerms: 'Công nợ Net 15, không chiết khấu sản lượng, phạt trễ giao 0%.',
        aiCounterProposal:
          'Đề xuất giãn công nợ lên Net 35, áp rebate bậc thang 2,5% khi sản lượng vượt 2,2 tỷ/năm, và điều khoản khấu trừ 1,5% nếu tỷ lệ OTIF tháng dưới 95%.',
        targetSavingsVnd: 92_750_000,
        riskFlags: ['Thiếu điều khoản trần trượt giá nguyên liệu >5%', 'Chưa quy định bồi hoàn nếu lô hàng lỗi QC'],
        status: 'draft_counter',
        createdAt: nowIso,
      },
    ],
    abacPolicies: [
      {
        id: 'abac_1',
        code: 'ZT-PO-LIMIT',
        name: 'Yêu cầu xác thực 2FA khi duyệt đơn / chi > 50 triệu',
        effect: 'step_up_2fa',
        roles: ['manager', 'admin', 'staff'],
        branchScope: 'ALL',
        channelScope: 'ALL',
        maxOrderAmountVnd: 50_000_000,
        allowedHoursStart: 6,
        allowedHoursEnd: 22,
        requireMfa: true,
        enabled: true,
        hitCount: 38,
      },
      {
        id: 'abac_2',
        code: 'ZT-NIGHT-BLOCK',
        name: 'Chặn chỉnh sửa giá & chiết khấu thủ công ngoài khung 06:00–22:00',
        effect: 'deny',
        roles: ['staff', 'cashier'],
        branchScope: 'ALL',
        channelScope: 'POS',
        maxOrderAmountVnd: 0,
        allowedHoursStart: 6,
        allowedHoursEnd: 22,
        requireMfa: false,
        enabled: true,
        hitCount: 14,
      },
      {
        id: 'abac_3',
        code: 'ZT-B2B-BRANCH',
        name: 'Cho phép Quản lý Chi nhánh duyệt đơn B2B ≤ 150 triệu trong giờ làm việc',
        effect: 'allow',
        roles: ['manager', 'admin'],
        branchScope: 'HCM-01',
        channelScope: 'B2B',
        maxOrderAmountVnd: 150_000_000,
        allowedHoursStart: 7,
        allowedHoursEnd: 21,
        requireMfa: false,
        enabled: true,
        hitCount: 92,
      },
    ],
    sandboxBranches: [
      {
        id: 'sb_1',
        branchName: 'sandbox/tet-2027-combo-pricing',
        purpose: 'Thử nghiệm tăng giá Specialty +6% & Combo Tết B2B chiết khấu bậc thang 4%',
        sourceSnapshot: 'LIVE-PROD · 12/12/2026',
        priceChangePct: 4.5,
        promoBudgetDeltaVnd: 85_000_000,
        projectedRevenueDeltaPct: 14.8,
        projectedMarginDeltaPct: 3.6,
        stockoutRiskPct: 6.2,
        status: 'active_testing',
        createdBy: 'Ban Giám đốc',
        createdAt: nowIso,
      },
    ],
    updatedAt: nowIso,
  };
}

function evaluateAbacRequest(
  policies: ApexAbacPolicy[],
  input: {
    role: string;
    branch: string;
    channel: string;
    amountVnd: number;
    hour: number;
    hasMfa: boolean;
  }
): ApexAbacSimulationResult {
  const activePolicies = policies.filter((p) => p.enabled);

  // 1. Explicit DENY checks first (Zero-Trust fail-safe)
  for (const p of activePolicies.filter((item) => item.effect === 'deny')) {
    const roleMatch = p.roles.includes('ALL') || p.roles.includes(input.role);
    const branchMatch = p.branchScope === 'ALL' || p.branchScope === input.branch;
    const channelMatch = p.channelScope === 'ALL' || p.channelScope === input.channel;
    const outsideHours = input.hour < p.allowedHoursStart || input.hour > p.allowedHoursEnd;
    if (roleMatch && branchMatch && channelMatch && (outsideHours || (p.maxOrderAmountVnd > 0 && input.amountVnd > p.maxOrderAmountVnd))) {
      return {
        decision: 'DENY',
        matchedPolicyCode: p.code,
        matchedPolicyName: p.name,
        reason: outsideHours
          ? `Bị chặn Zero-Trust vì thao tác lúc ${input.hour}:00 nằm ngoài khung giờ cho phép (${p.allowedHoursStart}:00–${p.allowedHoursEnd}:00).`
          : `Bị chặn Zero-Trust vì giá trị ${input.amountVnd.toLocaleString('vi-VN')}đ vượt ngưỡng cho phép.`,
        evaluatedAt: new Date().toISOString(),
      };
    }
  }

  // 2. Step-Up 2FA checks
  for (const p of activePolicies.filter((item) => item.effect === 'step_up_2fa')) {
    const roleMatch = p.roles.includes('ALL') || p.roles.includes(input.role);
    const branchMatch = p.branchScope === 'ALL' || p.branchScope === input.branch;
    const channelMatch = p.channelScope === 'ALL' || p.channelScope === input.channel;
    if (roleMatch && branchMatch && channelMatch && input.amountVnd >= p.maxOrderAmountVnd && !input.hasMfa) {
      return {
        decision: 'STEP_UP_2FA',
        matchedPolicyCode: p.code,
        matchedPolicyName: p.name,
        reason: `Giao dịch ${input.amountVnd.toLocaleString('vi-VN')}đ chạm ngưỡng kiểm soát (${p.maxOrderAmountVnd.toLocaleString('vi-VN')}đ) và phiên chưa xác thực 2FA/OTP.`,
        evaluatedAt: new Date().toISOString(),
      };
    }
  }

  // 3. Explicit ALLOW checks
  for (const p of activePolicies.filter((item) => item.effect === 'allow')) {
    const roleMatch = p.roles.includes('ALL') || p.roles.includes(input.role);
    const branchMatch = p.branchScope === 'ALL' || p.branchScope === input.branch;
    const channelMatch = p.channelScope === 'ALL' || p.channelScope === input.channel;
    const insideHours = input.hour >= p.allowedHoursStart && input.hour <= p.allowedHoursEnd;
    const withinLimit = p.maxOrderAmountVnd <= 0 || input.amountVnd <= p.maxOrderAmountVnd;
    const mfaOk = !p.requireMfa || input.hasMfa;
    if (roleMatch && branchMatch && channelMatch && insideHours && withinLimit && mfaOk) {
      return {
        decision: 'ALLOW',
        matchedPolicyCode: p.code,
        matchedPolicyName: p.name,
        reason: `Hợp lệ toàn diện theo chính sách ${p.code}: đúng vai trò (${input.role}), chi nhánh (${input.branch}), kênh (${input.channel}) và hạn mức.`,
        evaluatedAt: new Date().toISOString(),
      };
    }
  }

  // 4. Default Zero-Trust Deny
  return {
    decision: 'DENY',
    matchedPolicyCode: 'ZT-DEFAULT-DENY',
    matchedPolicyName: 'Zero-Trust Default Deny',
    reason: 'Không khớp chính sách cho phép nào (Default-Deny). Vui lòng xin duyệt leo thang hoặc bổ sung quy tắc ABAC.',
    evaluatedAt: new Date().toISOString(),
  };
}

export function registerNexoApexRoutes(app: Express, deps: RegisterNexoApexDeps) {
  const { stateFile, readJsonFile, writeJsonFile, requireMemberSession } = deps;

  const getState = (): NexoApexState => {
    const seed = buildSeedApexState();
    const loaded = readJsonFile<Partial<NexoApexState>>(stateFile, seed);
    return {
      ...seed,
      ...loaded,
      voiceSessions: Array.isArray(loaded.voiceSessions) ? loaded.voiceSessions : seed.voiceSessions,
      dynamicPrices: Array.isArray(loaded.dynamicPrices) ? loaded.dynamicPrices : seed.dynamicPrices,
      shelfAudits: Array.isArray(loaded.shelfAudits) ? loaded.shelfAudits : seed.shelfAudits,
      iotAssets: Array.isArray(loaded.iotAssets) ? loaded.iotAssets : seed.iotAssets,
      ediShipments: Array.isArray(loaded.ediShipments) ? loaded.ediShipments : seed.ediShipments,
      contractNegotiations: Array.isArray(loaded.contractNegotiations)
        ? loaded.contractNegotiations
        : seed.contractNegotiations,
      abacPolicies: Array.isArray(loaded.abacPolicies) ? loaded.abacPolicies : seed.abacPolicies,
      sandboxBranches: Array.isArray(loaded.sandboxBranches) ? loaded.sandboxBranches : seed.sandboxBranches,
    };
  };

  const saveState = (next: NexoApexState): NexoApexState => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    writeJsonFile(stateFile, stamped);
    return stamped;
  };

  // GET full Apex state
  app.get('/api/nexo-apex/state', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    res.json({ ok: true, state: getState() });
  });

  // 1A. Voice-First Executive Live Room & Autonomous Multi-Agent Ops (Gemini 4 Hydrogen)
  app.post('/api/nexo-apex/voice-agent/run', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const transcript = String(req.body?.transcript || '').trim().slice(0, 1200);
    const inputMode = req.body?.inputMode === 'voice' ? 'voice' : 'text';
    if (!transcript) {
      res.status(400).json({ error: 'Vui lòng nói hoặc nhập lệnh điều hành cho Phòng họp Giọng nói NEXO.' });
      return;
    }

    try {
      const ai = createServerGeminiClient();
      const state = getState();
      const liveSnapshot = {
        nearExpiryPrices: state.dynamicPrices.map((p) => ({
          sku: p.sku,
          name: p.productName,
          fefoDaysLeft: p.fefoDaysLeft,
          recommendedPriceVnd: p.recommendedPriceVnd,
        })),
        iotWarnings: state.iotAssets.filter((a) => a.status !== 'healthy').map((a) => ({
          code: a.assetCode,
          name: a.assetName,
          health: a.healthScorePct,
          daysLeft: a.predictedFailureDays,
        })),
        inboundAsns: state.ediShipments.filter((s) => s.status !== 'received_wms').length,
        shelfIssues: state.shelfAudits.filter((s) => s.status === 'needs_action').length,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Lệnh điều hành của lãnh đạo (${inputMode}): "${transcript}"\nBối cảnh vận hành thực tế NEXO: ${JSON.stringify(liveSnapshot)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Bạn là NEXO Executive Voice & Multi-Agent Orchestrator. Từ câu hỏi/lệnh giọng nói của CEO/Quản lý, trả lời súc tích bằng tiếng Việt (executiveReply), soạn 1 đoạn đọc giọng nói ngắn gọn dưới 45 từ (spokenBriefing) và chia nhỏ thành 2-4 bước phối hợp giữa các AI Agent chuyên trách (finance, inventory, dms_sales, risk_compliance) kèm tác động VND thực tế.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveReply: { type: Type.STRING },
              spokenBriefing: { type: Type.STRING },
              confidencePct: { type: Type.INTEGER },
              totalImpactVnd: { type: Type.NUMBER },
              steps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    agentName: { type: Type.STRING },
                    domain: {
                      type: Type.STRING,
                      enum: ['finance', 'inventory', 'dms_sales', 'risk_compliance'],
                    },
                    actionSummary: { type: Type.STRING },
                    targetSystem: { type: Type.STRING },
                    estimatedImpactVnd: { type: Type.NUMBER },
                  },
                  required: ['agentName', 'domain', 'actionSummary', 'targetSystem', 'estimatedImpactVnd'],
                },
              },
            },
            required: ['executiveReply', 'spokenBriefing', 'confidencePct', 'totalImpactVnd', 'steps'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim()) as {
        executiveReply?: string;
        spokenBriefing?: string;
        confidencePct?: number;
        totalImpactVnd?: number;
        steps?: Array<Omit<ApexAgentStep, 'id' | 'status'>>;
      };

      const actor = session.member?.fullName || session.payload?.username || 'Executive';
      const steps: ApexAgentStep[] = (Array.isArray(parsed.steps) ? parsed.steps.slice(0, 5) : []).map((st, idx) => ({
        id: `st_${crypto.randomBytes(3).toString('hex')}_${idx}`,
        agentName: String(st.agentName || 'NEXO Ops Agent'),
        domain: st.domain || 'inventory',
        actionSummary: String(st.actionSummary || ''),
        targetSystem: String(st.targetSystem || 'NEXO Core ERP'),
        estimatedImpactVnd: Number(st.estimatedImpactVnd) || 0,
        status: 'planned',
      }));

      const run: ApexVoiceSessionRun = {
        id: `vs_${crypto.randomBytes(4).toString('hex')}`,
        transcript,
        inputMode,
        executiveReply: parsed.executiveReply || 'Đã phân tích dữ liệu và lập kế hoạch đa tác nhân.',
        spokenBriefing: parsed.spokenBriefing || 'Đã hoàn tất phân tích điều hành. Mời anh xác nhận thực thi.',
        confidencePct: Math.min(99, Math.max(75, Number(parsed.confidencePct) || 95)),
        totalImpactVnd: Number(parsed.totalImpactVnd) || 0,
        steps:
          steps.length > 0
            ? steps
            : [
                {
                  id: `st_${crypto.randomBytes(3).toString('hex')}`,
                  agentName: 'NEXO Executive Agent',
                  domain: 'finance',
                  actionSummary: transcript,
                  targetSystem: 'NEXO Core ERP',
                  estimatedImpactVnd: 0,
                  status: 'planned',
                },
              ],
        status: 'awaiting_confirmation',
        createdAt: new Date().toISOString(),
        createdBy: actor,
      };

      const next = saveState({
        ...state,
        voiceSessions: [run, ...state.voiceSessions].slice(0, 15),
      });
      res.json({ ok: true, run, state: next });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể kết nối Phòng điều hành Giọng nói NEXO.';
      res.status(502).json({ error: msg });
    }
  });

  // 1B. Confirm & Execute or Cancel Multi-Agent Run
  app.post('/api/nexo-apex/voice-agent/:id/action', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const isCancel = req.body?.action === 'cancel';
    const nextStatus = isCancel ? 'cancelled' : 'executed';
    const state = getState();
    const next = saveState({
      ...state,
      voiceSessions: state.voiceSessions.map((run) =>
        run.id === req.params.id
          ? {
              ...run,
              status: nextStatus,
              steps: run.steps.map((s) => ({ ...s, status: nextStatus })),
            }
          : run
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 2A. Dynamic AI Pricing & Promotion Elasticity Recalculation (Gemini 4 Hydrogen)
  app.post('/api/nexo-apex/pricing/recalculate', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const targetMarginFloorPct = Math.min(60, Math.max(5, Number(req.body?.targetMarginFloorPct) || 22));
    const fefoAggressiveness = String(req.body?.fefoAggressiveness || 'balanced').slice(0, 24);

    try {
      const ai = createServerGeminiClient();
      const state = getState();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Tối ưu hóa giá bán động và chương trình khung giờ vàng cho danh sách SKU sau với sàn biên lãi tối thiểu ${targetMarginFloorPct}% và chiến lược xả lô cận date FEFO mức "${fefoAggressiveness}":\n${JSON.stringify(
          state.dynamicPrices.map((p) => ({
            id: p.id,
            sku: p.sku,
            name: p.productName,
            channel: p.channel,
            currentPriceVnd: p.currentPriceVnd,
            costVnd: p.costVnd,
            elasticityScore: p.elasticityScore,
            fefoDaysLeft: p.fefoDaysLeft,
            demandVelocityPct: p.demandVelocityPct,
          }))
        )}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Bạn là NEXO Dynamic AI Pricing Engine. Đề xuất mức giá tối ưu mới (recommendedPriceVnd > costVnd), nhãn khuyến mãi khung giờ vàng tiếng Việt, mức tăng biên lãi dự kiến và lý giải ngắn gọn cho từng ID.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                recommendedPriceVnd: { type: Type.NUMBER },
                goldenHourWindow: { type: Type.STRING },
                suggestedPromoTag: { type: Type.STRING },
                projectedMarginDeltaPct: { type: Type.NUMBER },
                projectedRevenueLiftVnd: { type: Type.NUMBER },
                rationale: { type: Type.STRING },
              },
              required: [
                'id',
                'recommendedPriceVnd',
                'goldenHourWindow',
                'suggestedPromoTag',
                'projectedMarginDeltaPct',
                'projectedRevenueLiftVnd',
                'rationale',
              ],
            },
          },
        },
      });

      const updates = JSON.parse((response.text || '[]').trim()) as Array<Partial<ApexDynamicPriceRule>>;
      const updateMap = new Map(updates.map((u) => [String(u.id), u]));
      const nowIso = new Date().toISOString();
      const next = saveState({
        ...state,
        dynamicPrices: state.dynamicPrices.map((item) => {
          const patch = updateMap.get(item.id);
          if (!patch) return item;
          const safePrice = Math.max(Math.round(item.costVnd * 1.05), Math.round(Number(patch.recommendedPriceVnd) || item.recommendedPriceVnd));
          return {
            ...item,
            recommendedPriceVnd: safePrice,
            goldenHourWindow: String(patch.goldenHourWindow || item.goldenHourWindow),
            suggestedPromoTag: String(patch.suggestedPromoTag || item.suggestedPromoTag),
            projectedMarginDeltaPct: Number(patch.projectedMarginDeltaPct ?? item.projectedMarginDeltaPct),
            projectedRevenueLiftVnd: Number(patch.projectedRevenueLiftVnd ?? item.projectedRevenueLiftVnd),
            rationale: String(patch.rationale || item.rationale),
            status: 'recommended',
            updatedAt: nowIso,
          };
        }),
      });
      res.json({ ok: true, state: next });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi tính toán AI Pricing Engine.';
      res.status(502).json({ error: msg });
    }
  });

  // 2B. Publish or Revert Dynamic Price Rule
  app.post('/api/nexo-apex/pricing/:id/action', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const action = req.body?.action === 'revert' ? 'reverted' : 'published';
    const state = getState();
    const next = saveState({
      ...state,
      dynamicPrices: state.dynamicPrices.map((p) =>
        p.id === req.params.id
          ? {
              ...p,
              status: action,
              currentPriceVnd: action === 'published' ? p.recommendedPriceVnd : p.currentPriceVnd,
              updatedAt: new Date().toISOString(),
            }
          : p
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 3A. Computer Vision Shelf Audit (Real Gemini 4 Hydrogen Multimodal Vision / Notes)
  app.post('/api/nexo-apex/shelf-vision/audit', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;

    const storeName = String(req.body?.storeName || 'Điểm bán DMS Mới').trim().slice(0, 140);
    const routeCode = String(req.body?.routeCode || 'T5-HCM-01').trim().slice(0, 40);
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeType = String(req.body?.mimeType || 'image/jpeg').trim();
    const fileName = String(req.body?.fileName || 'dms-shelf-photo.jpg').trim().slice(0, 120);
    const fieldNotes = String(req.body?.fieldNotes || '').trim().slice(0, 1000);

    if (!imageBase64 && !fieldNotes) {
      res.status(400).json({ error: 'Vui lòng tải ảnh chụp kệ hàng DMS hoặc nhập mô tả hiện trạng kệ để AI Vision chấm điểm.' });
      return;
    }
    if (imageBase64) {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
        res.status(400).json({ error: 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP cho AI Vision Chấm Kệ.' });
        return;
      }
      if (imageBase64.length > MAX_IMAGE_BASE64_LEN) {
        res.status(413).json({ error: 'Ảnh kệ hàng vượt quá dung lượng tối đa 6MB.' });
        return;
      }
    }

    try {
      const ai = createServerGeminiClient();
      const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
      if (imageBase64) {
        parts.push({ inlineData: { mimeType, data: imageBase64 } });
      }
      parts.push({
        text:
          `Bạn là NEXO DMS Computer Vision Shelf Auditor. Chấm điểm trưng bày kệ hàng tại điểm bán "${storeName}" (Tuyến ${routeCode}).` +
          (fieldNotes ? `\nGhi chú của nhân viên thị trường: ${fieldNotes}` : '') +
          '\nĐánh giá điểm chuẩn Planogram (0-100), số mặt hàng (facingCount) trên mục tiêu 20 mặt, thị phần kệ (shareOfShelfPct), danh sách SKU hết hàng trên kệ, ghi nhận đối thủ và đề xuất hành động khắc phục bằng tiếng Việt.',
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
              planogramScorePct: { type: Type.INTEGER },
              facingCount: { type: Type.INTEGER },
              expectedFacings: { type: Type.INTEGER },
              shareOfShelfPct: { type: Type.INTEGER },
              outOfStockSkus: { type: Type.ARRAY, items: { type: Type.STRING } },
              competitorNotes: { type: Type.STRING },
              correctiveAction: { type: Type.STRING },
            },
            required: [
              'planogramScorePct',
              'facingCount',
              'expectedFacings',
              'shareOfShelfPct',
              'outOfStockSkus',
              'competitorNotes',
              'correctiveAction',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim()) as Partial<ApexShelfAuditRecord>;
      const score = Math.min(100, Math.max(20, Number(parsed.planogramScorePct) || 82));
      const actor = session.member?.fullName || session.payload?.username || 'DMS Field Rep';
      const audit: ApexShelfAuditRecord = {
        id: `sa_${crypto.randomBytes(4).toString('hex')}`,
        storeName,
        dmsRepName: actor,
        routeCode,
        planogramScorePct: score,
        facingCount: Math.max(0, Number(parsed.facingCount) || 15),
        expectedFacings: Math.max(1, Number(parsed.expectedFacings) || 20),
        shareOfShelfPct: Math.min(100, Math.max(5, Number(parsed.shareOfShelfPct) || 38)),
        outOfStockSkus: Array.isArray(parsed.outOfStockSkus) ? parsed.outOfStockSkus.slice(0, 6) : [],
        competitorNotes: String(parsed.competitorNotes || 'Không phát hiện khuyến mãi bất thường của đối thủ.'),
        correctiveAction: String(parsed.correctiveAction || 'Duy trì chuẩn trưng bày và bổ sung hàng dự phòng.'),
        imagePreviewName: fileName,
        auditedAt: new Date().toISOString(),
        status: score >= 85 ? 'verified_compliant' : 'needs_action',
      };

      const state = getState();
      const next = saveState({
        ...state,
        shelfAudits: [audit, ...state.shelfAudits].slice(0, 20),
      });
      res.json({ ok: true, audit, state: next });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi AI Vision phân tích ảnh kệ hàng.';
      res.status(502).json({ error: msg });
    }
  });

  // 3B. IoT Predictive Maintenance — Dispatch Preventive Work-Order
  app.post('/api/nexo-apex/iot/:id/dispatch', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const ticketCode = `WO-IOT-${Date.now().toString().slice(-4)}`;
    const next = saveState({
      ...state,
      iotAssets: state.iotAssets.map((asset) =>
        asset.id === req.params.id
          ? {
              ...asset,
              status: 'work_order_dispatched',
              lastTicketCode: ticketCode,
              healthScorePct: Math.min(98, asset.healthScorePct + 24),
              predictedFailureDays: null,
              anomalyNote: `Đã điều phối kỹ thuật viên bảo trì phòng ngừa (${ticketCode}). Thiết bị trở lại trạng thái giám sát an toàn.`,
              updatedAt: new Date().toISOString(),
            }
          : asset
      ),
    });
    res.json({ ok: true, ticketCode, state: next });
  });

  // 4A. Supplier EDI — Create Advance Ship Notice (ASN)
  app.post('/api/nexo-apex/edi/asn', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const supplierName = String(req.body?.supplierName || '').trim().slice(0, 140);
    const poCode = String(req.body?.poCode || `PO-2612-${Math.floor(200 + Math.random() * 700)}`).trim().slice(0, 40);
    const cartonCount = Math.max(1, Math.min(5000, Number(req.body?.cartonCount) || 24));
    const totalUnits = Math.max(1, Math.min(500_000, Number(req.body?.totalUnits) || 1200));
    const totalValueVnd = Math.max(0, Number(req.body?.totalValueVnd) || 85_000_000);
    const destinationWarehouse = String(req.body?.destinationWarehouse || 'KHO-HCM-01 · Cửa Dock #1').trim().slice(0, 80);
    const carrierPlate = String(req.body?.carrierPlate || '51D-604.22 (Xe tải NCC)').trim().slice(0, 60);

    if (!supplierName) {
      res.status(400).json({ error: 'Vui lòng nhập tên nhà cung cấp cho phiếu ASN.' });
      return;
    }

    const suffix = Math.floor(1000 + Math.random() * 8999);
    const shipment: ApexEdiAsnShipment = {
      id: `asn_${crypto.randomBytes(4).toString('hex')}`,
      asnCode: `ASN-2612-${suffix}`,
      poCode,
      supplierName,
      ssccPalletCode: `SSCC-8936012${suffix}001`,
      cartonCount,
      totalUnits,
      totalValueVnd,
      etaDate: new Date().toISOString().slice(0, 10),
      carrierPlate,
      destinationWarehouse,
      status: 'supplier_confirmed',
      confirmedAt: new Date().toISOString(),
    };

    const state = getState();
    const next = saveState({
      ...state,
      ediShipments: [shipment, ...state.ediShipments].slice(0, 25),
    });
    res.json({ ok: true, shipment, state: next });
  });

  // 4B. Supplier EDI — 1-Click Receive ASN into WMS
  app.post('/api/nexo-apex/edi/asn/:id/receive', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const next = saveState({
      ...state,
      ediShipments: state.ediShipments.map((s) =>
        s.id === req.params.id
          ? { ...s, status: 'received_wms', receivedAt: new Date().toISOString() }
          : s
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 4C. AI Auto-Contract Negotiation Counter-Proposal (Gemini 4 Hydrogen)
  app.post('/api/nexo-apex/edi/negotiate', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const supplierName = String(req.body?.supplierName || '').trim().slice(0, 140);
    const annualVolumeVnd = Math.max(10_000_000, Number(req.body?.annualVolumeVnd) || 1_500_000_000);
    const currentTerms = String(req.body?.currentTerms || '').trim().slice(0, 800);

    if (!supplierName || !currentTerms) {
      res.status(400).json({ error: 'Vui lòng nhập tên nhà cung cấp và điều khoản hợp đồng hiện tại.' });
      return;
    }

    try {
      const ai = createServerGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Phân tích điều khoản hợp đồng mua hàng với NCC "${supplierName}" (doanh số năm ${annualVolumeVnd.toLocaleString('vi-VN')} VND). Điều khoản hiện tại: "${currentTerms}". Soạn phương án phản đề xuất thương thảo tối ưu dòng tiền (Net terms), chiết khấu sản lượng (Rebate) và điều khoản phạt SLA/OTIF.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              aiCounterProposal: { type: Type.STRING },
              targetSavingsVnd: { type: Type.NUMBER },
              riskFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['aiCounterProposal', 'targetSavingsVnd', 'riskFlags'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim()) as Partial<ApexContractNegotiation>;
      const negotiation: ApexContractNegotiation = {
        id: `cn_${crypto.randomBytes(4).toString('hex')}`,
        supplierName,
        contractCode: `HĐNT-2027-${Math.floor(100 + Math.random() * 899)}`,
        annualVolumeVnd,
        currentTerms,
        aiCounterProposal: String(parsed.aiCounterProposal || 'Đề xuất giãn công nợ Net 30 và áp rebate 2% theo quý.'),
        targetSavingsVnd: Math.max(0, Number(parsed.targetSavingsVnd) || Math.round(annualVolumeVnd * 0.03)),
        riskFlags: Array.isArray(parsed.riskFlags) ? parsed.riskFlags.slice(0, 5) : [],
        status: 'draft_counter',
        createdAt: new Date().toISOString(),
      };

      const state = getState();
      const next = saveState({
        ...state,
        contractNegotiations: [negotiation, ...state.contractNegotiations].slice(0, 15),
      });
      res.json({ ok: true, negotiation, state: next });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi AI phân tích hợp đồng NCC.';
      res.status(502).json({ error: msg });
    }
  });

  // 5A. Zero-Trust ABAC — Toggle or Create Policy
  app.post('/api/nexo-apex/abac/policies', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const name = String(req.body?.name || '').trim().slice(0, 140);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên chính sách Zero-Trust ABAC.' });
      return;
    }
    const effect =
      req.body?.effect === 'deny' || req.body?.effect === 'step_up_2fa' ? req.body.effect : 'allow';
    const rawRoles = Array.isArray(req.body?.roles)
      ? req.body.roles.map((r: unknown) => String(r).trim()).filter(Boolean)
      : ['manager'];

    const policy: ApexAbacPolicy = {
      id: `abac_${crypto.randomBytes(4).toString('hex')}`,
      code: `ZT-RULE-${Math.floor(100 + Math.random() * 899)}`,
      name,
      effect,
      roles: rawRoles.length > 0 ? rawRoles : ['manager'],
      branchScope: String(req.body?.branchScope || 'ALL').trim().slice(0, 40),
      channelScope: String(req.body?.channelScope || 'ALL').trim().slice(0, 40),
      maxOrderAmountVnd: Math.max(0, Number(req.body?.maxOrderAmountVnd) || 0),
      allowedHoursStart: Math.min(23, Math.max(0, Number(req.body?.allowedHoursStart) || 6)),
      allowedHoursEnd: Math.min(23, Math.max(0, Number(req.body?.allowedHoursEnd) || 22)),
      requireMfa: Boolean(req.body?.requireMfa),
      enabled: true,
      hitCount: 0,
    };

    const state = getState();
    const next = saveState({
      ...state,
      abacPolicies: [policy, ...state.abacPolicies].slice(0, 25),
    });
    res.json({ ok: true, policy, state: next });
  });

  app.post('/api/nexo-apex/abac/policies/:id/toggle', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const next = saveState({
      ...state,
      abacPolicies: state.abacPolicies.map((p) =>
        p.id === req.params.id ? { ...p, enabled: !p.enabled } : p
      ),
    });
    res.json({ ok: true, state: next });
  });

  // 5B. Zero-Trust ABAC — Server-Side Real-Time Policy Simulator
  app.post('/api/nexo-apex/abac/simulate', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const state = getState();
    const result = evaluateAbacRequest(state.abacPolicies, {
      role: String(req.body?.role || 'staff').trim(),
      branch: String(req.body?.branch || 'HCM-01').trim(),
      channel: String(req.body?.channel || 'POS').trim(),
      amountVnd: Math.max(0, Number(req.body?.amountVnd) || 0),
      hour: Math.min(23, Math.max(0, Number(req.body?.hour) || 14)),
      hasMfa: Boolean(req.body?.hasMfa),
    });

    const next = saveState({
      ...state,
      abacPolicies: state.abacPolicies.map((p) =>
        p.code === result.matchedPolicyCode ? { ...p, hitCount: p.hitCount + 1 } : p
      ),
    });
    res.json({ ok: true, result, state: next });
  });

  // 5C. 1-Click Sandbox Branching — Clone Live Snapshot
  app.post('/api/nexo-apex/sandbox/clone', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const rawName = String(req.body?.branchName || '').trim().slice(0, 80);
    const purpose = String(req.body?.purpose || 'Thử nghiệm chính sách giá & khuyến mãi mới').trim().slice(0, 200);
    const priceChangePct = Math.min(30, Math.max(-30, Number(req.body?.priceChangePct) || 0));
    const promoBudgetDeltaVnd = Math.max(0, Number(req.body?.promoBudgetDeltaVnd) || 50_000_000);

    const slug = (rawName || `exp-${Date.now().toString().slice(-4)}`)
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, '-');

    // Deterministic impact calculation from elasticity & promo spend
    const projectedRevenueDeltaPct = Number(
      Math.max(-18, Math.min(35, promoBudgetDeltaVnd / 12_000_000 - priceChangePct * 0.45 + 6.2)).toFixed(1)
    );
    const projectedMarginDeltaPct = Number(
      Math.max(-12, Math.min(22, priceChangePct * 0.68 - promoBudgetDeltaVnd / 60_000_000 + 1.4)).toFixed(1)
    );
    const stockoutRiskPct = Number(
      Math.max(1.5, Math.min(45, 4.2 + Math.max(0, projectedRevenueDeltaPct) * 0.55)).toFixed(1)
    );

    const actor = session.member?.fullName || session.payload?.username || 'Admin';
    const branch: ApexSandboxBranch = {
      id: `sb_${crypto.randomBytes(4).toString('hex')}`,
      branchName: slug.startsWith('sandbox/') ? slug : `sandbox/${slug}`,
      purpose,
      sourceSnapshot: `LIVE-PROD · ${new Date().toLocaleDateString('vi-VN')}`,
      priceChangePct,
      promoBudgetDeltaVnd,
      projectedRevenueDeltaPct,
      projectedMarginDeltaPct,
      stockoutRiskPct,
      status: 'active_testing',
      createdBy: actor,
      createdAt: new Date().toISOString(),
    };

    const state = getState();
    const next = saveState({
      ...state,
      sandboxBranches: [branch, ...state.sandboxBranches].slice(0, 15),
    });
    res.json({ ok: true, branch, state: next });
  });

  // 5D. Sandbox Branch — Promote to Production or Discard
  app.post('/api/nexo-apex/sandbox/:id/action', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const status = req.body?.action === 'discard' ? 'discarded' : 'promoted_live';
    const state = getState();
    const next = saveState({
      ...state,
      sandboxBranches: state.sandboxBranches.map((b) =>
        b.id === req.params.id ? { ...b, status } : b
      ),
    });
    res.json({ ok: true, state: next });
  });
}
