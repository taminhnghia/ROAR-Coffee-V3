import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ErpAttendanceLocation,
  ErpSuiteState,
} from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import {
  ErpFastBarcodeScannerModal,
  type ScanResultFeedback,
} from './ErpFastBarcodeScannerModal';
import { ErpEmployeeLink } from './ErpEmployeeLink';

interface ErpQrGpsAttendancePanelProps {
  state: ErpSuiteState | null;
  isManager: boolean;
  canEditConfig?: boolean;
  canDeleteConfig?: boolean;
  currentUserName: string;
  onStateUpdated: (next: ErpSuiteState) => void;
}

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export const ErpQrGpsAttendancePanel: React.FC<ErpQrGpsAttendancePanelProps> = ({
  state,
  isManager,
  canEditConfig,
  canDeleteConfig,
  currentUserName,
  onStateUpdated,
}) => {
  const effectiveCanEdit = canEditConfig ?? isManager;
  const effectiveCanDelete = canDeleteConfig ?? isManager;
  const [editingLocationId, setEditingLocationId] = useState<string | null>(null);
  const [confirmDeleteLocId, setConfirmDeleteLocId] = useState<string | null>(null);
  const [tab, setTab] = useState<'checkin' | 'logs' | 'locations'>('checkin');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selectedLocId, setSelectedLocId] = useState<string>('');
  const [qrInput, setQrInput] = useState('');
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [qrAction, setQrAction] = useState<'check_in' | 'check_out'>('check_in');
  const [userGps, setUserGps] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [logDateFilter, setLogDateFilter] = useState('');
  const [logSearch, setLogSearch] = useState('');

  // QR Poster preview state
  const [qrModalLoc, setQrModalLoc] = useState<ErpAttendanceLocation | null>(null);
  const [qrTokenInfo, setQrTokenInfo] = useState<{
    token: string;
    dataUrl: string;
    expiresInSec: number;
  } | null>(null);

  // New location form
  const [locForm, setLocForm] = useState({
    code: '',
    name: '',
    address: '',
    warehouseId: '',
    latitude: '',
    longitude: '',
    radiusMeters: '150',
    shiftStartTime: '08:30',
    shiftEndTime: '17:30',
    allowQr: true,
    allowGps: true,
  });

  const locations = state?.attendanceLocations || [];
  const records = state?.attendanceRecords || [];
  const warehouses = state?.warehouses || [];
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!selectedLocId && locations[0]) {
      setSelectedLocId(locations[0].id);
    }
  }, [locations, selectedLocId]);

  const todayRecords = useMemo(
    () => records.filter((r) => r.date === today),
    [records, today]
  );

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return records.filter((r) => {
      if (logDateFilter && r.date !== logDateFilter) return false;
      if (!q) return true;
      return (
        r.employeeName.toLowerCase().includes(q) ||
        r.employeeCode.toLowerCase().includes(q) ||
        r.locationName.toLowerCase().includes(q)
      );
    });
  }, [records, logDateFilter, logSearch]);

  const fetchUserGps = (): Promise<{ lat: number; lng: number; acc: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Trình duyệt không hỗ trợ GPS.'));
        return;
      }
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            acc: Math.round(pos.coords.accuracy || 0),
          };
          setUserGps(coords);
          setLocating(false);
          resolve(coords);
        },
        (err) => {
          setLocating(false);
          reject(new Error(err.message || 'Không lấy được vị trí GPS.'));
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    });
  };

  const handleGpsCheck = async (action: 'check_in' | 'check_out') => {
    const locId = selectedLocId || locations[0]?.id;
    if (!locId) {
      setNotice({
        type: 'err',
        text: 'Chưa có Địa điểm làm việc nào. Quản lý vui lòng tạo địa điểm ở tab "Địa điểm GPS & In QR" hoặc Master Setup → Chi nhánh.',
      });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const gps = await fetchUserGps();
      const res = await memberAuthFetch('/api/erp/attendance/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'gps',
          action,
          locationId: locId,
          latitude: gps.lat,
          longitude: gps.lng,
          gpsAccuracyMeters: gps.acc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Chấm công GPS thất bại.');
      if (data.state) onStateUpdated(data.state);
      setNotice({
        type: 'ok',
        text: data.message || `Đã chấm công ${action === 'check_in' ? 'Vào ca' : 'Ra ca'} qua GPS thành công.`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi chấm công GPS.' });
    } finally {
      setBusy(false);
    }
  };

  const submitQrCheck = async (
    token: string,
    action: 'check_in' | 'check_out'
  ): Promise<ScanResultFeedback> => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/attendance/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          method: 'qr',
          action,
          qrToken: token.trim(),
          latitude: userGps?.lat,
          longitude: userGps?.lng,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Mã QR chấm công không hợp lệ hoặc đã hết hạn.';
        setNotice({ type: 'err', text: msg });
        return { ok: false, code: token.slice(0, 20), label: msg };
      }
      if (data.state) onStateUpdated(data.state);
      const okMsg =
        data.message || `Chấm công QR ${action === 'check_in' ? 'Vào ca' : 'Ra ca'} thành công!`;
      setNotice({ type: 'ok', text: okMsg });
      setQrInput('');
      return { ok: true, code: data.record?.locationName || 'QR-OK', label: okMsg };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ chấm công.';
      setNotice({ type: 'err', text: msg });
      return { ok: false, code: 'ERR', label: msg };
    } finally {
      setBusy(false);
    }
  };

  const loadQrPosterForLocation = async (loc: ErpAttendanceLocation) => {
    setQrModalLoc(loc);
    setQrTokenInfo(null);
    try {
      const res = await memberAuthFetch(
        `/api/erp/attendance/locations/${encodeURIComponent(loc.id)}/qr-token`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không tạo được mã QR.');
      const dataUrl = await QRCode.toDataURL(data.qrToken, { width: 280, margin: 2 });
      setQrTokenInfo({
        token: data.qrToken,
        dataUrl,
        expiresInSec: data.expiresInSeconds || 600,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi tạo QR.' });
    }
  };

  const handlePrintQrPoster = () => {
    if (!qrModalLoc || !qrTokenInfo) return;
    const esc = (v: string) =>
      String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="utf-8" /><title>Poster QR Chấm công - ${esc(qrModalLoc.name)}</title>
<style>
  body { font-family: Arial, sans-serif; text-align: center; padding: 36px; color: #0f172a; }
  .box { border: 3px solid #065f46; border-radius: 20px; padding: 32px; max-width: 520px; margin: 0 auto; }
  h1 { margin: 0; font-size: 24px; color: #065f46; }
  h2 { margin: 8px 0 4px; font-size: 18px; }
  p { margin: 4px 0; font-size: 13px; color: #475569; }
  img { width: 280px; height: 280px; margin: 20px auto; display: block; border: 1px solid #cbd5e1; padding: 8px; border-radius: 12px; }
  .code { font-family: monospace; font-size: 11px; color: #64748b; word-break: break-all; margin-top: 8px; }
</style>
</head>
<body>
  <div class="box">
    <h1>ROAR COFFEE® · CHẤM CÔNG QR</h1>
    <h2>${esc(qrModalLoc.name)} (${esc(qrModalLoc.code)})</h2>
    <p>${esc(qrModalLoc.address)}</p>
    <p>Giờ làm việc: ${esc(qrModalLoc.shiftStartTime)} – ${esc(qrModalLoc.shiftEndTime)} · Bán kính GPS: ${esc(String(qrModalLoc.radiusMeters))}m</p>
    <img src="${qrTokenInfo.dataUrl}" alt="QR Chấm công" />
    <p><strong>Mở ROAR ERP → Chấm công QR/GPS → Quét mã này khi Vào ca & Ra ca</strong></p>
    <div class="code">${esc(qrTokenInfo.token)}</div>
  </div>
</body></html>`;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        window.setTimeout(() => iframe.remove(), 1200);
      }
    };
    iframe.srcdoc = html;
  };

  const startEditLocation = (loc: ErpAttendanceLocation) => {
    setEditingLocationId(loc.id);
    setConfirmDeleteLocId(null);
    setLocForm({
      code: loc.code,
      name: loc.name,
      address: loc.address || '',
      warehouseId: loc.warehouseId || '',
      latitude: String(loc.latitude),
      longitude: String(loc.longitude),
      radiusMeters: String(loc.radiusMeters || 150),
      shiftStartTime: loc.shiftStartTime || '08:30',
      shiftEndTime: loc.shiftEndTime || '17:30',
      allowQr: loc.allowQr !== false,
      allowGps: loc.allowGps !== false,
    });
  };

  const resetLocationForm = () => {
    setEditingLocationId(null);
    setLocForm({
      code: '',
      name: '',
      address: '',
      warehouseId: '',
      latitude: '',
      longitude: '',
      radiusMeters: '150',
      shiftStartTime: '08:30',
      shiftEndTime: '17:30',
      allowQr: true,
      allowGps: true,
    });
  };

  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveCanEdit) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền Sửa cấu hình địa điểm.' });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/attendance/locations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingLocationId ? { id: editingLocationId } : {}),
          ...locForm,
          latitude: Number(locForm.latitude),
          longitude: Number(locForm.longitude),
          radiusMeters: Number(locForm.radiusMeters || 150),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể lưu địa điểm chấm công.');
      if (data.state) onStateUpdated(data.state);
      const wasEdit = Boolean(editingLocationId);
      resetLocationForm();
      setNotice({
        type: 'ok',
        text: wasEdit
          ? `Đã cập nhật địa điểm chấm công "${data.location?.name}".`
          : `Đã tạo địa điểm chấm công QR/GPS "${data.location?.name}".`,
      });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi lưu địa điểm.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLocation = async (id: string) => {
    if (!effectiveCanDelete) {
      setNotice({ type: 'err', text: 'Vai trò hiện tại không có quyền Xóa cấu hình địa điểm.' });
      return;
    }
    setBusy(true);
    try {
      const res = await memberAuthFetch(`/api/erp/attendance/locations/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa địa điểm.');
      if (data.state) onStateUpdated(data.state);
      if (editingLocationId === id) resetLocationForm();
      setConfirmDeleteLocId(null);
      setNotice({ type: 'ok', text: 'Đã xóa địa điểm chấm công.' });
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Lỗi xóa địa điểm.' });
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none';

  return (
    <div className="mb-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-4">
      {/* Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <QrCode className="h-4 w-4 text-emerald-600" />
            Hệ thống Chấm công QR Code & GPS Tại Nơi Làm Việc
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Định vị GPS bán kính Geofence (Haversine) · Quét mã QR chống gian lận HMAC · Đồng bộ tự động với Chi nhánh & Kho
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
          {[
            { id: 'checkin', label: 'Chấm công QR / GPS' },
            { id: 'logs', label: `Bảng công (${records.length})` },
            { id: 'locations', label: `Địa điểm & QR (${locations.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-md px-3 py-1.5 font-semibold whitespace-nowrap ${
                tab === t.id
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="underline text-[11px]">
            Đóng
          </button>
        </div>
      )}

      {/* ==================== TAB 1: CHECK IN / OUT ==================== */}
      {tab === 'checkin' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* GPS Check-In Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Navigation className="h-4 w-4 text-emerald-600" />
                Chấm công bằng Vị trí GPS (Geofencing)
              </div>
              <button
                type="button"
                disabled={locating}
                onClick={() => fetchUserGps().catch((e) => setNotice({ type: 'err', text: e.message }))}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                <RefreshCw className={`h-3 w-3 ${locating ? 'animate-spin' : ''}`} />
                Định vị tôi
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Chọn Địa điểm / Chi nhánh làm việc
              </label>
              <select
                value={selectedLocId}
                onChange={(e) => setSelectedLocId(e.target.value)}
                className={inputCls}
              >
                {locations.length === 0 && (
                  <option value="">-- Chưa có địa điểm GPS nào (tạo ở tab Địa điểm) --</option>
                )}
                {locations.map((loc) => {
                  const dist = userGps
                    ? haversineMeters(userGps.lat, userGps.lng, loc.latitude, loc.longitude)
                    : null;
                  return (
                    <option key={loc.id} value={loc.id}>
                      [{loc.code}] {loc.name} · Bán kính {loc.radiusMeters}m
                      {dist !== null ? ` (Cách bạn ${dist}m)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {userGps && (
              <div className="text-[11px] font-mono text-slate-600 dark:text-slate-400">
                Vị trí hiện tại: {userGps.lat}, {userGps.lng} (Sai số ±{userGps.acc}m)
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy || locating || locations.length === 0}
                onClick={() => handleGpsCheck('check_in')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <LogIn className="h-4 w-4" />
                Vào ca (GPS)
              </button>
              <button
                type="button"
                disabled={busy || locating || locations.length === 0}
                onClick={() => handleGpsCheck('check_out')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <LogOut className="h-4 w-4" />
                Ra ca (GPS)
              </button>
            </div>
          </div>

          {/* QR Code Check-In Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <QrCode className="h-4 w-4 text-sky-600" />
                Chấm công Quét mã QR Tại Nơi Làm Việc
              </div>
              <span className="text-[11px] text-slate-500">HMAC chống chụp lại mã</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setQrAction('check_in');
                  setQrScannerOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-sky-800"
              >
                <Camera className="h-4 w-4" />
                Quét QR Vào ca
              </button>
              <button
                type="button"
                onClick={() => {
                  setQrAction('check_out');
                  setQrScannerOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-600 bg-white px-3 py-2.5 text-xs font-bold text-sky-800 hover:bg-sky-50 dark:bg-slate-900 dark:text-sky-300"
              >
                <Camera className="h-4 w-4" />
                Quét QR Ra ca
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (qrInput.trim()) submitQrCheck(qrInput, qrAction);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="Hoặc dán chuỗi mã QR (ROAR-ATT|...) để xác thực..."
                className={inputCls}
              />
              <button
                type="submit"
                disabled={busy || !qrInput.trim()}
                className="rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-emerald-700 whitespace-nowrap shrink-0"
              >
                Xác thực
              </button>
            </form>

            <div className="text-[11px] text-slate-500">
              Hôm nay ({today}): <strong>{todayRecords.length}</strong> lượt chấm công · Tài khoản:{' '}
              <ErpEmployeeLink name={currentUserName} className="text-[11px]" />
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: ATTENDANCE LOGS ==================== */}
      {tab === 'logs' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={logDateFilter}
              onChange={(e) => setLogDateFilter(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Tìm tên nhân viên, mã NV, địa điểm..."
              className="h-8 w-64 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            {(logDateFilter || logSearch) && (
              <button
                type="button"
                onClick={() => {
                  setLogDateFilter('');
                  setLogSearch('');
                }}
                className="text-xs text-slate-500 underline"
              >
                Xóa lọc
              </button>
            )}
          </div>

          {filteredLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-8 text-center text-xs text-slate-500">
              Chưa có dữ liệu chấm công QR/GPS nào (0).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                    <th className="py-2 pr-2">Ngày</th>
                    <th className="py-2 px-2">Nhân viên</th>
                    <th className="py-2 px-2">Địa điểm làm việc</th>
                    <th className="py-2 px-2">Phương thức</th>
                    <th className="py-2 px-2 text-center">Vào / Ra</th>
                    <th className="py-2 px-2 text-right">Giờ công</th>
                    <th className="py-2 pl-2 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredLogs.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-2 font-mono">{r.date}</td>
                      <td className="py-2 px-2">
                        <ErpEmployeeLink
                          name={r.employeeName}
                          employeeCode={r.employeeCode}
                          className="text-xs"
                        />
                        <div className="text-[10px] text-slate-500">{r.departmentName}</div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {r.locationName}
                        </div>
                        {typeof r.distanceMeters === 'number' && (
                          <div className="text-[10px] text-slate-500 font-mono">
                            Khoảng cách: {r.distanceMeters}m
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 font-semibold uppercase text-[11px]">
                        {r.method === 'qr' ? 'QR Code' : 'GPS'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono tabular-nums">
                        {new Date(r.checkInAt).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        →{' '}
                        {r.checkOutAt
                          ? new Date(r.checkOutAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '--:--'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums font-bold">
                        {r.workedHours.toFixed(2)}h
                      </td>
                      <td className="py-2 pl-2 text-right text-[11px] font-semibold">
                        {r.lateMinutes > 0 ? (
                          <span className="text-amber-600">Muộn {r.lateMinutes}p</span>
                        ) : r.checkOutAt ? (
                          <span className="text-emerald-700 dark:text-emerald-400">Hoàn tất ca</span>
                        ) : (
                          <span className="text-sky-700 dark:text-sky-400">Đúng giờ</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: LOCATIONS & QR POSTERS ==================== */}
      {tab === 'locations' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <form
            onSubmit={handleCreateLocation}
            className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2.5 h-fit"
          >
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-emerald-600" />
                Thêm Điểm Chấm công GPS & QR
              </div>
              <button
                type="button"
                disabled={locating}
                onClick={async () => {
                  try {
                    const gps = await fetchUserGps();
                    setLocForm((p) => ({
                      ...p,
                      latitude: String(gps.lat),
                      longitude: String(gps.lng),
                    }));
                  } catch (err) {
                    setNotice({
                      type: 'err',
                      text: err instanceof Error ? err.message : 'Không lấy được GPS.',
                    });
                  }
                }}
                className="inline-flex items-center gap-1 rounded border border-emerald-600 px-2 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400"
              >
                <Navigation className="h-3 w-3" />
                Lấy GPS hiện tại
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Mã điểm (VD: VP-HCM)"
                value={locForm.code}
                onChange={(e) => setLocForm((p) => ({ ...p, code: e.target.value }))}
                className={inputCls}
              />
              <input
                type="text"
                required
                placeholder="Tên văn phòng / kho / cửa hàng"
                value={locForm.name}
                onChange={(e) => setLocForm((p) => ({ ...p, name: e.target.value }))}
                className={inputCls}
              />
            </div>
            <input
              type="text"
              placeholder="Địa chỉ nơi làm việc"
              value={locForm.address}
              onChange={(e) => setLocForm((p) => ({ ...p, address: e.target.value }))}
              className={inputCls}
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                step="0.000001"
                required
                placeholder="Vĩ độ (Lat)"
                value={locForm.latitude}
                onChange={(e) => setLocForm((p) => ({ ...p, latitude: e.target.value }))}
                className={inputCls}
              />
              <input
                type="number"
                step="0.000001"
                required
                placeholder="Kinh độ (Lng)"
                value={locForm.longitude}
                onChange={(e) => setLocForm((p) => ({ ...p, longitude: e.target.value }))}
                className={inputCls}
              />
              <input
                type="number"
                min={20}
                max={5000}
                placeholder="Bán kính (m)"
                value={locForm.radiusMeters}
                onChange={(e) => setLocForm((p) => ({ ...p, radiusMeters: e.target.value }))}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-slate-500">Vào ca</label>
                <input
                  type="time"
                  value={locForm.shiftStartTime}
                  onChange={(e) => setLocForm((p) => ({ ...p, shiftStartTime: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">Ra ca</label>
                <input
                  type="time"
                  value={locForm.shiftEndTime}
                  onChange={(e) => setLocForm((p) => ({ ...p, shiftEndTime: e.target.value }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500">Gắn Kho</label>
                <select
                  value={locForm.warehouseId}
                  onChange={(e) => setLocForm((p) => ({ ...p, warehouseId: e.target.value }))}
                  className={inputCls}
                >
                  <option value="">-- Không --</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {editingLocationId && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-2.5 py-1.5 text-[11px] text-emerald-800 dark:text-emerald-300">
                <span>Đang chỉnh sửa điểm chấm công <strong>{locForm.code}</strong></span>
                <button
                  type="button"
                  onClick={resetLocationForm}
                  className="inline-flex items-center gap-0.5 font-semibold underline"
                >
                  <X className="h-3 w-3" /> Hủy sửa
                </button>
              </div>
            )}
            {!effectiveCanEdit && (
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                Vai trò hiện tại không có quyền Sửa Cấu hình.
              </div>
            )}
            <button
              type="submit"
              disabled={busy || !effectiveCanEdit}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {editingLocationId ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {editingLocationId ? 'Cập nhật Điểm Chấm công' : 'Lưu Điểm Chấm công'}
            </button>
          </form>

          <div className="xl:col-span-7 space-y-2">
            {locations.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-10 text-center text-xs text-slate-500">
                Chưa có địa điểm chấm công nào (0). Tạo mới bên trái hoặc tạo Chi nhánh có tọa độ GPS trong Master Setup.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800">
                {locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        <span className="font-mono text-emerald-700 dark:text-emerald-400 mr-1.5">
                          {loc.code}
                        </span>
                        {loc.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {loc.address || '—'} · GPS {loc.latitude}, {loc.longitude} (±{loc.radiusMeters}m) ·{' '}
                        <Clock className="inline h-3 w-3" /> {loc.shiftStartTime}–{loc.shiftEndTime}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadQrPosterForLocation(loc)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Xem & In QR
                      </button>
                      {effectiveCanEdit && (
                        <button
                          type="button"
                          onClick={() => startEditLocation(loc)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Sửa
                        </button>
                      )}
                      {effectiveCanDelete &&
                        (confirmDeleteLocId === loc.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteLocation(loc.id)}
                              className="rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700 whitespace-nowrap"
                            >
                              Xác nhận
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteLocId(null)}
                              className="rounded border border-slate-300 dark:border-slate-700 px-1.5 py-1 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap"
                            >
                              Hủy
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteLocId(loc.id)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* QR Code Poster Modal */}
      {qrModalLoc && (
        <div className="fixed inset-0 z-[72] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Mã QR Chấm công · {qrModalLoc.name}
            </h4>
            <p className="text-[11px] text-slate-500">
              {qrModalLoc.address} · Ca {qrModalLoc.shiftStartTime}–{qrModalLoc.shiftEndTime} · Tự xoay vòng bảo mật mỗi 10 phút
            </p>
            {qrTokenInfo ? (
              <>
                <img
                  src={qrTokenInfo.dataUrl}
                  alt="QR Chấm công"
                  className="mx-auto h-56 w-56 rounded-xl border border-slate-200 bg-white p-2"
                />
                <div className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 font-mono text-[10px] text-slate-600 dark:text-slate-300 break-all">
                  {qrTokenInfo.token}
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handlePrintQrPoster}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    In Poster QR (A4)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      submitQrCheck(qrTokenInfo.token, 'check_in');
                      setQrModalLoc(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-600 px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-400"
                  >
                    Chấm công ngay bằng mã này
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrModalLoc(null)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Đóng
                  </button>
                </div>
              </>
            ) : (
              <div className="py-12 text-xs text-slate-500">Đang tạo mã QR bảo mật HMAC...</div>
            )}
          </div>
        </div>
      )}

      {/* QR Camera / Scanner Modal */}
      <ErpFastBarcodeScannerModal
        open={qrScannerOpen}
        title={qrAction === 'check_in' ? 'Quét mã QR Chấm công Vào ca' : 'Quét mã QR Chấm công Ra ca'}
        subtitle="Hướng camera điện thoại vào Poster QR tại nơi làm việc hoặc dùng máy quét 2D"
        placeholder="Quét mã QR ROAR-ATT|... rồi nhấn Enter"
        allowStepMultiplier={false}
        onClose={() => setQrScannerOpen(false)}
        onScanCode={(code) => submitQrCheck(code, qrAction)}
      />
    </div>
  );
};
