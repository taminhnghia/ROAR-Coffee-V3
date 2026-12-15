import React, { useState } from 'react';
import { Award, CheckCircle2, ChevronDown, ChevronUp, Crown, Flame, Medal, Sparkles, Target } from 'lucide-react';
import {
  buildDailyArcadeMissions,
  computeArcadeRank,
  type ArcadeMasteryState,
  type DailyArcadeMission,
  type MasteryMedal,
} from '../../lib/arcadeMasteryEngine';

interface RoarArcadeMasteryBarProps {
  lang: string;
  activeGameKey: string;
  state: ArcadeMasteryState;
  lastXpToast?: string | null;
  onClaimMission: (id: DailyArcadeMission['id']) => void;
}

const MEDAL_LABELS: Record<MasteryMedal, { vi: string; en: string; cls: string }> = {
  none: { vi: 'Chưa có', en: 'Unranked', cls: 'text-white/45' },
  bronze: { vi: 'Đồng', en: 'Bronze', cls: 'text-amber-500' },
  silver: { vi: 'Bạc', en: 'Silver', cls: 'text-slate-200' },
  gold: { vi: 'Vàng', en: 'Gold', cls: 'text-[#FDE68A]' },
  diamond: { vi: 'Kim Cương', en: 'Diamond', cls: 'text-sky-300' },
};

export const RoarArcadeMasteryBar: React.FC<RoarArcadeMasteryBarProps> = ({
  lang,
  activeGameKey,
  state,
  lastXpToast,
  onClaimMission,
}) => {
  const [expanded, setExpanded] = useState(false);
  const isEn = lang === 'en';
  const rank = computeArcadeRank(state.xp);
  const missions = buildDailyArcadeMissions(state);
  const claimableCount = missions.filter((m) => !m.claimed && m.progress >= m.target).length;
  const activeMedal = state.gameMedals[activeGameKey] || 'none';
  const totalMedals = Object.values(state.gameMedals).filter((m) => m !== 'none').length;

  return (
    <div className="mb-2 rounded-xl bg-[#0A1D15] border border-[#C6A667]/30 px-3 py-2 text-[#F8F5EF]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: RPG Level, Rank Title & XP Progress Bar */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className="w-9 h-9 rounded-lg border flex flex-col items-center justify-center shrink-0 font-mono tabular-nums"
            style={{
              borderColor: `${rank.tierAccent}80`,
              backgroundColor: `${rank.tierAccent}1F`,
              color: rank.tierAccent,
            }}
          >
            <span className="text-[9px] uppercase leading-none opacity-80">LV</span>
            <span className="text-sm font-black leading-none">{rank.level}</span>
          </div>

          <div className="min-w-0 flex-1 max-w-xs">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold truncate" style={{ color: rank.tierAccent }}>
                {isEn ? rank.titleEn : rank.titleVi}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-white/65 shrink-0">
                {rank.xpInLevel}/{rank.xpForNextLevel} XP
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${rank.progressPct}%`, backgroundColor: rank.tierAccent }}
              />
            </div>
          </div>

          {lastXpToast && (
            <span className="hidden lg:inline-flex items-center gap-1 text-xs font-bold text-emerald-300 whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{lastXpToast}</span>
            </span>
          )}
        </div>

        {/* Right: Clean Unboxed Mastery Metadata + Mission Drawer Button */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-white/75">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {isEn ? 'Streak' : 'Chuỗi'}: <strong className="text-white">{state.currentStreak}</strong>
            </span>
          </span>
          <span aria-hidden="true" className="text-white/25">·</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Medal className="w-3.5 h-3.5 text-[#C6A667]" />
            <span className={MEDAL_LABELS[activeMedal].cls}>
              {isEn ? MEDAL_LABELS[activeMedal].en : MEDAL_LABELS[activeMedal].vi}
            </span>
            <span className="text-white/45">({totalMedals})</span>
          </span>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-sans font-bold cursor-pointer whitespace-nowrap transition-colors ${
              claimableCount > 0
                ? 'bg-[#C6A667] text-[#111] border-[#FDE68A]'
                : 'bg-white/8 hover:bg-white/15 text-white border-white/15'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>
              {isEn
                ? `Quests${claimableCount > 0 ? ` (${claimableCount} Ready)` : ''}`
                : `Nhiệm Vụ${claimableCount > 0 ? ` (${claimableCount} nhận)` : ''}`}
            </span>
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Expandable Daily Arcade Quests & Mastery Overview */}
      {expanded && (
        <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/70">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#FDE68A]">
              <Crown className="w-3.5 h-3.5 text-[#C6A667]" />
              <span>
                {isEn
                  ? 'Daily Arcade Mastery Quests — Earn Cross-Game XP & Rank Titles'
                  : 'Nhiệm Vụ Đấu Trường Hôm Nay — Tích XP Thăng Cấp Toàn Sảnh Game'}
              </span>
            </span>
            <span className="font-mono tabular-nums text-[11px]">
              {isEn
                ? `Matches: ${state.totalMatches} · High Ranks: ${state.totalHighRanks} · Best Streak: ${state.bestStreak}`
                : `Tổng trận: ${state.totalMatches} · Hạng S/A: ${state.totalHighRanks} · Chuỗi kỷ lục: ${state.bestStreak}`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {missions.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              const ready = !m.claimed && m.progress >= m.target;
              return (
                <div
                  key={m.id}
                  className="rounded-lg bg-white/[0.04] border border-white/10 p-2.5 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-white leading-snug">
                      {isEn ? m.titleEn : m.titleVi}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-[#FDE68A] shrink-0">
                      +{m.xpReward} XP
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          m.claimed ? 'bg-emerald-400' : ready ? 'bg-[#C6A667]' : 'bg-sky-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                      <span className="text-white/65">
                        {m.progress}/{m.target}
                      </span>
                      {m.claimed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300 font-sans font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          {isEn ? 'Claimed' : 'Đã nhận'}
                        </span>
                      ) : ready ? (
                        <button
                          type="button"
                          onClick={() => onClaimMission(m.id)}
                          className="px-2 py-0.5 rounded bg-[#C6A667] hover:bg-[#d8b878] text-[#111] font-sans font-bold cursor-pointer"
                        >
                          {isEn ? 'Claim XP' : 'Nhận XP'}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-white/45 font-sans">
                          <Award className="w-3 h-3" />
                          {isEn ? 'In Progress' : 'Đang làm'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
