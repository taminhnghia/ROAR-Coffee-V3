import React, { useMemo, useState } from 'react';
import {
  Flame,
  Gift,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarTacticsGridGameProps {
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

type Phase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';
type Terrain = 'plain' | 'highland' | 'spring' | 'rock';

interface Unit {
  id: string;
  team: 'ally' | 'enemy';
  nameVi: string;
  nameEn: string;
  code: string;
  r: number;
  c: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  moveRange: number;
  atkRange: number;
  acted: boolean;
  skillCd: number;
  skillNameVi: string;
  skillNameEn: string;
}

const ROWS = 6;
const COLS = 8;

function buildMap(chapter: number): Terrain[][] {
  const grid: Terrain[][] = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => 'plain' as Terrain));
  // Highland defense ridges
  grid[1][3] = 'highland';
  grid[2][3] = 'highland';
  grid[3][4] = 'highland';
  grid[4][4] = 'highland';
  // Healing coffee springs
  grid[0][4] = 'spring';
  grid[5][3] = 'spring';
  // Basalt rock obstacles varying by chapter
  grid[2][2] = 'rock';
  grid[3][5] = 'rock';
  if (chapter >= 2) {
    grid[1][5] = 'rock';
    grid[4][2] = 'rock';
  }
  return grid;
}

function buildChapterUnits(chapter: number): Unit[] {
  const allies: Unit[] = [
    { id: 'voi', team: 'ally', nameVi: 'Voi Bản Đôn', nameEn: 'Highland Elephant', code: 'VOI', r: 1, c: 0, hp: 44, maxHp: 44, atk: 12, def: 4, moveRange: 2, atkRange: 1, acted: false, skillCd: 0, skillNameVi: 'Chấn Động (+Giáp)', skillNameEn: 'Quake Slam' },
    { id: 'sutu', team: 'ally', nameVi: 'Sư Tử Đỏ', nameEn: 'Crimson Lion', code: 'LION', r: 2, c: 1, hp: 34, maxHp: 34, atk: 15, def: 2, moveRange: 3, atkRange: 1, acted: false, skillCd: 0, skillNameVi: 'Vồ Lửa x1.5', skillNameEn: 'Flame Pounce' },
    { id: 'daibang', team: 'ally', nameVi: 'Đại Bàng Núi', nameEn: 'Mountain Eagle', code: 'EAGL', r: 3, c: 0, hp: 26, maxHp: 26, atk: 13, def: 1, moveRange: 2, atkRange: 3, acted: false, skillCd: 0, skillNameVi: 'Xuyên Giáp', skillNameEn: 'Pierce Snipe' },
    { id: 'rong', team: 'ally', nameVi: 'Rồng Hoàng Kim', nameEn: 'Golden Dragon', code: 'DRAG', r: 4, c: 1, hp: 28, maxHp: 28, atk: 14, def: 2, moveRange: 2, atkRange: 2, acted: false, skillCd: 0, skillNameVi: 'Long Diễm & Hồi Máu', skillNameEn: 'Dragon Flare' },
  ];

  const scale = 1 + (chapter - 1) * 0.22;
  const enemies: Unit[] = [
    { id: 'e1', team: 'enemy', nameVi: 'Bọ Sâu Hạt', nameEn: 'Bean Stalker', code: 'BUG', r: 1, c: 6, hp: Math.round(28 * scale), maxHp: Math.round(28 * scale), atk: Math.round(10 * scale), def: 2, moveRange: 2, atkRange: 1, acted: false, skillCd: 0, skillNameVi: '', skillNameEn: '' },
    { id: 'e2', team: 'enemy', nameVi: 'Xạ Thủ Sương', nameEn: 'Mist Archer', code: 'ARC', r: 2, c: 7, hp: Math.round(22 * scale), maxHp: Math.round(22 * scale), atk: Math.round(11 * scale), def: 1, moveRange: 2, atkRange: 3, acted: false, skillCd: 0, skillNameVi: '', skillNameEn: '' },
    { id: 'e3', team: 'enemy', nameVi: 'Golem Cháy Khét', nameEn: 'Char Golem', code: 'GOL', r: 4, c: 6, hp: Math.round(36 * scale), maxHp: Math.round(36 * scale), atk: Math.round(12 * scale), def: 3, moveRange: 2, atkRange: 1, acted: false, skillCd: 0, skillNameVi: '', skillNameEn: '' },
  ];
  if (chapter >= 2) {
    enemies.push({
      id: 'e4',
      team: 'enemy',
      nameVi: chapter === 4 ? 'BOSS Hắc Sương' : 'Tướng Bóng Đêm',
      nameEn: chapter === 4 ? 'BOSS Obsidian Lord' : 'Shadow Captain',
      code: chapter === 4 ? 'BOSS' : 'CPT',
      r: 3,
      c: 7,
      hp: Math.round((chapter === 4 ? 54 : 34) * scale),
      maxHp: Math.round((chapter === 4 ? 54 : 34) * scale),
      atk: Math.round(14 * scale),
      def: 3,
      moveRange: 2,
      atkRange: 2,
      acted: false,
      skillCd: 0,
      skillNameVi: '',
      skillNameEn: '',
    });
  }
  return [...allies, ...enemies];
}

function manhattan(r1: number, c1: number, r2: number, c2: number): number {
  return Math.abs(r1 - r2) + Math.abs(c1 - c2);
}

export const RoarTacticsGridGame: React.FC<RoarTacticsGridGameProps> = ({
  lang,
  config,
  rewards,
  remainingFreeToday,
  isSignedIn,
  userPoints,
  savedProgress,
  onSaveProgress,
  onPlayReal,
  onRequireLogin,
  onDemoResult,
}) => {
  const isVi = lang === 'vi';
  const [phase, setPhase] = useState<Phase>('TITLE_MENU');
  const [chapter, setChapter] = useState(1);
  const [turnNum, setTurnNum] = useState(1);
  const [score, setScore] = useState(0);
  const [victory, setVictory] = useState(false);
  const [terrain, setTerrain] = useState<Terrain[][]>(() => buildMap(1));
  const [units, setUnits] = useState<Unit[]>(() => buildChapterUnits(1));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [skillArmed, setSkillArmed] = useState(false);
  const [log, setLog] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [showFx, setShowFx] = useState(false);

  const selectedUnit = useMemo(() => units.find((u) => u.id === selectedId) || null, [units, selectedId]);

  const startChapter = (ch: number, resetScore: boolean) => {
    ensureLoudspeakerAudioSession();
    gameSound.playClick();
    setChapter(ch);
    setTurnNum(1);
    if (resetScore) setScore(0);
    setTerrain(buildMap(ch));
    setUnits(buildChapterUnits(ch));
    setSelectedId(null);
    setSkillArmed(false);
    setVictory(false);
    setLog(
      isVi
        ? `Chương ${ch}/4: Chọn 1 Linh Vật ROAR để di chuyển (ô Xanh) hoặc tấn công địch (ô Đỏ)!`
        : `Chapter ${ch}/4: Select a ROAR Spirit to move (Blue) or attack enemies (Red)!`
    );
    setPhase('PLAYING');
  };

  const validMoves = useMemo(() => {
    if (!selectedUnit || selectedUnit.team !== 'ally' || selectedUnit.acted) return new Set<string>();
    const set = new Set<string>();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (terrain[r][c] === 'rock') continue;
        if (units.some((u) => u.hp > 0 && u.r === r && u.c === c)) continue;
        if (manhattan(selectedUnit.r, selectedUnit.c, r, c) <= selectedUnit.moveRange) {
          set.add(`${r}-${c}`);
        }
      }
    }
    return set;
  }, [selectedUnit, terrain, units]);

  const validTargets = useMemo(() => {
    if (!selectedUnit || selectedUnit.team !== 'ally' || selectedUnit.acted) return new Set<string>();
    const set = new Set<string>();
    for (const en of units) {
      if (en.team === 'enemy' && en.hp > 0 && manhattan(selectedUnit.r, selectedUnit.c, en.r, en.c) <= selectedUnit.atkRange) {
        set.add(en.id);
      }
    }
    return set;
  }, [selectedUnit, units]);

  const runEnemyTurn = (currentUnits: Unit[], currentScore: number) => {
    const next = currentUnits.map((u) => ({ ...u }));
    const summaries: string[] = [];

    for (const en of next) {
      if (en.team !== 'enemy' || en.hp <= 0) continue;
      const aliveAllies = next.filter((a) => a.team === 'ally' && a.hp > 0);
      if (aliveAllies.length === 0) break;

      // Pick nearest ally
      aliveAllies.sort((a, b) => manhattan(en.r, en.c, a.r, a.c) - manhattan(en.r, en.c, b.r, b.c));
      const target = aliveAllies[0];

      // Move closer if out of range
      if (manhattan(en.r, en.c, target.r, target.c) > en.atkRange) {
        let bestR = en.r;
        let bestC = en.c;
        let bestD = manhattan(en.r, en.c, target.r, target.c);
        for (let r = 0; r < ROWS; r++) {
          for (let c = 0; c < COLS; c++) {
            if (terrain[r][c] === 'rock') continue;
            if (next.some((u) => u.hp > 0 && u.r === r && u.c === c)) continue;
            if (manhattan(en.r, en.c, r, c) <= en.moveRange) {
              const d = manhattan(r, c, target.r, target.c);
              if (d < bestD) {
                bestD = d;
                bestR = r;
                bestC = c;
              }
            }
          }
        }
        en.r = bestR;
        en.c = bestC;
      }

      // Attack if in range
      if (manhattan(en.r, en.c, target.r, target.c) <= en.atkRange) {
        const defBonus = terrain[target.r][target.c] === 'highland' ? 2 : 0;
        const dmg = Math.max(3, en.atk - (target.def + defBonus));
        target.hp = Math.max(0, target.hp - dmg);
        summaries.push(`${isVi ? en.nameVi : en.nameEn} → ${isVi ? target.nameVi : target.nameEn} (-${dmg})`);
      }
    }

    // Spring healing & reset ally acted state
    for (const u of next) {
      if (u.hp > 0 && terrain[u.r][u.c] === 'spring') {
        u.hp = Math.min(u.maxHp, u.hp + 7);
      }
      if (u.team === 'ally') {
        u.acted = false;
        if (u.skillCd > 0) u.skillCd -= 1;
      }
    }

    const aliveAlliesAfter = next.filter((u) => u.team === 'ally' && u.hp > 0);
    setUnits(next);
    setSelectedId(null);
    setSkillArmed(false);
    setTurnNum((t) => t + 1);

    if (aliveAlliesAfter.length === 0) {
      gameSound.playFail();
      setVictory(false);
      setPhase('GAME_OVER');
      onSaveProgress?.({
        currentLevel: chapter,
        maxLevel: Math.max(savedProgress?.max_level || 1, chapter),
        bestScore: Math.max(savedProgress?.best_score || 0, currentScore),
        incrementPlay: true,
      });
    } else {
      if (summaries.length > 0) gameSound.playWrong();
      setLog(
        summaries.length > 0
          ? summaries.slice(0, 2).join(' · ')
          : isVi
            ? 'Địch di chuyển dàn trận — đến lượt đội ROAR!'
            : 'Enemies repositioned — your turn!'
      );
    }
  };

  const handleTileClick = (r: number, c: number) => {
    if (phase !== 'PLAYING') return;
    const occupant = units.find((u) => u.hp > 0 && u.r === r && u.c === c);

    // Selecting own ally
    if (occupant && occupant.team === 'ally') {
      if (occupant.acted) {
        gameSound.playTick();
        return;
      }
      gameSound.playClick();
      setSelectedId(occupant.id);
      setSkillArmed(false);
      return;
    }

    // Attacking enemy with selected ally
    if (occupant && occupant.team === 'enemy' && selectedUnit && validTargets.has(occupant.id)) {
      const defBonus = terrain[r][c] === 'highland' ? 2 : 0;
      const useSkill = skillArmed && selectedUnit.skillCd === 0;
      let dmg = Math.max(4, selectedUnit.atk - (occupant.def + defBonus));
      if (useSkill) {
        if (selectedUnit.id === 'daibang') dmg = selectedUnit.atk + 4; // ignore def
        else dmg = Math.round(selectedUnit.atk * 1.55);
      }

      gameSound.cubeSmash();
      const nextUnits = units.map((u) => {
        if (u.id === occupant.id) return { ...u, hp: Math.max(0, u.hp - dmg) };
        if (u.id === selectedUnit.id) {
          return {
            ...u,
            acted: true,
            skillCd: useSkill ? 2 : u.skillCd,
            def: useSkill && u.id === 'voi' ? u.def + 2 : u.def,
          };
        }
        if (useSkill && selectedUnit.id === 'rong' && u.team === 'ally' && u.hp > 0) {
          return { ...u, hp: Math.min(u.maxHp, u.hp + 6) };
        }
        return u;
      });

      const killed = occupant.hp - dmg <= 0;
      const nextScore = score + (killed ? 95 : 25);
      setScore(nextScore);
      setUnits(nextUnits);
      setSelectedId(null);
      setSkillArmed(false);
      setLog(
        isVi
          ? `${selectedUnit.nameVi}${useSkill ? ` tung ${selectedUnit.skillNameVi}` : ' tấn công'} ${occupant.nameVi} (-${dmg} HP)${killed ? ' · HẠ GỤC!' : ''}`
          : `${selectedUnit.nameEn} struck ${occupant.nameEn} for -${dmg} HP${killed ? ' · KO!' : ''}`
      );

      // Check chapter clear
      const enemiesAlive = nextUnits.filter((u) => u.team === 'enemy' && u.hp > 0);
      if (enemiesAlive.length === 0) {
        const chapterBonus = 150 + chapter * 50;
        const totalSc = nextScore + chapterBonus;
        setScore(totalSc);
        gameSound.playWin();
        if (chapter >= 4) {
          setVictory(true);
          setShowFx(true);
          setPhase('GAME_OVER');
          onSaveProgress?.({
            currentLevel: 4,
            maxLevel: 4,
            bestScore: Math.max(savedProgress?.best_score || 0, totalSc),
            incrementPlay: true,
          });
        } else {
          window.setTimeout(() => startChapter(chapter + 1, false), 650);
        }
      }
      return;
    }

    // Moving selected ally to empty valid tile
    if (!occupant && selectedUnit && validMoves.has(`${r}-${c}`)) {
      gameSound.cubeWhoosh(2);
      const movedUnits = units.map((u) =>
        u.id === selectedUnit.id ? { ...u, r, c } : u
      );
      setUnits(movedUnits);
      // Keep unit selected so player can still attack right after moving!
      const canAttackNow = movedUnits.some(
        (en) => en.team === 'enemy' && en.hp > 0 && manhattan(r, c, en.r, en.c) <= selectedUnit.atkRange
      );
      if (!canAttackNow) {
        setUnits(movedUnits.map((u) => (u.id === selectedUnit.id ? { ...u, acted: true } : u)));
        setSelectedId(null);
      }
    }
  };

  const minWinScore = config?.min_score_to_win || 300;

  return (
    <div className="rounded-2xl bg-[#0B1611] text-[#F4F1EA] border border-[#C6A667]/25 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* HUD */}
      <div className="px-4 sm:px-6 py-3 bg-[#060E0A] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="font-bold text-[#C6A667]">{isVi ? `CHƯƠNG ${chapter}/4` : `CHAPTER ${chapter}/4`}</span>
          <span>{isVi ? `Lượt ${turnNum}` : `Turn ${turnNum}`}</span>
          <span className="text-emerald-400 font-bold">{isVi ? 'Điểm:' : 'Score:'} {score}</span>
        </div>
        {phase === 'PLAYING' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => runEnemyTurn(units, score)}
              className="px-3.5 py-1.5 rounded-lg bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold text-xs cursor-pointer"
            >
              {isVi ? 'Kết thúc lượt' : 'End Turn'}
            </button>
            <button
              type="button"
              onClick={() => startChapter(1, true)}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* TITLE */}
      {phase === 'TITLE_MENU' && (
        <div className="p-6 sm:p-10 text-center space-y-5 max-w-2xl mx-auto">
          <p className="text-xs font-mono text-[#C6A667]">
            {isVi ? 'CHIẾN THUẬT THEO LƯỢT · 4 CHƯƠNG CHIẾN DỊCH · 4 LINH VẬT' : 'TURN-BASED TACTICAL RPG · 4 CAMPAIGN CHAPTERS'}
          </p>
          <h3 className="text-2xl sm:text-3xl font-bold text-white">
            {isVi ? 'ROAR Tactics · Chiến Thuật 8 Linh Vật' : 'ROAR Tactics · Highland Spirits Strategy'}
          </h3>
          <p className="text-sm text-white/75 leading-relaxed">
            {isVi
              ? 'Chỉ huy biệt đội 4 Linh Vật (Voi Bản Đôn, Sư Tử Đỏ, Đại Bàng Núi, Rồng Hoàng Kim) trên chiến trường địa hình 8×6: tận dụng Đồi Cao Nguyên (+2 Giáp), Suối Cà Phê (+7 HP/lượt) và tuyệt kỹ riêng để đánh bại Boss Hắc Sương!'
              : 'Command 4 distinct ROAR Spirit Heroes across an 8×6 tactical terrain grid. Use Highland ridges (+2 DEF), Coffee Springs (+7 HP/turn), and active hero skills to conquer all 4 chapters!'}
          </p>
          <button
            type="button"
            onClick={() => startChapter(1, true)}
            className="px-7 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#C6A667]" />
            <span>{isVi ? 'Bắt đầu Chiến dịch' : 'Start Campaign'}</span>
          </button>
        </div>
      )}

      {/* TACTICAL GRID */}
      {phase === 'PLAYING' && (
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-white/80">{log}</span>
            <span className="text-[11px] font-mono text-white/55">
              {isVi ? '▲ Cao nguyên (+2 Giáp) · 💧 Suối (+7 HP) · 🪨 Đá chắn' : '▲ Ridge (+2 DEF) · 💧 Spring (+7 HP) · 🪨 Rock'}
            </span>
          </div>

          <div className="grid grid-cols-8 gap-1.5 max-w-2xl mx-auto">
            {Array.from({ length: ROWS }).map((_, r) =>
              Array.from({ length: COLS }).map((__, c) => {
                const tType = terrain[r][c];
                const unit = units.find((u) => u.hp > 0 && u.r === r && u.c === c);
                const isSelected = unit && unit.id === selectedId;
                const canMove = validMoves.has(`${r}-${c}`);
                const canAttack = unit && validTargets.has(unit.id);

                let bg = 'bg-[#10241A] border-white/10';
                if (tType === 'highland') bg = 'bg-[#1E3323] border-[#C6A667]/30';
                if (tType === 'spring') bg = 'bg-[#0E313A] border-sky-400/35';
                if (tType === 'rock') bg = 'bg-[#1F2421] border-white/5 opacity-60';
                if (canMove) bg = 'bg-sky-700/45 border-sky-400';
                if (canAttack) bg = 'bg-rose-700/55 border-rose-400';
                if (isSelected) bg = 'bg-[#C6A667]/30 border-[#C6A667] ring-2 ring-[#C6A667]';

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleTileClick(r, c)}
                    className={`aspect-square rounded-lg border p-1 flex flex-col items-center justify-between text-center transition-colors cursor-pointer ${bg}`}
                  >
                    <span className="text-[9px] font-mono opacity-65 leading-none">
                      {tType === 'highland' ? '▲' : tType === 'spring' ? '💧' : tType === 'rock' ? '🪨' : ''}
                    </span>
                    {unit ? (
                      <>
                        <span
                          className={`text-[10px] sm:text-xs font-extrabold leading-none ${
                            unit.team === 'ally'
                              ? unit.acted
                                ? 'text-white/45'
                                : 'text-[#C6A667]'
                              : 'text-rose-300'
                          }`}
                        >
                          {unit.code}
                        </span>
                        <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                          <div
                            className={`h-full ${unit.team === 'ally' ? 'bg-emerald-400' : 'bg-rose-500'}`}
                            style={{ width: `${Math.round((unit.hp / unit.maxHp) * 100)}%` }}
                          />
                        </div>
                      </>
                    ) : (
                      <span className="text-[10px] text-white/30">{canMove ? '•' : ''}</span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Selected Hero Inspector & Skill Trigger */}
          {selectedUnit && selectedUnit.team === 'ally' && (
            <div className="max-w-2xl mx-auto p-3.5 rounded-xl bg-white/5 border border-[#C6A667]/40 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <p className="font-bold text-[#C6A667]">
                  {isVi ? selectedUnit.nameVi : selectedUnit.nameEn} · HP {selectedUnit.hp}/{selectedUnit.maxHp}
                </p>
                <p className="text-white/70 font-mono text-[11px]">
                  ATK {selectedUnit.atk} · DEF {selectedUnit.def} · MOVE {selectedUnit.moveRange} · RNG {selectedUnit.atkRange}
                </p>
              </div>
              <button
                type="button"
                disabled={selectedUnit.skillCd > 0}
                onClick={() => {
                  gameSound.chillBell();
                  setSkillArmed((s) => !s);
                }}
                className={`px-3.5 py-2 rounded-lg font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer ${
                  skillArmed
                    ? 'bg-[#C6A667] text-[#111111]'
                    : selectedUnit.skillCd > 0
                      ? 'bg-white/10 text-white/40 cursor-not-allowed'
                      : 'bg-[#00552B] hover:bg-[#003D25] text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {selectedUnit.skillCd > 0
                    ? `${isVi ? 'Hồi chiêu' : 'CD'}: ${selectedUnit.skillCd}`
                    : `${isVi ? selectedUnit.skillNameVi : selectedUnit.skillNameEn}${skillArmed ? ' ✓' : ''}`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* GAME OVER */}
      {phase === 'GAME_OVER' && (
        <div className="p-6 sm:p-10 text-center space-y-5 max-w-xl mx-auto">
          <Trophy className={`w-12 h-12 mx-auto ${victory ? 'text-[#C6A667]' : 'text-white/40'}`} />
          <h3 className="text-2xl font-bold text-white">
            {victory ? (isVi ? 'Toàn Thắng Chiến Dịch 8 Linh Vật!' : 'Tactics Campaign Victory!') : isVi ? `Thất thủ tại Chương ${chapter}` : `Defeated in Chapter ${chapter}`}
          </h3>
          <p className="text-sm font-mono text-[#C6A667]">{isVi ? `Điểm chiến thuật: ${score}` : `Tactics Score: ${score}`}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {score >= minWinScore && (
              <button
                type="button"
                disabled={claiming}
                onClick={async () => {
                  if (!isSignedIn) {
                    onRequireLogin();
                    return;
                  }
                  setClaiming(true);
                  try {
                    await onPlayReal(remainingFreeToday <= 0, score);
                  } finally {
                    setClaiming(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-[#C6A667] text-[#111111] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? '...' : remainingFreeToday > 0 ? (isVi ? 'Nhận Quà Thật' : 'Claim Prize') : isVi ? `Đổi Quà (${config?.extra_play_cost_points || 20}đ)` : 'Redeem'}</span>
              </button>
            )}
            {rewards.length > 0 && !isSignedIn && (
              <button
                type="button"
                onClick={() => onDemoResult(rewards[0])}
                className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
              >
                {isVi ? 'Quà Demo' : 'Demo'}
              </button>
            )}
            <button
              type="button"
              onClick={() => startChapter(1, true)}
              className="px-5 py-2.5 rounded-xl bg-[#00552B] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVi ? 'Chơi Lại' : 'Play Again'}</span>
            </button>
          </div>
          {!isSignedIn && (
            <p className="text-[11px] text-white/55">
              {isVi ? `Điểm hiện có: ${userPoints} · Đăng nhập để nhận thưởng thật.` : 'Sign in to claim real rewards.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
