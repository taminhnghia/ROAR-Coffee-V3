import React, { useEffect, useState } from 'react';
import { X, Trophy, Users, Copy, Check, UserPlus, LogIn, Clock, Award } from 'lucide-react';
import { Translations } from '../i18n/translations';
import { LeaderboardEntry, PlayerState } from '../types/game';
import { fetchLeaderboard, LeaderboardSortField } from '../services/firebase';
import {
  getCurrentWeekKey,
  getWeeklyCountdownText,
  WEEKLY_TOURNAMENT_PRIZES,
} from '../game/rewardsConfig';

interface LeaderboardModalProps {
  t: Translations;
  player: PlayerState;
  isSignedIn: boolean;
  onSignIn: () => void;
  onAddFriend: (friendUid: string) => void;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  t,
  player,
  isSignedIn,
  onSignIn,
  onAddFriend,
  onClose,
}) => {
  const [scope, setScope] = useState<'global' | 'friends'>('global');
  const [sortBy, setSortBy] = useState<LeaderboardSortField>('weeklyScore');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [friendInput, setFriendInput] = useState('');
  const [copied, setCopied] = useState(false);
  const currentWeek = getCurrentWeekKey();
  const countdownText = getWeeklyCountdownText();

  useEffect(() => {
    if (!isSignedIn) return;
    let cancelled = false;
    setLoading(true);
    fetchLeaderboard(sortBy)
      .then((list) => {
        if (!cancelled) setEntries(list);
      })
      .catch((err) => console.error('Leaderboard fetch error:', err))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, sortBy]);

  const filtered =
    scope === 'friends'
      ? entries.filter((e) => e.uid === player.uid || player.friendIds.includes(e.uid))
      : entries;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(player.uid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendInput.trim();
    if (!cleaned || cleaned === player.uid) return;
    onAddFriend(cleaned);
    setFriendInput('');
  };

  const metricValue = (entry: LeaderboardEntry) => {
    switch (sortBy) {
      case 'weeklyScore': {
        const wkScore = entry.weeklyKey === currentWeek ? entry.weeklyScore || 0 : 0;
        return `${wkScore.toLocaleString()} pts`;
      }
      case 'highestLevel':
        return `Lv. ${entry.highestLevel}`;
      case 'bestTimedScore':
        return `${entry.bestTimedScore.toLocaleString()} pts`;
      case 'pvpWins':
        return `${entry.pvpWins} W`;
      default:
        return `${entry.totalScore.toLocaleString()} pts`;
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-500" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {t.leaderboard}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label={t.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isSignedIn ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Users className="h-10 w-10 text-slate-400" />
            <p className="mt-3 max-w-xs text-sm text-slate-600 dark:text-slate-400">
              {t.signInToCompete}
            </p>
            <button
              onClick={onSignIn}
              className="mt-5 flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              <span>{t.signInGoogle}</span>
            </button>
          </div>
        ) : (
          <>
            <div className="px-6 pt-4 space-y-3">
              {/* Global vs Friends Scope */}
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                <button
                  onClick={() => setScope('global')}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    scope === 'global'
                      ? 'bg-white dark:bg-[#1E2530] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.tabGlobal}
                </button>
                <button
                  onClick={() => setScope('friends')}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    scope === 'friends'
                      ? 'bg-white dark:bg-[#1E2530] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {t.tabFriends} ({player.friendIds.length})
                </button>
              </div>

              {/* Sort Criteria */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(
                  [
                    ['weeklyScore', 'Giải Tuần'],
                    ['totalScore', t.sortScore],
                    ['highestLevel', t.sortLevel],
                    ['bestTimedScore', t.sortTimed],
                    ['pvpWins', t.sortPvP],
                  ] as [LeaderboardSortField, string][]
                ).map(([field, label]) => (
                  <button
                    key={field}
                    onClick={() => setSortBy(field)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      sortBy === field
                        ? field === 'weeklyScore'
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Weekly Tournament Prize & Countdown Banner */}
              {sortBy === 'weeklyScore' && (
                <div className="rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-gradient-to-br from-amber-50 to-orange-50/60 dark:from-amber-950/35 dark:to-slate-900 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-800 dark:text-amber-300">
                      <Award className="h-4 w-4 text-amber-500 shrink-0" />
                      <span>Giải Đấu Tuần ROAR ({currentWeek})</span>
                    </div>
                    <span className="flex items-center gap-1 font-mono-tabular text-[11px] font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      <Clock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                      Reset sau {countdownText}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {WEEKLY_TOURNAMENT_PRIZES.map((tier) => (
                      <div
                        key={tier.rank}
                        className="rounded-lg bg-white/80 dark:bg-slate-900/70 border border-amber-200/70 dark:border-amber-900/50 px-2 py-1.5"
                      >
                        <p className="font-mono-tabular text-[10px] font-extrabold text-amber-600 dark:text-amber-400">
                          {tier.title}
                        </p>
                        <p className="mt-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200 leading-snug">
                          {tier.prize}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Friend Code Share & Add */}
              {scope === 'friends' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">{t.yourFriendCode}:</span>
                    <div className="flex items-center gap-2">
                      <code className="font-mono-tabular text-slate-900 dark:text-slate-200 truncate max-w-36">
                        {player.uid}
                      </code>
                      <button
                        onClick={handleCopyCode}
                        className="flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                      >
                        {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                        <span>{copied ? t.copied : t.copyCode}</span>
                      </button>
                    </div>
                  </div>
                  <form onSubmit={handleAdd} className="flex gap-2">
                    <input
                      type="text"
                      value={friendInput}
                      onChange={(e) => setFriendInput(e.target.value)}
                      placeholder={t.addFriendPlaceholder}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      className="flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{t.addFriend}</span>
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Rankings Table */}
            <div className="custom-scroll flex-1 overflow-y-auto px-6 py-4">
              {loading ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Loading...
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  {t.noEntriesYet}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filtered.map((entry, idx) => {
                    const isMe = entry.uid === player.uid;
                    return (
                      <div
                        key={entry.uid}
                        className={`flex items-center justify-between py-3 px-2 rounded-lg ${
                          isMe ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-6 text-center font-mono-tabular text-xs font-bold ${
                              idx === 0
                                ? 'text-amber-500'
                                : idx === 1
                                ? 'text-slate-400'
                                : idx === 2
                                ? 'text-amber-700 dark:text-amber-600'
                                : 'text-slate-400'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800 font-display text-xs font-bold text-slate-700 dark:text-slate-200">
                            {entry.avatarInitials}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {entry.displayName} {isMe ? `(${t.pvpYou})` : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                              Lv.{entry.highestLevel} · {entry.pvpWins} PvP W
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {metricValue(entry)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
