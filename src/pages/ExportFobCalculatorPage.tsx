import React, { useEffect, useMemo, useState } from 'react';
import { Anchor, FileText, Printer, Ship } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';

interface GreenProduct {
  id: number;
  sku: string;
  name_vi: string;
  name_en: string;
  price_vnd: number;
  origin?: string;
}

const DESTINATION_PORTS = [
  { id: 'rotterdam', label: 'Rotterdam, Netherlands (EU)', oceanFreight20Usd: 1850, oceanFreight40Usd: 2950, transitDays: '28–32 days' },
  { id: 'hamburg', label: 'Hamburg, Germany (EU)', oceanFreight20Usd: 1920, oceanFreight40Usd: 3050, transitDays: '30–34 days' },
  { id: 'tokyo', label: 'Tokyo / Yokohama, Japan', oceanFreight20Usd: 780, oceanFreight40Usd: 1250, transitDays: '8–10 days' },
  { id: 'busan', label: 'Busan, South Korea', oceanFreight20Usd: 690, oceanFreight40Usd: 1120, transitDays: '7–9 days' },
  { id: 'los_angeles', label: 'Los Angeles / Long Beach, USA', oceanFreight20Usd: 2450, oceanFreight40Usd: 3750, transitDays: '18–22 days' },
  { id: 'sydney', label: 'Sydney / Melbourne, Australia', oceanFreight20Usd: 1150, oceanFreight40Usd: 1850, transitDays: '14–16 days' },
];

const LOADING_PORTS = [
  { id: 'cat_lai', label: 'Cat Lai Port (Ho Chi Minh City, VN)', thcAndDocsUsd: 680 },
  { id: 'hai_phong', label: 'Hai Phong Port (Northern VN)', thcAndDocsUsd: 640 },
];

export function ExportFobCalculatorPage() {
  const { apiFetch } = useStore();
  const { t } = useI18n();
  const [greenSkus, setGreenSkus] = useState<GreenProduct[]>([]);
  const [usdRate, setUsdRate] = useState<number>(25450);

  const [selectedSkuId, setSelectedSkuId] = useState<number>(0);
  const [incoterm, setIncoterm] = useState<'EXW' | 'FOB' | 'CIF'>('FOB');
  const [containerType, setContainerType] = useState<'20ft' | '40ft'>('20ft');
  const [bagCount, setBagCount] = useState<number>(320); // 320 x 60kg = 19.2 MT
  const [packagingType, setPackagingType] = useState<'jute' | 'grainpro'>('grainpro');
  const [loadingPortId, setLoadingPortId] = useState<string>('cat_lai');
  const [destPortId, setDestPortId] = useState<string>('rotterdam');
  const [buyerCompany, setBuyerCompany] = useState<string>('');
  const [buyerCountry, setBuyerCountry] = useState<string>('');
  const [showProforma, setShowProforma] = useState<boolean>(false);

  useEffect(() => {
    apiFetch('/api/products?limit=120')
      .then((r) => r.json())
      .then((d) => {
        const list = (d.products || d || []) as any[];
        const greens = list.filter(
          (p) =>
            String(p.category || '').includes('green') ||
            String(p.sku || '').toUpperCase().includes('GRN') ||
            String(p.name_vi || '').toLowerCase().includes('nhân xanh')
        );
        const usable = greens.length > 0 ? greens : list.slice(0, 12);
        setGreenSkus(usable);
        if (usable[0]?.id) setSelectedSkuId(usable[0].id);
      })
      .catch(() => {});

    apiFetch('/api/market-prices')
      .then((r) => r.json())
      .then((d) => {
        const rate = Number(d?.fx?.usdVndSell || d?.usdVnd || 0);
        if (rate > 20000) setUsdRate(rate);
      })
      .catch(() => {});
  }, [apiFetch]);

  const maxBags = containerType === '20ft' ? 320 : 433; // 19.2 MT vs 26.0 MT
  const effectiveBags = Math.min(maxBags, Math.max(10, bagCount));
  const netWeightKg = effectiveBags * 60;
  const netWeightMt = netWeightKg / 1000;
  const fillPct = Math.min(100, Math.round((effectiveBags / maxBags) * 100));

  const selectedSku = useMemo(
    () => greenSkus.find((s) => s.id === selectedSkuId) || greenSkus[0] || null,
    [greenSkus, selectedSkuId]
  );

  const loadingPort = LOADING_PORTS.find((p) => p.id === loadingPortId) || LOADING_PORTS[0];
  const destPort = DESTINATION_PORTS.find((p) => p.id === destPortId) || DESTINATION_PORTS[0];

  const quote = useMemo(() => {
    const baseVndPerKg = Number(selectedSku?.price_vnd || 135000);
    // Export bulk discount ~8% vs 1kg retail/sample catalog rate
    const exwUsdPerKg = (baseVndPerKg * 0.92) / usdRate;
    const exwUsdPerMt = exwUsdPerKg * 1000;
    const bagSurchargePerBag = packagingType === 'grainpro' ? 3.2 : 1.1; // USD per 60kg bag
    const packagingTotalUsd = effectiveBags * bagSurchargePerBag;
    const goodsExwUsd = netWeightMt * exwUsdPerMt + packagingTotalUsd;

    const inlandTruckingUsd = containerType === '20ft' ? 420 : 540;
    const phytoFumigationCooUsd = 260;
    const fobAddOnsUsd = loadingPort.thcAndDocsUsd + inlandTruckingUsd + phytoFumigationCooUsd;

    const oceanFreightUsd =
      containerType === '20ft' ? destPort.oceanFreight20Usd : destPort.oceanFreight40Usd;
    const marineInsuranceUsd = (goodsExwUsd + fobAddOnsUsd + oceanFreightUsd) * 0.003;

    const totalUsd =
      incoterm === 'EXW'
        ? goodsExwUsd
        : incoterm === 'FOB'
        ? goodsExwUsd + fobAddOnsUsd
        : goodsExwUsd + fobAddOnsUsd + oceanFreightUsd + marineInsuranceUsd;

    return {
      exwUsdPerMt,
      packagingTotalUsd,
      goodsExwUsd,
      inlandTruckingUsd,
      phytoFumigationCooUsd,
      fobAddOnsUsd,
      oceanFreightUsd,
      marineInsuranceUsd,
      totalUsd,
      usdPerMtFinal: totalUsd / Math.max(0.1, netWeightMt),
      usdPerKgFinal: totalUsd / Math.max(1, netWeightKg),
    };
  }, [selectedSku, usdRate, packagingType, effectiveBags, netWeightMt, netWeightKg, containerType, loadingPort, destPort, incoterm]);

  const fmtUsd = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#00552B] dark:text-[#C6A667]">
            ROAR Export Desk · EXW / FOB / CIF · Live USD/VND {usdRate.toLocaleString('vi-VN')} ₫
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA] text-balance">
            {t('Máy Tính Xuất Khẩu Nhân Xanh FOB / CIF & Đóng Container', 'Green Coffee Export FOB / CIF & Container Calculator')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">
            {t(
              'Tính nhanh trọng lượng đóng container 20ft (19.2 tấn) / 40ft (26 tấn), chọn bao đay 60kg hoặc GrainPro, cộng phí cảng Cát Lái / Hải Phòng và xuất Proforma Invoice tiếng Anh.',
              'Configure 20ft/40ft container loads, GrainPro or 60kg jute bags, port handling & ocean freight, and generate a printable English Proforma Invoice.'
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowProforma(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4" />
          Xem &amp; In Proforma Invoice (USD)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Configurator */}
        <div className="lg:col-span-7 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-5">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70">
              1. Chọn mã cà phê nhân xanh (Green Coffee Lot)
            </label>
            <select
              value={selectedSkuId}
              onChange={(e) => setSelectedSkuId(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 text-sm"
            >
              {greenSkus.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.sku} — {s.name_vi} ({Math.round(s.price_vnd).toLocaleString('vi-VN')} ₫/kg)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70 mb-1.5">
                2. Điều kiện Incoterms 2020
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#202020]/6 dark:bg-white/6">
                {(['EXW', 'FOB', 'CIF'] as const).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setIncoterm(term)}
                    className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                      incoterm === term
                        ? 'bg-[#00552B] text-white'
                        : 'text-[#202020]/70 dark:text-white/70'
                    }`}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70 mb-1.5">
                3. Cỡ Container
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#202020]/6 dark:bg-white/6">
                {(['20ft', '40ft'] as const).map((ct) => (
                  <button
                    key={ct}
                    type="button"
                    onClick={() => {
                      setContainerType(ct);
                      setBagCount(ct === '20ft' ? 320 : 433);
                    }}
                    className={`py-1.5 rounded text-xs font-bold cursor-pointer ${
                      containerType === ct
                        ? 'bg-[#00552B] text-white'
                        : 'text-[#202020]/70 dark:text-white/70'
                    }`}
                  >
                    {ct.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70 mb-1.5">
                4. Quy cách bao 60kg
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#202020]/6 dark:bg-white/6">
                <button
                  type="button"
                  onClick={() => setPackagingType('jute')}
                  className={`py-1.5 rounded text-xs font-semibold cursor-pointer ${
                    packagingType === 'jute' ? 'bg-[#00552B] text-white' : 'text-[#202020]/70 dark:text-white/70'
                  }`}
                >
                  Bao Đay
                </button>
                <button
                  type="button"
                  onClick={() => setPackagingType('grainpro')}
                  className={`py-1.5 rounded text-xs font-semibold cursor-pointer ${
                    packagingType === 'grainpro' ? 'bg-[#00552B] text-white' : 'text-[#202020]/70 dark:text-white/70'
                  }`}
                >
                  GrainPro
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#202020]/70 dark:text-white/70">
                5. Số bao 60kg ({effectiveBags} bao · {netWeightMt.toFixed(2)} tấn · Lấp đầy {fillPct}% container {containerType.toUpperCase()})
              </span>
              <span className="font-mono text-[#00552B] dark:text-[#C6A667]">Tối đa {maxBags} bao</span>
            </div>
            <input
              type="range"
              min={20}
              max={maxBags}
              step={10}
              value={effectiveBags}
              onChange={(e) => setBagCount(Number(e.target.value))}
              className="w-full accent-[#00552B]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
                Cảng xuất khẩu Việt Nam (POL)
              </label>
              <select
                value={loadingPortId}
                onChange={(e) => setLoadingPortId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                {LOADING_PORTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#202020]/70 dark:text-white/70 mb-1">
                Cảng đích quốc tế (POD — cho CIF)
              </label>
              <select
                value={destPortId}
                onChange={(e) => setDestPortId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              >
                {DESTINATION_PORTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} ({p.transitDays})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#202020]/10 dark:border-white/10 text-sm">
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Tên công ty nhập khẩu (Buyer — hiển thị trên PI)
              </label>
              <input
                value={buyerCompany}
                onChange={(e) => setBuyerCompany(e.target.value)}
                placeholder="Nordic Specialty Coffee Roasters GmbH"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                Quốc gia nhập khẩu
              </label>
              <input
                value={buyerCountry}
                onChange={(e) => setBuyerCountry(e.target.value)}
                placeholder="Germany / Japan / USA"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
              />
            </div>
          </div>
        </div>

        {/* Right Breakdown Card */}
        <div className="lg:col-span-5 rounded-xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-[#202020]/10 dark:border-white/10 pb-4">
            <div>
              <p className="text-xs text-[#202020]/60 dark:text-white/60">Báo giá xuất khẩu ước tính</p>
              <p className="text-2xl font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                {fmtUsd(quote.totalUsd)}
              </p>
            </div>
            <div className="text-right text-xs tabular-nums">
              <p className="font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                {fmtUsd(quote.usdPerMtFinal)} / MT
              </p>
              <p className="text-[#202020]/60 dark:text-white/60">
                {fmtUsd(quote.usdPerKgFinal)} / kg ({incoterm})
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs tabular-nums">
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">
                Nhân xanh EXW ({netWeightMt.toFixed(2)} MT × {fmtUsd(quote.exwUsdPerMt)}/MT)
              </span>
              <span className="font-semibold">{fmtUsd(quote.goodsExwUsd - quote.packagingTotalUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#202020]/70 dark:text-white/70">
                Bao bì {packagingType === 'grainpro' ? 'GrainPro Hermetic + Jute' : 'Jute 60kg'} ({effectiveBags} bao)
              </span>
              <span className="font-semibold">{fmtUsd(quote.packagingTotalUsd)}</span>
            </div>

            {incoterm !== 'EXW' && (
              <>
                <div className="flex justify-between">
                  <span className="text-[#202020]/70 dark:text-white/70">
                    Vận tải nội địa kho Đắk Lắk/HCM → {loadingPort.label.split(' ')[0]}
                  </span>
                  <span className="font-semibold">{fmtUsd(quote.inlandTruckingUsd)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#202020]/70 dark:text-white/70">Phí THC, Hải quan &amp; B/L cảng xuất</span>
                  <span className="font-semibold">{fmtUsd(loadingPort.thcAndDocsUsd)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#202020]/70 dark:text-white/70">Kiểm dịch thực vật (Phyto), Khử trùng &amp; C/O Form</span>
                  <span className="font-semibold">{fmtUsd(quote.phytoFumigationCooUsd)}</span>
                </div>
              </>
            )}

            {incoterm === 'CIF' && (
              <>
                <div className="flex justify-between">
                  <span className="text-[#202020]/70 dark:text-white/70">
                    Cước tàu biển {containerType.toUpperCase()} → {destPort.label.split(',')[0]} ({destPort.transitDays})
                  </span>
                  <span className="font-semibold">{fmtUsd(quote.oceanFreightUsd)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#202020]/70 dark:text-white/70">Bảo hiểm hàng hải (Marine Insurance 0.3%)</span>
                  <span className="font-semibold">{fmtUsd(quote.marineInsuranceUsd)}</span>
                </div>
              </>
            )}
          </div>

          <div className="rounded-lg bg-[#F7F5F0] dark:bg-[#0D1511] p-3.5 text-xs space-y-1 text-[#202020]/75 dark:text-[#F4F1EA]/75">
            <p className="font-semibold text-[#1A1F1C] dark:text-[#F4F1EA] inline-flex items-center gap-1.5">
              <Ship className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
              Hồ sơ xuất khẩu tiêu chuẩn ROAR COFFEE®
            </p>
            <p>Phytosanitary Certificate · ICO Certificate of Origin (C/O) · Fumigation · Moisture &amp; Screen Quality COA (≤12.5%).</p>
          </div>

          <button
            type="button"
            onClick={() => setShowProforma(true)}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-sm font-semibold cursor-pointer"
          >
            <Anchor className="w-4 h-4" />
            Xuất Proforma Invoice (USD)
          </button>
        </div>
      </div>

      {/* Inline Printable Proforma Invoice Modal (iframe-safe) */}
      {showProforma && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-[#1A1F1C] rounded-xl max-w-2xl w-full p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-black/15 pb-4">
              <div>
                <p className="text-xs font-bold tracking-widest uppercase text-[#00552B]">ROAR COFFEE VIETNAM CO., LTD</p>
                <h2 className="text-xl font-bold mt-1">PROFORMA INVOICE ({incoterm} 2020)</h2>
                <p className="text-xs text-black/60">Date: {new Date().toISOString().slice(0, 10)} · Validity: 7 Calendar Days</p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowProforma(false)}
                  className="px-3 py-1.5 rounded-lg border border-black/15 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p className="font-bold uppercase text-black/50">Exporter / Seller</p>
                <p className="font-semibold">ROAR COFFEE VIETNAM</p>
                <p>Ho Chi Minh City &amp; Buon Ma Thuot, Vietnam</p>
                <p>Port of Loading: {loadingPort.label}</p>
              </div>
              <div>
                <p className="font-bold uppercase text-black/50">Consignee / Buyer</p>
                <p className="font-semibold">{buyerCompany || 'International Coffee Importer'}</p>
                <p>{buyerCountry || destPort.label}</p>
                <p>Port of Destination: {destPort.label}</p>
              </div>
            </div>

            <table className="w-full text-left text-xs border-collapse border border-black/15">
              <thead>
                <tr className="bg-black/5">
                  <th className="p-2.5 border border-black/15">Description of Goods</th>
                  <th className="p-2.5 border border-black/15 text-right">Quantity</th>
                  <th className="p-2.5 border border-black/15 text-right">Unit Price ({incoterm})</th>
                  <th className="p-2.5 border border-black/15 text-right">Amount (USD)</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr>
                  <td className="p-2.5 border border-black/15">
                    <p className="font-semibold">{selectedSku?.name_en || selectedSku?.name_vi || 'Vietnam Green Coffee Beans'}</p>
                    <p className="text-black/60">
                      SKU: {selectedSku?.sku || 'ROAR-GRN'} · Packing: {effectiveBags} × 60kg ({packagingType === 'grainpro' ? 'GrainPro + Jute' : 'Jute'}) · 1 × {containerType.toUpperCase()} FCL
                    </p>
                  </td>
                  <td className="p-2.5 border border-black/15 text-right">{netWeightMt.toFixed(2)} MT</td>
                  <td className="p-2.5 border border-black/15 text-right">{fmtUsd(quote.usdPerMtFinal)} / MT</td>
                  <td className="p-2.5 border border-black/15 text-right font-bold">{fmtUsd(quote.totalUsd)}</td>
                </tr>
              </tbody>
            </table>

            <div className="text-xs text-black/70 space-y-1">
              <p><strong>Payment Terms:</strong> 30% T/T deposit upon Sales Contract signing, 70% T/T against copy of B/L or Irrevocable L/C at sight.</p>
              <p><strong>Documents Provided:</strong> Commercial Invoice, Packing List, Full Set 3/3 Original B/L, Phytosanitary Certificate, Fumigation Certificate, Certificate of Origin (C/O).</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
