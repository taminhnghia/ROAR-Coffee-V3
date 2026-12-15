import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Check,
  Clock,
  Coffee,
  Compass,
  Copy,
  CreditCard,
  ExternalLink,
  Flame,
  MapPin,
  Navigation,
  Percent,
  Phone,
  Search,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

type StoreKind = 'flagship' | 'tasting_bar' | 'farm_lab' | 'partner_cafe';

interface RoarStoreLocation {
  id: string;
  code: string;
  kind: StoreKind;
  city: 'hcm' | 'hanoi' | 'dalat' | 'daklak' | 'danang';
  cityLabelVi: string;
  cityLabelEn: string;
  nameVi: string;
  nameEn: string;
  addressVi: string;
  addressEn: string;
  districtVi: string;
  phone: string;
  openHour: number;
  closeHour: number;
  hoursLabel: string;
  lat: number;
  lng: number;
  acceptsNeighborPass: boolean;
  hasSaturdayCupping: boolean;
  hasFreshRoast: boolean;
  hasPickup: boolean;
  signatureVi: string;
  signatureEn: string;
}

const ROAR_STORES: RoarStoreLocation[] = [
  {
    id: 'roar-q1-flagship',
    code: 'ROAR-SG01',
    kind: 'flagship',
    city: 'hcm',
    cityLabelVi: 'TP. Hồ Chí Minh',
    cityLabelEn: 'Ho Chi Minh City',
    nameVi: 'ROAR COFFEE® Flagship Roastery & Tasting Room — Quận 1',
    nameEn: 'ROAR COFFEE® Flagship Roastery & Tasting Room — District 1',
    addressVi: '42 Lý Tự Trọng, P. Bến Nghé, Quận 1, TP. HCM',
    addressEn: '42 Ly Tu Trong St, Ben Nghe Ward, District 1, HCMC',
    districtVi: 'Quận 1',
    phone: '0901 888 101',
    openHour: 7,
    closeHour: 22,
    hoursLabel: '07:00 – 22:00',
    lat: 10.7779,
    lng: 106.7019,
    acceptsNeighborPass: true,
    hasSaturdayCupping: true,
    hasFreshRoast: true,
    hasPickup: true,
    signatureVi: 'Quầy Phin Thủ Công, Espresso Bar, Cupping Thứ 7 hàng tuần & Quét Thẻ Hàng Xóm -12%',
    signatureEn: 'Artisanal Phin Bar, Espresso Lab, Saturday Cuppings & -12% Neighbor Pass Check-in',
  },
  {
    id: 'roar-thaodien-bar',
    code: 'ROAR-SG02',
    kind: 'tasting_bar',
    city: 'hcm',
    cityLabelVi: 'TP. Hồ Chí Minh',
    cityLabelEn: 'Ho Chi Minh City',
    nameVi: 'ROAR Barista Lab & Neighbor Hub — Thảo Điền',
    nameEn: 'ROAR Barista Lab & Neighbor Hub — Thao Dien',
    addressVi: '28 Xuân Thủy, P. Thảo Điền, TP. Thủ Đức, TP. HCM',
    addressEn: '28 Xuan Thuy St, Thao Dien, Thu Duc City, HCMC',
    districtVi: 'TP. Thủ Đức',
    phone: '0901 888 102',
    openHour: 7,
    closeHour: 21,
    hoursLabel: '07:00 – 21:30',
    lat: 10.8041,
    lng: 106.7336,
    acceptsNeighborPass: true,
    hasSaturdayCupping: true,
    hasFreshRoast: true,
    hasPickup: true,
    signatureVi: 'Pour-Over Cầu Đất, giao nóng 0₫ ship cho cư dân Thảo Điền & Thẻ Hàng Xóm ROAR',
    signatureEn: 'Cau Dat Pour-Over, 0 VND local delivery for Thao Dien & Neighbor Pass holders',
  },
  {
    id: 'roar-pmh-bar',
    code: 'ROAR-SG03',
    kind: 'tasting_bar',
    city: 'hcm',
    cityLabelVi: 'TP. Hồ Chí Minh',
    cityLabelEn: 'Ho Chi Minh City',
    nameVi: 'ROAR Lounge & Office Express — Phú Mỹ Hưng',
    nameEn: 'ROAR Lounge & Office Express — Phu My Hung',
    addressVi: '105 Nguyễn Đức Cảnh, P. Tân Phong, Quận 7, TP. HCM',
    addressEn: '105 Nguyen Duc Canh St, Tan Phong, District 7, HCMC',
    districtVi: 'Quận 7',
    phone: '0901 888 103',
    openHour: 7,
    closeHour: 21,
    hoursLabel: '07:00 – 21:00',
    lat: 10.7254,
    lng: 106.7096,
    acceptsNeighborPass: true,
    hasSaturdayCupping: false,
    hasFreshRoast: false,
    hasPickup: true,
    signatureVi: 'Điểm nhận đơn Click & Collect 15 phút, ưu đãi văn phòng & cư dân Nam Sài Gòn',
    signatureEn: '15-min Click & Collect counter, office & South Saigon resident privileges',
  },
  {
    id: 'roar-hn-hoankiem',
    code: 'ROAR-HN01',
    kind: 'flagship',
    city: 'hanoi',
    cityLabelVi: 'Hà Nội',
    cityLabelEn: 'Hanoi',
    nameVi: 'ROAR COFFEE® Heritage House — Hoàn Kiếm',
    nameEn: 'ROAR COFFEE® Heritage House — Hoan Kiem',
    addressVi: '18 Lý Thường Kiệt, Q. Hoàn Kiếm, Hà Nội',
    addressEn: '18 Ly Thuong Kiet St, Hoan Kiem District, Hanoi',
    districtVi: 'Hoàn Kiếm',
    phone: '0901 888 201',
    openHour: 7,
    closeHour: 22,
    hoursLabel: '07:00 – 22:00',
    lat: 21.0235,
    lng: 105.8532,
    acceptsNeighborPass: true,
    hasSaturdayCupping: true,
    hasFreshRoast: true,
    hasPickup: true,
    signatureVi: 'Không gian Di Sản Phin & Cà Phê Trứng Kem Muối, Cupping Thứ 7 & Showroom Quà Tặng',
    signatureEn: 'Heritage Phin & Salted Cream Coffee room, Saturday Cupping & Gift Showroom',
  },
  {
    id: 'roar-hn-tayho',
    code: 'ROAR-HN02',
    kind: 'partner_cafe',
    city: 'hanoi',
    cityLabelVi: 'Hà Nội',
    cityLabelEn: 'Hanoi',
    nameVi: 'ROAR Partner Café — Xuân Diệu, Tây Hồ',
    nameEn: 'ROAR Partner Café — Xuan Dieu, Tay Ho',
    addressVi: '64 Xuân Diệu, P. Quảng An, Q. Tây Hồ, Hà Nội',
    addressEn: '64 Xuan Dieu St, Quang An, Tay Ho District, Hanoi',
    districtVi: 'Tây Hồ',
    phone: '0901 888 202',
    openHour: 7,
    closeHour: 21,
    hoursLabel: '07:30 – 21:30',
    lat: 21.0642,
    lng: 105.8245,
    acceptsNeighborPass: true,
    hasSaturdayCupping: false,
    hasFreshRoast: false,
    hasPickup: true,
    signatureVi: 'Quán đối tác dùng 100% hạt ROAR Espresso Gold & Arabica Cầu Đất, chấp nhận Thẻ ROAR',
    signatureEn: 'Partner café serving 100% ROAR Espresso Gold & Cau Dat Arabica, accepts ROAR Cards',
  },
  {
    id: 'roar-dalat-farm',
    code: 'ROAR-DL01',
    kind: 'farm_lab',
    city: 'dalat',
    cityLabelVi: 'Đà Lạt · Lâm Đồng',
    cityLabelEn: 'Da Lat · Lam Dong',
    nameVi: 'ROAR Cầu Đất Origin Lab 1.500m',
    nameEn: 'ROAR Cau Dat Origin Lab 1,500m',
    addressVi: 'Thôn Trường Thọ, Xã Trạm Hành, TP. Đà Lạt, Lâm Đồng',
    addressEn: 'Truong Tho Hamlet, Tram Hanh, Da Lat City, Lam Dong',
    districtVi: 'Cầu Đất',
    phone: '0901 888 301',
    openHour: 8,
    closeHour: 17,
    hoursLabel: '08:00 – 17:00',
    lat: 11.8396,
    lng: 108.5542,
    acceptsNeighborPass: true,
    hasSaturdayCupping: true,
    hasFreshRoast: true,
    hasPickup: true,
    signatureVi: 'Điểm đón tour Nông Trại ROAR, nhà kính sơ chế Washed CBU & Cupping giữa đồi sương',
    signatureEn: 'ROAR Farm Tour hub, greenhouse CBU washed station & highland misty cupping',
  },
  {
    id: 'roar-daklak-hub',
    code: 'ROAR-BMT01',
    kind: 'farm_lab',
    city: 'daklak',
    cityLabelVi: 'Buôn Ma Thuột · Đắk Lắk',
    cityLabelEn: 'Buon Ma Thuot · Dak Lak',
    nameVi: 'ROAR Bazan Sourcing & Roastery Hub — Cư M’gar',
    nameEn: 'ROAR Basalt Sourcing & Roastery Hub — Cu Mgar',
    addressVi: 'Km 12 Tỉnh Lộ 8, Huyện Cư M’gar, Tỉnh Đắk Lắk',
    addressEn: 'Km 12 Provincial Rd 8, Cu Mgar District, Dak Lak',
    districtVi: 'Cư M’gar',
    phone: '0901 888 401',
    openHour: 8,
    closeHour: 17,
    hoursLabel: '08:00 – 17:30',
    lat: 12.7805,
    lng: 108.0811,
    acceptsNeighborPass: false,
    hasSaturdayCupping: true,
    hasFreshRoast: true,
    hasPickup: true,
    signatureVi: 'Trung tâm kiểm định Fine Robusta Honey S18, xưởng rang mẫu & tiếp nhận đơn B2B nhân xanh',
    signatureEn: 'Fine Robusta Honey S18 QC center, sample roastery & green-bean B2B showroom',
  },
  {
    id: 'roar-danang-partner',
    code: 'ROAR-DN01',
    kind: 'partner_cafe',
    city: 'danang',
    cityLabelVi: 'Đà Nẵng',
    cityLabelEn: 'Da Nang',
    nameVi: 'ROAR Coastal Partner Bar — Hải Châu',
    nameEn: 'ROAR Coastal Partner Bar — Hai Chau',
    addressVi: '92 Bạch Đằng, Q. Hải Châu, TP. Đà Nẵng',
    addressEn: '92 Bach Dang St, Hai Chau District, Da Nang',
    districtVi: 'Hải Châu',
    phone: '0901 888 501',
    openHour: 7,
    closeHour: 22,
    hoursLabel: '07:00 – 22:00',
    lat: 16.0678,
    lng: 108.2248,
    acceptsNeighborPass: true,
    hasSaturdayCupping: false,
    hasFreshRoast: false,
    hasPickup: true,
    signatureVi: 'Quầy trải nghiệm ROAR Cold Brew & Drip Bag du lịch, quét thẻ tích điểm ROAR Club',
    signatureEn: 'ROAR Cold Brew & travel Drip Bag bar, ROAR Club member card check-in',
  },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const StoreLocatorPage: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { showToast } = useStore();

  const [cityFilter, setCityFilter] = useState<'all' | RoarStoreLocation['city']>('all');
  const [kindFilter, setKindFilter] = useState<'all' | StoreKind>('all');
  const [onlyNeighbor, setOnlyNeighbor] = useState(false);
  const [onlyCupping, setOnlyCupping] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const currentHour = new Date().getHours();

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast(t('Trình duyệt không hỗ trợ định vị GPS.', 'Geolocation is not supported in this browser.'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        showToast(t('Đã sắp xếp điểm bán ROAR gần bạn nhất!', 'Sorted ROAR locations by nearest distance!'));
      },
      () => {
        setLocating(false);
        showToast(t('Không thể lấy vị trí hiện tại — vui lòng lọc theo thành phố.', 'Could not read location — please filter by city.'));
      },
      { timeout: 6000 }
    );
  };

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = ROAR_STORES.filter((s) => {
      if (cityFilter !== 'all' && s.city !== cityFilter) return false;
      if (kindFilter !== 'all' && s.kind !== kindFilter) return false;
      if (onlyNeighbor && !s.acceptsNeighborPass) return false;
      if (onlyCupping && !s.hasSaturdayCupping) return false;
      if (q) {
        const hay = `${s.nameVi} ${s.nameEn} ${s.addressVi} ${s.districtVi} ${s.cityLabelVi} ${s.code}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).map((s) => ({
      ...s,
      distanceKm: userCoords ? haversineKm(userCoords.lat, userCoords.lng, s.lat, s.lng) : null,
    }));

    if (userCoords) {
      list.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list;
  }, [cityFilter, kindFilter, onlyNeighbor, onlyCupping, searchQuery, userCoords]);

  const [copiedChillStore, setCopiedChillStore] = useState<string | null>(null);

  const CROWD_SLOTS = [7, 9, 11, 13, 15, 17, 19, 21];

  const getStoreCrowdCurve = (storeId: string): number[] => {
    // Deterministic realistic Vietnam specialty café curve: morning rush (8-10h), lunch bump, calm 14-16:30 happy hour, evening social
    const seed = storeId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 13;
    const base = [58, 88, 66, 48, 32, 54, 78, 62];
    return base.map((val, idx) => Math.max(20, Math.min(96, val + (((seed + idx * 5) % 11) - 5))));
  };

  const getCurrentCrowdStatus = (curve: number[]) => {
    const nearestIdx = CROWD_SLOTS.reduce(
      (bestIdx, hr, i) => (Math.abs(hr - currentHour) < Math.abs(CROWD_SLOTS[bestIdx] - currentHour) ? i : bestIdx),
      0
    );
    const load = curve[nearestIdx] ?? 45;
    if (load <= 42) {
      return {
        load,
        labelVi: 'Thấp điểm · Yên tĩnh, dễ chọn bàn',
        labelEn: 'Low crowd · Quiet & plenty of seats',
        tone: 'text-[#00552B] dark:text-[#7CE0AD]',
        isHappyHour: currentHour >= 14 && currentHour < 17,
      };
    }
    if (load <= 72) {
      return {
        load,
        labelVi: 'Độ đông vừa phải · Chờ 3–5 phút',
        labelEn: 'Moderate · 3–5 min wait',
        tone: 'text-[#9A6B16] dark:text-[#E6C57F]',
        isHappyHour: currentHour >= 14 && currentHour < 17,
      };
    }
    return {
      load,
      labelVi: 'Cao điểm · Nên đặt trước qua QR',
      labelEn: 'Peak hours · Pre-order via QR recommended',
      tone: 'text-rose-700 dark:text-rose-400',
      isHappyHour: false,
    };
  };

  const copyChillCode = (storeCode: string) => {
    try {
      navigator.clipboard?.writeText('ROARCHILL15');
    } catch {
      // ignore clipboard restriction
    }
    setCopiedChillStore(storeCode);
    showToast(t('Đã sao chép mã giờ trầm ROARCHILL15 (-15% khung 14:00–16:30)!', 'Copied Happy Hour code ROARCHILL15 (-15% 14:00–16:30)!'));
    window.setTimeout(() => setCopiedChillStore(null), 2200);
  };

  const kindLabel = (kind: StoreKind) => {
    switch (kind) {
      case 'flagship':
        return t('Flagship Roastery', 'Flagship Roastery');
      case 'tasting_bar':
        return t('Barista Lab & Hub', 'Barista Lab & Hub');
      case 'farm_lab':
        return t('Trạm Nông Trại', 'Origin Farm Lab');
      case 'partner_cafe':
        return t('Quán Đối Tác ROAR', 'Partner Café');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0D1310] text-[#202020] dark:text-[#F1EFEA] pb-16">
      {/* Compact Editorial Hero */}
      <section className="bg-gradient-to-br from-[#003D25] via-[#004D2B] to-[#002818] text-[#F8F5EF] border-b border-[#C6A667]/25">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#C6A667] font-semibold">
                {t('HỆ THỐNG ĐIỂM BÁN & QUÁN ĐỐI TÁC ROAR', 'ROAR ROASTERIES, BARS & PARTNER CAFÉS')}
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight">
                {t('Tìm Xưởng Rang, Bar & Điểm Quét Thẻ ROAR Gần Bạn', 'Find a ROAR Roastery, Bar or Card Check-in Hub')}
              </h1>
              <p className="text-sm text-[#F8F5EF]/80 leading-relaxed">
                {t(
                  'Ghé trực tiếp để thử nếm mẻ rang mới 72h, quét Thẻ Hàng Xóm ROAR giảm 12% + 0₫ ship nội khu, hoặc nhận đơn Click & Collect trong 15 phút.',
                  'Visit in person for fresh 72h roasts, scan your ROAR Neighbor Pass for -12% & 0 VND local delivery, or pick up online orders in 15 minutes.'
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleLocateMe}
                disabled={locating}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C6A667] text-[#141A16] text-xs font-bold hover:bg-[#D7B97B] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Compass className="w-4 h-4" />
                <span>{locating ? t('Đang định vị...', 'Locating...') : t('Tìm điểm gần tôi nhất', 'Find Nearest to Me')}</span>
              </button>
              <Link
                to={localePath('/farm-membership?tab=cards&type=roar_neighbor')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#C6A667]/45 bg-white/5 text-[#F8F5EF] text-xs font-semibold hover:bg-white/10 transition-colors"
              >
                <CreditCard className="w-4 h-4 text-[#C6A667]" />
                <span>{t('Phát hành Thẻ Hàng Xóm -12%', 'Get Neighbor Pass -12%')}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Filters & Search */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 space-y-5">
        <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-[#202020]/40 dark:text-[#F1EFEA]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('Tìm theo quận, tên đường, thành phố...', 'Search district, street, city...')}
                className="w-full pl-10 pr-3 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B] dark:focus:border-[#C6A667]"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
              >
                <option value="all">{t('Tất cả tỉnh / thành phố (8 điểm)', 'All Cities (8 locations)')}</option>
                <option value="hcm">{t('TP. Hồ Chí Minh (3)', 'Ho Chi Minh City (3)')}</option>
                <option value="hanoi">{t('Hà Nội (2)', 'Hanoi (2)')}</option>
                <option value="dalat">{t('Đà Lạt · Cầu Đất (1)', 'Da Lat · Cau Dat (1)')}</option>
                <option value="daklak">{t('Buôn Ma Thuột · Đắk Lắk (1)', 'Buon Ma Thuot · Dak Lak (1)')}</option>
                <option value="danang">{t('Đà Nẵng (1)', 'Da Nang (1)')}</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#0D1310] border border-[#202020]/15 dark:border-white/15 text-sm focus:outline-none focus:border-[#00552B]"
              >
                <option value="all">{t('Mọi mô hình điểm bán', 'All Store Formats')}</option>
                <option value="flagship">{t('Flagship Roastery', 'Flagship Roastery')}</option>
                <option value="tasting_bar">{t('Barista Lab & Neighbor Hub', 'Barista Lab & Neighbor Hub')}</option>
                <option value="farm_lab">{t('Trạm Nông Trại ROAR', 'Origin Farm Lab')}</option>
                <option value="partner_cafe">{t('Quán Đối Tác ROAR', 'Partner Café')}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#202020]/8 dark:border-white/8">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyNeighbor}
                  onChange={(e) => setOnlyNeighbor(e.target.checked)}
                  className="accent-[#00552B] w-4 h-4 rounded"
                />
                <span>{t('Chấp nhận Thẻ Hàng Xóm ROAR (-12%)', 'Accepts ROAR Neighbor Pass (-12%)')}</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyCupping}
                  onChange={(e) => setOnlyCupping(e.target.checked)}
                  className="accent-[#00552B] w-4 h-4 rounded"
                />
                <span>{t('Có Cupping Thứ 7 hàng tuần', 'Weekly Saturday Cupping')}</span>
              </label>
            </div>
            <p className="text-xs font-mono text-[#202020]/60 dark:text-[#F1EFEA]/60">
              {t(`Hiển thị ${filteredStores.length} / ${ROAR_STORES.length} điểm ROAR`, `Showing ${filteredStores.length} of ${ROAR_STORES.length} hubs`)}
            </p>
          </div>
        </div>

        {/* Store Cards Grid */}
        {filteredStores.length === 0 ? (
          <div className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-10 text-center space-y-3">
            <Store className="w-8 h-8 mx-auto text-[#202020]/30 dark:text-[#F1EFEA]/30" />
            <p className="text-sm font-medium">{t('Không tìm thấy điểm bán phù hợp bộ lọc.', 'No ROAR locations match your filters.')}</p>
            <button
              type="button"
              onClick={() => {
                setCityFilter('all');
                setKindFilter('all');
                setOnlyNeighbor(false);
                setOnlyCupping(false);
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
            >
              {t('Đặt lại bộ lọc', 'Reset Filters')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredStores.map((store) => {
              const isOpen = currentHour >= store.openHour && currentHour < store.closeHour;
              const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${store.nameVi} ${store.addressVi}`
              )}`;
              return (
                <article
                  key={store.id}
                  className="bg-white dark:bg-[#141E19] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 flex flex-col justify-between gap-4 hover:border-[#00552B]/45 dark:hover:border-[#C6A667]/45 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                          <span className="font-bold text-[#00552B] dark:text-[#C6A667] uppercase">{kindLabel(store.kind)}</span>
                          <span className="text-[#202020]/30 dark:text-white/25">·</span>
                          <span className="text-[#202020]/60 dark:text-[#F1EFEA]/60">{store.code}</span>
                          {store.distanceKm !== null && (
                            <>
                              <span className="text-[#202020]/30 dark:text-white/25">·</span>
                              <span className="font-bold text-[#00552B] dark:text-[#C6A667]">
                                {store.distanceKm < 1
                                  ? `${Math.round(store.distanceKm * 1000)}m`
                                  : `${store.distanceKm.toFixed(1)} km`}
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="font-serif text-lg font-bold leading-snug text-[#202020] dark:text-[#F1EFEA]">
                          {lang === 'vi' ? store.nameVi : store.nameEn}
                        </h2>
                      </div>
                      <span
                        className={`text-[11px] font-mono font-semibold shrink-0 px-2 py-0.5 rounded border ${
                          isOpen
                            ? 'text-[#00552B] dark:text-[#7CE0A8] border-[#00552B]/25 dark:border-[#7CE0A8]/30 bg-[#00552B]/8'
                            : 'text-[#202020]/55 dark:text-[#F1EFEA]/55 border-[#202020]/15 dark:border-white/15'
                        }`}
                      >
                        {isOpen ? t('Đang mở cửa', 'Open Now') : t('Đóng cửa', 'Closed')}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-xs text-[#202020]/75 dark:text-[#F1EFEA]/75">
                      <p className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667] shrink-0 mt-0.5" />
                        <span>{lang === 'vi' ? store.addressVi : store.addressEn}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1.5 font-mono">
                          <Clock className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                          {store.hoursLabel}
                        </span>
                        <a
                          href={`tel:${store.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1.5 font-mono hover:text-[#00552B] dark:hover:text-[#C6A667]"
                        >
                          <Phone className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                          {store.phone}
                        </a>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-[#202020]/70 dark:text-[#F1EFEA]/70 bg-[#F8F5EF] dark:bg-[#0D1310] rounded-lg px-3 py-2 border border-[#202020]/6 dark:border-white/6">
                      {lang === 'vi' ? store.signatureVi : store.signatureEn}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#202020]/70 dark:text-[#F1EFEA]/70">
                      {store.acceptsNeighborPass && (
                        <span className="inline-flex items-center gap-1 text-[#00552B] dark:text-[#C6A667]">
                          <CreditCard className="w-3.5 h-3.5" />
                          {t('Quét Thẻ Hàng Xóm -12%', 'Neighbor Pass -12%')}
                        </span>
                      )}
                      {store.hasSaturdayCupping && (
                        <span className="inline-flex items-center gap-1">
                          <Coffee className="w-3.5 h-3.5 text-[#C6A667]" />
                          {t('Cupping Thứ 7', 'Sat Cupping')}
                        </span>
                      )}
                      {store.hasFreshRoast && (
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-[#C6A667]" />
                          {t('Rang mộc 72h', '72h Fresh Roast')}
                        </span>
                      )}
                    </div>

                    {/* Crowd Forecast & Happy Hour -15% Block */}
                    {(() => {
                      const curve = getStoreCrowdCurve(store.id);
                      const crowd = getCurrentCrowdStatus(curve);
                      const isCopied = copiedChillStore === store.code;
                      return (
                        <div className="rounded-xl bg-[#FAF8F4] dark:bg-[#0D1511] border border-[#202020]/8 dark:border-white/10 p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className={`inline-flex items-center gap-1.5 font-semibold ${crowd.tone}`}>
                              <Activity className="w-3.5 h-3.5 shrink-0" />
                              <span>{lang === 'vi' ? crowd.labelVi : crowd.labelEn}</span>
                            </span>
                            <span className="font-mono tabular-nums text-[#202020]/55 dark:text-[#F1EFEA]/55">
                              {t('Ước tính', 'Est.')} ~{crowd.load}%
                            </span>
                          </div>

                          {/* 8-slot hourly crowd bar chart */}
                          <div className="grid grid-cols-8 gap-1 items-end h-11 pt-1">
                            {CROWD_SLOTS.map((hr, idx) => {
                              const pct = curve[idx];
                              const isCurrentSlot = Math.abs(hr - currentHour) <= 1;
                              const isChillSlot = hr === 15;
                              return (
                                <div key={hr} className="flex flex-col items-center gap-1 h-full justify-end">
                                  <div
                                    title={`${hr}:00 — ${pct}%`}
                                    className={`w-full rounded-t transition-all ${
                                      isCurrentSlot
                                        ? 'bg-[#C6A667]'
                                        : isChillSlot
                                          ? 'bg-[#00552B]'
                                          : 'bg-[#202020]/18 dark:bg-white/20'
                                    }`}
                                    style={{ height: `${Math.max(18, Math.round(pct * 0.36))}px` }}
                                  />
                                  <span
                                    className={`text-[9px] font-mono tabular-nums leading-none ${
                                      isCurrentSlot
                                        ? 'font-bold text-[#00552B] dark:text-[#C6A667]'
                                        : 'text-[#202020]/50 dark:text-[#F1EFEA]/50'
                                    }`}
                                  >
                                    {hr}h
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          {/* Off-peak Happy Hour strip */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#202020]/8 dark:border-white/8 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 text-[#00552B] dark:text-[#C6A667] font-semibold">
                              <Percent className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {t('Giờ Trầm 14:00–16:30 · Giảm 15%', 'Off-Peak 14:00–16:30 · -15%')}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => copyChillCode(store.code)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667] font-mono font-bold hover:opacity-80 cursor-pointer"
                            >
                              {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{isCopied ? t('Đã chép', 'Copied') : 'ROARCHILL15'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <div className="pt-3 border-t border-[#202020]/8 dark:border-white/8 flex flex-wrap items-center gap-2">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold hover:bg-[#003D25] transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{t('Chỉ đường Maps', 'Directions')}</span>
                      <ExternalLink className="w-3 h-3 opacity-75" />
                    </a>
                    <Link
                      to={localePath(`/dat-mon/${store.code}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C6A667]/20 text-[#1A1F1C] dark:text-[#F4F1EA] border border-[#C6A667]/40 text-xs font-semibold hover:bg-[#C6A667]/30 transition-colors"
                    >
                      <Coffee className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                      <span>{t('Đặt nước tại quán', 'Order Ahead')}</span>
                    </Link>
                    {store.hasSaturdayCupping && (
                      <Link
                        to={localePath('/farm-membership?tab=experiences')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold hover:border-[#00552B] dark:hover:border-[#C6A667] transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                        <span>{t('Đặt lịch Cupping', 'Book Cupping')}</span>
                      </Link>
                    )}
                    <Link
                      to={localePath('/moi-ban')}
                      className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>{t('Mời bạn ghé quán', 'Invite Friends')}</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
