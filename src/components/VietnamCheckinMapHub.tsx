import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Award,
  Building2,
  Coffee,
  Home,
  Layers,
  LocateFixed,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  Tent,
  Users,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import {
  loadVietnamCheckins,
  submitVietnamCheckin,
  VIETNAM_COFFEE_CITIES,
  type VietnamCheckinEntry,
  type VietnamCityPin,
} from '../lib/engagementCloudService';
import { gameSound } from './games/RoarGamesSound';

type MapLayerMode = 'satellite' | 'terrain' | 'street';
type RegionFilter = 'all' | 'north' | 'central' | 'highlands' | 'south';
type BrewSpotType = 'home' | 'office' | 'partner_cafe' | 'outdoor';

const BREW_SPOTS: Array<{ id: BrewSpotType; vi: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'home', vi: 'Tại Nhà', en: 'Home Brew', icon: Home },
  { id: 'office', vi: 'Văn Phòng', en: 'Office Desk', icon: Building2 },
  { id: 'partner_cafe', vi: 'Quán Đối Tác ROAR', en: 'Partner Café', icon: Store },
  { id: 'outdoor', vi: 'Ngoài Trời / Du Lịch', en: 'Outdoor / Travel', icon: Tent },
];

const USER_CITIES_STORAGE_KEY = 'roar_map_user_cities_v1';

function loadUserVisitedCities(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(USER_CITIES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const VietnamCheckinMapHub: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const { user, setPendingVoucherCode, showToast } = useStore();
  const navigate = useNavigate();

  const [checkins, setCheckins] = useState<VietnamCheckinEntry[]>([]);
  const [selectedCity, setSelectedCity] = useState<VietnamCityPin>(VIETNAM_COFFEE_CITIES[8]); // TP.HCM default
  const [layerMode, setLayerMode] = useState<MapLayerMode>('satellite');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');
  const [fullscreen, setFullscreen] = useState<boolean>(false);

  const [displayName, setDisplayName] = useState<string>(user?.fullName || '');
  const [drinkName, setDrinkName] = useState<string>('Phin Sữa Đá Robusta Cư M\'gar');
  const [spotType, setSpotType] = useState<BrewSpotType>('home');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [justCheckedIn, setJustCheckedIn] = useState<boolean>(false);
  const [visitedCityIds, setVisitedCityIds] = useState<string[]>(() => loadUserVisitedCities());

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    loadVietnamCheckins().then(setCheckins);
  }, []);

  useEffect(() => {
    if (user?.fullName && !displayName) setDisplayName(user.fullName);
  }, [user]);

  const cityCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of VIETNAM_COFFEE_CITIES) map[c.id] = c.baseCount;
    for (const entry of checkins) {
      map[entry.cityId] = (map[entry.cityId] || 0) + 1;
    }
    return map;
  }, [checkins]);

  const filteredCities = useMemo(() => {
    if (regionFilter === 'all') return VIETNAM_COFFEE_CITIES;
    return VIETNAM_COFFEE_CITIES.filter((c) => c.region === regionFilter);
  }, [regionFilter]);

  const totalCheckins = useMemo(
    () => Object.values(cityCounts).reduce((a, b) => a + b, 0),
    [cityCounts]
  );

  const cityCheckins = useMemo(
    () => checkins.filter((c) => c.cityId === selectedCity.id),
    [checkins, selectedCity]
  );

  const topCities = useMemo(
    () =>
      [...VIETNAM_COFFEE_CITIES]
        .sort((a, b) => (cityCounts[b.id] || 0) - (cityCounts[a.id] || 0))
        .slice(0, 5),
    [cityCounts]
  );

  // Initialize Leaflet real-world imagery map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [15.6, 106.8],
      zoom: 5.5,
      minZoom: 4.5,
      maxZoom: 14,
      zoomControl: false,
      attributionControl: true,
    });

    const baseGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    baseLayerGroupRef.current = baseGroup;
    markersGroupRef.current = markersGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      baseLayerGroupRef.current = null;
      markersGroupRef.current = null;
    };
  }, []);

  // Switch real raster tile layers (Satellite Earth / Terrain Topo / Street OSM)
  useEffect(() => {
    const baseGroup = baseLayerGroupRef.current;
    if (!baseGroup) return;
    baseGroup.clearLayers();

    if (layerMode === 'satellite') {
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 18,
        attribution: 'Imagery © Esri, Earthstar Geographics',
      }).addTo(baseGroup);
      L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          opacity: 0.9,
        }
      ).addTo(baseGroup);
    } else if (layerMode === 'terrain') {
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 18,
        attribution: 'Topographic Map © Esri',
      }).addTo(baseGroup);
    } else {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap contributors',
      }).addTo(baseGroup);
    }
  }, [layerMode]);

  // Render interactive real-world city check-in markers & golden halo ring
  useEffect(() => {
    const map = mapRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    filteredCities.forEach((city) => {
      const isSelected = selectedCity.id === city.id;
      const count = cityCounts[city.id] || 0;
      const label = lang === 'vi' ? city.nameVi : city.nameEn;

      if (isSelected) {
        L.circle([city.latitude, city.longitude], {
          radius: 46000,
          color: '#C6A667',
          weight: 2,
          fillColor: '#C6A667',
          fillOpacity: 0.22,
        }).addTo(markersGroup);
      }

      const pinBg = isSelected ? '#C6A667' : '#00552B';
      const ringColor = isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.75)';

      const icon = L.divIcon({
        className: 'roar-checkin-map-marker',
        html: `
          <div style="display:flex;align-items:center;gap:6px;transform:translate(-9px,-50%);cursor:pointer;white-space:nowrap;">
            <span style="width:${isSelected ? 18 : 13}px;height:${isSelected ? 18 : 13}px;border-radius:9999px;background:${pinBg};border:2.5px solid ${ringColor};box-shadow:0 2px 8px rgba(0,0,0,0.55);display:inline-block;"></span>
            <span style="background:${isSelected ? '#111111' : 'rgba(0,45,27,0.92)'};color:${isSelected ? '#E8C984' : '#F8F5EF'};border:1px solid ${isSelected ? '#C6A667' : 'rgba(255,255,255,0.28)'};padding:2px 7px;border-radius:5px;font-size:${isSelected ? '11.5px' : '10.5px'};font-weight:${isSelected ? '700' : '600'};box-shadow:0 2px 6px rgba(0,0,0,0.45);font-family:'Be Vietnam Pro',sans-serif;">
              ${label} · ${count}
            </span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([city.latitude, city.longitude], { icon }).addTo(markersGroup);
      marker.on('click', () => {
        setSelectedCity(city);
        setDrinkName(city.signatureDrink);
        gameSound.playClick();
        map.flyTo([city.latitude, city.longitude], Math.max(map.getZoom(), 7.5), { duration: 0.65 });
      });

      marker.bindTooltip(
        `<div style="font-family:'Be Vietnam Pro',sans-serif;font-size:11px;"><strong>${label}</strong> (${count.toLocaleString('vi-VN')} ly ROAR)<br/><span>${city.signatureDrink}</span></div>`,
        { direction: 'top', offset: [0, -10] }
      );
    });
  }, [filteredCities, selectedCity, cityCounts, lang]);

  // Recalculate Leaflet viewport on fullscreen toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const tId = window.setTimeout(() => map.invalidateSize(), 180);
    return () => window.clearTimeout(tId);
  }, [fullscreen]);

  const handleSelectCity = (city: VietnamCityPin) => {
    setSelectedCity(city);
    setDrinkName(city.signatureDrink);
    gameSound.playClick();
    if (mapRef.current) {
      mapRef.current.flyTo([city.latitude, city.longitude], 7.5, { duration: 0.65 });
    }
  };

  const resetVietnamView = () => {
    if (mapRef.current) {
      mapRef.current.flyTo([15.6, 106.8], 5.5, { duration: 0.6 });
    }
  };

  const handleCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const spotMeta = BREW_SPOTS.find((s) => s.id === spotType) || BREW_SPOTS[0];
      const spotTag = lang === 'vi' ? spotMeta.vi : spotMeta.en;
      const baseNote = note.trim() || t(`Chào buổi sáng từ ${selectedCity.nameVi}!`, `Good morning from ${selectedCity.nameEn}!`);
      const { entry } = await submitVietnamCheckin({
        displayName: displayName.trim() || t('Người Yêu ROAR', 'ROAR Lover'),
        cityId: selectedCity.id,
        cityName: selectedCity.nameVi,
        drinkName: drinkName.trim() || selectedCity.signatureDrink,
        note: `[${spotTag}] ${baseNote}`,
      });
      setCheckins((prev) => [entry, ...prev]);
      setNote('');
      setJustCheckedIn(true);
      setPendingVoucherCode('ROARMAP10');

      if (!visitedCityIds.includes(selectedCity.id)) {
        const nextVisited = [...visitedCityIds, selectedCity.id];
        setVisitedCityIds(nextVisited);
        try {
          window.localStorage.setItem(USER_CITIES_STORAGE_KEY, JSON.stringify(nextVisited));
        } catch {
          // ignore
        }
      }

      gameSound.playWin();
      if (mapRef.current) {
        mapRef.current.flyTo([selectedCity.latitude, selectedCity.longitude], 8.5, { duration: 0.65 });
      }
      showToast(
        t(
          `Đã thắp sáng ${selectedCity.nameVi} (${spotTag})! Tặng bạn mã ROARMAP10 (-10%)`,
          `Lit up ${selectedCity.nameEn} (${spotTag})! Code ROARMAP10 (10% OFF) saved!`
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <section className="rounded-2xl bg-[#0B140F] text-[#F8F5EF] p-6 sm:p-8 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#E8C984]">
            {t('Bản đồ vệ tinh cộng đồng trực tiếp · 12 tỉnh thành Việt Nam', 'Live Community Satellite Map · 12 Vietnamese Cities')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-balance">
            {t('Bản Đồ Người Uống ROAR Khắp Việt Nam', 'ROAR Coffee Drinkers Across Vietnam')}
          </h2>
          <p className="text-sm text-[#F8F5EF]/75 leading-relaxed">
            {t(
              'Chạm trực tiếp vào tỉnh thành trên bản đồ vệ tinh thật để Check-in ly cà phê của bạn và nhận ngay mã ưu đãi ROARMAP10 (-10%) cho đơn hàng kế tiếp.',
              'Tap any city directly on the real satellite map to check in your ROAR cup and unlock an instant 10% OFF code (ROARMAP10).'
            )}
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="px-4 py-3 rounded-xl bg-white/5 border border-[#C6A667]/30 text-center">
            <div className="text-2xl font-extrabold text-[#E8C984] tabular-nums">
              {totalCheckins.toLocaleString('vi-VN')}
            </div>
            <div className="text-[11px] text-white/70">
              {t('Ly ROAR đã check-in', 'Cups Checked In')}
            </div>
          </div>
          <div className="px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-center">
            <div className="text-2xl font-extrabold text-emerald-300 tabular-nums">12</div>
            <div className="text-[11px] text-white/70">
              {t('Điểm cầu nổi bật', 'Active Cities')}
            </div>
          </div>
        </div>
      </section>

      {/* Real-World Imagery Map + Check-in Panel */}
      <div
        className={`${
          fullscreen
            ? 'fixed inset-0 z-50 bg-[#F8F5EF] dark:bg-[#0E1512] p-4 sm:p-6 overflow-y-auto'
            : ''
        }`}
      >
        <div
          className={`grid grid-cols-1 lg:grid-cols-12 gap-6 items-start ${
            fullscreen ? 'max-w-[1360px] mx-auto' : ''
          }`}
        >
          {/* Left 6 Cols: Real Leaflet Satellite / Terrain / Street Map (same standard as VietnamOriginMap) */}
          <div className="lg:col-span-6 rounded-2xl bg-[#003D25] text-[#F8F5EF] border border-[#C6A667]/30 p-4 sm:p-5 flex flex-col justify-between gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 z-10">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#C6A667] font-semibold">
                  {t('Bản đồ Vệ tinh Thực tế · Check-in Toàn quốc', 'Real Satellite Imagery · Nationwide Check-ins')}
                </p>
                <p className="text-xs text-[#F8F5EF]/75 mt-0.5 tabular-nums">
                  {lang === 'vi' ? selectedCity.nameVi : selectedCity.nameEn} ·{' '}
                  {selectedCity.latitude.toFixed(4)}°N, {selectedCity.longitude.toFixed(4)}°E
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => mapRef.current?.zoomIn()}
                  aria-label="Zoom in"
                  className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => mapRef.current?.zoomOut()}
                  aria-label="Zoom out"
                  className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={resetVietnamView}
                  aria-label="Reset map view"
                  title={t('Toàn cảnh Việt Nam', 'Full Vietnam View')}
                  className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreen((f) => !f)}
                  aria-label="Toggle fullscreen"
                  className="w-8 h-8 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Real Layer Switcher + Focus Selected City */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="inline-flex items-center gap-1 bg-[#002818] p-1 rounded-lg border border-white/15">
                <Layers className="w-3.5 h-3.5 text-[#C6A667] mx-1" />
                {(
                  [
                    { id: 'satellite', vi: 'Ảnh Vệ Tinh Thật', en: 'Satellite Earth' },
                    { id: 'terrain', vi: 'Địa Hình Cao Độ', en: 'Terrain Topo' },
                    { id: 'street', vi: 'Bản Đồ Hành Chính', en: 'Street Map' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setLayerMode(m.id)}
                    className={`px-2 py-1 rounded transition-colors cursor-pointer whitespace-nowrap ${
                      layerMode === m.id ? 'bg-[#C6A667] text-[#111111] font-semibold' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {t(m.vi, m.en)}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleSelectCity(selectedCity)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[#C6A667] cursor-pointer whitespace-nowrap"
              >
                <LocateFixed className="w-3 h-3" />
                <span>{t('Phóng to điểm đang chọn', 'Focus selected city')}</span>
              </button>
            </div>

            {/* Interactive Real-World Leaflet Map Container */}
            <div
              ref={mapContainerRef}
              className={`w-full rounded-lg overflow-hidden border border-[#C6A667]/30 bg-[#0b1f16] z-0 ${
                fullscreen ? 'h-[500px] lg:h-[600px]' : 'h-[420px] lg:h-[490px]'
              }`}
            />

            {/* Region Filter & Quick City Selector */}
            <div className="space-y-2.5 z-10">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F8F5EF]/80">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#C6A667] ring-1 ring-white" />
                    {t('Đang chọn', 'Selected')}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#00552B] ring-1 ring-white" />
                    {t('Điểm cầu ROAR', 'ROAR City Pin')}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'all', vi: 'Tất cả (12)', en: 'All (12)' },
                      { id: 'north', vi: 'Bắc', en: 'North' },
                      { id: 'central', vi: 'Trung', en: 'Central' },
                      { id: 'highlands', vi: 'Tây Nguyên', en: 'Highlands' },
                      { id: 'south', vi: 'Nam', en: 'South' },
                    ] as const
                  ).map((z) => (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setRegionFilter(z.id)}
                      className={`px-2 py-0.5 rounded text-[10.5px] cursor-pointer whitespace-nowrap ${
                        regionFilter === z.id ? 'bg-white text-[#003D25] font-semibold' : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {t(z.vi, z.en)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {filteredCities.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCity(c)}
                    className={`px-2.5 py-1 rounded text-[11px] cursor-pointer transition-colors whitespace-nowrap ${
                      selectedCity.id === c.id
                        ? 'bg-[#C6A667] text-[#111111] font-semibold'
                        : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    {lang === 'vi' ? c.nameVi : c.nameEn}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right 6 Cols: Selected City Check-in Form + Top 5 Cities + Live Feed */}
          <div className="lg:col-span-6 space-y-5">
            {/* Check-in Card */}
            <form
              onSubmit={handleCheckin}
              className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
                    {t(`Check-in tại ${selectedCity.nameVi}`, `Check in · ${selectedCity.nameEn}`)}
                  </p>
                  <h3 className="text-lg font-bold text-[#202020] dark:text-[#F1EFEA] tabular-nums">
                    {t(
                      `${(cityCounts[selectedCity.id] || 0).toLocaleString('vi-VN')} ly ROAR tại ${selectedCity.nameVi}`,
                      `${(cityCounts[selectedCity.id] || 0).toLocaleString()} ROAR cups in ${selectedCity.nameEn}`
                    )}
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
                  {t('Gu phổ biến:', 'Top pick:')} {selectedCity.signatureDrink}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={t('Tên hiển thị của bạn', 'Your display name')}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
                />
                <input
                  type="text"
                  required
                  value={drinkName}
                  onChange={(e) => setDrinkName(e.target.value)}
                  placeholder={t('Món ROAR bạn đang thưởng thức', 'Your ROAR cup')}
                  className="px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
                />
              </div>

              {/* Brew Spot Selector + Thổ Địa Cà Phê Progress */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">
                    {t('Không gian thưởng thức của bạn:', 'Your Brew Spot:')}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#00552B] dark:text-[#E8CA86]">
                    <Award className="w-3.5 h-3.5" />
                    {visitedCityIds.length >= 5
                      ? t(`Đại Sứ ROAR (${visitedCityIds.length}/12 tỉnh)`, `ROAR Ambassador (${visitedCityIds.length}/12)`)
                      : visitedCityIds.length >= 2
                        ? t(`Phượt Thủ Cà Phê (${visitedCityIds.length}/12 tỉnh)`, `Coffee Explorer (${visitedCityIds.length}/12)`)
                        : t(`Huy hiệu Thổ Địa (${visitedCityIds.length}/12 tỉnh)`, `Local Guide Badge (${visitedCityIds.length}/12)`)}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {BREW_SPOTS.map((spot) => {
                    const Icon = spot.icon;
                    const active = spotType === spot.id;
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => setSpotType(spot.id)}
                        className={`px-2.5 py-2 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1.5 border cursor-pointer transition ${
                          active
                            ? 'bg-[#00552B] text-white border-[#00552B]'
                            : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020]/75 dark:text-white/75 border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t(spot.vi, spot.en)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  maxLength={160}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t(`Gửi lời chào buổi sáng từ ${selectedCity.nameVi}...`, `Morning note from ${selectedCity.nameEn}...`)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 text-sm text-[#202020] dark:text-[#F1EFEA]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50 whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? t('Đang gửi...', 'Sending...') : t('Thắp sáng bản đồ (-10%)', 'Check-in (-10%)')}
                </button>
              </div>

              {justCheckedIn && (
                <div className="rounded-xl bg-[#00552B]/10 dark:bg-[#C6A667]/15 border border-[#00552B]/25 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    {t('Đã tặng mã ROARMAP10 (-10%) vào giỏ hàng của bạn!', 'ROARMAP10 (10% OFF) saved to your cart!')}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate(localePath('/shop'))}
                    className="px-3 py-1.5 rounded-lg bg-[#00552B] text-white font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {t('Mua hạt ngay', 'Shop Now')}
                  </button>
                </div>
              )}
            </form>

            {/* Top 5 Coffee Cities Monthly Leaderboard */}
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  {t('Top 5 Tỉnh/Thành Nghiện ROAR Nhất Tháng', 'Top 5 ROAR Cities This Month')}
                </h3>
                <span className="text-[10.5px] font-mono text-[#202020]/55 dark:text-white/55 tabular-nums">
                  {totalCheckins.toLocaleString('vi-VN')} {t('ly', 'cups')}
                </span>
              </div>
              <div className="space-y-2">
                {topCities.map((c, idx) => {
                  const cnt = cityCounts[c.id] || 0;
                  const topMax = cityCounts[topCities[0]?.id] || 1;
                  const barPct = Math.max(12, Math.round((cnt / topMax) * 100));
                  const sharePct = totalCheckins > 0 ? ((cnt / totalCheckins) * 100).toFixed(1) : '0';
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                  const isSel = selectedCity.id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCity(c)}
                      className={`w-full rounded-xl p-2.5 border text-left transition-colors cursor-pointer space-y-1.5 ${
                        isSel
                          ? 'bg-[#00552B] text-white border-[#00552B]'
                          : 'bg-[#F8F5EF] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10 hover:border-[#00552B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold truncate">
                          <span className="mr-1.5">{medal}</span>
                          {lang === 'vi' ? c.nameVi : c.nameEn}
                        </span>
                        <span className="font-mono text-[11px] font-bold tabular-nums shrink-0">
                          {cnt.toLocaleString('vi-VN')} ({sharePct}%)
                        </span>
                      </div>
                      <div className={`h-1.5 rounded-full overflow-hidden ${isSel ? 'bg-white/20' : 'bg-[#202020]/10 dark:bg-white/10'}`}>
                        <div
                          className={`h-full rounded-full ${isSel ? 'bg-[#E8CA86]' : 'bg-[#00552B] dark:bg-[#C6A667]'}`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Check-in Stream */}
            <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#202020]/80 dark:text-[#F1EFEA]/80 flex items-center gap-1.5">
                  <Coffee className="w-4 h-4 text-[#C6A667]" />
                  {t('Nhật ký check-in mới nhất toàn quốc', 'Latest Nationwide Check-ins')}
                </h3>
                <span className="text-[11px] text-[#00552B] dark:text-[#C6A667]">
                  {cityCheckins.length > 0
                    ? t(`${cityCheckins.length} bài gần đây ở ${selectedCity.nameVi}`, `${cityCheckins.length} recent in ${selectedCity.nameEn}`)
                    : ''}
                </span>
              </div>
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {checkins.slice(0, 12).map((item) => (
                  <div
                    key={item.checkinId}
                    className="rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA]">
                        {item.displayName}{' '}
                        <span className="font-normal text-[#00552B] dark:text-[#C6A667]">
                          · {item.cityName}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[#202020]/80 dark:text-[#F1EFEA]/80">
                        {item.drinkName}
                      </div>
                      {item.note && (
                        <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">{item.note}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
