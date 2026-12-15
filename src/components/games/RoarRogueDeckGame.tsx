import React, { useCallback, useMemo, useState } from 'react';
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
  Zap,
} from 'lucide-react';
import type { GameConfigRecord, GameRewardRecord } from '../../lib/gamesCatalog';
import { gameSound } from './RoarGamesSound';
import { FireworksOverlay } from './FireworksOverlay';
import { ensureLoudspeakerAudioSession } from '../../lib/mobileLoudspeakerAudio';

interface RoarRogueDeckGameProps {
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

type Phase = 'TITLE_MENU' | 'COMBAT' | 'DRAFT' | 'CAMPFIRE' | 'GAME_OVER';
type CardKind = 'attack' | 'skill' | 'power';

interface DeckCard {
  uid: string;
  id: string;
  nameVi: string;
  nameEn: string;
  kind: CardKind;
  cost: number;
  damage?: number;
  block?: number;
  burn?: number;
  heal?: number;
  draw?: number;
  energyGain?: number;
  upgraded?: boolean;
  descVi: string;
  descEn: string;
}

interface EnemySpec {
  stage: number;
  nameVi: string;
  nameEn: string;
  isBoss?: boolean;
  maxHp: number;
  hp: number;
  block: number;
  burn: number;
  intentIndex: number;
  intents: Array<{ type: 'attack' | 'heavy' | 'defend' | 'multi'; value: number; hits?: number }>;
}

const CARD_LIBRARY: Omit<DeckCard, 'uid'>[] = [
  { id: 'phin_strike', nameVi: 'Cú Đấm Phin Đậm', nameEn: 'Phin Strike', kind: 'attack', cost: 1, damage: 7, descVi: 'Gây 7 sát thương.', descEn: 'Deal 7 damage.' },
  { id: 'crema_shield', nameVi: 'Khiên Crema Vàng', nameEn: 'Golden Crema Shield', kind: 'skill', cost: 1, block: 6, descVi: 'Nhận 6 Giáp.', descEn: 'Gain 6 Block.' },
  { id: 'roast_sear', nameVi: 'Lửa Trống 210°C', nameEn: '210°C Drum Sear', kind: 'attack', cost: 1, damage: 5, burn: 4, descVi: 'Gây 5 sát thương & 4 Thiêu Đốt.', descEn: 'Deal 5 dmg & apply 4 Burn.' },
  { id: 'double_shot', nameVi: 'Double Espresso', nameEn: 'Double Espresso', kind: 'skill', cost: 0, energyGain: 1, draw: 1, descVi: '+1 Năng lượng & Rút 1 lá.', descEn: '+1 Energy & Draw 1 card.' },
  { id: 'robusta_slam', nameVi: 'Búa Tạ Robusta', nameEn: 'Robusta Hammer', kind: 'attack', cost: 2, damage: 16, descVi: 'Gây 16 sát thương hạng nặng.', descEn: 'Deal 16 heavy damage.' },
  { id: 'arabica_mist', nameVi: 'Sương Hoa Cầu Đất', nameEn: 'Cau Dat Mist', kind: 'skill', cost: 1, block: 8, draw: 1, descVi: 'Nhận 8 Giáp & Rút 1 lá.', descEn: 'Gain 8 Block & Draw 1.' },
  { id: 'bloom_heal', nameVi: 'Nghi Thức Ủ Bloom', nameEn: 'Bloom Recovery', kind: 'power', cost: 1, heal: 9, block: 4, descVi: 'Hồi 9 HP & +4 Giáp.', descEn: 'Heal 9 HP & +4 Block.' },
  { id: 'caffeine_storm', nameVi: 'Bão Caffeine', nameEn: 'Caffeine Tempest', kind: 'attack', cost: 2, damage: 12, burn: 5, draw: 1, descVi: '12 sát thương, 5 Thiêu Đốt & Rút 1.', descEn: '12 dmg, 5 Burn & Draw 1.' },
  { id: 'basalt_wall', nameVi: 'Thành Lũy Đá Bazan', nameEn: 'Basalt Fortress', kind: 'skill', cost: 2, block: 16, descVi: 'Nhận 16 Giáp vững chắc.', descEn: 'Gain 16 solid Block.' },
  { id: 'highland_roar', nameVi: 'Tiếng Gầm Đại Ngàn', nameEn: 'Highland Roar', kind: 'attack', cost: 2, damage: 20, descVi: 'Gây 20 sát thương bùng nổ.', descEn: 'Deal 20 explosive damage.' },
  { id: 'steam_jet', nameVi: 'Tia Hơi 9-Bar', nameEn: '9-Bar Steam Jet', kind: 'attack', cost: 1, damage: 9, block: 3, descVi: 'Gây 9 sát thương & +3 Giáp.', descEn: 'Deal 9 dmg & +3 Block.' },
  { id: 'honey_elixir', nameVi: 'Mật Ong Tây Nguyên', nameEn: 'Wild Honey Elixir', kind: 'power', cost: 1, heal: 12, energyGain: 1, descVi: 'Hồi 12 HP & +1 Năng lượng.', descEn: 'Heal 12 HP & +1 Energy.' },
];

const ENEMY_ROSTER: Array<Omit<EnemySpec, 'hp' | 'block' | 'burn' | 'intentIndex'>> = [
  { stage: 1, nameVi: 'Sương Mù Héo Úa', nameEn: 'Withered Mist', maxHp: 34, intents: [{ type: 'attack', value: 7 }, { type: 'defend', value: 6 }, { type: 'attack', value: 9 }] },
  { stage: 2, nameVi: 'Bọ Sâu Hạt Xanh', nameEn: 'Green Bean Beetle', maxHp: 44, intents: [{ type: 'multi', value: 4, hits: 2 }, { type: 'defend', value: 8 }, { type: 'attack', value: 11 }] },
  { stage: 3, nameVi: 'Tinh Anh: Lò Cháy Khét', nameEn: 'Elite: Scorched Drum', maxHp: 58, intents: [{ type: 'heavy', value: 14 }, { type: 'defend', value: 10 }, { type: 'multi', value: 6, hits: 2 }] },
  { stage: 4, nameVi: 'Golem Đất Bazan', nameEn: 'Basalt Sentinel', maxHp: 64, intents: [{ type: 'defend', value: 12 }, { type: 'heavy', value: 15 }, { type: 'attack', value: 11 }] },
  { stage: 5, nameVi: 'Bóng Ma Đắng Gắt', nameEn: 'Over-Extract Wraith', maxHp: 72, intents: [{ type: 'multi', value: 6, hits: 3 }, { type: 'attack', value: 13 }, { type: 'defend', value: 12 }] },
  { stage: 6, nameVi: 'BOSS: Hắc Sương Đại Ngàn', nameEn: 'BOSS: Obsidian Highland Lord', isBoss: true, maxHp: 115, intents: [{ type: 'multi', value: 7, hits: 2 }, { type: 'defend', value: 15 }, { type: 'heavy', value: 21 }, { type: 'attack', value: 14 }] },
];

let uidSeq = 1;
function makeCard(id: string): DeckCard {
  const tpl = CARD_LIBRARY.find((c) => c.id === id) || CARD_LIBRARY[0];
  uidSeq += 1;
  return { ...tpl, uid: `${id}-${uidSeq}` };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildStarterDeck(): DeckCard[] {
  return [
    makeCard('phin_strike'),
    makeCard('phin_strike'),
    makeCard('phin_strike'),
    makeCard('phin_strike'),
    makeCard('crema_shield'),
    makeCard('crema_shield'),
    makeCard('crema_shield'),
    makeCard('roast_sear'),
    makeCard('double_shot'),
    makeCard('steam_jet'),
  ];
}

function spawnEnemy(stage: number): EnemySpec {
  const spec = ENEMY_ROSTER[Math.min(stage - 1, ENEMY_ROSTER.length - 1)];
  return { ...spec, hp: spec.maxHp, block: 0, burn: 0, intentIndex: 0 };
}

export const RoarRogueDeckGame: React.FC<RoarRogueDeckGameProps> = ({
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
  const [stage, setStage] = useState(1);
  const [playerHp, setPlayerHp] = useState(65);
  const [playerMaxHp, setPlayerMaxHp] = useState(65);
  const [playerBlock, setPlayerBlock] = useState(0);
  const [energy, setEnergy] = useState(3);
  const [maxEnergy, setMaxEnergy] = useState(3);
  const [score, setScore] = useState(0);
  const [victory, setVictory] = useState(false);

  const [masterDeck, setMasterDeck] = useState<DeckCard[]>(() => buildStarterDeck());
  const [drawPile, setDrawPile] = useState<DeckCard[]>([]);
  const [hand, setHand] = useState<DeckCard[]>([]);
  const [discardPile, setDiscardPile] = useState<DeckCard[]>([]);
  const [enemy, setEnemy] = useState<EnemySpec>(() => spawnEnemy(1));
  const [draftOptions, setDraftOptions] = useState<DeckCard[]>([]);
  const [combatLog, setCombatLog] = useState<string>('');
  const [claiming, setClaiming] = useState(false);
  const [showFx, setShowFx] = useState(false);

  const drawCardsFromPiles = useCallback((count: number, curDraw: DeckCard[], curDiscard: DeckCard[], curHand: DeckCard[]) => {
    let d = [...curDraw];
    let disc = [...curDiscard];
    const h = [...curHand];
    for (let i = 0; i < count; i++) {
      if (d.length === 0) {
        if (disc.length === 0) break;
        d = shuffle(disc);
        disc = [];
      }
      const nextCard = d.shift();
      if (nextCard) h.push(nextCard);
    }
    return { d, disc, h };
  }, []);

  const beginEncounter = useCallback(
    (targetStage: number, deck: DeckCard[], maxE: number) => {
      const shuffled = shuffle(deck);
      const { d, disc, h } = drawCardsFromPiles(5, shuffled, [], []);
      setStage(targetStage);
      setEnemy(spawnEnemy(targetStage));
      setDrawPile(d);
      setDiscardPile(disc);
      setHand(h);
      setPlayerBlock(0);
      setEnergy(maxE);
      setCombatLog(
        isVi
          ? `Tầng ${targetStage}/6 bắt đầu! Quan sát ý định của địch và chọn lá bài tối ưu.`
          : `Floor ${targetStage}/6 engaged! Read enemy intent and play your cards wisely.`
      );
      setPhase('COMBAT');
    },
    [drawCardsFromPiles, isVi]
  );

  const handleStartRun = () => {
    ensureLoudspeakerAudioSession();
    gameSound.playClick();
    const starter = buildStarterDeck();
    setMasterDeck(starter);
    setPlayerHp(65);
    setPlayerMaxHp(65);
    setMaxEnergy(3);
    setScore(0);
    setVictory(false);
    beginEncounter(1, starter, 3);
  };

  const handlePlayCard = (card: DeckCard) => {
    if (phase !== 'COMBAT' || card.cost > energy) {
      gameSound.playWrong();
      return;
    }

    const mult = card.upgraded ? 1.35 : 1;
    let nextEnergy = energy - card.cost + (card.energyGain || 0);
    let nextBlock = playerBlock + Math.round((card.block || 0) * mult);
    let nextHp = Math.min(playerMaxHp, playerHp + Math.round((card.heal || 0) * mult));

    let nextEnemy = { ...enemy };
    let dealt = 0;
    if (card.damage) {
      const rawDmg = Math.round(card.damage * mult);
      const absorbed = Math.min(nextEnemy.block, rawDmg);
      nextEnemy.block -= absorbed;
      dealt = rawDmg - absorbed;
      nextEnemy.hp = Math.max(0, nextEnemy.hp - dealt);
    }
    if (card.burn) {
      nextEnemy.burn += Math.round(card.burn * mult);
    }

    if (dealt > 0) gameSound.cubeSmash();
    else gameSound.playCorrect();

    let nextHand = hand.filter((c) => c.uid !== card.uid);
    let nextDiscard = [...discardPile, card];
    let nextDraw = drawPile;

    if (card.draw) {
      const res = drawCardsFromPiles(card.draw, nextDraw, nextDiscard, nextHand);
      nextDraw = res.d;
      nextDiscard = res.disc;
      nextHand = res.h;
    }

    setEnergy(nextEnergy);
    setPlayerBlock(nextBlock);
    setPlayerHp(nextHp);
    setEnemy(nextEnemy);
    setHand(nextHand);
    setDiscardPile(nextDiscard);
    setDrawPile(nextDraw);
    setCombatLog(
      isVi
        ? `Dùng "${card.nameVi}"${dealt ? ` gây ${dealt} sát thương` : ''}${card.block ? ` +${Math.round(card.block * mult)} Giáp` : ''}${card.burn ? ` +${Math.round(card.burn * mult)} Thiêu Đốt` : ''}.`
        : `Played "${card.nameEn}"${dealt ? ` for ${dealt} dmg` : ''}${card.block ? ` +${Math.round(card.block * mult)} Block` : ''}.`
    );

    if (nextEnemy.hp <= 0) {
      const stageBonus = nextEnemy.isBoss ? 420 : 120 + stage * 30;
      const nextScore = score + stageBonus + nextHp * 2;
      setScore(nextScore);
      gameSound.playWin();

      if (stage >= ENEMY_ROSTER.length) {
        setVictory(true);
        setShowFx(true);
        setPhase('GAME_OVER');
        onSaveProgress?.({
          currentLevel: stage,
          maxLevel: Math.max(savedProgress?.max_level || 1, stage),
          bestScore: Math.max(savedProgress?.best_score || 0, nextScore),
          incrementPlay: true,
        });
      } else {
        const pool = shuffle(CARD_LIBRARY.filter((c) => c.id !== 'phin_strike' && c.id !== 'crema_shield')).slice(0, 3);
        setDraftOptions(pool.map((c) => makeCard(c.id)));
        setPhase('DRAFT');
      }
    }
  };

  const handleEndTurn = () => {
    if (phase !== 'COMBAT') return;
    gameSound.playTick();

    // Enemy takes Burn damage first
    let nextEnemy = { ...enemy };
    if (nextEnemy.burn > 0) {
      nextEnemy.hp = Math.max(0, nextEnemy.hp - nextEnemy.burn);
      nextEnemy.burn = Math.max(0, nextEnemy.burn - 1);
    }

    if (nextEnemy.hp <= 0) {
      const stageBonus = nextEnemy.isBoss ? 420 : 120 + stage * 30;
      const nextScore = score + stageBonus + playerHp * 2;
      setScore(nextScore);
      gameSound.playWin();
      if (stage >= ENEMY_ROSTER.length) {
        setVictory(true);
        setShowFx(true);
        setPhase('GAME_OVER');
      } else {
        const pool = shuffle(CARD_LIBRARY.filter((c) => c.id !== 'phin_strike')).slice(0, 3);
        setDraftOptions(pool.map((c) => makeCard(c.id)));
        setPhase('DRAFT');
      }
      return;
    }

    // Execute Enemy Intent
    const intent = nextEnemy.intents[nextEnemy.intentIndex % nextEnemy.intents.length];
    let nextPlayerHp = playerHp;
    let remainingBlock = playerBlock;
    let enemyMsg = '';

    if (intent.type === 'defend') {
      nextEnemy.block += intent.value;
      enemyMsg = isVi ? `${nextEnemy.nameVi} dựng +${intent.value} Giáp.` : `${nextEnemy.nameEn} gains +${intent.value} Block.`;
    } else {
      const hits = intent.hits || 1;
      let totalTaken = 0;
      for (let h = 0; h < hits; h++) {
        const blocked = Math.min(remainingBlock, intent.value);
        remainingBlock -= blocked;
        const dmg = intent.value - blocked;
        nextPlayerHp = Math.max(0, nextPlayerHp - dmg);
        totalTaken += dmg;
      }
      if (totalTaken > 0) gameSound.playWrong();
      else gameSound.cubeWhoosh(1);
      enemyMsg = isVi
        ? `${nextEnemy.nameVi} tấn công ${hits > 1 ? `${intent.value}×${hits}` : intent.value} (bạn mất ${totalTaken} HP).`
        : `${nextEnemy.nameEn} strikes for ${hits > 1 ? `${intent.value}×${hits}` : intent.value} (${totalTaken} HP lost).`;
    }

    nextEnemy.intentIndex += 1;

    if (nextPlayerHp <= 0) {
      gameSound.playFail();
      setPlayerHp(0);
      setVictory(false);
      setPhase('GAME_OVER');
      onSaveProgress?.({
        currentLevel: stage,
        maxLevel: Math.max(savedProgress?.max_level || 1, stage),
        bestScore: Math.max(savedProgress?.best_score || 0, score),
        incrementPlay: true,
      });
      return;
    }

    // Discard hand and draw 5 fresh cards
    const discarded = [...discardPile, ...hand];
    const { d, disc, h } = drawCardsFromPiles(5, drawPile, discarded, []);
    setEnemy(nextEnemy);
    setPlayerHp(nextPlayerHp);
    setPlayerBlock(0);
    setEnergy(maxEnergy);
    setDrawPile(d);
    setDiscardPile(disc);
    setHand(h);
    setCombatLog(enemyMsg);
  };

  const handleDraftCard = (card: DeckCard | null) => {
    gameSound.playCorrect();
    const updatedDeck = card ? [...masterDeck, card] : masterDeck;
    if (!card) {
      setPlayerHp((hp) => Math.min(playerMaxHp, hp + 12));
    }
    setMasterDeck(updatedDeck);
    // Campfire after Stage 2 and Stage 4
    if (stage === 2 || stage === 4) {
      setPhase('CAMPFIRE');
    } else {
      beginEncounter(stage + 1, updatedDeck, maxEnergy);
    }
  };

  const handleCampfireAction = (choice: 'rest' | 'forge' | 'energy') => {
    gameSound.playWin();
    let nextDeck = masterDeck;
    let nextMaxE = maxEnergy;
    if (choice === 'rest') {
      setPlayerHp((hp) => Math.min(playerMaxHp, hp + Math.round(playerMaxHp * 0.45)));
    } else if (choice === 'forge') {
      const idx = masterDeck.findIndex((c) => !c.upgraded);
      if (idx >= 0) {
        nextDeck = masterDeck.map((c, i) => (i === idx ? { ...c, upgraded: true, nameVi: `${c.nameVi}+`, nameEn: `${c.nameEn}+` } : c));
        setMasterDeck(nextDeck);
      }
    } else if (choice === 'energy') {
      nextMaxE = Math.min(5, maxEnergy + 1);
      setMaxEnergy(nextMaxE);
    }
    beginEncounter(stage + 1, nextDeck, nextMaxE);
  };

  const currentIntent = useMemo(() => {
    return enemy.intents[enemy.intentIndex % enemy.intents.length];
  }, [enemy]);

  const minWinScore = config?.min_score_to_win || 300;

  return (
    <div className="rounded-2xl bg-[#0D1411] text-[#F4F1EA] border border-[#C6A667]/25 overflow-hidden relative">
      <FireworksOverlay active={showFx} onDone={() => setShowFx(false)} />

      {/* Top HUD */}
      <div className="px-4 sm:px-6 py-3 bg-[#080E0B] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="font-bold text-[#C6A667]">
            {isVi ? `TẦNG ${stage}/${ENEMY_ROSTER.length}` : `FLOOR ${stage}/${ENEMY_ROSTER.length}`}
          </span>
          <span className="text-rose-400 font-bold inline-flex items-center gap-1">
            <Heart className="w-3.5 h-3.5" /> {playerHp}/{playerMaxHp}
          </span>
          <span className="text-sky-300 font-bold inline-flex items-center gap-1">
            <Shield className="w-3.5 h-3.5" /> {playerBlock}
          </span>
          <span className="text-amber-300 font-bold inline-flex items-center gap-1">
            <Zap className="w-3.5 h-3.5" /> {energy}/{maxEnergy}
          </span>
          <span className="text-white/80">
            {isVi ? 'Bộ bài:' : 'Deck:'} {masterDeck.length}
          </span>
          <span className="text-emerald-400 font-bold">
            {isVi ? 'Điểm:' : 'Score:'} {score}
          </span>
        </div>

        {phase !== 'TITLE_MENU' && (
          <button
            type="button"
            onClick={handleStartRun}
            className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isVi ? 'Đi lại từ đầu' : 'New Run'}</span>
          </button>
        )}
      </div>

      {/* TITLE MENU */}
      {phase === 'TITLE_MENU' && (
        <div className="p-6 sm:p-10 text-center space-y-6 max-w-2xl mx-auto">
          <div className="space-y-2">
            <p className="text-xs font-mono text-[#C6A667]">
              {isVi ? 'ROGUELIKE DECKBUILDER · 6 TẦNG · 12 LÁ BÀI CHIẾN THUẬT' : 'ROGUELIKE DECKBUILDER · 6 FLOORS · TACTICAL CARDS'}
            </p>
            <h3 className="text-2xl sm:text-3xl font-bold text-white text-balance">
              {isVi ? 'ROAR Highlands · Chiến Thần Thẻ Bài' : 'ROAR Highlands · Roguelike Deckbuilder'}
            </h3>
            <p className="text-sm text-white/75 leading-relaxed">
              {isVi
                ? 'Xây dựng bộ bài chiến thuật qua 6 tầng Đại Ngàn: đọc ý định địch, tích Giáp Crema, kích hoạt Thiêu Đốt 210°C, tuyển thẻ mới sau mỗi trận & nghỉ lửa trại nâng cấp năng lượng để hạ Boss Hắc Sương!'
                : 'Build a synergistic combat deck across 6 Highland floors: read enemy intents, stack Crema Block, apply 210°C Burn, draft new cards, and rest at campfires before confronting the Obsidian Boss.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartRun}
            className="px-7 py-3.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 text-[#C6A667]" />
            <span>{isVi ? 'Bắt đầu Chinh Phạt' : 'Start Expedition'}</span>
          </button>
        </div>
      )}

      {/* ACTIVE COMBAT ARENA */}
      {phase === 'COMBAT' && (
        <div className="p-4 sm:p-6 space-y-5">
          {/* Battlefield */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-5 rounded-2xl bg-gradient-to-br from-[#0F2A1E] via-[#0B1C14] to-[#1A140F] border border-white/10">
            {/* Hero */}
            <div className="space-y-2.5">
              <p className="text-xs font-mono text-emerald-300">{isVi ? 'CHIẾN BINH ROAR' : 'ROAR BREWMASTER'}</p>
              <div className="h-3 rounded-full bg-black/40 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.round((playerHp / playerMaxHp) * 100)}%` }}
                />
              </div>
              <div className="flex items-center gap-4 text-xs font-mono">
                <span>HP {playerHp}/{playerMaxHp}</span>
                <span className="text-sky-300">{isVi ? 'Giáp' : 'Block'}: {playerBlock}</span>
                <span className="text-amber-300">{isVi ? 'Năng lượng' : 'Energy'}: {energy}/{maxEnergy}</span>
              </div>
            </div>

            {/* Enemy */}
            <div className="space-y-2.5 md:text-right">
              <div className="flex items-center md:justify-end gap-2">
                <span className="text-xs font-mono text-rose-300 font-bold">
                  {enemy.isBoss ? 'BOSS · ' : ''}
                  {isVi ? enemy.nameVi : enemy.nameEn}
                </span>
              </div>
              <div className="h-3 rounded-full bg-black/40 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${Math.round((enemy.hp / enemy.maxHp) * 100)}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center md:justify-end gap-3 text-xs font-mono">
                <span>HP {enemy.hp}/{enemy.maxHp}</span>
                {enemy.block > 0 && <span className="text-sky-300">Giáp {enemy.block}</span>}
                {enemy.burn > 0 && (
                  <span className="text-amber-400 inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" /> {enemy.burn}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 font-bold">
                  {currentIntent.type === 'defend'
                    ? isVi ? `Ý định: +${currentIntent.value} Giáp` : `Intent: +${currentIntent.value} Block`
                    : currentIntent.type === 'multi'
                      ? isVi ? `Ý định: Đánh ${currentIntent.value}×${currentIntent.hits}` : `Intent: ${currentIntent.value}×${currentIntent.hits} Dmg`
                      : isVi ? `Ý định: Đánh ${currentIntent.value}` : `Intent: ${currentIntent.value} Dmg`}
                </span>
              </div>
            </div>
          </div>

          {/* Combat Log + End Turn */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-white/75">{combatLog}</p>
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-mono text-white/55">
                {isVi ? `Rút: ${drawPile.length} · Bỏ: ${discardPile.length}` : `Draw: ${drawPile.length} · Discard: ${discardPile.length}`}
              </span>
              <button
                type="button"
                onClick={handleEndTurn}
                className="px-5 py-2.5 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                {isVi ? 'Kết thúc lượt' : 'End Turn'}
              </button>
            </div>
          </div>

          {/* Player Hand */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {hand.map((card) => {
              const playable = card.cost <= energy;
              const borderClass =
                card.kind === 'attack'
                  ? 'border-rose-500/45 bg-rose-950/25'
                  : card.kind === 'skill'
                    ? 'border-sky-500/45 bg-sky-950/25'
                    : 'border-emerald-500/45 bg-emerald-950/25';
              return (
                <button
                  key={card.uid}
                  type="button"
                  disabled={!playable}
                  onClick={() => handlePlayCard(card)}
                  className={`p-3.5 rounded-xl border text-left flex flex-col justify-between gap-3 transition-transform ${borderClass} ${
                    playable ? 'hover:-translate-y-1 cursor-pointer' : 'opacity-45 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-white leading-snug">
                      {isVi ? card.nameVi : card.nameEn}
                    </span>
                    <span className="w-6 h-6 rounded-full bg-[#C6A667] text-[#111111] font-mono font-bold text-xs flex items-center justify-center shrink-0">
                      {card.cost}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/80 leading-relaxed">
                    {isVi ? card.descVi : card.descEn}
                    {card.upgraded ? ' (+35%)' : ''}
                  </p>
                  <div className="flex items-center gap-1 text-[10px] font-mono text-white/55 uppercase">
                    {card.kind === 'attack' ? <Swords className="w-3 h-3 text-rose-400" /> : card.kind === 'skill' ? <Shield className="w-3 h-3 text-sky-400" /> : <Sparkles className="w-3 h-3 text-emerald-400" />}
                    <span>{card.kind}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* POST-COMBAT CARD DRAFT */}
      {phase === 'DRAFT' && (
        <div className="p-6 sm:p-8 space-y-5 text-center">
          <div className="space-y-1">
            <p className="text-xs font-mono text-emerald-400">{isVi ? `CHIẾN THẮNG TẦNG ${stage}` : `FLOOR ${stage} CLEARED`}</p>
            <h3 className="text-xl font-bold text-white">{isVi ? 'Chọn 1 Lá Bài Mới Vào Bộ Bài' : 'Draft 1 New Card to Your Deck'}</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto">
            {draftOptions.map((card) => (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleDraftCard(card)}
                className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-[#C6A667]/40 text-left space-y-2 cursor-pointer transition-transform hover:-translate-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#C6A667]">{isVi ? card.nameVi : card.nameEn}</span>
                  <span className="font-mono text-xs font-bold text-white">{card.cost}⚡</span>
                </div>
                <p className="text-xs text-white/80">{isVi ? card.descVi : card.descEn}</p>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleDraftCard(null)}
            className="text-xs font-semibold text-white/70 hover:text-white underline cursor-pointer"
          >
            {isVi ? 'Bỏ qua & Hồi +12 HP' : 'Skip Draft & Heal +12 HP'}
          </button>
        </div>
      )}

      {/* CAMPFIRE REST / UPGRADE */}
      {phase === 'CAMPFIRE' && (
        <div className="p-6 sm:p-8 space-y-5 text-center max-w-2xl mx-auto">
          <Flame className="w-10 h-10 text-amber-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-xs font-mono text-[#C6A667]">{isVi ? 'TRẠM DỪNG CHÂN LỬA TRẠI TÂY NGUYÊN' : 'HIGHLAND CAMPFIRE REST'}</p>
            <h3 className="text-xl font-bold text-white">{isVi ? 'Chọn 1 Nâng Cấp Trước Khi Leo Tầng Tiếp Theo' : 'Choose 1 Upgrade Before Proceeding'}</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleCampfireAction('rest')}
              className="p-4 rounded-xl bg-emerald-950/40 hover:bg-emerald-900/50 border border-emerald-500/40 text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-emerald-300">{isVi ? 'Thưởng thức Phin Nóng' : 'Brew Hot Phin'}</p>
              <p className="text-xs text-white/75">{isVi ? 'Hồi ngay 45% HP tối đa.' : 'Restore 45% max HP.'}</p>
            </button>
            <button
              type="button"
              onClick={() => handleCampfireAction('forge')}
              className="p-4 rounded-xl bg-amber-950/40 hover:bg-amber-900/50 border border-amber-500/40 text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-amber-300">{isVi ? 'Rèn Lại Lá Bài (+35%)' : 'Forge Card (+35%)'}</p>
              <p className="text-xs text-white/75">{isVi ? 'Nâng cấp vĩnh viễn 1 lá bài mạnh hơn.' : 'Permanently upgrade a card.'}</p>
            </button>
            <button
              type="button"
              onClick={() => handleCampfireAction('energy')}
              className="p-4 rounded-xl bg-sky-950/40 hover:bg-sky-900/50 border border-sky-500/40 text-left space-y-1 cursor-pointer"
            >
              <p className="text-sm font-bold text-sky-300">{isVi ? 'Cổ Vật +1 Năng Lượng' : '+1 Max Energy Relic'}</p>
              <p className="text-xs text-white/75">{isVi ? 'Tăng vĩnh viễn +1⚡ mỗi lượt.' : 'Gain +1⚡ per turn permanently.'}</p>
            </button>
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {phase === 'GAME_OVER' && (
        <div className="p-6 sm:p-10 text-center space-y-5 max-w-xl mx-auto">
          <Trophy className={`w-12 h-12 mx-auto ${victory ? 'text-[#C6A667]' : 'text-white/40'}`} />
          <div className="space-y-1">
            <h3 className="text-2xl font-bold text-white">
              {victory ? (isVi ? 'Đại Thắng Boss Hắc Sương!' : 'Boss Defeated — Victory!') : isVi ? `Dừng bước tại Tầng ${stage}` : `Fallen on Floor ${stage}`}
            </h3>
            <p className="text-sm font-mono text-[#C6A667]">
              {isVi ? `Tổng điểm: ${score}` : `Final Score: ${score}`}
            </p>
          </div>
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
                className="px-5 py-3 rounded-xl bg-[#C6A667] hover:bg-[#d8b878] text-[#111111] font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>{claiming ? '...' : remainingFreeToday > 0 ? (isVi ? 'Nhận Quà Thật' : 'Claim Prize') : isVi ? `Đổi Quà (${config?.extra_play_cost_points || 20}đ)` : `Redeem (${config?.extra_play_cost_points || 20} pts)`}</span>
              </button>
            )}
            {rewards.length > 0 && !isSignedIn && (
              <button
                type="button"
                onClick={() => onDemoResult(rewards[0])}
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                {isVi ? 'Quà Demo' : 'Demo Prize'}
              </button>
            )}
            <button
              type="button"
              onClick={handleStartRun}
              className="px-5 py-3 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isVi ? 'Chơi Lại' : 'Play Again'}</span>
            </button>
          </div>
          {!isSignedIn && (
            <p className="text-[11px] text-white/55">
              {isVi ? `Tài khoản có ${userPoints} điểm. Đăng nhập để nhận thưởng thật.` : 'Sign in to claim real ROAR rewards.'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
