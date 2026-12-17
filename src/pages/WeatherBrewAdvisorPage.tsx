import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cloud,
  CloudRain,
  Coffee,
  Droplets,
  MapPin,
  RefreshCw,
  ShoppingBag,
  Sliders,
  Sun,
  Thermometer,
  Timer,
  Wind,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type Product } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';

interface WeatherSnapshot {
  cityLabel: string;
  tempC: number;
  apparentC: number;
  humidityPct: number;
  windKmh: number;
  precipitationMm: number;
  weatherCode: number;
  fetchedAt: string;
}

const CITY_PRESETS = [
  { id: 'hcm', label: 'TP. Hồ Chí Minh', lat: 10.7769, lng: 106.7009 },
  { id: 'hn', label: 'Hà Nội', lat: 21.0278, lng: 105.8342 },
  { id: 'dn', label: 'Đà Nẵng', lat: 16.0544, lng: 108.2022 },
  { id: 'dl', label: 'Đà Lạt (Cầu Đất)', lat: 11.9404, lng: 108.4583 },
  { id: 'bmt', label: 'Buôn Ma Thuột', lat: 12.6667, lng: 108.05 },
  { id: 'ct', label: 'Cần Thơ', lat: 10.0452, lng: 105.7469 },
] as const;

function weatherSummaryVi(code: number, precipitation: number): { labelVi: string; labelEn: string; kind: 'sun' | 'cloud' | 'rain' } {
  if (precipitation > 0.2 || (code >= 51 && code <= 99)) {
    return { labelVi: 'Trời có mưa / ẩm cao', labelEn: 'Rainy / High Moisture', kind: 'rain' };
  }
  if (code <= 1) {
    return { labelVi: 'Nắng quang đãng', labelEn: 'Clear & Sunny', kind: 'sun' };
  }
  return { labelVi: 'Nhiều mây dịu mát', labelEn: 'Partly Cloudy', kind: 'cloud' };
}

export function WeatherBrewAdvisorPage() {
  const { lang, localePath } = useI18n();
  const { addToCart, showToast } = useStore();
  const isVi = lang === 'vi';

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCityId, setSelectedCityId] = useState<string>('hcm');
  const [weather, setWeather] = useState<WeatherSnapshot>({
    cityLabel: 'TP. Hồ Chí Minh',
    tempC: 32.4,
    apparentC: 36.1,
    humidityPct: 74,
    windKmh: 11.5,
    precipitationMm: 0,
    weatherCode: 2,
    fetchedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
  });
  const [loading, setLoading] = useState(false);
  const [wakeHour, setWakeHour] = useState<number>(7);

  const fetchOpenMeteo = useCallback(async (lat: number, lng: number, cityLabel: string) => {
    setLoading(true);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('Weather API unavailable');
      const data = await res.json();
      const cur = data?.current;
      if (cur) {
        setWeather({
          cityLabel,
          tempC: Number(cur.temperature_2m ?? 30),
          apparentC: Number(cur.apparent_temperature ?? cur.temperature_2m ?? 32),
          humidityPct: Math.round(Number(cur.relative_humidity_2m ?? 70)),
          windKmh: Number(cur.wind_speed_10m ?? 10),
          precipitationMm: Number(cur.precipitation ?? 0),
          weatherCode: Number(cur.weather_code ?? 2),
          fetchedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
        });
      }
    } catch {
      showToast(
        isVi ? 'Đang dùng thông số khí hậu tham chiếu địa phương.' : 'Using local climate baseline.'
      );
    } finally {
      setLoading(false);
    }
  }, [isVi, showToast]);

  useEffect(() => {
    let active = true;
    fetchProductsWithFallback(new URLSearchParams())
      .then((list) => {
        if (active && Array.isArray(list)) setProducts(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const preset = CITY_PRESETS.find((c) => c.id === selectedCityId) || CITY_PRESETS[0];
    void fetchOpenMeteo(preset.lat, preset.lng, preset.label);
  }, [fetchOpenMeteo, selectedCityId]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast(isVi ? 'Trình duyệt không hỗ trợ GPS.' : 'GPS unavailable.');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void fetchOpenMeteo(
          pos.coords.latitude,
          pos.coords.longitude,
          isVi ? 'Vị trí GPS của bạn' : 'Your GPS Location'
        );
      },
      () => {
        setLoading(false);
        showToast(isVi ? 'Không thể lấy GPS. Hãy chọn thành phố ở trên.' : 'GPS declined.');
      },
      { timeout: 8000 }
    );
  };

  const summary = weatherSummaryVi(weather.weatherCode, weather.precipitationMm);

  const humidityDialIn = useMemo(() => {
    const rh = weather.humidityPct;
    if (rh >= 80) {
      return {
        statusVi: 'Độ ẩm không khí cao (≥80%)',
        statusEn: 'High Ambient Humidity (≥80%)',
        grindDeltaVi: 'Chỉnh thô hơn +1 đến +2 nấc (Espresso & Phin)',
        grindDeltaEn: 'Adjust +1 to +2 clicks coarser',
        doseNoteVi: 'Hạt rang dễ hút ẩm làm bột kết cục và chiết xuất chậm. Tắt xịt nước RDT, đậy kín phễu xay và rút bớt 0.3g dose nếu shot kéo quá 32 giây.',
        doseNoteEn: 'Roasted beans absorb moisture quickly causing slower flow and clumping. Skip RDT water spritz and keep hopper sealed.',
        waterTempDelta: '+1°C (giữ nhiệt ổn định trong ngày ẩm)',
      };
    }
    if (rh < 55) {
      return {
        statusVi: 'Không khí khô / Phòng điều hòa mạnh (<55%)',
        statusEn: 'Dry / Air-Conditioned (<55%)',
        grindDeltaVi: 'Chỉnh mịn hơn -1 nấc · Xịt 1 giọt RDT chống tĩnh điện',
        grindDeltaEn: 'Adjust -1 click finer · Apply 1-drop RDT',
        doseNoteVi: 'Độ ẩm thấp gây tĩnh điện mạnh khi xay, làm hao hụt bột bám họng máy. Phun sương nhẹ 1 giọt nước lên hạt trước khi xay để dòng chảy đều và crema mượt hơn.',
        doseNoteEn: 'Low humidity increases static retention in grinder chutes. Mist beans lightly before grinding for cleaner extraction.',
        waterTempDelta: 'Giữ chuẩn 92–94°C',
      };
    }
    return {
      statusVi: 'Độ ẩm lý tưởng cho Barista (55% – 79%)',
      statusEn: 'Optimal Barista Humidity (55% – 79%)',
      grindDeltaVi: 'Giữ nguyên cỡ xay chuẩn (0 nấc bù trừ)',
      grindDeltaEn: 'Keep baseline grind calibration (0 clicks)',
      doseNoteVi: 'Điều kiện cân bằng hoàn hảo. Tốc độ dòng chảy ổn định, dễ đạt tỷ lệ chiết xuất 19–21% EY cho cả Espresso, V60 và Phin.',
      doseNoteEn: 'Balanced extraction conditions. Standard recipes hit 19–21% EY effortlessly across Espresso, V60, and Phin.',
      waterTempDelta: 'Chuẩn công thức gốc',
    };
  }, [weather.humidityPct]);

  const drinkRecommendations = useMemo(() => {
    const isHot = weather.tempC >= 30;
    const isCoolOrRain = weather.tempC <= 24 || summary.kind === 'rain';

    if (isHot) {
      return [
        {
          titleVi: 'Cold Brew Cam Sả / Chanh Vàng Giải Nhiệt',
          titleEn: 'Citrus Cold Brew Refresher',
          whyVi: `Nhiệt độ cảm nhận ${weather.apparentC.toFixed(1)}°C — Cold Brew ủ lạnh ít axit, giải khát sâu và tỉnh táo mượt không gây hồi hộp.`,
          whyEn: `Feels like ${weather.apparentC.toFixed(1)}°C — smooth low-acid cold brew refreshes without jitters.`,
          timerLink: '/dong-ho-pha-che?method=coldbrew&dose=60&ratio=10&recipeTitle=Cold+Brew+Nang+Nong',
          recipeSummary: '60g hạt rang vừa · 600ml nước lạnh · ủ 15 tiếng',
        },
        {
          titleVi: 'Espresso Tonic / Đen Đá Không Đường Sảng Khoái',
          titleEn: 'Iced Espresso Tonic',
          whyVi: 'Chiết xuất nhanh 26 giây giữ hương hoa quả sáng, kết hợp đá già giúp hạ nhiệt tức thì.',
          whyEn: 'Bright 26s shot over crystal ice cuts through tropical heat.',
          timerLink: '/dong-ho-pha-che?method=espresso&dose=18&ratio=2&recipeTitle=Espresso+Tonic+Mat+Lanh',
          recipeSummary: '18g Espresso Blend · 36ml cốt · 120ml Tonic + lát cam',
        },
      ];
    }

    if (isCoolOrRain) {
      return [
        {
          titleVi: 'Phin Nóng Cà Phê Sữa Mật Ong / Cacao',
          titleEn: 'Hot Vietnamese Phin Comfort',
          whyVi: `Thời tiết dịu mát ${weather.tempC.toFixed(1)}°C${summary.kind === 'rain' ? ' có mưa' : ''} — Phin nóng đậm hậu cacao sưởi ấm tuyệt vời.`,
          whyEn: `Cool ${weather.tempC.toFixed(1)}°C weather calls for rich, honey-sweet hot Phin coffee.`,
          timerLink: '/dong-ho-pha-che?method=phin&dose=25&ratio=4&recipeTitle=Phin+Nong+Ngay+Mua',
          recipeSummary: '25g Robusta Honey · 100ml nước 95°C · nhỏ giọt 4 phút',
        },
        {
          titleVi: 'V60 Pour-Over Nóng Arabica Cầu Đất',
          titleEn: 'Warm Cau Dat V60 Pour-Over',
          whyVi: 'Hương thơm hoa nhài và caramel lan tỏa rõ nhất khi thưởng thức nóng ở 60–65°C trong không khí mát.',
          whyEn: 'Floral jasmine and caramel notes bloom vividly in cool air.',
          timerLink: '/dong-ho-pha-che?method=v60&dose=16&ratio=15&recipeTitle=V60+Am+Ap+Cau+Dat',
          recipeSummary: '16g Arabica Cầu Đất · 240ml nước 93°C · 02:45',
        },
      ];
    }

    return [
      {
        titleVi: 'V60 Đá (Japanese Iced Pour-Over)',
        titleEn: 'Japanese Flash-Brew V60',
        whyVi: `Thời tiết dễ chịu ${weather.tempC.toFixed(1)}°C — pha nhỏ giọt trực tiếp lên đá khóa trọn hương thơm tươi sáng.`,
        whyEn: `Pleasant ${weather.tempC.toFixed(1)}°C weather — flash-brewed pour-over locks aromatic clarity.`,
        timerLink: '/dong-ho-pha-che?method=v60&dose=18&ratio=14&recipeTitle=Japanese+Iced+V60',
        recipeSummary: '18g hạt rang sáng · 150ml nước 93°C + 100g đá',
      },
      {
        titleVi: 'Phin Sữa Đá Chuẩn Gu Sài Gòn',
        titleEn: 'Saigon Signature Iced Phin',
        whyVi: 'Cân bằng hoàn hảo giữa độ béo sữa đặc và hậu ngọt sạch của hạt rang mộc ROAR.',
        whyEn: 'Balanced body and clean cocoa finish for everyday focus.',
        timerLink: '/dong-ho-pha-che?method=phin&dose=25&ratio=4&recipeTitle=Phin+Sua+Da+ROAR',
        recipeSummary: '25g ROAR 70/30 · 95ml nước 95°C · 25ml sữa đặc',
      },
    ];
  }, [summary.kind, weather.apparentC, weather.tempC]);

  const pairedProducts = useMemo(() => {
    return (products || []).slice(0, 3);
  }, [products]);

  const focusSchedule = useMemo(() => {
    const firstCup = wakeHour + 1.5;
    const secondCup = wakeHour + 6;
    const cutoff = Math.min(18, wakeHour + 9);
    const fmt = (h: number) => {
      const hh = Math.floor(h) % 24;
      const mm = Math.round((h - Math.floor(h)) * 60);
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };
    const waterLiters = weather.tempC >= 31 ? '2.6 – 3.0L' : '2.0 – 2.4L';
    return {
      firstCup: fmt(firstCup),
      secondCup: fmt(secondCup),
      cutoff: fmt(cutoff),
      waterLiters,
    };
  }, [wakeHour, weather.tempC]);

  return (
    <div className="min-h-screen bg-[#F8F5EF] dark:bg-[#0E1714] text-[#1A1614] dark:text-[#F4EFE6] pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E4DDD0] dark:border-[#2C4238]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00552B] dark:text-[#C6A667]">
              LIVE OPEN-METEO WEATHER · BARISTA HUMIDITY DIAL-IN
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight">
              {isVi ? 'Cà Phê Theo Thời Tiết & Bù Trừ Độ Ẩm Máy Xay' : 'Weather-to-Brew & Humidity Dial-In Advisor'}
            </h1>
            <p className="mt-2 text-sm text-[#5A534B] dark:text-[#A9B8B0] max-w-2xl">
              {isVi
                ? 'Đọc nhiệt độ và độ ẩm thực tế tại khu vực của bạn để tự động khuyến nghị bù trừ cỡ xay Barista, chọn món hợp thời tiết và lập lịch uống cà phê tối ưu sự tỉnh táo.'
                : 'Uses live local temperature and relative humidity to calculate barista grind compensation, weather-matched drinks, and your daily focus caffeine window.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleUseGps}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4" />}
            {isVi ? 'Đo thời tiết tại vị trí của tôi' : 'Detect My Local Weather'}
          </button>
        </div>

        {/* City Selector Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {CITY_PRESETS.map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => setSelectedCityId(city.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
                selectedCityId === city.id
                  ? 'bg-[#00552B] text-white border-[#00552B]'
                  : 'bg-white dark:bg-[#16221D] border-[#D4C9B8] dark:border-[#2C4238] hover:border-[#00552B]'
              }`}
            >
              {city.label}
            </button>
          ))}
        </div>

        {/* Top Live Weather + Humidity Dial-In Banner */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Weather Telemetry Card */}
          <div className="lg:col-span-5 bg-[#0F231A] text-[#F8F5EF] border border-[#2C4238] rounded-xl p-6 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#C6A667]">
                  {weather.cityLabel} · {weather.fetchedAt}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-5xl font-bold font-mono tabular-nums">{weather.tempC.toFixed(1)}°C</span>
                  <span className="text-xs text-[#A9B8B0] font-mono tabular-nums">
                    {isVi ? `Cảm nhận ${weather.apparentC.toFixed(1)}°C` : `Feels ${weather.apparentC.toFixed(1)}°C`}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[#D6DFDA]">
                  {isVi ? summary.labelVi : summary.labelEn}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center text-[#C6A667] shrink-0">
                {summary.kind === 'rain' ? (
                  <CloudRain className="w-6 h-6" />
                ) : summary.kind === 'sun' ? (
                  <Sun className="w-6 h-6" />
                ) : (
                  <Cloud className="w-6 h-6" />
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10 text-xs">
              <div>
                <div className="text-[#A9B8B0] flex items-center gap-1">
                  <Droplets className="w-3.5 h-3.5 text-[#C6A667]" /> {isVi ? 'Độ ẩm' : 'Humidity'}
                </div>
                <div className="mt-1 text-xl font-bold font-mono tabular-nums">{weather.humidityPct}%</div>
              </div>
              <div>
                <div className="text-[#A9B8B0] flex items-center gap-1">
                  <Wind className="w-3.5 h-3.5 text-[#C6A667]" /> {isVi ? 'Gió' : 'Wind'}
                </div>
                <div className="mt-1 text-xl font-bold font-mono tabular-nums">{weather.windKmh.toFixed(0)} km/h</div>
              </div>
              <div>
                <div className="text-[#A9B8B0] flex items-center gap-1">
                  <Thermometer className="w-3.5 h-3.5 text-[#C6A667]" /> {isVi ? 'Lượng mưa' : 'Rain'}
                </div>
                <div className="mt-1 text-xl font-bold font-mono tabular-nums">{weather.precipitationMm.toFixed(1)} mm</div>
              </div>
            </div>
          </div>

          {/* Barista Humidity Grind Compensation */}
          <div className="lg:col-span-7 bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                <Sliders className="w-4 h-4" />
                {isVi ? 'Hiệu Chỉnh Máy Xay Theo Độ Ẩm Thời Gian Thực' : 'Real-Time Humidity Grind Calibration'}
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-[#6B6258] dark:text-[#9AA8A0]">
                RH {weather.humidityPct}%
              </span>
            </div>

            <div>
              <h2 className="text-xl font-bold">{isVi ? humidityDialIn.grindDeltaVi : humidityDialIn.grindDeltaEn}</h2>
              <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667] mt-1">
                {isVi ? humidityDialIn.statusVi : humidityDialIn.statusEn} · {isVi ? 'Nhiệt nước:' : 'Water Temp:'} {humidityDialIn.waterTempDelta}
              </p>
            </div>

            <p className="text-sm text-[#4A433C] dark:text-[#C8D3CD] leading-relaxed">
              {isVi ? humidityDialIn.doseNoteVi : humidityDialIn.doseNoteEn}
            </p>

            {/* Focus Window Mini Planner */}
            <div className="pt-4 border-t border-[#E4DDD0] dark:border-[#2C4238] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold">{isVi ? 'Giờ thức dậy hôm nay:' : 'Wake-up hour:'}</span>
                <select
                  value={wakeHour}
                  onChange={(e) => setWakeHour(Number(e.target.value))}
                  className="px-2.5 py-1 rounded border border-[#D4C9B8] dark:border-[#2C4238] bg-[#F8F5EF] dark:bg-[#0E1714] font-mono font-semibold"
                >
                  {[5, 6, 7, 8, 9, 10].map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}:00
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums">
                <span>
                  <strong className="text-[#00552B] dark:text-[#C6A667]">{isVi ? 'Ly 1:' : 'Cup 1:'}</strong> {focusSchedule.firstCup}
                </span>
                <span>
                  <strong className="text-[#00552B] dark:text-[#C6A667]">{isVi ? 'Ly 2:' : 'Cup 2:'}</strong> {focusSchedule.secondCup}
                </span>
                <span>
                  <strong>{isVi ? 'Ngưng nạp:' : 'Cutoff:'}</strong> {focusSchedule.cutoff}
                </span>
                <span>
                  <strong>{isVi ? 'Nước lọc:' : 'Hydration:'}</strong> {focusSchedule.waterLiters}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Weather-Matched Drink Pairings */}
        <div className="mt-8">
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Coffee className="w-5 h-5 text-[#00552B] dark:text-[#C6A667]" />
            {isVi ? `Gợi Ý Pha Chế Hợp Thời Tiết ${weather.cityLabel} Hôm Nay` : `Recommended Brews for ${weather.cityLabel} Today`}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {drinkRecommendations.map((rec) => (
              <div
                key={rec.titleVi}
                className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <h3 className="text-lg font-bold">{isVi ? rec.titleVi : rec.titleEn}</h3>
                  <p className="mt-1.5 text-sm text-[#5A534B] dark:text-[#A9B8B0]">{isVi ? rec.whyVi : rec.whyEn}</p>
                  <p className="mt-3 text-xs font-mono text-[#00552B] dark:text-[#C6A667] font-semibold">
                    {rec.recipeSummary}
                  </p>
                </div>
                <div className="flex items-center gap-3 pt-3 border-t border-[#E4DDD0] dark:border-[#2C4238]">
                  <Link
                    to={localePath(rec.timerLink)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Timer className="w-3.5 h-3.5" />
                    {isVi ? 'Pha ngay theo đồng hồ' : 'Start Guided Timer'}
                  </Link>
                  <Link
                    to={localePath('/tao-the-cong-thuc')}
                    className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
                  >
                    {isVi ? 'Tạo thẻ công thức →' : 'Create Recipe Card →'}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Matched ROAR Beans 1-Click Add to Cart */}
        {pairedProducts.length > 0 && (
          <div className="mt-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">
                {isVi ? 'Hạt Rang Mộc ROAR Phù Hợp Hôm Nay' : 'Matched ROAR Freshly Roasted Beans'}
              </h2>
              <Link to={localePath('/san-pham')} className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline">
                {isVi ? 'Xem tất cả sản phẩm →' : 'Shop all beans →'}
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {pairedProducts.map((p) => {
                const variant = p.variants?.[0];
                const priceVnd = Number(variant?.priceVnd || p.price_vnd || 0);
                const priceUsd = Number(variant?.priceUsd || p.price_usd || Math.round(priceVnd / 25000));
                return (
                  <div
                    key={p.id}
                    className="bg-white dark:bg-[#16221D] border border-[#E4DDD0] dark:border-[#2C4238] rounded-xl p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm line-clamp-2">{isVi ? p.name_vi : p.name_en}</div>
                      <div className="mt-1 text-sm font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                        {priceVnd.toLocaleString('vi-VN')}đ
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addToCart({
                          productId: p.id,
                          slug: p.slug,
                          sku: variant?.sku || p.sku,
                          nameVi: p.name_vi,
                          nameEn: p.name_en,
                          variantLabel: variant?.label || '250g',
                          unitPriceVnd: priceVnd,
                          unitPriceUsd: priceUsd,
                          category: p.category,
                          quantity: 1,
                          imageKey: variant?.imageKey || p.image_key || '',
                        });
                        showToast(isVi ? `Đã thêm ${p.name_vi} vào giỏ!` : `Added ${p.name_en} to cart!`);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-lg border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      {isVi ? 'Thêm nhanh vào giỏ' : 'Quick Add to Cart'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default WeatherBrewAdvisorPage;
