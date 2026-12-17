import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  CloudUpload,
  Keyboard,
  RefreshCw,
  ScanBarcode,
  Trash2,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  AlertTriangle,
} from 'lucide-react';

interface OfflineBarcodeQueuedItem {
  id: string;
  code: string;
  stepQty: number;
  scannedAt: string;
  contextTitle: string;
}

const OFFLINE_SCAN_QUEUE_KEY = 'roar_offline_barcode_queue_v1';

function readOfflineBarcodeQueue(): OfflineBarcodeQueuedItem[] {
  try {
    const raw = window.localStorage.getItem(OFFLINE_SCAN_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineBarcodeQueuedItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOfflineBarcodeQueue(items: OfflineBarcodeQueuedItem[]) {
  try {
    window.localStorage.setItem(OFFLINE_SCAN_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota
  }
}

export interface ScanResultFeedback {
  ok: boolean;
  code: string;
  label: string;
  detail?: string;
}

interface ErpFastBarcodeScannerModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  placeholder?: string;
  allowStepMultiplier?: boolean;
  onClose: () => void;
  onScanCode: (code: string, stepQty: number) => Promise<ScanResultFeedback> | ScanResultFeedback;
}

/**
 * Plays a short crisp beep using Web Audio API for immediate scanner feedback
 * without needing external mp3 assets.
 */
function playScannerBeep(success: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = success ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(success ? 1320 : 260, ctx.currentTime);
    if (success) {
      osc.frequency.setValueAtTime(1760, ctx.currentTime + 0.06);
    }
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (success ? 0.14 : 0.24));
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + (success ? 0.15 : 0.25));
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // ignore audio block
  }
}

export const ErpFastBarcodeScannerModal: React.FC<ErpFastBarcodeScannerModalProps> = ({
  open,
  title,
  subtitle,
  placeholder = 'Quét bằng máy quét mã vạch USB/Bluetooth hoặc nhập mã rồi nhấn Enter...',
  allowStepMultiplier = true,
  onClose,
  onScanCode,
}) => {
  const [mode, setMode] = useState<'gun' | 'camera'>('gun');
  const [inputCode, setInputCode] = useState('');
  const [stepQty, setStepQty] = useState(1);
  const [soundOn, setSoundOn] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [history, setHistory] = useState<Array<ScanResultFeedback & { id: string; time: string }>>([]);
  const [lastFeedback, setLastFeedback] = useState<ScanResultFeedback | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [forceOfflineMode, setForceOfflineMode] = useState<boolean>(false);
  const [offlineQueue, setOfflineQueue] = useState<OfflineBarcodeQueuedItem[]>(() => readOfflineBarcodeQueue());
  const [syncingQueue, setSyncingQueue] = useState<boolean>(false);

  const effectiveOffline = !isOnline || forceOfflineMode;

  const gunInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const busyScanRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const syncOfflineQueue = useCallback(async () => {
    const current = readOfflineBarcodeQueue();
    if (current.length === 0 || syncingQueue) return;
    setSyncingQueue(true);
    const remaining: OfflineBarcodeQueuedItem[] = [];
    let syncedCount = 0;
    try {
      for (const item of [...current].reverse()) {
        try {
          const res = await onScanCode(item.code, item.stepQty);
          if (res.ok) {
            syncedCount += 1;
          } else {
            remaining.unshift(item);
          }
        } catch {
          remaining.unshift(item);
        }
      }
      writeOfflineBarcodeQueue(remaining);
      setOfflineQueue(remaining);
      if (syncedCount > 0) {
        if (soundOn) playScannerBeep(true);
        setLastFeedback({
          ok: true,
          code: `SYNC-${syncedCount}`,
          label: `Đã đồng bộ thành công ${syncedCount} mã từ Hàng đợi Ngoại tuyến`,
          detail: remaining.length > 0 ? `Còn ${remaining.length} mã chưa khớp.` : 'Tất cả mã quét kho ngoại tuyến đã ghi vào ERP.',
        });
      }
    } finally {
      setSyncingQueue(false);
    }
  }, [onScanCode, soundOn, syncingQueue]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (!forceOfflineMode && readOfflineBarcodeQueue().length > 0) {
        void syncOfflineQueue();
      }
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [forceOfflineMode, syncOfflineQueue]);

  const triggerScan = useCallback(
    async (raw: string) => {
      const cleaned = raw.trim();
      if (!cleaned || busyScanRef.current) return;
      busyScanRef.current = true;
      try {
        if (effectiveOffline) {
          const queuedItem: OfflineBarcodeQueuedItem = {
            id: `off-${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            code: cleaned,
            stepQty,
            scannedAt: new Date().toISOString(),
            contextTitle: title,
          };
          const nextQ = [queuedItem, ...readOfflineBarcodeQueue()].slice(0, 120);
          writeOfflineBarcodeQueue(nextQ);
          setOfflineQueue(nextQ);
          const fb: ScanResultFeedback = {
            ok: true,
            code: cleaned,
            label: `Đã lưu Hàng đợi Ngoại tuyến (+${stepQty})`,
            detail: 'Tự động đồng bộ vào Kho ERP ngay khi có mạng trở lại.',
          };
          if (soundOn) playScannerBeep(true);
          setLastFeedback(fb);
          setHistory((prev) => [
            {
              ...fb,
              id: queuedItem.id,
              time: new Date().toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              }),
            },
            ...prev.slice(0, 19),
          ]);
          return;
        }

        const res = await onScanCode(cleaned, stepQty);
        if (soundOn) playScannerBeep(res.ok);
        setLastFeedback(res);
        setHistory((prev) => [
          {
            ...res,
            id: `${Date.now()}_${Math.random()}`,
            time: new Date().toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          },
          ...prev.slice(0, 19),
        ]);
      } finally {
        busyScanRef.current = false;
      }
    },
    [effectiveOffline, onScanCode, stepQty, soundOn, title]
  );

  // Auto-focus USB/Bluetooth HID barcode input
  useEffect(() => {
    if (open && mode === 'gun') {
      const t = setTimeout(() => gunInputRef.current?.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [open, mode]);

  // Camera live scanner loop
  useEffect(() => {
    if (!open || mode !== 'camera') {
      stopCamera();
      return;
    }
    let cancelled = false;
    setCameraError(null);

    const startCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Thiết bị không hỗ trợ truy cập Camera. Vui lòng dùng chế độ Máy quét USB / Nhập tay.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        const DetectorCtor = (window as unknown as {
          BarcodeDetector?: new (opts?: { formats?: string[] }) => {
            detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }).BarcodeDetector;

        if (!DetectorCtor) {
          setCameraError(
            'Camera đã bật nhưng trình duyệt này chưa hỗ trợ API tự đọc mã vạch (BarcodeDetector). Hãy dùng Chrome/Edge Android hoặc chuyển sang tab Máy quét USB/Bluetooth.'
          );
          return;
        }

        const detector = new DetectorCtor({
          formats: ['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf'],
        });

        const loop = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const codes = await detector.detect(videoRef.current);
              const first = codes?.[0]?.rawValue?.trim();
              if (first) {
                const now = Date.now();
                const isDup =
                  lastScannedRef.current.code === first && now - lastScannedRef.current.at < 1400;
                if (!isDup) {
                  lastScannedRef.current = { code: first, at: now };
                  await triggerScan(first);
                }
              }
            }
          } catch {
            // ignore frame detection error
          }
          if (!cancelled) {
            rafRef.current = requestAnimationFrame(loop);
          }
        };
        rafRef.current = requestAnimationFrame(loop);
      } catch (err) {
        setCameraError(
          err instanceof Error
            ? `Không mở được Camera (${err.message}). Hãy cấp quyền Camera hoặc dùng Máy quét USB.`
            : 'Không thể khởi động Camera.'
        );
      }
    };

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, mode, facingMode, stopCamera, triggerScan]);

  if (!open) return null;

  const handleGunSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = inputCode.trim();
    if (!val) return;
    setInputCode('');
    await triggerScan(val);
    gunInputRef.current?.focus();
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <ScanBarcode className="h-4 w-4 text-emerald-600" />
              {title}
            </h3>
            {subtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setForceOfflineMode((v) => !v)}
              title="Bật/tắt chế độ quét Kho Ngoại tuyến (Offline PWA Queue)"
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                effectiveOffline
                  ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
              }`}
            >
              {effectiveOffline ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
              <span>{effectiveOffline ? 'Kho Offline' : 'Online'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              title={soundOn ? 'Tắt tiếng Bíp' : 'Bật tiếng Bíp'}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {soundOn ? <Volume2 className="h-4 w-4 text-emerald-600" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setMode('gun')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold whitespace-nowrap ${
                mode === 'gun'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Keyboard className="h-3.5 w-3.5" />
              Máy quét USB / Bluetooth
            </button>
            <button
              type="button"
              onClick={() => setMode('camera')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold whitespace-nowrap ${
                mode === 'camera'
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Camera Điện thoại / QR
            </button>
          </div>

          {allowStepMultiplier && (
            <div className="flex items-center gap-1 text-[11px]">
              <span className="text-slate-500">Mỗi lần quét:</span>
              {[1, 6, 12, 24].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStepQty(n)}
                  className={`rounded-md border px-2 py-1 font-mono font-bold ${
                    stepQty === n
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  +{n}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scanner Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {mode === 'gun' ? (
            <form onSubmit={handleGunSubmit} className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Ô nhận tín hiệu Máy quét mã vạch (Tự động giữ tiêu điểm — bấm cò quét liên tục)
              </label>
              <div className="flex gap-2">
                <input
                  ref={gunInputRef}
                  type="text"
                  autoFocus
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  placeholder={placeholder}
                  className="h-11 flex-1 rounded-xl border-2 border-emerald-500 bg-white px-3.5 font-mono text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="submit"
                  className="h-11 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                >
                  Quét {allowStepMultiplier ? `+${stepQty}` : ''}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Hỗ trợ mọi máy quét 1D/2D (USB, Bluetooth HID), mã SKU, Barcode EAN-13, Mã Lô, và QR Code đơn hàng 3 liên (`ROAR-SO|...`, `ROAR-DLV|...`, `ROAR-COD|...`).
              </p>
            </form>
          ) : (
            <div className="space-y-2.5">
              <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-slate-950 aspect-[16/10] flex items-center justify-center dark:border-slate-700">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                {/* Laser targeting overlay */}
                {cameraActive && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="relative h-44 w-64 rounded-xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.42)]">
                      <div className="absolute inset-x-3 top-1/2 h-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e]" />
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setFacingMode((f) => (f === 'environment' ? 'user' : 'environment'))
                  }
                  className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Đổi Camera
                </button>
              </div>
              {cameraError && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{cameraError}</span>
                </div>
              )}
            </div>
          )}

          {/* Offline Warehouse Scan Queue Panel */}
          {offlineQueue.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2 dark:border-amber-900/60 dark:bg-amber-950/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-300">
                  <WifiOff className="h-3.5 w-3.5 shrink-0" />
                  <span>Hàng đợi Quét Kho Ngoại tuyến ({offlineQueue.length} mã chờ đồng bộ)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={effectiveOffline || syncingQueue}
                    onClick={() => void syncOfflineQueue()}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    <span>{syncingQueue ? 'Đang đồng bộ...' : `Đồng bộ ngay (${offlineQueue.length})`}</span>
                  </button>
                  <button
                    type="button"
                    title="Xóa hàng đợi ngoại tuyến"
                    onClick={() => {
                      writeOfflineBarcodeQueue([]);
                      setOfflineQueue([]);
                    }}
                    className="rounded-md border border-amber-300 p-1 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:text-amber-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="max-h-24 overflow-y-auto divide-y divide-amber-200/60 dark:divide-amber-900/40 text-[11px]">
                {offlineQueue.slice(0, 8).map((q) => (
                  <div key={q.id} className="flex items-center justify-between py-1">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {q.code} <span className="text-amber-700 dark:text-amber-400">(+{q.stepQty})</span>
                    </span>
                    <span className="text-slate-500">
                      {new Date(q.scannedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Latest Scan Banner */}
          {lastFeedback && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                lastFeedback.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                  : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
              }`}
            >
              {lastFeedback.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              )}
              <div className="min-w-0">
                <div className="font-bold">
                  [{lastFeedback.code}] {lastFeedback.label}
                </div>
                {lastFeedback.detail && (
                  <div className="text-[11px] opacity-85 mt-0.5">{lastFeedback.detail}</div>
                )}
              </div>
            </div>
          )}

          {/* Live Scan Log */}
          {history.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Lịch sử vừa quét ({history.length})</span>
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-slate-400 hover:text-slate-700"
                >
                  Xóa log
                </button>
              </div>
              <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span
                        className={`font-mono font-bold mr-1.5 ${
                          item.ok ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600'
                        }`}
                      >
                        {item.code}
                      </span>
                      <span className="text-slate-700 dark:text-slate-300">{item.label}</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 shrink-0">
                      {item.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
