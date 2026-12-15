import crypto from 'node:crypto';
import type express from 'express';
import { requireErpSetupPermission } from './serverErpRbacHelper.ts';
import type {
  ErpAttendanceLocation,
  ErpAttendanceRecord,
  ErpMarketingCampaign,
  ErpMarketingContentItem,
  ErpMarketingLead,
  ErpMarketingTradeProgram,
  ErpSuiteState,
} from '../../src/nexo-erp/types/erpTypes.ts';
import { createZeroErpSuiteState, hydrateMasterSetupState } from './serverErpMasterSetupRoutes.ts';

interface SessionLike {
  payload: {
    userId: string;
    username: string;
    role: 'manager' | 'staff';
    fullName: string;
    email: string;
    isSuperAdmin: boolean;
    activeRoleId?: string;
  };
}

export interface ErpMarketingAttendanceDeps {
  erpSuiteStateFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, data: unknown) => void;
  requireMemberSession: (req: express.Request, res: express.Response) => SessionLike | null;
  requireManagerSession: (req: express.Request, res: express.Response) => SessionLike | null;
}

const uid = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;

const clampStr = (val: unknown, max = 200): string =>
  String(val ?? '').trim().slice(0, max);

const clampNum = (val: unknown, min = 0, max = 1e14): number => {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
};

/**
 * Computes exact Haversine surface distance in meters between two WGS84 GPS coordinates.
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Generates a rotating HMAC-SHA256 QR token valid for a 10-minute rolling window
 * (plus 1 adjacent window tolerance so scans near boundary succeed smoothly).
 */
function signLocationQrToken(location: ErpAttendanceLocation, bucket?: number): string {
  const win = bucket ?? Math.floor(Date.now() / (10 * 60 * 1000));
  const sig = crypto
    .createHmac('sha256', location.qrSecret || location.id)
    .update(`${location.id}:${location.code}:${win}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
  return `ROAR-ATT|${location.code}|${win}|${sig}`;
}

function verifyLocationQrToken(
  locations: ErpAttendanceLocation[],
  rawToken: string
): ErpAttendanceLocation | null {
  const cleaned = String(rawToken || '').trim();
  if (!cleaned) return null;
  const parts = cleaned.split('|');
  if (parts.length !== 4 || parts[0] !== 'ROAR-ATT') return null;
  const [, locCode, winStr, sig] = parts;
  const loc = locations.find(
    (l) => l.active && l.allowQr && l.code.toUpperCase() === locCode.toUpperCase()
  );
  if (!loc) return null;
  const win = Number(winStr);
  if (!Number.isFinite(win)) return null;
  const currentWin = Math.floor(Date.now() / (10 * 60 * 1000));
  if (Math.abs(currentWin - win) > 2) return null; // allow up to 20-min window for printed/display QR refresh
  const expected = signLocationQrToken(loc, win).split('|')[3];
  try {
    const a = Buffer.from(sig.toUpperCase());
    const b = Buffer.from(expected.toUpperCase());
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return loc;
  } catch {
    return null;
  }
}

function computeLateMinutes(nowDate: Date, shiftStartHHMM: string): number {
  const m = String(shiftStartHHMM || '08:30').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return 0;
  const startH = Number(m[1]);
  const startM = Number(m[2]);
  const currentTotal = nowDate.getHours() * 60 + nowDate.getMinutes();
  const shiftTotal = startH * 60 + startM;
  return Math.max(0, currentTotal - shiftTotal);
}

export function registerErpMarketingAttendanceRoutes(
  app: express.Express,
  deps: ErpMarketingAttendanceDeps
): void {
  const readState = (): ErpSuiteState => {
    const fallback = createZeroErpSuiteState();
    const loaded = deps.readJsonFile<Partial<ErpSuiteState>>(deps.erpSuiteStateFile, fallback);
    return hydrateMasterSetupState({
      ...fallback,
      ...loaded,
      marketingCampaigns: Array.isArray(loaded.marketingCampaigns) ? loaded.marketingCampaigns : [],
      marketingTradePrograms: Array.isArray(loaded.marketingTradePrograms)
        ? loaded.marketingTradePrograms
        : [],
      marketingContents: Array.isArray(loaded.marketingContents) ? loaded.marketingContents : [],
      marketingLeads: Array.isArray(loaded.marketingLeads) ? loaded.marketingLeads : [],
      attendanceLocations: Array.isArray(loaded.attendanceLocations)
        ? loaded.attendanceLocations
        : [],
      attendanceRecords: Array.isArray(loaded.attendanceRecords) ? loaded.attendanceRecords : [],
    });
  };

  const saveState = (next: ErpSuiteState): ErpSuiteState => {
    next.stateVersion = (next.stateVersion || 1) + 1;
    deps.writeJsonFile(deps.erpSuiteStateFile, next);
    return next;
  };

  // ================= 1. MARKETING CAMPAIGNS =================
  app.post('/api/erp/marketing/campaigns', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const b = req.body ?? {};
    const name = clampStr(b.name, 160);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập Tên chiến dịch Marketing.' });
      return;
    }
    const state = readState();
    const now = new Date().toISOString();
    const list = [...(state.marketingCampaigns || [])];
    const id = clampStr(b.id, 60) || uid('cmp');
    const existingIdx = list.findIndex((x) => x.id === id);
    const validChannels: ErpMarketingCampaign['channel'][] = [
      'facebook_ads',
      'tiktok_ads',
      'google_ads',
      'shopee_ads',
      'zalo_oa',
      'offline_event',
      'multi_channel',
    ];
    const validObjectives: ErpMarketingCampaign['objective'][] = [
      'awareness',
      'leads',
      'conversions',
      'retention',
    ];
    const validStatuses: ErpMarketingCampaign['status'][] = [
      'draft',
      'active',
      'paused',
      'completed',
    ];

    const record: ErpMarketingCampaign = {
      id,
      code:
        clampStr(b.code, 32).toUpperCase() ||
        `MKT-${now.slice(2, 7).replace('-', '')}-${String(list.length + 1).padStart(3, '0')}`,
      name,
      channel: validChannels.includes(b.channel) ? b.channel : 'multi_channel',
      objective: validObjectives.includes(b.objective) ? b.objective : 'conversions',
      budgetVnd: Math.round(clampNum(b.budgetVnd, 0, 1e13)),
      spentVnd: Math.round(clampNum(b.spentVnd, 0, 1e13)),
      revenueAttributedVnd: Math.round(clampNum(b.revenueAttributedVnd, 0, 1e13)),
      leadsCount: Math.round(clampNum(b.leadsCount, 0, 1e8)),
      ordersCount: Math.round(clampNum(b.ordersCount, 0, 1e8)),
      ownerName: clampStr(b.ownerName, 100) || session.payload.fullName,
      ownerCode: clampStr(b.ownerCode, 40) || undefined,
      startDate: clampStr(b.startDate, 20) || now.slice(0, 10),
      endDate: clampStr(b.endDate, 20) || now.slice(0, 10),
      status: validStatuses.includes(b.status) ? b.status : 'active',
      utmCode: clampStr(b.utmCode, 80) || undefined,
      notes: clampStr(b.notes, 400) || undefined,
      createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : now,
    };

    if (existingIdx >= 0) list[existingIdx] = record;
    else list.unshift(record);
    state.marketingCampaigns = list;
    saveState(state);
    res.json({ ok: true, item: record, state });
  });

  app.delete('/api/erp/marketing/campaigns/:id', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const id = clampStr(req.params.id, 80);
    const state = readState();
    state.marketingCampaigns = (state.marketingCampaigns || []).filter((x) => x.id !== id);
    saveState(state);
    res.json({ ok: true, state });
  });

  // ================= 2. TRADE MARKETING, VOUCHER & POSM =================
  app.post('/api/erp/marketing/trade-programs', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const b = req.body ?? {};
    const name = clampStr(b.name, 160);
    if (!name) {
      res.status(400).json({ error: 'Vui lòng nhập Tên chương trình Trade Marketing / Voucher.' });
      return;
    }
    const state = readState();
    const now = new Date().toISOString();
    const list = [...(state.marketingTradePrograms || [])];
    const id = clampStr(b.id, 60) || uid('trd');
    const existingIdx = list.findIndex((x) => x.id === id);

    const validTypes: ErpMarketingTradeProgram['programType'][] = [
      'voucher',
      'discount_tier',
      'posm_display',
      'sampling',
      'rebate_npp',
      'combo_bundle',
    ];
    const validTargets: ErpMarketingTradeProgram['targetChannel'][] = [
      'gt',
      'mt',
      'horeca',
      'ecom',
      'retail_pos',
      'all',
    ];

    const record: ErpMarketingTradeProgram = {
      id,
      code:
        clampStr(b.code, 32).toUpperCase() ||
        `TRD-${now.slice(2, 7).replace('-', '')}-${String(list.length + 1).padStart(3, '0')}`,
      name,
      programType: validTypes.includes(b.programType) ? b.programType : 'voucher',
      targetChannel: validTargets.includes(b.targetChannel) ? b.targetChannel : 'all',
      voucherCode: clampStr(b.voucherCode, 40).toUpperCase() || undefined,
      discountPct: clampNum(b.discountPct, 0, 100),
      budgetVnd: Math.round(clampNum(b.budgetVnd, 0, 1e13)),
      usedVnd: Math.round(clampNum(b.usedVnd, 0, 1e13)),
      targetOutlets: Math.round(clampNum(b.targetOutlets, 0, 1e7)),
      achievedOutlets: Math.round(clampNum(b.achievedOutlets, 0, 1e7)),
      linkedSku: clampStr(b.linkedSku, 48).toUpperCase() || undefined,
      ownerName: clampStr(b.ownerName, 100) || session.payload.fullName,
      startDate: clampStr(b.startDate, 20) || now.slice(0, 10),
      endDate: clampStr(b.endDate, 20) || now.slice(0, 10),
      status: b.status === 'draft' || b.status === 'ended' ? b.status : 'active',
      notes: clampStr(b.notes, 400) || undefined,
      createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : now,
    };

    if (existingIdx >= 0) list[existingIdx] = record;
    else list.unshift(record);
    state.marketingTradePrograms = list;
    saveState(state);
    res.json({ ok: true, item: record, state });
  });

  app.delete('/api/erp/marketing/trade-programs/:id', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const id = clampStr(req.params.id, 80);
    const state = readState();
    state.marketingTradePrograms = (state.marketingTradePrograms || []).filter((x) => x.id !== id);
    saveState(state);
    res.json({ ok: true, state });
  });

  // ================= 3. CONTENT, BRAND & LIVESTREAM =================
  app.post('/api/erp/marketing/content', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const b = req.body ?? {};
    const title = clampStr(b.title, 180);
    if (!title) {
      res.status(400).json({ error: 'Vui lòng nhập Tiêu đề nội dung / Livestream.' });
      return;
    }
    const state = readState();
    const now = new Date().toISOString();
    const list = [...(state.marketingContents || [])];
    const id = clampStr(b.id, 60) || uid('cnt');
    const existingIdx = list.findIndex((x) => x.id === id);

    const validTypes: ErpMarketingContentItem['contentType'][] = [
      'short_video',
      'livestream',
      'seo_blog',
      'social_post',
      'brand_asset',
      'pr_release',
    ];
    const validPlatforms: ErpMarketingContentItem['platform'][] = [
      'tiktok',
      'facebook',
      'youtube',
      'website',
      'instagram',
      'zalo',
    ];
    const validStatuses: ErpMarketingContentItem['status'][] = [
      'brief',
      'producing',
      'review',
      'scheduled',
      'published',
    ];

    const record: ErpMarketingContentItem = {
      id,
      code:
        clampStr(b.code, 32).toUpperCase() ||
        `CNT-${String(list.length + 1).padStart(3, '0')}`,
      title,
      contentType: validTypes.includes(b.contentType) ? b.contentType : 'short_video',
      platform: validPlatforms.includes(b.platform) ? b.platform : 'tiktok',
      assigneeName: clampStr(b.assigneeName, 100) || session.payload.fullName,
      publishDate: clampStr(b.publishDate, 20) || now.slice(0, 10),
      viewsCount: Math.round(clampNum(b.viewsCount, 0, 1e10)),
      engagementCount: Math.round(clampNum(b.engagementCount, 0, 1e10)),
      status: validStatuses.includes(b.status) ? b.status : 'brief',
      briefUrl: clampStr(b.briefUrl, 240) || undefined,
      notes: clampStr(b.notes, 400) || undefined,
      createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : now,
    };

    if (existingIdx >= 0) list[existingIdx] = record;
    else list.unshift(record);
    state.marketingContents = list;
    saveState(state);
    res.json({ ok: true, item: record, state });
  });

  app.delete('/api/erp/marketing/content/:id', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const id = clampStr(req.params.id, 80);
    const state = readState();
    state.marketingContents = (state.marketingContents || []).filter((x) => x.id !== id);
    saveState(state);
    res.json({ ok: true, state });
  });

  // ================= 4. CRM LEADS, AFFILIATE & DROPSHIP PARTNERS =================
  app.post('/api/erp/marketing/leads', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const b = req.body ?? {};
    const fullName = clampStr(b.fullName, 140);
    if (!fullName) {
      res.status(400).json({ error: 'Vui lòng nhập Tên khách hàng / đối tác tiềm năng.' });
      return;
    }
    const state = readState();
    const now = new Date().toISOString();
    const list = [...(state.marketingLeads || [])];
    const id = clampStr(b.id, 60) || uid('lead');
    const existingIdx = list.findIndex((x) => x.id === id);

    const validTypes: ErpMarketingLead['leadType'][] = [
      'b2b_distributor',
      'horeca_cafe',
      'affiliate_ctv',
      'dropship_partner',
      'retail_vip',
    ];
    const validStages: ErpMarketingLead['stage'][] = [
      'new',
      'contacted',
      'sampling',
      'proposal',
      'won',
      'lost',
    ];

    const record: ErpMarketingLead = {
      id,
      code:
        clampStr(b.code, 32).toUpperCase() ||
        `CRM-${String(list.length + 1).padStart(4, '0')}`,
      fullName,
      phone: clampStr(b.phone, 30),
      email: clampStr(b.email, 120) || undefined,
      companyName: clampStr(b.companyName, 140) || undefined,
      leadType: validTypes.includes(b.leadType) ? b.leadType : 'b2b_distributor',
      sourceChannel: clampStr(b.sourceChannel, 80) || 'Facebook / Website',
      stage: validStages.includes(b.stage) ? b.stage : 'new',
      expectedValueVnd: Math.round(clampNum(b.expectedValueVnd, 0, 1e13)),
      ownerName: clampStr(b.ownerName, 100) || session.payload.fullName,
      notes: clampStr(b.notes, 400) || undefined,
      createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : now,
    };

    if (existingIdx >= 0) list[existingIdx] = record;
    else list.unshift(record);
    state.marketingLeads = list;
    saveState(state);
    res.json({ ok: true, item: record, state });
  });

  app.delete('/api/erp/marketing/leads/:id', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const id = clampStr(req.params.id, 80);
    const state = readState();
    state.marketingLeads = (state.marketingLeads || []).filter((x) => x.id !== id);
    saveState(state);
    res.json({ ok: true, state });
  });

  // ================= 5. QR CODE & GPS GEOFENCING WORKPLACE ATTENDANCE =================
  app.post('/api/erp/attendance/locations', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'edit_config'
    );
    if (!authz) return;
    const b = req.body ?? {};
    const name = clampStr(b.name, 140);
    const code = clampStr(b.code, 32).toUpperCase();
    const latitude = Number(b.latitude);
    const longitude = Number(b.longitude);
    if (!name || !code || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      res.status(400).json({ error: 'Vui lòng nhập Mã điểm, Tên nơi làm việc và Tọa độ GPS hợp lệ.' });
      return;
    }
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      res.status(400).json({ error: 'Tọa độ GPS (vĩ độ/kinh độ) nằm ngoài phạm vi hợp lệ.' });
      return;
    }

    const now = new Date().toISOString();
    const list = [...(state.attendanceLocations || [])];
    const requestedId = clampStr(b.id, 60);
    const id = requestedId || uid('loc');
    const byIdIdx = requestedId ? list.findIndex((l) => l.id === requestedId) : -1;
    const existingIdx =
      byIdIdx >= 0 ? byIdIdx : list.findIndex((l) => l.code.toUpperCase() === code);

    const loc: ErpAttendanceLocation = {
      id: existingIdx >= 0 ? list[existingIdx].id : id,
      code,
      name,
      address: clampStr(b.address, 240) || 'TP. Hồ Chí Minh',
      warehouseId: clampStr(b.warehouseId, 60) || undefined,
      latitude,
      longitude,
      radiusMeters: Math.round(clampNum(b.radiusMeters ?? 150, 20, 5000)),
      shiftStartTime: clampStr(b.shiftStartTime, 10) || '08:30',
      shiftEndTime: clampStr(b.shiftEndTime, 10) || '17:30',
      allowQr: b.allowQr !== false,
      allowGps: b.allowGps !== false,
      qrSecret:
        existingIdx >= 0
          ? list[existingIdx].qrSecret
          : crypto.randomBytes(16).toString('hex'),
      active: b.active !== false,
      createdAt: existingIdx >= 0 ? list[existingIdx].createdAt : now,
    };

    if (existingIdx >= 0) list[existingIdx] = loc;
    else list.unshift(loc);
    state.attendanceLocations = list;
    saveState(state);

    res.json({
      ok: true,
      location: loc,
      qrToken: signLocationQrToken(loc),
      state,
    });
  });

  app.delete('/api/erp/attendance/locations/:id', (req, res) => {
    const state = readState();
    const authz = requireErpSetupPermission(
      req,
      res,
      deps.requireMemberSession,
      state,
      'delete_config'
    );
    if (!authz) return;
    const id = clampStr(req.params.id, 80);
    state.attendanceLocations = (state.attendanceLocations || []).filter((l) => l.id !== id);
    saveState(state);
    res.json({ ok: true, state });
  });

  app.get('/api/erp/attendance/locations/:id/qr-token', (req, res) => {
    if (!deps.requireMemberSession(req, res)) return;
    const id = clampStr(req.params.id, 80);
    const state = readState();
    const loc = (state.attendanceLocations || []).find((l) => l.id === id);
    if (!loc) {
      res.status(404).json({ error: 'Không tìm thấy địa điểm chấm công.' });
      return;
    }
    const token = signLocationQrToken(loc);
    const expiresAt = (Math.floor(Date.now() / (10 * 60 * 1000)) + 1) * 10 * 60 * 1000;
    res.json({
      ok: true,
      locationId: loc.id,
      locationCode: loc.code,
      locationName: loc.name,
      qrToken: token,
      expiresAt: new Date(expiresAt).toISOString(),
    });
  });

  app.post('/api/erp/attendance/check', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const b = req.body ?? {};
    const method: 'qr' | 'gps' = b.method === 'qr' ? 'qr' : 'gps';
    const action: 'check_in' | 'check_out' = b.action === 'check_out' ? 'check_out' : 'check_in';
    const state = readState();
    const locations = (state.attendanceLocations || []).filter((l) => l.active);

    if (locations.length === 0) {
      res.status(400).json({
        error: 'Chưa có Địa điểm làm việc nào được cấu hình GPS/QR. Vui lòng tạo địa điểm trước.',
      });
      return;
    }

    let matchedLocation: ErpAttendanceLocation | null = null;
    let distanceMeters: number | undefined;
    let withinGeofence = true;
    const lat = Number(b.latitude);
    const lng = Number(b.longitude);
    const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
    const gpsAccuracyMeters = Number.isFinite(Number(b.accuracy))
      ? Math.round(Number(b.accuracy))
      : undefined;

    if (method === 'qr') {
      matchedLocation = verifyLocationQrToken(locations, String(b.qrToken || ''));
      if (!matchedLocation) {
        res.status(400).json({
          error: 'Mã QR chấm công không hợp lệ hoặc đã hết hạn. Vui lòng quét lại mã QR mới nhất tại nơi làm việc.',
        });
        return;
      }
      if (hasCoords) {
        distanceMeters = haversineDistanceMeters(
          lat,
          lng,
          matchedLocation.latitude,
          matchedLocation.longitude
        );
      }
    } else {
      if (!hasCoords) {
        res.status(400).json({
          error: 'Không đọc được tọa độ GPS từ thiết bị. Vui lòng cấp quyền vị trí (Location) cho trình duyệt.',
        });
        return;
      }
      const gpsLocations = locations.filter((l) => l.allowGps);
      const requestedId = clampStr(b.locationId, 60);
      const candidates = requestedId
        ? gpsLocations.filter((l) => l.id === requestedId)
        : gpsLocations;
      if (candidates.length === 0) {
        res.status(400).json({ error: 'Địa điểm được chọn không hỗ trợ chấm công GPS.' });
        return;
      }

      let bestLoc = candidates[0];
      let bestDist = haversineDistanceMeters(lat, lng, bestLoc.latitude, bestLoc.longitude);
      for (const loc of candidates.slice(1)) {
        const d = haversineDistanceMeters(lat, lng, loc.latitude, loc.longitude);
        if (d < bestDist) {
          bestDist = d;
          bestLoc = loc;
        }
      }
      matchedLocation = bestLoc;
      distanceMeters = bestDist;
      withinGeofence = bestDist <= bestLoc.radiusMeters;
      if (!withinGeofence && !b.allowOutsideLog) {
        res.status(400).json({
          error: `Bạn đang cách ${bestLoc.name} khoảng ${bestDist}m (vượt quá bán kính cho phép ${bestLoc.radiusMeters}m).`,
          distanceMeters: bestDist,
          radiusMeters: bestLoc.radiusMeters,
          nearestLocationName: bestLoc.name,
        });
        return;
      }
    }

    const nowDate = new Date();
    const nowIso = nowDate.toISOString();
    const today = nowIso.slice(0, 10);
    const employeeCode =
      clampStr(b.employeeCode, 40) ||
      session.payload.activeRoleId?.toUpperCase() ||
      session.payload.username.toUpperCase();
    const employeeName = clampStr(b.employeeName, 120) || session.payload.fullName;
    const departmentName = clampStr(b.departmentName, 100) || 'Toàn công ty';
    const jobTitle = clampStr(b.jobTitle, 100) || undefined;

    const records = [...(state.attendanceRecords || [])];
    const openIdx = records.findIndex(
      (r) =>
        r.date === today &&
        (r.employeeCode.toLowerCase() === employeeCode.toLowerCase() ||
          r.employeeName.toLowerCase() === employeeName.toLowerCase()) &&
        !r.checkOutAt
    );

    if (action === 'check_out') {
      if (openIdx < 0) {
        res.status(400).json({ error: 'Bạn chưa chấm công Vào ca hôm nay nên chưa thể Ra ca.' });
        return;
      }
      const prev = records[openIdx];
      const diffMs = Math.max(0, nowDate.getTime() - new Date(prev.checkInAt).getTime());
      const workedHours = Math.round((diffMs / 3_600_000) * 100) / 100;
      const updated: ErpAttendanceRecord = {
        ...prev,
        checkOutAt: nowIso,
        checkOutLat: hasCoords ? lat : undefined,
        checkOutLng: hasCoords ? lng : undefined,
        workedHours,
        status: 'checked_out',
        note: clampStr(b.note, 240) || prev.note,
      };
      records[openIdx] = updated;
      state.attendanceRecords = records;
      saveState(state);
      res.json({ ok: true, record: updated, state });
      return;
    }

    if (openIdx >= 0) {
      res.status(400).json({
        error: `Bạn đã chấm công Vào ca lúc ${new Date(records[openIdx].checkInAt).toLocaleTimeString('vi-VN')} hôm nay. Vui lòng chọn Ra ca khi kết thúc ca làm.`,
      });
      return;
    }

    const lateMinutes = computeLateMinutes(nowDate, matchedLocation.shiftStartTime);
    const newRecord: ErpAttendanceRecord = {
      id: uid('att'),
      date: today,
      employeeCode,
      employeeName,
      departmentName,
      jobTitle,
      locationId: matchedLocation.id,
      locationName: matchedLocation.name,
      method,
      checkInAt: nowIso,
      checkInLat: hasCoords ? lat : undefined,
      checkInLng: hasCoords ? lng : undefined,
      distanceMeters,
      gpsAccuracyMeters,
      withinGeofence,
      lateMinutes,
      workedHours: 0,
      status: !withinGeofence ? 'outside_radius' : lateMinutes > 0 ? 'late' : 'on_time',
      note: clampStr(b.note, 240) || undefined,
      createdAt: nowIso,
    };

    records.unshift(newRecord);
    state.attendanceRecords = records;
    saveState(state);
    res.json({ ok: true, record: newRecord, state });
  });
}
