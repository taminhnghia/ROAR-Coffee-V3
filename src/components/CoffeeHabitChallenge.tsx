import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Cloud,
  Coffee,
  Copy,
  Download,
  Droplets,
  Flame,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { useUserToolCloudSync } from '../lib/userToolCloudSync';

interface ChallengeDay {
  day: number;
  titleVi: string;
  titleEn: string;
  scienceVi: string;
  scienceEn: string;
  actionVi: string;
  actionEn: string;
  targetMg: number;
}

const CHALLENGE_DAYS: ChallengeDay[] = [
  {
    day: 1,
    titleVi: 'Khung giờ Cortisol 60 phút',
    titleEn: 'The 60-Minute Cortisol Rule',
    scienceVi: 'Tránh uống ngay khi vừa mở mắt vì Cortisol tự nhiên đang cao nhất — chờ 60 phút giúp tỉnh táo mượt suốt buổi sáng.',
    scienceEn: 'Natural cortisol peaks upon waking; delaying your first cup 60 minutes prevents afternoon crashes.',
    actionVi: 'Uống 1 ly nước ấm khi dậy, pha ly cà phê ROAR đầu tiên sau 60 phút.',
    actionEn: 'Drink warm water upon waking, then brew your first ROAR cup 60 minutes later.',
    targetMg: 180,
  },
  {
    day: 2,
    titleVi: 'Tỷ lệ 1 Ly Cà Phê : 1 Ly Nước Lọc',
    titleEn: '1:1 Coffee-to-Water Hydration',
    scienceVi: 'Uống kèm 250ml nước lọc trước và sau ly cà phê giúp tráng vòm miệng sạch vị giác và duy trì điện giải ổn định.',
    scienceEn: 'Pairing 250ml of filtered water cleanses your palate and keeps cellular hydration optimal.',
    actionVi: 'Bổ sung đủ 250ml nước lọc cho mỗi ly cà phê thưởng thức trong ngày.',
    actionEn: 'Pair every cup of coffee today with a full 250ml glass of water.',
    targetMg: 200,
  },
  {
    day: 3,
    titleVi: 'Cắt Caffeine Trước Giờ Ngủ 8 Tiếng',
    titleEn: '8-Hour Deep Sleep Cutoff',
    scienceVi: 'Thời gian bán hủy của caffeine là 5–6 giờ. Dừng ly cuối trước 14:30 giúp giấc ngủ sâu (Deep Sleep) đạt chuẩn phục hồi.',
    scienceEn: 'Caffeine’s half-life is 5–6 hours. Stopping by 2:30 PM protects restorative deep sleep.',
    actionVi: 'Không nạp thêm caffeine sau 14:30 chiều nay.',
    actionEn: 'Keep your final caffeinated cup before 2:30 PM today.',
    targetMg: 220,
  },
  {
    day: 4,
    titleVi: 'Nâng Cấp Vị Giác — Giảm 50% Đường',
    titleEn: 'Clean Palate — 50% Less Sugar',
    scienceVi: 'Giảm đường tinh luyện giúp cảm nhận rõ tầng hương socola, hạt dẻ và caramel tự nhiên của hạt rang mộc nguyên chất.',
    scienceEn: 'Cutting refined sugar lets you taste natural cocoa, hazelnut, and caramel sweetness.',
    actionVi: 'Thử uống cà phê đen mộc hoặc giảm ít nhất 50% lượng sữa đặc/đường.',
    actionEn: 'Enjoy black coffee or cut added sugar/condensed milk by at least 50%.',
    targetMg: 200,
  },
  {
    day: 5,
    titleVi: 'Ngưỡng Năng Lượng Vàng ≤ 300mg',
    titleEn: 'Golden Ceiling ≤ 300mg/Day',
    scienceVi: 'FDA & EFSA khuyến nghị mức tối ưu 200–300mg caffeine/ngày giúp tập trung cao độ mà không gây bồn chồn hay tim đập nhanh.',
    scienceEn: 'Staying within 200–300mg daily maximizes cognitive focus without jitters.',
    actionVi: 'Ghi nhận từng ly hôm nay và giữ tổng caffeine dưới 300mg.',
    actionEn: 'Log every cup today and stay smoothly below the 300mg ceiling.',
    targetMg: 300,
  },
  {
    day: 6,
    titleVi: 'Pha Chậm Tĩnh Tâm (Mindful Brew)',
    titleEn: 'Mindful Slow Brew Ritual',
    scienceVi: 'Dành 5 phút nghe tiếng nước sôi và ngắm giọt phin hoặc dòng V60 rơi giúp hạ nhịp tim và giảm stress trước giờ làm.',
    scienceEn: 'Spending 5 screen-free minutes brewing a Phin or V60 lowers baseline stress before work.',
    actionVi: 'Tự tay pha 1 ly Phin hoặc Pour-Over không cầm điện thoại trong 5 phút.',
    actionEn: 'Hand-brew one Phin or Pour-Over cup completely phone-free for 5 minutes.',
    targetMg: 200,
  },
  {
    day: 7,
    titleVi: 'Chốt Nhịp Sinh Học & Nhận Chứng Nhận',
    titleEn: 'Lock Your Rhythm & Claim Certificate',
    scienceVi: 'Sau 7 ngày duy trì đều đặn, cơ thể đã quen với nhịp năng lượng sạch — không còn mệt mỏi buổi chiều hay mất ngủ tối.',
    scienceEn: 'After 7 consistent days, your circadian energy stabilizes with cleaner focus and deeper sleep.',
    actionVi: 'Hoàn tất check-in ngày 7, tải Chứng Nhận PNG và lưu mã ưu đãi ROAR7DAY.',
    actionEn: 'Complete Day 7 check-in, download your PNG certificate, and copy code ROAR7DAY.',
    targetMg: 200,
  },
];

interface ChallengeProgress {
  completedDays: number[];
  waterGlasses: number;
  caffeineMg: number;
  holderName: string;
}

const STORAGE_KEY = 'roar_7day_coffee_challenge_v1';

export const CoffeeHabitChallenge: React.FC = () => {
  const { lang, t } = useI18n();
  const isVi = lang === 'vi';
  const { showToast } = useStore();

  const [progress, setProgress] = useState<ChallengeProgress>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return {
      completedDays: [1],
      waterGlasses: 4,
      caffeineMg: 140,
      holderName: '',
    };
  });

  const [copiedCode, setCopiedCode] = useState(false);

  const cloudSync = useUserToolCloudSync<ChallengeProgress>('habit7', progress, (cloud) => {
    setProgress((prev) => ({
      ...prev,
      ...cloud,
      completedDays: Array.isArray(cloud.completedDays) ? cloud.completedDays : prev.completedDays,
    }));
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  const completedCount = progress.completedDays.length;
  const pct = Math.round((completedCount / 7) * 100);
  const allDone = completedCount === 7;

  const toggleDay = (day: number) => {
    setProgress((prev) => {
      const exists = prev.completedDays.includes(day);
      const nextDays = exists
        ? prev.completedDays.filter((d) => d !== day)
        : [...prev.completedDays, day].sort((a, b) => a - b);
      if (!exists && nextDays.length === 7) {
        showToast(t('Chúc mừng bạn đã hoàn thành Thử Thách 7 Ngày Uống Cà Phê Chuẩn Khoa Học!', 'Congrats! You completed the 7-Day Science Coffee Challenge!'));
      }
      return { ...prev, completedDays: nextDays };
    });
  };

  const addDrinkQuick = (mg: number, label: string) => {
    setProgress((prev) => ({ ...prev, caffeineMg: Math.min(600, prev.caffeineMg + mg) }));
    showToast(`+${mg}mg (${label})`);
  };

  const downloadCertificate = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 640);
    grad.addColorStop(0, '#002D1B');
    grad.addColorStop(0.5, '#004828');
    grad.addColorStop(1, '#0A1E15');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 640);

    ctx.strokeStyle = '#C6A667';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 1024, 584);
    ctx.strokeStyle = 'rgba(198,166,103,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(42, 42, 996, 556);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#C6A667';
    ctx.font = '700 16px monospace';
    ctx.fillText('ROAR COFFEE® VIETNAM  ·  CIRCADIAN CAFFEINE MASTERY', 540, 110);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText(
      isVi ? 'CHỨNG NHẬN 7 NGÀY UỐNG CÀ PHÊ CHUẨN KHOA HỌC' : '7-DAY SCIENTIFIC COFFEE HABIT CERTIFICATE',
      540,
      178
    );

    ctx.fillStyle = 'rgba(248,245,239,0.75)';
    ctx.font = '400 18px sans-serif';
    ctx.fillText(isVi ? 'Trân trọng ghi nhận thành tích duy trì nhịp năng lượng sạch của' : 'Proudly awarded for clean circadian coffee mastery to', 540, 240);

    const name = progress.holderName.trim() || (isVi ? 'Thành Viên ROAR COFFEE' : 'ROAR Coffee Member');
    ctx.fillStyle = '#E7C983';
    ctx.font = '700 48px Georgia, serif';
    ctx.fillText(name.slice(0, 30), 540, 315);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(
      isVi
        ? `Hoàn thành ${completedCount}/7 thử thách · Cortisol 60p · Hydration 1:1 · Deep Sleep Cutoff`
        : `Completed ${completedCount}/7 milestones · 60m Cortisol Rule · 1:1 Hydration · Deep Sleep Cutoff`,
      540,
      388
    );

    // Reward voucher badge
    ctx.fillStyle = 'rgba(198,166,103,0.18)';
    ctx.fillRect(360, 430, 360, 58);
    ctx.strokeStyle = '#C6A667';
    ctx.strokeRect(360, 430, 360, 58);
    ctx.fillStyle = '#E7C983';
    ctx.font = '700 20px monospace';
    ctx.fillText('REWARD CODE: ROAR7DAY', 540, 466);

    ctx.fillStyle = 'rgba(248,245,239,0.55)';
    ctx.font = '600 13px monospace';
    ctx.fillText(`ROARCOFFEE.VN  ·  ${new Date().toLocaleDateString(isVi ? 'vi-VN' : 'en-US')}`, 540, 556);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `roar-7day-challenge-${Date.now().toString(36)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(t('Đã tải Chứng Nhận 7 Ngày Uống Cà Phê Chuẩn Khoa Học (PNG)!', 'Downloaded your 7-Day Coffee Certificate (PNG)!'));
  };

  const caffeinePct = Math.min(100, Math.round((progress.caffeineMg / 300) * 100));
  const caffeineSafe = progress.caffeineMg <= 300;

  const currentStreak = useMemo(() => {
    let s = 0;
    for (let d = 1; d <= 7; d++) {
      if (progress.completedDays.includes(d)) s += 1;
      else break;
    }
    return s;
  }, [progress.completedDays]);

  return (
    <section className="space-y-6">
      {/* Top Hero Progress & Daily Telemetry */}
      <div className="bg-gradient-to-br from-[#00331E] via-[#004726] to-[#0B1E15] text-[#F8F5EF] rounded-2xl border border-[#C6A667]/35 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#C6A667] inline-flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5" />
            <span>{t('Thử Thách 7 Ngày Uống Cà Phê Chuẩn Khoa Học', '7-Day Scientific Coffee Habit Challenge')}</span>
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold leading-tight text-balance">
            {t('Tỉnh Táo Đỉnh Cao Không Mệt Chiều — Ngủ Sâu Trọn Đêm', 'Peak Morning Focus Without Afternoon Crash or Lost Sleep')}
          </h2>
          <p className="text-[11px] text-[#E7C983]/85 inline-flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5" />
            <span>
              {cloudSync.signedIn
                ? cloudSync.status === 'syncing'
                  ? t('Đang đồng bộ tiến độ 7 ngày...', 'Syncing 7-day progress...')
                  : t('Tiến độ đã đồng bộ đám mây trên mọi thiết bị', 'Progress synced across devices')
                : t('Đang lưu trên máy · Đăng nhập để đồng bộ tiến độ đa thiết bị', 'Saved locally · Sign in for cross-device sync')}
            </span>
          </p>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono tabular-nums">
              <span>{t(`Tiến độ thử thách: ${completedCount}/7 ngày`, `Progress: ${completedCount}/7 days`)}</span>
              <span className="text-[#E7C983] font-bold">{pct}% · Streak {currentStreak}d</span>
            </div>
            <div className="h-2.5 rounded-full bg-black/35 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#C6A667] to-[#E7C983] transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              value={progress.holderName}
              onChange={(e) => setProgress((p) => ({ ...p, holderName: e.target.value }))}
              placeholder={t('Nhập tên bạn để in lên Chứng Nhận PNG...', 'Your name for PNG Certificate...')}
              className="flex-1 min-w-[210px] px-3 py-2 rounded-lg bg-black/30 border border-white/20 text-xs text-white placeholder:text-white/45"
            />
            <button
              type="button"
              onClick={downloadCertificate}
              className="px-4 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59556] text-[#111111] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Tải Chứng Nhận PNG', 'Download Certificate')}</span>
            </button>
            <button
              type="button"
              onClick={() => setProgress({ completedDays: [], waterGlasses: 0, caffeineMg: 0, holderName: progress.holderName })}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title={t('Làm mới tiến độ', 'Reset progress')}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Daily Live Caffeine & Water Tracker */}
        <div className="lg:col-span-5 rounded-xl bg-black/25 border border-white/15 p-4 sm:p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold inline-flex items-center gap-1.5 text-[#E7C983]">
                <Coffee className="w-3.5 h-3.5" />
                {t('Caffeine hôm nay (Ngưỡng chuẩn ≤300mg)', 'Today’s Caffeine (Target ≤300mg)')}
              </span>
              <span className={`font-mono font-bold tabular-nums ${caffeineSafe ? 'text-emerald-300' : 'text-amber-300'}`}>
                {progress.caffeineMg} / 300mg
              </span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all ${caffeineSafe ? 'bg-emerald-400' : 'bg-amber-400'}`}
                style={{ width: `${caffeinePct}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => addDrinkQuick(95, 'Phin Robusta')}
                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
              >
                +95mg Phin
              </button>
              <button
                type="button"
                onClick={() => addDrinkQuick(65, 'Espresso Single')}
                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
              >
                +65mg Espresso
              </button>
              <button
                type="button"
                onClick={() => addDrinkQuick(80, 'V60 / Cold Brew')}
                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
              >
                +80mg V60
              </button>
              <button
                type="button"
                onClick={() => setProgress((p) => ({ ...p, caffeineMg: 0 }))}
                className="px-2 py-1 rounded bg-white/5 hover:bg-white/15 text-[11px] opacity-75 cursor-pointer"
              >
                0mg
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-white/12 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold inline-flex items-center gap-1.5 text-sky-300">
                <Droplets className="w-3.5 h-3.5" />
                {t('Nước lọc đi kèm hôm nay', 'Daily Water Pairing')}
              </span>
              <p className="text-[11px] opacity-70 tabular-nums">
                {progress.waterGlasses} / 8 {t('ly (250ml)', 'glasses (250ml)')}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setProgress((p) => ({ ...p, waterGlasses: Math.max(0, p.waterGlasses - 1) }))}
                className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 font-bold text-sm cursor-pointer"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => setProgress((p) => ({ ...p, waterGlasses: Math.min(12, p.waterGlasses + 1) }))}
                className="px-2.5 h-7 rounded bg-sky-500/80 hover:bg-sky-500 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                +1 {t('Ly nước', 'Glass')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Reward Unlock Banner when all 7 days completed */}
      {allDone && (
        <div className="rounded-xl bg-[#00552B] text-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Award className="w-7 h-7 text-[#C6A667] shrink-0" />
            <div className="text-xs sm:text-sm">
              <p className="font-bold">{t('Hoàn thành xuất sắc 7/7 ngày! Bạn đã mở khóa mã ưu đãi ROAR7DAY', '7/7 Complete! You unlocked reward code ROAR7DAY')}</p>
              <p className="opacity-80">{t('Dùng mã này tại trang Thanh toán hoặc tải Chứng Nhận PNG để chia sẻ cùng đồng nghiệp.', 'Apply at checkout or download your PNG certificate above.')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText('ROAR7DAY').catch(() => {});
              setCopiedCode(true);
              showToast('Đã sao chép mã ROAR7DAY');
              window.setTimeout(() => setCopiedCode(false), 2000);
            }}
            className="px-3.5 py-2 rounded-lg bg-[#C6A667] text-[#111111] font-mono font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>ROAR7DAY</span>
          </button>
        </div>
      )}

      {/* 7-Day Science Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {CHALLENGE_DAYS.map((item) => {
          const done = progress.completedDays.includes(item.day);
          return (
            <div
              key={item.day}
              className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                done
                  ? 'bg-[#00552B]/6 dark:bg-[#00552B]/25 border-[#00552B]/40 dark:border-[#C6A667]/50'
                  : 'bg-white dark:bg-[#16221C] border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1">
                    {item.day === 3 ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                    {t(`NGÀY 0${item.day}`, `DAY 0${item.day}`)}
                  </span>
                  <span className="text-[11px] font-mono opacity-60 tabular-nums">≤ {item.targetMg}mg</span>
                </div>
                <h3 className="text-base font-bold text-[#202020] dark:text-[#F1EFEA]">
                  {isVi ? item.titleVi : item.titleEn}
                </h3>
                <p className="text-xs text-[#202020]/70 dark:text-[#F1EFEA]/75 leading-relaxed">
                  {isVi ? item.scienceVi : item.scienceEn}
                </p>
                <div className="rounded-lg bg-[#FAF7F0] dark:bg-[#0E1512] p-2.5 text-xs font-medium text-[#202020] dark:text-[#F1EFEA]">
                  <span className="text-[10px] font-mono uppercase text-[#00552B] dark:text-[#C6A667] block mb-0.5">
                    {t('Nhiệm vụ hôm nay', 'Today’s Action')}
                  </span>
                  {isVi ? item.actionVi : item.actionEn}
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggleDay(item.day)}
                className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  done
                    ? 'bg-[#00552B] text-white'
                    : 'bg-[#FAF7F0] dark:bg-[#0E1512] border border-[#202020]/15 dark:border-white/15 hover:border-[#00552B] text-[#202020] dark:text-[#F1EFEA]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{done ? t('Đã hoàn thành ngày này', 'Completed') : t('Đánh dấu hoàn thành', 'Mark Complete')}</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
