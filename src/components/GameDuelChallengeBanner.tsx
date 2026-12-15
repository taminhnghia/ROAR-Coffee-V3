import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Share2, Swords, Trophy, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useStore } from '../context/StoreContext';
import { GAME_URL_SLUGS, type GameKey } from '../lib/gamesCatalog';
import { buildCanonicalShareUrl, canUseNativeShare, copyShareText } from '../lib/socialShare';

export interface IncomingDuel {
  challenger: string;
  targetScore: number;
  gameKey: GameKey;
  duelId: string;
}

interface GameDuelChallengeBannerProps {
  activeGame: GameKey;
  gameTitle: string;
  myBestScore: number;
  incomingDuel: IncomingDuel | null;
  onDismissDuel: () => void;
  composerOpen: boolean;
  onCloseComposer: () => void;
}

const DUEL_CLAIMED_KEY = 'roar_duel_victories_v1';

function readClaimedDuels(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DUEL_CLAIMED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const GameDuelChallengeBanner: React.FC<GameDuelChallengeBannerProps> = ({
  activeGame,
  gameTitle,
  myBestScore,
  incomingDuel,
  onDismissDuel,
  composerOpen,
  onCloseComposer,
}) => {
  const { lang, t, localePath } = useI18n();
  const { user, showToast } = useStore();

  const [challengerName, setChallengerName] = useState(user?.fullName || 'ROAR Player');
  const [targetScoreInput, setTargetScoreInput] = useState<number>(Math.max(500, myBestScore || 1200));
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [claimedMap, setClaimedMap] = useState<Record<string, number>>(() => readClaimedDuels());

  useEffect(() => {
    if (user?.fullName && challengerName === 'ROAR Player') {
      setChallengerName(user.fullName);
    }
  }, [user?.fullName, challengerName]);

  useEffect(() => {
    setTargetScoreInput(Math.max(300, myBestScore || 1200));
  }, [activeGame, myBestScore]);

  const duelShareUrl = useMemo(() => {
    const safeTarget = Math.max(100, Math.round(Number(targetScoreInput) || 1000));
    const safeName = (challengerName.trim() || 'ROAR Player').slice(0, 24);
    const slug = GAME_URL_SLUGS[activeGame] || activeGame;
    const params = new URLSearchParams({
      duel: '1',
      challenger: safeName,
      target: String(safeTarget),
      did: `${activeGame}-${safeTarget}-${safeName.toLowerCase().replace(/\s+/g, '')}`,
    });
    return buildCanonicalShareUrl(`${localePath(`/play/${slug}`)}?${params.toString()}`);
  }, [activeGame, challengerName, targetScoreInput, localePath]);

  const handleSendDuel = async (useNative: boolean) => {
    const safeTarget = Math.max(100, Math.round(Number(targetScoreInput) || 1000));
    const safeName = (challengerName.trim() || 'ROAR Player').slice(0, 24);
    const text =
      lang === 'en'
        ? `${safeName} challenges you to beat ${safeTarget.toLocaleString()} pts in ${gameTitle} on ROAR COFFEE! Accept the 1v1 duel:`
        : `${safeName} thách đấu bạn vượt mốc ${safeTarget.toLocaleString()} điểm ở game ${gameTitle} tại ROAR COFFEE! Bấm vào nhận kèo ngay:`;

    if (useNative && canUseNativeShare()) {
      try {
        await navigator.share({
          title: `ROAR 1v1 Duel · ${gameTitle}`,
          text,
          url: duelShareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await copyShareText(`${text} ${duelShareUrl}`);
    setCopiedUrl(true);
    showToast(
      t(
        `Đã sao chép link thách đấu 1v1 (${safeTarget.toLocaleString()} điểm)! Gửi Zalo/Facebook ngay.`,
        `Copied 1v1 Duel link (${safeTarget.toLocaleString()} pts)! Send to a friend now.`
      )
    );
    window.setTimeout(() => setCopiedUrl(false), 2400);
  };

  const isDuelForCurrentGame = incomingDuel && incomingDuel.gameKey === activeGame;
  const duelBeat = Boolean(
    isDuelForCurrentGame && myBestScore >= incomingDuel.targetScore
  );
  const duelAlreadyClaimed = Boolean(
    isDuelForCurrentGame && claimedMap[incomingDuel.duelId]
  );
  const progressPct = isDuelForCurrentGame
    ? Math.min(100, Math.round((myBestScore / Math.max(1, incomingDuel.targetScore)) * 100))
    : 0;

  const handleClaimVictory = () => {
    if (!isDuelForCurrentGame || duelAlreadyClaimed) return;
    const next = { ...claimedMap, [incomingDuel.duelId]: Date.now() };
    setClaimedMap(next);
    try {
      window.localStorage.setItem(DUEL_CLAIMED_KEY, JSON.stringify(next));
      const existingBeans = Number(window.localStorage.getItem('roar_bonus_beans_v1') || '0');
      window.localStorage.setItem('roar_bonus_beans_v1', String(existingBeans + 80));
    } catch {
      // ignore storage errors
    }
    showToast(
      t(
        `Chúc mừng bạn đã phá kỷ lục của ${incomingDuel.challenger}! Nhận +80 ROAR Bean thưởng thách đấu.`,
        `You beat ${incomingDuel.challenger}'s target! +80 ROAR Beans credited.`
      )
    );
  };

  if (!isDuelForCurrentGame && !composerOpen) return null;

  return (
    <div className="space-y-2.5 mb-3">
      {/* Incoming 1v1 Duel Target Banner */}
      {isDuelForCurrentGame && (
        <div
          className={`rounded-xl border p-3.5 sm:p-4 space-y-2.5 ${
            duelBeat
              ? 'bg-[#00552B] text-white border-[#C6A667]/60'
              : 'bg-[#FAF7F0] dark:bg-[#0E1512] text-[#202020] dark:text-[#F1EFEA] border-[#C6A667]/50'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-0.5 min-w-0">
              <p
                className={`text-[11px] font-semibold inline-flex items-center gap-1.5 ${
                  duelBeat ? 'text-[#FDE68A]' : 'text-[#00552B] dark:text-[#C6A667]'
                }`}
              >
                {duelBeat ? <Trophy className="w-3.5 h-3.5" /> : <Swords className="w-3.5 h-3.5" />}
                <span>
                  {duelBeat
                    ? t('CHIẾN THẮNG KÈO THÁCH ĐẤU 1V1!', '1V1 DUEL TARGET BEATEN!')
                    : t('ĐANG TRONG KÈO THÁCH ĐẤU 1V1', 'ACTIVE 1V1 FRIEND DUEL')}
                </span>
              </p>
              <p className="text-xs sm:text-sm font-bold leading-snug">
                {duelBeat
                  ? t(
                      `Bạn (${myBestScore.toLocaleString()}đ) đã vượt qua mốc ${incomingDuel.targetScore.toLocaleString()}đ của ${incomingDuel.challenger}!`,
                      `Your ${myBestScore.toLocaleString()} pts beat ${incomingDuel.challenger}'s ${incomingDuel.targetScore.toLocaleString()} pts target!`
                    )
                  : t(
                      `${incomingDuel.challenger} thách bạn đạt từ ${incomingDuel.targetScore.toLocaleString()} điểm trở lên ở ${gameTitle}`,
                      `${incomingDuel.challenger} challenged you to beat ${incomingDuel.targetScore.toLocaleString()} pts in ${gameTitle}`
                    )}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissDuel}
              aria-label={t('Đóng thanh thách đấu', 'Dismiss duel banner')}
              className={`p-1 rounded-md cursor-pointer ${
                duelBeat ? 'text-white/75 hover:bg-white/15' : 'text-[#202020]/55 dark:text-white/55 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono tabular-nums">
              <span>
                {t('Điểm của bạn:', 'Your best:')} {myBestScore.toLocaleString()}
              </span>
              <span>
                {t('Mục tiêu:', 'Target:')} {incomingDuel.targetScore.toLocaleString()} ({progressPct}%)
              </span>
            </div>
            <div
              className={`h-2 rounded-full overflow-hidden ${
                duelBeat ? 'bg-white/20' : 'bg-[#202020]/10 dark:bg-white/12'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  duelBeat ? 'bg-[#C6A667]' : 'bg-[#00552B] dark:bg-[#C6A667]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {duelBeat && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {!duelAlreadyClaimed ? (
                <button
                  type="button"
                  onClick={handleClaimVictory}
                  className="px-3.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d4b574] text-[#111111] text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  {t('Nhận thưởng +80 ROAR Bean', 'Claim +80 ROAR Beans')}
                </button>
              ) : (
                <span className="text-xs font-semibold text-[#FDE68A]">
                  {t('Đã nhận +80 ROAR Bean thắng kèo', '+80 ROAR Beans claimed')}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setTargetScoreInput(Math.max(myBestScore, incomingDuel.targetScore + 100));
                  void handleSendDuel(true);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{t('Gửi kèo phản công lại ngay', 'Send Counter-Challenge')}</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Create 1v1 Duel Composer */}
      {composerOpen && (
        <div className="rounded-xl border border-[#00552B]/25 dark:border-[#C6A667]/35 bg-[#FAF7F0] dark:bg-[#0E1512] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#00552B] dark:text-[#C6A667] inline-flex items-center gap-1.5">
                <Swords className="w-3.5 h-3.5" />
                <span>{t(`Tạo Link Thách Đấu 1v1 · ${gameTitle}`, `Create 1v1 Friend Duel · ${gameTitle}`)}</span>
              </p>
              <p className="text-[11px] text-[#202020]/68 dark:text-[#F1EFEA]/70 mt-0.5">
                {t(
                  'Gửi link cho bạn bè trên Zalo/Facebook — khi họ mở link sẽ thấy ngay mốc điểm của bạn để chinh phục.',
                  'Share your duel link — friends see your target score live above the game and earn bonus ROAR Beans when they beat it.'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onCloseComposer}
              aria-label={t('Đóng', 'Close')}
              className="p-1 rounded-md text-[#202020]/55 dark:text-white/55 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#202020] dark:text-[#F1EFEA] mb-1">
                {t('Tên người thách đấu', 'Your Name')}
              </label>
              <input
                type="text"
                maxLength={24}
                value={challengerName}
                onChange={(e) => setChallengerName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-medium text-[#202020] dark:text-[#F1EFEA]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#202020] dark:text-[#F1EFEA] mb-1">
                {t('Mốc điểm thách bạn bè vượt qua', 'Target Score to Beat')}
              </label>
              <input
                type="number"
                min={100}
                step={100}
                value={targetScoreInput}
                onChange={(e) => setTargetScoreInput(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg border border-[#202020]/15 dark:border-white/15 bg-white dark:bg-[#16221C] text-xs font-mono font-bold tabular-nums text-[#00552B] dark:text-[#C6A667]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleSendDuel(false)}
              className="px-3.5 py-2 rounded-lg bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? t('Đã chép link kèo!', 'Duel Link Copied!') : t('Sao chép link thách đấu', 'Copy Duel Link')}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSendDuel(true)}
              className="px-3.5 py-2 rounded-lg bg-[#C6A667] hover:bg-[#b59454] text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{t('Gửi nhanh qua Zalo / Share', 'Share Duel Now')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
