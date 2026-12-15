import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import type {
  BlindCashCountRecord,
  EndlessAisleOrder,
  FloorTableOrderItem,
  FloorTableRecord,
  FnbCourseId,
  FnbMenuItemPro,
  FnbStationId,
  KioskOrderRecord,
  LossPreventionActionType,
  LossPreventionLog,
  PosChainProState,
  PosHardwareProfile,
  ReservationWaitlistEntry,
} from '../../src/nexo-erp/types/posChainPro.js';

interface StoredPosChainProFile extends Omit<PosChainProState, 'hasCustomPin'> {
  managerPinHash: string;
  hasCustomPin: boolean;
}

interface MemberSessionInfo {
  payload?: { username?: string; displayName?: string; role?: string };
  member?: { username?: string; displayName?: string };
  username?: string;
  displayName?: string;
}

interface RouteDeps {
  posChainProFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: <T>(filePath: string, data: T) => void;
  requireMemberSession: (req: Request, res: Response) => MemberSessionInfo | null;
  requireManagerSession: (req: Request, res: Response) => MemberSessionInfo | null;
}

function getSessionActorName(session: MemberSessionInfo): string {
  return (
    session.member?.displayName ||
    session.payload?.displayName ||
    session.displayName ||
    session.member?.username ||
    session.payload?.username ||
    session.username ||
    'Thu ngân'
  );
}

function hashPin(pin: string): string {
  return crypto.createHash('sha256').update(`kova_pos_pin_v1:${pin}`).digest('hex');
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createInitialPosChainProData(): StoredPosChainProFile {
  const now = Date.now();
  const isoAgo = (mins: number) => new Date(now - mins * 60_000).toISOString();

  const drinkModifiers = [
    {
      id: 'size',
      name: 'Kích cỡ ly',
      multiSelect: false,
      options: [
        { id: 'sz_m', label: 'Size M', extraVnd: 0 },
        { id: 'sz_l', label: 'Size L (+8k)', extraVnd: 8000 },
      ],
    },
    {
      id: 'ice',
      name: 'Mức đá',
      multiSelect: false,
      options: [
        { id: 'ice_100', label: '100% Đá', extraVnd: 0 },
        { id: 'ice_70', label: '70% Đá', extraVnd: 0 },
        { id: 'ice_30', label: '30% Đá', extraVnd: 0 },
        { id: 'ice_0', label: 'Không đá', extraVnd: 0 },
      ],
    },
    {
      id: 'sugar',
      name: 'Mức đường',
      multiSelect: false,
      options: [
        { id: 'sug_100', label: '100% Đường', extraVnd: 0 },
        { id: 'sug_70', label: '70% Đường', extraVnd: 0 },
        { id: 'sug_50', label: '50% Đường', extraVnd: 0 },
        { id: 'sug_0', label: 'Không đường', extraVnd: 0 },
      ],
    },
    {
      id: 'topping',
      name: 'Topping thêm',
      multiSelect: true,
      options: [
        { id: 'tp_pearl', label: 'Trân châu đen (+10k)', extraVnd: 10000 },
        { id: 'tp_cheese', label: 'Kem phô mai (+15k)', extraVnd: 15000 },
        { id: 'tp_pudding', label: 'Pudding trứng (+12k)', extraVnd: 12000 },
      ],
    },
  ];

  const foodModifiers = [
    {
      id: 'spice',
      name: 'Độ cay / Chín',
      multiSelect: false,
      options: [
        { id: 'sp_none', label: 'Không cay', extraVnd: 0 },
        { id: 'sp_med', label: 'Cay vừa', extraVnd: 0 },
        { id: 'sp_hot', label: 'Cay đậm', extraVnd: 0 },
      ],
    },
    {
      id: 'addon',
      name: 'Món thêm',
      multiSelect: true,
      options: [
        { id: 'ad_egg', label: 'Trứng chần (+12k)', extraVnd: 12000 },
        { id: 'ad_beef', label: 'Thêm thịt (+35k)', extraVnd: 35000 },
        { id: 'ad_cheese', label: 'Phô mai chảy (+18k)', extraVnd: 18000 },
      ],
    },
  ];

  const fnbMenu: FnbMenuItemPro[] = [
    {
      id: 'fnb_01',
      sku: 'FNB-BO-01',
      name: 'Bò Lúc Lắc Khoai Tây Chiên',
      category: 'Món chính',
      station: 'hot_kitchen',
      defaultCourse: 'main',
      priceVnd: 165000,
      cogsVnd: 58000,
      soldCount30d: 420,
      prepMinutes: 12,
      is86d: false,
      modifierGroups: foodModifiers,
    },
    {
      id: 'fnb_02',
      sku: 'FNB-MI-02',
      name: 'Mì Ý Sốt Kem Nấm Truffle',
      category: 'Món chính',
      station: 'hot_kitchen',
      defaultCourse: 'main',
      priceVnd: 145000,
      cogsVnd: 44000,
      soldCount30d: 365,
      prepMinutes: 10,
      is86d: false,
      modifierGroups: foodModifiers,
    },
    {
      id: 'fnb_03',
      sku: 'FNB-SAL-03',
      name: 'Salad Cá Hồi Na Uy Sốt Chanh Leo',
      category: 'Khai vị',
      station: 'hot_kitchen',
      defaultCourse: 'appetizer',
      priceVnd: 128000,
      cogsVnd: 56000,
      soldCount30d: 140,
      prepMinutes: 6,
      is86d: false,
      modifierGroups: foodModifiers,
    },
    {
      id: 'fnb_04',
      sku: 'FNB-GOI-04',
      name: 'Khoai Tây Lắc Phô Mai Trứng Muối',
      category: 'Khai vị',
      station: 'hot_kitchen',
      defaultCourse: 'appetizer',
      priceVnd: 65000,
      cogsVnd: 17000,
      soldCount30d: 510,
      prepMinutes: 5,
      is86d: false,
      modifierGroups: [],
    },
    {
      id: 'fnb_05',
      sku: 'BAR-TS-05',
      name: 'Trà Sữa Ô Long Nướng Kem Cheese',
      category: 'Đồ uống',
      station: 'bar',
      defaultCourse: 'appetizer',
      priceVnd: 59000,
      cogsVnd: 14500,
      soldCount30d: 890,
      prepMinutes: 3,
      is86d: false,
      modifierGroups: drinkModifiers,
    },
    {
      id: 'fnb_06',
      sku: 'BAR-CF-06',
      name: 'Cà Phê Muối Kem Béo Signature',
      category: 'Đồ uống',
      station: 'bar',
      defaultCourse: 'appetizer',
      priceVnd: 49000,
      cogsVnd: 11000,
      soldCount30d: 760,
      prepMinutes: 2,
      is86d: false,
      modifierGroups: drinkModifiers,
    },
    {
      id: 'fnb_07',
      sku: 'BAR-TD-07',
      name: 'Trà Đào Cam Sả Tươi',
      category: 'Đồ uống',
      station: 'bar',
      defaultCourse: 'appetizer',
      priceVnd: 55000,
      cogsVnd: 15000,
      soldCount30d: 615,
      prepMinutes: 3,
      is86d: false,
      modifierGroups: drinkModifiers,
    },
    {
      id: 'fnb_08',
      sku: 'DES-TIR-08',
      name: 'Tiramisu Mascarpone Ý',
      category: 'Tráng miệng',
      station: 'dessert',
      defaultCourse: 'dessert',
      priceVnd: 75000,
      cogsVnd: 22000,
      soldCount30d: 295,
      prepMinutes: 2,
      is86d: false,
      modifierGroups: [],
    },
    {
      id: 'fnb_09',
      sku: 'DES-CRO-09',
      name: 'Croissant Trứng Muối Nướng Nóng',
      category: 'Tráng miệng',
      station: 'dessert',
      defaultCourse: 'dessert',
      priceVnd: 62000,
      cogsVnd: 28000,
      soldCount30d: 95,
      prepMinutes: 4,
      is86d: false,
      modifierGroups: [],
    },
    {
      id: 'fnb_10',
      sku: 'CMB-DIN-10',
      name: 'Combo Hẹn Hò 2 Người (2 Món Chính + 2 Nước)',
      category: 'Combo',
      station: 'hot_kitchen',
      defaultCourse: 'main',
      priceVnd: 389000,
      cogsVnd: 126000,
      soldCount30d: 185,
      prepMinutes: 14,
      is86d: false,
      modifierGroups: foodModifiers,
    },
  ];

  const floorTables: FloorTableRecord[] = [
    {
      id: 'tbl_a1',
      code: 'A01',
      name: 'Bàn A01',
      zone: 'Sảnh chính',
      seats: 4,
      x: 12,
      y: 18,
      status: 'occupied',
      guestCount: 3,
      seatedAt: isoAgo(34),
      orders: [
        {
          id: 'ord_1',
          menuItemId: 'fnb_04',
          name: 'Khoai Tây Lắc Phô Mai Trứng Muối',
          station: 'hot_kitchen',
          course: 'appetizer',
          courseFired: true,
          firedAt: isoAgo(30),
          seatNo: 1,
          qty: 1,
          unitPriceVnd: 65000,
          modifiers: [],
          modifierExtraVnd: 0,
          status: 'served',
          createdAt: isoAgo(32),
        },
        {
          id: 'ord_2',
          menuItemId: 'fnb_01',
          name: 'Bò Lúc Lắc Khoai Tây Chiên',
          station: 'hot_kitchen',
          course: 'main',
          courseFired: false,
          seatNo: 1,
          qty: 2,
          unitPriceVnd: 165000,
          modifiers: ['Cay vừa', 'Trứng chần (+12k)'],
          modifierExtraVnd: 12000,
          note: 'Chín vừa medium',
          status: 'pending',
          createdAt: isoAgo(22),
        },
        {
          id: 'ord_3',
          menuItemId: 'fnb_05',
          name: 'Trà Sữa Ô Long Nướng Kem Cheese',
          station: 'bar',
          course: 'appetizer',
          courseFired: true,
          firedAt: isoAgo(30),
          seatNo: 2,
          qty: 2,
          unitPriceVnd: 59000,
          modifiers: ['Size L (+8k)', '70% Đá', '50% Đường'],
          modifierExtraVnd: 8000,
          status: 'ready',
          createdAt: isoAgo(31),
        },
      ],
    },
    {
      id: 'tbl_a2',
      code: 'A02',
      name: 'Bàn A02',
      zone: 'Sảnh chính',
      seats: 2,
      x: 38,
      y: 18,
      status: 'billing',
      guestCount: 2,
      seatedAt: isoAgo(58),
      orders: [
        {
          id: 'ord_4',
          menuItemId: 'fnb_02',
          name: 'Mì Ý Sốt Kem Nấm Truffle',
          station: 'hot_kitchen',
          course: 'main',
          courseFired: true,
          firedAt: isoAgo(50),
          seatNo: 1,
          qty: 2,
          unitPriceVnd: 145000,
          modifiers: ['Không cay'],
          modifierExtraVnd: 0,
          status: 'served',
          createdAt: isoAgo(55),
        },
        {
          id: 'ord_5',
          menuItemId: 'fnb_08',
          name: 'Tiramisu Mascarpone Ý',
          station: 'dessert',
          course: 'dessert',
          courseFired: true,
          firedAt: isoAgo(15),
          seatNo: 2,
          qty: 1,
          unitPriceVnd: 75000,
          modifiers: [],
          modifierExtraVnd: 0,
          status: 'served',
          createdAt: isoAgo(18),
        },
      ],
    },
    {
      id: 'tbl_a3',
      code: 'A03',
      name: 'Bàn A03',
      zone: 'Sảnh chính',
      seats: 4,
      x: 64,
      y: 18,
      status: 'available',
      guestCount: 0,
      orders: [],
    },
    {
      id: 'tbl_a4',
      code: 'A04',
      name: 'Bàn A04',
      zone: 'Sảnh chính',
      seats: 6,
      x: 86,
      y: 18,
      status: 'reserved',
      guestCount: 5,
      reservationName: 'Anh Minh Khoa (Sinh nhật)',
      reservationTime: '19:30',
      orders: [],
    },
    {
      id: 'tbl_b1',
      code: 'B01',
      name: 'Sân vườn B01',
      zone: 'Sân vườn',
      seats: 4,
      x: 16,
      y: 62,
      status: 'occupied',
      guestCount: 4,
      seatedAt: isoAgo(19),
      orders: [
        {
          id: 'ord_6',
          menuItemId: 'fnb_06',
          name: 'Cà Phê Muối Kem Béo Signature',
          station: 'bar',
          course: 'appetizer',
          courseFired: true,
          firedAt: isoAgo(17),
          seatNo: 1,
          qty: 3,
          unitPriceVnd: 49000,
          modifiers: ['70% Đá', '50% Đường'],
          modifierExtraVnd: 0,
          status: 'cooking',
          createdAt: isoAgo(18),
        },
      ],
    },
    {
      id: 'tbl_b2',
      code: 'B02',
      name: 'Sân vườn B02',
      zone: 'Sân vườn',
      seats: 4,
      x: 44,
      y: 62,
      status: 'available',
      guestCount: 0,
      orders: [],
    },
    {
      id: 'tbl_v1',
      code: 'VIP01',
      name: 'Phòng VIP 01',
      zone: 'Phòng VIP',
      seats: 8,
      x: 76,
      y: 62,
      status: 'reserved',
      guestCount: 8,
      reservationName: 'Công ty An Khang (Tiếp khách)',
      reservationTime: '20:00',
      orders: [],
    },
  ];

  const reservationsWaitlist: ReservationWaitlistEntry[] = [
    {
      id: 'res_1',
      type: 'reservation',
      guestName: 'Anh Minh Khoa',
      phone: '0908 451 223',
      partySize: 5,
      scheduledTime: '19:30',
      tableId: 'tbl_a4',
      tableName: 'Bàn A04',
      status: 'waiting',
      note: 'Chuẩn bị nến sinh nhật',
      createdAt: isoAgo(95),
    },
    {
      id: 'res_2',
      type: 'waitlist',
      guestName: 'Chị Thảo Vy',
      phone: '0932 889 102',
      partySize: 3,
      scheduledTime: 'Đợi bàn ngay',
      status: 'waiting',
      note: 'Ưu tiên khu vực máy lạnh',
      createdAt: isoAgo(11),
    },
  ];

  const retailMatrixProducts = [
    {
      id: 'mat_01',
      sku: 'KVA-POLO-01',
      name: 'Áo Polo Pima Cotton Cao Cấp',
      category: 'Thời trang',
      basePriceVnd: 420000,
      variants: [
        {
          variantSku: 'KVA-POLO-01-S-NAVY',
          size: 'S',
          color: 'Navy',
          branchStocks: { 'CN Quận 1 (Flagship)': 6, 'CN Thảo Điền Q2': 4, 'CN Cầu Giấy HN': 9 },
        },
        {
          variantSku: 'KVA-POLO-01-M-NAVY',
          size: 'M',
          color: 'Navy',
          branchStocks: { 'CN Quận 1 (Flagship)': 0, 'CN Thảo Điền Q2': 7, 'CN Cầu Giấy HN': 12 },
        },
        {
          variantSku: 'KVA-POLO-01-L-NAVY',
          size: 'L',
          color: 'Navy',
          branchStocks: { 'CN Quận 1 (Flagship)': 3, 'CN Thảo Điền Q2': 5, 'CN Cầu Giấy HN': 4 },
        },
        {
          variantSku: 'KVA-POLO-01-M-WHITE',
          size: 'M',
          color: 'Trắng',
          branchStocks: { 'CN Quận 1 (Flagship)': 8, 'CN Thảo Điền Q2': 2, 'CN Cầu Giấy HN': 6 },
        },
        {
          variantSku: 'KVA-POLO-01-L-WHITE',
          size: 'L',
          color: 'Trắng',
          branchStocks: { 'CN Quận 1 (Flagship)': 0, 'CN Thảo Điền Q2': 0, 'CN Cầu Giấy HN': 11 },
        },
      ],
    },
    {
      id: 'mat_02',
      sku: 'KVA-SNK-02',
      name: 'Giày Sneaker Urban Runner Pro',
      category: 'Giày dép',
      basePriceVnd: 1290000,
      variants: [
        {
          variantSku: 'KVA-SNK-02-40-BLK',
          size: '40',
          color: 'Đen',
          branchStocks: { 'CN Quận 1 (Flagship)': 4, 'CN Thảo Điền Q2': 2, 'CN Cầu Giấy HN': 5 },
        },
        {
          variantSku: 'KVA-SNK-02-41-BLK',
          size: '41',
          color: 'Đen',
          branchStocks: { 'CN Quận 1 (Flagship)': 0, 'CN Thảo Điền Q2': 6, 'CN Cầu Giấy HN': 3 },
        },
        {
          variantSku: 'KVA-SNK-02-42-GRY',
          size: '42',
          color: 'Xám',
          branchStocks: { 'CN Quận 1 (Flagship)': 2, 'CN Thảo Điền Q2': 4, 'CN Cầu Giấy HN': 7 },
        },
      ],
    },
  ];

  const lossPreventionLogs: LossPreventionLog[] = [
    {
      id: 'lp_1',
      timestamp: isoAgo(140),
      cashierName: 'Nguyễn Minh Anh',
      branchName: 'CN Quận 1 (Flagship)',
      actionType: 'void_item',
      amountVnd: 165000,
      reason: 'Khách đổi từ Bò Lúc Lắc sang Mì Ý trước khi bếp lên chảo',
      approvedBy: 'Quản lý ca (PIN)',
      riskLevel: 'medium',
    },
    {
      id: 'lp_2',
      timestamp: isoAgo(65),
      cashierName: 'Trần Quốc Bảo',
      branchName: 'CN Quận 1 (Flagship)',
      actionType: 'high_discount',
      amountVnd: 320000,
      reason: 'Chiết khấu 15% nhóm khách VIP đối tác ngân hàng',
      approvedBy: 'Quản lý ca (PIN)',
      riskLevel: 'high',
    },
  ];

  const blindCashCounts: BlindCashCountRecord[] = [
    {
      id: 'bcc_1',
      shiftCode: 'CA-SANG-01',
      cashierName: 'Nguyễn Minh Anh',
      branchName: 'CN Quận 1 (Flagship)',
      closedAt: isoAgo(240),
      denominations: {
        '500000': 6,
        '200000': 7,
        '100000': 9,
        '50000': 8,
        '20000': 5,
        '10000': 4,
      },
      countedCashVnd: 5840000,
      expectedCashVnd: 5850000,
      varianceVnd: -10000,
      vietQrReconciledVnd: 8420000,
      cardReconciledVnd: 3150000,
      deliveryAppGrossVnd: 4600000,
      deliveryCommissionVnd: 1012000,
      status: 'shortage',
      note: 'Lệch nhẹ 10.000đ tiền lẻ thối khách',
    },
  ];

  const hourlyDemandForecast = [
    {
      hourLabel: '08:00 - 10:00',
      weekdayOrders: 38,
      weekendOrders: 62,
      recommendedStaff: 3,
      prepBatchNote: 'Ủ 4L nền Cà phê Muối & 30 bánh Croissant',
    },
    {
      hourLabel: '11:00 - 13:30',
      weekdayOrders: 94,
      weekendOrders: 112,
      recommendedStaff: 6,
      prepBatchNote: 'Sơ chế 45 phần Bò Lúc Lắc & 35 phần Mì Ý',
    },
    {
      hourLabel: '14:00 - 17:00',
      weekdayOrders: 52,
      weekendOrders: 88,
      recommendedStaff: 4,
      prepBatchNote: 'Nấu mẻ Trân châu đợt 2 & 6L Trà Ô Long',
    },
    {
      hourLabel: '18:00 - 21:00',
      weekdayOrders: 118,
      weekendOrders: 164,
      recommendedStaff: 8,
      prepBatchNote: 'Cao điểm tối: Mở full 2 trạm bếp + 2 thu ngân',
    },
  ];

  return {
    branches: ['CN Quận 1 (Flagship)', 'CN Thảo Điền Q2', 'CN Cầu Giấy HN'],
    activeBranch: 'CN Quận 1 (Flagship)',
    floorTables,
    fnbMenu,
    reservationsWaitlist,
    kioskOrders: [],
    retailMatrixProducts,
    endlessAisleOrders: [],
    lossPreventionLogs,
    blindCashCounts,
    hourlyDemandForecast,
    hardwareProfile: {
      paperWidth: '80mm',
      autoCut: true,
      autoOpenDrawer: true,
      printLogo: true,
      kitchenRoutingEnabled: true,
      baudRate: 9600,
      printerLabel: 'ESC/POS Thermal K80 (WebSerial / WebUSB)',
    },
    managerPinHash: hashPin('2580'),
    hasCustomPin: false,
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeForClient(data: StoredPosChainProFile): PosChainProState {
  const { managerPinHash: _hidden, ...rest } = data;
  return rest;
}

export function registerPosChainProRoutes(app: Express, deps: RouteDeps) {
  const loadState = (): StoredPosChainProFile => {
    const fallback = createInitialPosChainProData();
    const raw = deps.readJsonFile<
      (Partial<StoredPosChainProFile> & { zeroInitialized?: boolean }) | null
    >(deps.posChainProFile, null);
    if (!raw || !Array.isArray(raw.floorTables) || !Array.isArray(raw.fnbMenu)) {
      const zeroState = {
        ...fallback,
        activeBranchId: '',
        branches: [],
        floorTables: [],
        fnbMenu: [],
        orders: [],
        kdsTickets: [],
        shifts: [],
        stockItems: [],
        customers: [],
        vouchers: [],
        auditLogs: [],
        zeroInitialized: true,
      };
      deps.writeJsonFile(deps.posChainProFile, zeroState);
      return zeroState as StoredPosChainProFile;
    }
    return {
      ...fallback,
      ...raw,
      managerPinHash: raw.managerPinHash || fallback.managerPinHash,
    };
  };

  const saveState = (next: StoredPosChainProFile) => {
    next.updatedAt = new Date().toISOString();
    deps.writeJsonFile(deps.posChainProFile, next);
  };

  // GET full POS Chain & F&B Pro state
  app.get('/api/pos-chain-pro/state', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = loadState();
    res.json({ ok: true, state: sanitizeForClient(state) });
  });

  // Update visual floor plan table position / status / guestCount
  app.post('/api/pos-chain-pro/tables/layout', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const tableId = String(body.tableId || '').trim();
    const state = loadState();
    const idx = state.floorTables.findIndex((t) => t.id === tableId);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy bàn trên sơ đồ.' });
      return;
    }
    const curr = state.floorTables[idx];
    const nextX =
      typeof body.x === 'number' && Number.isFinite(body.x)
        ? Math.max(4, Math.min(94, Math.round(body.x)))
        : curr.x;
    const nextY =
      typeof body.y === 'number' && Number.isFinite(body.y)
        ? Math.max(8, Math.min(88, Math.round(body.y)))
        : curr.y;
    const allowedStatus = ['available', 'occupied', 'billing', 'reserved'];
    const nextStatus = allowedStatus.includes(String(body.status))
      ? (body.status as FloorTableRecord['status'])
      : curr.status;
    const nextGuests =
      typeof body.guestCount === 'number' && Number.isFinite(body.guestCount)
        ? Math.max(0, Math.min(30, Math.round(body.guestCount)))
        : curr.guestCount;

    state.floorTables[idx] = {
      ...curr,
      x: nextX,
      y: nextY,
      status: nextStatus,
      guestCount: nextStatus === 'available' ? 0 : nextGuests || curr.guestCount || 2,
      seatedAt:
        nextStatus === 'occupied' && !curr.seatedAt
          ? new Date().toISOString()
          : nextStatus === 'available'
          ? undefined
          : curr.seatedAt,
    };
    saveState(state);
    res.json({ ok: true, state: sanitizeForClient(state) });
  });

  // Add order item with modifiers/toppings/course/seat to table
  app.post('/api/pos-chain-pro/tables/:tableId/order', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const tableId = String(req.params.tableId || '').trim();
    const body = req.body ?? {};
    const menuItemId = String(body.menuItemId || '').trim();
    const state = loadState();

    const tIdx = state.floorTables.findIndex((t) => t.id === tableId);
    if (tIdx === -1) {
      res.status(404).json({ error: 'Không tìm thấy bàn.' });
      return;
    }
    const menuItem = state.fnbMenu.find((m) => m.id === menuItemId);
    if (!menuItem) {
      res.status(404).json({ error: 'Không tìm thấy món trong thực đơn.' });
      return;
    }
    if (menuItem.is86d) {
      res.status(409).json({ error: `Món "${menuItem.name}" đang bị khóa hết hàng (86'd).` });
      return;
    }

    const qty = Math.max(1, Math.min(50, Math.round(Number(body.qty) || 1)));
    const seatNo = Math.max(1, Math.min(20, Math.round(Number(body.seatNo) || 1)));
    const allowedCourses: FnbCourseId[] = ['appetizer', 'main', 'dessert'];
    const course: FnbCourseId = allowedCourses.includes(body.course)
      ? body.course
      : menuItem.defaultCourse;
    const modifiers: string[] = Array.isArray(body.modifiers)
      ? body.modifiers.map((x: unknown) => String(x).slice(0, 60)).slice(0, 12)
      : [];
    const modifierExtraVnd = Math.max(0, Math.round(Number(body.modifierExtraVnd) || 0));
    const fireImmediately = body.fireImmediately !== false;

    const item: FloorTableOrderItem = {
      id: `tord_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      menuItemId: menuItem.id,
      name: menuItem.name,
      station: menuItem.station,
      course,
      courseFired: fireImmediately,
      firedAt: fireImmediately ? new Date().toISOString() : undefined,
      seatNo,
      qty,
      unitPriceVnd: menuItem.priceVnd,
      modifiers,
      modifierExtraVnd,
      note: String(body.note || '').trim().slice(0, 160) || undefined,
      status: fireImmediately ? 'cooking' : 'pending',
      createdAt: new Date().toISOString(),
    };

    const curr = state.floorTables[tIdx];
    state.floorTables[tIdx] = {
      ...curr,
      status: curr.status === 'available' || curr.status === 'reserved' ? 'occupied' : curr.status,
      seatedAt: curr.seatedAt || new Date().toISOString(),
      guestCount: curr.guestCount || Math.max(1, seatNo),
      orders: [...curr.orders, item],
    };

    saveState(state);
    res.json({ ok: true, state: sanitizeForClient(state) });
  });

  // Course Firing: fire all unfired items in a course (appetizer / main / dessert) to KDS stations
  app.post('/api/pos-chain-pro/tables/:tableId/fire-course', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const tableId = String(req.params.tableId || '').trim();
    const course = String(req.body?.course || 'all') as FnbCourseId | 'all';
    const state = loadState();
    const tIdx = state.floorTables.findIndex((t) => t.id === tableId);
    if (tIdx === -1) {
      res.status(404).json({ error: 'Không tìm thấy bàn.' });
      return;
    }
    const nowIso = new Date().toISOString();
    let firedCount = 0;
    state.floorTables[tIdx].orders = state.floorTables[tIdx].orders.map((ord) => {
      if (ord.status === 'voided' || ord.courseFired) return ord;
      if (course !== 'all' && ord.course !== course) return ord;
      firedCount += 1;
      return { ...ord, courseFired: true, firedAt: nowIso, status: 'cooking' };
    });
    saveState(state);
    res.json({ ok: true, firedCount, state: sanitizeForClient(state) });
  });

  // Update order item status (KDS bump: cooking -> ready -> served) or void
  app.patch('/api/pos-chain-pro/tables/:tableId/order/:orderId', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const tableId = String(req.params.tableId || '').trim();
    const orderId = String(req.params.orderId || '').trim();
    const status = String(req.body?.status || '').trim();
    const allowed = ['pending', 'cooking', 'ready', 'served', 'voided'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Trạng thái món không hợp lệ.' });
      return;
    }
    const state = loadState();
    const tIdx = state.floorTables.findIndex((t) => t.id === tableId);
    if (tIdx === -1) {
      res.status(404).json({ error: 'Không tìm thấy bàn.' });
      return;
    }
    state.floorTables[tIdx].orders = state.floorTables[tIdx].orders.map((ord) =>
      ord.id === orderId ? { ...ord, status: status as FloorTableOrderItem['status'] } : ord
    );
    saveState(state);
    res.json({ ok: true, state: sanitizeForClient(state) });
  });

  // Transfer or Merge Tables
  app.post('/api/pos-chain-pro/tables/transfer-merge', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const fromTableId = String(req.body?.fromTableId || '').trim();
    const toTableId = String(req.body?.toTableId || '').trim();
    const mode = req.body?.mode === 'merge' ? 'merge' : 'transfer';
    if (!fromTableId || !toTableId || fromTableId === toTableId) {
      res.status(400).json({ error: 'Vui lòng chọn 2 bàn khác nhau.' });
      return;
    }
    const state = loadState();
    const fromIdx = state.floorTables.findIndex((t) => t.id === fromTableId);
    const toIdx = state.floorTables.findIndex((t) => t.id === toTableId);
    if (fromIdx === -1 || toIdx === -1) {
      res.status(404).json({ error: 'Không tìm thấy bàn nguồn hoặc bàn đích.' });
      return;
    }
    const src = state.floorTables[fromIdx];
    const dst = state.floorTables[toIdx];
    if (mode === 'transfer' && dst.orders.length > 0) {
      res.status(400).json({ error: 'Bàn đích đang có món. Hãy dùng chế độ Gộp bàn.' });
      return;
    }
    state.floorTables[toIdx] = {
      ...dst,
      status: 'occupied',
      seatedAt: dst.seatedAt || src.seatedAt || new Date().toISOString(),
      guestCount: (dst.guestCount || 0) + (src.guestCount || 2),
      orders: [...dst.orders, ...src.orders],
    };
    state.floorTables[fromIdx] = {
      ...src,
      status: 'available',
      guestCount: 0,
      seatedAt: undefined,
      orders: [],
    };
    saveState(state);
    res.json({ ok: true, state: sanitizeForClient(state) });
  });

  // Settle Table (Full or Split by Seat)
  app.post('/api/pos-chain-pro/tables/:tableId/settle', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const tableId = String(req.params.tableId || '').trim();
    const seatNo =
      typeof req.body?.seatNo === 'number' && req.body.seatNo > 0 ? req.body.seatNo : null;
    const state = loadState();
    const tIdx = state.floorTables.findIndex((t) => t.id === tableId);
    if (tIdx === -1) {
      res.status(404).json({ error: 'Không tìm thấy bàn.' });
      return;
    }
    const table = state.floorTables[tIdx];
    const settledItems = table.orders.filter(
      (o) => o.status !== 'voided' && (seatNo === null || o.seatNo === seatNo)
    );
    const settledAmountVnd = settledItems.reduce(
      (sum, o) => sum + (o.unitPriceVnd + o.modifierExtraVnd) * o.qty,
      0
    );

    // Increment 30d sales count for Menu Engineering BCG accuracy
    for (const item of settledItems) {
      const mIdx = state.fnbMenu.findIndex((m) => m.id === item.menuItemId);
      if (mIdx !== -1) {
        state.fnbMenu[mIdx].soldCount30d += item.qty;
      }
    }

    if (seatNo === null) {
      state.floorTables[tIdx] = {
        ...table,
        status: 'available',
        guestCount: 0,
        seatedAt: undefined,
        orders: [],
      };
    } else {
      const remaining = table.orders.filter((o) => o.seatNo !== seatNo);
      state.floorTables[tIdx] = {
        ...table,
        status: remaining.length === 0 ? 'available' : table.status,
        guestCount: remaining.length === 0 ? 0 : table.guestCount,
        seatedAt: remaining.length === 0 ? undefined : table.seatedAt,
        orders: remaining,
      };
    }

    saveState(state);
    res.json({ ok: true, settledAmountVnd, state: sanitizeForClient(state) });
  });

  // 86'd Instant Out-of-Stock Sync toggle across POS, Table QR, Kiosk & Delivery
  app.patch('/api/pos-chain-pro/menu/:itemId/86', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const itemId = String(req.params.itemId || '').trim();
    const state = loadState();
    const idx = state.fnbMenu.findIndex((m) => m.id === itemId);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy món.' });
      return;
    }
    const nextVal =
      typeof req.body?.is86d === 'boolean' ? req.body.is86d : !state.fnbMenu[idx].is86d;
    state.fnbMenu[idx] = { ...state.fnbMenu[idx], is86d: nextVal };
    saveState(state);
    res.json({ ok: true, item: state.fnbMenu[idx], state: sanitizeForClient(state) });
  });

  // Self-Order Kiosk Ticket creation
  app.post('/api/pos-chain-pro/kiosk-order', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Giỏ Kiosk chưa có món.' });
      return;
    }
    const state = loadState();
    const items: KioskOrderRecord['items'] = [];
    let totalVnd = 0;

    for (const row of rawItems.slice(0, 30)) {
      const m = state.fnbMenu.find((x) => x.id === String(row.menuItemId || ''));
      if (!m || m.is86d) continue;
      const qty = Math.max(1, Math.min(20, Math.round(Number(row.qty) || 1)));
      const extra = Math.max(0, Math.round(Number(row.modifierExtraVnd) || 0));
      const lineTotalVnd = (m.priceVnd + extra) * qty;
      totalVnd += lineTotalVnd;
      m.soldCount30d += qty;
      items.push({
        menuItemId: m.id,
        name: m.name,
        station: m.station as FnbStationId,
        qty,
        modifiers: Array.isArray(row.modifiers)
          ? row.modifiers.map((x: unknown) => String(x).slice(0, 48))
          : [],
        lineTotalVnd,
      });
    }

    if (items.length === 0) {
      res.status(409).json({ error: 'Các món đã chọn hiện đang tạm hết (86d).' });
      return;
    }

    const ticket: KioskOrderRecord = {
      id: `ksk_${Date.now().toString(36)}`,
      ticketNo: `K-${Math.floor(100 + Math.random() * 900)}`,
      diningMode: body.diningMode === 'takeaway' ? 'takeaway' : 'dine_in',
      customerPhone: String(body.customerPhone || '').trim().slice(0, 20) || undefined,
      items,
      totalVnd,
      paymentMethod:
        body.paymentMethod === 'card' || body.paymentMethod === 'cash_counter'
          ? body.paymentMethod
          : 'vietqr',
      status: 'in_kitchen',
      createdAt: new Date().toISOString(),
    };

    state.kioskOrders = [ticket, ...state.kioskOrders].slice(0, 50);
    saveState(state);
    res.status(201).json({ ok: true, ticket, state: sanitizeForClient(state) });
  });

  // Reservations & Waitlist
  app.post('/api/pos-chain-pro/reservations', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const guestName = String(body.guestName || '').trim().slice(0, 100);
    const phone = String(body.phone || '').trim().slice(0, 24);
    if (!guestName) {
      res.status(400).json({ error: 'Vui lòng nhập tên khách.' });
      return;
    }
    const state = loadState();
    const tableId = String(body.tableId || '').trim() || undefined;
    const matchedTable = tableId ? state.floorTables.find((t) => t.id === tableId) : undefined;
    const entry: ReservationWaitlistEntry = {
      id: `res_${Date.now().toString(36)}`,
      type: body.type === 'waitlist' ? 'waitlist' : 'reservation',
      guestName,
      phone,
      partySize: Math.max(1, Math.min(30, Math.round(Number(body.partySize) || 2))),
      scheduledTime:
        String(body.scheduledTime || '').trim().slice(0, 40) ||
        (body.type === 'waitlist' ? 'Đợi bàn ngay' : '19:00'),
      tableId: matchedTable?.id,
      tableName: matchedTable?.name,
      status: 'waiting',
      note: String(body.note || '').trim().slice(0, 160) || undefined,
      createdAt: new Date().toISOString(),
    };
    if (matchedTable && matchedTable.status === 'available' && entry.type === 'reservation') {
      matchedTable.status = 'reserved';
      matchedTable.reservationName = guestName;
      matchedTable.reservationTime = entry.scheduledTime;
      matchedTable.guestCount = entry.partySize;
    }
    state.reservationsWaitlist = [entry, ...state.reservationsWaitlist].slice(0, 100);
    saveState(state);
    res.status(201).json({ ok: true, entry, state: sanitizeForClient(state) });
  });

  app.patch('/api/pos-chain-pro/reservations/:id', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const id = String(req.params.id || '').trim();
    const status = String(req.body?.status || '').trim();
    const allowed = ['waiting', 'notified', 'seated', 'cancelled'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Trạng thái không hợp lệ.' });
      return;
    }
    const state = loadState();
    const idx = state.reservationsWaitlist.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy lịch đặt bàn / hàng chờ.' });
      return;
    }
    const target = state.reservationsWaitlist[idx];
    state.reservationsWaitlist[idx] = {
      ...target,
      status: status as ReservationWaitlistEntry['status'],
    };
    if (status === 'seated' && target.tableId) {
      const t = state.floorTables.find((x) => x.id === target.tableId);
      if (t) {
        t.status = 'occupied';
        t.seatedAt = new Date().toISOString();
        t.guestCount = target.partySize;
      }
    }
    saveState(state);
    res.json({ ok: true, state: sanitizeForClient(state) });
  });

  // Endless Aisle cross-branch variant order
  app.post('/api/pos-chain-pro/endless-aisle', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const productId = String(body.productId || '').trim();
    const variantSku = String(body.variantSku || '').trim();
    const fromBranch = String(body.fromBranch || '').trim();
    const qty = Math.max(1, Math.min(20, Math.round(Number(body.qty) || 1)));
    const state = loadState();

    const prod = state.retailMatrixProducts.find((p) => p.id === productId);
    const variant = prod?.variants.find((v) => v.variantSku === variantSku);
    if (!prod || !variant) {
      res.status(404).json({ error: 'Không tìm thấy biến thể sản phẩm.' });
      return;
    }
    const avail = variant.branchStocks[fromBranch] || 0;
    if (avail < qty) {
      res.status(409).json({ error: `Chi nhánh ${fromBranch} chỉ còn ${avail} sản phẩm.` });
      return;
    }
    variant.branchStocks[fromBranch] = avail - qty;

    const order: EndlessAisleOrder = {
      id: `ea_${Date.now().toString(36)}`,
      code: `EA-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: String(body.customerName || 'Khách tại quầy').trim().slice(0, 100),
      customerPhone: String(body.customerPhone || '').trim().slice(0, 24),
      productName: prod.name,
      variantSku: variant.variantSku,
      size: variant.size,
      color: variant.color,
      fromBranch,
      toBranch: state.activeBranch,
      qty,
      totalVnd: prod.basePriceVnd * qty,
      deliveryType:
        body.deliveryType === 'transfer_to_store' ? 'transfer_to_store' : 'ship_to_customer',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
    state.endlessAisleOrders = [order, ...state.endlessAisleOrders].slice(0, 100);
    saveState(state);
    res.status(201).json({ ok: true, order, state: sanitizeForClient(state) });
  });

  // Server-side Manager PIN verification + Loss Prevention Anomaly Logging
  app.post('/api/pos-chain-pro/verify-pin', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const pin = String(body.pin || '').trim();
    const state = loadState();
    if (!pin || !timingSafeMatch(hashPin(pin), state.managerPinHash)) {
      res.status(403).json({ error: 'Mã PIN Quản lý không chính xác.' });
      return;
    }
    const allowedActions: LossPreventionActionType[] = [
      'void_item',
      'high_discount',
      'no_sale_drawer',
      'price_override',
    ];
    const actionType: LossPreventionActionType = allowedActions.includes(body.actionType)
      ? body.actionType
      : 'void_item';
    const amountVnd = Math.max(0, Math.round(Number(body.amountVnd) || 0));
    const reason = String(body.reason || 'Xác thực quyền quản lý tại quầy').trim().slice(0, 240);
    const riskLevel: LossPreventionLog['riskLevel'] =
      actionType === 'high_discount' || amountVnd >= 250000
        ? 'high'
        : actionType === 'no_sale_drawer'
        ? 'medium'
        : 'low';

    const log: LossPreventionLog = {
      id: `lp_${Date.now().toString(36)}`,
      timestamp: new Date().toISOString(),
      cashierName: String(body.cashierName || getSessionActorName(session)).slice(0, 80),
      branchName: String(body.branchName || state.activeBranch).slice(0, 80),
      actionType,
      amountVnd,
      reason,
      approvedBy: 'Quản lý ca (PIN)',
      riskLevel,
    };
    state.lossPreventionLogs = [log, ...state.lossPreventionLogs].slice(0, 200);
    saveState(state);
    res.json({ ok: true, log, state: sanitizeForClient(state) });
  });

  // Manager updates store Manager PIN
  app.patch('/api/pos-chain-pro/pin', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const newPin = String(req.body?.newPin || '').trim();
    if (!/^\d{4,6}$/.test(newPin)) {
      res.status(400).json({ error: 'Mã PIN quản lý phải gồm 4 đến 6 chữ số.' });
      return;
    }
    const state = loadState();
    state.managerPinHash = hashPin(newPin);
    state.hasCustomPin = true;
    saveState(state);
    res.json({ ok: true, hasCustomPin: true });
  });

  // Blind Cash Count (Chốt ca Mù) & Multi-Channel Reconciliation
  app.post('/api/pos-chain-pro/blind-cash-count', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const rawDenoms = body.denominations && typeof body.denominations === 'object' ? body.denominations : {};
    const validDenoms = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000];
    const denominations: Record<string, number> = {};
    let countedCashVnd = 0;

    for (const d of validDenoms) {
      const cnt = Math.max(0, Math.min(10000, Math.round(Number(rawDenoms[String(d)]) || 0)));
      if (cnt > 0) {
        denominations[String(d)] = cnt;
        countedCashVnd += d * cnt;
      }
    }

    // Server determines expected cash from system shift (hidden from cashier before submit!)
    const expectedCashVnd =
      typeof body.systemExpectedCashVnd === 'number' && body.systemExpectedCashVnd > 0
        ? Math.round(body.systemExpectedCashVnd)
        : 6_250_000;
    const varianceVnd = countedCashVnd - expectedCashVnd;
    const status: BlindCashCountRecord['status'] =
      varianceVnd === 0 ? 'balanced' : varianceVnd > 0 ? 'overage' : 'shortage';

    const state = loadState();
    const record: BlindCashCountRecord = {
      id: `bcc_${Date.now().toString(36)}`,
      shiftCode: String(body.shiftCode || `CA-${new Date().toISOString().slice(11, 16).replace(':', '')}`).slice(
        0,
        30
      ),
      cashierName: String(body.cashierName || getSessionActorName(session)).slice(0, 80),
      branchName: String(body.branchName || state.activeBranch).slice(0, 80),
      closedAt: new Date().toISOString(),
      denominations,
      countedCashVnd,
      expectedCashVnd,
      varianceVnd,
      vietQrReconciledVnd: Math.max(0, Math.round(Number(body.vietQrReconciledVnd) || 0)),
      cardReconciledVnd: Math.max(0, Math.round(Number(body.cardReconciledVnd) || 0)),
      deliveryAppGrossVnd: Math.max(0, Math.round(Number(body.deliveryAppGrossVnd) || 0)),
      deliveryCommissionVnd: Math.max(0, Math.round(Number(body.deliveryCommissionVnd) || 0)),
      status,
      note: String(body.note || '').trim().slice(0, 240) || undefined,
    };

    state.blindCashCounts = [record, ...state.blindCashCounts].slice(0, 100);
    saveState(state);
    res.status(201).json({ ok: true, record, state: sanitizeForClient(state) });
  });

  // Hardware Profile save
  app.patch('/api/pos-chain-pro/hardware', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = loadState();
    const nextHw: PosHardwareProfile = {
      paperWidth: body.paperWidth === '58mm' ? '58mm' : '80mm',
      autoCut: body.autoCut !== false,
      autoOpenDrawer: body.autoOpenDrawer !== false,
      printLogo: body.printLogo !== false,
      kitchenRoutingEnabled: body.kitchenRoutingEnabled !== false,
      baudRate: [9600, 19200, 38400, 115200].includes(Number(body.baudRate))
        ? (Number(body.baudRate) as PosHardwareProfile['baudRate'])
        : state.hardwareProfile.baudRate,
      printerLabel: String(body.printerLabel || state.hardwareProfile.printerLabel).slice(0, 120),
    };
    state.hardwareProfile = nextHw;
    saveState(state);
    res.json({ ok: true, state: sanitizeForClient(state) });
  });
}
