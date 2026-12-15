import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Crown,
  Download,
  Lock,
  Sparkles,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { MediaImage } from './MediaImage';
import {
  getVotedRecipeIds,
  loadCloudBadgeVault,
  loadLocalBadgeVault,
  saveCloudBadgeVault,
  type MascotFrameId,
  type UserBadgeVaultState,
} from '../lib/engagementCloudService';
import { TOTAL_GAMES_COUNT } from '../lib/gamesCatalog';
import { loadLocalGameProgressHub, loadLocalPassport } from '../lib/growthCloudService';
import { gameSound } from './games/RoarGamesSound';

interface MascotBadgeSpec {
  id: Exclude<MascotFrameId, 'none'>;
  nameVi: string;
  nameEn: string;
  titleVi: string;
  titleEn: string;
  imageKey: string;
  ringClass: string;
  accentHex: string;
  missionVi: string;
  missionEn: string;
  goal: number;
  getCurrent: (metrics: CollectorMetrics) => number;
}

interface CollectorMetrics {
  gamesPlayed: number;
  passportStamps: number;
  recipesVoted: number;
  articlesRead: number;
  checkinsCount: number;
  points: number;
}

const MASCOT_BADGES: MascotBadgeSpec[] = [
  {
    id: 'lion',
    nameVi: 'Sư Tử Hoàng Gia',
    nameEn: 'Royal Lion Crest',
    titleVi: 'Thủ Lĩnh Phin Việt',
    titleEn: 'Phin Heritage Leader',
    imageKey: 'mascot_lion',
    ringClass: 'ring-4 ring-[#C6A667] shadow-[0_0_24px_rgba(198,166,103,0.45)]',
    accentHex: '#C6A667',
    missionVi: 'Gia nhập cộng đồng ROAR COFFEE (Mở khóa mặc định)',
    missionEn: 'Join the ROAR COFFEE Community (Starter Crest)',
    goal: 1,
    getCurrent: () => 1,
  },
  {
    id: 'tiger',
    nameVi: 'Hổ Bản Lĩnh',
    nameEn: 'Bold Tiger',
    titleVi: 'Chiến Thần Mini-Game',
    titleEn: 'Mini-Game Champion',
    imageKey: 'mascot_tiger',
    ringClass: 'ring-4 ring-amber-500 shadow-[0_0_24px_rgba(245,158,11,0.4)]',
    accentHex: '#D97706',
    missionVi: `Trải nghiệm ít nhất 2 trò chơi trong ROAR Play (${TOTAL_GAMES_COUNT} games)`,
    missionEn: `Play at least 2 games in ROAR Play (${TOTAL_GAMES_COUNT} games)`,
    goal: 2,
    getCurrent: (m) => m.gamesPlayed,
  },
  {
    id: 'fox',
    nameVi: 'Cáo Tinh Anh',
    nameEn: 'Clever Fox',
    titleVi: 'Giám Khảo Pha Chế',
    titleEn: 'Brew Contest Judge',
    imageKey: 'mascot_fox',
    ringClass: 'ring-4 ring-orange-500 shadow-[0_0_24px_rgba(249,115,22,0.4)]',
    accentHex: '#EA580C',
    missionVi: 'Bình chọn hoặc đăng 1 công thức tại Cuộc Thi Pha Chế Tuần',
    missionEn: 'Vote or submit 1 recipe in Weekly Brew Contest',
    goal: 1,
    getCurrent: (m) => m.recipesVoted,
  },
  {
    id: 'eagle',
    nameVi: 'Đại Bàng Cao Nguyên',
    nameEn: 'Highland Eagle',
    titleVi: 'Nhà Thám Hiểm 8 Vùng',
    titleEn: 'Origin Explorer',
    imageKey: 'mascot_eagle',
    ringClass: 'ring-4 ring-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.4)]',
    accentHex: '#0284C7',
    missionVi: 'Đóng mộc 2 vùng cà phê trong Hộ Chiếu 8 Vùng Việt Nam',
    missionEn: 'Stamp 2 origins in your 8-Region Coffee Passport',
    goal: 2,
    getCurrent: (m) => m.passportStamps,
  },
  {
    id: 'wolf',
    nameVi: 'Sói Kiên Định',
    nameEn: 'Steadfast Wolf',
    titleVi: 'Đại Sứ Bản Đồ Việt Nam',
    titleEn: 'Vietnam Map Ambassador',
    imageKey: 'mascot_wolf',
    ringClass: 'ring-4 ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.4)]',
    accentHex: '#059669',
    missionVi: 'Check-in 1 ly cà phê sáng trên Bản Đồ Việt Nam ROAR',
    missionEn: 'Check in 1 morning cup on the Vietnam ROAR Map',
    goal: 1,
    getCurrent: (m) => m.checkinsCount,
  },
  {
    id: 'owl',
    nameVi: 'Cú Mèo Tri Thức',
    nameEn: 'Scholar Owl',
    titleVi: 'Học Giả Journal B001–B050',
    titleEn: 'Journal B001–B050 Scholar',
    imageKey: 'mascot_owl',
    ringClass: 'ring-4 ring-purple-400 shadow-[0_0_24px_rgba(192,132,252,0.4)]',
    accentHex: '#7C3AED',
    missionVi: 'Đọc ít nhất 3 bài kiến thức cà phê tại ROAR Journal',
    missionEn: 'Read at least 3 articles in ROAR Journal',
    goal: 3,
    getCurrent: (m) => m.articlesRead,
  },
  {
    id: 'panther',
    nameVi: 'Báo Đen Signature',
    nameEn: 'Black Panther Reserve',
    titleVi: 'Huyền Thoại ROAR Club',
    titleEn: 'ROAR Club Legend',
    imageKey: 'mascot_panther',
    ringClass: 'ring-4 ring-[#E8C984] shadow-[0_0_28px_rgba(232,201,132,0.55)]',
    accentHex: '#E8C984',
    missionVi: 'Mở khóa tối thiểu 4 huy hiệu linh vật khác hoặc đạt 300 điểm ROAR',
    missionEn: 'Unlock 4 other crests or reach 300 ROAR points',
    goal: 4,
    getCurrent: (m) => (m.points >= 300 ? 4 : Math.min(4, m.gamesPlayed + m.passportStamps + m.recipesVoted + m.checkinsCount)),
  },
  {
    id: 'dragon',
    nameVi: 'Rồng Thăng Long',
    nameEn: 'Imperial Dragon',
    titleVi: 'Chí Tôn Khí Phách ROAR',
    titleEn: 'Grand ROAR Sovereign',
    imageKey: 'mascot_dragon',
    ringClass: 'ring-4 ring-amber-400 shadow-[0_0_30px_rgba(245,158,11,0.55)]',
    accentHex: '#F59E0B',
    missionVi: 'Tham gia Bộ Lạc Linh Vật, thử nếm cộng đồng hoặc đạt 500 điểm ROAR',
    missionEn: 'Join Clan War, submit cupping notes, or reach 500 ROAR points',
    goal: 5,
    getCurrent: (m) => (m.points >= 500 ? 5 : Math.min(5, m.gamesPlayed + m.passportStamps + m.recipesVoted + m.checkinsCount + (m.articlesRead > 0 ? 1 : 0))),
  },
];

function readLocalArrayCount(key: string): number {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export const MascotBadgeVault: React.FC = () => {
  const { t } = useI18n();
  const { user, showToast } = useStore();

  const [vault, setVault] = useState<UserBadgeVaultState>(() => loadLocalBadgeVault());

  const metrics: CollectorMetrics = useMemo(() => {
    const hub = loadLocalGameProgressHub();
    const passport = loadLocalPassport();
    return {
      gamesPlayed: Object.keys(hub.progressByGame || {}).length,
      passportStamps: (passport.stampedRegions || []).length,
      recipesVoted: getVotedRecipeIds().length,
      articlesRead: readLocalArrayCount('roar_journal_read_slugs_v1'),
      checkinsCount: readLocalArrayCount('roar_vietnam_checkins_v1'),
      points: Number((user as any)?.points || 0),
    };
  }, [user]);

  const unlockedSet = useMemo(() => {
    const set = new Set<string>(['lion', ...(vault.unlockedBadges || [])]);
    for (const b of MASCOT_BADGES) {
      if (b.getCurrent(metrics) >= b.goal) set.add(b.id);
    }
    return set;
  }, [vault.unlockedBadges, metrics]);

  useEffect(() => {
    loadCloudBadgeVault().then((cloud) => {
      if (cloud) setVault(cloud);
    });
  }, [user?.id]);

  const activeBadge =
    MASCOT_BADGES.find((b) => b.id === vault.equippedFrame) || MASCOT_BADGES[0];

  const handleEquip = async (badge: MascotBadgeSpec) => {
    if (!unlockedSet.has(badge.id)) {
      showToast(
        t(`Chưa mở khóa: ${badge.missionVi}`, `Locked: ${badge.missionEn}`)
      );
      return;
    }
    const next: UserBadgeVaultState = {
      equippedFrame: badge.id,
      unlockedBadges: Array.from(unlockedSet),
      customTitle: badge.titleVi,
    };
    setVault(next);
    await saveCloudBadgeVault(next);
    gameSound.playWin();
    showToast(
      t(`Đã trang bị Khung Avatar ${badge.nameVi}!`, `Equipped ${badge.nameEn} Avatar Frame!`)
    );
  };

  const handleDownloadCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Luxury emerald & gold card background
    const grad = ctx.createLinearGradient(0, 0, 960, 540);
    grad.addColorStop(0, '#071710');
    grad.addColorStop(0.6, '#0E291D');
    grad.addColorStop(1, '#1A160D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 540);

    // Gold border
    ctx.strokeStyle = activeBadge.accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 912, 492);

    ctx.fillStyle = '#E8C984';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('ROAR COFFEE® · 8 MASCOT COLLECTOR PASS', 64, 86);

    ctx.fillStyle = '#F8F5EF';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(user?.fullName || 'ROAR COFFEE MEMBER', 64, 165);

    ctx.fillStyle = activeBadge.accentHex;
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(`${activeBadge.nameVi} · ${activeBadge.titleVi}`, 64, 218);

    ctx.fillStyle = 'rgba(248,245,239,0.78)';
    ctx.font = '22px sans-serif';
    ctx.fillText(`Huy hiệu đã sở hữu: ${unlockedSet.size} / 8 Linh Vật ROAR`, 64, 286);
    ctx.fillText(`Mini-games đã chơi: ${metrics.gamesPlayed} · Hộ chiếu vùng: ${metrics.passportStamps}/8`, 64, 326);
    ctx.fillText(`Bản đồ Việt Nam Check-in: ${metrics.checkinsCount} · Công thức bình chọn: ${metrics.recipesVoted}`, 64, 366);

    ctx.fillStyle = '#E8C984';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('roarcoffee.vn · KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG', 64, 476);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `roar-collector-${activeBadge.id}.png`;
    a.click();
    showToast(t('Đã tải thẻ Bộ Sưu Tập 8 Linh Vật (PNG)!', 'Downloaded 8-Mascot Collector Card PNG!'));
  };

  return (
    <div className="space-y-6">
      {/* Equipped Avatar Showcase Hero */}
      <section className="rounded-2xl bg-gradient-to-br from-[#081710] via-[#0F271B] to-[#1D170E] text-[#F8F5EF] p-6 sm:p-8 border border-[#C6A667]/35 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
          <div
            className={`w-24 h-24 rounded-full overflow-hidden shrink-0 ${
              activeBadge.id === 'panther' ? 'bg-[#090A09]' : 'bg-[#F5EFE4]'
            } ${activeBadge.ringClass}`}
          >
            <MediaImage
              imageKey={activeBadge.imageKey}
              alt={activeBadge.nameVi}
              className="w-full h-full object-cover scale-[1.08]"
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#E8C984] flex items-center justify-center sm:justify-start gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              {t(`BỘ SƯU TẬP 8 LINH VẬT · ${unlockedSet.size}/8 ĐÃ MỞ`, `8-MASCOT VAULT · ${unlockedSet.size}/8 UNLOCKED`)}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold">
              {user?.fullName || t('Thành Viên ROAR Club', 'ROAR Club Member')}
            </h2>
            <p className="text-sm text-[#E8C984] font-semibold">
              {t(`Danh hiệu đang đeo: ${activeBadge.titleVi} (${activeBadge.nameVi})`, `Equipped: ${activeBadge.titleEn} (${activeBadge.nameEn})`)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadCard}
          className="px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#D8BA7C] text-[#141A16] text-xs font-bold inline-flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Download className="w-4 h-4" />
          {t('Tải Thẻ Danh Hiệu (PNG)', 'Download Collector Card')}
        </button>
      </section>

      {/* 8 Mascot Crests Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {MASCOT_BADGES.map((badge) => {
          const unlocked = unlockedSet.has(badge.id);
          const equipped = vault.equippedFrame === badge.id;
          const curr = Math.min(badge.goal, badge.getCurrent(metrics));
          const pct = Math.round((curr / badge.goal) * 100);

          return (
            <div
              key={badge.id}
              className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 transition-all ${
                equipped
                  ? 'bg-[#003D25] text-white border-[#C6A667] shadow-lg'
                  : 'bg-white dark:bg-[#16221C] text-[#202020] dark:text-[#F1EFEA] border-[#202020]/10 dark:border-white/10'
              }`}
            >
              <div className="flex flex-col items-center text-center space-y-3">
                <div
                  className={`relative w-24 h-24 rounded-full overflow-hidden ${
                    badge.id === 'panther' ? 'bg-[#090A09]' : 'bg-[#F5EFE4]'
                  } ${
                    unlocked ? badge.ringClass : 'grayscale opacity-50 ring-2 ring-black/15 dark:ring-white/15'
                  }`}
                >
                  <MediaImage
                    imageKey={badge.imageKey}
                    alt={badge.nameVi}
                    className="w-full h-full object-cover scale-[1.08]"
                  />
                  {!unlocked && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Lock className="w-6 h-6 text-white" />
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-bold">{t(badge.nameVi, badge.nameEn)}</h3>
                  <p className={`text-xs font-semibold ${equipped ? 'text-[#E8C984]' : 'text-[#00552B] dark:text-[#C6A667]'}`}>
                    {t(badge.titleVi, badge.titleEn)}
                  </p>
                </div>

                <p className={`text-xs leading-relaxed ${equipped ? 'text-white/80' : 'text-[#202020]/65 dark:text-[#F1EFEA]/65'}`}>
                  {t(badge.missionVi, badge.missionEn)}
                </p>

                <div className="w-full space-y-1">
                  <div className="flex justify-between text-[11px] font-mono tabular-nums">
                    <span>{unlocked ? t('Đã mở khóa', 'Unlocked') : t('Tiến độ', 'Progress')}</span>
                    <span>{curr}/{badge.goal}</span>
                  </div>
                  <div className={`h-1.5 rounded-full overflow-hidden ${equipped ? 'bg-white/20' : 'bg-[#202020]/10 dark:bg-white/10'}`}>
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#00552B] to-[#C6A667]"
                      style={{ width: `${unlocked ? 100 : pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleEquip(badge)}
                disabled={!unlocked}
                className={`w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  equipped
                    ? 'bg-[#C6A667] text-[#141A16] cursor-default'
                    : unlocked
                    ? 'bg-[#00552B] hover:bg-[#003D25] text-white cursor-pointer'
                    : 'bg-black/5 dark:bg-white/5 text-[#202020]/45 dark:text-[#F1EFEA]/40 cursor-not-allowed'
                }`}
              >
                {equipped ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    {t('Đang trang bị khung này', 'Currently Equipped')}
                  </>
                ) : unlocked ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    {t('Trang bị khung Avatar', 'Equip Avatar Frame')}
                  </>
                ) : (
                  <>
                    <Award className="w-3.5 h-3.5" />
                    {t('Hoàn thành nhiệm vụ để mở', 'Complete Mission')}
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
