import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Crown,
  Flame,
  Lock,
  Play,
  RotateCcw,
  Skull,
  Sparkles,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import {
  CAMPAIGN_DIFFICULTIES,
  CAMPAIGN_STAGES,
  getCampaignTargetScore,
  getDifficultyMeta,
  getStageMeta,
  getTierTotalStars,
  type CampaignDifficultyId,
  type CampaignEvaluationResult,
  type GameCampaignRecord,
} from '../../lib/gameCampaignEngine';

interface GameCampaignArenaBarProps {
  lang: string;
  compactFullscreen?: boolean;
  campaign: GameCampaignRecord;
  onSelectDifficulty: (difficulty: CampaignDifficultyId) => void;
  onSelectStage: (stage: number) => void;
}

export const GameCampaignArenaBar: React.FC<GameCampaignArenaBarProps> = ({
  lang,
  compactFullscreen = false,
  campaign,
  onSelectDifficulty,
  onSelectStage,
}) => {
  const [mapOpen, setMapOpen] = useState(false);
  const isEn = lang === 'en';
  const diffId = campaign.selectedDifficulty;
  const diffMeta = getDifficultyMeta(diffId);
  const tier = campaign.tiers[diffId];
  const currentStage = Math.max(1, Math.min(10, tier.selectedStage || 1));
  const stageMeta = getStageMeta(currentStage);
  const totalStars = getTierTotalStars(tier);
  const targetScore = getCampaignTargetScore(diffId, currentStage);

  return (
    <div
      className={
        compactFullscreen
          ? 'w-full px-2.5 py-1 bg-[#081510]/90 border-b border-white/10 text-[#F8F5EF] shrink-0'
          : 'mb-2 rounded-xl bg-gradient-to-r from-[#071D14] via-[#0B261B] to-[#081B14] border border-[#C6A667]/30 px-2.5 py-2 text-[#F8F5EF] shadow-xs'
      }
    >
      {/* Top compact row: 4 Difficulty Tabs + Active Stage Badge + Star Counter + Expand Map */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
        {/* 4 Difficulty Tier Pills */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          {CAMPAIGN_DIFFICULTIES.map((d) => {
            const active = d.id === diffId;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDifficulty(d.id)}
                className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[#0B120F] border-white/60 shadow-sm'
                    : 'bg-white/[0.06] border-white/12 text-white/75 hover:bg-white/[0.14] hover:text-white'
                }`}
                style={active ? { backgroundColor: d.accent } : undefined}
              >
                {isEn ? d.labelEn : d.labelVi} ×{d.multiplier.toFixed(d.multiplier % 1 === 0 ? 1 : 2)}
              </button>
            );
          })}
        </div>

        {/* Right summary: Current Stage + Boss tag + Stars + Toggle 10-Stage Map */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-extrabold border whitespace-nowrap ${
              stageMeta.isBoss
                ? 'bg-red-500/20 border-red-400/60 text-amber-200 animate-pulse'
                : 'bg-[#C6A667]/15 border-[#C6A667]/40 text-[#FDE68A]'
            }`}
          >
            {stageMeta.isBoss ? (
              stageMeta.bossKind === 'final' ? (
                <Crown className="w-3 h-3 text-amber-300" />
              ) : (
                <Skull className="w-3 h-3 text-red-300" />
              )
            ) : (
              <Flame className="w-3 h-3 text-[#C6A667]" />
            )}
            <span>
              {isEn ? `Stage ${currentStage}/10` : `Vòng ${currentStage}/10`}
              {stageMeta.isBoss
                ? stageMeta.bossKind === 'final'
                  ? ' · ĐẠI BOSS'
                  : ' · MINI-BOSS'
                : ''}
            </span>
          </span>

          <span
            title={
              isEn
                ? `Target score for Stage ${currentStage}: ${targetScore}`
                : `Mục tiêu Vòng ${currentStage}: ${targetScore} điểm`
            }
            className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.07] border border-white/10 text-[10px] font-mono font-bold text-white/85 tabular-nums whitespace-nowrap"
          >
            <Trophy className="w-3 h-3 text-[#C6A667]" />
            <span>{targetScore}đ</span>
          </span>

          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-400/15 border border-amber-300/35 text-[10.5px] font-mono font-extrabold text-amber-300 tabular-nums whitespace-nowrap">
            <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
            <span>{totalStars}/30</span>
          </span>

          <button
            type="button"
            onClick={() => setMapOpen((v) => !v)}
            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[10.5px] font-bold text-white cursor-pointer whitespace-nowrap"
          >
            <span>{isEn ? '10 Stages' : '10 Vòng'}</span>
            {mapOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Expandable 10-Stage Interactive Map */}
      {mapOpen && (
        <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-white/70">
            <span>
              {isEn
                ? `Difficulty: ${diffMeta.labelEn} (Score & Coin ×${diffMeta.multiplier}) · Clear each stage to unlock the next!`
                : `Cấp độ: ${diffMeta.labelVi} (Nhân điểm & Xu ×${diffMeta.multiplier}) · Vượt từng vòng để mở khóa vòng tiếp theo!`}
            </span>
            <span className="font-mono text-[#FDE68A]">
              {isEn ? `Unlocked: ${tier.unlockedStage}/10` : `Đã mở: ${tier.unlockedStage}/10`}
            </span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
            {CAMPAIGN_STAGES.map((st) => {
              const unlocked = st.stage <= tier.unlockedStage;
              const selected = st.stage === currentStage;
              const earnedStars = Number(tier.stars[st.stage] || 0);
              return (
                <button
                  key={st.stage}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    onSelectStage(st.stage);
                    setMapOpen(false);
                  }}
                  title={isEn ? st.titleEn : st.titleVi}
                  className={`relative px-1 py-1.5 rounded-lg border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                    !unlocked
                      ? 'bg-black/30 border-white/8 text-white/30 cursor-not-allowed'
                      : selected
                      ? st.isBoss
                        ? 'bg-gradient-to-b from-red-500/40 to-amber-500/35 border-amber-300 text-white shadow-sm cursor-pointer ring-1 ring-amber-300/60'
                        : 'bg-[#C6A667] border-[#FDE68A] text-[#111111] shadow-sm cursor-pointer'
                      : st.isBoss
                      ? 'bg-red-500/15 hover:bg-red-500/25 border-red-400/45 text-amber-200 cursor-pointer'
                      : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/15 text-white/90 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-0.5 text-[10.5px] font-extrabold leading-none">
                    {!unlocked ? (
                      <Lock className="w-2.5 h-2.5" />
                    ) : st.isBoss ? (
                      st.bossKind === 'final' ? (
                        <Crown className="w-2.5 h-2.5 text-amber-300" />
                      ) : (
                        <Skull className="w-2.5 h-2.5 text-red-300" />
                      )
                    ) : null}
                    <span>{st.stage}</span>
                  </div>
                  <div className="flex items-center gap-[1px]">
                    {[1, 2, 3].map((idx) => (
                      <Star
                        key={idx}
                        className={`w-2.5 h-2.5 ${
                          idx <= earnedStars
                            ? selected && !st.isBoss
                              ? 'fill-[#111111] text-[#111111]'
                              : 'fill-amber-300 text-amber-300'
                            : 'text-current opacity-25'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface StageClearVictoryModalProps {
  lang: string;
  evaluation: CampaignEvaluationResult;
  onNextStage: () => void;
  onReplay: () => void;
  onClose: () => void;
}

export const StageClearVictoryModal: React.FC<StageClearVictoryModalProps> = ({
  lang,
  evaluation,
  onNextStage,
  onReplay,
  onClose,
}) => {
  const isEn = lang === 'en';
  const hasNext = evaluation.stage < 10 && evaluation.cleared;

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-gradient-to-b from-[#082419] via-[#0B2D20] to-[#061811] border-2 border-[#C6A667]/70 p-5 text-center text-[#F8F5EF] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)]">
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close' : 'Đóng'}
          className="absolute top-3 right-3 w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C6A667]/20 border border-[#C6A667]/50 text-[#FDE68A] text-[11px] font-extrabold uppercase tracking-wider mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {evaluation.stageMeta.isBoss
              ? isEn
                ? 'BOSS DEFEATED!'
                : 'HẠ GỤC BOSS THÀNH CÔNG!'
              : isEn
              ? 'STAGE CLEAR!'
              : 'CHÚC MỪNG VƯỢT VÒNG!'}
          </span>
        </div>

        <h3 className="font-serif text-xl font-extrabold text-white">
          {isEn ? evaluation.stageMeta.titleEn : evaluation.stageMeta.titleVi}
        </h3>
        <p className="text-xs text-white/70 mt-0.5">
          {isEn
            ? `Tier: ${evaluation.difficultyMeta.labelEn} ×${evaluation.difficultyMeta.multiplier}`
            : `Cấp độ: ${evaluation.difficultyMeta.labelVi} ×${evaluation.difficultyMeta.multiplier}`}
        </p>

        {/* 3 Animated Victory Stars */}
        <div className="flex items-center justify-center gap-3 my-4">
          {[1, 2, 3].map((idx) => {
            const lit = idx <= evaluation.starsEarned;
            return (
              <div
                key={idx}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center border transition-transform ${
                  lit
                    ? 'bg-amber-400/20 border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.45)] scale-105'
                    : 'bg-white/5 border-white/15 opacity-45'
                }`}
              >
                <Star
                  className={`w-7 h-7 ${
                    lit ? 'fill-amber-300 text-amber-300' : 'text-white/30'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Score & Bonus ROAR Coins Stats */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/30 border border-white/10 p-3 mb-4">
          <div>
            <div className="text-[10px] text-white/60 uppercase">
              {isEn ? 'Score' : 'Điểm'}
            </div>
            <div className="text-sm font-mono font-extrabold text-white tabular-nums">
              {evaluation.effectiveScore.toLocaleString('vi-VN')}
            </div>
          </div>
          <div className="border-x border-white/10">
            <div className="text-[10px] text-white/60 uppercase">
              {isEn ? 'Bonus Coins' : 'Thưởng Xu'}
            </div>
            <div className="text-sm font-mono font-extrabold text-[#FDE68A] inline-flex items-center gap-1 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-[#C6A667]" />+{evaluation.bonusCoins}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-white/60 uppercase">
              {isEn ? 'Tier Stars' : 'Tổng Sao'}
            </div>
            <div className="text-sm font-mono font-extrabold text-emerald-300 tabular-nums">
              ★ {evaluation.totalStarsInTier}/30
            </div>
          </div>
        </div>

        {evaluation.unlockedNextStage && (
          <div className="mb-3 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
            {isEn
              ? `Unlocked Stage ${evaluation.unlockedNextStage}/10!`
              : `Đã mở khóa Vòng ${evaluation.unlockedNextStage}/10!`}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {hasNext && (
            <button
              type="button"
              onClick={onNextStage}
              className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-extrabold text-sm cursor-pointer shadow-md"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {isEn
                  ? `Stage ${evaluation.stage + 1}`
                  : `Vào Vòng ${evaluation.stage + 1}`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isEn ? 'Replay' : 'Chơi lại'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
