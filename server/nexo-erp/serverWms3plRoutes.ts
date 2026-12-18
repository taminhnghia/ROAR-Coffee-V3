import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import type {
  Wms3plBillingInvoice,
  Wms3plClient,
  Wms3plClientStock,
  Wms3plState,
  WmsDaysOfCoverAlert,
  WmsWavePickRecord,
} from '../../src/nexo-erp/types/wms3pl.ts';

interface MemberSessionInfo {
  payload?: { username?: string; displayName?: string; role?: string };
  member?: { username?: string; displayName?: string };
}

interface RouteDeps {
  wms3plFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: <T>(filePath: string, data: T) => void;
  requireMemberSession: (req: Request, res: Response) => MemberSessionInfo | null;
}

function daysAheadIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

function createInitialWms3plState(): Wms3plState {
  const clients: Wms3plClient[] = [
    {
      id: 'own_self',
      code: 'OWN-SELF',
      name: 'Hàng Tự doanh (Kho Chính)',
      taxCode: '0316889900',
      contactName: 'Điều hành Kho Nội bộ',
      contactPhone: '0901 234 567',
      storageRatePerPalletDayVnd: 0,
      inboundHandlingVnd: 0,
      outboundHandlingVnd: 0,
      fefoStrict: true,
      palletsOccupied: 42,
      inboundCasesMonth: 1850,
      outboundCasesMonth: 1620,
    },
    {
      id: 'own_3pl_a',
      code: '3PL-ANPHU',
      name: '3PL · Thực phẩm An Phú FMCG',
      taxCode: '0314552109',
      contactName: 'Chị Nguyễn Lan Hương',
      contactPhone: '0909 441 882',
      storageRatePerPalletDayVnd: 22000,
      inboundHandlingVnd: 4500,
      outboundHandlingVnd: 5500,
      fefoStrict: true,
      palletsOccupied: 68,
      inboundCasesMonth: 2450,
      outboundCasesMonth: 2180,
      lastInvoiceCode: '3PL-INV-2611',
      lastInvoiceAmountVnd: 67_895_000,
      lastInvoiceAt: new Date(Date.now() - 12 * 86_400_000).toISOString(),
    },
    {
      id: 'own_3pl_b',
      code: '3PL-SAIGONBEV',
      name: '3PL · Đồ uống Sài Gòn Beverage',
      taxCode: '0317990112',
      contactName: 'Anh Trần Minh Quân',
      contactPhone: '0938 712 550',
      storageRatePerPalletDayVnd: 25000,
      inboundHandlingVnd: 5000,
      outboundHandlingVnd: 6000,
      fefoStrict: true,
      palletsOccupied: 54,
      inboundCasesMonth: 1920,
      outboundCasesMonth: 1740,
    },
  ];

  const stocks: Wms3plClientStock[] = [
    {
      id: 'stk_1',
      ownerId: 'own_3pl_a',
      ownerName: '3PL · Thực phẩm An Phú FMCG',
      sku: 'AP-GAO-5KG',
      productName: 'Gạo ST25 Túi 5kg',
      binCode: 'A-03-02',
      zone: 'Kệ Nhanh A',
      lotNo: 'LOT-2610A',
      expiryDate: daysAheadIso(24),
      qtyCases: 140,
      qtyUnits: 700,
      unitLabel: 'Bao 5kg',
      pallets: 18,
      status: 'near_expiry',
    },
    {
      id: 'stk_2',
      ownerId: 'own_3pl_a',
      ownerName: '3PL · Thực phẩm An Phú FMCG',
      sku: 'AP-DAU-1L',
      productName: 'Dầu ăn Thực vật Cao cấp 1L (Thùng 12)',
      binCode: 'B-01-04',
      zone: 'Kệ Chính B',
      lotNo: 'LOT-2611B',
      expiryDate: daysAheadIso(145),
      qtyCases: 220,
      qtyUnits: 2640,
      unitLabel: 'Thùng 12 chai',
      pallets: 24,
      status: 'available',
    },
    {
      id: 'stk_3',
      ownerId: 'own_3pl_b',
      ownerName: '3PL · Đồ uống Sài Gòn Beverage',
      sku: 'SB-TRA-20',
      productName: 'Trà Xanh Ô Long Không Đường (Thùng 24)',
      binCode: 'C-04-09',
      zone: 'Kho Lạnh C',
      lotNo: 'LOT-2612C',
      expiryDate: daysAheadIso(85),
      qtyCases: 310,
      qtyUnits: 7440,
      unitLabel: 'Thùng 24 chai',
      pallets: 28,
      status: 'available',
    },
    {
      id: 'stk_4',
      ownerId: 'own_self',
      ownerName: 'Hàng Tự doanh (Kho Chính)',
      sku: 'KV-NM-500',
      productName: 'Nước mắm Phú Quốc 40 độ đạm 500ml',
      binCode: 'A-01-05',
      zone: 'Kệ Nhanh A',
      lotNo: 'LOT-2609K',
      expiryDate: daysAheadIso(190),
      qtyCases: 95,
      qtyUnits: 1140,
      unitLabel: 'Thùng 12 chai',
      pallets: 12,
      status: 'available',
    },
    {
      id: 'stk_5',
      ownerId: 'own_3pl_b',
      ownerName: '3PL · Đồ uống Sài Gòn Beverage',
      sku: 'SB-SUA-1L',
      productName: 'Sữa Hạt Hạnh Nhân Barista 1L',
      binCode: 'C-02-01',
      zone: 'Kho Lạnh C',
      lotNo: 'LOT-2610S',
      expiryDate: daysAheadIso(16),
      qtyCases: 64,
      qtyUnits: 768,
      unitLabel: 'Thùng 12 hộp',
      pallets: 10,
      status: 'near_expiry',
    },
  ];

  const waves: WmsWavePickRecord[] = [
    {
      id: 'wav_1024',
      waveCode: 'W-1024',
      warehouseName: 'Kho Trung tâm Bình Dương',
      orderCount: 128,
      pickerName: 'Tổ Soạn hàng Ca Sáng',
      status: 'picking',
      accuracyPct: 99.6,
      createdAt: new Date(Date.now() - 42 * 60_000).toISOString(),
      lines: [
        {
          id: 'wl_1',
          binCode: 'A-01-05',
          sku: 'KV-NM-500',
          productName: 'Nước mắm Phú Quốc 40 độ đạm 500ml',
          ownerName: 'Hàng Tự doanh (Kho Chính)',
          lotNo: 'LOT-2609K',
          expiryDate: daysAheadIso(190),
          qtyRequired: 36,
          qtyPicked: 36,
          scannedConfirmed: true,
        },
        {
          id: 'wl_2',
          binCode: 'A-03-02',
          sku: 'AP-GAO-5KG',
          productName: 'Gạo ST25 Túi 5kg (Ưu tiên FEFO)',
          ownerName: '3PL · Thực phẩm An Phú FMCG',
          lotNo: 'LOT-2610A',
          expiryDate: daysAheadIso(24),
          qtyRequired: 48,
          qtyPicked: 48,
          scannedConfirmed: true,
        },
        {
          id: 'wl_3',
          binCode: 'B-01-04',
          sku: 'AP-DAU-1L',
          productName: 'Dầu ăn Thực vật Cao cấp 1L',
          ownerName: '3PL · Thực phẩm An Phú FMCG',
          lotNo: 'LOT-2611B',
          expiryDate: daysAheadIso(145),
          qtyRequired: 40,
          qtyPicked: 24,
          scannedConfirmed: false,
        },
        {
          id: 'wl_4',
          binCode: 'C-04-09',
          sku: 'SB-TRA-20',
          productName: 'Trà Xanh Ô Long Không Đường',
          ownerName: '3PL · Đồ uống Sài Gòn Beverage',
          lotNo: 'LOT-2612C',
          expiryDate: daysAheadIso(85),
          qtyRequired: 60,
          qtyPicked: 0,
          scannedConfirmed: false,
        },
      ],
    },
  ];

  const daysOfCoverAlerts: WmsDaysOfCoverAlert[] = [
    {
      id: 'doc_1',
      warehouseName: 'Kho Trung tâm Bình Dương',
      sku: 'AP-GAO-5KG',
      productName: 'Gạo ST25 Túi 5kg',
      onHandQty: 140,
      avgDailySales: 66,
      daysLeft: 2.1,
      suggestedOrderQty: 600,
      unitCostVnd: 138000,
      preferredVendor: 'Tổng kho Lương thực Miền Tây',
      status: 'critical',
    },
    {
      id: 'doc_2',
      warehouseName: 'Kho Trung tâm Bình Dương',
      sku: 'AP-DAU-1L',
      productName: 'Dầu ăn Thực vật Cao cấp 1L',
      onHandQty: 220,
      avgDailySales: 78,
      daysLeft: 2.8,
      suggestedOrderQty: 500,
      unitCostVnd: 465000,
      preferredVendor: 'Nhà máy Dầu Thực vật Nam Bộ',
      status: 'critical',
    },
    {
      id: 'doc_3',
      warehouseName: 'Kho Chi nhánh TP.HCM',
      sku: 'KV-NM-500',
      productName: 'Nước mắm Phú Quốc 40 độ đạm 500ml',
      onHandQty: 95,
      avgDailySales: 28,
      daysLeft: 3.4,
      suggestedOrderQty: 250,
      unitCostVnd: 540000,
      preferredVendor: 'Nhà thùng Phú Quốc Khải Hoàn',
      status: 'warning',
    },
    {
      id: 'doc_4',
      warehouseName: 'Kho Chi nhánh Hà Nội',
      sku: 'SB-TRA-20',
      productName: 'Trà Xanh Ô Long Không Đường (Thùng 24)',
      onHandQty: 310,
      avgDailySales: 42,
      daysLeft: 7.4,
      suggestedOrderQty: 300,
      unitCostVnd: 195000,
      preferredVendor: 'Sài Gòn Beverage Plant',
      status: 'healthy',
    },
  ];

  const invoices: Wms3plBillingInvoice[] = [
    {
      id: 'inv3pl_1',
      code: '3PL-INV-2611',
      ownerId: 'own_3pl_a',
      ownerName: '3PL · Thực phẩm An Phú FMCG',
      periodLabel: 'Tháng 11/2026',
      daysBilled: 30,
      palletsBilled: 68,
      storageFeeVnd: 44_880_000,
      inboundFeeVnd: 11_025_000,
      outboundFeeVnd: 11_990_000,
      vasFeeVnd: 0,
      totalVnd: 67_895_000,
      status: 'issued',
      createdAt: new Date(Date.now() - 12 * 86_400_000).toISOString(),
    },
  ];

  return {
    warehouses: ['Kho Trung tâm Bình Dương', 'Kho Chi nhánh TP.HCM', 'Kho Chi nhánh Hà Nội'],
    clients,
    stocks,
    invoices,
    waves,
    daysOfCoverAlerts,
    updatedAt: new Date().toISOString(),
  };
}

function suggestOptimalPutawayBin(zone: Wms3plClientStock['zone'], existingCount: number): string {
  const prefix =
    zone === 'Kệ Nhanh A' ? 'A' : zone === 'Kệ Chính B' ? 'B' : zone === 'Kho Lạnh C' ? 'C' : 'D';
  const aisle = String((existingCount % 6) + 1).padStart(2, '0');
  const level = String((existingCount % 4) + 1).padStart(2, '0');
  return `${prefix}-${aisle}-${level}`;
}

export function registerWms3plRoutes(app: Express, deps: RouteDeps) {
  const loadState = (): Wms3plState => {
    const fallback = createInitialWms3plState();
    const raw = deps.readJsonFile<Partial<Wms3plState> | null>(deps.wms3plFile, null);
    if (!raw || !Array.isArray(raw.clients) || !Array.isArray(raw.waves)) {
      deps.writeJsonFile(deps.wms3plFile, fallback);
      return fallback;
    }
    return { ...fallback, ...raw };
  };

  const saveState = (next: Wms3plState) => {
    next.updatedAt = new Date().toISOString();
    deps.writeJsonFile(deps.wms3plFile, next);
  };

  app.get('/api/wms-3pl/state', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    res.json({ ok: true, state: loadState() });
  });

  // Register new 3PL owner client
  app.post('/api/wms-3pl/clients', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const name = String(body.name || '').trim().slice(0, 120);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập tên chủ hàng 3PL.' });
      return;
    }
    const state = loadState();
    const client: Wms3plClient = {
      id: `own_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
      code: `3PL-${Math.floor(100 + Math.random() * 900)}`,
      name,
      taxCode: String(body.taxCode || '').trim().slice(0, 24),
      contactName: String(body.contactName || 'Đại diện chủ hàng').trim().slice(0, 80),
      contactPhone: String(body.contactPhone || '').trim().slice(0, 24),
      storageRatePerPalletDayVnd: Math.max(0, Math.round(Number(body.storageRatePerPalletDayVnd) || 22000)),
      inboundHandlingVnd: Math.max(0, Math.round(Number(body.inboundHandlingVnd) || 4500)),
      outboundHandlingVnd: Math.max(0, Math.round(Number(body.outboundHandlingVnd) || 5500)),
      fefoStrict: body.fefoStrict !== false,
      palletsOccupied: 0,
      inboundCasesMonth: 0,
      outboundCasesMonth: 0,
    };
    state.clients = [...state.clients, client];
    saveState(state);
    res.status(201).json({ ok: true, client, state });
  });

  // Inbound putaway with automatic optimal Bin suggestion & isolated owner stock
  app.post('/api/wms-3pl/inbound', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = loadState();
    const owner = state.clients.find((c) => c.id === String(body.ownerId || ''));
    if (!owner) {
      res.status(404).json({ error: 'Không tìm thấy chủ hàng.' });
      return;
    }
    const sku = String(body.sku || '').trim().toUpperCase().slice(0, 40);
    const productName = String(body.productName || '').trim().slice(0, 140);
    if (!sku || !productName) {
      res.status(400).json({ error: 'Vui lòng nhập mã SKU và tên hàng hóa.' });
      return;
    }
    const allowedZones: Wms3plClientStock['zone'][] = [
      'Kệ Nhanh A',
      'Kệ Chính B',
      'Kho Lạnh C',
      'Khu 3PL D',
    ];
    const zone: Wms3plClientStock['zone'] = allowedZones.includes(body.zone)
      ? body.zone
      : 'Khu 3PL D';
    const qtyCases = Math.max(1, Math.min(50000, Math.round(Number(body.qtyCases) || 10)));
    const pallets = Math.max(1, Math.min(500, Math.round(Number(body.pallets) || Math.ceil(qtyCases / 10))));
    const expiryDate = String(body.expiryDate || daysAheadIso(120)).slice(0, 10);
    const daysToExp = Math.ceil((Date.parse(expiryDate) - Date.now()) / 86_400_000);
    const binCode =
      String(body.binCode || '').trim().toUpperCase().slice(0, 16) ||
      suggestOptimalPutawayBin(zone, state.stocks.length + 1);

    const stock: Wms3plClientStock = {
      id: `stk_${Date.now().toString(36)}`,
      ownerId: owner.id,
      ownerName: owner.name,
      sku,
      productName,
      binCode,
      zone,
      lotNo: String(body.lotNo || `LOT-${new Date().toISOString().slice(2, 7).replace('-', '')}`).slice(
        0,
        24
      ),
      expiryDate,
      qtyCases,
      qtyUnits: qtyCases * 12,
      unitLabel: String(body.unitLabel || 'Thùng 12').slice(0, 32),
      pallets,
      status: daysToExp <= 30 ? 'near_expiry' : 'available',
    };

    owner.palletsOccupied += pallets;
    owner.inboundCasesMonth += qtyCases;
    state.stocks = [stock, ...state.stocks].slice(0, 200);
    saveState(state);
    res.status(201).json({ ok: true, stock, suggestedBin: binCode, state });
  });

  // Auto-generate month-end 3PL billing statement per client
  app.post('/api/wms-3pl/clients/:ownerId/generate-invoice', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const ownerId = String(req.params.ownerId || '').trim();
    const state = loadState();
    const owner = state.clients.find((c) => c.id === ownerId);
    if (!owner) {
      res.status(404).json({ error: 'Không tìm thấy chủ hàng 3PL.' });
      return;
    }
    const daysBilled = Math.max(1, Math.min(31, Math.round(Number(req.body?.daysBilled) || 30)));
    const vasFeeVnd = Math.max(0, Math.round(Number(req.body?.vasFeeVnd) || 0));
    const storageFeeVnd = owner.palletsOccupied * daysBilled * owner.storageRatePerPalletDayVnd;
    const inboundFeeVnd = owner.inboundCasesMonth * owner.inboundHandlingVnd;
    const outboundFeeVnd = owner.outboundCasesMonth * owner.outboundHandlingVnd;
    const totalVnd = storageFeeVnd + inboundFeeVnd + outboundFeeVnd + vasFeeVnd;

    const code = `3PL-INV-${Math.floor(1000 + Math.random() * 9000)}`;
    const invoice: Wms3plBillingInvoice = {
      id: `inv3pl_${Date.now().toString(36)}`,
      code,
      ownerId: owner.id,
      ownerName: owner.name,
      periodLabel: String(req.body?.periodLabel || `Tháng ${new Date().getMonth() + 1}/${new Date().getFullYear()}`).slice(
        0,
        40
      ),
      daysBilled,
      palletsBilled: owner.palletsOccupied,
      storageFeeVnd,
      inboundFeeVnd,
      outboundFeeVnd,
      vasFeeVnd,
      totalVnd,
      status: 'issued',
      createdAt: new Date().toISOString(),
    };
    owner.lastInvoiceCode = code;
    owner.lastInvoiceAmountVnd = totalVnd;
    owner.lastInvoiceAt = invoice.createdAt;
    state.invoices = [invoice, ...state.invoices].slice(0, 100);
    saveState(state);
    res.status(201).json({ ok: true, invoice, state });
  });

  app.patch('/api/wms-3pl/invoices/:invoiceId/status', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const invoiceId = String(req.params.invoiceId || '').trim();
    const status = String(req.body?.status || '');
    if (!['draft', 'issued', 'paid'].includes(status)) {
      res.status(400).json({ error: 'Trạng thái hóa đơn 3PL không hợp lệ.' });
      return;
    }
    const state = loadState();
    const idx = state.invoices.findIndex((i) => i.id === invoiceId);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy hóa đơn 3PL.' });
      return;
    }
    state.invoices[idx] = {
      ...state.invoices[idx],
      status: status as Wms3plBillingInvoice['status'],
    };
    saveState(state);
    res.json({ ok: true, state });
  });

  // Create new Wave Picking batch sorted by shortest Bin path & FEFO expiry
  app.post('/api/wms-3pl/waves', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const state = loadState();
    const warehouseName = String(req.body?.warehouseName || state.warehouses[0]).slice(0, 80);
    const pickerName = String(req.body?.pickerName || 'Tổ Soạn hàng Ca Chiều').slice(0, 80);
    const orderCount = Math.max(1, Math.min(500, Math.round(Number(req.body?.orderCount) || 45)));

    // Sort stocks FEFO first, then shortest Bin route A -> B -> C -> D
    const sorted = [...state.stocks]
      .filter((s) => s.qtyCases > 0 && s.status !== 'quarantine')
      .sort((a, b) => a.binCode.localeCompare(b.binCode) || a.expiryDate.localeCompare(b.expiryDate))
      .slice(0, 5);

    const wave: WmsWavePickRecord = {
      id: `wav_${Date.now().toString(36)}`,
      waveCode: `W-${Math.floor(1025 + Math.random() * 8900)}`,
      warehouseName,
      orderCount,
      pickerName,
      status: 'picking',
      accuracyPct: 100,
      createdAt: new Date().toISOString(),
      lines: sorted.map((s, idx) => ({
        id: `wl_${Date.now().toString(36)}_${idx}`,
        binCode: s.binCode,
        sku: s.sku,
        productName: s.productName,
        ownerName: s.ownerName,
        lotNo: s.lotNo,
        expiryDate: s.expiryDate,
        qtyRequired: Math.min(s.qtyCases, Math.max(8, Math.round(s.qtyCases * 0.25))),
        qtyPicked: 0,
        scannedConfirmed: false,
      })),
    };

    state.waves = [wave, ...state.waves].slice(0, 30);
    saveState(state);
    res.status(201).json({ ok: true, wave, state });
  });

  // Scan-to-confirm pick line inside a Wave (by lineId or SKU/Bin barcode)
  app.post('/api/wms-3pl/waves/:waveId/scan-line', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const waveId = String(req.params.waveId || '').trim();
    const lineId = String(req.body?.lineId || '').trim();
    const scanCode = String(req.body?.scanCode || '').trim().toUpperCase();
    const state = loadState();
    const wIdx = state.waves.findIndex((w) => w.id === waveId);
    if (wIdx === -1) {
      res.status(404).json({ error: 'Không tìm thấy đợt soạn hàng Wave.' });
      return;
    }
    const wave = state.waves[wIdx];
    let matchedLine = wave.lines.find(
      (l) =>
        (lineId && l.id === lineId) ||
        (scanCode &&
          !l.scannedConfirmed &&
          (l.sku.toUpperCase() === scanCode ||
            l.binCode.toUpperCase() === scanCode ||
            l.lotNo.toUpperCase() === scanCode))
    );
    if (!matchedLine) {
      res.status(404).json({ error: 'Mã quét không khớp dòng hàng chờ nhặt trong Wave này.' });
      return;
    }
    matchedLine.qtyPicked = matchedLine.qtyRequired;
    matchedLine.scannedConfirmed = true;

    // Credit outbound cases on owner client if matched
    const owner = state.clients.find((c) => c.name === matchedLine!.ownerName);
    if (owner) {
      owner.outboundCasesMonth += matchedLine.qtyRequired;
    }

    const allDone = wave.lines.every((l) => l.scannedConfirmed);
    if (allDone) {
      wave.status = 'packing';
    } else if (wave.status === 'queued') {
      wave.status = 'picking';
    }

    saveState(state);
    res.json({ ok: true, wave, state });
  });

  // Mark wave as dispatched
  app.patch('/api/wms-3pl/waves/:waveId/dispatch', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const waveId = String(req.params.waveId || '').trim();
    const state = loadState();
    const wave = state.waves.find((w) => w.id === waveId);
    if (!wave) {
      res.status(404).json({ error: 'Không tìm thấy Wave.' });
      return;
    }
    wave.status = 'dispatched';
    saveState(state);
    res.json({ ok: true, state });
  });

  // 1-Tap Action from Days-of-Cover Alert: Create PO or Inter-warehouse Transfer
  app.post('/api/wms-3pl/days-of-cover/:alertId/action', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const alertId = String(req.params.alertId || '').trim();
    const actionType = req.body?.actionType === 'transfer' ? 'transfer' : 'po';
    const state = loadState();
    const idx = state.daysOfCoverAlerts.findIndex((a) => a.id === alertId);
    if (idx === -1) {
      res.status(404).json({ error: 'Không tìm thấy cảnh báo tồn kho.' });
      return;
    }
    const alert = state.daysOfCoverAlerts[idx];
    const code =
      actionType === 'transfer'
        ? `TRF-${Math.floor(1000 + Math.random() * 9000)}`
        : `PO-${Math.floor(1000 + Math.random() * 9000)}`;
    const replenishedQty = alert.onHandQty + alert.suggestedOrderQty;
    const nextDaysLeft = Number((replenishedQty / Math.max(1, alert.avgDailySales)).toFixed(1));

    state.daysOfCoverAlerts[idx] = {
      ...alert,
      onHandQty: replenishedQty,
      daysLeft: nextDaysLeft,
      status: nextDaysLeft >= 7 ? 'healthy' : nextDaysLeft >= 3 ? 'warning' : 'critical',
      lastActionCode: code,
      lastActionType: actionType,
      lastActionAt: new Date().toISOString(),
    };

    saveState(state);
    res.json({ ok: true, documentCode: code, state });
  });
}
