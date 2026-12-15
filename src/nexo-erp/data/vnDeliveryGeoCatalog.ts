/**
 * 100% Free Vietnam Geo Hub Catalog + Haversine Road-Factor Distance Engine +
 * Nearest-Neighbor + 2-Opt TSP Route Optimizer (zero external billing / works offline).
 */

export interface GeoHubPoint {
  id: string;
  name: string;
  city: string;
  region: 'south' | 'central' | 'north';
  lat: number;
  lng: number;
  aliases: string[];
}

export type DeliveryVehicleType = 'motorbike' | 'van_1_5t' | 'truck_3_5t' | 'cold_truck';

export interface VehicleCostProfile {
  id: DeliveryVehicleType;
  label: string;
  avgSpeedKmh: number;
  fuelCostPerKmVnd: number;
  baseTripFeeVnd: number;
  maxPayloadKg: number;
}

export const DELIVERY_VEHICLE_PROFILES: Record<DeliveryVehicleType, VehicleCostProfile> = {
  motorbike: {
    id: 'motorbike',
    label: 'Xe máy giao nhanh (≤ 60kg)',
    avgSpeedKmh: 28,
    fuelCostPerKmVnd: 1_200,
    baseTripFeeVnd: 15_000,
    maxPayloadKg: 60,
  },
  van_1_5t: {
    id: 'van_1_5t',
    label: 'Xe tải nhẹ / Van 1.5 Tấn',
    avgSpeedKmh: 34,
    fuelCostPerKmVnd: 4_800,
    baseTripFeeVnd: 80_000,
    maxPayloadKg: 1_500,
  },
  truck_3_5t: {
    id: 'truck_3_5t',
    label: 'Xe tải thùng 3.5 Tấn (GT/MT)',
    avgSpeedKmh: 40,
    fuelCostPerKmVnd: 7_500,
    baseTripFeeVnd: 150_000,
    maxPayloadKg: 3_500,
  },
  cold_truck: {
    id: 'cold_truck',
    label: 'Xe đông lạnh F&B / FMCG',
    avgSpeedKmh: 36,
    fuelCostPerKmVnd: 9_200,
    baseTripFeeVnd: 200_000,
    maxPayloadKg: 2_500,
  },
};

export const VN_DELIVERY_GEO_HUBS: GeoHubPoint[] = [
  // TP.HCM & Vùng ven
  { id: 'hub_hcm_q1', name: 'Quận 1 — Trung tâm TP.HCM', city: 'TP.HCM', region: 'south', lat: 10.7769, lng: 106.7009, aliases: ['quan 1', 'q1', 'q.1', 'ben nghe', 'nguyen hue', 'le loi', 'trung tam hcm'] },
  { id: 'hub_hcm_q3', name: 'Quận 3 — TP.HCM', city: 'TP.HCM', region: 'south', lat: 10.7844, lng: 106.6844, aliases: ['quan 3', 'q3', 'q.3', 'vo van tan', 'nam ky khoi nghia'] },
  { id: 'hub_hcm_q5', name: 'Quận 5 — Chợ Lớn', city: 'TP.HCM', region: 'south', lat: 10.754, lng: 106.6634, aliases: ['quan 5', 'q5', 'q.5', 'cho lon', 'tran hung dao', 'an dong'] },
  { id: 'hub_hcm_q7', name: 'Quận 7 — Phú Mỹ Hưng', city: 'TP.HCM', region: 'south', lat: 10.734, lng: 106.7218, aliases: ['quan 7', 'q7', 'q.7', 'phu my hung', 'nguyen van linh', 'tan phong'] },
  { id: 'hub_hcm_q10', name: 'Quận 10 — TP.HCM', city: 'TP.HCM', region: 'south', lat: 10.7745, lng: 106.6679, aliases: ['quan 10', 'q10', 'q.10', 'su van hanh', 'ba thang hai'] },
  { id: 'hub_hcm_q12', name: 'Quận 12 — Kho Bắc HCM', city: 'TP.HCM', region: 'south', lat: 10.8671, lng: 106.6413, aliases: ['quan 12', 'q12', 'q.12', 'an suong', 'quoc lo 1a'] },
  { id: 'hub_hcm_bt', name: 'Quận Bình Thạnh — TP.HCM', city: 'TP.HCM', region: 'south', lat: 10.8106, lng: 106.7091, aliases: ['binh thanh', 'landmark', 'dien bien phu', 'xo viet nghe tinh'] },
  { id: 'hub_hcm_tb', name: 'Quận Tân Bình — Sân bay TSN', city: 'TP.HCM', region: 'south', lat: 10.8015, lng: 106.6526, aliases: ['tan binh', 'cong hoa', 'truong chinh', 'san bay'] },
  { id: 'hub_hcm_tp', name: 'Quận Tân Phú — Kho Tây HCM', city: 'TP.HCM', region: 'south', lat: 10.7901, lng: 106.6282, aliases: ['tan phu', 'aeon tan phu', 'luy ban bich'] },
  { id: 'hub_hcm_gv', name: 'Quận Gò Vấp — TP.HCM', city: 'TP.HCM', region: 'south', lat: 10.8387, lng: 106.6653, aliases: ['go vap', 'phan van tri', 'quang trung'] },
  { id: 'hub_hcm_pn', name: 'Quận Phú Nhuận — TP.HCM', city: 'TP.HCM', region: 'south', lat: 10.7992, lng: 106.6803, aliases: ['phu nhuan', 'phan xich long', 'hoang van thu'] },
  { id: 'hub_hcm_td', name: 'TP. Thủ Đức — Kho Tổng Miền Nam', city: 'TP.HCM', region: 'south', lat: 10.8494, lng: 106.7537, aliases: ['thu duc', 'quan 2', 'q2', 'thao dien', 'quan 9', 'q9', 'kho tong', 'kho mien nam', 'kho hcm', 'cat lai'] },
  { id: 'hub_hcm_btan', name: 'Quận Bình Tân — KCN Tân Tạo', city: 'TP.HCM', region: 'south', lat: 10.7652, lng: 106.6038, aliases: ['binh tan', 'tan tao', 'ten lua', 'kinh duong vuong'] },
  { id: 'hub_hcm_bc', name: 'Huyện Bình Chánh — Kho Nam Sài Gòn', city: 'TP.HCM', region: 'south', lat: 10.72, lng: 106.567, aliases: ['binh chanh', 'le minh xuan', 'vinh loc'] },
  // Vệ tinh phía Nam & ĐBSCL
  { id: 'hub_bd_vsip', name: 'Bình Dương — Thuận An / VSIP 1', city: 'Bình Dương', region: 'south', lat: 10.9167, lng: 106.7167, aliases: ['binh duong', 'thuan an', 'di an', 'vsip', 'thu dau mot', 'song than'] },
  { id: 'hub_dn_bh', name: 'Đồng Nai — TP. Biên Hòa / Amata', city: 'Đồng Nai', region: 'south', lat: 10.9574, lng: 106.8427, aliases: ['dong nai', 'bien hoa', 'amata', 'long thanh', 'nhon trach'] },
  { id: 'hub_la_ta', name: 'Long An — Bến Lức / Tân An', city: 'Long An', region: 'south', lat: 10.6333, lng: 106.4833, aliases: ['long an', 'ben luc', 'tan an', 'duc hoa'] },
  { id: 'hub_vt', name: 'Bà Rịa — Vũng Tàu', city: 'Vũng Tàu', region: 'south', lat: 10.346, lng: 107.0843, aliases: ['vung tau', 'ba ria', 'phu my'] },
  { id: 'hub_ct', name: 'TP. Cần Thơ — Chi nhánh Miền Tây', city: 'Cần Thơ', region: 'south', lat: 10.0452, lng: 105.7469, aliases: ['can tho', 'ninh kieu', 'mien tay', 'cai rang'] },
  { id: 'hub_tg', name: 'Tiền Giang — Mỹ Tho', city: 'Tiền Giang', region: 'south', lat: 10.36, lng: 106.36, aliases: ['tien giang', 'my tho'] },
  { id: 'hub_ag', name: 'An Giang — Long Xuyên', city: 'An Giang', region: 'south', lat: 10.3864, lng: 105.4352, aliases: ['an giang', 'long xuyen'] },
  // Miền Trung
  { id: 'hub_dng', name: 'TP. Đà Nẵng — Kho Tổng Miền Trung', city: 'Đà Nẵng', region: 'central', lat: 16.0544, lng: 108.2022, aliases: ['da nang', 'hai chau', 'son tra', 'lien chieu', 'kho mien trung'] },
  { id: 'hub_hue', name: 'TP. Huế — Thừa Thiên Huế', city: 'Huế', region: 'central', lat: 16.4637, lng: 107.5909, aliases: ['hue', 'thua thien hue'] },
  { id: 'hub_nt', name: 'TP. Nha Trang — Khánh Hòa', city: 'Khánh Hòa', region: 'central', lat: 12.2388, lng: 109.1967, aliases: ['nha trang', 'khanh hoa'] },
  { id: 'hub_qn', name: 'TP. Quy Nhơn — Bình Định', city: 'Bình Định', region: 'central', lat: 13.7829, lng: 109.2197, aliases: ['quy nhon', 'binh dinh'] },
  { id: 'hub_dl', name: 'TP. Đà Lạt — Lâm Đồng', city: 'Lâm Đồng', region: 'central', lat: 11.9404, lng: 108.4583, aliases: ['da lat', 'lam dong', 'bao loc'] },
  { id: 'hub_bmt', name: 'Buôn Ma Thuột — Đắk Lắk', city: 'Đắk Lắk', region: 'central', lat: 12.6667, lng: 108.05, aliases: ['buon ma thuot', 'dak lak', 'tay nguyen'] },
  // Miền Bắc
  { id: 'hub_hn_hk', name: 'Hà Nội — Quận Hoàn Kiếm / Trung tâm', city: 'Hà Nội', region: 'north', lat: 21.0285, lng: 105.8542, aliases: ['hoan kiem', 'ha noi', 'hanoi', 'ba dinh', 'dong da', 'hai ba trung'] },
  { id: 'hub_hn_cg', name: 'Hà Nội — Quận Cầu Giấy / Mỹ Đình', city: 'Hà Nội', region: 'north', lat: 21.0333, lng: 105.7833, aliases: ['cau giay', 'my dinh', 'nam tu liem', 'thanh xuan'] },
  { id: 'hub_hn_lb', name: 'Hà Nội — Long Biên / Kho Tổng Miền Bắc', city: 'Hà Nội', region: 'north', lat: 21.0455, lng: 105.8942, aliases: ['long bien', 'gia lam', 'kho mien bac', 'kho ha noi', 'dong anh'] },
  { id: 'hub_hn_hd', name: 'Hà Nội — Quận Hà Đông / Hoàng Mai', city: 'Hà Nội', region: 'north', lat: 20.9714, lng: 105.7788, aliases: ['ha dong', 'hoang mai', 'thanh tri'] },
  { id: 'hub_bn', name: 'Bắc Ninh — KCN Yên Phong / Từ Sơn', city: 'Bắc Ninh', region: 'north', lat: 21.1861, lng: 106.0763, aliases: ['bac ninh', 'tu son', 'yen phong'] },
  { id: 'hub_hp', name: 'TP. Hải Phòng — Cảng Đình Vũ', city: 'Hải Phòng', region: 'north', lat: 20.8449, lng: 106.6881, aliases: ['hai phong', 'dinh vu', 'le chan'] },
  { id: 'hub_qninh', name: 'Quảng Ninh — Hạ Long', city: 'Quảng Ninh', region: 'north', lat: 20.9599, lng: 107.0425, aliases: ['quang ninh', 'ha long'] },
];

export function stripVnDiacritics(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function resolveVnGeoPoint(addressOrHubId?: string, fallbackLat?: number, fallbackLng?: number): GeoHubPoint {
  if (typeof fallbackLat === 'number' && typeof fallbackLng === 'number' && Number.isFinite(fallbackLat) && Number.isFinite(fallbackLng) && Math.abs(fallbackLat) > 0.1) {
    return {
      id: 'custom_gps',
      name: addressOrHubId || `${fallbackLat.toFixed(4)}, ${fallbackLng.toFixed(4)}`,
      city: 'Tọa độ GPS',
      region: fallbackLat > 18 ? 'north' : fallbackLat > 12 ? 'central' : 'south',
      lat: fallbackLat,
      lng: fallbackLng,
      aliases: [],
    };
  }
  const byId = VN_DELIVERY_GEO_HUBS.find((h) => h.id === addressOrHubId);
  if (byId) return byId;

  const norm = stripVnDiacritics(addressOrHubId || '');
  if (norm) {
    for (const h of VN_DELIVERY_GEO_HUBS) {
      if (norm.includes(stripVnDiacritics(h.name)) || h.aliases.some((a) => norm.includes(a))) {
        return h;
      }
    }
    // Deterministic slight offset inside HCM metro if unknown address text
    let hash = 0;
    for (let i = 0; i < norm.length; i++) hash = (hash * 31 + norm.charCodeAt(i)) % 997;
    const latOffset = ((hash % 40) - 20) * 0.0022;
    const lngOffset = (((hash >> 3) % 40) - 20) * 0.0022;
    return {
      id: `addr_${hash}`,
      name: addressOrHubId || 'Điểm giao TP.HCM',
      city: 'TP.HCM',
      region: 'south',
      lat: Number((10.785 + latOffset).toFixed(5)),
      lng: Number((106.695 + lngOffset).toFixed(5)),
      aliases: [],
    };
  }
  return VN_DELIVERY_GEO_HUBS[0];
}

/**
 * Haversine Great-Circle distance (km) multiplied by Vietnam real-road detour factor
 * (1.28 for urban intra-city < 25km, 1.18 for inter-province highway).
 */
export function computeRoadDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const straightKm = 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  if (straightKm < 0.05) return 0.5;
  const roadFactor = straightKm <= 25 ? 1.28 : 1.18;
  return Number((straightKm * roadFactor).toFixed(2));
}

export interface RouteStopInput {
  id: string;
  label: string;
  address: string;
  lat?: number;
  lng?: number;
  codAmountVnd?: number;
  orderCode?: string;
}

export interface OptimizedRouteLeg {
  sequence: number;
  stopId: string;
  label: string;
  address: string;
  lat: number;
  lng: number;
  legDistanceKm: number;
  cumulativeDistanceKm: number;
  legDurationMin: number;
  cumulativeDurationMin: number;
  codAmountVnd: number;
  orderCode?: string;
}

export interface RouteOptimizationResult {
  origin: { name: string; lat: number; lng: number };
  vehicleType: DeliveryVehicleType;
  optimized: boolean;
  engineLabel: string;
  legs: OptimizedRouteLeg[];
  totalDistanceKm: number;
  savedDistanceKm: number;
  totalDurationMin: number;
  estimatedFuelCostVnd: number;
  totalCodVnd: number;
}

/**
 * Nearest-Neighbor + 2-Opt Route Optimizer (100% Free, runs in <1ms).
 */
export function optimizeDeliveryRouteFree(
  originInput: { name: string; lat: number; lng: number },
  stopsInput: RouteStopInput[],
  vehicleType: DeliveryVehicleType = 'van_1_5t',
  shouldOptimize = true
): RouteOptimizationResult {
  const profile = DELIVERY_VEHICLE_PROFILES[vehicleType] || DELIVERY_VEHICLE_PROFILES.van_1_5t;
  const resolved = stopsInput.map((s) => {
    const pt = resolveVnGeoPoint(s.address || s.label, s.lat, s.lng);
    return {
      ...s,
      lat: typeof s.lat === 'number' && Number.isFinite(s.lat) ? s.lat : pt.lat,
      lng: typeof s.lng === 'number' && Number.isFinite(s.lng) ? s.lng : pt.lng,
      codAmountVnd: Math.max(0, Number(s.codAmountVnd || 0)),
    };
  });

  const calcTotalKm = (arr: typeof resolved) => {
    let sum = 0;
    let prev = { lat: originInput.lat, lng: originInput.lng };
    for (const s of arr) {
      sum += computeRoadDistanceKm(prev, s);
      prev = s;
    }
    return Number(sum.toFixed(2));
  };

  const originalDistanceKm = calcTotalKm(resolved);
  let ordered = [...resolved];

  if (shouldOptimize && ordered.length > 1) {
    // Phase 1: Nearest-Neighbor greedy from origin
    const remaining = [...ordered];
    const greedy: typeof resolved = [];
    let current = { lat: originInput.lat, lng: originInput.lng };
    while (remaining.length > 0) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = computeRoadDistanceKm(current, remaining[i]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      const next = remaining.splice(bestIdx, 1)[0];
      greedy.push(next);
      current = next;
    }
    ordered = greedy;

    // Phase 2: 2-Opt local search improvement
    let improved = true;
    let guard = 0;
    while (improved && guard < 40) {
      improved = false;
      guard++;
      for (let i = 0; i < ordered.length - 1; i++) {
        for (let k = i + 1; k < ordered.length; k++) {
          const candidate = [
            ...ordered.slice(0, i),
            ...ordered.slice(i, k + 1).reverse(),
            ...ordered.slice(k + 1),
          ];
          if (calcTotalKm(candidate) + 0.05 < calcTotalKm(ordered)) {
            ordered = candidate;
            improved = true;
          }
        }
      }
    }
  }

  let cumKm = 0;
  let cumMin = 0;
  let prev = { lat: originInput.lat, lng: originInput.lng };
  const legs: OptimizedRouteLeg[] = ordered.map((s, idx) => {
    const legKm = computeRoadDistanceKm(prev, s);
    const travelMin = Math.max(4, Math.round((legKm / profile.avgSpeedKmh) * 60));
    const serviceMin = 10; // avg unloading + POD sign-off time
    cumKm = Number((cumKm + legKm).toFixed(2));
    cumMin += travelMin + serviceMin;
    prev = s;
    return {
      sequence: idx + 1,
      stopId: s.id,
      label: s.label,
      address: s.address,
      lat: s.lat,
      lng: s.lng,
      legDistanceKm: legKm,
      cumulativeDistanceKm: cumKm,
      legDurationMin: travelMin + serviceMin,
      cumulativeDurationMin: cumMin,
      codAmountVnd: s.codAmountVnd,
      orderCode: s.orderCode,
    };
  });

  const totalDistanceKm = cumKm;
  const savedDistanceKm = Number(Math.max(0, originalDistanceKm - totalDistanceKm).toFixed(2));
  const estimatedFuelCostVnd = Math.round(
    profile.baseTripFeeVnd + totalDistanceKm * profile.fuelCostPerKmVnd
  );
  const totalCodVnd = legs.reduce((s, l) => s + l.codAmountVnd, 0);

  return {
    origin: originInput,
    vehicleType,
    optimized: shouldOptimize,
    engineLabel: 'NEXO Free Road-Factor + 2-Opt TSP (0 đ phí API)',
    legs,
    totalDistanceKm,
    savedDistanceKm,
    totalDurationMin: cumMin,
    estimatedFuelCostVnd,
    totalCodVnd,
  };
}
