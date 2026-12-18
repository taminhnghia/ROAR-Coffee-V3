import type express from 'express';
import type {
  ErpAdminCodRemittance,
  ErpBranchCashAuditRecord,
  ErpCashTransaction,
  ErpDebtReminderLog,
  ErpDeliveryTrip,
  ErpDeliveryTripStop,
  ErpJournalEntry,
  ErpStoreRemittance,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes.ts';
import type { ErpRouterDeps } from './serverErpRoutes.ts';
import { hydrateSupplyChainState } from './serverErpSupplyChainRoutes.ts';
import { hydrateProcSalesProState } from './serverErpProcSalesProRoutes.ts';
import { hydrateWmsAcctProState } from './serverErpWmsAcctProRoutes.ts';
import { hydrateCatalogPricingState } from './serverErpCatalogPricingRoutes.ts';
import { hydrateEnterpriseState } from './serverErpEnterpriseRoutes.ts';
import {
  DELIVERY_VEHICLE_PROFILES,
  optimizeDeliveryRouteFree,
  resolveVnGeoPoint,
  type DeliveryVehicleType,
} from '../../src/nexo-erp/data/vnDeliveryGeoCatalog.ts';

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function clampStr(v: unknown, max = 200): string {
  return String(v ?? '').trim().slice(0, max);
}

function clampNum(v: unknown, min = 0, max = 100_000_000_000): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function hydrateDeliveryOpsState(state: ErpSuiteState): ErpSuiteState {
  if (state.zeroInitialized) {
    return {
      ...state,
      deliveryTrips: Array.isArray(state.deliveryTrips) ? state.deliveryTrips : [],
      adminCodRemittances: Array.isArray(state.adminCodRemittances) ? state.adminCodRemittances : [],
      debtReminders: Array.isArray(state.debtReminders) ? state.debtReminders : [],
      branchCashAudits: Array.isArray(state.branchCashAudits) ? state.branchCashAudits : [],
    };
  }
  const now = new Date().toISOString();
  const today = todayStr();

  if (!Array.isArray(state.deliveryTrips) || state.deliveryTrips.length === 0) {
    const soList = (state.salesOrders || []).filter((s) => s.status !== 'cancelled').slice(0, 4);
    const origin = resolveVnGeoPoint('hub_hcm_td');
    const sampleStops: ErpDeliveryTripStop[] =
      soList.length > 0
        ? soList.map((so, i) => {
            const fallbackHubs = ['hub_hcm_q1', 'hub_hcm_q7', 'hub_hcm_bt', 'hub_bd_vsip'];
            const pt = resolveVnGeoPoint(so.deliveryAddress || fallbackHubs[i % fallbackHubs.length]);
            return {
              id: `stp_seed_${i + 1}`,
              sequence: i + 1,
              orderId: so.id,
              orderCode: so.code,
              customerName: so.customerName,
              customerPhone: so.customerPhone || '0909 000 111',
              address: so.deliveryAddress || pt.name,
              lat: pt.lat,
              lng: pt.lng,
              legDistanceKm: Number((6.4 + i * 4.2).toFixed(1)),
              cumulativeDistanceKm: Number(((i + 1) * 8.5).toFixed(1)),
              etaMin: (i + 1) * 28,
              codExpectedVnd: so.paymentStatus === 'paid' ? 0 : so.totalVnd,
              codCollectedVnd: i === 0 && so.paymentStatus !== 'paid' ? so.totalVnd : 0,
              status: i === 0 ? 'delivered' : i === 1 ? 'in_transit' : 'queued',
              recipientName: i === 0 ? `${so.customerName} (Đã ký nhận)` : undefined,
              deliveredAt: i === 0 ? now : undefined,
              note: i === 0 ? 'Giao đủ thùng, nguyên seal' : undefined,
            };
          })
        : [
            {
              id: 'stp_seed_1',
              sequence: 1,
              orderCode: 'SO-2026-001',
              customerName: 'Siêu thị Mini Mart Q1',
              customerPhone: '0908 112 233',
              address: '128 Nguyễn Huệ, Quận 1, TP.HCM',
              lat: 10.7769,
              lng: 106.7009,
              legDistanceKm: 11.4,
              cumulativeDistanceKm: 11.4,
              etaMin: 34,
              codExpectedVnd: 18_500_000,
              codCollectedVnd: 18_500_000,
              status: 'delivered',
              recipientName: 'Chị Hương (Quản lý cửa hàng)',
              deliveredAt: now,
              note: 'Khách đã thanh toán đủ tiền mặt COD',
            },
            {
              id: 'stp_seed_2',
              sequence: 2,
              orderCode: 'SO-2026-002',
              customerName: 'Đại lý Minh Phát — Quận 7',
              customerPhone: '0912 445 678',
              address: '45 Nguyễn Văn Linh, Quận 7, TP.HCM',
              lat: 10.734,
              lng: 106.7218,
              legDistanceKm: 7.2,
              cumulativeDistanceKm: 18.6,
              etaMin: 58,
              codExpectedVnd: 12_400_000,
              codCollectedVnd: 0,
              status: 'in_transit',
            },
            {
              id: 'stp_seed_3',
              sequence: 3,
              orderCode: 'SO-2026-003',
              customerName: 'Chuỗi Cà phê NEXO — Bình Thạnh',
              customerPhone: '0933 889 102',
              address: '208 Điện Biên Phủ, Bình Thạnh, TP.HCM',
              lat: 10.8106,
              lng: 106.7091,
              legDistanceKm: 10.8,
              cumulativeDistanceKm: 29.4,
              etaMin: 92,
              codExpectedVnd: 9_600_000,
              codCollectedVnd: 0,
              status: 'queued',
            },
          ];

    const totalKm = sampleStops[sampleStops.length - 1]?.cumulativeDistanceKm || 29.4;
    const totalCodExp = sampleStops.reduce((s, x) => s + x.codExpectedVnd, 0);
    const totalCodCol = sampleStops.reduce((s, x) => s + x.codCollectedVnd, 0);

    state.deliveryTrips = [
      {
        id: 'trip_seed_01',
        code: 'TRIP-26-001',
        date: today,
        originHubId: origin.id,
        originName: 'Kho Tổng Miền Nam — TP. Thủ Đức',
        originLat: origin.lat,
        originLng: origin.lng,
        driverName: 'Đỗ Văn Hậu (Tài xế Giao nhận)',
        driverPhone: '0901 000 025',
        vehicleType: 'van_1_5t',
        vehiclePlate: '51D-682.45',
        status: 'in_progress',
        totalDistanceKm: totalKm,
        savedDistanceKm: 6.8,
        totalDurationMin: sampleStops[sampleStops.length - 1]?.etaMin || 92,
        estimatedFuelCostVnd: Math.round(80_000 + totalKm * 4_800),
        totalCodExpectedVnd: totalCodExp,
        totalCodCollectedVnd: totalCodCol,
        codRemittedToAdminVnd: 0,
        stops: sampleStops,
        createdBy: 'Trần Văn Nam (Giám đốc Kho vận)',
        createdAt: now,
      },
    ];
  }

  if (!Array.isArray(state.adminCodRemittances) || state.adminCodRemittances.length === 0) {
    state.adminCodRemittances = [
      {
        id: 'rem_adm_01',
        code: 'NOP-ADM-2601',
        date: today,
        sourceType: 'shipper_cod',
        sourceName: 'Đỗ Văn Hậu — Tuyến TRIP-26-001',
        linkedTripCode: 'TRIP-26-001',
        toAdminVaultId: 'vault_hq',
        toAdminVaultName: 'Két Tổng Công ty (Admin / Thủ quỹ)',
        expectedAmountVnd: 18_500_000,
        submittedAmountVnd: 18_500_000,
        varianceVnd: 0,
        method: 'cash',
        status: 'pending_confirm',
        submittedBy: 'Đỗ Văn Hậu',
        submittedAt: now,
        note: 'Nộp tiền mặt COD chặng 1 — Siêu thị Mini Mart Q1',
      },
      {
        id: 'rem_adm_02',
        code: 'NOP-ADM-2602',
        date: today,
        sourceType: 'store_cash',
        sourceName: 'Cửa hàng Bán lẻ Quận 1 — Ca Sáng',
        fromVaultId: state.cashVaults?.[1]?.id || 'vault_retail_q1',
        toAdminVaultId: 'vault_hq',
        toAdminVaultName: 'Két Tổng Công ty (Admin / Thủ quỹ)',
        expectedAmountVnd: 24_800_000,
        submittedAmountVnd: 24_800_000,
        varianceVnd: 0,
        method: 'bank',
        bankRefCode: 'VCB-FT2612140982',
        status: 'confirmed',
        submittedBy: 'Cửa hàng trưởng Q1',
        submittedAt: now,
        confirmedBy: 'Lê Thị Hương (Kế toán trưởng)',
        confirmedAt: now,
        note: 'Chuyển khoản kết ca sáng về quỹ Admin',
      },
    ];
  }

  if (!Array.isArray(state.debtReminders)) {
    state.debtReminders = [];
  }

  if (!Array.isArray(state.branchCashAudits)) {
    state.branchCashAudits = [];
  }

  return state;
}

/**
 * Optional free OSRM road-distance lookup (strict allowlist to router.project-osrm.org,
 * sanitized numeric coordinates only, 2.5s timeout, automatic silent fallback).
 */
async function tryFreeOsrmLegDistances(
  points: Array<{ lat: number; lng: number }>
): Promise<{ distancesKm: number[]; durationsMin: number[] } | null> {
  if (points.length < 2 || points.length > 15) return null;
  const coords = points
    .map((p) => `${Number(p.lng).toFixed(5)},${Number(p.lat).toFixed(5)}`)
    .join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=false&steps=false`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'NEXO-ERP-Logistics/1.0' },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      code?: string;
      routes?: Array<{ legs?: Array<{ distance?: number; duration?: number }> }>;
    };
    const legs = data.routes?.[0]?.legs;
    if (data.code !== 'Ok' || !Array.isArray(legs) || legs.length !== points.length - 1) {
      return null;
    }
    return {
      distancesKm: legs.map((l) => Number(Math.max(0.3, (Number(l.distance || 0)) / 1000).toFixed(2))),
      durationsMin: legs.map((l) => Math.max(4, Math.round(Number(l.duration || 0) / 60))),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function registerErpDeliveryOpsRoutes(app: express.Express, deps: ErpRouterDeps) {
  const readFullState = (): ErpSuiteState => {
    const raw = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, {} as ErpSuiteState);
    return hydrateDeliveryOpsState(
      hydrateEnterpriseState(
        hydrateCatalogPricingState(
          hydrateWmsAcctProState(hydrateProcSalesProState(hydrateSupplyChainState(raw as ErpSuiteState)))
        )
      )
    );
  };

  const saveFullState = (next: ErpSuiteState) => {
    next.stateVersion = (next.stateVersion || 1) + 1;
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
  };

  // =========================================================================
  // 1. FREE ROUTE & DISTANCE CALCULATOR (2-Opt TSP + Optional Free OSRM)
  // =========================================================================
  app.post('/api/erp/ops/delivery/calculate-route', async (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const originPt = resolveVnGeoPoint(
      clampStr(body.originHubId || body.originAddress, 140),
      typeof body.originLat === 'number' ? clampNum(body.originLat, -90, 90) : undefined,
      typeof body.originLng === 'number' ? clampNum(body.originLng, -180, 180) : undefined
    );
    const vehicleType = (
      ['motorbike', 'van_1_5t', 'truck_3_5t', 'cold_truck'].includes(body.vehicleType)
        ? body.vehicleType
        : 'van_1_5t'
    ) as DeliveryVehicleType;
    const shouldOptimize = body.optimize !== false;
    const useLiveOsrm = Boolean(body.useLiveOsrm);
    const rawStops = Array.isArray(body.stops) ? body.stops.slice(0, 25) : [];

    if (rawStops.length === 0) {
      res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 điểm giao hàng để tính cự ly & lộ trình.' });
      return;
    }

    const stopsInput = rawStops.map((s: Record<string, unknown>, idx: number) => ({
      id: clampStr(s.id, 60) || `stp_${idx + 1}`,
      label: clampStr(s.label || s.customerName, 140) || `Điểm giao #${idx + 1}`,
      address: clampStr(s.address, 220) || 'Quận 1, TP.HCM',
      lat: typeof s.lat === 'number' ? clampNum(s.lat, -90, 90) : undefined,
      lng: typeof s.lng === 'number' ? clampNum(s.lng, -180, 180) : undefined,
      codAmountVnd: Math.round(clampNum(s.codAmountVnd, 0)),
      orderCode: clampStr(s.orderCode, 40) || undefined,
    }));

    const result = optimizeDeliveryRouteFree(
      { name: clampStr(body.originName, 120) || originPt.name, lat: originPt.lat, lng: originPt.lng },
      stopsInput,
      vehicleType,
      shouldOptimize
    );

    // Optional free OSRM road refinement
    if (useLiveOsrm && result.legs.length > 0) {
      const osrmPoints = [
        { lat: result.origin.lat, lng: result.origin.lng },
        ...result.legs.map((l) => ({ lat: l.lat, lng: l.lng })),
      ];
      const osrm = await tryFreeOsrmLegDistances(osrmPoints);
      if (osrm) {
        let cumKm = 0;
        let cumMin = 0;
        result.legs = result.legs.map((leg, i) => {
          const dKm = osrm.distancesKm[i];
          const dMin = osrm.durationsMin[i] + 10;
          cumKm = Number((cumKm + dKm).toFixed(2));
          cumMin += dMin;
          return {
            ...leg,
            legDistanceKm: dKm,
            cumulativeDistanceKm: cumKm,
            legDurationMin: dMin,
            cumulativeDurationMin: cumMin,
          };
        });
        const profile = DELIVERY_VEHICLE_PROFILES[vehicleType];
        result.totalDistanceKm = cumKm;
        result.totalDurationMin = cumMin;
        result.estimatedFuelCostVnd = Math.round(
          profile.baseTripFeeVnd + cumKm * profile.fuelCostPerKmVnd
        );
        result.engineLabel = 'OpenStreetMap OSRM Miễn phí + 2-Opt TSP (0 đ phí API)';
      }
    }

    res.json({ ok: true, route: result });
  });

  // =========================================================================
  // 2. CREATE & DISPATCH DELIVERY TRIP
  // =========================================================================
  app.post('/api/erp/ops/delivery/trips', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const actor = session.payload.fullName || 'Điều phối Giao nhận';
    const now = new Date().toISOString();

    const originPt = resolveVnGeoPoint(clampStr(body.originHubId || body.originName, 140));
    const vehicleType = (
      ['motorbike', 'van_1_5t', 'truck_3_5t', 'cold_truck'].includes(body.vehicleType)
        ? body.vehicleType
        : 'van_1_5t'
    ) as DeliveryVehicleType;
    const rawStops = Array.isArray(body.stops) ? body.stops.slice(0, 25) : [];
    if (rawStops.length === 0) {
      res.status(400).json({ error: 'Chuyến giao hàng cần ít nhất 1 điểm giao.' });
      return;
    }

    const opt = optimizeDeliveryRouteFree(
      { name: clampStr(body.originName, 120) || originPt.name, lat: originPt.lat, lng: originPt.lng },
      rawStops.map((s: Record<string, unknown>, i: number) => ({
        id: clampStr(s.id, 60) || uid(`stp${i}`),
        label: clampStr(s.customerName || s.label, 140) || `Khách hàng #${i + 1}`,
        address: clampStr(s.address, 220) || 'Quận 1, TP.HCM',
        lat: typeof s.lat === 'number' ? s.lat : undefined,
        lng: typeof s.lng === 'number' ? s.lng : undefined,
        codAmountVnd: Math.round(clampNum(s.codExpectedVnd ?? s.codAmountVnd, 0)),
        orderCode: clampStr(s.orderCode, 40) || undefined,
      })),
      vehicleType,
      body.optimize !== false
    );

    const metaById = new Map<string, Record<string, unknown>>();
    for (const s of rawStops) {
      if (s && typeof s === 'object' && s.id) metaById.set(String(s.id), s as Record<string, unknown>);
    }

    const stops: ErpDeliveryTripStop[] = opt.legs.map((leg) => {
      const orig = metaById.get(leg.stopId);
      return {
        id: leg.stopId,
        sequence: leg.sequence,
        orderId: orig?.orderId ? clampStr(orig.orderId, 60) : undefined,
        orderCode: leg.orderCode,
        customerName: leg.label,
        customerPhone: clampStr(orig?.customerPhone, 30) || '',
        address: leg.address,
        lat: leg.lat,
        lng: leg.lng,
        legDistanceKm: leg.legDistanceKm,
        cumulativeDistanceKm: leg.cumulativeDistanceKm,
        etaMin: leg.cumulativeDurationMin,
        codExpectedVnd: leg.codAmountVnd,
        codCollectedVnd: 0,
        status: 'queued',
      };
    });

    const tripCode = `TRIP-${new Date().getFullYear().toString().slice(-2)}-${String(
      (state.deliveryTrips || []).length + 1
    ).padStart(3, '0')}`;

    const trip: ErpDeliveryTrip = {
      id: uid('trip'),
      code: tripCode,
      date: clampStr(body.date, 10) || todayStr(),
      originHubId: originPt.id,
      originName: opt.origin.name,
      originLat: opt.origin.lat,
      originLng: opt.origin.lng,
      driverName: clampStr(body.driverName, 120) || 'Đỗ Văn Hậu (Giao nhận)',
      driverPhone: clampStr(body.driverPhone, 30) || '0901 000 025',
      vehicleType,
      vehiclePlate: clampStr(body.vehiclePlate, 30).toUpperCase() || '51D-682.45',
      status: 'in_progress',
      totalDistanceKm: opt.totalDistanceKm,
      savedDistanceKm: opt.savedDistanceKm,
      totalDurationMin: opt.totalDurationMin,
      estimatedFuelCostVnd: opt.estimatedFuelCostVnd,
      totalCodExpectedVnd: opt.totalCodVnd,
      totalCodCollectedVnd: 0,
      codRemittedToAdminVnd: 0,
      stops,
      note: clampStr(body.note, 260) || undefined,
      createdBy: actor,
      createdAt: now,
    };

    // Update linked Sales Orders -> deliveryStatus = 'dispatched'
    for (const stp of stops) {
      if (stp.orderCode) {
        const so = (state.salesOrders || []).find((o) => o.code === stp.orderCode);
        if (so && so.deliveryStatus === 'pending') {
          so.deliveryStatus = 'dispatched';
        }
      }
    }

    state.deliveryTrips = [trip, ...(state.deliveryTrips || [])];
    saveFullState(state);
    res.status(201).json({ ok: true, trip, state });
  });

  // =========================================================================
  // 3. UPDATE STOP DELIVERY STATUS / POD & COMPLETE LINKED SALES ORDER
  // =========================================================================
  app.patch('/api/erp/ops/delivery/trips/:tripId/stops/:stopId', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const { tripId, stopId } = req.params;
    const body = req.body ?? {};
    const state = readFullState();
    const now = new Date().toISOString();

    const trip = (state.deliveryTrips || []).find((t) => t.id === tripId);
    if (!trip) {
      res.status(404).json({ error: 'Không tìm thấy chuyến giao hàng.' });
      return;
    }
    const stop = trip.stops.find((s) => s.id === stopId);
    if (!stop) {
      res.status(404).json({ error: 'Không tìm thấy điểm giao hàng.' });
      return;
    }

    const allowedStatuses = ['queued', 'in_transit', 'delivered', 'partial', 'rescheduled', 'failed'];
    if (body.status && allowedStatuses.includes(body.status)) {
      stop.status = body.status;
    }
    if (body.codCollectedVnd !== undefined) {
      stop.codCollectedVnd = Math.round(clampNum(body.codCollectedVnd, 0));
    }
    if (body.recipientName !== undefined) {
      stop.recipientName = clampStr(body.recipientName, 120);
    }
    if (body.note !== undefined) {
      stop.note = clampStr(body.note, 260);
    }
    if (stop.status === 'delivered' || stop.status === 'partial') {
      stop.deliveredAt = stop.deliveredAt || now;
      // Sync linked SalesOrder status to completed/delivered!
      if (stop.orderCode) {
        const so = (state.salesOrders || []).find((o) => o.code === stop.orderCode);
        if (so && so.status !== 'cancelled') {
          so.deliveryStatus = 'delivered';
          if (so.status === 'draft' || so.status === 'confirmed') {
            so.status = 'delivered';
          }
          if (stop.codCollectedVnd > 0 && stop.codCollectedVnd >= so.totalVnd) {
            so.paymentStatus = 'paid';
            so.status = 'paid';
          } else if (stop.codCollectedVnd > 0 && so.paymentStatus === 'unpaid') {
            so.paymentStatus = 'partial';
          }
        }
      }
    }

    // Recompute trip aggregates
    trip.totalCodCollectedVnd = trip.stops.reduce((s, x) => s + (x.codCollectedVnd || 0), 0);
    const allFinished = trip.stops.every((s) =>
      ['delivered', 'partial', 'failed', 'rescheduled'].includes(s.status)
    );
    if (allFinished) {
      trip.status = 'completed';
      trip.completedAt = now;
    } else if (trip.stops.some((s) => s.status === 'in_transit' || s.status === 'delivered')) {
      trip.status = 'in_progress';
    }

    saveFullState(state);
    res.json({ ok: true, trip, stop, state });
  });

  // =========================================================================
  // 4. ADMIN COD & STORE CASH REMITTANCE (SUBMIT + MANAGER CONFIRM)
  // =========================================================================
  app.post('/api/erp/ops/admin-remittances', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const now = new Date().toISOString();

    const submittedAmountVnd = Math.round(clampNum(body.submittedAmountVnd, 1));
    const expectedAmountVnd = Math.round(clampNum(body.expectedAmountVnd ?? submittedAmountVnd, 0));
    const sourceType = (
      ['shipper_cod', 'store_cash', 'branch_safe'].includes(body.sourceType)
        ? body.sourceType
        : 'shipper_cod'
    ) as ErpAdminCodRemittance['sourceType'];
    const sourceName = clampStr(body.sourceName, 140);
    if (!sourceName) {
      res.status(400).json({ error: 'Vui lòng nhập tên tài xế hoặc chi nhánh/cửa hàng nộp tiền.' });
      return;
    }

    const toVault =
      (state.cashVaults || []).find((v) => v.id === body.toAdminVaultId) ||
      (state.cashVaults || []).find((v) => v.branchType === 'hq_safe') ||
      state.cashVaults?.[0];

    const rec: ErpAdminCodRemittance = {
      id: uid('remadm'),
      code: `NOP-ADM-${new Date().getFullYear().toString().slice(-2)}${String(
        (state.adminCodRemittances || []).length + 1
      ).padStart(2, '0')}`,
      date: clampStr(body.date, 10) || todayStr(),
      sourceType,
      sourceName,
      fromVaultId: clampStr(body.fromVaultId, 60) || undefined,
      linkedTripCode: clampStr(body.linkedTripCode, 40) || undefined,
      toAdminVaultId: toVault?.id || 'vault_hq',
      toAdminVaultName: toVault?.name || 'Két Tổng Công ty (Admin)',
      expectedAmountVnd,
      submittedAmountVnd,
      varianceVnd: submittedAmountVnd - expectedAmountVnd,
      method: body.method === 'bank' ? 'bank' : 'cash',
      bankRefCode: clampStr(body.bankRefCode, 60) || undefined,
      status: 'pending_confirm',
      submittedBy: session.payload.fullName || sourceName,
      submittedAt: now,
      note: clampStr(body.note, 260) || undefined,
    };

    state.adminCodRemittances = [rec, ...(state.adminCodRemittances || [])];
    saveFullState(state);
    res.status(201).json({ ok: true, remittance: rec, state });
  });

  app.post('/api/erp/ops/admin-remittances/:id/confirm', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const { id } = req.params;
    const action = req.body?.action === 'reject' ? 'reject' : 'confirm';
    const rejectReason = clampStr(req.body?.rejectReason, 220);
    const state = readFullState();
    const now = new Date().toISOString();
    const actor = session.payload.fullName || 'Admin / Thủ quỹ';

    const rec = (state.adminCodRemittances || []).find((r) => r.id === id);
    if (!rec) {
      res.status(404).json({ error: 'Không tìm thấy phiếu nộp tiền Admin.' });
      return;
    }
    if (rec.status !== 'pending_confirm') {
      res.status(409).json({ error: `Phiếu ${rec.code} đã được xử lý trước đó (${rec.status}).` });
      return;
    }

    if (action === 'reject') {
      rec.status = 'rejected';
      rec.confirmedBy = actor;
      rec.confirmedAt = now;
      rec.rejectReason = rejectReason || 'Sai lệch chứng từ nộp tiền';
      saveFullState(state);
      res.json({ ok: true, remittance: rec, state });
      return;
    }

    rec.status = 'confirmed';
    rec.confirmedBy = actor;
    rec.confirmedAt = now;

    // 1. Update destination Admin/HQ vault & create official CashTransaction
    const toVault =
      (state.cashVaults || []).find((v) => v.id === rec.toAdminVaultId) ||
      (state.cashVaults || []).find((v) => v.branchType === 'hq_safe');
    const fromVault = rec.fromVaultId
      ? (state.cashVaults || []).find((v) => v.id === rec.fromVaultId)
      : undefined;

    const jeCode = `JE-NOP-${String((state.journalEntries || []).length + 1).padStart(4, '0')}`;
    rec.journalCode = jeCode;

    if (fromVault) {
      fromVault.currentBalanceVnd = Math.max(0, fromVault.currentBalanceVnd - rec.submittedAmountVnd);
      fromVault.updatedAt = now;
      const outTx: ErpCashTransaction = {
        id: uid('ctx'),
        code: `PC-NOP-${String((state.cashTransactions || []).length + 1).padStart(4, '0')}`,
        date: rec.date,
        vaultId: fromVault.id,
        vaultName: fromVault.name,
        direction: 'out',
        category: 'remittance_out',
        amountVnd: rec.submittedAmountVnd,
        balanceAfterVnd: fromVault.currentBalanceVnd,
        counterpartyName: toVault?.name || 'Admin Công ty',
        linkedDocCode: rec.code,
        journalCode: jeCode,
        paymentMethod: rec.method,
        description: `Xuất két ${fromVault.name} nộp về Admin (${rec.code})`,
        actorName: actor,
        createdAt: now,
      };
      state.cashTransactions = [outTx, ...(state.cashTransactions || [])];
    }

    if (toVault) {
      toVault.currentBalanceVnd += rec.submittedAmountVnd;
      toVault.updatedAt = now;
      const inTx: ErpCashTransaction = {
        id: uid('ctx'),
        code: `PT-ADM-${String((state.cashTransactions || []).length + 1).padStart(4, '0')}`,
        date: rec.date,
        vaultId: toVault.id,
        vaultName: toVault.name,
        direction: 'in',
        category: 'remittance_in',
        amountVnd: rec.submittedAmountVnd,
        balanceAfterVnd: toVault.currentBalanceVnd,
        counterpartyName: rec.sourceName,
        linkedDocCode: rec.code,
        journalCode: jeCode,
        paymentMethod: rec.method,
        description: `Admin xác nhận nhận tiền nộp ${rec.code} từ ${rec.sourceName}`,
        actorName: actor,
        createdAt: now,
      };
      state.cashTransactions = [inTx, ...(state.cashTransactions || [])];
    }

    // 2. Sync linked delivery trip codRemittedToAdminVnd
    if (rec.linkedTripCode) {
      const trip = (state.deliveryTrips || []).find((t) => t.code === rec.linkedTripCode);
      if (trip) {
        trip.codRemittedToAdminVnd = (trip.codRemittedToAdminVnd || 0) + rec.submittedAmountVnd;
      }
    }

    // 3. Also append into storeRemittances if fromVault existed for unified Cash Treasury view
    if (fromVault && toVault) {
      const storeRem: ErpStoreRemittance = {
        id: uid('srem'),
        code: rec.code,
        date: rec.date,
        fromVaultId: fromVault.id,
        fromVaultName: fromVault.name,
        toVaultId: toVault.id,
        toVaultName: toVault.name,
        channel: rec.method === 'bank' ? 'bank_deposit_cdm' : 'hq_handover',
        bankRefCode: rec.bankRefCode,
        amountVnd: rec.submittedAmountVnd,
        submittedBy: rec.submittedBy,
        submittedAt: rec.submittedAt,
        status: 'confirmed',
        confirmedBy: actor,
        confirmedAt: now,
        journalCode: jeCode,
        note: rec.note,
      };
      state.storeRemittances = [storeRem, ...(state.storeRemittances || [])];
    }

    // 4. Post balanced GL Journal Entry
    const debitAcct = rec.method === 'bank' ? '112' : '111';
    const creditAcct = rec.sourceType === 'shipper_cod' ? '131' : '113';
    const je: ErpJournalEntry = {
      id: uid('je'),
      code: jeCode,
      date: rec.date,
      reference: rec.code,
      source: 'sales',
      description: `Admin xác nhận thu nộp tiền ${rec.code} — ${rec.sourceName}`,
      totalVnd: rec.submittedAmountVnd,
      lines: [
        {
          accountCode: debitAcct,
          accountName: debitAcct === '112' ? 'Tiền gửi ngân hàng' : 'Tiền mặt tại quỹ Admin',
          debitVnd: rec.submittedAmountVnd,
          creditVnd: 0,
        },
        {
          accountCode: creditAcct,
          accountName: creditAcct === '131' ? 'Phải thu khách hàng (COD giao nhận)' : 'Tiền đang chuyển chi nhánh',
          debitVnd: 0,
          creditVnd: rec.submittedAmountVnd,
        },
      ],
      createdBy: actor,
      createdAt: now,
    };
    state.journalEntries = [je, ...(state.journalEntries || [])];

    saveFullState(state);
    res.json({ ok: true, remittance: rec, state });
  });

  // =========================================================================
  // 5. DEBT REMINDERS & 1-CLICK QUICK COLLECTION SETTLEMENT
  // =========================================================================
  app.post('/api/erp/ops/debt-reminders', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const now = new Date().toISOString();

    const partnerName = clampStr(body.partnerName, 140);
    if (!partnerName) {
      res.status(400).json({ error: 'Thiếu thông tin khách hàng cần nhắc nợ.' });
      return;
    }

    const log: ErpDebtReminderLog = {
      id: uid('drem'),
      debtId: clampStr(body.debtId, 60) || undefined,
      debtCode: clampStr(body.debtCode, 40) || 'AR-CUSTOM',
      partnerName,
      channel: (['zalo', 'sms', 'email', 'phone'].includes(body.channel) ? body.channel : 'zalo') as ErpDebtReminderLog['channel'],
      escalationLevel: (
        ['gentle_1', 'firm_2', 'urgent_hold'].includes(body.escalationLevel)
          ? body.escalationLevel
          : 'gentle_1'
      ) as ErpDebtReminderLog['escalationLevel'],
      remainingAmountVnd: Math.round(clampNum(body.remainingAmountVnd, 0)),
      promisedPayDate: clampStr(body.promisedPayDate, 10) || undefined,
      promisedAmountVnd: body.promisedAmountVnd ? Math.round(clampNum(body.promisedAmountVnd, 0)) : undefined,
      messagePreview: clampStr(body.messagePreview, 500),
      status: body.promisedPayDate ? 'promised' : 'sent',
      sentBy: session.payload.fullName || 'Kế toán Công nợ',
      sentAt: now,
    };

    state.debtReminders = [log, ...(state.debtReminders || [])].slice(0, 200);
    saveFullState(state);
    res.status(201).json({ ok: true, reminder: log, state });
  });

  app.post('/api/erp/ops/debt-reminders/:debtId/quick-settle', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const { debtId } = req.params;
    const body = req.body ?? {};
    const state = readFullState();
    const now = new Date().toISOString();
    const actor = session.payload.fullName || 'Kế toán Công nợ';

    const debt = (state.debtEntries || []).find((d) => d.id === debtId);
    if (!debt) {
      res.status(404).json({ error: 'Không tìm thấy khoản công nợ cần thu.' });
      return;
    }
    if (debt.remainingAmountVnd <= 0) {
      res.status(409).json({ error: `Công nợ ${debt.code} đã được tất toán đủ.` });
      return;
    }

    const amountVnd = Math.round(clampNum(body.amountVnd ?? debt.remainingAmountVnd, 1, debt.remainingAmountVnd));
    const method: 'cash' | 'bank' = body.method === 'cash' ? 'cash' : 'bank';
    const jeCode = `JE-AR-${String((state.journalEntries || []).length + 1).padStart(4, '0')}`;

    debt.paidAmountVnd += amountVnd;
    debt.remainingAmountVnd = Math.max(0, debt.totalAmountVnd - debt.paidAmountVnd);
    debt.status = debt.remainingAmountVnd <= 0 ? 'paid' : 'partial';
    debt.payments = [
      {
        id: uid('dpay'),
        date: todayStr(),
        amountVnd,
        method,
        journalCode: jeCode,
        actor,
        note: clampStr(body.note, 200) || 'Thu nợ qua Trung tâm Nhắc nợ',
      },
      ...(debt.payments || []),
    ];

    // Update linked Sales Order payment status
    const linkedSo = (state.salesOrders || []).find((s) => s.code === debt.sourceDocCode);
    if (linkedSo) {
      linkedSo.paymentStatus = debt.remainingAmountVnd <= 0 ? 'paid' : 'partial';
      if (debt.remainingAmountVnd <= 0 && linkedSo.deliveryStatus === 'delivered') {
        linkedSo.status = 'paid';
      }
    }

    // Update HQ/Bank Vault & Cash Transaction
    const targetVault =
      (state.cashVaults || []).find((v) =>
        method === 'bank' ? v.branchType === 'bank_account' : v.branchType === 'hq_safe'
      ) || state.cashVaults?.[0];
    if (targetVault) {
      targetVault.currentBalanceVnd += amountVnd;
      targetVault.updatedAt = now;
      state.cashTransactions = [
        {
          id: uid('ctx'),
          code: `PT-AR-${String((state.cashTransactions || []).length + 1).padStart(4, '0')}`,
          date: todayStr(),
          vaultId: targetVault.id,
          vaultName: targetVault.name,
          direction: 'in',
          category: 'receipt_ar',
          amountVnd,
          balanceAfterVnd: targetVault.currentBalanceVnd,
          counterpartyName: debt.partnerName,
          linkedDebtCode: debt.code,
          linkedDocCode: debt.sourceDocCode,
          journalCode: jeCode,
          paymentMethod: method,
          description: `Thu công nợ ${debt.code} — ${debt.partnerName}`,
          actorName: actor,
          createdAt: now,
        },
        ...(state.cashTransactions || []),
      ];
    }

    // Mark related reminders as settled
    for (const r of state.debtReminders || []) {
      if (r.debtId === debt.id && debt.remainingAmountVnd <= 0) {
        r.status = 'settled';
      }
    }

    state.journalEntries = [
      {
        id: uid('je'),
        code: jeCode,
        date: todayStr(),
        reference: debt.code,
        source: 'sales',
        description: `Thu hồi công nợ ${debt.code} — ${debt.partnerName}`,
        totalVnd: amountVnd,
        lines: [
          {
            accountCode: method === 'bank' ? '112' : '111',
            accountName: method === 'bank' ? 'Tiền gửi ngân hàng' : 'Tiền mặt',
            debitVnd: amountVnd,
            creditVnd: 0,
          },
          {
            accountCode: '131',
            accountName: 'Phải thu khách hàng',
            debitVnd: 0,
            creditVnd: amountVnd,
          },
        ],
        createdBy: actor,
        createdAt: now,
      },
      ...(state.journalEntries || []),
    ];

    saveFullState(state);
    res.json({ ok: true, debt, state });
  });

  // =========================================================================
  // 6. MULTI-BRANCH / STORE / RETAIL CHAIN CASH DRAWER AUDIT
  // =========================================================================
  app.post('/api/erp/ops/branch-cash/audit', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const state = readFullState();
    const now = new Date().toISOString();

    const vault = (state.cashVaults || []).find((v) => v.id === body.vaultId);
    if (!vault) {
      res.status(404).json({ error: 'Không tìm thấy két tiền chi nhánh/cửa hàng.' });
      return;
    }

    const countedBalanceVnd = Math.round(clampNum(body.countedBalanceVnd, 0));
    const varianceVnd = countedBalanceVnd - vault.currentBalanceVnd;

    const auditRec: ErpBranchCashAuditRecord = {
      id: uid('baud'),
      date: todayStr(),
      vaultId: vault.id,
      vaultName: vault.name,
      branchType: vault.branchType,
      systemBalanceVnd: vault.currentBalanceVnd,
      countedBalanceVnd,
      varianceVnd,
      auditedBy: session.payload.fullName || 'Kiểm soát Nội bộ',
      note: clampStr(body.note, 220) || (varianceVnd === 0 ? 'Khớp két tuyệt đối' : 'Ghi nhận chênh lệch kiểm kê két'),
      createdAt: now,
    };

    if (Boolean(body.adjustSystemBalance) && varianceVnd !== 0) {
      vault.currentBalanceVnd = countedBalanceVnd;
      vault.updatedAt = now;
    }

    state.branchCashAudits = [auditRec, ...(state.branchCashAudits || [])].slice(0, 150);
    saveFullState(state);
    res.status(201).json({ ok: true, audit: auditRec, state });
  });
}
