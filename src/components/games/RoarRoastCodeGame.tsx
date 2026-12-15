import React, { useState } from 'react';
import { Check, Delete, Gift, KeyRound, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { FireworksOverlay } from './FireworksOverlay';

interface GameProps {
  lang: string;
  config?: GameConfigRecord;
  rewards: GameRewardRecord[];
  remainingFreeToday: number;
  isSignedIn: boolean;
  userPoints: number;
  savedProgress?: { current_level: number; max_level: number; best_score: number; state_json?: any };
  onSaveProgress?: (payload: { currentLevel: number; maxLevel: number; bestScore: number; incrementPlay?: boolean }) => void;
  onPlayReal: (useExtraPoints: boolean, score: number) => Promise<any>;
  onRequireLogin: () => void;
  onDemoResult: (reward: GameRewardRecord) => void;
}

interface BeanToken {
  id: number;
  code: string;
  labelVi: string;
  labelEn: string;
  bg: string;
}

const BEAN_TOKENS: BeanToken[] = [
  { id: 0, code: 'RB', labelVi: 'Robusta', labelEn: 'Robusta', bg: 'bg-[#3B2314] text-white' },
  { id: 1, code: 'AR', labelVi: 'Arabica', labelEn: 'Arabica', bg: 'bg-[#00552B] text-white' },
  { id: 2, code: 'CL', labelVi: 'Culi', labelEn: 'Culi', bg: 'bg-[#C6A667] text-[#141A16]' },
  { id: 3, code: 'HN', labelVi: 'Honey', labelEn: 'Honey', bg: 'bg-[#D97706] text-white' },
  { id: 4, code: 'WS', labelVi: 'Washed', labelEn: 'Washed', bg: 'bg-[#0E7490] text-white' },
  { id: 5, code: 'CC', labelVi: 'Cacao', labelEn: 'Cacao', bg: 'bg-[#7C2D12] text-white' },
];

const MAX_ATTEMPTS = 8;

function generateSecret(): number[] {
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * BEAN_TOKENS.length));
}

function evaluateGuess(secret: number[], guess: number[]): { exact: number; misplaced: number } {
  let exact = 0;
  const sRem: number[] = [];
  const gRem: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (secret[i] === guess[i]) exact++;
    else {
      sRem.push(secret[i]);
      gRem.push(guess[i]);
    }
  }
  let misplaced = 0;
  for (const g of gRem) {
    const idx = sRem.indexOf(g);
    if (idx !== -1) {
      misplaced++;
      sRem.splice(idx, 1);
    }
  }
  return { exact, misplaced };
}

export const RoarRoastCodeGame: React.FC<GameProps> = ({
  lang,
  rewards,
  remainingFreeToday,
  isSignedIn,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isEn = lang === 'en';
  const [phase, setPhase] = useState<'TITLE_MENU' | 'PLAYING' | 'GAME_OVER'>('TITLE_MENU');
  const [secret, setSecret] = useState<number[]>(() => generateSecret());
  const [history, setHistory] = useState<Array<{ guess: number[]; exact: number; misplaced: number }>>([]);
  const [currentGuess, setCurrentGuess] = useState<number[]>([]);
  const [won, setWon] = useState(false);
  const [score, setScore] = useState(0);
  const [claiming, setClaiming] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);

  const startMatch = () => {
    setSecret(generateSecret());
    setHistory([]);
    setCurrentGuess([]);
    setWon(false);
    setScore(0);
    setShowFireworks(false);
    setPhase('PLAYING');
  };

  const handleAddBean = (id: number) => {
    if (phase !== 'PLAYING' || currentGuess.length >= 4) return;
    setCurrentGuess((prev) => [...prev, id]);
  };

  const handleBackspace = () => {
    setCurrentGuess((prev) => prev.slice(0, -1));
  };

  const handleSubmitGuess = () => {
    if (phase !== 'PLAYING' || currentGuess.length !== 4) return;
    const evalRes = evaluateGuess(secret, currentGuess);
    const nextHistory = [...history, { guess: currentGuess, ...evalRes }];
    setHistory(nextHistory);
    setCurrentGuess([]);

    if (evalRes.exact === 4) {
      const earned = Math.max(300, 1400 - (nextHistory.length - 1) * 140);
      setScore(earned);
      setWon(true);
      setShowFireworks(true);
      setPhase('GAME_OVER');
      onSaveProgress?.({
        currentLevel: 1,
        maxLevel: Math.max(savedProgress?.max_level || 1, 1),
        bestScore: Math.max(savedProgress?.best_score || 0, earned),
        incrementPlay: true,
      });
    } else if (nextHistory.length >= MAX_ATTEMPTS) {
      const partial = Math.max(100, evalRes.exact * 80 + evalRes.misplaced * 30);
      setScore(partial);
      setWon(false);
      setPhase('GAME_OVER');
      onSaveProgress?.({
        currentLevel: 1,
        maxLevel: Math.max(savedProgress?.max_level || 1, 1),
        bestScore: Math.max(savedProgress?.best_score || 0, partial),
        incrementPlay: true,
      });
    }
  };

  const handleClaim = async () => {
    if (claiming) return;
    if (!isSignedIn) {
      onRequireLogin();
      return;
    }
    setClaiming(true);
    try {
      await onPlayReal(remainingFreeToday <= 0, Math.max(score, 150));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="relative rounded-2xl bg-[#FAF8F3] dark:bg-[#111A16] text-[#202020] dark:text-[#F1EFEA] border border-[#202020]/12 dark:border-white/12 overflow-hidden shadow-lg">
      <FireworksOverlay active={showFireworks} />

      <div className="px-4 sm:px-6 py-3 bg-[#003D25] text-[#F8F5EF] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <span className="font-bold text-[#C6A667] inline-flex items-center gap-1.5">
          <KeyRound className="w-4 h-4" />
          {isEn ? `Attempts: ${history.length}/${MAX_ATTEMPTS}` : `Lượt giải: ${history.length}/${MAX_ATTEMPTS}`}
        </span>
        <span className="text-white/75">
          {isEn ? 'Green = Exact · Gold = Wrong Slot' : 'Xanh = Đúng vị trí · Vàng = Sai vị trí'}
        </span>
      </div>

      <div className="p-5 sm:p-7 min-h-[430px] flex flex-col items-center justify-center">
        {phase === 'TITLE_MENU' ? (
          <div className="max-w-md text-center space-y-4">
            <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#00552B] dark:text-[#C6A667] font-bold">
              ROAR MASTERMIND · SECRET BLEND VAULT
            </p>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold">
              {isEn ? 'Roast Vault Codebreaker' : 'Giải Mã Công Thức Két Rang ROAR'}
            </h3>
            <p className="text-sm text-[#202020]/75 dark:text-[#F1EFEA]/75 leading-relaxed">
              {isEn
                ? 'Crack the Head Roaster’s secret 4-bean blend code within 8 tries using logical deduction (duplicates allowed).'
                : 'Suy luận công thức phối trộn 4 hạt bí mật của nghệ nhân rang ROAR trong tối đa 8 lượt (các loại hạt có thể lặp lại).'}
            </p>
            <button
              type="button"
              onClick={startMatch}
              className="px-6 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 text-[#C6A667]" />
              <span>{isEn ? 'Unlock the Vault' : 'Bắt Đầu Giải Mã'}</span>
            </button>
          </div>
        ) : phase === 'GAME_OVER' ? (
          <div className="max-w-md text-center space-y-4">
            <Trophy className="w-10 h-10 mx-auto text-[#C6A667]" />
            <h3 className="font-serif text-2xl font-bold">
              {won
                ? isEn
                  ? `Vault Cracked in ${history.length} Tries!`
                  : `Giải Mã Thành Công Sau ${history.length} Lượt!`
                : isEn
                  ? 'Secret Blend Revealed'
                  : 'Công Thức Bí Mật Của Lô Rang'}
            </h3>
            <div className="flex items-center justify-center gap-2">
              {secret.map((id, i) => {
                const tok = BEAN_TOKENS[id];
                return (
                  <div key={i} className={`px-3 py-2 rounded-xl font-mono text-xs font-bold ${tok.bg}`}>
                    {tok.code}
                  </div>
                );
              })}
            </div>
            <p className="font-mono text-2xl font-bold text-[#00552B] dark:text-[#C6A667] tabular-nums">
              {score.toLocaleString('vi-VN')} pts
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={claiming}
                onClick={handleClaim}
                className="px-5 py-2.5 rounded-xl bg-[#00552B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4 text-[#C6A667]" />
                <span>{claiming ? (isEn ? 'Claiming...' : 'Đang nhận...') : isEn ? 'Claim Reward' : 'Nhận Thưởng ROAR'}</span>
              </button>
              <button
                type="button"
                onClick={() => rewards[0] && onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Demo Prize' : 'Quay thử quà'}</span>
              </button>
              <button
                type="button"
                onClick={startMatch}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isEn ? 'Play Again' : 'Chơi lại'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-4">
            {/* Attempt History */}
            <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
              {history.length === 0 ? (
                <p className="text-center text-xs text-[#202020]/55 dark:text-[#F1EFEA]/55 py-4">
                  {isEn ? 'Pick 4 beans below and submit your first formula.' : 'Chọn 4 hạt bên dưới để thử công thức đầu tiên.'}
                </p>
              ) : (
                history.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#192620] border border-[#202020]/10 dark:border-white/10"
                  >
                    <span className="font-mono text-[11px] opacity-55">#{idx + 1}</span>
                    <div className="flex items-center gap-1.5">
                      {row.guess.map((id, i) => (
                        <span key={i} className={`w-10 py-1 rounded-lg text-center font-mono text-[11px] font-bold ${BEAN_TOKENS[id].bg}`}>
                          {BEAN_TOKENS[id].code}
                        </span>
                      ))}
                    </div>
                    <div className="font-mono text-[11px] font-bold tabular-nums text-right min-w-[78px]">
                      <span className="text-emerald-600 dark:text-emerald-400">{row.exact}✓</span>
                      {' · '}
                      <span className="text-amber-600 dark:text-amber-300">{row.misplaced}~</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Active 4 Slots */}
            <div className="flex items-center justify-center gap-2.5 py-2">
              {[0, 1, 2, 3].map((slot) => {
                const id = currentGuess[slot];
                const tok = id !== undefined ? BEAN_TOKENS[id] : null;
                return (
                  <div
                    key={slot}
                    className={`w-14 h-12 rounded-xl border-2 flex items-center justify-center font-mono text-xs font-bold ${
                      tok
                        ? `${tok.bg} border-[#C6A667]`
                        : 'border-dashed border-[#202020]/25 dark:border-white/25 text-[#202020]/35 dark:text-white/35'
                    }`}
                  >
                    {tok ? tok.code : slot + 1}
                  </div>
                );
              })}
            </div>

            {/* 6 Bean Picker */}
            <div className="grid grid-cols-3 gap-2">
              {BEAN_TOKENS.map((tok) => (
                <button
                  key={tok.id}
                  type="button"
                  onClick={() => handleAddBean(tok.id)}
                  disabled={currentGuess.length >= 4}
                  className={`py-2.5 px-2 rounded-xl font-semibold text-xs cursor-pointer disabled:opacity-50 transition-transform active:scale-95 ${tok.bg}`}
                >
                  <span className="font-mono font-bold mr-1">{tok.code}</span>
                  <span>{isEn ? tok.labelEn : tok.labelVi}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBackspace}
                disabled={currentGuess.length === 0}
                className="px-4 py-2.5 rounded-xl border border-[#202020]/15 dark:border-white/15 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Delete className="w-4 h-4" />
                <span>{isEn ? 'Undo' : 'Xóa'}</span>
              </button>
              <button
                type="button"
                onClick={handleSubmitGuess}
                disabled={currentGuess.length !== 4}
                className="flex-1 py-2.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
              >
                <Check className="w-4 h-4 text-[#C6A667]" />
                <span>{isEn ? 'Test Formula' : 'Kiểm Tra Công Thức'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
