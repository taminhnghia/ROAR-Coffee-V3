import React, { useEffect, useState } from 'react';
import { X, Swords, Copy, Check, RefreshCw, Bot, LogIn, Coins, Link2, Share2, Shield, Crown, Flame, Sparkles } from 'lucide-react';
import { Translations } from '../i18n/translations';
import { PvPMatch } from '../types/game';
import { fetchOpenPvPRooms } from '../services/firebase';
import { ARENA_TIERS, ArenaTierSpec, getArenaTierByLevel } from '../game/levelGenerator';

interface PvPModalProps {
  t: Translations;
  isSignedIn: boolean;
  isOnline: boolean;
  playerCoins?: number;
  waitingMatch: PvPMatch | null;
  initialRoomCode?: string;
  onSignIn: () => void;
  onCreateRoom: (tier: ArenaTierSpec, wagerCoins: number) => void;
  onJoinRoom: (code: string) => Promise<boolean>;
  onCancelWaitingRoom: () => void;
  onStartGhostDuel: (tier: ArenaTierSpec) => void;
  onCopyInviteLink: (roomCode?: string) => void;
  onClose: () => void;
}

export const PvPModal: React.FC<PvPModalProps> = ({
  t,
  isSignedIn,
  isOnline,
  playerCoins = 0,
  waitingMatch,
  initialRoomCode,
  onSignIn,
  onCreateRoom,
  onJoinRoom,
  onCancelWaitingRoom,
  onStartGhostDuel,
  onCopyInviteLink,
  onClose,
}) => {
  const [selectedTierId, setSelectedTierId] = useState<ArenaTierSpec['id']>('silver');
  const [selectedWager, setSelectedWager] = useState<number>(50);
  const [joinCode, setJoinCode] = useState(initialRoomCode || '');
  const [openRooms, setOpenRooms] = useState<PvPMatch[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [joinError, setJoinError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const selectedTier = ARENA_TIERS.find((item) => item.id === selectedTierId) || ARENA_TIERS[1];
  const WAGER_PRESETS = [0, 50, 100, 250] as const;
  const effectiveWager = selectedWager <= playerCoins ? selectedWager : 0;

  useEffect(() => {
    if (initialRoomCode) {
      setJoinCode(initialRoomCode.toUpperCase());
    }
  }, [initialRoomCode]);

  const loadRooms = () => {
    if (!isSignedIn || !isOnline) return;
    setLoadingRooms(true);
    fetchOpenPvPRooms()
      .then(setOpenRooms)
      .catch((err) => console.error('Open rooms error:', err))
      .finally(() => setLoadingRooms(false));
  };

  useEffect(() => {
    loadRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, isOnline]);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(false);
    const ok = await onJoinRoom(joinCode);
    if (!ok) setJoinError(true);
  };

  const copyRoomCode = async () => {
    if (!waitingMatch) return;
    try {
      await navigator.clipboard.writeText(waitingMatch.matchId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  const handleTriggerInviteLink = (roomCode?: string) => {
    onCopyInviteLink(roomCode);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const getArenaLabel = (id: ArenaTierSpec['id']) => {
    switch (id) {
      case 'bronze':
        return t.arenaBronze;
      case 'silver':
        return t.arenaSilver;
      case 'gold':
        return t.arenaGold;
      case 'legend':
        return t.arenaLegend;
    }
  };

  const getArenaVisual = (id: ArenaTierSpec['id']) => {
    switch (id) {
      case 'bronze':
        return {
          icon: Shield,
          accent: 'text-emerald-600 dark:text-emerald-400',
          activeBorder: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/35',
        };
      case 'silver':
        return {
          icon: Sparkles,
          accent: 'text-sky-600 dark:text-sky-400',
          activeBorder: 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/35',
        };
      case 'gold':
        return {
          icon: Flame,
          accent: 'text-fuchsia-600 dark:text-fuchsia-400',
          activeBorder: 'border-fuchsia-500 bg-fuchsia-50/70 dark:bg-fuchsia-950/35',
        };
      case 'legend':
        return {
          icon: Crown,
          accent: 'text-amber-600 dark:text-amber-400',
          activeBorder: 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/35',
        };
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
      <div className="flex max-h-[88dvh] w-full max-w-xl flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#161B22] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Swords className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {t.pvpArena}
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

        <div className="custom-scroll flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Waiting Room State */}
          {waitingMatch ? (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-5 text-center">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                {t.pvpRoomCode} · {getArenaLabel(getArenaTierByLevel(waitingMatch.levelDifficulty).id)}
              </p>
              <div className="mt-2 flex items-center justify-center gap-3">
                <span className="font-mono-tabular text-3xl font-extrabold tracking-widest text-slate-900 dark:text-white">
                  {waitingMatch.matchId}
                </span>
                <button
                  onClick={copyRoomCode}
                  title={t.copyCode}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                {t.pvpWaitingForOpponent}
                {(waitingMatch.wagerCoins || 0) > 0 && (
                  <span className="block mt-1 font-mono-tabular font-bold text-amber-600 dark:text-amber-400">
                    Cược 1v1: {waitingMatch.wagerCoins} ROAR Beans · Thắng nhận +{waitingMatch.wagerCoins! * 2} Xu + thưởng hạng!
                  </span>
                )}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  onClick={() => handleTriggerInviteLink(waitingMatch.matchId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  <span>{copiedLink ? t.inviteLinkCopied : t.copyInviteLink}</span>
                </button>
                <button
                  onClick={onCancelWaitingRoom}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.pvpCancelRoom}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 4 Selectable Competitive Arena Tiers */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {t.arenaSelectTier}
                  </h3>
                  <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 font-mono-tabular">
                    <Coins className="h-3.5 w-3.5" />
                    {t.arenaReward}: +{selectedTier.rewardCoins}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {ARENA_TIERS.map((tier) => {
                    const vis = getArenaVisual(tier.id);
                    const Icon = vis.icon;
                    const active = tier.id === selectedTierId;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSelectedTierId(tier.id)}
                        className={`flex flex-col rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          active
                            ? vis.activeBorder
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${vis.accent}`}>
                            <Icon className="h-3.5 w-3.5" />
                            <span>{getArenaLabel(tier.id)}</span>
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px] font-mono-tabular text-slate-600 dark:text-slate-400">
                          <span>Lv.{tier.level} · {tier.difficulty}</span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            +{tier.rewardCoins}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Online Real-Time 1v1 Section */}
              {!isSignedIn ? (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 text-center">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {t.pvpSignInRequired}
                  </p>
                  <button
                    onClick={onSignIn}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{t.signInGoogle}</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* ROAR Beans Wager Selector */}
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                        <Coins className="h-3.5 w-3.5" />
                        <span>Cược ROAR Beans 1v1</span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-amber-800/80 dark:text-amber-200/80">
                        Ví bạn: {playerCoins.toLocaleString()} Xu
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {WAGER_PRESETS.map((amt) => {
                        const affordable = amt <= playerCoins;
                        const active = effectiveWager === amt;
                        return (
                          <button
                            key={amt}
                            type="button"
                            disabled={!affordable}
                            onClick={() => setSelectedWager(amt)}
                            className={`py-1.5 px-2 rounded-lg border text-xs font-mono-tabular font-bold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              active
                                ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                                : 'bg-white dark:bg-slate-900 border-amber-300/60 dark:border-amber-800/60 text-slate-800 dark:text-slate-200 hover:border-amber-500'
                            }`}
                          >
                            {amt === 0 ? 'Vui vẻ' : `${amt} Xu`}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-amber-900/75 dark:text-amber-200/75 font-mono-tabular">
                      {effectiveWager > 0
                        ? `Thắng trận này rinh trọn +${effectiveWager * 2 + selectedTier.rewardCoins} Xu (2× cược + thưởng hạng)!`
                        : `Đấu giao hữu miễn phí · Thắng nhận +${selectedTier.rewardCoins} Xu thưởng hạng.`}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      onClick={() => onCreateRoom(selectedTier, effectiveWager)}
                      disabled={!isOnline}
                      className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {t.pvpCreateRoom} · {getArenaLabel(selectedTier.id)}
                      {effectiveWager > 0 ? ` (${effectiveWager} Xu)` : ''}
                    </button>
                  </div>

                  <form onSubmit={handleJoinSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder={t.pvpJoinPlaceholder}
                      maxLength={12}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 font-mono-tabular text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={!isOnline || joinCode.trim().length < 4}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                    >
                      {t.pvpJoinCode}
                    </button>
                  </form>
                  {joinError && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                      Room not found or already started.
                    </p>
                  )}

                  {/* Open Waiting Rooms */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {t.pvpOpenRooms}
                      </h3>
                      <button
                        onClick={loadRooms}
                        className="flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        <RefreshCw className={`h-3 w-3 ${loadingRooms ? 'animate-spin' : ''}`} />
                        <span>Refresh</span>
                      </button>
                    </div>
                    {openRooms.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                        No open waiting rooms right now. Create one and share the invite link!
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {openRooms.map((room) => {
                          const roomTier = getArenaTierByLevel(room.levelDifficulty);
                          return (
                            <div
                              key={room.matchId}
                              className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3"
                            >
                              <div>
                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {room.hostName}
                                </p>
                                <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                                  #{room.matchId} · {getArenaLabel(roomTier.id)} · +{roomTier.rewardCoins} {t.coins}
                                  {(room.wagerCoins || 0) > 0 ? ` · Cược ${room.wagerCoins} Xu` : ''}
                                </p>
                              </div>
                              <button
                                onClick={() => onJoinRoom(room.matchId)}
                                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                              >
                                {t.pvpJoinCode}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Always-Available Offline / Instant Ghost Rival Race */}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                      <Bot className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.pvpPracticeBot}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {getArenaLabel(selectedTier.id)} · +{selectedTier.rewardCoins} {t.coins}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => onStartGhostDuel(selectedTier)}
                    className="shrink-0 rounded-lg bg-slate-900 dark:bg-white px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    VS
                  </button>
                </div>

                {/* Play Together & Invite Friends Referral Bonus Card */}
                <div className="flex items-center justify-between gap-4 rounded-xl border border-cyan-200 dark:border-cyan-900/70 bg-gradient-to-r from-cyan-50/70 via-teal-50/50 to-amber-50/70 dark:from-cyan-950/35 dark:via-teal-950/25 dark:to-amber-950/30 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                      <Share2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {t.inviteFriendsTitle}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {t.inviteFriendsDesc}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleTriggerInviteLink()}
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                    <span>{copiedLink ? t.copied : t.copyInviteLink}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
