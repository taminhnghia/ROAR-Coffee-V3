import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bluetooth,
  BluetoothOff,
  BookOpen,
  Droplets,
  Gauge,
  Play,
  RotateCcw,
  Save,
  Square,
  Timer,
} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';

interface TelemetryPoint {
  sec: number;
  weightG: number;
  flowRateGs: number;
  targetG: number;
}

interface ScaleRecipePreset {
  id: string;
  labelVi: string;
  labelEn: string;
  doseG: number;
  targetWeightG: number;
  targetDurationSec: number;
  idealFlowGs: number;
}

const SCALE_PRESETS: ScaleRecipePreset[] = [
  { id: 'v60', labelVi: 'V60 Pour-Over (15g → 240g)', labelEn: 'V60 Pour-Over (15g → 240g)', doseG: 15, targetWeightG: 240, targetDurationSec: 150, idealFlowGs: 4.5 },
  { id: 'phin', labelVi: 'Phin Việt Nam (25g → 90g)', labelEn: 'Vietnamese Phin (25g → 90g)', doseG: 25, targetWeightG: 90, targetDurationSec: 210, idealFlowGs: 0.7 },
  { id: 'espresso', labelVi: 'Espresso Double (18g → 36g)', labelEn: 'Double Espresso (18g → 36g)', doseG: 18, targetWeightG: 36, targetDurationSec: 28, idealFlowGs: 1.5 },
];

// Minimal Web Bluetooth typing so strict TS compiles cleanly everywhere
interface BleLikeDevice {
  name?: string;
  gatt?: {
    connect: () => Promise<{
      getPrimaryServices: () => Promise<Array<{
        getCharacteristics: () => Promise<Array<{
          properties?: { notify?: boolean };
          startNotifications: () => Promise<unknown>;
          addEventListener: (ev: string, fn: (e: Event) => void) => void;
        }>>;
      }>>;
    }>;
    disconnect: () => void;
  };
}

export const BluetoothScalePage: React.FC = () => {
  const { t, lang, localePath } = useI18n();
  const { showToast } = useStore();

  const [presetId, setPresetId] = useState<string>('v60');
  const [beanName, setBeanName] = useState('ROAR Arabica Cầu Đất Washed');
  const [bleStatus, setBleStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [bleDeviceName, setBleDeviceName] = useState('');
  const [autoStartOnDrop, setAutoStartOnDrop] = useState(true);

  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [currentWeightG, setCurrentWeightG] = useState(0);
  const [currentFlowGs, setCurrentFlowGs] = useState(0);
  const [isPouringSim, setIsPouringSim] = useState(false);
  const [autoDemoActive, setAutoDemoActive] = useState(false);
  const [points, setPoints] = useState<TelemetryPoint[]>([{ sec: 0, weightG: 0, flowRateGs: 0, targetG: 0 }]);

  const bleDeviceRef = useRef<BleLikeDevice | null>(null);
  const weightRef = useRef(0);
  const lastSampleWeightRef = useRef(0);
  const elapsedRef = useRef(0);
  const pouringSimRef = useRef(false);
  const autoDemoRef = useRef(false);

  const preset = SCALE_PRESETS.find((p) => p.id === presetId) || SCALE_PRESETS[0];

  useEffect(() => {
    pouringSimRef.current = isPouringSim;
  }, [isPouringSim]);

  useEffect(() => {
    autoDemoRef.current = autoDemoActive;
  }, [autoDemoActive]);

  const computeTargetAtSec = useCallback(
    (sec: number) => {
      if (sec <= 0) return 0;
      const ratio = Math.min(1, sec / preset.targetDurationSec);
      return Number((preset.targetWeightG * Math.pow(ratio, 0.88)).toFixed(1));
    },
    [preset]
  );

  // Main 250ms telemetry & simulator loop
  useEffect(() => {
    if (!running && !isPouringSim && !autoDemoActive) return;

    const timer = window.setInterval(() => {
      // Simulate realistic pour when in manual hold or auto-demo mode
      if (bleStatus !== 'connected') {
        if (autoDemoRef.current) {
          const tSec = elapsedRef.current;
          const bloomPhase = tSec < 12;
          const restPhase = tSec >= 12 && tSec < 28;
          const done = weightRef.current >= preset.targetWeightG;
          if (done) {
            setAutoDemoActive(false);
            setRunning(false);
            return;
          }
          const baseRate = bloomPhase
            ? preset.idealFlowGs * 0.9
            : restPhase
              ? 0.1
              : preset.idealFlowGs * (0.92 + Math.sin(tSec * 0.7) * 0.12);
          weightRef.current = Number(Math.min(preset.targetWeightG, weightRef.current + baseRate * 0.25).toFixed(1));
        } else if (pouringSimRef.current) {
          const jitter = 0.9 + Math.random() * 0.22;
          const delta = preset.idealFlowGs * jitter * 0.25;
          weightRef.current = Number((weightRef.current + delta).toFixed(1));
        }
      }

      if (autoStartOnDrop && !running && weightRef.current >= 0.5) {
        setRunning(true);
      }

      elapsedRef.current = Number((elapsedRef.current + 0.25).toFixed(2));
      const nextSec = elapsedRef.current;
      const w = weightRef.current;
      const flow = Number(Math.max(0, (w - lastSampleWeightRef.current) / 0.25).toFixed(2));
      lastSampleWeightRef.current = w;

      setElapsedSec(nextSec);
      setCurrentWeightG(w);
      setCurrentFlowGs(flow);

      // Push chart point every 0.5s for crisp smooth curves
      if (Math.round(nextSec * 4) % 2 === 0) {
        setPoints((prev) => [
          ...prev.slice(-180),
          {
            sec: Number(nextSec.toFixed(1)),
            weightG: w,
            flowRateGs: flow,
            targetG: computeTargetAtSec(nextSec),
          },
        ]);
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [running, isPouringSim, autoDemoActive, bleStatus, preset, autoStartOnDrop, computeTargetAtSec]);

  const handleConnectBle = async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: Record<string, unknown>) => Promise<BleLikeDevice>;
      };
    };
    if (!nav.bluetooth) {
      showToast(
        t(
          'Trình duyệt này chưa bật Web Bluetooth (dùng Chrome/Edge trên máy tính hoặc Android). Bạn vẫn có thể dùng chế độ Giả Lập Rót trực tiếp ngay bên dưới!',
          'Web Bluetooth requires Chrome/Edge on Desktop or Android. Use Live Simulator mode below anytime!'
        )
      );
      return;
    }

    setBleStatus('connecting');
    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [0x181d, 0xfff0, 0xff10, '00001820-0000-1000-8000-00805f9b34fb'],
      });
      bleDeviceRef.current = device;
      setBleDeviceName(device.name || 'BLE Coffee Scale');

      if (device.gatt) {
        const server = await device.gatt.connect();
        const services = await server.getPrimaryServices();
        for (const svc of services) {
          const chars = await svc.getCharacteristics();
          for (const ch of chars) {
            if (ch.properties?.notify) {
              await ch.startNotifications();
              ch.addEventListener('characteristicvaluechanged', (ev: Event) => {
                const target = ev.target as unknown as { value?: DataView };
                const dv = target?.value;
                if (!dv || dv.byteLength < 2) return;
                // Generic 16-bit / 24-bit weight heuristic across popular BLE scales (decigrams)
                const rawVal = dv.byteLength >= 4 ? dv.getUint16(1, true) : dv.getUint16(0, true);
                const parsedGrams = Number((rawVal / 10).toFixed(1));
                if (parsedGrams >= 0 && parsedGrams < 5000) {
                  weightRef.current = parsedGrams;
                  setCurrentWeightG(parsedGrams);
                  if (autoStartOnDrop && parsedGrams >= 0.5) {
                    setRunning(true);
                  }
                }
              });
            }
          }
        }
      }

      setBleStatus('connected');
      showToast(t(`Đã kết nối cân Bluetooth: ${device.name || 'Coffee Scale'}`, `Connected BLE scale: ${device.name || 'Scale'}`));
    } catch {
      setBleStatus('disconnected');
      showToast(t('Đã hủy kết nối Bluetooth hoặc không tìm thấy cân.', 'Bluetooth pairing cancelled or no scale found.'));
    }
  };

  const handleDisconnectBle = () => {
    try {
      bleDeviceRef.current?.gatt?.disconnect();
    } catch {
      // ignore
    }
    bleDeviceRef.current = null;
    setBleStatus('disconnected');
    setBleDeviceName('');
  };

  const handleTareReset = () => {
    setRunning(false);
    setAutoDemoActive(false);
    setIsPouringSim(false);
    weightRef.current = 0;
    lastSampleWeightRef.current = 0;
    elapsedRef.current = 0;
    setElapsedSec(0);
    setCurrentWeightG(0);
    setCurrentFlowGs(0);
    setPoints([{ sec: 0, weightG: 0, flowRateGs: 0, targetG: 0 }]);
  };

  const stats = useMemo(() => {
    const activeFlows = points.map((p) => p.flowRateGs).filter((f) => f > 0.15);
    const avgFlow = activeFlows.length > 0 ? activeFlows.reduce((a, b) => a + b, 0) / activeFlows.length : 0;
    const variance =
      activeFlows.length > 2
        ? activeFlows.reduce((s, f) => s + Math.pow(f - avgFlow, 2), 0) / activeFlows.length
        : 0;
    const stdDev = Math.sqrt(variance);
    const consistencyScore = activeFlows.length > 2 ? Math.max(40, Math.min(100, Math.round(100 - stdDev * 16))) : 0;
    const ratio = preset.doseG > 0 ? Number((currentWeightG / preset.doseG).toFixed(1)) : 0;
    return { avgFlow: Number(avgFlow.toFixed(2)), consistencyScore, ratio };
  }, [points, preset.doseG, currentWeightG]);

  const handleSaveToJournal = () => {
    if (currentWeightG < 5) {
      showToast(t('Hãy rót hoặc chạy mô phỏng trước khi lưu vào Sổ Nhật Ký.', 'Record a pour before saving to Brew Journal.'));
      return;
    }
    try {
      const storageKey = 'roar_brew_journal_entries_v1';
      const raw = window.localStorage.getItem(storageKey);
      const list = raw ? JSON.parse(raw) : [];
      const newEntry = {
        id: `ble-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        beanName: beanName.trim() || 'ROAR Specialty Coffee',
        method: preset.id === 'v60' ? 'V60 Pour-Over' : preset.id === 'phin' ? 'Phin Việt Nam' : 'Espresso',
        doseG: preset.doseG,
        yieldG: Math.round(currentWeightG),
        timeSec: Math.round(elapsedSec),
        waterTempC: 93,
        tdsPct: preset.id === 'espresso' ? 9.5 : 1.38,
        eyPct: 20.1,
        rating: stats.consistencyScore >= 85 ? 5 : 4,
        notes: `Ghi từ Cân BLE (${bleDeviceName || 'Mô phỏng'}) · Tốc độ rót TB ${stats.avgFlow} g/s · Độ đều tay ${stats.consistencyScore}/100`,
      };
      const updated = [newEntry, ...(Array.isArray(list) ? list : [])].slice(0, 60);
      window.localStorage.setItem(storageKey, JSON.stringify(updated));
      showToast(t('Đã lưu đường rót vào Sổ Nhật Ký Pha Chế!', 'Saved live brew curve to Brew Journal!'));
    } catch {
      showToast(t('Không thể lưu vào bộ nhớ trình duyệt.', 'Unable to save to local storage.'));
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <div className="rounded-3xl bg-[#003D25] text-white p-6 sm:p-8 border border-[#C6A667]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C6A667]">
            ROAR BARISTA TELEMETRY · WEB BLUETOOTH SCALE
          </p>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold">
            {t('Cân Pha Chế Bluetooth (Web-BLE) & Biểu Đồ Tốc Độ Rót', 'Bluetooth Coffee Scale & Live Flow-Rate Graph')}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
            {t(
              'Kết nối trực tiếp cân điện tử Bluetooth (Acaia, Felicita, Timemore, Bookoo...) ngay trên trình duyệt để vẽ đường rót g/s trực tiếp, hoặc bấm giữ nút Giả Lập Rót để luyện tay.',
              'Pair your BLE coffee scale directly in Chrome/Edge to plot live weight & flow-rate (g/s), or practice immediately with interactive pour simulation.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {bleStatus === 'connected' ? (
            <button
              type="button"
              onClick={handleDisconnectBle}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-300/50 text-emerald-100 text-xs font-bold cursor-pointer"
            >
              <BluetoothOff className="w-4 h-4" />
              <span>{bleDeviceName} · {t('Ngắt kết nối', 'Disconnect')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectBle}
              disabled={bleStatus === 'connecting'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d5b578] text-[#111111] text-xs font-bold cursor-pointer transition-colors"
            >
              <Bluetooth className="w-4 h-4" />
              <span>
                {bleStatus === 'connecting' ? t('Đang quét cân BLE...', 'Scanning BLE...') : t('Kết nối Cân Bluetooth', 'Connect BLE Scale')}
              </span>
            </button>
          )}
          <Link
            to={localePath('/nhat-ky-pha-che')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold"
          >
            <BookOpen className="w-4 h-4" />
            <span>{t('Sổ Nhật Ký', 'Brew Journal')}</span>
          </Link>
        </div>
      </div>

      {/* Top Live Digital Telemetry Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 tabular-nums">
        <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            {t('Trọng lượng (Scale)', 'Live Weight')}
          </p>
          <p className="text-3xl sm:text-4xl font-mono font-extrabold text-[#00552B] dark:text-[#C6A667] mt-1">
            {currentWeightG.toFixed(1)}<span className="text-base ml-1 font-semibold">g</span>
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            {t('Mục tiêu', 'Target')}: {preset.targetWeightG}g (1:{stats.ratio})
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            {t('Thời gian chiết xuất', 'Brew Timer')}
          </p>
          <p className="text-3xl sm:text-4xl font-mono font-extrabold text-[#202020] dark:text-white mt-1">
            {formatTimer(elapsedSec)}
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            {autoStartOnDrop ? t('Tự chạy khi giọt đầu ≥ 0.5g', 'Auto-start at 0.5g') : t('Bấm tay thủ công', 'Manual start')}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            {t('Tốc độ dòng chảy', 'Flow Rate')}
          </p>
          <p className="text-3xl sm:text-4xl font-mono font-extrabold text-sky-700 dark:text-sky-300 mt-1">
            {currentFlowGs.toFixed(1)}<span className="text-base ml-1 font-semibold">g/s</span>
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            {t('Trung bình', 'Avg')}: {stats.avgFlow} g/s
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-4">
          <p className="text-[11px] font-mono uppercase text-[#202020]/55 dark:text-[#F1EFEA]/55 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#C6A667]" />
            {t('Độ đều tay rót', 'Flow Stability')}
          </p>
          <p className="text-3xl sm:text-4xl font-mono font-extrabold text-[#202020] dark:text-white mt-1">
            {stats.consistencyScore > 0 ? `${stats.consistencyScore}` : '--'}
            <span className="text-base font-semibold opacity-60">/100</span>
          </p>
          <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60 mt-0.5">
            {stats.consistencyScore >= 85
              ? t('Dòng rót cực kỳ ổn định!', 'Pro-level steady pour!')
              : t('Giữ dòng đều gần đường nét đứt', 'Match the dashed target line')}
          </p>
        </div>
      </div>

      {/* Main Chart + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#202020] dark:text-white">
                {t('Biểu đồ Trọng Lượng (g) × Tốc Độ Rót (g/s) Thời Gian Thực', 'Live Weight (g) × Flow Rate (g/s) Curve')}
              </h2>
              <p className="text-[11px] text-[#202020]/60 dark:text-[#F1EFEA]/60">
                {t('Đường xanh: Trọng lượng thực tế · Đường xanh dương: Tốc độ rót (g/s) · Nét đứt vàng: Mục tiêu chuẩn', 'Green: Weight (g) · Blue: Flow (g/s) · Gold Dashed: Target curve')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTareReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 text-xs font-semibold cursor-pointer hover:border-[#00552B]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Tare / Reset</span>
              </button>
              <button
                type="button"
                onClick={handleSaveToJournal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{t('Lưu Nhật Ký', 'Save Log')}</span>
              </button>
            </div>
          </div>

          <div className="h-[300px] sm:h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
                <XAxis dataKey="sec" tickFormatter={(v) => `${v}s`} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tickFormatter={(v) => `${v}g`} tick={{ fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}g/s`} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, fontSize: 12 }}
                  labelFormatter={(v) => `Thời điểm: ${v}s`}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="weightG"
                  name="Trọng lượng (g)"
                  stroke="#00552B"
                  fill="#00552B"
                  fillOpacity={0.16}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="targetG"
                  name="Mục tiêu (g)"
                  stroke="#C6A667"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="flowRateGs"
                  name="Tốc độ rót (g/s)"
                  stroke="#0284C7"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right Controls & Pour Simulator */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#16221C] border border-[#202020]/10 dark:border-white/10 p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#202020] dark:text-white">
              {t('Thiết lập công thức chuẩn', 'Target Brew Profile')}
            </h3>

            <div className="space-y-1.5">
              {SCALE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPresetId(p.id);
                    handleTareReset();
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                    presetId === p.id
                      ? 'bg-[#00552B] text-white border-[#00552B]'
                      : 'border-[#202020]/12 dark:border-white/15 hover:border-[#00552B]'
                  }`}
                >
                  {lang === 'en' ? p.labelEn : p.labelVi}
                </button>
              ))}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[#202020]/70 dark:text-[#F1EFEA]/70">{t('Tên hạt đang pha', 'Coffee Bean')}</span>
              <input
                type="text"
                value={beanName}
                onChange={(e) => setBeanName(e.target.value)}
                className="w-full rounded-xl bg-[#F8F5EF] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 px-3 py-2 text-xs"
              />
            </label>

            <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
              <span className="text-[#202020]/80 dark:text-[#F1EFEA]/80">{t('Tự bấm giờ khi chạm giọt đầu tiên', 'Auto-start timer on first drop')}</span>
              <input
                type="checkbox"
                checked={autoStartOnDrop}
                onChange={(e) => setAutoStartOnDrop(e.target.checked)}
                className="accent-[#00552B] w-4 h-4"
              />
            </label>

            <div className="pt-3 border-t border-[#202020]/10 dark:border-white/10 space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] font-bold">
                {t('Điều khiển / Giả lập rót (Khi không có cân BLE)', 'Controls & Interactive Pour Simulator')}
              </p>

              <button
                type="button"
                onMouseDown={() => setIsPouringSim(true)}
                onMouseUp={() => setIsPouringSim(false)}
                onMouseLeave={() => setIsPouringSim(false)}
                onTouchStart={() => setIsPouringSim(true)}
                onTouchEnd={() => setIsPouringSim(false)}
                className={`w-full py-3.5 rounded-xl font-bold text-xs sm:text-sm select-none cursor-pointer transition-all ${
                  isPouringSim
                    ? 'bg-sky-600 text-white scale-[0.98]'
                    : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                }`}
              >
                {isPouringSim
                  ? t('Đang rót nước... (Thả tay để ngắt dòng)', 'Pouring... (Release to pause)')
                  : t('Nhấn & Giữ Để Giả Lập Rót Nước', 'Press & Hold to Pour Water')}
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (autoDemoActive) {
                      setAutoDemoActive(false);
                      setRunning(false);
                    } else {
                      handleTareReset();
                      setRunning(true);
                      setAutoDemoActive(true);
                    }
                  }}
                  className="py-2 px-3 rounded-xl border border-[#C6A667] bg-[#C6A667]/15 text-[#111111] dark:text-[#F3D79B] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {autoDemoActive ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{autoDemoActive ? t('Dừng Demo', 'Stop Demo') : t('Chạy mẫu tự động', 'Auto Demo')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="py-2 px-3 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {running ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{running ? t('Tạm dừng', 'Pause') : t('Bắt đầu giờ', 'Start Timer')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
