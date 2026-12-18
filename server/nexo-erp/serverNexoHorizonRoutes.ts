import type { Express, Request, Response } from 'express';
import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  HorizonAuctionBid,
  HorizonFranchiseContract,
  HorizonFranchiseSettlementLog,
  HorizonInvestorRoomPublicLink,
  HorizonReverseAuction,
  HorizonVrpRoutePlan,
  NexoHorizonState,
} from '../../src/nexo-erp/types/nexoHorizon.ts';

interface MemberSessionInfo {
  payload?: { username?: string; role?: string; fullName?: string };
  member?: { username?: string; fullName?: string; role?: string };
}

interface RegisterNexoHorizonDeps {
  stateFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: <T>(filePath: string, data: T) => void;
  requireMemberSession: (req: Request, res: Response) => MemberSessionInfo | null;
}

interface StoredInvestorRoomRecord extends HorizonInvestorRoomPublicLink {
  passcodeSalt: string;
  passcodeHash: string;
}

interface StoredHorizonState extends Omit<NexoHorizonState, 'investorRooms'> {
  investorRooms: StoredInvestorRoomRecord[];
}

const investorUnlockRateBuckets = new Map<string, number[]>();

function hashPasscode(passcode: string, salt: string): string {
  return crypto.scryptSync(passcode, salt, 32).toString('hex');
}

function verifyPasscode(passcode: string, salt: string, expectedHex: string): boolean {
  const actual = Buffer.from(hashPasscode(passcode, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function createServerGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập khóa trong Settings > Secrets để chạy NEXO Horizon AI.'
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

function calcFranchiseFee(c: {
  todayPosRevenueVnd: number;
  royaltyPct: number;
  marketingFundPct: number;
  techFeeVnd: number;
}): { royaltyVnd: number; marketingVnd: number; techDailyVnd: number; totalVnd: number } {
  const royaltyVnd = Math.round((c.todayPosRevenueVnd * c.royaltyPct) / 100);
  const marketingVnd = Math.round((c.todayPosRevenueVnd * c.marketingFundPct) / 100);
  const techDailyVnd = Math.round(c.techFeeVnd / 30);
  return {
    royaltyVnd,
    marketingVnd,
    techDailyVnd,
    totalVnd: royaltyVnd + marketingVnd + techDailyVnd,
  };
}

function buildSeedHorizonState(): StoredHorizonState {
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const defaultSalt = crypto.randomBytes(16).toString('hex');
  // Demo room ships with passcode "NEXO2027" stored strictly as scrypt hash (never plaintext in state)
  const demoRoomHash = hashPasscode('NEXO2027', defaultSalt);

  return {
    franchiseContracts: [
      {
        id: 'fc_1',
        contractCode: 'SC-FRN-Q1-01',
        franchiseeName: 'Công ty TNHH Minh Khang Retail',
        storeName: 'NEXO Flagship Nguyễn Huệ — Q.1',
        city: 'TP.HCM',
        royaltyPct: 5.5,
        marketingFundPct: 2.0,
        techFeeVnd: 4_500_000,
        todayPosRevenueVnd: 84_600_000,
        mtdPosRevenueVnd: 1_940_000_000,
        calculatedFeeDueVnd: 6_495_000,
        vietQrRef: `NEXOFRN-Q1-${today.replace(/-/g, '')}`,
        vietQrBankInfo: 'Vietcombank · 0071001928888 · NEXO HOLDINGS JSC',
        smartContractHash: 'sha256:8e2a91c4f70b3d19a5e6c201',
        status: 'vietqr_issued',
        lastSettledAt: nowIso,
      },
      {
        id: 'fc_2',
        contractCode: 'SC-FRN-DN-04',
        franchiseeName: 'Hộ KD Hoàng Gia Đà Nẵng',
        storeName: 'NEXO Riverside Bạch Đằng — Đà Nẵng',
        city: 'Đà Nẵng',
        royaltyPct: 5.0,
        marketingFundPct: 2.0,
        techFeeVnd: 3_900_000,
        todayPosRevenueVnd: 52_400_000,
        mtdPosRevenueVnd: 1_180_000_000,
        calculatedFeeDueVnd: 3_798_000,
        vietQrRef: `NEXOFRN-DN-${today.replace(/-/g, '')}`,
        vietQrBankInfo: 'Vietcombank · 0071001928888 · NEXO HOLDINGS JSC',
        smartContractHash: 'sha256:4c71d2a8b90e6f31c2b89012',
        status: 'accruing',
      },
      {
        id: 'fc_3',
        contractCode: 'SC-FRN-HN-07',
        franchiseeName: 'TNHH Phát Triển Chuỗi Tràng Tiền',
        storeName: 'NEXO Coffee & Bakery Hoàn Kiếm — HN',
        city: 'Hà Nội',
        royaltyPct: 6.0,
        marketingFundPct: 2.0,
        techFeeVnd: 4_500_000,
        todayPosRevenueVnd: 71_800_000,
        mtdPosRevenueVnd: 1_650_000_000,
        calculatedFeeDueVnd: 5_894_000,
        vietQrRef: `NEXOFRN-HN-${today.replace(/-/g, '')}`,
        vietQrBankInfo: 'Vietcombank · 0071001928888 · NEXO HOLDINGS JSC',
        smartContractHash: 'sha256:1b9f05e3a48c7d22f8a14099',
        status: 'settled',
        lastSettledAt: nowIso,
      },
    ],
    franchiseSettlements: [
      {
        id: 'fsl_1',
        contractCode: 'SC-FRN-HN-07',
        storeName: 'NEXO Coffee & Bakery Hoàn Kiếm — HN',
        periodDate: today,
        posRevenueVnd: 71_800_000,
        royaltyVnd: 4_308_000,
        marketingVnd: 1_436_000,
        techFeeVnd: 150_000,
        totalSplitVnd: 5_894_000,
        vietQrRef: `NEXOFRN-HN-${today.replace(/-/g, '')}`,
        status: 'settled',
        createdAt: nowIso,
      },
    ],
    vrpPendingStops: [
      {
        id: 'st_vrp_1',
        orderCode: 'SO-2612-841',
        customerName: 'Siêu thị Mini Nam Sài Gòn',
        district: 'Quận 7',
        weightKg: 340,
        volumeM3: 1.4,
        timeWindow: '08:00 – 10:30',
        priority: 'urgent',
        gpsCoords: '10.7340° N, 106.7218° E',
      },
      {
        id: 'st_vrp_2',
        orderCode: 'SO-2612-844',
        customerName: 'Chuỗi Tiệm Bánh La Vie',
        district: 'Quận 1',
        weightKg: 215,
        volumeM3: 0.9,
        timeWindow: '08:30 – 11:00',
        priority: 'urgent',
        gpsCoords: '10.7769° N, 106.7009° E',
      },
      {
        id: 'st_vrp_3',
        orderCode: 'SO-2612-849',
        customerName: 'Đại lý Phân phối Minh Long',
        district: 'TP. Thủ Đức',
        weightKg: 620,
        volumeM3: 2.6,
        timeWindow: '09:30 – 12:00',
        priority: 'normal',
        gpsCoords: '10.8494° N, 106.7537° E',
      },
      {
        id: 'st_vrp_4',
        orderCode: 'SO-2612-852',
        customerName: 'Cửa hàng Tiện lợi An Khang',
        district: 'Q. Bình Thạnh',
        weightKg: 280,
        volumeM3: 1.1,
        timeWindow: '09:00 – 11:30',
        priority: 'normal',
        gpsCoords: '10.8038° N, 106.7144° E',
      },
      {
        id: 'st_vrp_5',
        orderCode: 'SO-2612-858',
        customerName: 'Khách sạn Riverside Landmark',
        district: 'Quận 4',
        weightKg: 410,
        volumeM3: 1.7,
        timeWindow: '10:00 – 12:30',
        priority: 'urgent',
        gpsCoords: '10.7578° N, 106.7013° E',
      },
    ],
    vrpRoutes: [
      {
        id: 'vrp_1',
        routeCode: 'VRP-HCM-SANG-01',
        vehiclePlate: '51C-892.41 (Xe lạnh 1.5T)',
        driverName: 'Đỗ Hoàng Nam',
        capacityKg: 1500,
        usedKg: 965,
        stops: [
          {
            id: 'st_vrp_2',
            orderCode: 'SO-2612-844',
            customerName: 'Chuỗi Tiệm Bánh La Vie',
            district: 'Quận 1',
            weightKg: 215,
            volumeM3: 0.9,
            timeWindow: '08:30 – 11:00',
            priority: 'urgent',
            gpsCoords: '10.7769° N, 106.7009° E',
          },
          {
            id: 'st_vrp_5',
            orderCode: 'SO-2612-858',
            customerName: 'Khách sạn Riverside Landmark',
            district: 'Quận 4',
            weightKg: 410,
            volumeM3: 1.7,
            timeWindow: '10:00 – 12:30',
            priority: 'urgent',
            gpsCoords: '10.7578° N, 106.7013° E',
          },
          {
            id: 'st_vrp_1',
            orderCode: 'SO-2612-841',
            customerName: 'Siêu thị Mini Nam Sài Gòn',
            district: 'Quận 7',
            weightKg: 340,
            volumeM3: 1.4,
            timeWindow: '08:00 – 10:30',
            priority: 'urgent',
            gpsCoords: '10.7340° N, 106.7218° E',
          },
        ],
        naiveDistanceKm: 48.6,
        optimizedDistanceKm: 35.2,
        fuelSavedPct: 27.6,
        estimatedFuelCostVnd: 245_000,
        co2SavedKg: 4.8,
        aiReasoning: 'Gom cụm trục Nam (Q.1 → Q.4 → Q.7) tránh quay đầu qua cầu Kênh Tẻ, đạt 64% tải trọng xe lạnh và đúng 100% khung giờ giao hàng gấp.',
        status: 'planned',
        updatedAt: nowIso,
      },
      {
        id: 'vrp_2',
        routeCode: 'VRP-HCM-SANG-02',
        vehiclePlate: '51D-604.22 (Xe tải 1.2T)',
        driverName: 'Nguyễn Thanh Tùng',
        capacityKg: 1200,
        usedKg: 900,
        stops: [
          {
            id: 'st_vrp_4',
            orderCode: 'SO-2612-852',
            customerName: 'Cửa hàng Tiện lợi An Khang',
            district: 'Q. Bình Thạnh',
            weightKg: 280,
            volumeM3: 1.1,
            timeWindow: '09:00 – 11:30',
            priority: 'normal',
            gpsCoords: '10.8038° N, 106.7144° E',
          },
          {
            id: 'st_vrp_3',
            orderCode: 'SO-2612-849',
            customerName: 'Đại lý Phân phối Minh Long',
            district: 'TP. Thủ Đức',
            weightKg: 620,
            volumeM3: 2.6,
            timeWindow: '09:30 – 12:00',
            priority: 'normal',
            gpsCoords: '10.8494° N, 106.7537° E',
          },
        ],
        naiveDistanceKm: 39.4,
        optimizedDistanceKm: 30.8,
        fuelSavedPct: 21.8,
        estimatedFuelCostVnd: 198_000,
        co2SavedKg: 3.1,
        aiReasoning: 'Gom tuyến trục Đông (Bình Thạnh → Xa lộ Hà Nội → Thủ Đức), tối ưu 75% tải trọng và giảm 8,6 km chạy rỗng.',
        status: 'planned',
        updatedAt: nowIso,
      },
    ],
    reverseAuctions: [
      {
        id: 'auc_1',
        auctionCode: 'RA-2612-01',
        sku: 'SKU-CF-RAW01',
        materialName: 'Cà Phê Nhân Xanh Arabica Cầu Đất Sàn 18 (Lô Q1/2027)',
        qty: 5000,
        unit: 'kg',
        ceilingPriceVnd: 148_000,
        reserveTargetVnd: 136_000,
        currentLowestBidVnd: 138_500,
        savingsVsCeilingVnd: 47_500_000,
        endsAtLabel: 'Còn 02 giờ 18 phút',
        bids: [
          {
            id: 'bid_1',
            supplierName: 'Nông Sản Cao Nguyên Lâm Đồng',
            otifPct: 97,
            unitPriceVnd: 138_500,
            leadTimeDays: 4,
            note: 'Bao kiểm ẩm <12.5%, giao thẳng kho HCM-01',
            submittedAt: nowIso,
          },
          {
            id: 'bid_2',
            supplierName: 'HTX Cà Phê Đặc Sản Đà Lạt',
            otifPct: 95,
            unitPriceVnd: 141_200,
            leadTimeDays: 5,
            note: 'Hỗ trợ công nợ Net 30',
            submittedAt: nowIso,
          },
          {
            id: 'bid_3',
            supplierName: 'TNHH Nông Sản Tây Nguyên Xanh',
            otifPct: 92,
            unitPriceVnd: 144_900,
            leadTimeDays: 6,
            note: 'Giá đã bao gồm VAT 5%',
            submittedAt: nowIso,
          },
        ],
        status: 'live',
        createdAt: nowIso,
      },
      {
        id: 'auc_2',
        auctionCode: 'RA-2612-02',
        sku: 'SKU-PKG-09',
        materialName: 'Thùng Carton 5 Lớp In Logo NEXO (40×30×25cm)',
        qty: 25000,
        unit: 'thùng',
        ceilingPriceVnd: 12_400,
        reserveTargetVnd: 10_900,
        currentLowestBidVnd: 11_150,
        savingsVsCeilingVnd: 31_250_000,
        endsAtLabel: 'Còn 04 giờ 45 phút',
        bids: [
          {
            id: 'bid_4',
            supplierName: 'Carton Việt Hưng JSC',
            otifPct: 98,
            unitPriceVnd: 11_150,
            leadTimeDays: 3,
            note: 'Miễn phí khuôn in & giao 2 đợt theo lịch WMS',
            submittedAt: nowIso,
          },
          {
            id: 'bid_5',
            supplierName: 'Công ty CP Bao Bì Phương Nam',
            otifPct: 96,
            unitPriceVnd: 11_480,
            leadTimeDays: 4,
            note: 'Tặng kèm 500 cuộn băng keo in thương hiệu',
            submittedAt: nowIso,
          },
        ],
        status: 'live',
        createdAt: nowIso,
      },
    ],
    investorRooms: [
      {
        id: 'inv_1',
        accessToken: 'NEXO-IR-Q42026',
        title: 'Báo cáo Cổ đông & Quỹ Đầu tư — Kỳ Q4/2026',
        audienceType: 'shareholder',
        periodLabel: 'Q4/2026 (YTD)',
        expiresAt: '2027-03-31',
        active: true,
        accessCount: 12,
        lastAccessedAt: nowIso,
        createdBy: 'CFO Office',
        createdAt: nowIso,
        passcodeSalt: defaultSalt,
        passcodeHash: demoRoomHash,
      },
    ],
    investorSnapshot: {
      organizationName: 'NEXO Holdings JSC',
      domain: 'nexoerp.asia',
      periodLabel: 'Q4/2026 · Realtime Audited View',
      generatedAt: nowIso,
      kpis: {
        monthlyRevenueVnd: 13_840_000_000,
        grossMarginPct: 43.2,
        ebitdaMarginPct: 19.6,
        netCashVnd: 5_420_000_000,
        cashRunwayMonths: 22.4,
        activeStoresCount: 28,
        yoyGrowthPct: 38.4,
        otifCompliancePct: 96.8,
      },
      monthlySeries: [
        { month: 'T7', revenueM: 10_420, ebitdaM: 1_840, cashM: 4_120 },
        { month: 'T8', revenueM: 11_180, ebitdaM: 2_050, cashM: 4_390 },
        { month: 'T9', revenueM: 11_860, ebitdaM: 2_210, cashM: 4_680 },
        { month: 'T10', revenueM: 12_450, ebitdaM: 2_390, cashM: 4_950 },
        { month: 'T11', revenueM: 13_120, ebitdaM: 2_540, cashM: 5_190 },
        { month: 'T12', revenueM: 13_840, ebitdaM: 2_712, cashM: 5_420 },
      ],
      boardroomMemo:
        'Doanh thu hợp nhất tháng 12 đạt 13,84 tỷ đồng (+38,4% YoY) trên 28 điểm bán & nhượng quyền đang vận hành. Biên EBITDA duy trì ở mức 19,6% nhờ tối ưu định giá động FEFO, đấu giá ngược nguyên liệu giảm 7,8% giá vốn và tự động đối soát 99,4% giao dịch VietQR. Tiền mặt ròng đạt 5,42 tỷ đồng tương đương 22,4 tháng runway an toàn.',
      auditTrail: [
        {
          id: 'aud_1',
          timestamp: nowIso,
          module: 'GL / TT200',
          event: 'Khóa sổ hợp nhất 4 pháp nhân & loại trừ giao dịch nội bộ kỳ 12/2026',
          actor: 'Kế toán trưởng',
          sha256: '9A4F2C81E0B74410D6F8A21C',
        },
        {
          id: 'aud_2',
          timestamp: nowIso,
          module: 'FRANCHISE',
          event: 'Đối soát tự động 100% phí Royalty & Quỹ Marketing qua VietQR toàn chuỗi',
          actor: 'Smart Split Engine',
          sha256: '4C18E9B3F20D6A71B83E109F',
        },
        {
          id: 'aud_3',
          timestamp: nowIso,
          module: 'PROCUREMENT',
          event: 'Chốt 3-Way Match 100% hóa đơn VAT đầu vào, 0 chứng từ vượt ngưỡng 2%',
          actor: 'NEXO Shield',
          sha256: '7E02D1A6C94F5B88E12C440A',
        },
      ],
    },
    updatedAt: nowIso,
  };
}

function sanitizeHorizonForClient(stored: StoredHorizonState): NexoHorizonState {
  return {
    ...stored,
    investorRooms: stored.investorRooms.map((r) => ({
      id: r.id,
      accessToken: r.accessToken,
      title: r.title,
      audienceType: r.audienceType,
      periodLabel: r.periodLabel,
      expiresAt: r.expiresAt,
      active: r.active,
      accessCount: r.accessCount,
      lastAccessedAt: r.lastAccessedAt,
      createdBy: r.createdBy,
      createdAt: r.createdAt,
    })),
  };
}

export function registerNexoHorizonRoutes(app: Express, deps: RegisterNexoHorizonDeps) {
  const { stateFile, readJsonFile, writeJsonFile, requireMemberSession } = deps;

  const getStored = (): StoredHorizonState => {
    const seed = buildSeedHorizonState();
    const loaded = readJsonFile<Partial<StoredHorizonState>>(stateFile, seed);
    return {
      ...seed,
      ...loaded,
      franchiseContracts: Array.isArray(loaded.franchiseContracts)
        ? loaded.franchiseContracts
        : seed.franchiseContracts,
      franchiseSettlements: Array.isArray(loaded.franchiseSettlements)
        ? loaded.franchiseSettlements
        : seed.franchiseSettlements,
      vrpPendingStops: Array.isArray(loaded.vrpPendingStops) ? loaded.vrpPendingStops : seed.vrpPendingStops,
      vrpRoutes: Array.isArray(loaded.vrpRoutes) ? loaded.vrpRoutes : seed.vrpRoutes,
      reverseAuctions: Array.isArray(loaded.reverseAuctions) ? loaded.reverseAuctions : seed.reverseAuctions,
      investorRooms: Array.isArray(loaded.investorRooms) ? loaded.investorRooms : seed.investorRooms,
      investorSnapshot: loaded.investorSnapshot || seed.investorSnapshot,
    };
  };

  const saveStored = (next: StoredHorizonState): NexoHorizonState => {
    const stamped: StoredHorizonState = { ...next, updatedAt: new Date().toISOString() };
    writeJsonFile(stateFile, stamped);
    return sanitizeHorizonForClient(stamped);
  };

  // GET full Horizon state (authenticated ERP members)
  app.get('/api/nexo-horizon/state', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    res.json({ ok: true, state: sanitizeHorizonForClient(getStored()) });
  });

  // H1A. Smart Franchise — Run Daily Auto Revenue-Split & Issue VietQR
  app.post('/api/nexo-horizon/franchise/settle-day', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const contractId = typeof req.body?.contractId === 'string' ? req.body.contractId.trim() : '';
    const stored = getStored();
    const today = new Date().toISOString().slice(0, 10);
    const nowIso = new Date().toISOString();
    const newLogs: HorizonFranchiseSettlementLog[] = [];

    const nextContracts = stored.franchiseContracts.map((c) => {
      if (contractId && c.id !== contractId) return c;
      if (c.status === 'settled') return c;
      const calc = calcFranchiseFee(c);
      const ref = `NEXOFRN-${c.contractCode.slice(-4)}-${Date.now().toString().slice(-4)}`;
      newLogs.push({
        id: `fsl_${crypto.randomBytes(4).toString('hex')}`,
        contractCode: c.contractCode,
        storeName: c.storeName,
        periodDate: today,
        posRevenueVnd: c.todayPosRevenueVnd,
        royaltyVnd: calc.royaltyVnd,
        marketingVnd: calc.marketingVnd,
        techFeeVnd: calc.techDailyVnd,
        totalSplitVnd: calc.totalVnd,
        vietQrRef: ref,
        status: 'vietqr_issued',
        createdAt: nowIso,
      });
      return {
        ...c,
        calculatedFeeDueVnd: calc.totalVnd,
        vietQrRef: ref,
        status: 'vietqr_issued' as const,
      };
    });

    const state = saveStored({
      ...stored,
      franchiseContracts: nextContracts,
      franchiseSettlements: [...newLogs, ...stored.franchiseSettlements].slice(0, 40),
    });
    res.json({ ok: true, issuedCount: newLogs.length, state });
  });

  // H1B. Smart Franchise — Confirm VietQR Payment Settled
  app.post('/api/nexo-horizon/franchise/:id/mark-paid', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const stored = getStored();
    const nowIso = new Date().toISOString();
    const target = stored.franchiseContracts.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy hợp đồng nhượng quyền.' });
      return;
    }
    const state = saveStored({
      ...stored,
      franchiseContracts: stored.franchiseContracts.map((c) =>
        c.id === req.params.id ? { ...c, status: 'settled', lastSettledAt: nowIso } : c
      ),
      franchiseSettlements: stored.franchiseSettlements.map((log) =>
        log.vietQrRef === target.vietQrRef ? { ...log, status: 'settled' } : log
      ),
    });
    res.json({ ok: true, state });
  });

  // H1C. Smart Franchise — Add New Contract
  app.post('/api/nexo-horizon/franchise/contracts', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const franchiseeName = String(req.body?.franchiseeName || '').trim().slice(0, 140);
    const storeName = String(req.body?.storeName || '').trim().slice(0, 140);
    const city = String(req.body?.city || 'TP.HCM').trim().slice(0, 60);
    const royaltyPct = Math.min(25, Math.max(1, Number(req.body?.royaltyPct) || 5.5));
    const marketingFundPct = Math.min(15, Math.max(0, Number(req.body?.marketingFundPct) || 2.0));
    const todayPosRevenueVnd = Math.max(1_000_000, Number(req.body?.todayPosRevenueVnd) || 45_000_000);

    if (!franchiseeName || !storeName) {
      res.status(400).json({ error: 'Vui lòng nhập tên đối tác nhượng quyền và tên cửa hàng.' });
      return;
    }

    const techFeeVnd = 4_200_000;
    const calc = calcFranchiseFee({ todayPosRevenueVnd, royaltyPct, marketingFundPct, techFeeVnd });
    const code = `SC-FRN-${Math.floor(100 + Math.random() * 899)}`;
    const hash = crypto
      .createHash('sha256')
      .update(`${code}|${franchiseeName}|${royaltyPct}|${marketingFundPct}`)
      .digest('hex')
      .slice(0, 24);

    const contract: HorizonFranchiseContract = {
      id: `fc_${crypto.randomBytes(4).toString('hex')}`,
      contractCode: code,
      franchiseeName,
      storeName,
      city,
      royaltyPct,
      marketingFundPct,
      techFeeVnd,
      todayPosRevenueVnd,
      mtdPosRevenueVnd: todayPosRevenueVnd * 18,
      calculatedFeeDueVnd: calc.totalVnd,
      vietQrRef: `NEXOFRN-${code.slice(-3)}-${Date.now().toString().slice(-4)}`,
      vietQrBankInfo: 'Vietcombank · 0071001928888 · NEXO HOLDINGS JSC',
      smartContractHash: `sha256:${hash}`,
      status: 'accruing',
    };

    const stored = getStored();
    const state = saveStored({
      ...stored,
      franchiseContracts: [contract, ...stored.franchiseContracts].slice(0, 30),
    });
    res.json({ ok: true, contract, state });
  });

  // H2A. AI Fleet VRP Route Optimization (Gemini 4 Hydrogen)
  app.post('/api/nexo-horizon/vrp/optimize', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const priorityGoal = String(req.body?.priorityGoal || 'min_fuel').slice(0, 40);

    try {
      const ai = createServerGeminiClient();
      const stored = getStored();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Tối ưu hóa định tuyến giao hàng VRP & ghép chuyến đội xe theo mục tiêu "${priorityGoal}" cho danh sách điểm giao và 2 xe tải hiện có:\nĐiểm giao: ${JSON.stringify(
          stored.vrpPendingStops
        )}\nĐội xe hiện tại: ${JSON.stringify(
          stored.vrpRoutes.map((r) => ({
            id: r.id,
            routeCode: r.routeCode,
            vehiclePlate: r.vehiclePlate,
            capacityKg: r.capacityKg,
          }))
        )}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Bạn là NEXO AI Fleet VRP Optimizer. Sắp xếp lại thứ tự điểm giao hợp lý theo cụm quận, giữ tổng khối lượng dưới tải trọng xe, giảm quãng đường tối ưu hơn naiveDistanceKm từ 18-32%, tính chi phí nhiên liệu ước tính (VND) và giải thích ngắn gọn bằng tiếng Việt.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                stopIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                naiveDistanceKm: { type: Type.NUMBER },
                optimizedDistanceKm: { type: Type.NUMBER },
                estimatedFuelCostVnd: { type: Type.NUMBER },
                co2SavedKg: { type: Type.NUMBER },
                aiReasoning: { type: Type.STRING },
              },
              required: [
                'id',
                'stopIds',
                'naiveDistanceKm',
                'optimizedDistanceKm',
                'estimatedFuelCostVnd',
                'co2SavedKg',
                'aiReasoning',
              ],
            },
          },
        },
      });

      const plans = JSON.parse((response.text || '[]').trim()) as Array<{
        id: string;
        stopIds: string[];
        naiveDistanceKm: number;
        optimizedDistanceKm: number;
        estimatedFuelCostVnd: number;
        co2SavedKg: number;
        aiReasoning: string;
      }>;
      const stopMap = new Map(stored.vrpPendingStops.map((s) => [s.id, s]));
      const planMap = new Map(plans.map((p) => [p.id, p]));
      const nowIso = new Date().toISOString();

      const nextRoutes: HorizonVrpRoutePlan[] = stored.vrpRoutes.map((route) => {
        const patch = planMap.get(route.id);
        if (!patch) return route;
        const resolvedStops = (Array.isArray(patch.stopIds) ? patch.stopIds : [])
          .map((sid) => stopMap.get(sid))
          .filter((x): x is NonNullable<typeof x> => Boolean(x));
        const stopsToUse = resolvedStops.length > 0 ? resolvedStops : route.stops;
        const usedKg = stopsToUse.reduce((acc, s) => acc + s.weightKg, 0);
        const naiveKm = Math.max(10, Number(patch.naiveDistanceKm) || route.naiveDistanceKm);
        const optKm = Math.max(6, Math.min(naiveKm * 0.92, Number(patch.optimizedDistanceKm) || route.optimizedDistanceKm));
        const fuelSavedPct = Number((((naiveKm - optKm) / naiveKm) * 100).toFixed(1));
        return {
          ...route,
          stops: stopsToUse,
          usedKg,
          naiveDistanceKm: Number(naiveKm.toFixed(1)),
          optimizedDistanceKm: Number(optKm.toFixed(1)),
          fuelSavedPct,
          estimatedFuelCostVnd: Math.max(80_000, Math.round(Number(patch.estimatedFuelCostVnd) || route.estimatedFuelCostVnd)),
          co2SavedKg: Number(Math.max(1, Number(patch.co2SavedKg) || route.co2SavedKg).toFixed(1)),
          aiReasoning: String(patch.aiReasoning || route.aiReasoning),
          status: 'planned',
          updatedAt: nowIso,
        };
      });

      const state = saveStored({ ...stored, vrpRoutes: nextRoutes });
      res.json({ ok: true, state });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi AI tối ưu định tuyến VRP.';
      res.status(502).json({ error: msg });
    }
  });

  // H2B. AI Fleet VRP — Dispatch / Complete Route
  app.post('/api/nexo-horizon/vrp/:id/action', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const nextStatus = req.body?.action === 'complete' ? 'completed' : 'dispatched';
    const stored = getStored();
    const state = saveStored({
      ...stored,
      vrpRoutes: stored.vrpRoutes.map((r) =>
        r.id === req.params.id ? { ...r, status: nextStatus, updatedAt: new Date().toISOString() } : r
      ),
    });
    res.json({ ok: true, state });
  });

  // H3A. Reverse Auction — Create New Room
  app.post('/api/nexo-horizon/auctions', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const materialName = String(req.body?.materialName || '').trim().slice(0, 140);
    const sku = String(req.body?.sku || `SKU-RAW-${Math.floor(10 + Math.random() * 89)}`).trim().slice(0, 40);
    const qty = Math.max(1, Math.min(1_000_000, Number(req.body?.qty) || 1000));
    const unit = String(req.body?.unit || 'kg').trim().slice(0, 20);
    const ceilingPriceVnd = Math.max(1000, Number(req.body?.ceilingPriceVnd) || 100_000);
    const reserveTargetVnd = Math.max(500, Math.min(ceilingPriceVnd, Number(req.body?.reserveTargetVnd) || Math.round(ceilingPriceVnd * 0.9)));

    if (!materialName) {
      res.status(400).json({ error: 'Vui lòng nhập tên vật tư / lô hàng cần đấu giá ngược.' });
      return;
    }

    const auction: HorizonReverseAuction = {
      id: `auc_${crypto.randomBytes(4).toString('hex')}`,
      auctionCode: `RA-2612-${Math.floor(10 + Math.random() * 89)}`,
      sku,
      materialName,
      qty,
      unit,
      ceilingPriceVnd,
      reserveTargetVnd,
      currentLowestBidVnd: ceilingPriceVnd,
      savingsVsCeilingVnd: 0,
      endsAtLabel: 'Còn 06 giờ 00 phút',
      bids: [],
      status: 'live',
      createdAt: new Date().toISOString(),
    };

    const stored = getStored();
    const state = saveStored({
      ...stored,
      reverseAuctions: [auction, ...stored.reverseAuctions].slice(0, 20),
    });
    res.json({ ok: true, auction, state });
  });

  // H3B. Reverse Auction — Submit Competing Lower Bid
  app.post('/api/nexo-horizon/auctions/:id/bid', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const supplierName = String(req.body?.supplierName || '').trim().slice(0, 140);
    const unitPriceVnd = Math.max(100, Math.round(Number(req.body?.unitPriceVnd) || 0));
    const otifPct = Math.min(100, Math.max(60, Number(req.body?.otifPct) || 95));
    const leadTimeDays = Math.max(1, Math.min(90, Number(req.body?.leadTimeDays) || 4));
    const note = String(req.body?.note || 'Cam kết đạt chuẩn QC đầu vào & xuất HĐ VAT đầy đủ').trim().slice(0, 200);

    if (!supplierName || unitPriceVnd <= 0) {
      res.status(400).json({ error: 'Vui lòng nhập tên nhà cung cấp và đơn giá chào thầu hợp lệ.' });
      return;
    }

    const stored = getStored();
    const target = stored.reverseAuctions.find((a) => a.id === req.params.id);
    if (!target || target.status !== 'live') {
      res.status(400).json({ error: 'Phiên đấu giá không tồn tại hoặc đã kết thúc.' });
      return;
    }
    if (unitPriceVnd >= target.currentLowestBidVnd) {
      res.status(400).json({
        error: `Giá chào mới (${unitPriceVnd.toLocaleString('vi-VN')}đ) phải thấp hơn giá sàn đang dẫn đầu (${target.currentLowestBidVnd.toLocaleString('vi-VN')}đ).`,
      });
      return;
    }

    const bid: HorizonAuctionBid = {
      id: `bid_${crypto.randomBytes(4).toString('hex')}`,
      supplierName,
      otifPct,
      unitPriceVnd,
      leadTimeDays,
      note,
      submittedAt: new Date().toISOString(),
    };

    const state = saveStored({
      ...stored,
      reverseAuctions: stored.reverseAuctions.map((a) => {
        if (a.id !== req.params.id) return a;
        const bids = [bid, ...a.bids].sort((x, y) => x.unitPriceVnd - y.unitPriceVnd);
        const lowest = bids[0].unitPriceVnd;
        return {
          ...a,
          bids,
          currentLowestBidVnd: lowest,
          savingsVsCeilingVnd: Math.max(0, (a.ceilingPriceVnd - lowest) * a.qty),
        };
      }),
    });
    res.json({ ok: true, bid, state });
  });

  // H3C. Reverse Auction — Award Lowest Bid & Issue PO
  app.post('/api/nexo-horizon/auctions/:id/award', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const stored = getStored();
    const target = stored.reverseAuctions.find((a) => a.id === req.params.id);
    if (!target || target.bids.length === 0) {
      res.status(400).json({ error: 'Cần có ít nhất 1 giá chào thầu để chốt đơn PO.' });
      return;
    }
    const winner = [...target.bids].sort((x, y) => x.unitPriceVnd - y.unitPriceVnd)[0];
    const poCode = `PO-RA-${Date.now().toString().slice(-4)}`;
    const state = saveStored({
      ...stored,
      reverseAuctions: stored.reverseAuctions.map((a) =>
        a.id === req.params.id
          ? {
              ...a,
              status: 'awarded',
              awardedSupplier: winner.supplierName,
              awardedPoCode: poCode,
            }
          : a
      ),
    });
    res.json({ ok: true, poCode, winner: winner.supplierName, state });
  });

  // H4A. Investor & Audit Room — Create Password-Protected Read-Only Share Link
  app.post('/api/nexo-horizon/investor-rooms', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const audienceType =
      req.body?.audienceType === 'bank_credit' || req.body?.audienceType === 'external_auditor'
        ? req.body.audienceType
        : 'shareholder';
    const periodLabel = String(req.body?.periodLabel || 'Q4/2026 (YTD)').trim().slice(0, 60);
    const passcode = String(req.body?.passcode || '').trim();
    const expiresAt = String(req.body?.expiresAt || '2027-06-30').trim().slice(0, 20);

    if (!title || passcode.length < 6) {
      res.status(400).json({ error: 'Vui lòng nhập tiêu đề phòng báo cáo và mật khẩu truy cập tối thiểu 6 ký tự.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashPasscode(passcode, salt);
    const accessToken = `NEXO-IR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const actor = session.member?.fullName || session.payload?.fullName || session.payload?.username || 'CFO';

    const record: StoredInvestorRoomRecord = {
      id: `inv_${crypto.randomBytes(4).toString('hex')}`,
      accessToken,
      title,
      audienceType,
      periodLabel,
      expiresAt,
      active: true,
      accessCount: 0,
      createdBy: actor,
      createdAt: new Date().toISOString(),
      passcodeSalt: salt,
      passcodeHash: hash,
    };

    const stored = getStored();
    const state = saveStored({
      ...stored,
      investorRooms: [record, ...stored.investorRooms].slice(0, 20),
    });
    res.json({ ok: true, accessToken, state });
  });

  // H4B. Investor Room — Revoke / Reactivate Link
  app.post('/api/nexo-horizon/investor-rooms/:id/toggle', (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    const stored = getStored();
    const state = saveStored({
      ...stored,
      investorRooms: stored.investorRooms.map((r) =>
        r.id === req.params.id ? { ...r, active: !r.active } : r
      ),
    });
    res.json({ ok: true, state });
  });

  // H4C. Investor Room — Refresh AI Executive Boardroom Memo (Gemini 4 Hydrogen)
  app.post('/api/nexo-horizon/investor-rooms/generate-memo', async (req, res) => {
    const session = requireMemberSession(req, res);
    if (!session) return;
    try {
      const ai = createServerGeminiClient();
      const stored = getStored();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Viết 1 bản tóm tắt điều hành ngắn gọn (3-4 câu chuyên nghiệp bằng tiếng Việt) gửi Cổ đông & Ngân hàng dựa trên chỉ số thực tế của NEXO Holdings:\n${JSON.stringify(
          stored.investorSnapshot.kpis
        )}\nChuỗi 6 tháng gần nhất: ${JSON.stringify(stored.investorSnapshot.monthlySeries)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Bạn là Giám đốc Tài chính (CFO) của tập đoàn bán lẻ & F&B chuỗi NEXO. Viết sắc nét, khách quan, dẫn đúng số liệu VND và tỷ lệ tăng trưởng.',
        },
      });
      const memo = (response.text || '').trim();
      if (!memo) throw new Error('AI không trả về nội dung tóm tắt.');
      const state = saveStored({
        ...stored,
        investorSnapshot: {
          ...stored.investorSnapshot,
          boardroomMemo: memo,
          generatedAt: new Date().toISOString(),
        },
      });
      res.json({ ok: true, state });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi tạo tóm tắt điều hành cổ đông.';
      res.status(502).json({ error: msg });
    }
  });

  // H4D. PUBLIC Read-Only Investor Room Metadata (never reveals financials or hashes)
  app.get('/api/public/investor-room/:token/meta', (req, res) => {
    const token = String(req.params.token || '').trim();
    const stored = getStored();
    const room = stored.investorRooms.find((r) => r.accessToken === token);
    if (!room || !room.active) {
      res.status(404).json({ error: 'Liên kết Phòng Báo cáo Nhà đầu tư không tồn tại hoặc đã bị thu hồi.' });
      return;
    }
    res.json({
      ok: true,
      meta: {
        title: room.title,
        audienceType: room.audienceType,
        periodLabel: room.periodLabel,
        expiresAt: room.expiresAt,
        organizationName: stored.investorSnapshot.organizationName,
      },
    });
  });

  // H4E. PUBLIC Read-Only Investor Room Unlock (Rate-limited scrypt verification)
  app.post('/api/public/investor-room/:token/unlock', (req, res) => {
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const recent = (investorUnlockRateBuckets.get(ip) || []).filter((ts) => now - ts < 60_000);
    if (recent.length >= 12) {
      res.status(429).json({ error: 'Thử sai quá nhiều lần. Vui lòng thử lại sau 1 phút.' });
      return;
    }
    recent.push(now);
    investorUnlockRateBuckets.set(ip, recent);

    const token = String(req.params.token || '').trim();
    const passcode = String(req.body?.passcode || '').trim();
    const stored = getStored();
    const room = stored.investorRooms.find((r) => r.accessToken === token);
    if (!room || !room.active) {
      res.status(404).json({ error: 'Liên kết Phòng Báo cáo không tồn tại hoặc đã hết hiệu lực.' });
      return;
    }
    if (!passcode || !verifyPasscode(passcode, room.passcodeSalt, room.passcodeHash)) {
      res.status(401).json({ error: 'Mật khẩu truy cập phòng báo cáo không chính xác.' });
      return;
    }

    // Increment read-only audit access counter
    saveStored({
      ...stored,
      investorRooms: stored.investorRooms.map((r) =>
        r.id === room.id
          ? { ...r, accessCount: r.accessCount + 1, lastAccessedAt: new Date().toISOString() }
          : r
      ),
    });

    res.json({
      ok: true,
      room: {
        title: room.title,
        audienceType: room.audienceType,
        periodLabel: room.periodLabel,
        expiresAt: room.expiresAt,
      },
      snapshot: stored.investorSnapshot,
    });
  });
}
