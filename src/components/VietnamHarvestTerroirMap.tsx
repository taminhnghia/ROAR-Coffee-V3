import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CloudRain,
  Compass,
  Layers,
  MapPin,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { type Product, useStore } from '../context/StoreContext';
import { fetchProductsWithFallback } from '../lib/staticFallback';
import { MediaImage } from './MediaImage';

type MonthPhase = 'bloom' | 'ripening' | 'harvest' | 'fresh';
type MapLayerMode = 'satellite' | 'terrain' | 'street';

interface CoffeeRegion {
  id: string;
  nameVi: string;
  nameEn: string;
  provinceVi: string;
  provinceEn: string;
  elevation: string;
  rainfall: string;
  soilVi: string;
  soilEn: string;
  varietalsVi: string;
  varietalsEn: string;
  scaRange: string;
  notesVi: string;
  notesEn: string;
  lat: number;
  lng: number;
  keywords: string[];
  calendar: MonthPhase[];
}

const REGIONS: CoffeeRegion[] = [
  {
    id: 'cau-dat',
    nameVi: 'Cầu Đất · Đà Lạt',
    nameEn: 'Cau Dat · Da Lat',
    provinceVi: 'Lâm Đồng',
    provinceEn: 'Lam Dong',
    elevation: '1.500 – 1.650m',
    rainfall: '1.850 mm/năm',
    soilVi: 'Đất đỏ bazan tầng sâu, sương mù quanh năm',
    soilEn: 'Deep volcanic red basalt with year-round mist',
    varietalsVi: 'Arabica Bourbon · Typica · Catimor',
    varietalsEn: 'Arabica Bourbon · Typica · Catimor',
    scaRange: '84.5 – 88.0',
    notesVi: 'Hoa cà phê trắng, cam bergamot, mật ong rừng, chua thanh mượt',
    notesEn: 'White blossom, bergamot citrus, wild honey, crisp sparkling acidity',
    lat: 11.8833,
    lng: 108.5667,
    keywords: ['cầu đất', 'arabica', 'lâm đồng', 'washed', 'fox', 'eagle', 'owl'],
    calendar: ['harvest', 'fresh', 'fresh', 'bloom', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'harvest', 'harvest', 'harvest'],
  },
  {
    id: 'buon-ma-thuot',
    nameVi: 'Buôn Ma Thuột · Cư M’gar',
    nameEn: 'Buon Ma Thuot · Cu Mgar',
    provinceVi: 'Đắk Lắk',
    provinceEn: 'Dak Lak',
    elevation: '550 – 800m',
    rainfall: '1.700 mm/năm',
    soilVi: 'Đất đỏ bazan phong hóa cổ, giàu khoáng chất',
    soilEn: 'Ancient mineral-rich red volcanic basalt',
    varietalsVi: 'Fine Robusta TR4 · Culi Peaberry',
    varietalsEn: 'Fine Robusta TR4 · Culi Peaberry',
    scaRange: '81.0 – 84.5',
    notesVi: 'Socola đen, caramel bơ cháy, hạt dẻ rang, crema hổ phách dày',
    notesEn: 'Dark chocolate, toasted hazelnut, brown sugar, syrupy tiger-stripe crema',
    lat: 12.6667,
    lng: 108.05,
    keywords: ['đắk lắk', 'robusta', 'phin', 'culi', 'espresso', 'lion', 'tiger', 'đậm'],
    calendar: ['harvest', 'harvest', 'fresh', 'bloom', 'bloom', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'harvest', 'harvest'],
  },
  {
    id: 'dak-nong',
    nameVi: 'Gia Nghĩa · Đắk Mil',
    nameEn: 'Gia Nghia · Dak Mil',
    provinceVi: 'Đắk Nông',
    provinceEn: 'Dak Nong',
    elevation: '700 – 950m',
    rainfall: '2.100 mm/năm',
    soilVi: 'Cao nguyên bazan ẩm mát, biên độ nhiệt ngày đêm lớn',
    soilEn: 'Cool humid basalt plateau with wide diurnal swings',
    varietalsVi: 'Fine Robusta Honey · Natural Chín Cây',
    varietalsEn: 'Fine Robusta Honey · Ripe Natural',
    scaRange: '82.0 – 85.0',
    notesVi: 'Mít chín, mật mía, cacao sữa, hậu vị ngọt kéo dài êm mượt',
    notesEn: 'Ripe jackfruit, cane honey, milk cocoa, long sweet finish',
    lat: 12.0042,
    lng: 107.6875,
    keywords: ['honey', 'mật ong', 'natural', 'robusta', 'đắk nông', 'wolf', 'caramel'],
    calendar: ['harvest', 'fresh', 'fresh', 'bloom', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'harvest', 'harvest'],
  },
  {
    id: 'gia-lai',
    nameVi: 'Pleiku · Đắk Đoa',
    nameEn: 'Pleiku · Dak Doa',
    provinceVi: 'Gia Lai',
    provinceEn: 'Gia Lai',
    elevation: '750 – 900m',
    rainfall: '1.900 mm/năm',
    soilVi: 'Đất đỏ bazan cao nguyên rộng mở, nắng gió khô lý tưởng phơi giàn',
    soilEn: 'Open red-basalt plateau with dry winds ideal for raised-bed drying',
    varietalsVi: 'Robusta Chín Đỏ · Catimor · Tiêu Đen Bản Địa',
    varietalsEn: 'Ripe Robusta · Catimor · Highland Black Pepper',
    scaRange: '80.5 – 83.5',
    notesVi: 'Hạnh nhân rang, tiêu xanh thảo mộc, vị dày chắc chịu đá xuất sắc',
    notesEn: 'Roasted almond, gentle highland spice, sturdy body built for iced brews',
    lat: 13.9833,
    lng: 108.0,
    keywords: ['gia lai', 'robusta', 'tiêu', 'pepper', 'hạnh nhân', 'bold', 'đậm'],
    calendar: ['harvest', 'harvest', 'fresh', 'bloom', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'harvest', 'harvest'],
  },
  {
    id: 'mang-den',
    nameVi: 'Măng Đen · Kon Plông',
    nameEn: 'Mang Den · Kon Plong',
    provinceVi: 'Kon Tum',
    provinceEn: 'Kon Tum',
    elevation: '1.200 – 1.400m',
    rainfall: '2.300 mm/năm',
    soilVi: 'Rừng thông nguyên sinh, khí hậu mát lạnh 16–22°C quanh năm',
    soilEn: 'Pine-forest microclimate holding 16–22°C year-round',
    varietalsVi: 'Arabica Xứ Lạnh · Natural & Anaerobic Micro-Lot',
    varietalsEn: 'Cold-Climate Arabica · Natural & Anaerobic Micro-Lots',
    scaRange: '84.0 – 86.5',
    notesVi: 'Quả mọng chín, trà ô long, mận đỏ, độ ngọt phức hợp tinh tế',
    notesEn: 'Ripe forest berries, oolong tea, red plum, layered complex sweetness',
    lat: 14.598,
    lng: 108.288,
    keywords: ['măng đen', 'arabica', 'natural', 'reserve', 'berry', 'trái cây', 'black-panther'],
    calendar: ['harvest', 'fresh', 'fresh', 'bloom', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'harvest', 'harvest', 'harvest'],
  },
  {
    id: 'son-la',
    nameVi: 'Mộc Châu · Mai Sơn',
    nameEn: 'Moc Chau · Mai Son',
    provinceVi: 'Sơn La (Tây Bắc)',
    provinceEn: 'Son La (Northwest)',
    elevation: '900 – 1.250m',
    rainfall: '1.500 mm/năm',
    soilVi: 'Đất núi đá vôi Tây Bắc, mùa đông lạnh sâu tích tụ đường tự nhiên',
    soilEn: 'Northwest limestone-rich highland slopes with crisp winter chill',
    varietalsVi: 'Arabica Catimor · THA1 Tuyển Chọn',
    varietalsEn: 'Arabica Catimor · Selected THA1',
    scaRange: '83.5 – 86.5',
    notesVi: 'Táo xanh, mơ chín, trà nhài, hậu vị sạch thanh kiểu vùng cao',
    notesEn: 'Green apple, ripe apricot, jasmine tea, ultra-clean highland finish',
    lat: 20.848,
    lng: 104.642,
    keywords: ['sơn la', 'arabica', 'washed', 'honey', 'citrus', 'hoa', 'floral'],
    calendar: ['harvest', 'fresh', 'fresh', 'bloom', 'ripening', 'ripening', 'ripening', 'ripening', 'ripening', 'harvest', 'harvest', 'harvest'],
  },
];

const PHASE_META: Record<
  MonthPhase,
  { labelVi: string; labelEn: string; shortVi: string; shortEn: string; hex: string; chipClass: string; cellClass: string }
> = {
  harvest: {
    labelVi: 'Thu hoạch chín đỏ (Peak Harvest)',
    labelEn: 'Peak Ripe Harvest',
    shortVi: 'Thu hoạch',
    shortEn: 'Harvest',
    hex: '#DC2626',
    chipClass: 'bg-[#9A2E2A] text-white',
    cellClass: 'bg-[#9A2E2A]/90 text-white',
  },
  fresh: {
    labelVi: 'Phơi giàn & Mẻ rang mùa mới (Fresh Crop)',
    labelEn: 'Fresh Crop Roasts Live',
    shortVi: 'Mẻ mới',
    shortEn: 'Fresh',
    hex: '#059669',
    chipClass: 'bg-[#00552B] text-white',
    cellClass: 'bg-[#00552B] text-white',
  },
  bloom: {
    labelVi: 'Mùa hoa cà phê nở trắng cao nguyên',
    labelEn: 'White Coffee Blossom Season',
    shortVi: 'Hoa nở',
    shortEn: 'Bloom',
    hex: '#C6A667',
    chipClass: 'bg-[#C6A667] text-[#111111]',
    cellClass: 'bg-[#C6A667]/85 text-[#111111]',
  },
  ripening: {
    labelVi: 'Chăm sóc & nuôi quả tích tụ đường',
    labelEn: 'Cherry Maturation & Sugar Build',
    shortVi: 'Nuôi trái',
    shortEn: 'Maturing',
    hex: '#64748B',
    chipClass: 'bg-[#202020]/10 dark:bg-white/10 text-[#202020] dark:text-[#F1EFEA]',
    cellClass: 'bg-[#202020]/8 dark:bg-white/10 text-[#202020]/65 dark:text-[#F1EFEA]/65',
  },
};

const STORAGE_ALERTS_KEY = 'roar_harvest_lot_alerts_v1';

export const VietnamHarvestTerroirMap: React.FC = () => {
  const { lang, t, localePath } = useI18n();
  const isVi = lang === 'vi';
  const { addToCart, formatPrice, showToast } = useStore();

  const currentMonthIdx = new Date().getMonth(); // 0..11
  const [selectedRegionId, setSelectedRegionId] = useState<string>('cau-dat');
  const [layerMode, setLayerMode] = useState<MapLayerMode>('satellite');
  const [products, setProducts] = useState<Product[]>([]);
  const [alertRegions, setAlertRegions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ALERTS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    fetchProductsWithFallback()
      .then((list) => setProducts((Array.isArray(list) ? list : []).filter((p) => p.status === 'active')))
      .catch(() => {});
  }, []);

  const activeRegion = useMemo(
    () => REGIONS.find((r) => r.id === selectedRegionId) || REGIONS[0],
    [selectedRegionId]
  );

  // Initialize real interactive Leaflet map of Vietnam
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [15.4, 107.6],
      zoom: 5.25,
      zoomSnap: 0.25,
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

  // Switch real raster tile layers (Satellite / Terrain Topo / Street Map)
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
          opacity: 0.88,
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

  // Render real GPS pins + seasonal phase indicators + Vietnam islands labels
  useEffect(() => {
    const map = mapRef.current;
    const markersGroup = markersGroupRef.current;
    if (!map || !markersGroup) return;

    markersGroup.clearLayers();

    // Sovereign Vietnam island labels
    const islands = [
      { lat: 16.5, lng: 112.0, label: isVi ? 'Quần đảo Hoàng Sa (VN)' : 'Hoang Sa Islands (VN)' },
      { lat: 10.5, lng: 114.2, label: isVi ? 'Quần đảo Trường Sa (VN)' : 'Truong Sa Islands (VN)' },
    ];
    islands.forEach((isl) => {
      const islIcon = L.divIcon({
        className: 'roar-island-label',
        html: `<div style="font-size:9px;font-weight:700;color:#F8F5EF;background:rgba(0,45,27,0.72);border:1px solid rgba(198,166,103,0.45);padding:1px 6px;border-radius:4px;white-space:nowrap;letter-spacing:0.02em;pointer-events:none;">${isl.label}</div>`,
        iconSize: [0, 0],
        iconAnchor: [40, 8],
      });
      L.marker([isl.lat, isl.lng], { icon: islIcon, interactive: false }).addTo(markersGroup);
    });

    REGIONS.forEach((reg) => {
      const active = reg.id === activeRegion.id;
      const phase = reg.calendar[currentMonthIdx];
      const meta = PHASE_META[phase];
      const shortName = (isVi ? reg.nameVi : reg.nameEn).split(' · ')[0];

      if (active) {
        L.circle([reg.lat, reg.lng], {
          radius: 48000,
          color: '#C6A667',
          weight: 2,
          fillColor: '#C6A667',
          fillOpacity: 0.22,
        }).addTo(markersGroup);
      }

      const icon = L.divIcon({
        className: 'roar-harvest-pin',
        html: `
          <div style="display:flex;align-items:center;gap:5px;transform:translate(-8px,-50%);cursor:pointer;white-space:nowrap;">
            <span style="width:${active ? 15 : 11}px;height:${active ? 15 : 11}px;border-radius:9999px;background:${active ? '#C6A667' : meta.hex};border:2px solid #FFFFFF;box-shadow:0 2px 8px rgba(0,0,0,0.6);display:inline-block;"></span>
            <span style="background:${active ? '#111111' : 'rgba(0,42,24,0.92)'};color:${active ? '#E7C983' : '#F8F5EF'};border:1px solid ${active ? '#C6A667' : 'rgba(255,255,255,0.28)'};padding:2px 7px;border-radius:5px;font-size:${active ? '11px' : '10px'};font-weight:${active ? '700' : '600'};box-shadow:0 2px 6px rgba(0,0,0,0.45);font-family:'Be Vietnam Pro',sans-serif;">
              ${shortName}
            </span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([reg.lat, reg.lng], { icon }).addTo(markersGroup);
      marker.on('click', () => {
        setSelectedRegionId(reg.id);
        map.flyTo([reg.lat, reg.lng], Math.max(map.getZoom(), 7.5), { duration: 0.65 });
      });
      marker.bindTooltip(
        `<div style="font-family:'Be Vietnam Pro',sans-serif;font-size:11px;"><strong>${isVi ? reg.nameVi : reg.nameEn}</strong><br/><span>${reg.elevation} · ${isVi ? meta.shortVi : meta.shortEn}</span></div>`,
        { direction: 'top', offset: [0, -8] }
      );
    });
  }, [activeRegion, currentMonthIdx, isVi]);

  const handleSelectRegion = (reg: CoffeeRegion) => {
    setSelectedRegionId(reg.id);
    if (mapRef.current) {
      mapRef.current.flyTo([reg.lat, reg.lng], 7.5, { duration: 0.65 });
    }
  };

  const resetVietnamOverview = () => {
    if (mapRef.current) {
      mapRef.current.flyTo([15.4, 107.6], 5.25, { duration: 0.55 });
    }
  };

  const currentPhase = activeRegion.calendar[currentMonthIdx];
  const currentPhaseMeta = PHASE_META[currentPhase];

  const matchedProducts = useMemo(() => {
    const scored = products
      .filter((p) => p.sub_category !== 'Gift Voucher')
      .map((p) => {
        const hay = `${p.name_vi} ${p.name_en} ${p.origin_region} ${p.tasting_notes_vi} ${p.coffee_type} ${p.processing_method} ${p.mascot_slug}`.toLowerCase();
        const score = activeRegion.keywords.reduce((acc, kw) => acc + (hay.includes(kw) ? 1 : 0), 0);
        return { p, score };
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || (b.p.featured || 0) - (a.p.featured || 0));
    return scored.slice(0, 3).map((r) => r.p);
  }, [products, activeRegion]);

  const toggleRegionAlert = (regionId: string) => {
    setAlertRegions((prev) => {
      const exists = prev.includes(regionId);
      const next = exists ? prev.filter((id) => id !== regionId) : [...prev, regionId];
      try {
        localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      const reg = REGIONS.find((r) => r.id === regionId);
      showToast(
        exists
          ? t(`Đã tắt thông báo lô mới vùng ${reg?.nameVi}`, `Disabled harvest alerts for ${reg?.nameEn}`)
          : t(`Đã đăng ký báo sớm khi có lô rang mùa mới vùng ${reg?.nameVi}!`, `Subscribed to fresh-crop alerts for ${reg?.nameEn}!`)
      );
      return next;
    });
  };

  const isSubscribed = alertRegions.includes(activeRegion.id);

  return (
    <section className="space-y-6">
      {/* Main Split: REAL Leaflet Satellite/Terrain Map of Vietnam + Selected Terroir Telemetry */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Real-World Interactive Satellite/Terrain Map of Vietnam */}
        <div className="lg:col-span-5 bg-[#002E1B] text-[#F8F5EF] p-4 sm:p-5 flex flex-col justify-between gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#C6A667] inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              {t('Bản Đồ Vệ Tinh 6 Vùng Nguyên Liệu VN', 'Real Satellite Map · 6 VN Terroirs')}
            </span>
            <div className="inline-flex items-center rounded-lg bg-black/30 border border-white/15 p-0.5 text-[10px] font-semibold">
              {(['satellite', 'terrain', 'street'] as MapLayerMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setLayerMode(mode)}
                  className={`px-2 py-1 rounded-md cursor-pointer transition-colors inline-flex items-center gap-1 ${
                    layerMode === mode ? 'bg-[#C6A667] text-[#111111]' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {mode === 'satellite' && <Layers className="w-2.5 h-2.5" />}
                  <span>
                    {mode === 'satellite'
                      ? t('Vệ tinh', 'Sat')
                      : mode === 'terrain'
                        ? t('Địa hình', 'Topo')
                        : t('Đường', 'Map')}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Real Leaflet Map Viewport */}
          <div className="relative w-full h-[380px] sm:h-[430px] rounded-xl overflow-hidden border border-[#C6A667]/35 bg-[#072015]">
            <div ref={mapContainerRef} className="w-full h-full z-0" />

            {/* Floating Map Zoom & Reset Controls */}
            <div className="absolute top-2.5 right-2.5 z-[400] flex flex-col gap-1">
              <button
                type="button"
                onClick={() => mapRef.current?.zoomIn()}
                aria-label={t('Phóng to', 'Zoom in')}
                className="w-8 h-8 rounded-lg bg-[#002E1B]/90 hover:bg-[#00552B] border border-white/20 text-white flex items-center justify-center cursor-pointer shadow-md"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => mapRef.current?.zoomOut()}
                aria-label={t('Thu nhỏ', 'Zoom out')}
                className="w-8 h-8 rounded-lg bg-[#002E1B]/90 hover:bg-[#00552B] border border-white/20 text-white flex items-center justify-center cursor-pointer shadow-md"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetVietnamOverview}
                title={t('Toàn cảnh Việt Nam', 'Reset Vietnam view')}
                className="w-8 h-8 rounded-lg bg-[#002E1B]/90 hover:bg-[#00552B] border border-white/20 text-[#C6A667] flex items-center justify-center cursor-pointer shadow-md"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Live Month Badge */}
            <div className="absolute bottom-2.5 left-2.5 z-[400] px-2.5 py-1 rounded-md bg-[#002E1B]/90 border border-[#C6A667]/40 text-[10px] font-mono text-[#E7C983] pointer-events-none">
              {t(`GPS THỰC TẾ · THÁNG ${currentMonthIdx + 1}`, `LIVE GPS · MONTH ${currentMonthIdx + 1}`)}
            </div>
          </div>

          {/* Quick Region Selector Buttons */}
          <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {REGIONS.map((reg) => {
              const active = reg.id === activeRegion.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  onClick={() => handleSelectRegion(reg)}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer truncate ${
                    active
                      ? 'bg-[#C6A667] text-[#111111] border-[#C6A667]'
                      : 'bg-white/6 text-[#F8F5EF]/85 border-white/15 hover:bg-white/14'
                  }`}
                >
                  {isVi ? reg.nameVi.split(' · ')[0] : reg.nameEn.split(' · ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        {/* RIGHT: Region Agronomy Telemetry & Matched Products */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-mono font-semibold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {isVi ? activeRegion.provinceVi : activeRegion.provinceEn} · {activeRegion.lat.toFixed(2)}°N, {activeRegion.lng.toFixed(2)}°E
                  </span>
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {isVi ? activeRegion.nameVi : activeRegion.nameEn}
                </h2>
              </div>

              <span className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${currentPhaseMeta.chipClass}`}>
                {t(`Tháng ${currentMonthIdx + 1}: `, `M${currentMonthIdx + 1}: `)}
                {isVi ? currentPhaseMeta.labelVi : currentPhaseMeta.labelEn}
              </span>
            </div>

            {/* 4 Key Terroir Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-0.5">
                <span className="text-[10px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 inline-flex items-center gap-1">
                  <Mountain className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> {t('Độ cao', 'Altitude')}
                </span>
                <p className="text-sm font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                  {activeRegion.elevation}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-0.5">
                <span className="text-[10px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 inline-flex items-center gap-1">
                  <CloudRain className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> {t('Lượng mưa', 'Rainfall')}
                </span>
                <p className="text-sm font-bold font-mono tabular-nums text-[#202020] dark:text-[#F1EFEA]">
                  {activeRegion.rainfall}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-0.5">
                <span className="text-[10px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" /> {t('Điểm SCA', 'SCA Score')}
                </span>
                <p className="text-sm font-bold font-mono tabular-nums text-[#00552B] dark:text-[#C6A667]">
                  {activeRegion.scaRange}
                </p>
              </div>
              <div className="rounded-xl bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/10 dark:border-white/10 p-3 space-y-0.5">
                <span className="text-[10px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 block">
                  {t('Giống chủ lực', 'Varietals')}
                </span>
                <p className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-2">
                  {isVi ? activeRegion.varietalsVi : activeRegion.varietalsEn}
                </p>
              </div>
            </div>

            {/* Soil & Tasting Profile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
                <span className="text-[10px] font-mono uppercase font-bold text-[#00552B] dark:text-[#C6A667]">
                  {t('Thổ nhưỡng & Vi khí hậu', 'Soil & Microclimate')}
                </span>
                <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                  {isVi ? activeRegion.soilVi : activeRegion.soilEn}
                </p>
              </div>
              <div className="rounded-xl border border-[#202020]/10 dark:border-white/10 p-3.5 space-y-1">
                <span className="text-[10px] font-mono uppercase font-bold text-[#00552B] dark:text-[#C6A667]">
                  {t('Nốt hương đặc trưng vùng', 'Signature Terroir Notes')}
                </span>
                <p className="text-[#202020]/80 dark:text-[#F1EFEA]/80 leading-relaxed">
                  {isVi ? activeRegion.notesVi : activeRegion.notesEn}
                </p>
              </div>
            </div>

            {/* Pre-Order Fresh-Crop Alert Bar */}
            <div className="rounded-xl bg-[#00552B]/8 dark:bg-[#C6A667]/12 border border-[#00552B]/20 dark:border-[#C6A667]/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 text-xs">
                <p className="font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {t(`Săn lô Micro-Lot mùa mới từ ${activeRegion.nameVi}`, `Reserve Fresh-Crop Micro-Lots from ${activeRegion.nameEn}`)}
                </p>
                <p className="text-[#202020]/65 dark:text-[#F1EFEA]/70">
                  {t('Nhận thông báo ưu tiên ngay khi mẻ rang đầu mùa vừa ra lò.', 'Get early access alerts as soon as fresh seasonal roasts drop.')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleRegionAlert(activeRegion.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  isSubscribed
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#202020] dark:bg-[#C6A667] text-white dark:text-[#111111] hover:bg-[#00552B]'
                }`}
              >
                {isSubscribed ? <Check className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                <span>{isSubscribed ? t('Đã bật báo lô mới', 'Alert Active') : t('Báo tôi khi có mùa mới', 'Notify Fresh Crop')}</span>
              </button>
            </div>
          </div>

          {/* Matched Live ROAR Products for this Terroir */}
          {matchedProducts.length > 0 && (
            <div className="space-y-2.5 pt-3 border-t border-[#202020]/10 dark:border-white/10">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#202020] dark:text-[#F1EFEA]">
                  {t(`Lô rang ROAR tiêu biểu từ ${activeRegion.nameVi.split(' · ')[0]}`, `Featured ROAR Roasts from ${activeRegion.nameEn.split(' · ')[0]}`)}
                </h3>
                <Link to={localePath('/shop')} className="text-xs font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline inline-flex items-center gap-1">
                  <span>{t('Tất cả', 'All')}</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {matchedProducts.map((p) => {
                  const firstVar = p.variants?.[0];
                  const isKg = (p.pricing_tiers && p.pricing_tiers.length > 0) || p.category === 'roasted_beans';
                  return (
                    <div key={p.slug} className="rounded-xl border border-[#202020]/10 dark:border-white/10 bg-[#FAF7F0]/60 dark:bg-[#0E1512] overflow-hidden flex flex-col justify-between">
                      <Link to={localePath(`/product/${p.slug}`)} className="block aspect-[16/10] overflow-hidden">
                        <MediaImage imageKey={p.image_key} alt={isVi ? p.name_vi : p.name_en} className="w-full h-full object-cover" />
                      </Link>
                      <div className="p-2.5 space-y-2">
                        <Link to={localePath(`/product/${p.slug}`)} className="text-xs font-bold text-[#202020] dark:text-[#F1EFEA] line-clamp-1 hover:text-[#00552B]">
                          {isVi ? p.name_vi : p.name_en}
                        </Link>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-mono font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
                            {formatPrice(p.price_vnd, p.price_usd)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              addToCart({
                                productId: p.id,
                                slug: p.slug,
                                sku: p.sku,
                                nameVi: p.name_vi,
                                nameEn: p.name_en,
                                variantLabel: isKg ? '1 kg' : firstVar?.label || 'Standard',
                                unitPriceVnd: isKg ? p.pricing_tiers?.[0]?.priceVnd || p.price_vnd : firstVar?.priceVnd || p.price_vnd,
                                unitPriceUsd: isKg ? p.pricing_tiers?.[0]?.priceUsd || p.price_usd : firstVar?.priceUsd || p.price_usd,
                                quantity: 1,
                                imageKey: p.image_key,
                                unit: isKg ? 'kg' : 'unit',
                                pricingTiers: isKg ? p.pricing_tiers : undefined,
                              });
                              showToast(t(`Đã thêm ${p.name_vi} vào giỏ hàng`, `Added ${p.name_en} to cart`));
                            }}
                            className="p-1.5 rounded bg-[#00552B] hover:bg-[#003D25] text-white cursor-pointer"
                            aria-label={t('Thêm vào giỏ', 'Add to cart')}
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 12-Month Harvest Calendar Matrix */}
      <div className="bg-white dark:bg-[#16221C] rounded-2xl border border-[#202020]/10 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base font-bold text-[#202020] dark:text-[#F1EFEA] inline-flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
              <span>{t('Lịch Mùa Vụ 12 Tháng — 6 Vùng Cà Phê Việt Nam', '12-Month Harvest & Fresh-Crop Matrix')}</span>
            </h3>
            <p className="text-xs text-[#202020]/65 dark:text-[#F1EFEA]/65">
              {t(`Cột viền vàng là tháng hiện tại (Tháng ${currentMonthIdx + 1}). Bấm vào từng vùng để bay tới tọa độ vệ tinh thực tế.`, `Gold-highlighted column marks the live current month (Month ${currentMonthIdx + 1}). Click any region row to fly to its satellite GPS coordinates.`)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            {(['harvest', 'fresh', 'bloom', 'ripening'] as MonthPhase[]).map((ph) => (
              <span key={ph} className={`px-2 py-1 rounded ${PHASE_META[ph].chipClass}`}>
                {isVi ? PHASE_META[ph].shortVi : PHASE_META[ph].shortEn}
              </span>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#202020]/10 dark:border-white/10">
                <th className="text-left py-2 pr-3 font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70 w-[190px]">
                  {t('Vùng Nguyên Liệu', 'Origin Terroir')}
                </th>
                {Array.from({ length: 12 }, (_, m) => (
                  <th
                    key={m}
                    className={`py-2 px-1 text-center font-mono tabular-nums ${
                      m === currentMonthIdx
                        ? 'bg-[#C6A667]/25 text-[#00552B] dark:text-[#E7C983] font-bold rounded-t-md'
                        : 'text-[#202020]/60 dark:text-[#F1EFEA]/60 font-semibold'
                    }`}
                  >
                    T{m + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#202020]/8 dark:divide-white/8">
              {REGIONS.map((reg) => {
                const isSelected = reg.id === activeRegion.id;
                return (
                  <tr
                    key={reg.id}
                    onClick={() => handleSelectRegion(reg)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#00552B]/6 dark:bg-[#C6A667]/10' : 'hover:bg-[#FAF7F0] dark:hover:bg-white/5'
                    }`}
                  >
                    <td className="py-2.5 pr-3">
                      <span className="font-bold text-[#202020] dark:text-[#F1EFEA] block">
                        {isVi ? reg.nameVi : reg.nameEn}
                      </span>
                      <span className="text-[10px] font-mono text-[#202020]/55 dark:text-[#F1EFEA]/55">
                        {reg.elevation}
                      </span>
                    </td>
                    {reg.calendar.map((phase, mIdx) => {
                      const isNow = mIdx === currentMonthIdx;
                      return (
                        <td
                          key={mIdx}
                          className={`p-1 text-center ${isNow ? 'bg-[#C6A667]/20' : ''}`}
                        >
                          <div
                            className={`py-1.5 px-1 rounded text-[10px] font-bold truncate ${PHASE_META[phase].cellClass} ${
                              isNow ? 'ring-2 ring-[#C6A667]' : ''
                            }`}
                            title={isVi ? PHASE_META[phase].labelVi : PHASE_META[phase].labelEn}
                          >
                            {isVi ? PHASE_META[phase].shortVi : PHASE_META[phase].shortEn}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
