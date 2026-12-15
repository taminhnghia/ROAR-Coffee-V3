import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Coffee,
  MapPin,
  Printer,
  QrCode,
  Search,
  Send,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useI18n } from '../i18n/I18nContext';

interface EquipmentUnit {
  id?: number;
  unit_code: string;
  model_name: string;
  serial_number?: string;
  client_name: string;
  location_address: string;
  ownership_type: string;
  install_date?: string;
  last_service_date: string;
  next_service_due: string;
  shot_counter?: number;
  status: string;
}

interface ServiceLogRow {
  id: number;
  log_type: string;
  summary: string;
  technician_name: string;
  parts_replaced: string;
  status: string;
  created_at: string;
}

const OWNERSHIP_LABEL: Record<string, string> = {
  loaner: 'Máy cho mượn văn phòng / đối tác',
  franchise: 'Máy chuỗi nhượng quyền ROAR Café',
  chain_owned: 'Máy nội bộ chuỗi ROAR Café',
  sold: 'Máy đã bàn giao (Bảo hành ROAR)',
};

function statusChip(status: string) {
  if (status === 'needs_service') {
    return {
      text: 'Đang chờ kỹ thuật viên xử lý',
      cls: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
    };
  }
  if (status === 'due_soon') {
    return {
      text: 'Sắp đến kỳ vệ sinh / tẩy cặn',
      cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    };
  }
  return {
    text: 'Đang vận hành ổn định',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  };
}

export function EquipmentQrServicePage() {
  const { unitCode: paramUnitCode } = useParams<{ unitCode?: string }>();
  const navigate = useNavigate();
  const { apiFetch, showToast } = useStore();
  const { t, localePath } = useI18n();

  const [fleet, setFleet] = useState<EquipmentUnit[]>([]);
  const [searchCode, setSearchCode] = useState(paramUnitCode || '');
  const [activeUnit, setActiveUnit] = useState<EquipmentUnit | null>(null);
  const [logs, setLogs] = useState<ServiceLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);

  // Urgent Issue Report Form
  const [issueSummary, setIssueSummary] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [reporting, setReporting] = useState(false);

  const loadUnitDetail = useCallback(
    async (code: string) => {
      const clean = code.trim().toUpperCase();
      if (!clean) return;
      setLoading(true);
      setNotFoundError('');
      try {
        const res = await apiFetch(`/api/equipment/${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (!res.ok) {
          setActiveUnit(null);
          setLogs([]);
          setNotFoundError(data.error || 'Không tìm thấy mã máy pha này.');
          return;
        }
        setActiveUnit(data.unit);
        setLogs(data.logs || []);
        setSearchCode(data.unit.unit_code);
      } finally {
        setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    let active = true;
    apiFetch('/api/equipment')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        const list = (d?.units || []) as EquipmentUnit[];
        setFleet(list);
        const initialCode = paramUnitCode || list[0]?.unit_code || '';
        if (initialCode) {
          void loadUnitDetail(initialCode);
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiFetch, paramUnitCode, loadUnitDetail]);

  const passportUrl =
    activeUnit && typeof window !== 'undefined'
      ? `${window.location.origin}/bao-tri-thiet-bi/${encodeURIComponent(activeUnit.unit_code)}`
      : '';

  useEffect(() => {
    if (!passportUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(passportUrl, { width: 220, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [passportUrl]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = searchCode.trim().toUpperCase();
    if (!code) return;
    navigate(`/bao-tri-thiet-bi/${encodeURIComponent(code)}`);
    void loadUnitDetail(code);
  };

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit) return;
    setReporting(true);
    try {
      const res = await apiFetch(`/api/equipment/${encodeURIComponent(activeUnit.unit_code)}/report-issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: issueSummary.trim(),
          reporterPhone: reporterPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể gửi báo lỗi kỹ thuật.');
        return;
      }
      showToast(data.message || 'Đã gửi yêu cầu kỹ thuật gấp cho đội bảo trì ROAR.');
      setIssueSummary('');
      setReporterPhone('');
      await loadUnitDetail(activeUnit.unit_code);
    } finally {
      setReporting(false);
    }
  };

  const st = statusChip(activeUnit?.status || 'healthy');

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header + Quick Lookup */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#202020]/10 dark:border-white/10 pb-6">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#00552B] dark:text-[#C6A667] flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5" />
            ROAR TECHNICAL CARE · {t('HỘ CHIẾU BẢO TRÌ THIẾT BỊ QR', 'EQUIPMENT QR SERVICE PASSPORT')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
            {t('Lý Lịch Bảo Trì & Gọi Kỹ Thuật Máy Pha Cà Phê', 'Espresso Machine QR Passport & Dispatch')}
          </h1>
          <p className="text-sm text-[#202020]/70 dark:text-[#F4F1EA]/70">
            {t(
              'Quét mã QR dán trên thân máy pha để xem lịch sử tẩy cặn, thay gioăng, hạn bảo trì tiếp theo và gọi kỹ thuật viên ROAR chỉ với 1 chạm.',
              'Scan the machine QR label to check descaling & gasket history, next service due date, and dispatch ROAR technicians in one tap.'
            )}
          </p>
        </div>

        <form onSubmit={handleLookupSubmit} className="flex gap-2 w-full lg:w-auto">
          <input
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            placeholder="VD: ROAR-EQ-001"
            className="flex-1 lg:w-52 px-3 py-2 rounded-lg bg-white dark:bg-[#141E19] border border-[#202020]/15 dark:border-white/15 font-mono text-xs uppercase"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5" />
            {t('Tra mã máy', 'Lookup')}
          </button>
        </form>
      </div>

      {/* Quick Demo Fleet Switcher */}
      {fleet.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#202020]/60 dark:text-white/60 mr-1">
            {t('Thiết bị đang quản lý:', 'Active Fleet:')}
          </span>
          {fleet.map((u) => {
            const selected = activeUnit?.unit_code === u.unit_code;
            return (
              <button
                key={u.unit_code}
                type="button"
                onClick={() => {
                  navigate(`/bao-tri-thiet-bi/${encodeURIComponent(u.unit_code)}`);
                  void loadUnitDetail(u.unit_code);
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  selected
                    ? 'bg-[#00552B] text-white border-[#00552B]'
                    : 'bg-white dark:bg-[#141E19] border-[#202020]/12 dark:border-white/12 hover:border-[#00552B]/40'
                }`}
              >
                <span className="font-mono">{u.unit_code}</span> · {u.client_name}
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="h-56 rounded-2xl border border-[#202020]/10 dark:border-white/10 animate-pulse bg-[#202020]/5" />
      ) : notFoundError || !activeUnit ? (
        <div className="rounded-2xl border border-red-500/25 bg-red-500/10 p-6 text-sm text-red-800 dark:text-red-300 space-y-2">
          <p className="font-bold">{notFoundError || 'Chưa chọn mã thiết bị.'}</p>
          <p className="text-xs">
            Vui lòng kiểm tra lại tem mã dán bên hông máy (VD: ROAR-EQ-001, ROAR-EQ-002, ROAR-EQ-003) hoặc liên hệ hotline kỹ thuật ROAR.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Machine Passport & Service Timeline */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-[#00552B]/10 dark:bg-[#C6A667]/15 text-[#00552B] dark:text-[#C6A667]">
                      {activeUnit.unit_code}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${st.cls}`}>
                      {st.text}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">{activeUnit.model_name}</h2>
                  <p className="text-xs text-[#202020]/65 dark:text-white/65 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
                    <strong>{activeUnit.client_name}</strong>
                    {activeUnit.location_address ? ` — ${activeUnit.location_address}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  In Tem QR Dán Máy
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-[#F7F5F0] dark:bg-[#0D1511] p-3">
                  <p className="text-[#202020]/55 dark:text-white/55">Số Serial</p>
                  <p className="font-mono font-bold mt-1">{activeUnit.serial_number || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F7F5F0] dark:bg-[#0D1511] p-3">
                  <p className="text-[#202020]/55 dark:text-white/55">Bộ đếm Shot</p>
                  <p className="font-mono font-bold tabular-nums mt-1">
                    {Number(activeUnit.shot_counter || 0).toLocaleString('vi-VN')} ly
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F5F0] dark:bg-[#0D1511] p-3">
                  <p className="text-[#202020]/55 dark:text-white/55">Bảo trì gần nhất</p>
                  <p className="font-mono font-bold mt-1">{activeUnit.last_service_date || '—'}</p>
                </div>
                <div className="rounded-xl bg-[#F7F5F0] dark:bg-[#0D1511] p-3">
                  <p className="text-[#202020]/55 dark:text-white/55 flex items-center gap-1">
                    <CalendarClock className="w-3 h-3 text-[#00552B] dark:text-[#C6A667]" />
                    Hạn bảo trì tới
                  </p>
                  <p className="font-mono font-bold text-[#00552B] dark:text-[#C6A667] mt-1">
                    {activeUnit.next_service_due || '—'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#202020]/65 dark:text-white/65 border-t border-[#202020]/10 dark:border-white/10 pt-3">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                  {OWNERSHIP_LABEL[activeUnit.ownership_type] || activeUnit.ownership_type}
                </span>
                <span>Ngày lắp đặt: {activeUnit.install_date || '—'}</span>
              </div>
            </div>

            {/* Maintenance & Service Log History */}
            <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#202020]/10 dark:border-white/10">
                <h3 className="text-sm font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                  Nhật Ký Bảo Trì, Thay Linh Kiện &amp; Xử Lý Sự Cố ({logs.length})
                </h3>
              </div>
              {logs.length === 0 ? (
                <div className="p-6 text-xs text-[#202020]/60 dark:text-white/60 text-center">
                  Chưa có nhật ký bảo trì nào được ghi nhận.
                </div>
              ) : (
                <div className="divide-y divide-[#202020]/8 dark:divide-white/8">
                  {logs.map((log) => {
                    const isIssue = log.log_type === 'issue_report';
                    return (
                      <div key={log.id} className="p-4 sm:p-5 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 font-bold ${
                              isIssue && log.status === 'open'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-[#00552B] dark:text-[#7CE0AD]'
                            }`}
                          >
                            {isIssue && log.status === 'open' ? (
                              <AlertTriangle className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            {isIssue
                              ? log.status === 'open'
                                ? 'Báo sự cố (Đang mở)'
                                : 'Sự cố đã khắc phục'
                              : 'Bảo trì định kỳ'}
                          </span>
                          <span className="font-mono text-[#202020]/55 dark:text-white/55">
                            {log.created_at?.slice(0, 16)} · {log.technician_name}
                          </span>
                        </div>
                        <p className="text-[#1A1F1C] dark:text-[#F4F1EA] leading-relaxed">{log.summary}</p>
                        {log.parts_replaced && (
                          <p className="text-[11px] text-[#202020]/65 dark:text-white/65">
                            Linh kiện thay thế: <strong>{log.parts_replaced}</strong>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: 1-Tap Urgent Technician Dispatch Form */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleReportIssue}
              className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-white dark:bg-[#141E19] p-6 space-y-4"
            >
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Gọi Kỹ Thuật Viên Gấp (Cam kết phản hồi trong 2h nội thành)
                </p>
                <h3 className="text-base font-bold text-[#1A1F1C] dark:text-[#F4F1EA]">
                  Báo Lỗi / Yêu Cầu Bảo Trì Cho {activeUnit.unit_code}
                </h3>
                <p className="text-xs text-[#202020]/65 dark:text-white/65">
                  Đội kỹ thuật ROAR sẽ nhận thông tin ngay kèm đúng mã máy, số serial và địa chỉ lắp đặt để mang đúng linh kiện thay thế.
                </p>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                    Mô tả tình trạng máy *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={issueSummary}
                    onChange={(e) => setIssueSummary(e.target.value)}
                    placeholder="VD: Họng pha số 1 bị rỉ nước quanh gioăng, áp suất chỉ lên 6 bar hoặc vòi hơi đánh sữa yếu..."
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#202020]/70 dark:text-white/70 mb-1">
                    Số điện thoại Barista / Quản lý tại điểm bán *
                  </label>
                  <input
                    required
                    value={reporterPhone}
                    onChange={(e) => setReporterPhone(e.target.value)}
                    placeholder="0909 123 456"
                    className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#0D1511] border border-[#202020]/15 dark:border-white/15 font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={reporting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#00552B] hover:bg-[#003D25] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {reporting ? 'Đang gửi lệnh điều phối KTV...' : 'Gửi Yêu Cầu Kỹ Thuật Ngay'}
              </button>
            </form>

            <div className="rounded-2xl border border-[#202020]/10 dark:border-white/10 bg-[#F8F6F0] dark:bg-[#121D18] p-5 space-y-2.5 text-xs">
              <p className="font-bold text-[#1A1F1C] dark:text-[#F4F1EA] flex items-center gap-1.5">
                <Coffee className="w-4 h-4 text-[#00552B] dark:text-[#C6A667]" />
                Chương Trình Cho Mượn Máy Pha Văn Phòng &amp; Quán Café
              </p>
              <p className="text-[#202020]/70 dark:text-white/70 leading-relaxed">
                Doanh nghiệp và quán ký hợp đồng hạt rang định kỳ cùng ROAR được hỗ trợ máy pha Espresso miễn phí khấu hao, bảo trì tẩy cặn định kỳ 30 ngày/lần và máy dự phòng thay thế ngay khi có sự cố.
              </p>
              <Link
                to={localePath('/ca-phe-van-phong-su-kien')}
                className="inline-flex items-center font-semibold text-[#00552B] dark:text-[#C6A667] hover:underline"
              >
                Xem gói mượn máy cho văn phòng &amp; đối tác →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Printable Machine QR Label Modal */}
      {showQrModal && activeUnit && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white text-[#111111] p-6 text-center space-y-3 border border-black/15">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#00552B]">
              ROAR TECHNICAL CARE · QR PASSPORT
            </p>
            <h3 className="text-sm font-bold">{activeUnit.model_name}</h3>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR ${activeUnit.unit_code}`}
                className="w-44 h-44 mx-auto border border-black/10 rounded-lg p-1.5"
              />
            )}
            <p className="font-mono text-sm font-bold text-[#00552B]">{activeUnit.unit_code}</p>
            <p className="text-[11px] text-black/70">
              Quét mã để xem lịch bảo trì định kỳ hoặc gọi KTV xử lý sự cố 24/7.
            </p>
            <div className="flex justify-center gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="px-3.5 py-2 rounded-lg border border-black/20 text-xs font-semibold cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00552B] text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                In Tem QR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
