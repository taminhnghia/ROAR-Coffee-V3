import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, LocateFixed, MapPin, Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore, type CoffeeOrigin } from '../context/StoreContext';
import { MediaImage } from './MediaImage';

interface VietnamOriginMapProps {
  compact?: boolean;
}

type MapLayerMode = 'satellite' | 'terrain' | 'street';
type MacroZone = 'all' | 'tay_nguyen' | 'tay_bac' | 'mien_trung' | 'dong_nam_bo';

const ZONE_SLUGS: Record<Exclude<MacroZone, 'all'>, string[]> = {
  tay_nguyen: ['dak-lak', 'lam-dong', 'gia-lai', 'dak-nong', 'kon-tum'],
  tay_bac: ['son-la', 'dien-bien'],
  mien_trung: ['quang-tri', 'nghe-an'],
  dong_nam_bo: ['dong-nai'],
};

const REGION_DETAILS: Record<
  string,
  {
    zoneVi: string;
    zoneEn: string;
    harvestVi: string;
    harvestEn: string;
    soilVi: string;
    soilEn: string;
    climateVi: string;
    climateEn: string;
  }
> = {
  'dak-lak': {
    zoneVi: 'Tây Nguyên',
    zoneEn: 'Central Highlands',
    harvestVi: 'Tháng 11 – Tháng 1',
    harvestEn: 'Nov – Jan',
    soilVi: 'Đất đỏ bazan tơi xốp giàu khoáng chất',
    soilEn: 'Deep mineral-rich red basaltic soil',
    climateVi: 'Nhiệt đới cao nguyên, 2 mùa mưa nắng rõ rệt',
    climateEn: 'Highland tropical with distinct wet/dry seasons',
  },
  'lam-dong': {
    zoneVi: 'Tây Nguyên',
    zoneEn: 'Central Highlands',
    harvestVi: 'Tháng 11 – Tháng 2',
    harvestEn: 'Nov – Feb',
    soilVi: 'Đất feralit nâu đỏ & đất bazan núi cao',
    soilEn: 'Highland ferralic & red-brown basaltic soil',
    climateVi: 'Ôn hòa quanh năm (15–24°C), sương mù sáng sớm',
    climateEn: 'Cool mountain climate (15–24°C), morning mist',
  },
  'gia-lai': {
    zoneVi: 'Tây Nguyên',
    zoneEn: 'Central Highlands',
    harvestVi: 'Tháng 11 – Tháng 1',
    harvestEn: 'Nov – Jan',
    soilVi: 'Đất đỏ bazan cao nguyên Pleiku',
    soilEn: 'Pleiku plateau red basaltic soil',
    climateVi: 'Nắng khô ổn định thuận lợi phơi giàn',
    climateEn: 'Dry sunny winter ideal for raised-bed drying',
  },
  'dak-nong': {
    zoneVi: 'Tây Nguyên',
    zoneEn: 'Central Highlands',
    harvestVi: 'Tháng 11 – Tháng 2',
    harvestEn: 'Nov – Feb',
    soilVi: 'Đất bazan nâu đỏ & cao nguyên M’Nông',
    soilEn: 'M’Nông plateau weathered basalt',
    climateVi: 'Đêm mát độ ẩm cao, quả chín chậm ngọt vị',
    climateEn: 'Cool nights slow maturation and boost sweetness',
  },
  'kon-tum': {
    zoneVi: 'Tây Nguyên',
    zoneEn: 'Central Highlands',
    harvestVi: 'Tháng 11 – Tháng 2',
    harvestEn: 'Nov – Feb',
    soilVi: 'Đất phù sa cổ Đắk Hà & đất núi cao Măng Đen',
    soilEn: 'Đắk Hà valley alluvium & Măng Đen highland loam',
    climateVi: 'Bắc Tây Nguyên, tiểu vùng Măng Đen mát quanh năm',
    climateEn: 'Northern Highlands with cool Măng Đen microclimate',
  },
  'son-la': {
    zoneVi: 'Tây Bắc',
    zoneEn: 'Northwest Mountains',
    harvestVi: 'Tháng 10 – Tháng 1',
    harvestEn: 'Oct – Jan',
    soilVi: 'Đất feralit trên núi đá vôi độ dốc cao',
    soilEn: 'Limestone mountain ferralic slopes',
    climateVi: 'Chênh lệch nhiệt độ ngày – đêm lớn, mùa đông lạnh',
    climateEn: 'Wide diurnal range with crisp winter mornings',
  },
  'dien-bien': {
    zoneVi: 'Tây Bắc',
    zoneEn: 'Northwest Mountains',
    harvestVi: 'Tháng 11 – Tháng 2',
    harvestEn: 'Nov – Feb',
    soilVi: 'Đất đỏ vàng vùng núi Mường Ảng',
    soilEn: 'Mường Ảng mountain red-yellow loam',
    climateVi: 'Khí hậu núi cao Tây Bắc mát mẻ',
    climateEn: 'Cool Northwest highland valley climate',
  },
  'quang-tri': {
    zoneVi: 'Bắc Trung Bộ',
    zoneEn: 'North Central Coast',
    harvestVi: 'Tháng 10 – Tháng 1',
    harvestEn: 'Oct – Jan',
    soilVi: 'Đất bazan thung lũng Khe Sanh – Trường Sơn',
    soilEn: 'Khe Sanh – Trường Sơn volcanic foothill soil',
    climateVi: 'Giao thoa gió Lào và không khí lạnh sườn Đông Trường Sơn',
    climateEn: 'Monsoon transition along eastern Trường Sơn range',
  },
  'nghe-an': {
    zoneVi: 'Bắc Trung Bộ',
    zoneEn: 'North Central',
    harvestVi: 'Tháng 10 – Tháng 12',
    harvestEn: 'Oct – Dec',
    soilVi: 'Đất đỏ bazan Phủ Quỳ cổ',
    soilEn: 'Historic Phủ Quỳ red basalt plateau',
    climateVi: 'Nhiệt đới gió mùa Bắc Trung Bộ',
    climateEn: 'North Central tropical monsoon belt',
  },
  'dong-nai': {
    zoneVi: 'Đông Nam Bộ',
    zoneEn: 'Southeast Belt',
    harvestVi: 'Cuối tháng 10 – Tháng 12',
    harvestEn: 'Late Oct – Dec',
    soilVi: 'Đất bazan đen & nâu vùng thấp Long Khánh',
    soilEn: 'Lowland dark & brown basalt around Long Khánh',
    climateVi: 'Nhiệt đới cận xích đạo, thu hoạch sớm',
    climateEn: 'Warm equatorial lowland yielding early harvest',
  },
};

export const VietnamOriginMap: React.FC<VietnamOriginMapProps> = ({ compact = false }) => {
  const { lang, t, localePath } = useI18n();
  const { origins } = useStore();
  const [selectedSlug, setSelectedSlug] = useState<string>('dak-lak');
  const [layerMode, setLayerMode] = useState<MapLayerMode>('satellite');
  const [zoneFilter, setZoneFilter] = useState<MacroZone>('all');
  const [fullscreen, setFullscreen] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);

  const filteredOrigins = useMemo(() => {
    if (zoneFilter === 'all') return origins;
    const allowed = new Set(ZONE_SLUGS[zoneFilter] || []);
    return origins.filter((o) => allowed.has(o.slug));
  }, [origins, zoneFilter]);

  const selectedOrigin: CoffeeOrigin | undefined = useMemo(
    () => origins.find((o) => o.slug === selectedSlug) || filteredOrigins[0] || origins[0],
    [origins, filteredOrigins, selectedSlug]
  );

  // Initialize Leaflet real-world imagery map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialZoom = typeof window !== 'undefined' && window.innerWidth < 640 ? 4.5 : 5;
    const map = L.map(mapContainerRef.current, {
      center: [16.0, 106.5],
      zoom: initialZoom,
      zoomSnap: 0.25,
      minZoom: 4.25,
      maxZoom: 14,
      zoomControl: false,
      attributionControl: true,
    });

    const baseGroup = L.layerGroup().addTo(map);
    const markersGroup = L.layerGroup().addTo(map);

    mapRef.current = map;
    baseLayerGroupRef.current = baseGroup;
    markersGroupRef.current = markersGroup;

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && mapContainerRef.current) {
      ro = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
      });
      ro.observe(mapContainerRef.current);
    }

    return () => {
      ro?.disconnect();
      map.remove();
      mapRef.current = null;
      baseLayerGroupRef.current = null;
      markersGroupRef.current = null;
    };
  }, []);

  // Switch real raster tile layers (Satellite Earth Photography / Terrain Topo / Standard OSM)
  useEffect(() => {
    const baseGroup = baseLayerGroupRef.current;
    if (!baseGroup) return;
    baseGroup.clearLayers();

    if (layerMode === 'satellite') {
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 18,
        attribution: 'Imagery © Esri',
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
        attribution: 'Topographic © Esri',
      }).addTo(baseGroup);
    } else {
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(baseGroup);
    }
  }, [layerMode]);

  // Render region markers & selection radius circle on the real map
  useEffect(() => {
    const map = mapRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    filteredOrigins.forEach((origin) => {
      const isSelected = selectedOrigin?.slug === origin.slug;
      const confirmed = origin.sourcing_status === 'confirmed_sourcing';
      const label = lang === 'vi' ? origin.region_name_vi : origin.region_name_en;

      if (isSelected) {
        L.circle([origin.latitude, origin.longitude], {
          radius: 52000,
          color: confirmed ? '#C6A667' : '#FFFFFF',
          weight: 2,
          fillColor: confirmed ? '#C6A667' : '#00552B',
          fillOpacity: 0.22,
        }).addTo(markersGroup);
      }

      const pinBg = confirmed ? '#C6A667' : '#00552B';
      const ringColor = isSelected ? '#FFFFFF' : 'rgba(255,255,255,0.65)';
      const tooltipTag = confirmed ? t('Vùng thu mua trọng tâm ROAR', 'ROAR Sourcing Focus') : t('Vùng địa lý cà phê Việt Nam', 'Coffee Geography');

      const icon = L.divIcon({
        className: 'roar-map-marker',
        html: `
          <div style="display:flex;align-items:center;gap:5px;transform:translate(-8px,-50%);cursor:pointer;white-space:nowrap;">
            <span style="width:${isSelected ? 15 : 11}px;height:${isSelected ? 15 : 11}px;border-radius:9999px;background:${pinBg};border:2px solid ${ringColor};box-shadow:0 2px 6px rgba(0,0,0,0.55);display:inline-block;"></span>
            <span style="background:${isSelected ? '#111111' : 'rgba(0,45,27,0.9)'};color:${isSelected ? '#C6A667' : '#F8F5EF'};border:1px solid ${isSelected ? '#C6A667' : 'rgba(255,255,255,0.28)'};padding:1px 6px;border-radius:4px;font-size:${isSelected ? '11px' : '10px'};font-weight:${isSelected ? '700' : '600'};box-shadow:0 2px 5px rgba(0,0,0,0.45);font-family:'Be Vietnam Pro',sans-serif;">
              ${label}
            </span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([origin.latitude, origin.longitude], { icon }).addTo(markersGroup);
      marker.on('click', () => {
        setSelectedSlug(origin.slug);
        map.flyTo([origin.latitude, origin.longitude], Math.max(map.getZoom(), 7.5), { duration: 0.65 });
      });

      marker.bindTooltip(
        `<div style="font-family:'Be Vietnam Pro',sans-serif;font-size:11px;"><strong>${label}</strong><br/><span>${origin.elevation} · ${tooltipTag}</span></div>`,
        { direction: 'top', offset: [0, -8] }
      );
    });
  }, [filteredOrigins, selectedOrigin, lang, t]);

  // Recalculate container size when fullscreen changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const tId = window.setTimeout(() => map.invalidateSize(), 180);
    return () => window.clearTimeout(tId);
  }, [fullscreen]);

  const handleSelectRegion = (origin: CoffeeOrigin) => {
    setSelectedSlug(origin.slug);
    if (mapRef.current) {
      mapRef.current.flyTo([origin.latitude, origin.longitude], 7.5, { duration: 0.65 });
    }
  };

  const resetVietnamView = () => {
    if (mapRef.current) {
      const targetZoom = typeof window !== 'undefined' && window.innerWidth < 640 ? 4.5 : 5;
      mapRef.current.flyTo([16.0, 106.5], targetZoom, { duration: 0.55 });
    }
  };

  const extra = selectedOrigin ? REGION_DETAILS[selectedOrigin.slug] : undefined;
  const localityChips = selectedOrigin
    ? (lang === 'vi' ? selectedOrigin.localities_vi : selectedOrigin.localities_en)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  return (
    <div
      className={`${
        fullscreen
          ? 'fixed inset-0 z-50 bg-[#F8F5EF] dark:bg-[#0E1512] p-3 sm:p-5 overflow-y-auto flex items-center'
          : 'bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden shadow-xs'
      }`}
    >
      <div
        className={`grid grid-cols-1 lg:grid-cols-12 w-full ${
          fullscreen
            ? 'max-w-[1360px] mx-auto bg-white dark:bg-[#16221C] rounded-xl border border-[#202020]/10 dark:border-white/10 overflow-hidden'
            : ''
        }`}
      >
        {/* Real-World Imagery Map Panel */}
        <div className="lg:col-span-6 bg-[#003D25] text-[#F8F5EF] relative flex flex-col p-3 sm:p-3.5 gap-2">
          {/* Single Compact Toolbar: Layer Mode + Controls */}
          <div className="flex items-center justify-between gap-1.5 z-10">
            <div className="inline-flex items-center gap-0.5 bg-[#002818] p-0.5 rounded-lg border border-white/15 min-w-0 overflow-x-auto no-scrollbar">
              <Layers className="w-3.5 h-3.5 text-[#C6A667] mx-1 shrink-0 hidden sm:block" />
              {(
                [
                  { id: 'satellite', vi: 'Vệ tinh', en: 'Satellite' },
                  { id: 'terrain', vi: 'Địa hình', en: 'Terrain' },
                  { id: 'street', vi: 'Hành chính', en: 'Street' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLayerMode(m.id)}
                  className={`px-2 py-1 rounded text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                    layerMode === m.id ? 'bg-[#C6A667] text-[#111111] font-semibold' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {t(m.vi, m.en)}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {selectedOrigin && (
                <button
                  type="button"
                  onClick={() => handleSelectRegion(selectedOrigin)}
                  aria-label={t('Phóng to vùng đang chọn', 'Focus selected region')}
                  title={t('Phóng to vùng đang chọn', 'Focus selected region')}
                  className="h-7 px-2 rounded bg-white/10 hover:bg-white/20 text-[#C6A667] inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{t('Định vị', 'Focus')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn()}
                aria-label="Zoom in"
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut()}
                aria-label="Zoom out"
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetVietnamView}
                aria-label="Reset map view"
                title={t('Toàn cảnh Việt Nam', 'Full Vietnam View')}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setFullscreen((f) => !f)}
                aria-label="Toggle fullscreen"
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Interactive Leaflet Real Map Container */}
          <div
            ref={mapContainerRef}
            className={`w-full rounded-lg overflow-hidden border border-[#C6A667]/30 bg-[#0b1f16] z-0 ${
              fullscreen ? 'h-[48vh] lg:h-[64vh]' : 'h-[215px] sm:h-[260px] lg:flex-1 lg:min-h-[345px]'
            }`}
          />

          {/* Compact Macro Zone Filter + Horizontal/Compact Region Strip */}
          <div className="space-y-1.5 z-10">
            <div className="flex items-center justify-between gap-2 text-[10.5px]">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x min-w-0">
                {(
                  [
                    { id: 'all', vi: 'Tất cả (10)', en: 'All (10)' },
                    { id: 'tay_nguyen', vi: 'Tây Nguyên', en: 'Highlands' },
                    { id: 'tay_bac', vi: 'Tây Bắc', en: 'Northwest' },
                    { id: 'mien_trung', vi: 'Miền Trung', en: 'Central' },
                    { id: 'dong_nam_bo', vi: 'Đông Nam Bộ', en: 'Southeast' },
                  ] as const
                ).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setZoneFilter(z.id)}
                    className={`px-2 py-0.5 rounded whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      zoneFilter === z.id ? 'bg-white text-[#003D25] font-semibold' : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    {t(z.vi, z.en)}
                  </button>
                ))}
              </div>

              <div className="hidden sm:flex items-center gap-2.5 text-[10px] text-[#F8F5EF]/80 shrink-0">
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-[#C6A667] ring-1 ring-white" />
                  {t('ROAR', 'ROAR')}
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span className="w-2 h-2 rounded-full bg-[#00552B] ring-1 ring-white" />
                  {t('Vùng VN', 'VN Region')}
                </span>
              </div>
            </div>

            <div className="flex overflow-x-auto no-scrollbar touch-pan-x sm:flex-wrap gap-1.5 pb-0.5 sm:pb-0">
              {filteredOrigins.map((o) => (
                <button
                  key={o.slug}
                  type="button"
                  onClick={() => handleSelectRegion(o)}
                  className={`px-2.5 py-1 rounded text-[11px] cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    selectedOrigin?.slug === o.slug
                      ? 'bg-[#C6A667] text-[#111111] font-semibold shadow-xs'
                      : 'bg-white/10 text-white/90 hover:bg-white/20'
                  }`}
                >
                  {lang === 'vi' ? o.region_name_vi : o.region_name_en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Detailed Region Information Panel — Viewport-Fitted */}
        {selectedOrigin && (
          <div className="lg:col-span-6 p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 bg-white dark:bg-[#16221C] min-w-0">
            <div className="space-y-2.5">
              {/* Compact Visual Banner with Title & GPS Overlay */}
              <div className="relative h-[108px] sm:h-[126px] rounded-lg overflow-hidden bg-[#0E1512]">
                <MediaImage
                  imageKey={selectedOrigin.image_key}
                  alt={lang === 'vi' ? selectedOrigin.region_name_vi : selectedOrigin.region_name_en}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
                <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/55 backdrop-blur-xs text-[10px] font-semibold text-[#F8F5EF]">
                    <MapPin className="w-3 h-3 text-[#C6A667] shrink-0" />
                    <span className="truncate">
                      {selectedOrigin.sourcing_status === 'confirmed_sourcing'
                        ? t('Vùng thu mua trọng tâm ROAR', 'ROAR Sourcing Focus')
                        : t('Hồ sơ vùng trồng Việt Nam', 'Vietnam Origin Profile')}
                    </span>
                  </span>
                  {extra && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#C6A667] text-[#111111] shrink-0">
                      {lang === 'vi' ? extra.zoneVi : extra.zoneEn}
                    </span>
                  )}
                </div>
                <div className="absolute inset-x-0 bottom-0 px-3 pb-2.5 pt-4 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-lg sm:text-xl font-bold text-white leading-tight truncate">
                      {lang === 'vi' ? selectedOrigin.region_name_vi : selectedOrigin.region_name_en}
                    </h3>
                    <p className="text-[10px] text-white/75 truncate">{selectedOrigin.photo_attribution}</p>
                  </div>
                  <span className="font-mono text-[10px] text-white/85 bg-black/45 px-1.5 py-0.5 rounded tabular-nums shrink-0">
                    {selectedOrigin.latitude.toFixed(2)}°N, {selectedOrigin.longitude.toFixed(2)}°E
                  </span>
                </div>
              </div>

              {/* Sub-regions / Districts (single scrollable strip on mobile) */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar touch-pan-x sm:flex-wrap">
                <span className="text-[10.5px] text-[#202020]/55 dark:text-[#F1EFEA]/55 shrink-0 mr-0.5">
                  {t('Tiểu vùng:', 'Districts:')}
                </span>
                {localityChips.map((loc) => (
                  <span
                    key={loc}
                    className="text-[10.5px] px-2 py-0.5 rounded bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 text-[#202020]/85 dark:text-[#F1EFEA]/85 font-medium whitespace-nowrap shrink-0"
                  >
                    {loc}
                  </span>
                ))}
              </div>

              {/* Concise Characteristics */}
              <p className="text-xs text-[#202020]/85 dark:text-[#F1EFEA]/85 leading-relaxed line-clamp-2 sm:line-clamp-3">
                {lang === 'vi' ? selectedOrigin.characteristics_vi : selectedOrigin.characteristics_en}
              </p>

              {/* Unified 6-Metric Agronomy & Terroir Grid (2x3 mobile, 3x2 desktop) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2.5 gap-y-2 p-2.5 rounded-lg bg-[#F8F5EF]/80 dark:bg-[#0E1512] border border-[#202020]/8 dark:border-white/10 text-[11px]">
                <div className="min-w-0">
                  <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Độ cao', 'Elevation')}</span>
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] tabular-nums line-clamp-1">{selectedOrigin.elevation}</span>
                </div>
                {extra && (
                  <div className="min-w-0">
                    <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Mùa thu hoạch', 'Harvest')}</span>
                    <span className="font-semibold text-[#00552B] dark:text-[#C6A667] line-clamp-1">{lang === 'vi' ? extra.harvestVi : extra.harvestEn}</span>
                  </div>
                )}
                <div className="min-w-0">
                  <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Giống cà phê', 'Varieties')}</span>
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">{selectedOrigin.varieties}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Sơ chế', 'Processing')}</span>
                  <span className="font-semibold text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">{selectedOrigin.processing_methods}</span>
                </div>
                {extra && (
                  <div className="min-w-0">
                    <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Thổ nhưỡng', 'Soil')}</span>
                    <span className="font-medium text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">{lang === 'vi' ? extra.soilVi : extra.soilEn}</span>
                  </div>
                )}
                {extra && (
                  <div className="min-w-0">
                    <span className="text-[10px] text-[#202020]/55 dark:text-[#F1EFEA]/55 block">{t('Vi khí hậu', 'Microclimate')}</span>
                    <span className="font-medium text-[#202020] dark:text-[#F1EFEA] line-clamp-2 leading-snug">{lang === 'vi' ? extra.climateVi : extra.climateEn}</span>
                  </div>
                )}
              </div>

              {/* Compact Transparency Note */}
              <div className="px-2.5 py-2 rounded-lg bg-[#00552B]/6 dark:bg-[#0E1512] border border-[#00552B]/15 dark:border-white/10 text-[11px] leading-snug text-[#202020]/80 dark:text-[#F1EFEA]/80 line-clamp-2">
                <strong className="text-[#00552B] dark:text-[#C6A667]">{t('Minh bạch nguồn gốc: ', 'Sourcing Note: ')}</strong>
                {lang === 'vi' ? selectedOrigin.sourcing_note_vi : selectedOrigin.sourcing_note_en}
              </div>
            </div>

            {/* Compact SKU Links Footer */}
            <div className="pt-2 border-t border-[#202020]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {selectedOrigin.related_skus.slice(0, 4).map((sku) => (
                  <Link
                    key={sku}
                    to={
                      sku.startsWith('RC-RST-')
                        ? sku === 'RC-RST-RHB'
                          ? localePath('/product/robusta-house-blend')
                          : sku === 'RC-RST-ARS'
                            ? localePath('/product/arabica-selection')
                            : sku === 'RC-RST-ESP'
                              ? localePath('/product/roar-espresso')
                              : sku === 'RC-RST-ESG'
                                ? localePath('/product/roar-espresso-gold')
                                : localePath('/shop')
                        : `${localePath('/coffee/green-beans')}?q=${encodeURIComponent(sku)}`
                    }
                    className="font-mono px-2 py-0.5 rounded bg-[#00552B]/8 dark:bg-[#00552B]/30 text-[#00552B] dark:text-[#C6A667] hover:bg-[#00552B] hover:text-white transition-colors"
                  >
                    {sku}
                  </Link>
                ))}
              </div>
              {compact && (
                <Link
                  to={localePath('/origins')}
                  className="text-[11.5px] font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline whitespace-nowrap"
                >
                  {t('Bản đồ chi tiết →', 'Full Origin Map →')}
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
