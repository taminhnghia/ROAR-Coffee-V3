import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Coffee,
  Compass,
  Copy,
  Gift,
  MapPin,
  Navigation,
  Phone,
  QrCode,
  Search,
  Stamp,
  Star,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface PartnerCafe {
  id: number;
  cafe_code: string;
  name: string;
  city: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  brew_methods: string;
  amenities: string;
  signature_bean: string;
  open_hours: string;
  phone: string;
  rating: number;
}

interface StampRecord {
  cafe_code: string;
  cafe_name: string;
  stamped_at: string;
}

const FALLBACK_CAFES: PartnerCafe[] = [
  { id: 1, cafe_code: 'ROAR-HCM-01', name: 'ROAR Flagship Tasting Bar', city: 'TP. Hồ Chí Minh', district: 'Quận 1', address: '86 Nguyễn Du, P. Bến Nghé, Quận 1', lat: 10.7778, lng: 106.6968, brew_methods: 'V60,Espresso,Phin,Cold Brew', amenities: 'Wi-Fi,Ổ cắm,Phòng họp,Brew Bar', signature_bean: 'Arabica Cầu Đất Washed & Robusta Honey', open_hours: '06:30 – 22:00', phone: '0904 313 192', rating: 4.9 },
  { id: 2, cafe_code: 'ROAR-HCM-02', name: 'Khu Vườn Cà Phê Thảo Điền', city: 'TP. Hồ Chí Minh', district: 'TP. Thủ Đức', address: '28 Xuân Thủy, Thảo Điền, TP. Thủ Đức', lat: 10.8035, lng: 106.7336, brew_methods: 'V60,Espresso,Cold Brew', amenities: 'Wi-Fi,Sân vườn,Thú cưng,Ổ cắm', signature_bean: 'ROAR Cold Brew Reserve & Cau Dat Natural', open_hours: '07:00 – 21:30', phone: '0908 421 118', rating: 4.8 },
  { id: 3, cafe_code: 'ROAR-HCM-03', name: 'Xưởng Rang & Phin Sài Gòn', city: 'TP. Hồ Chí Minh', district: 'Quận 3', address: '142 Võ Văn Tần, P. 6, Quận 3', lat: 10.7751, lng: 106.6889, brew_methods: 'Phin,Espresso', amenities: 'Wi-Fi,Ổ cắm,Điều hòa', signature_bean: 'ROAR Phin Mộc Buôn Ma Thuột 70/30', open_hours: '06:00 – 21:00', phone: '0902 553 812', rating: 4.9 },
  { id: 4, cafe_code: 'ROAR-HN-01', name: 'Phố Cổ Specialty Corner', city: 'Hà Nội', district: 'Hoàn Kiếm', address: '45 Lý Quốc Sư, Hoàn Kiếm, Hà Nội', lat: 21.0289, lng: 105.8492, brew_methods: 'V60,Espresso,Phin', amenities: 'Wi-Fi,Ổ cắm,Ban công', signature_bean: 'ROAR Espresso House Blend & Arabica Sơn La', open_hours: '07:00 – 22:30', phone: '0912 880 341', rating: 4.8 },
  { id: 5, cafe_code: 'ROAR-HN-02', name: 'Hồ Tây Slow Brew Lounge', city: 'Hà Nội', district: 'Tây Hồ', address: '118 Quảng An, Tây Hồ, Hà Nội', lat: 21.0644, lng: 105.8256, brew_methods: 'V60,Cold Brew,Espresso', amenities: 'Wi-Fi,View hồ,Ổ cắm,Yên tĩnh', signature_bean: 'ROAR Geisha & Cau Dat Honey Lot', open_hours: '07:30 – 22:00', phone: '0915 620 442', rating: 4.9 },
  { id: 6, cafe_code: 'ROAR-DN-01', name: 'Sông Hàn Roastery Partner', city: 'Đà Nẵng', district: 'Hải Châu', address: '74 Bạch Đằng, Hải Châu, Đà Nẵng', lat: 16.0688, lng: 108.2244, brew_methods: 'Espresso,Phin,Cold Brew', amenities: 'Wi-Fi,Ổ cắm,View sông', signature_bean: 'ROAR Fine Robusta Đắk Lắk & Cold Brew', open_hours: '06:30 – 22:00', phone: '0905 339 710', rating: 4.8 },
  { id: 7, cafe_code: 'ROAR-DL-01', name: 'Đồi Thông Cầu Đất Brew Lab', city: 'Đà Lạt', district: 'TP. Đà Lạt', address: '19 Trần Hưng Đạo, P. 10, Đà Lạt', lat: 11.9365, lng: 108.4548, brew_methods: 'V60,Espresso,Cold Brew', amenities: 'Wi-Fi,Sân vườn,Lò sưởi,Cupping', signature_bean: 'Single Origin Cầu Đất 1550m Washed', open_hours: '07:00 – 21:00', phone: '0918 742 309', rating: 5.0 },
  { id: 8, cafe_code: 'ROAR-CT-01', name: 'Ninh Kiều Heritage Phin House', city: 'Cần Thơ', district: 'Ninh Kiều', address: '52 Hai Bà Trưng, Ninh Kiều, Cần Thơ', lat: 10.0342, lng: 105.7876, brew_methods: 'Phin,Espresso,Cold Brew', amenities: 'Wi-Fi,Ổ cắm,Điều hòa', signature_bean: 'ROAR Signature Blend 70/30', open_hours: '06:00 – 21:30', phone: '0939 112 608', rating: 4.7 },
];

const LOCAL_STAMPS_KEY = 'roar_cafe_explorer_stamps_v1';
const LOCAL_COLLECTOR_KEY = 'roar_cafe_explorer_collector_v1';

function getOrCreateCollectorKey(): string {
  try {
    let k = localStorage.getItem(LOCAL_COLLECTOR_KEY);
    if (!k) {
      k = `exp_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
      localStorage.setItem(LOCAL_COLLECTOR_KEY, k);
    }
    return k;
  } catch {
    return 'exp_guest';
  }
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Project Vietnam lat/lng (lat 8.5..23.5, lng 102..110) into 320x460 SVG box
function projectVnCoord(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - 102.0) / 8.2) * 280 + 20;
  const y = ((23.4 - lat) / 15.0) * 420 + 20;
  return { x: Math.max(22, Math.min(298, x)), y: Math.max(22, Math.min(438, y)) };
}

export function CafeExplorerPage() {
  const { lang, localePath } = useI18n();
  const { apiFetch, showToast } = useStore();
  const isVi = lang === 'vi';

  const [cafes, setCafes] = useState<PartnerCafe[]>(FALLBACK_CAFES);
  const [stamps, setStamps] = useState<StampRecord[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_STAMPS_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [selectedCafeCode, setSelectedCafeCode] = useState<string>(FALLBACK_CAFES[0].cafe_code);
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('ALL');
  const [brewFilter, setBrewFilter] = useState('ALL');
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);

  const collectorKey = useMemo(() => getOrCreateCollectorKey(), []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/cafe-explorer/partners');
        if (res.ok) {
          const data = await res.json();
          if (active && Array.isArray(data.cafes) && data.cafes.length > 0) {
            setCafes(data.cafes);
          }
        }
      } catch {
        // use fallback cafes
      }
      try {
        const res2 = await apiFetch(`/api/cafe-explorer/stamps?collectorKey=${encodeURIComponent(collectorKey)}`);
        if (res2.ok) {
          const d2 = await res2.json();
          if (active && Array.isArray(d2.stamps)) {
            setStamps(d2.stamps);
            localStorage.setItem(LOCAL_STAMPS_KEY, JSON.stringify(d2.stamps));
          }
        }
      } catch {
        // keep local stamps
      }
    })();
    return () => {
      active = false;
    };
  }, [apiFetch, collectorKey]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast(isVi ? 'Trình duyệt không hỗ trợ định vị GPS.' : 'Geolocation not supported.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        showToast(isVi ? 'Đã sắp xếp quán ROAR gần bạn nhất!' : 'Sorted partner cafes by distance!');
      },
      () => {
        setLocating(false);
        showToast(isVi ? 'Không lấy được vị trí. Bạn vẫn có thể lọc theo thành phố.' : 'Location permission declined.');
      },
      { timeout: 8000 }
    );
  };

  const cities = useMemo(() => Array.from(new Set(cafes.map((c) => c.city))), [cafes]);

  const filteredCafes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = cafes
      .filter((c) => (cityFilter === 'ALL' ? true : c.city === cityFilter))
      .filter((c) => (brewFilter === 'ALL' ? true : c.brew_methods.toLowerCase().includes(brewFilter.toLowerCase())))
      .filter((c) =>
        !q
          ? true
          : `${c.name} ${c.district} ${c.city} ${c.address} ${c.signature_bean}`.toLowerCase().includes(q)
      )
      .map((c) => ({
        ...c,
        distanceKm: userPos ? haversineKm(userPos.lat, userPos.lng, c.lat, c.lng) : null,
      }));

    if (userPos) {
      list.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    }
    return list;
  }, [brewFilter, cafes, cityFilter, search, userPos]);

  const selectedCafe = useMemo(
    () => cafes.find((c) => c.cafe_code === selectedCafeCode) || filteredCafes[0] || cafes[0],
    [cafes, filteredCafes, selectedCafeCode]
  );

  const stampedSet = useMemo(() => new Set(stamps.map((s) => s.cafe_code)), [stamps]);
  const voucherUnlocked = stamps.length >= 4;

  const handleStampCheckin = useCallback(
    async (cafe: PartnerCafe, overridePin?: string) => {
      setCheckingIn(true);
      try {
        const res = await apiFetch('/api/cafe-explorer/checkin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cafeCode: cafe.cafe_code,
            stampPin: overridePin !== undefined ? overridePin : pinInput,
            collectorKey,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || (isVi ? 'Không thể đóng mộc.' : 'Check-in failed.'));
          setCheckingIn(false);
          return;
        }
        if (Array.isArray(data.stamps)) {
          setStamps(data.stamps);
          localStorage.setItem(LOCAL_STAMPS_KEY, JSON.stringify(data.stamps));
        }
        setPinInput('');
        showToast(
          isVi
            ? `Đã đóng mộc ROAR Passport tại ${cafe.name}!`
            : `ROAR Passport stamped at ${cafe.name}!`
        );
      } catch {
        // Offline / static local fallback
        if (!stampedSet.has(cafe.cafe_code)) {
          const next = [
            { cafe_code: cafe.cafe_code, cafe_name: cafe.name, stamped_at: new Date().toISOString() },
            ...stamps,
          ];
          setStamps(next);
          localStorage.setItem(LOCAL_STAMPS_KEY, JSON.stringify(next));
          showToast(isVi ? `Đã lưu mộc Passport tại ${cafe.name}!` : `Stamped at ${cafe.name}!`);
        }
      } finally {
        setCheckingIn(false);
      }
    },
    [apiFetch, collectorKey, isVi, pinInput, showToast, stampedSet, stamps]
  );

  const handleCopyVoucher = () => {
    navigator.clipboard?.writeText('ROAR-EXPLORER-FREE250G');
    showToast(isVi ? 'Đã sao chép mã voucher ROAR-EXPLORER-FREE250G!' : 'Voucher code copied!');
  };

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#1A1614] dark:text-[#F4EFE6] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4DDD0] dark:border-[#2C4238]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
              ROAR PARTNER NETWORK · CAFE EXPLORER PASSPORT
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              {isVi ? 'Bản Đồ Quán Đối Tác ROAR & Hộ Chiếu Tích Mộc' : 'ROAR Partner Cafe Map & Explorer Passport'}
            </h1>
            <p className="mt-2 text-sm text-[#5A534B] dark:text-[#A9B8B0] max-w-2xl">
              {isVi
                ? 'Khám phá hệ thống quán cà phê đang sử dụng hạt rang mộc ROAR trên toàn quốc. Quét mã quầy tích đủ 4 mộc quán khác nhau để mở khóa Voucher tặng 01 túi hạt 250g miễn phí.'
                : 'Discover partner cafes brewing fresh ROAR beans nationwide. Collect 4 unique cafe check-in stamps to unlock a free 250g roasted bean voucher.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={locating}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <Navigation className="w-4 h-4" />
              {locating ? (isVi ? 'Đang định vị...' : 'Locating...') : isVi ? 'Tìm quán gần tôi' : 'Sort Nearest Me'}
            </button>
            <Link
              to={localePath('/dai-ly-b2b')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-sm font-semibold whitespace-nowrap hover:border-[#00552B]"
            >
              {isVi ? 'Đăng ký quán lên bản đồ' : 'List Your Cafe'}
            </Link>
          </div>
        </div>

        {/* Passport Progress Strip */}
        <div className="mt-6 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-lg bg-[#00552B] text-[#C6A667] flex items-center justify-center shrink-0">
                <Stamp className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                  <span>{isVi ? 'Hộ Chiếu ROAR Cafe Explorer' : 'ROAR Cafe Explorer Passport'}</span>
                  <span className="text-[#C8BFA8]">·</span>
                  <span className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                    {Math.min(4, stamps.length)}/4 {isVi ? 'mộc quán' : 'stamps'}
                  </span>
                </div>
                <p className="text-xs text-[#6B6258] dark:text-[#9AA8A0] mt-0.5">
                  {voucherUnlocked
                    ? isVi
                      ? 'Chúc mừng! Bạn đã mở khóa Voucher tặng túi hạt 250g ROAR khi đặt hàng online.'
                      : 'Unlocked! Apply your code at checkout for a complimentary 250g bag.'
                    : isVi
                      ? `Còn ${Math.max(0, 4 - stamps.length)} mộc nữa để nhận Voucher túi hạt 250g miễn phí.`
                      : `Collect ${Math.max(0, 4 - stamps.length)} more stamp(s) to unlock a free 250g bean bag.`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                {[0, 1, 2, 3].map((slot) => {
                  const rec = stamps[slot];
                  return (
                    <div
                      key={slot}
                      title={rec ? `${rec.cafe_name}` : `Slot ${slot + 1}`}
                      className={`w-10 h-10 rounded-full border-2 flex items-center justify-center text-xs font-bold ${
                        rec
                          ? 'border-[#00552B] bg-[#00552B] text-[#C6A667]'
                          : 'border-dashed border-[#D4C9B8] dark:border-[#3A5247] text-[#9A9084]'
                      }`}
                    >
                      {rec ? <CheckCircle2 className="w-5 h-5" /> : slot + 1}
                    </div>
                  );
                })}
              </div>

              {voucherUnlocked && (
                <button
                  type="button"
                  onClick={handleCopyVoucher}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#1A1614] text-xs font-bold whitespace-nowrap cursor-pointer hover:opacity-90"
                >
                  <Gift className="w-4 h-4" />
                  <span className="font-mono">ROAR-EXPLORER-FREE250G</span>
                  <Copy className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A7168]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isVi ? 'Tìm tên quán, quận, loại hạt ROAR...' : 'Search cafe, district, bean...'}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-sm"
            />
          </div>
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-sm font-medium"
          >
            <option value="ALL">{isVi ? 'Tất cả thành phố' : 'All Cities'}</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {['ALL', 'V60', 'Espresso', 'Phin', 'Cold Brew'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setBrewFilter(m)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border ${
                  brewFilter === m
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-white dark:bg-[#16221D] border-[#D4C9B8] dark:border-[#2C4238] hover:border-[#00552B]'
                }`}
              >
                {m === 'ALL' ? (isVi ? 'Mọi kiểu pha' : 'All Brews') : m}
              </button>
            ))}
          </div>
        </div>

        {/* Main Grid: Map + Cafe List + Selected Cafe Inspector */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Interactive Vietnam Map Pins */}
          <div className="lg:col-span-4 bg-[#101C17] text-[#F4EFE6] border border-[#2C4238] rounded-xl p-4 flex flex-col">
            <div className="flex items-center justify-between text-xs pb-3 border-b border-[#24382F]">
              <span className="font-semibold uppercase tracking-wider text-[#C6A667] flex items-center gap-1.5">
                <Compass className="w-4 h-4" />
                {isVi ? 'Bản đồ tọa độ Việt Nam' : 'Vietnam Coordinates Map'}
              </span>
              <span className="font-mono tabular-nums text-[#A9B8B0]">{filteredCafes.length} quán</span>
            </div>

            <div className="relative flex-1 flex items-center justify-center py-3">
              <svg viewBox="0 0 320 460" className="w-full max-w-[300px] h-auto">
                {/* Subtle Vietnam Silhouette Reference Curve */}
                <path
                  d="M150,35 C180,45 190,85 182,125 C178,165 218,195 235,245 C248,295 236,345 198,382 C166,412 138,430 120,425 C112,395 135,365 162,338 C182,310 185,260 165,215 C140,165 112,110 122,60 Z"
                  fill="#182B23"
                  stroke="#2E4E40"
                  strokeWidth="1.5"
                />
                {/* Latitude grid hints */}
                {[100, 220, 340].map((gy) => (
                  <line key={gy} x1="16" y1={gy} x2="304" y2={gy} stroke="#22362D" strokeDasharray="3 4" />
                ))}

                {filteredCafes.map((cafe) => {
                  const pt = projectVnCoord(cafe.lat, cafe.lng);
                  const isSel = selectedCafe?.cafe_code === cafe.cafe_code;
                  const isStamped = stampedSet.has(cafe.cafe_code);
                  return (
                    <g
                      key={cafe.cafe_code}
                      onClick={() => setSelectedCafeCode(cafe.cafe_code)}
                      className="cursor-pointer"
                    >
                      {isSel && <circle cx={pt.x} cy={pt.y} r="14" fill="#C6A667" opacity="0.25" />}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 7 : 5.5}
                        fill={isStamped ? '#34D399' : isSel ? '#C6A667' : '#F4EFE6'}
                        stroke="#0E1714"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x + 10}
                        y={pt.y + 4}
                        fontSize="10"
                        fontWeight={isSel ? '700' : '500'}
                        fill={isSel ? '#FDE68A' : '#CBD5E1'}
                      >
                        {cafe.city.replace('TP. ', '')}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="pt-3 border-t border-[#24382F] flex items-center justify-between text-[11px] text-[#A9B8B0]">
              <span>● Trắng: Chưa đóng mộc</span>
              <span className="text-emerald-400">● Xanh: Đã tích mộc</span>
            </div>
          </div>

          {/* Cafe Cards Directory */}
          <div className="lg:col-span-4 space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {filteredCafes.map((cafe) => {
              const active = selectedCafe?.cafe_code === cafe.cafe_code;
              const stamped = stampedSet.has(cafe.cafe_code);
              return (
                <button
                  key={cafe.cafe_code}
                  type="button"
                  onClick={() => setSelectedCafeCode(cafe.cafe_code)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#1B2B24] border-[#00552B] dark:border-[#C6A667]'
                      : 'bg-white/80 dark:bg-[#16221D] border-[#E4DDD0] dark:border-[#2C4238] hover:border-[#C6A667]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm">{cafe.name}</div>
                      <div className="text-xs text-[#6B6258] dark:text-[#9AA8A0] mt-0.5">
                        {cafe.district} · {cafe.city}
                        {cafe.distanceKm != null && (
                          <span className="font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                            {' '}· {cafe.distanceKm < 10 ? cafe.distanceKm.toFixed(1) : Math.round(cafe.distanceKm)} km
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-mono font-bold text-[#C6A667] shrink-0">
                      <Star className="w-3.5 h-3.5 fill-current" />
                      {cafe.rating.toFixed(1)}
                    </div>
                  </div>
                  <div className="mt-2 text-xs text-[#4A433C] dark:text-[#C8D3CD] flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>{cafe.brew_methods.split(',').join(' · ')}</span>
                    {stamped && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        ✓ {isVi ? 'Đã đóng mộc' : 'Stamped'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Cafe Detail & QR Stamp Box */}
          {selectedCafe && (
            <div className="lg:col-span-4 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div>
                  <div className="text-xs font-mono text-[#6B6258] dark:text-[#9AA8A0]">{selectedCafe.cafe_code}</div>
                  <h2 className="text-xl font-bold mt-0.5">{selectedCafe.name}</h2>
                  <p className="text-sm text-[#5A534B] dark:text-[#A9B8B0] mt-1 flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{selectedCafe.address}</span>
                  </p>
                </div>

                <div className="space-y-2 text-xs pt-3 border-t border-[#E4DDD0] dark:border-[#2C4238]">
                  <div className="flex items-center gap-2">
                    <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span className="font-semibold">{isVi ? 'Hạt ROAR đang phục vụ:' : 'Brewing ROAR Bean:'}</span>
                    <span>{selectedCafe.signature_bean}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span className="font-semibold">{isVi ? 'Giờ mở cửa:' : 'Hours:'}</span>
                    <span className="font-mono tabular-nums">{selectedCafe.open_hours}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#00552B] dark:text-[#C6A667] shrink-0" />
                    <span className="font-semibold">Hotline:</span>
                    <span className="font-mono tabular-nums">{selectedCafe.phone}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#E4DDD0] dark:border-[#2C4238] text-xs space-y-1.5">
                  <div className="font-semibold text-[#6B6258] dark:text-[#9AA8A0]">
                    {isVi ? 'Phương pháp pha & Tiện ích' : 'Brew Methods & Amenities'}
                  </div>
                  <p>{selectedCafe.brew_methods.split(',').join(' · ')}</p>
                  <p className="text-[#6B6258] dark:text-[#9AA8A0]">{selectedCafe.amenities.split(',').join(' · ')}</p>
                </div>

                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selectedCafe.name} ${selectedCafe.address}`)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  {isVi ? 'Chỉ đường trên Google Maps →' : 'Open Directions in Google Maps →'}
                </a>
              </div>

              {/* Check-in Stamp Box */}
              <div className="p-4 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1714] border border-[#E4DDD0] dark:border-[#2C4238] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                    <QrCode className="w-4 h-4" />
                    {isVi ? 'Đóng Mộc Quầy Bar' : 'Counter Stamp Check-in'}
                  </span>
                  {stampedSet.has(selectedCafe.cafe_code) && (
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      ✓ {isVi ? 'Đã tích mộc' : 'Stamped'}
                    </span>
                  )}
                </div>

                {stampedSet.has(selectedCafe.cafe_code) ? (
                  <p className="text-xs text-[#5A534B] dark:text-[#A9B8B0]">
                    {isVi
                      ? 'Bạn đã hoàn tất check-in tại quán này. Hãy ghé thêm các quán đối tác khác để tích đủ 4 mộc nhận túi hạt 250g!'
                      : 'Already stamped! Visit other ROAR partner cafes to reach 4 stamps.'}
                  </p>
                ) : (
                  <>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder={isVi ? 'Nhập mã quầy (hoặc bấm check-in)' : 'Enter counter code (optional)'}
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#D4C9B8] dark:border-[#2C4238] bg-white dark:bg-[#16221D] text-xs font-mono uppercase"
                      />
                      <button
                        type="button"
                        disabled={checkingIn}
                        onClick={() => handleStampCheckin(selectedCafe)}
                        className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        {isVi ? 'Đóng mộc' : 'Stamp'}
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={checkingIn}
                      onClick={() => handleStampCheckin(selectedCafe, selectedCafe.cafe_code)}
                      className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline cursor-pointer"
                    >
                      {isVi ? 'Mô phỏng quét QR tại quầy ngay →' : 'Simulate QR counter scan →'}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default CafeExplorerPage;
