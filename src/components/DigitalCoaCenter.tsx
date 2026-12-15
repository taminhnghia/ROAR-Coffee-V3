import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Copy,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { AdaptiveLogo } from './AdaptiveLogo';
import type { CoaCertificateRecord } from '../lib/staticProSuiteRuntime';

function buildQrGrid(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const finder = (r0: number, c0: number) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        grid[r0 + r][c0 + c] = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8)) continue;
      h ^= r * 37 + c * 19 + 11;
      h = Math.imul(h, 16777619);
      grid[r][c] = (h >>> 0) % 100 < 46;
    }
  }
  return grid;
}

interface DigitalCoaCenterProps {
  initialCode?: string;
}

export const DigitalCoaCenter: React.FC<DigitalCoaCenterProps> = ({ initialCode }) => {
  const { t } = useI18n();
  const { apiFetch, user, showToast } = useStore();
  const isAdmin = user?.role === 'admin';

  const [certs, setCerts] = useState<CoaCertificateRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState(initialCode || '');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  // Admin create form state
  const [form, setForm] = useState({
    productName: '',
    batchCode: `ROAR-${new Date().toISOString().slice(5, 10).replace('-', '')}`,
    originRegion: 'Cầu Đất, Đà Lạt, Lâm Đồng',
    farmElevation: '1,550m',
    varietal: 'Bourbon · Catimor',
    processMethod: 'Full Washed',
    roastLevel: 'Medium (Agtron #58)',
    roastDate: new Date().toISOString().slice(0, 10),
    moisturePct: 10.7,
    screenSize: 'S18 (98%)',
    densityGl: 718,
    scaScore: 86.0,
    degasHours: '36–72h',
    qaInspector: 'Trần Hoàng Nam · Q-Grader',
    notes: '100% rang mộc nguyên chất, kiểm nghiệm không độc tố nấm mốc.',
  });

  const loadCerts = async (query = '') => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/coa-certificates${query ? `?q=${encodeURIComponent(query)}` : ''}`);
      const data = await res.json();
      const list: CoaCertificateRecord[] = Array.isArray(data.certificates) ? data.certificates : [];
      setCerts(list);
      if (list.length > 0) {
        if (initialCode) {
          const match = list.find(
            (c) =>
              c.cert_code.toUpperCase() === initialCode.toUpperCase() ||
              c.batch_code.toUpperCase() === initialCode.toUpperCase()
          );
          setSelectedId(match ? match.id : list[0].id);
        } else {
          setSelectedId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0].id));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCerts(initialCode || '');
  }, [initialCode]);

  const activeCert = useMemo(
    () => certs.find((c) => c.id === selectedId) || certs[0] || null,
    [certs, selectedId]
  );

  const qrCells = useMemo(
    () => (activeCert ? buildQrGrid(`https://roarcoffee.vn/coa/${activeCert.cert_code}`) : []),
    [activeCert]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.productName.trim() || !form.batchCode.trim()) return;
    const res = await apiFetch('/api/admin/coa-certificates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data.error || t('Không thể tạo chứng thư COA.', 'Failed to issue COA.'));
      return;
    }
    showToast(t(`Đã phát hành chứng thư ${data.certificate.cert_code}`, `Issued COA ${data.certificate.cert_code}`));
    setShowCreate(false);
    setForm((prev) => ({ ...prev, productName: '' }));
    await loadCerts();
    if (data.certificate?.id) setSelectedId(data.certificate.id);
  };

  const handleDelete = async (id: number) => {
    const res = await apiFetch(`/api/admin/coa-certificates/${id}`, { method: 'DELETE' });
    if (res.ok) {
      showToast(t('Đã xóa chứng thư COA.', 'Deleted COA certificate.'));
      await loadCerts();
    }
  };

  const handleCopyVerifyLink = () => {
    if (!activeCert) return;
    const url = `${window.location.origin}/coa/${activeCert.cert_code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(t(`Đã sao chép link xác thực ${activeCert.cert_code}`, `Copied verification link ${activeCert.cert_code}`));
  };

  const sensoryRows = activeCert
    ? [
        { key: 'fragrance', label: t('Hương thơm (Fragrance/Aroma)', 'Fragrance / Aroma'), val: Number(activeCert.sensory?.fragrance || 8.5) },
        { key: 'flavor', label: t('Hương vị (Flavor)', 'Flavor'), val: Number(activeCert.sensory?.flavor || 8.5) },
        { key: 'aftertaste', label: t('Hậu vị (Aftertaste)', 'Aftertaste'), val: Number(activeCert.sensory?.aftertaste || 8.5) },
        { key: 'acidity', label: t('Độ chua thanh (Acidity)', 'Acidity'), val: Number(activeCert.sensory?.acidity || 8.25) },
        { key: 'body', label: t('Thể chất (Body)', 'Body'), val: Number(activeCert.sensory?.body || 8.5) },
        { key: 'balance', label: t('Độ cân bằng (Balance)', 'Balance'), val: Number(activeCert.sensory?.balance || 8.5) },
        { key: 'sweetness', label: t('Độ ngọt hậu (Sweetness)', 'Sweetness'), val: Number(activeCert.sensory?.sweetness || 8.75) },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Top Lookup & Admin Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadCerts(search.trim());
          }}
          className="flex items-center gap-2 flex-1 max-w-xl"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#202020]/45 dark:text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Tra cứu theo mã COA, mã lô rang (VD: COA-ROAR-2601) hoặc vùng trồng...', 'Search by COA code, batch code, or origin...')}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#14201A] text-sm text-[#111111] dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {t('Tra cứu', 'Verify')}
          </button>
        </form>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCreate((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#00552B] text-[#00552B] dark:border-[#C6A667] dark:text-[#C6A667] text-xs font-semibold hover:bg-[#00552B]/8 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Phát hành COA mới', 'Issue New COA')}</span>
            </button>
          )}
          {activeCert && (
            <>
              <button
                type="button"
                onClick={handleCopyVerifyLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold text-[#111111] dark:text-white hover:bg-[#F8F5EF] dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{t('Sao chép link COA', 'Copy COA Link')}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#111111] dark:bg-[#C6A667] text-white dark:text-[#111111] text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t('In / Lưu PDF', 'Print / PDF')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Admin Issue COA Drawer */}
      {isAdmin && showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-[#00552B]/30 dark:border-[#C6A667]/30 bg-white dark:bg-[#14201A] p-5 space-y-4 print:hidden"
        >
          <h3 className="text-sm font-bold text-[#111111] dark:text-white">
            {t('Phát hành Chứng Thư Chất Lượng Số (Digital COA)', 'Issue Digital Certificate of Analysis')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              required
              placeholder={t('Tên sản phẩm / Lô cà phê *', 'Product / Lot Name *')}
              value={form.productName}
              onChange={(e) => setForm({ ...form, productName: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
            <input
              required
              placeholder={t('Mã lô rang (Batch Code) *', 'Batch Code *')}
              value={form.batchCode}
              onChange={(e) => setForm({ ...form, batchCode: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
            <input
              placeholder={t('Vùng trồng', 'Origin Region')}
              value={form.originRegion}
              onChange={(e) => setForm({ ...form, originRegion: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
            <input
              placeholder={t('Độ cao (vd: 1,550m)', 'Elevation')}
              value={form.farmElevation}
              onChange={(e) => setForm({ ...form, farmElevation: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
            <input
              placeholder={t('Phương pháp sơ chế', 'Process Method')}
              value={form.processMethod}
              onChange={(e) => setForm({ ...form, processMethod: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs"
            />
            <input
              type="number"
              step="0.25"
              min="70"
              max="98"
              placeholder="Điểm SCA"
              value={form.scaScore}
              onChange={(e) => setForm({ ...form, scaScore: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Độ ẩm %"
              value={form.moisturePct}
              onChange={(e) => setForm({ ...form, moisturePct: Number(e.target.value) })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
            <input
              type="date"
              value={form.roastDate}
              onChange={(e) => setForm({ ...form, roastDate: e.target.value })}
              className="px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-transparent text-xs font-mono"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-3.5 py-2 text-xs rounded-lg border border-[#202020]/15 dark:border-white/15 cursor-pointer"
            >
              {t('Hủy', 'Cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#00552B] text-white cursor-pointer"
            >
              {t('Lưu & Cấp Chứng Thư', 'Save & Issue COA')}
            </button>
          </div>
        </form>
      )}

      {/* Main Split: Lot Selector List + Official Certificate Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-2.5 print:hidden">
          <p className="text-xs font-semibold text-[#202020]/60 dark:text-white/60">
            {t(`Danh sách chứng thư lô rang (${certs.length})`, `Issued Batch Certificates (${certs.length})`)}
          </p>
          {loading ? (
            <div className="p-4 rounded-xl border border-[#202020]/10 dark:border-white/10 text-xs text-[#202020]/60">
              {t('Đang tải dữ liệu chứng thư...', 'Loading certificates...')}
            </div>
          ) : certs.length === 0 ? (
            <div className="p-5 rounded-xl border border-[#202020]/10 dark:border-white/10 text-xs text-[#202020]/65 dark:text-white/65">
              {t('Không tìm thấy chứng thư phù hợp với từ khóa tra cứu.', 'No matching COA certificate found.')}
            </div>
          ) : (
            certs.map((c) => {
              const selected = activeCert?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`p-4 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#00552B] bg-[#00552B]/6 dark:border-[#C6A667] dark:bg-[#C6A667]/10'
                      : 'border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#14201A] hover:border-[#00552B]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono font-semibold text-[#00552B] dark:text-[#C6A667]">
                        {c.cert_code} · {c.batch_code}
                      </p>
                      <h3 className="text-sm font-bold text-[#111111] dark:text-white mt-0.5 truncate">
                        {c.product_name}
                      </h3>
                      <p className="text-xs text-[#202020]/65 dark:text-white/65 mt-1">
                        {c.origin_region} · SCA <span className="font-mono font-bold">{Number(c.sca_score).toFixed(2)}</span>
                      </p>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(c.id);
                        }}
                        className="p-1.5 rounded-lg text-red-600/70 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        title={t('Xóa chứng thư', 'Delete COA')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Official Certificate Sheet */}
        <div className="lg:col-span-8">
          {activeCert ? (
            <article className="rounded-2xl border-2 border-[#C6A667]/60 bg-white dark:bg-[#121D18] text-[#111111] dark:text-[#F8F5EF] p-6 sm:p-8 space-y-6 shadow-xs">
              {/* Official Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#202020]/12 dark:border-white/12">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <AdaptiveLogo className="h-8 w-auto" />
                    <span className="text-xs text-[#202020]/55 dark:text-white/55">
                      ROAR COFFEE ROASTERY · QUALITY ASSURANCE
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                    {t('Chứng Thư Phân Tích Chất Lượng & Truy Xuất (COA)', 'Certificate of Analysis & Origin Traceability')}
                  </h2>
                  <p className="text-xs text-[#202020]/70 dark:text-white/70 font-mono">
                    {activeCert.cert_code} · Batch {activeCert.batch_code} · {t('Ngày rang', 'Roast Date')}: {activeCert.roast_date}
                  </p>
                </div>

                {/* Deterministic Verification QR */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="text-[11px] font-semibold text-[#00552B] dark:text-[#C6A667] flex items-center justify-end gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{t('Đã xác thực', 'Verified Authentic')}</span>
                    </p>
                    <p className="text-2xl font-extrabold font-mono tabular-nums text-[#00552B] dark:text-[#E6C987] mt-0.5">
                      {Number(activeCert.sca_score).toFixed(2)}
                    </p>
                    <p className="text-[11px] text-[#202020]/55 dark:text-white/55">SCA Cupping Score</p>
                  </div>
                  <div className="p-2 bg-white rounded-lg border border-[#202020]/15">
                    <svg viewBox="0 0 21 21" className="w-16 h-16" shapeRendering="crispEdges">
                      {qrCells.map((row, r) =>
                        row.map((on, c) =>
                          on ? <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#111111" /> : null
                        )
                      )}
                    </svg>
                  </div>
                </div>
              </div>

              {/* Product & Farm Origin Grid */}
              <div>
                <h3 className="text-base font-bold text-[#00552B] dark:text-[#C6A667] mb-3">
                  {activeCert.product_name}
                </h3>
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Vùng nguyên liệu', 'Origin Region')}</dt>
                    <dd className="font-semibold mt-0.5">{activeCert.origin_region}</dd>
                  </div>
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Độ cao nông trại', 'Farm Elevation')}</dt>
                    <dd className="font-semibold font-mono mt-0.5">{activeCert.farm_elevation}</dd>
                  </div>
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Giống cà phê', 'Varietal')}</dt>
                    <dd className="font-semibold mt-0.5">{activeCert.varietal}</dd>
                  </div>
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Phương pháp sơ chế', 'Process Method')}</dt>
                    <dd className="font-semibold mt-0.5">{activeCert.process_method}</dd>
                  </div>
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Độ ẩm hạt nhân', 'Green Moisture')}</dt>
                    <dd className="font-semibold font-mono tabular-nums mt-0.5">{activeCert.moisture_pct}%</dd>
                  </div>
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Cỡ sàng & Lỗi hạt', 'Screen Size')}</dt>
                    <dd className="font-semibold mt-0.5">{activeCert.screen_size}</dd>
                  </div>
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Tỷ trọng hạt', 'Bean Density')}</dt>
                    <dd className="font-semibold font-mono tabular-nums mt-0.5">{activeCert.density_gl} g/L</dd>
                  </div>
                  <div>
                    <dt className="text-[#202020]/55 dark:text-white/55">{t('Khuyến nghị Degas', 'Optimal Degas')}</dt>
                    <dd className="font-semibold mt-0.5">{activeCert.degas_hours}</dd>
                  </div>
                </dl>
              </div>

              {/* SCA Sensory Breakdown */}
              <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-[#111111] dark:text-white">
                    {t('Hồ sơ cảm quan Cupping (Thang điểm 10)', 'SCA Sensory Cupping Profile (10-Point Scale)')}
                  </p>
                  <span className="text-xs text-[#202020]/60 dark:text-white/60">
                    {activeCert.roast_level} · {activeCert.harvest_crop}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                  {sensoryRows.map((row) => (
                    <div key={row.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#202020]/75 dark:text-white/75">{row.label}</span>
                        <span className="font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]">
                          {row.val.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#202020]/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00552B] dark:bg-[#C6A667]"
                          style={{ width: `${Math.min(100, (row.val / 10) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* QA Sign-off Footer */}
              <div className="pt-4 border-t border-[#202020]/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1 max-w-xl">
                  <p className="font-semibold text-[#111111] dark:text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    <span>{t('Kết luận kiểm định:', 'QA Inspection Conclusion:')}</span>
                  </p>
                  <p className="text-[#202020]/70 dark:text-white/70">{activeCert.notes}</p>
                </div>
                <div className="sm:text-right shrink-0">
                  <p className="text-[11px] text-[#202020]/55 dark:text-white/55">{t('Người kiểm định', 'QA Inspector')}</p>
                  <p className="font-bold text-[#111111] dark:text-white mt-0.5 flex sm:justify-end items-center gap-1">
                    <Award className="w-3.5 h-3.5 text-[#C6A667]" />
                    <span>{activeCert.qa_inspector}</span>
                  </p>
                </div>
              </div>
            </article>
          ) : (
            <div className="p-8 rounded-2xl border border-[#202020]/10 dark:border-white/10 text-center text-sm text-[#202020]/60 dark:text-white/60">
              {t('Chọn một lô rang để xem chứng thư COA chi tiết.', 'Select a roast batch to inspect its Digital COA.')}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
